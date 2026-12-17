/* King of Duel — online rooms, Deno Deploy build.
   Serves ONLY the socket (/ws); the site itself stays on GitHub Pages.
   Same protocol as server/server.js: public rooms, password rooms, ordered
   action relay, and a resume log so a dropped player can rebuild the board. */

type Player = { ws: WebSocket; id: string; name: string; side: 'p1' | 'p2'; deck: string[] };
type Room = {
  id: string; name: string; private: boolean; passHash: string | null; hostName: string;
  players: Player[]; started: boolean; seed: number; actions: { seq: number; side: string; action: unknown }[]; seq: number;
};

const rooms = new Map<string, Room>();
const clients = new Map<WebSocket, { id: string; name: string; room: string | null }>();
let n = 0;

const ALLOW = (Deno.env.get('ALLOW_ORIGIN') || 'https://king-of-duel.github.io,http://localhost:8099').split(',');

function cors(origin: string | null): Record<string, string> {
  const ok = origin && ALLOW.some((a) => origin === a || origin.startsWith(a));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : ALLOW[0],
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  };
}
async function sha(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const newId = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const send = (ws: WebSocket | undefined, o: unknown) => {
  try { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(o)); } catch (_) { /* gone */ }
};
function publicList() {
  const out = [];
  for (const r of rooms.values()) {
    if (r.private) continue;
    out.push({ id: r.id, name: r.name, players: r.players.length, full: r.players.length >= 2, started: r.started, host: r.hostName });
  }
  return out;
}
const broadcastList = () => { const m = { t: 'list', rooms: publicList() }; for (const ws of clients.keys()) send(ws, m); };

function leave(ws: WebSocket) {
  const me = clients.get(ws);
  if (!me || !me.room) return;
  const r = rooms.get(me.room);
  me.room = null;
  if (!r) return;
  r.players = r.players.filter((p) => p.ws !== ws);
  if (r.players.length === 0) rooms.delete(r.id);
  else { for (const p of r.players) send(p.ws, { t: 'peer-left', msg: 'الخصم خرج من الغرفة' }); r.started = false; }
  broadcastList();
}

async function handle(ws: WebSocket, m: Record<string, any>) {
  const me = clients.get(ws)!;
  switch (m.t) {
    case 'hello':
      me.name = String(m.name || 'لاعب').slice(0, 24);
      send(ws, { t: 'welcome', id: me.id, name: me.name });
      send(ws, { t: 'list', rooms: publicList() });
      break;

    case 'list':
      send(ws, { t: 'list', rooms: publicList() });
      break;

    case 'create': {
      if (me.room) leave(ws);
      let rid = newId();
      while (rooms.has(rid)) rid = newId();
      const r: Room = {
        id: rid, name: String(m.name || 'غرفة').slice(0, 24),
        private: !!m.pass, passHash: m.pass ? await sha(m.pass) : null,
        hostName: me.name, players: [], started: false, seed: 0, actions: [], seq: 0,
      };
      r.players.push({ ws, id: me.id, name: me.name, side: 'p1', deck: m.deck || [] });
      rooms.set(rid, r);
      me.room = rid;
      send(ws, { t: 'created', id: rid, name: r.name, private: r.private });
      broadcastList();
      break;
    }

    case 'join': {
      const r = rooms.get(String(m.id || '').toUpperCase());
      if (!r) return send(ws, { t: 'error', msg: 'الغرفة مش موجودة' });
      if (r.players.length >= 2) return send(ws, { t: 'error', msg: 'الغرفة كاملة' });
      if (r.passHash && (await sha(m.pass || '')) !== r.passHash) return send(ws, { t: 'error', code: 'pass', msg: 'الباسورد غلط' });
      if (me.room) leave(ws);
      r.players.push({ ws, id: me.id, name: me.name, side: 'p2', deck: m.deck || [] });
      me.room = r.id;
      r.started = true;
      r.seed = (Date.now() % 100000) + 1;
      const host = r.players[0], guest = r.players[1];
      send(host.ws, { t: 'start', seed: r.seed, p1Deck: host.deck, p2Deck: guest.deck, you: 'p1', foe: guest.name, room: r.id });
      send(guest.ws, { t: 'start', seed: r.seed, p1Deck: host.deck, p2Deck: guest.deck, you: 'p2', foe: host.name, room: r.id });
      broadcastList();
      break;
    }

    case 'action': {
      const r = rooms.get(me.room || '');
      if (!r || !r.started) return;
      const from = r.players.find((p) => p.ws === ws);
      if (!from) return;
      r.seq += 1;
      const rec = { seq: r.seq, side: from.side, action: m.action };
      r.actions.push(rec);
      for (const p of r.players) if (p.ws !== ws) send(p.ws, { t: 'action', seq: rec.seq, side: rec.side, action: m.action });
      send(ws, { t: 'ack', seq: rec.seq });
      break;
    }

    /* a dropped player comes back: resend the seed and the whole action log so
       the board is rebuilt from the same deterministic start */
    case 'resume': {
      const r = rooms.get(String(m.id || me.room || '').toUpperCase());
      if (!r) return send(ws, { t: 'error', msg: 'الغرفة راحت' });
      const mine = r.players.find((p) => p.id === me.id);
      const other = r.players.find((p) => p.id !== me.id);
      if (!mine) return send(ws, { t: 'error', msg: 'مش من اللاعبين' });
      me.room = r.id;
      mine.ws = ws;
      send(ws, {
        t: 'start', seed: r.seed,
        p1Deck: r.players[0] ? r.players[0].deck : [], p2Deck: r.players[1] ? r.players[1].deck : [],
        you: mine.side, foe: other ? other.name : '', room: r.id, resume: true,
      });
      send(ws, { t: 'log', actions: r.actions });
      if (other) send(other.ws, { t: 'peer-back', msg: 'الخصم رجع' });
      break;
    }

    case 'leave':
      leave(ws);
      break;
  }
}

Deno.serve((req: Request) => {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req.headers.get('origin')) });
  if (url.pathname === '/health') return new Response('ok', { headers: cors(req.headers.get('origin')) });
  if (url.pathname !== '/ws') return new Response('King of Duel rooms', { headers: cors(req.headers.get('origin')) });
  if (req.headers.get('upgrade') !== 'websocket') return new Response('expected a websocket', { status: 400 });

  const { socket, response } = Deno.upgradeWebSocket(req);
  const id = 'c' + (++n);
  clients.set(socket, { id, name: 'لاعب', room: null });
  socket.onmessage = (ev) => {
    let m: Record<string, any>;
    try { m = JSON.parse(ev.data); } catch { return; }
    handle(socket, m).catch(() => send(socket, { t: 'error', msg: 'حصل خطأ' }));
  };
  socket.onclose = () => { leave(socket); clients.delete(socket); };
  socket.onerror = () => { /* the close handler cleans up */ };
  return response;
});
