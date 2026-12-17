/* King of Duel — online rooms (public lobby + password rooms + turn sync).
   The duel itself is deterministic: both sides build the same game from one
   seed and the two deck lists the server hands out, then only ACTIONS travel.
   Player one is the host's board; the guest plays the same board mirrored,
   so each person sees their own hand at the bottom. */
(function () {
  'use strict';

  var hook = null;
  var ws = null;
  var applying = false;        // true while a remote action is being applied
  var mirrored = false;        // this client is the guest (side p2)
  var roomId = null, roomName = '';
  var myRoom = null;            // room we are seated in, for resume after a drop
  var replay = false;           // rebuilding from the server log after a drop
  var retry = 0;
  var wantRoom = null;         // room id we are trying to join (password flow)
  var myName = localStorage.getItem('kod.net.name') || ('لاعب' + Math.floor(Math.random() * 900 + 100));

  var AR = document.documentElement.lang !== 'en';

  function swapSide(s) { return s === 'p1' ? 'p2' : (s === 'p2' ? 'p1' : s); }

  /* the guest keeps the same authoritative game as the host but sees it from
     the other chair: sides, turn, pending and the per-side locks all swap */
  function swapState(st) {
    var o = JSON.parse(JSON.stringify(st));
    var p1 = o.players.p1;
    o.players.p1 = o.players.p2;
    o.players.p2 = p1;
    o.active = swapSide(o.active);
    if (o.pending && o.pending.side) { o.pending.side = swapSide(o.pending.side); }
    if (o.lock) { var l = o.lock.p1; o.lock.p1 = o.lock.p2; o.lock.p2 = l; }
    if (o.lockActive) { var la = o.lockActive.p1; o.lockActive.p1 = o.lockActive.p2; o.lockActive.p2 = la; }
    if (o.extraAttack) { var ea = o.extraAttack.p1; o.extraAttack.p1 = o.extraAttack.p2; o.extraAttack.p2 = ea; }
    return o;
  }
  function swapAction(a) {
    var o = JSON.parse(JSON.stringify(a));
    if (o && o.side) { o.side = swapSide(o.side); }
    return o;
  }

  /* ---------------- socket ---------------- */
  /* the socket lives on the same origin when the site and the rooms server
     are served together; on static hosting point it at the server instead:
     window.KOD_WS = 'wss://host/ws' or ?ws=wss://host/ws */
  function url() {
    var q = new URLSearchParams(location.search).get('ws');
    if (q) { return q; }
    if (window.KOD_WS) { return window.KOD_WS; }
    var proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return proto + '//' + location.host + '/ws';
  }
  function connect(done) {
    if (ws && ws.readyState === 1) { return done && done(); }
    try { ws = new WebSocket(url()); } catch (e) { return status(t('لا يقدر يتصل بالسيرفر', 'cannot reach the server')); }
    ws.onopen = function () {
      send({ t: 'hello', name: myName });
      if (done) { done(); }
    };
    ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      onMessage(m);
    };
    ws.onclose = function () {
      ws = null;
      if (!window.DuelNet.active || !myRoom) { return; }
      status(t('الاتصال انقطع — بحاول أرجع', 'connection lost — reconnecting'));
      retry += 1;
      if (retry > 6) { window.DuelNet.active = false; status(t('مش قادر أرجع للغرفة', 'could not rejoin the room')); return; }
      setTimeout(function () {
        connect(function () {
          retry = 0;
          send({ t: 'resume', id: myRoom });
        });
      }, Math.min(1000 * retry, 5000));
    };
  }
  function send(o) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); } }

  function onMessage(m) {
    switch (m.t) {
      case 'welcome': break;
      case 'list': renderList(m.rooms); break;
      case 'created':
        roomId = m.id; roomName = m.name;
        status(t('الغرفة اتفتحت: ' + m.id + ' — استنى الخصم', 'room open: ' + m.id + ' — waiting for the other player'));
        break;
      case 'start': startDuel(m); break;
      case 'action': remoteAction(m); break;
      case 'error':
        status(m.msg);
        if (m.code === 'pass') { askPass(); }
        break;
      case 'peer-left':
        status(m.msg);
        window.DuelNet.active = false;
        myRoom = null;
        break;
      case 'peer-back':
        status(t('الخصم رجع', 'opponent is back'));
        break;
      case 'log':
        /* after a drop the board is rebuilt from the seed, then every action
           the server kept is replayed in order, so both sides land on the same
           position without the server ever running the game itself */
        if (replay) {
          replay = false;
          (m.actions || []).forEach(function (rec) {
            var act = mirrored ? swapAction(rec.action) : rec.action;
            applying = true;
            try { hook.applyRemote(act); } finally { applying = false; }
          });
          status(t('رجعت للغرفة — الصورة اتزامنت', 'rejoined — board resynced'));
        }
        break;
    }
  }

  /* ---------------- duel ---------------- */
  function startDuel(m) {
    hook = window.DuelNetHook;
    if (!hook) { return status('no hook'); }
    if (m.room) { myRoom = m.room; }
    replay = !!m.resume;
    mirrored = m.you === 'p2';
    window.DuelNet.active = true;
    window.DuelNet.side = m.you;
    var st = hook.startOnline({ seed: m.seed, myDeck: m.myDeck, foeDeck: m.foeDeck, you: m.you });
    if (mirrored) { hook.setState(swapState(st)); }
    closePanel();
    status('');
  }

  function remoteAction(m) {
    if (!window.DuelNet.active || !hook) { return; }
    var act = mirrored ? swapAction(m.action) : m.action;
    applying = true;
    try { hook.applyRemote(act); } finally { applying = false; }
  }

  /* every action the local player takes goes through the engine; wrapping it
     here is the one place that catches all of them, whichever button fired */
  function wrapEngine() {
    var E = window.PharaohEngine;
    if (!E || E.__netWrapped) { return; }
    var orig = E.applyAction;
    E.applyAction = function (state, action) {
      var next = orig.call(this, state, action);
      if (window.DuelNet.active && !applying && next && next !== state) {
        send({ t: 'action', action: mirrored ? swapAction(action) : action });
      }
      return next;
    };
    E.__netWrapped = true;
  }

  /* ---------------- lobby UI ---------------- */
  var panel, listEl, statusEl, passBox;
  function t(ar, en) { return AR ? ar : en; }

  function css() {
    var s = document.createElement('style');
    s.textContent = [
      '#net-panel{position:fixed;inset:0;background:rgba(6,8,16,.92);z-index:9000;display:none;align-items:center;justify-content:center;font-family:inherit;color:#f3e6c8;direction:rtl}',
      '#net-panel.on{display:flex}',
      '#net-box{width:min(520px,92vw);max-height:86vh;overflow:auto;background:linear-gradient(180deg,#1b1f33,#12141f);border:1px solid #6d5a2a;border-radius:16px;padding:18px}',
      '#net-box h3{margin:0 0 12px;font-size:18px;color:#f0d98a}',
      '#net-box .row{display:flex;gap:8px;margin:8px 0;align-items:center}',
      '#net-box input{flex:1;min-width:0;padding:9px 10px;border-radius:10px;border:1px solid #3a3f55;background:#0d1019;color:#f3e6c8;font:inherit}',
      '#net-box button{padding:9px 14px;border-radius:10px;border:1px solid #6d5a2a;background:#2a2418;color:#f0d98a;font:inherit;cursor:pointer}',
      '#net-box button.primary{background:#3a2f14;border-color:#c9a227}',
      '#net-list{margin-top:10px;display:flex;flex-direction:column;gap:6px}',
      '.net-room{display:flex;justify-content:space-between;align-items:center;padding:9px 12px;border:1px solid #33384d;border-radius:10px;background:#151a28;cursor:pointer}',
      '.net-room small{opacity:.75}',
      '#net-status{min-height:18px;margin-top:8px;font-size:13px;color:#c9a227}',
      '#net-close{position:absolute;top:14px;left:16px}'
    ].join('');
    document.head.appendChild(s);
  }

  function build() {
    css();
    panel = document.createElement('div');
    panel.id = 'net-panel';
    panel.innerHTML =
      '<div id="net-box">' +
      '<h3>' + t('غرف أونلاين', 'Online rooms') + '</h3>' +
      '<div class="row"><input id="net-name" maxlength="24" placeholder="' + t('اسمك', 'your name') + '">' +
      '<button id="net-refresh">' + t('تحديث', 'refresh') + '</button></div>' +
      '<div class="row"><input id="net-room-name" maxlength="24" placeholder="' + t('اسم الغرفة', 'room name') + '">' +
      '<input id="net-pass" maxlength="24" placeholder="' + t('باسورد (اختياري)', 'password (optional)') + '">' +
      '<button class="primary" id="net-create">' + t('افتح غرفة', 'create') + '</button></div>' +
      '<div class="row"><input id="net-code" maxlength="8" placeholder="' + t('كود الغرفة', 'room code') + '">' +
      '<button id="net-join-code">' + t('دخول بالكود', 'join by code') + '</button></div>' +
      '<div id="net-list"></div>' +
      '<div id="net-status"></div>' +
      '<div class="row"><button id="net-close">' + t('إغلاق', 'close') + '</button>' +
      '<button id="net-leave">' + t('خروج من الغرفة', 'leave room') + '</button></div>' +
      '</div>';
    document.body.appendChild(panel);
    listEl = panel.querySelector('#net-list');
    statusEl = panel.querySelector('#net-status');
    panel.querySelector('#net-name').value = myName;
    panel.querySelector('#net-close').onclick = closePanel;
    panel.querySelector('#net-leave').onclick = function () {
      send({ t: 'leave' });
      window.DuelNet.active = false;
      myRoom = null;
      closePanel();
      status('');
    };
    panel.querySelector('#net-refresh').onclick = function () { connect(function () { send({ t: 'list' }); }); };
    panel.querySelector('#net-join-code').onclick = function () {
      var code = (panel.querySelector('#net-code').value || '').trim().toUpperCase();
      if (!code) { return status(t('اكتب كود الغرفة', 'enter the room code')); }
      myName = panel.querySelector('#net-name').value.trim() || myName;
      localStorage.setItem('kod.net.name', myName);
      joinRoom(code, '');
    };
    panel.querySelector('#net-create').onclick = function () {
      var nm = panel.querySelector('#net-room-name').value.trim() || (myName + ' room');
      var pw = panel.querySelector('#net-pass').value;
      myName = panel.querySelector('#net-name').value.trim() || myName;
      localStorage.setItem('kod.net.name', myName);
      connect(function () { send({ t: 'create', name: nm, pass: pw, deck: hook.myDeck() }); });
    };
  }

  function openPanel() {
    hook = window.DuelNetHook;
    wrapEngine();
    if (!panel) { build(); }
    panel.classList.add('on');
    connect(function () { send({ t: 'list' }); });
  }
  function closePanel() { if (panel) { panel.classList.remove('on'); } }
  function status(msg) { if (statusEl) { statusEl.textContent = msg || ''; } }

  function renderList(rooms) {
    if (!listEl) { return; }
    listEl.innerHTML = '';
    if (!rooms.length) {
      listEl.innerHTML = '<div style="opacity:.7;font-size:13px">' + t('مفيش غرف مفتوحة دلوقتي', 'no open rooms right now') + '</div>';
      return;
    }
    rooms.forEach(function (r) {
      var d = document.createElement('div');
      d.className = 'net-room';
      d.innerHTML = '<span>' + r.name + ' <small>(' + r.players + '/2)</small></span>' +
        '<button>' + (r.full ? t('كاملة', 'full') : t('دخول', 'join')) + '</button>';
      d.querySelector('button').onclick = function () {
        if (r.full) { return; }
        myName = panel.querySelector('#net-name').value.trim() || myName;
        localStorage.setItem('kod.net.name', myName);
        joinRoom(r.id, '');
      };
      listEl.appendChild(d);
    });
  }

  /* join with whatever we have; the server says when a password is needed,
     and only then do we ask for one (a listed public room never asks) */
  function joinRoom(id, pass) {
    wantRoom = id;
    connect(function () { send({ t: 'join', id: id, pass: pass || '', deck: hook.myDeck() }); });
  }
  function askPass() {
    var pw = window.prompt(t('اكتب باسورد الغرفة', 'room password'));
    if (pw === null) { return; }
    joinRoom(wantRoom, pw);
  }

  window.DuelNet = {
    active: false, side: null,
    open: openPanel,
    swapState: swapState,
    leave: function () { send({ t: 'leave' }); window.DuelNet.active = false; }
  };

  window.addEventListener('load', function () {
    wrapEngine();
    var b = document.getElementById('btn-online');
    if (b) { b.addEventListener('click', openPanel); }
  });
})();
