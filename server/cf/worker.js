/* King of Duel — online rooms on Cloudflare Workers + Durable Objects.
   One Durable Object instance ("main") owns every room, so every message is
   serialised through it: the action order the two players see is the order the
   object handled. Clients keep their sockets through hibernation.
   Same protocol as server/server.js. */

export class Rooms {
  constructor(state, env) {
    this.state = state;
    this.rooms = new Map();
    this.clients = new Map();   // clientId -> { name, room, side }
    this.seq = 0;
  }

  /* ---- helpers ---- */
  hash(s) {
    // small, non-cryptographic: the password never leaves the object
    let h = 5381;
    const str = String(s);
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return String(h >>> 0);
  }
  newId() { return Math.random().toString(36).slice(2, 8).toUpperCase(); }
  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch (e) { /* gone */ } }
  all() { return this.state.getWebSockets(); }
  wsFor(clientId) {
    for (const ws of this.all()) {
      const a = ws.deserializeAttachment();
      if (a && a.id === clientId) return ws;
    }
    return null;
  }
  publicList() {
    const out = [];
    for (const r of this.rooms.values()) {
      if (r.private) continue;
      out.push({ id: r.id, name: r.name, players: r.players.length, full: r.players.length >= 2, started: r.started, host: r.hostName });
    }
    return out;
  }
  broadcastList() {
    const msg = JSON.stringify({ t: 'list', rooms: this.publicList() });
    for (const ws of this.all()) { try { ws.send(msg); } catch (e) {} }
  }

  /* ---- socket lifecycle ---- */
  async fetch(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id: 'c' + (++this.seq), name: 'لاعب', room: null });
    this.send(server, { t: 'welcome', id: 'c' + this.seq });
    this.send(server, { t: 'list', rooms: this.publicList() });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketClose(ws) {
    const a = ws.deserializeAttachment();
    if (a && a.room) this.leave(ws, a);
    try { ws.close(); } catch (e) {}
  }

  leave(ws, a) {
    const r = this.rooms.get(a.room);
    a.room = null;
    ws.serializeAttachment(a);
    if (!r) return;
    r.players = r.players.filter(p => p.id !== a.id);
    if (r.players.length === 0) this.rooms.delete(r.id);
    else {
      r.started = false;
      for (const p of r.players) { const w = this.wsFor(p.id); if (w) this.send(w, { t: 'peer-left', msg: 'الخصم خرج من الغرفة' }); }
    }
    this.broadcastList();
  }

  webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const a = ws.deserializeAttachment() || {};
    const touch = () => ws.serializeAttachment(a);

    switch (m.t) {
      case 'hello':
        a.name = String(m.name || 'لاعب').slice(0, 24); touch();
        this.send(ws, { t: 'welcome', id: a.id, name: a.name });
        this.send(ws, { t: 'list', rooms: this.publicList() });
        break;

      case 'list':
        this.send(ws, { t: 'list', rooms: this.publicList() });
        break;

      case 'create': {
        if (a.room) this.leave(ws, a);
        let rid = this.newId();
        while (this.rooms.has(rid)) rid = this.newId();
        const r = {
          id: rid, name: String(m.name || 'غرفة').slice(0, 24),
          private: !!m.pass, passHash: m.pass ? this.hash(m.pass) : null,
          hostName: a.name, players: [{ id: a.id, name: a.name, side: 'p1', deck: m.deck || [] }],
          started: false, seed: 0, actions: [], seq: 0,
        };
        this.rooms.set(rid, r);
        a.room = rid; touch();
        this.send(ws, { t: 'created', id: rid, name: r.name, private: r.private });
        this.broadcastList();
        break;
      }

      case 'join': {
        const r = this.rooms.get(String(m.id || '').toUpperCase());
        if (!r) { this.send(ws, { t: 'error', msg: 'الغرفة مش موجودة' }); return; }
        if (r.players.length >= 2) { this.send(ws, { t: 'error', msg: 'الغرفة كاملة' }); return; }
        if (r.passHash && this.hash(m.pass || '') !== r.passHash) { this.send(ws, { t: 'error', code: 'pass', msg: 'الباسورد غلط' }); return; }
        if (a.room) this.leave(ws, a);
        r.players.push({ id: a.id, name: a.name, side: 'p2', deck: m.deck || [] });
        a.room = r.id; touch();
        r.started = true;
        r.seed = (Date.now() % 100000) + 1;
        const host = r.players[0], guest = r.players[1];
        const hw = this.wsFor(host.id), gw = this.wsFor(guest.id);
        /* the same two deck lists, in the same order, to both players */
        if (hw) this.send(hw, { t: 'start', seed: r.seed, p1Deck: host.deck, p2Deck: guest.deck, you: 'p1', foe: guest.name, room: r.id });
        if (gw) this.send(gw, { t: 'start', seed: r.seed, p1Deck: host.deck, p2Deck: guest.deck, you: 'p2', foe: host.name, room: r.id });
        this.broadcastList();
        break;
      }

      case 'action': {
        const r = this.rooms.get(a.room || '');
        if (!r || !r.started) return;
        const from = r.players.find(p => p.id === a.id);
        if (!from) return;
        r.seq += 1;
        const rec = { seq: r.seq, side: from.side, action: m.action };
        r.actions.push(rec);
        for (const p of r.players) {
          if (p.id === a.id) continue;
          const w = this.wsFor(p.id);
          if (w) this.send(w, { t: 'action', seq: rec.seq, side: rec.side, action: m.action });
        }
        this.send(ws, { t: 'ack', seq: rec.seq });
        break;
      }

      case 'resume': {
        const r = this.rooms.get(String(m.id || a.room || '').toUpperCase());
        if (!r) { this.send(ws, { t: 'error', msg: 'الغرفة راحت' }); return; }
        const mine = r.players.find(p => p.id === a.id);
        const other = r.players.find(p => p.id !== a.id);
        if (!mine) { this.send(ws, { t: 'error', msg: 'مش من اللاعبين' }); return; }
        a.room = r.id; touch();
        this.send(ws, { t: 'start', seed: r.seed, p1Deck: r.players[0] ? r.players[0].deck : [], p2Deck: r.players[1] ? r.players[1].deck : [], you: mine.side, foe: other ? other.name : '', room: r.id, resume: true });
        this.send(ws, { t: 'log', actions: r.actions });
        if (other) { const w = this.wsFor(other.id); if (w) this.send(w, { t: 'peer-back', msg: 'الخصم رجع' }); }
        break;
      }

      case 'leave':
        this.leave(ws, a);
        break;
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      'Access-Control-Allow-Origin': 'https://king-of-duel.github.io',
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (url.pathname === '/health') return new Response('ok', { headers: cors });
    if (url.pathname !== '/ws') return new Response('King of Duel rooms', { headers: cors });
    if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('expected a websocket', { status: 400 });
    const id = env.ROOMS.idFromName('main');
    return env.ROOMS.get(id).fetch(request);
  },
};
