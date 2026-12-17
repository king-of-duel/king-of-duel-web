# Online rooms — how it works and where it can live

`server/server.js` serves the site and a WebSocket on `/ws`.

## Design
The duel is deterministic: both sides build the same game from one seed plus the
two deck lists the server hands out, so only **actions** travel.

- public rooms are listed in the lobby; password rooms are hidden and joined by
  code, and the server answers `code:'pass'` when the password is needed
- the host is `p1`, the guest is `p2`; the guest's client mirrors the board
  (sides, turn, pending, locks swap) so each player sees their own hand at the
  bottom
- `js/ui.js` gained one guard (the bot never plays an online turn) and a small
  `window.DuelNetHook` export; `js/net.js` wraps `Engine.applyAction`, the one
  place every player action passes through

## Local run
    npm install ws
    node server/server.js        # http://localhost:8099

## Tests
    node server/test-rooms.mjs   # lobby, password gate, join
    node server/test-sync.mjs    # a full turn handoff; prints STATES IDENTICAL

## Hosting (NOT deployed)
Static site stays on GitHub Pages; only the socket server needs a host.
The client takes the server address from `?ws=wss://host/ws` or `window.KOD_WS`.

- a **separate free Render account** (never the account that runs the academy
  service): free web services sleep after ~15 min idle, first join pays a ~50 s
  cold start
- **Deno Deploy free** (no card, WebSockets): needs a ~40 line port of this
  server to the Deno HTTP/WebSocket API
