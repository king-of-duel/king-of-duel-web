/* =========================================================================
   PORTRAIT 9:16 BOARD — layout, layer stack and the lifted card.

   board916.css holds the geometry; this file decides the scale, builds the
   layers that are not in the markup (the two plate images, the opponent's
   card backs, the lift overlay) and wires tapping a hand card to the lifted
   card. Portrait only: the board is a 1080x1920 stage, scaled by one unit so
   nothing is stretched, and centred when the screen is a different shape.
   ========================================================================= */
(function () {
  'use strict';

  var STAGE_W = 1080, STAGE_H = 1620;   /* 1024x1536 reference scaled evenly to a 1080-wide stage */
  var root = document.documentElement;

  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (parent) { parent.appendChild(e); }
    return e;
  }

  /* ---------------------------- the scale ---------------------------- */
  function fit() {
    var vw = window.innerWidth || STAGE_W;
    var vh = window.innerHeight || STAGE_H;
    var portrait = vh >= vw;
    root.setAttribute('data-p916', portrait ? 'on' : 'off');
    /* the width sets the unit, so the field is as wide as the phone and every
       cell stays 2:3; the hand band takes whatever height is left between the
       plate and the HUD, so the board fills the screen instead of floating */
    /* the painting fills the screen in both directions; the hud, the hand and
       the buttons are pinned to the viewport afterwards, so nothing that sits
       on the painting can be cropped by it */
    /* a phone matches the stage's own ratio, so cover and fit agree there. A
       tablet is wider than the stage: covering it would push the last board row
       and the hand past the bottom edge, so on anything wider than the stage the
       board fits instead and the painting takes a margin at the sides. */
    /* the whole board is scaled to the phone's width, never cropped: his
       painting is 2:3 and the phone is taller, so the stage fits the width and
       is centred vertically, with the hand band and the bottom bar inside it */
    /* web build: the visible viewport can be shorter than the stage (mobile
       browser chrome), and the hand band + HUD + phase buttons live below the
       stage's own 1620px: the content really ends at 1977 design pixels. Cap the
       unit so that whole stack fits the visible height, and never centre the
       stage so low that the stack falls under the fold. */
    var STAGE_CONTENT_H = 1977;
    var u = Math.min(vw / STAGE_W, vh / STAGE_CONTENT_H);
    var ox = Math.round((vw - STAGE_W * u) / 2);
    var oy = Math.min(Math.round((vh - STAGE_H * u) / 2), Math.round(vh - STAGE_CONTENT_H * u));
    var hudTop = oy + (1390 * STAGE_W / 1024) * u; /* matches the lower HUD's measured y=1390 in the 1024x1536 reference */
    var handH = (122 * STAGE_W / 1024) * u; /* the hand strip is 122 source pixels high */
    layoutHand();
    decorate();
    root.style.setProperty('--u', u.toFixed(6) + 'px');
    root.style.setProperty('--ox', ox.toFixed(2) + 'px');
    root.style.setProperty('--oy', oy.toFixed(2) + 'px');
    root.style.setProperty('--hud-top', hudTop.toFixed(2) + 'px');
    root.style.setProperty('--hand-h', handH.toFixed(2) + 'px');
    /* at ratios where the stage is taller than the screen the top row would sit
       above the viewport. One shift moves the whole row together, so its parts
       keep their spacing; at a ratio where the stage fits it is exactly zero */
    var topShift = Math.max(0, 4 * u - (oy + 21.1 * u));
    root.style.setProperty('--topshift', topShift.toFixed(2) + 'px');
  }

  /* --------------------------- the layers --------------------------- */
  var built = false;
  function build() {
    if (built) { return; }
    var game = document.getElementById('screen-game');
    if (!game) { return; }
    built = true;

    /* The upper field is split into independently replaceable art layers.
       Each crop keeps its source coordinates; the small overlaps contain the
       same original pixels so there is no seam between adjacent layers. */
    var upper = el('div', 'b916-plate b916-layer-stack', game);
    upper.id = 'b916-upper';
    upper.setAttribute('aria-hidden', 'true');
    var boardLayers = [
      ['b916-layer-top', 'img/board916/layer-top-frame.webp'],
      ['b916-layer-opponent-monsters', 'img/board916/layer-opponent-monsters.webp'],
      ['b916-layer-opponent-spells', 'img/board916/layer-opponent-spells.webp'],
      ['b916-layer-center-divider', 'img/board916/layer-center-divider.webp'],
      ['b916-layer-player-monsters', 'img/board916/layer-player-monsters.webp'],
      ['b916-layer-player-spells', 'img/board916/layer-player-spells.webp']
    ];
    boardLayers.forEach(function (layer) {
      var art = el('img', 'b916-art-layer', upper);
      art.id = layer[0];
      art.src = layer[1];
      art.alt = '';
      art.draggable = false;
      art.setAttribute('aria-hidden', 'true');
    });

    /* the painting's own last four rows, stretched straight down behind the
       hand band. At 9:16 the painting stops well above the hand and the bare
       screen showed through as a black strip; this continues the painting from
       its exact bottom edge, so the join is the same pixels and there is no
       line to see at any ratio. */
    var tail = el('img', 'b916-plate', game);
    tail.id = 'b916-tail';
    tail.src = 'img/board916/base-tail.webp';
    tail.alt = '';

    /* the glow at the painting's foot dies into the hand band's own colour, so
       the join reads as the table going on rather than a bright slab */
    var fade = el('div', '', game);
    fade.id = 'b916-tailfade';

    /* the HUD band, the same painting under the player's data */
    var hud = el('img', 'b916-plate', game);
    hud.id = 'b916-hud';
    hud.src = 'img/board916/hud-band.webp';
    hud.alt = '';

    /* the opponent's hand: card backs only, in his top strip */
    var foe = el('div', '', game);
    foe.id = 'b916-foehand';

    /* the lifted card */
    var lift = el('div', '', game);
    lift.id = 'lift';
    el('div', 'lift-scrim', lift);
    var holder = el('div', 'lift-card', lift);

    /* closing the lift lets the same tap land where the player aimed, so the
       two-tap summon still works: tap a card to read it, tap it again to play
       it, and the second tap is not swallowed by the overlay */
    lift.addEventListener('click', function (ev) {
      var x = ev.clientX, y = ev.clientY;
      lift.classList.remove('on');
      holder.innerHTML = '';
      if (!x && !y) { return; }
      var under = document.elementFromPoint(x, y);
      if (!under) { return; }
      var target = under.closest ? (under.closest('.card') || under.closest('.slot') || under.closest('.zones') || under) : under;
      if (target && target !== lift && !lift.contains(target)) {
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { lift.classList.remove('on'); holder.innerHTML = ''; }
    });

    /* tapping a hand card lifts that card, once, so its own text box can be
       read; tapping again or anywhere else puts it back. A card that is
       already selected is being summoned, so it does not lift. */
    var hand = document.getElementById('hand-p1');
    if (hand) {
      hand.addEventListener('click', function (ev) {
        var card = ev.target && ev.target.closest ? ev.target.closest('.card') : null;
        if (!card) { return; }
        /* portrait has the panel under the hand: the card is read there, so the
           lifted sheet would only cover the board and dim the panel */
        var pv = document.getElementById('hand-preview');
        if (pv && pv.offsetParent !== null) { return; }
        /* already selected means this tap is the summon, not a read */
        if (card.classList.contains('selected')) { return; }
        setTimeout(function () {
          holder.innerHTML = '';
          var clone = card.cloneNode(true);
          /* the engine fits the name to the small hand band with an inline
             size; on the big card that size is wrong, so it goes and the
             lifted face sizes its own name and then fits the description */
          var nm = clone.querySelector('.c-name');
          if (nm) { nm.style.removeProperty('font-size'); }
          holder.appendChild(clone);
          lift.classList.add('on');
          fitLifted(holder);
        }, 0);
      }, true);
    }

    /* the opponent's hand count drives the backs */
    var count = 0;
    function backs() {
      var src = document.getElementById('foe-hand');
      var n = src ? parseInt(src.textContent, 10) : 0;
      if (!(n >= 0)) { n = 0; }
      n = Math.min(n, 8);
      if (n === count) { return; }
      count = n;
      foe.innerHTML = '';
      for (var i = 0; i < n; i++) { el('div', 'bh-back', foe); }
    }
    backs();
    var watch = document.getElementById('foe-hand');
    if (watch && window.MutationObserver) {
      new MutationObserver(backs).observe(watch, { childList: true, characterData: true, subtree: true });
    }
    setInterval(backs, 700);
    var handEl = document.getElementById('hand-p1');
    if (handEl && window.MutationObserver) {
      new MutationObserver(layoutHand).observe(handEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    setInterval(layoutHand, 900);
    setInterval(decorate, 700);

    /* the pause sheet keeps a way in: tapping your own avatar opens it */
    var av = document.getElementById('hero-p1');
    if (av) {
      av.style.pointerEvents = 'auto';
      av.addEventListener('click', function () {
        var b = document.getElementById('btn-pause');
        if (b) { b.click(); }
      });
    }
  }

  /* the lifted face sizes its own text: the description steps down until it
     fits his text box, never below the floor, and the name fits its bar */
  function fitLifted(holder) {
    var card = holder.querySelector('.card, .minion');
    if (!card) { return; }
    var name = card.querySelector('.c-name');
    if (name) {
      name.style.fontSize = '';
      var base = parseFloat(getComputedStyle(name).fontSize) || 18;
      var guard = 0;
      while (guard++ < 24 && name.scrollWidth > name.clientWidth + 1 && base > 8) {
        base -= 0.6;
        name.style.setProperty('font-size', base.toFixed(2) + 'px', 'important');
      }
    }
    var text = card.querySelector('.c-text');
    if (!text) { return; }
    text.style.fontSize = '';
    var size = parseFloat(getComputedStyle(text).fontSize) || 22;
    var floor = size * 0.62;
    var n = 0;
    while (n++ < 40 && text.scrollHeight > text.clientHeight + 1 && size > floor) {
      size -= 0.5;
      text.style.setProperty('font-size', size.toFixed(2) + 'px', 'important');
    }
  }

  /* the frame is chosen by the card's element and its stars by its level, so
     each card element is stamped from the live game state: the uid on the
     element gives the cardId, the card gives element, level and fusion */
  function cardMap() {
    var out = {};
    var st = window.PHARAOH && window.PHARAOH.getState && window.PHARAOH.getState();
    if (!st || !st.players) { return out; }
    ['p1', 'p2'].forEach(function (k) {
      var p = st.players[k];
      if (!p) { return; }
      ['hand', 'monsters', 'spells', 'grave', 'deck'].forEach(function (z) {
        (p[z] || []).forEach(function (e) { if (e && e.uid) { out[e.uid] = e.cardId || e.id; } });
      });
    });
    return out;
  }
  function decorate() {
    var cards = document.querySelectorAll('#screen-game .card');
    if (!cards.length) { return; }
    var map = null;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var uid = c.getAttribute('data-uid');
      if (!uid) { continue; }
      if (!map) { map = cardMap(); }
      var id = map[uid];
      var card = (id && window.PharaohEngine && window.PharaohEngine.card) ? window.PharaohEngine.card(id) : null;
      if (!card || card.type !== 'monster') { continue; }
      if (c.getAttribute('data-el') !== card.element) { c.setAttribute('data-el', card.element); }
      var fus = (card.fusion || card.fusionFrom) ? '1' : '0';
      if (c.getAttribute('data-fusion') !== fus) { c.setAttribute('data-fusion', fus); }
      var stars = c.querySelector('.b916-stars');
      if (!stars) {
        if (c.classList.contains('has-face')) { continue; }
        stars = document.createElement('div');
        stars.className = 'b916-stars';
        for (var n = 0; n < 8; n++) { stars.appendChild(document.createElement('i')); }
        var bnd = c.querySelector('.c-band');
        (bnd || c).appendChild(stars);
      }
      var lv = Math.min(8, Math.max(0, parseInt(card.level, 10) || 0));
      for (var q = 0; q < 8; q++) {
        var it = stars.children[q];
        if (it) { it.className = q < lv ? 'on' : ''; }
      }
    }
  }

  /* the hand holds as many cards as the deck deals, so its width and its
     overlap are worked out from the count: no overlap at all while the cards
     fit, and never enough to cover a neighbouring card's plates */
  function layoutHand() {
    var hand = document.getElementById('hand-p1');
    if (!hand) { return; }
    var n = hand.querySelectorAll('.card').length;
    if (!n) { return; }
    /* the painting is wider than the screen at cover scale, so the hand is
       laid out against the visible width, not the stage width */
    var uu = Math.max((window.innerWidth || STAGE_W) / STAGE_W, (window.innerHeight || STAGE_H) / STAGE_H);
    var avail = Math.max(600, (window.innerWidth || STAGE_W) / uu - 56);
    /* the field gave its spare height back to the hand, so a hand card is the
       full designed width and the fan takes the overlap it needs */
    var maxOv = 26;
    var w = 252;
    if (n > 1) { w = Math.min(252, Math.max(150, (avail + (n - 1) * maxOv) / n)); }
    var ov = n > 1 ? Math.max(0, (n * w - avail) / (n - 1)) : 0;
    hand.style.setProperty('--hand-w', w.toFixed(2));
    hand.style.setProperty('--hand-ov', Math.min(ov, 40).toFixed(2));
  }

  function boot() {
    fit();
    build();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', function () { setTimeout(fit, 60); });
    /* the game screen is built once; make sure the layers are there even if
       this file runs before the markup is parsed */
    if (!document.getElementById('screen-game')) {
      document.addEventListener('DOMContentLoaded', build);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
