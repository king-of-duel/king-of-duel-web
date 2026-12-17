/* King of Duel — online rooms server (local/standalone).
   Serves the site itself, so the page and the socket share one origin.
   Rooms: public or password-protected; two players; the server keeps the
   action order and relays each action to the other side. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 8099;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end('no'); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });
const rooms = new Map();      // id -> room
const clients = new Map();    // ws -> {id, name, room}
let seq = 0;

const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const newId = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const send = (ws, obj) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); };

function publicList() {
  const out = [];
  for (const r of rooms.values()) {
    if (r.private) continue;
    out.push({ id: r.id, name: r.name, players: r.players.length, full: r.players.length >= 2, started: !!r.started, host: r.hostName });
  }
  return out;
}
function broadcastList() {
  const msg = { t: 'list', rooms: publicList() };
  for (const ws of clients.keys()) send(ws, msg);
}
function roomState(r) {
  return { t: 'room', id: r.id, name: r.name, players: r.players.map(p => p.name), started: !!r.started };
}

wss.on('connection', (ws) => {
  const id = 'c' + (++seq);
  clients.set(ws, { id, name: 'لاعب', room: null });

  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const me = clients.get(ws);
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
        if (me.room) { leave(ws); }
        let rid = newId();
        while (rooms.has(rid)) rid = newId();
        const r = {
          id: rid, name: String(m.name || 'غرفة').slice(0, 24),
          private: !!m.pass, passHash: m.pass ? hash(m.pass) : null,
          hostName: me.name, players: [], started: false, seed: 0, actions: [], seq: 0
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
        if (!r) { return send(ws, { t: 'error', msg: 'الغرفة مش موجودة' }); }
        if (r.players.length >= 2) { return send(ws, { t: 'error', msg: 'الغرفة كاملة' }); }
        if (r.passHash && hash(m.pass || '') !== r.passHash) { return send(ws, { t: 'error', code: 'pass', msg: 'الباسورد غلط' }); }
        if (me.room) { leave(ws); }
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
        if (!r || !r.started) { return; }
        const from = r.players.find(p => p.ws === ws);
        if (!from) { return; }
        r.seq += 1;
        const rec = { seq: r.seq, side: from.side, action: m.action };
        r.actions.push(rec);
        for (const p of r.players) {
          if (p.ws === ws) continue;
          send(p.ws, { t: 'action', seq: rec.seq, side: rec.side, action: m.action });
        }
        send(ws, { t: 'ack', seq: rec.seq });
        break;
      }

      case 'resume': {
        const r = rooms.get(String(m.id || me.room || '').toUpperCase());
        if (!r) { return send(ws, { t: 'error', msg: 'الغرفة راحت' }); }
        const mine = r.players.find(p => p.id === me.id);
        const other = r.players.find(p => p.id !== me.id);
        if (!mine) { return send(ws, { t: 'error', msg: 'مش من اللاعبين' }); }
        me.room = r.id; mine.ws = ws;
        send(ws, { t: 'start', seed: r.seed, p1Deck: r.players[0] ? r.players[0].deck : [], p2Deck: r.players[1] ? r.players[1].deck : [], you: mine.side, foe: other ? other.name : '', room: r.id, resume: true });
        send(ws, { t: 'log', actions: r.actions });
        if (other) { send(other.ws, { t: 'peer-back', msg: 'الخصم رجع' }); }
        break;
      }

      case 'resync':
        send(ws, { t: 'log', actions: (rooms.get(me.room || '') || { actions: [] }).actions });
        break;

      case 'leave':
        leave(ws);
        break;
    }
  });

  ws.on('close', () => { leave(ws); clients.delete(ws); });
  ws.on('error', () => {});
});

function leave(ws) {
  const me = clients.get(ws);
  if (!me || !me.room) return;
  const r = rooms.get(me.room);
  me.room = null;
  if (!r) return;
  r.players = r.players.filter(p => p.ws !== ws);
  if (r.players.length === 0) { rooms.delete(r.id); }
  else {
    for (const p of r.players) send(p.ws, { t: 'peer-left', msg: 'الخصم خرج من الغرفة' });
    r.started = false;
  }
  broadcastList();
}

server.listen(PORT, () => console.log('King of Duel rooms on http://localhost:' + PORT));
