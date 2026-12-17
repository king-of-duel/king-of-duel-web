/* =========================================================================
   روح الفرعون — الواجهة
   Screens, rendering, touch input, animations. All rules live in engine.js;
   this file only draws state and forwards actions.
   ========================================================================= */
(function () {
  'use strict';

  var Engine = window.PharaohEngine;
  var AI = window.PharaohAI;
  var Art = window.PharaohArt;
  var DATA = window.PHARAOH_DATA;

  /* the build that is running, written by tools/build-apk.sh */
  (function stampBuild() {
    var b = window.BUILD_STAMP;
    if (!b) { return; }
    var txt = 'v' + b.version + ' (' + b.code + ') ' + b.at + ' ' + b.id;
    var put = function () {
      var el = document.getElementById('build-stamp');
      if (el) { el.textContent = txt; }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', put);
    } else { put(); }
  })();
  var FX = window.PharaohFX || {
    sfx: function () {}, lunge: function () {}, flash: function () {},
    shake: function () {}, hit: function () {}, summon: function () {},
    tick: function () {}, turnBeat: function () {}, thinking: function () {},
    prep: function () {}, setPace: function () {}, pace: function () { return 1; },
    setMuted: function () {}, muted: function () { return false; }
  };

  var LS_DECK = 'pharaoh.deck.v1';
  var LS_CUSTOM = 'pharaoh.custom.v1';
  var LS_DIFF = 'pharaoh.diff.v1';
  var LS_WORLD = 'pharaoh.world.v1';
  var LS_ARENA = 'sijal.arena.v2';

  var state = null;
  var difficulty = localStorage.getItem(LS_DIFF) || 'normal';
  var selected = null;
  var legalCache = [];
  var customCards = [];
  var deckDraft = [];
  var DECKFILTER_KEY = 'sijal.deckfilter.v1';
  var deckFilter = (function () {
    var f = { q: '', element: 'all', set: 'all', type: 'all' };
    try {
      var saved = JSON.parse(localStorage.getItem(DECKFILTER_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        if (typeof saved.element === 'string') { f.element = saved.element; }
        if (typeof saved.set === 'string') { f.set = saved.set; }
        if (typeof saved.type === 'string') { f.type = saved.type; }
      }
    } catch (e) {}
    return f;
  })();
  function saveDeckFilter() {
    try {
      localStorage.setItem(DECKFILTER_KEY, JSON.stringify({ element: deckFilter.element, set: deckFilter.set, type: deckFilter.type }));
    } catch (e) {}
  }
  var world = localStorage.getItem(LS_WORLD) || 'egypt';

  /* ---------------- saved progress ----------------
     wins, losses, streaks and the per-world record. Everything a finished game
     needs to remember between sessions lives here. */
  var LS_PROG = 'sijal.progress.v1';
  function blankProgress() {
    return { wins: 0, losses: 0, streak: 0, best: 0, worlds: {}, last: null, seen: false };
  }
  function loadProgress() {
    var p = readJSON(LS_PROG, null);
    if (!p || typeof p !== 'object') { return blankProgress(); }
    var out = blankProgress();
    Object.keys(out).forEach(function (k) { if (p[k] !== undefined) { out[k] = p[k]; } });
    if (!out.worlds || typeof out.worlds !== 'object') { out.worlds = {}; }
    return out;
  }
  var progress = loadProgress();
  function saveProgress() { writeJSON(LS_PROG, progress); }
  /* every world is open from the first launch; progress only records what was played */
  function worldIds() { return (DATA.sets || []).map(function (x) { return x.id; }); }
  function unlockedCount() { return worldIds().length; }
  function playedCount() {
    var n = 0;
    worldIds().forEach(function (id) { if (progress.worlds[id]) { n += 1; } });
    return n;
  }
  function isWorldUnlocked() { return true; }
  /* three floors on the same board: only the artwork and the palette change */
  var ARENAS = {
    /* the crystal field is the main field now; the other floors stay in the
       package so the theme layer can still swap to them */
    crystal: { img: 'img/field-win-crystal.webp', ar: 'البلورة', en: 'Crystal' },
    egypt: { img: 'img/field-win-egypt.webp', ar: 'معبد الفراعنة', en: 'Temple' },
    city: { img: 'img/field-win-city.webp', ar: 'المدينة', en: 'City' },
    space: { img: 'img/field-win-space.webp', ar: 'الفضاء', en: 'Space' }
  };
  /* the arenas the player can pick right now. The city artwork and its rules
     stay in the package (ARENAS.city, css/arena-cells.css); switching it back
     on is this one list, nothing else. */
  var ARENAS_ON = ['crystal'];
  var ARENA_ORDER = ARENAS_ON.slice();
  var arena = localStorage.getItem(LS_ARENA) || 'crystal';
  if (!ARENAS[arena] || ARENAS_ON.indexOf(arena) < 0) { arena = 'crystal'; }
  var editingId = null;
  var aiTimer = null;
  var busy = false;

  /* ---------------- storage ---------------- */
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* blocked */ }
  }

  /* ---------------- card text for custom cards ---------------- */
  /* text for a card the player makes in the editor: written from its own
     numbers, so the words can never drift away from what the card does */
  var EFFECT_AR = {
    destroyMonster: 'دمّر مخلوق واحد عند الخصم.',
    damage: 'ألحق {n} ضرر بخصمك.',
    buffAtk: 'زوّد هجوم مخلوق واحد عندك بـ{n} لحد آخر الدور.',
    buffDef: 'زوّد دفاع مخلوق واحد عندك بـ{n} لحد آخر الدور.',
    draw: 'اسحب {n} كارت.',
    destroySpellTrap: 'دمّر تعويذة أو فخ للخصم.',
    negateAttackDestroy: 'لما الخصم يهجم: ألغي الهجوم ودمّر المهاجم.',
    damageOnAttack: 'لما الخصم يهجم: ألحق {n} ضرر بالخصم.',
    destroySummon: 'لما الخصم يستدعي مخلوق: دمّره.',
    negateSpell: 'لما الخصم يفعّل تعويذة: ألغيها.'
  };
  var EFFECT_EN = {
    destroyMonster: 'Destroy 1 monster your opponent controls.',
    damage: 'Inflict {n} damage to your opponent.',
    buffAtk: 'One monster you control gains {n} ATK until the end of this turn.',
    buffDef: 'One monster you control gains {n} DEF until the end of this turn.',
    draw: 'Draw {n} card(s).',
    destroySpellTrap: 'Destroy 1 Spell or Trap your opponent controls.',
    negateAttackDestroy: 'When your opponent attacks: negate the attack and destroy the attacker.',
    damageOnAttack: 'When your opponent attacks: inflict {n} damage to your opponent.',
    destroySummon: 'When your opponent summons a monster: destroy it.',
    negateSpell: 'When your opponent activates a Spell: negate it.'
  };
  var KW_AR = { pierce: 'اختراق', direct: 'هجوم مباشر' };
  var KW_EN = { pierce: 'Pierce', direct: 'Direct attack' };

  function effectText(eff, lang) {
    if (!eff || !eff.kind) { return ''; }
    var table = lang === 'en' ? EFFECT_EN : EFFECT_AR;
    var tpl = table[eff.kind];
    if (!tpl) { return ''; }
    return tpl.replace('{n}', String(eff.amount || 0));
  }

  function cardTextOf(c, lang) {
    var L = lang || (en() ? 'en' : 'ar');
    var out = effectText(c.effect, L);
    if (c.type === 'monster') {
      var kws = (c.keywords || []).map(function (k) {
        return L === 'en' ? (KW_EN[k] || k) : (KW_AR[k] || k);
      });
      if (kws.length) { out = kws.join(' · ') + (out ? ' — ' + out : ''); }
      if (!out) { out = L === 'en' ? 'A plain monster with no effect.' : 'مخلوق بسيط بلا تأثير.'; }
    }
    if (!out && c.type === 'spell') { out = L === 'en' ? 'A spell with no effect.' : 'تعويذة بلا تأثير.'; }
    if (!out && c.type === 'trap') { out = L === 'en' ? 'A trap with no effect.' : 'فخ بلا تأثير.'; }
    return out;
  }

  /* ---------------- card element ---------------- */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  var EL_AR = { fire: 'نار', water: 'ماء', earth: 'أرض', wind: 'ريح', light: 'نور', dark: 'ظلام', neutral: 'عام' };
  var EL_EN = { fire: 'Fire', water: 'Water', earth: 'Earth', wind: 'Wind', light: 'Light', dark: 'Dark', neutral: 'Neutral' };
  var KIND_EN = { monster: 'Monster', creature: 'Creature', spell: 'Spell', trap: 'Trap' };
  var KW_EN = { taunt: 'Taunt', rush: 'Rush', shield: 'Shield', poison: 'Poison',
    thorns: 'Thorns', growth: 'Growth', veteran: 'Veteran' };
  var LANG = 'ar';
  try { LANG = localStorage.getItem('sijal.lang') === 'en' ? 'en' : 'ar'; } catch (e) { LANG = 'ar'; }
  function en() { return LANG === 'en'; }
  var KIND_AR = { monster: 'وحش', creature: 'وحش', spell: 'تعويذة', trap: 'فخ' };
  /* ---------------- the nine spell and trap types ----------------
     Each type has its own glyph on the card face and its own word, so the type
     is readable at hand size without reading the text. The shapes are drawn
     here rather than painted, so they stay sharp at every size. */
  var SUB_AR = { normal: 'عادية', cont: 'مستمرة', equip: 'تجهيز', quick: 'سريعة',
    field: 'ميدان', ritual: 'طقوس', counter: 'مضادة' };
  var SUB_EN = { normal: 'Normal', cont: 'Continuous', equip: 'Equip', quick: 'Quick-play',
    field: 'Field', ritual: 'Ritual', counter: 'Counter' };
  var SUB_GLYPH = {
    normal: '<path d="M10 3 L17 10 L10 17 L3 10 Z"/>',
    cont: '<path d="M10 3 A7 7 0 1 0 10 17 A7 7 0 1 0 10 3 Z M10 6.5 A3.5 3.5 0 1 1 10 13.5 A3.5 3.5 0 1 1 10 6.5 Z"/>',
    equip: '<path d="M10 2.5 L14 6.5 L12 8.5 L8 4.5 Z M6 8 L12 14 L10.5 15.5 L4.5 9.5 Z M3.5 12 L8 16.5 L6 18.5 L1.5 14 Z"/>',
    quick: '<path d="M11.5 2 L5 11 H9 L7.5 18 L15 8.5 H10.5 Z"/>',
    field: '<path d="M2 15 L10 4 L18 15 Z M10 8 L14.5 15 H5.5 Z"/>',
    ritual: '<path d="M10 2 L12 8 L18 10 L12 12 L10 18 L8 12 L2 10 L8 8 Z"/>',
    counter: '<path d="M10 2 L17 5 V10.5 C17 14 13.6 16.6 10 18 C6.4 16.6 3 14 3 10.5 V5 Z"/>'
  };
  function subOfCard(card) {
    if (window.PharaohEngine && window.PharaohEngine.subOf) { return window.PharaohEngine.subOf(card) || 'normal'; }
    return 'normal';
  }
  function subName(card) {
    var s = subOfCard(card);
    return en() ? (SUB_EN[s] || s) : (SUB_AR[s] || s);
  }
  function subGlyph(card) {
    /* a card with no type yet keeps the plain word on its plate */
    if (!card.sub) { return ''; }
    var s = subOfCard(card);
    return '<svg class="sub-glyph" viewBox="0 0 20 20" aria-hidden="true">' +
      (SUB_GLYPH[s] || SUB_GLYPH.normal) + '</svg>';
  }
  /* the short label on the corner badge of a card in the collection grid */
  var TAGT_AR = { monster: 'وحش', creature: 'وحش', spell: 'تعويذة', trap: 'فخ' };
  var TAGT_EN = { monster: 'MON', creature: 'MON', spell: 'SPL', trap: 'TRP' };
  var EL_COLOR = { fire: '#ff8434', water: '#48a8d8', earth: '#c8983e', wind: '#42bea4',
    light: '#ffd35c', dark: '#a86ee0', neutral: '#b8a284' };

  var ICON_SWORD = '<svg class="st-ico" viewBox="0 0 12 12" aria-hidden="true">' +
    '<path d="M9.6 1.2 L10.8 1.2 L10.8 2.4 L5.4 7.8 L4.2 6.6 Z" fill="currentColor"/>' +
    '<path d="M3.9 7.5 L1.2 10.2 L1.8 10.8 L4.5 8.1 Z" fill="currentColor"/>' +
    '<path d="M2.6 6.2 L5.8 9.4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';
  var ICON_SHIELD = '<svg class="st-ico" viewBox="0 0 12 12" aria-hidden="true">' +
    '<path d="M1.9 1.7 H10.1 V5.9 C10.1 8.4 8.4 10.1 6 11.3 C3.6 10.1 1.9 8.4 1.9 5.9 Z" fill="currentColor"/>' +
    '<path d="M6 3.4 V9.1" stroke="rgba(0,0,0,.45)" stroke-width=".9" stroke-linecap="round"/></svg>';

  /* card names and card text shrink to fit rather than being clipped */
  function fitText(root) {
    var boxes = (root || document).querySelectorAll('.c-text');
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i], inner = b.firstElementChild || b;
      inner.style.fontSize = '';
      var base = parseFloat(getComputedStyle(inner).fontSize) || 10;
      var floor = Math.max(5, base * 0.55), guard = 0;
      while (guard++ < 16 && b.scrollHeight > b.clientHeight + 1) {
        var fs = (parseFloat(getComputedStyle(inner).fontSize) || base) - 0.4;
        if (fs < floor) { break; }
        inner.style.fontSize = fs + 'px';
      }
    }
  }

  function fitNames(root) {
    var names = (root || document).querySelectorAll('.c-name');
    for (var i = 0; i < names.length; i++) {
      var n = names[i];
      n.style.removeProperty('font-size');
      n.style.removeProperty('white-space');
      n.style.removeProperty('line-height');
      var base = parseFloat(getComputedStyle(n).fontSize) || 10;
      var floor = Math.max(5.5, base * 0.6);
      var guard = 0;
      while (guard++ < 14 &&
             (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1)) {
        var fs = (parseFloat(getComputedStyle(n).fontSize) || base) - 0.4;
        if (fs < floor) { break; }
        n.style.setProperty('font-size', fs + 'px', 'important');
      }
      /* the name lives inside its painted bar, so the bar -- not the name's
         own line box -- is what it has to fit. A name measured against itself
         never shrinks: its box is its text, so scrollHeight can never exceed
         clientHeight, and the far rows drew 38px of glyph in an 11px plate and
         let the card's top edge cut it. Fit the bar's inner height too, with a
         little air for Arabic ascenders, then let the bar centre the line. */
      var band = null;
      for (var q = n.parentNode; q && q.nodeType === 1; q = q.parentNode) {
        if (q.classList && q.classList.contains('c-band')) { band = q; break; }
      }
      if (band && band.clientHeight > 2) {
        var bcs = getComputedStyle(band);
        var innerH = band.clientHeight - (parseFloat(bcs.paddingTop) || 0) -
                     (parseFloat(bcs.paddingBottom) || 0);
        var cur = parseFloat(getComputedStyle(n).fontSize) || base;
        var lhPx = parseFloat(getComputedStyle(n).lineHeight) || (cur * 1.2);
        var maxByH = innerH * 0.96 * (cur / lhPx);
        if (cur > maxByH) {
          n.style.setProperty('font-size', Math.max(4.6, maxByH).toFixed(2) + 'px', 'important');
        }
      }
      /* one line at the floor still cuts the longest names, so let those wrap
         to two lines inside his plaque instead of ending in an ellipsis */
      if (n.scrollWidth > n.clientWidth + 1) {
        n.style.setProperty('white-space', 'normal', 'important');
        n.style.setProperty('line-height', '1.02', 'important');
        var g2 = 0;
        while (g2++ < 16 && n.scrollHeight > n.clientHeight + 1) {
          var f2 = (parseFloat(getComputedStyle(n).fontSize) || floor) - 0.25;
          if (f2 < 4.6) { break; }
          n.style.setProperty('font-size', f2 + 'px', 'important');
        }
      }
    }
    fitText(root);
  }

  /* the designed attribute set: one 512x512 icon per element, loaded by
     filename so a redrawn file drops in with no code change */
  var EL_ICON = ['light', 'dark', 'fire', 'water', 'earth', 'wind', 'neutral'];
  /* his six element medallions are square with pointed star corners drawn on a
     round orb, so they are painted larger than the orb and the corners fall
     outside it; the inner emblem, not the tile, is what fills the circle */
  var MEDALLION = { fire: 1, water: 1, wind: 1, earth: 1, light: 1, dark: 1 };
  function elGlyph(el) {
    var k = EL_ICON.indexOf(el) >= 0 ? el : 'neutral';
    var size = MEDALLION[k] ? '100%' : '66%';
    return '<img class="el-ico" src="img/icons/' + k + '.webp" alt="" draggable="false" ' +
      'style="position:absolute;left:50%;top:50%;width:' + size + ';height:' + size + ';transform:translate(-50%,-50%);display:block;z-index:3;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))">';
  }

  /* the mark that says spell or trap, from the same designed set */
  function kindMark(type) {
    return '<img class="kt-ico" src="img/icons/' + (type === 'trap' ? 'trap' : 'spell') + '.webp" alt="" draggable="false" ' +
      'style="height:104%;width:auto;display:block">';
  }

  var SUB_MARK = {
    ornament:   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.6 L19.4 12 L12 19.4 L4.6 12 Z"/><path d="M12 9.2 L14.8 12 L12 14.8 L9.2 12 Z"/></svg>',
    continuous: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12 A6 6 0 1 1 12 18"/><path d="M9.6 15 L12 18 L9.6 21"/></svg>',
    equip:      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4 L19 8.2 V15.8 L12 20.6 L5 15.8 V8.2 Z"/></svg>',
    quick:      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.4 3.2 L6.4 13.4 H11.2 L10 20.8 L17.6 10.2 H12.6 Z"/></svg>',
    field:      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 18.4 H20.4"/><path d="M6 18.4 V11.6 L12 6.2 L18 11.6 V18.4"/></svg>',
    ritual:     '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6 L14.2 9.8 L20.4 12 L14.2 14.2 L12 20.4 L9.8 14.2 L3.6 12 L9.8 9.8 Z"/></svg>',
    counter:    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4 L20 7 V13.6 C20 17.4 16.6 20.2 12 21.2 C7.4 20.2 4 17.4 4 13.6 V7 Z"/><path d="M8.4 12.2 L11 14.8 L15.8 9.6"/></svg>'
  };

  function dots(n) {
    var out = '';
    for (var i = 0; i < n; i++) { out += '<i></i>'; }
    return out;
  }

  function faceBody(card, opts) {
    opts = opts || {};
    var cardName = escapeHtml(en() ? (card.nameEn || card.name) : card.name);
    var elName = en() ? (EL_EN[card.element] || card.elementEn || '') : (EL_AR[card.element] || '');
    var kindName = en() ? (KIND_EN[card.type] || card.typeEn || '') : (KIND_AR[card.type] || '');
    var text = opts.text != null ? opts.text
      : escapeHtml(en() ? (card.textEn || card.text || '') : (card.text || ''));
    /* top to bottom: name, type line, illustration, effect text,
       then the bottom row: cost + rarity pips on one side, ATK/DEF on the other */
    var isMon = card.type === 'monster';
    var lvl = card.level || 1;
    /* the player's frame: his name bar carries our name and the level pips,
       his two plates carry our ATK and DEF, his text box carries our text */
    var band = '<div class="c-band">' +
        '<div class="c-name">' + cardName + '</div>' +
      '</div>';
    var stats = isMon
      ? '<div class="c-stats">' + (opts.stats || '') + '</div>'
      : '<div class="c-stats"><span class="c-kindtag" title="' +
          escapeHtml(card.sub ? subName(card) : kindName) + '">' +
          '<span class="kt-l">' + kindMark(card.type) + '</span>' +
          '<span class="kt-r">' + (SUB_MARK[card.sub] || SUB_MARK.ornament) + '</span></span></div>';
    return band +
      '<div class="c-art">' + Art.cardArt(card) + '</div>' +
      stats +
      '<div class="c-text">' + text + '</div>' +
      '<div class="c-meta"><span class="c-el">' + elName + '</span>' +
        '<span class="c-dot">·</span><span class="c-kind">' + kindName + '</span></div>' +
      (opts.extra || '');
  }

  function cardEl(card, opts) {
    opts = opts || {};
    var el = document.createElement('div');
    el.className = 'card el-' + card.element +
      (card.type === 'spell' ? ' spell' : '') + (card.type === 'trap' ? ' trap' : '');
    /* the face is part of the card, not something a timer adds later: the
       frame, the element and the star slots are on the node from the moment
       it exists, so a hand that re-renders between decorate passes can never
       paint the old face */
    if (card.type === 'monster') {
      el.setAttribute('data-el', card.element);
      el.setAttribute('data-fusion', (card.fusion || card.fusionFrom) ? '1' : '0');
    }
    var body = card.text || cardTextOf(card);
    var stats = card.type === 'monster'
      ? '<span class="c-atk">' + ICON_SWORD + '<b class="num">' + card.atk + '</b></span>' +
        '<span class="c-hp">' + ICON_SHIELD + '<b class="num">' + card.def + '</b></span>'
      : '';
    /* the face is the rendered image from his card maker: one 640x960 WebP per
       card, drawn scaled into the slot. The DOM face layers below stay in the
       tree for the code that reads them, but are not painted. */
    var faceImg = document.createElement('img');
    faceImg.className = 'c-face';
    faceImg.alt = '';
    faceImg.draggable = false;
    /* lazy + async: the collection grid lists 212 cards at once, and a 640x960
       image is 2.34 MB decoded, so decoding every tile on open would cost
       about half a gigabyte of bitmaps. Chrome decodes what is near the
       viewport and drops the rest. */
    faceImg.loading = 'lazy';
    faceImg.decoding = 'async';
    faceImg.src = 'cards/' + card.id + '.webp';
    el.appendChild(faceImg);
    el.classList.add('has-face');
    /* the old DOM face layers stay in the tree (code still queries them) but
       are switched off with inline !important, which no stylesheet rule can
       outrank: the rendered image is the face now */
    ['c-band','c-art','c-stats','c-text','c-meta','c-gem','el-med','b916-stars','lvl-slot','c-type-tag','lvl-num']
      .forEach(function (cls) {
        var n = el.querySelectorAll('.' + cls);
        for (var i = 0; i < n.length; i++) { n[i].style.setProperty('display', 'none', 'important'); }
      });
    /* the face is the image alone: no DOM band, art, plates or text are built */
    /* the level, small and gold, in the empty left end of his name bar: a flex
       item before the name, so it always lands at the bar's left end and the
       name centres in the space that is left */
    if (card.type === 'monster' && card.level) {
      var band = el.querySelector('.c-band');
      if (band) {
        var lv = document.createElement('span');
        lv.className = 'c-lvl';
        lv.textContent = 'Lv ' + card.level;
        lv.style.cssText = 'position:static;flex:0 0 auto;align-self:center;display:block;' +
          'margin-inline-start:3%;margin-inline-end:2%;' +
          'font:800 3.2cqw/1 "Noto Kufi Arabic",system-ui,sans-serif;color:#f7cd74;' +
          'background:none;border:0;padding:0;letter-spacing:.02em;white-space:nowrap;' +
          'text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.9);z-index:4;';
        band.appendChild(lv);   /* RTL: last child sits at the visual left end, just after the gem */
      }
    }
    return el;
  }

  /* a monster on the field: face up with its numbers, or face down as a back */
  function monsterEl(inst, side, opts) {
    opts = opts || {};
    var card = Engine.card(inst.cardId);
    var el = document.createElement('div');
    el.className = 'minion card el-' + card.element;
    el.dataset.uid = inst.uid;
    el.dataset.side = side;
    el.setAttribute('data-el', card.element);
    el.setAttribute('data-fusion', (card.fusion || card.fusionFrom) ? '1' : '0');
    el.dataset.pos = inst.pos || 'atk';
    if (inst.pos === 'def') { el.classList.add('pos-def'); }
    if (inst.faceDown) {
      el.classList.add('facedown');
      el.innerHTML = Art.cardBack(card.element) +
        '<div class="set-mark">' + (en() ? 'Set' : 'مقلوب') + '</div>';
    } else {
      var fImg = document.createElement('img');
      fImg.className = 'c-face'; fImg.alt = ''; fImg.draggable = false;
      fImg.loading = 'lazy'; fImg.decoding = 'async';
      fImg.src = 'cards/' + card.id + '.webp';
      el.appendChild(fImg);
      el.classList.add('has-face');
      var atk = Engine.atkOf(inst), def = Engine.defOf(inst);
      var stats = '<span class="c-atk' + (inst.pos === 'atk' ? ' on' : '') + '">' + ICON_SWORD +
          '<b class="num">' + atk + '</b></span>' +
        '<span class="c-hp' + (inst.pos === 'def' ? ' on' : '') + '">' + ICON_SHIELD +
          '<b class="num">' + def + '</b></span>';
      var tags = [];
      if (inst.pos === 'def') { tags.push(en() ? 'Defense' : 'دفاع'); }
      var kws = card.keywords || [];
      if (kws.indexOf('pierce') >= 0) { tags.push(en() ? 'Pierce' : 'اختراق'); }
      if (kws.indexOf('direct') >= 0) { tags.push(en() ? 'Direct' : 'مباشر'); }
      el.dataset.atk = atk;
      el.dataset.def = def;
      /* the field card carries the card's own description, the same text the
         hand card shows: an empty box on the field told the player nothing */
      var body = en() ? (card.textEn || card.text || '') : (card.text || '');
      var kw = tags.length ? '<span class="m-kw">' + tags.join(' · ') + '</span>' : '';
      /* the field face is the image alone, like every other surface */
    }
    el.dir = en() ? 'ltr' : 'rtl';
    if (opts.ready) { el.classList.add('ready'); }
    if (opts.canAttack) { el.classList.add('can-attack'); }
    if (opts.selected) { el.classList.add('selected'); }
    if (opts.targetable) { el.classList.add('targetable'); }
    if (opts.tribute) { el.classList.add('tribute-pick'); }
    if (opts.picked) { el.classList.add('picked'); }
    return el;
  }

  /* a spell or trap in the spell zone: always face down until it fires */
  function spellEl(inst, side, opts) {
    opts = opts || {};
    var card = Engine.card(inst.cardId);
    var el = document.createElement('div');
    el.className = 'setcard card ' + (card.type === 'trap' ? 'is-trap' : 'is-spell');
    el.dataset.uid = inst.uid;
    el.dataset.side = side;
    if (inst.faceDown) {
      el.innerHTML = Art.cardBack(card.element) +
        '<div class="set-mark">' + (card.type === 'trap' ? (en() ? 'Trap' : 'فخ') : (en() ? 'Spell' : 'تعويذة')) + '</div>';
    } else {
      /* SIJAL FIX: the face-up branch is the only place a set card shows its
         front, so mark it: the stylesheet needs to know which of the two a set
         card is wearing, and the class list is otherwise identical. */
      el.classList.add('face-up');
      el.innerHTML = '<div class="sp-face">' + faceBody(card, { text: '' }) + '</div>';
    }
    if (opts.selected) { el.classList.add('selected'); }
    if (opts.targetable) { el.classList.add('targetable'); }
    return el;
  }

  function slotEl(kind, side) {
    var el = document.createElement('div');
    el.className = 'slot ' + kind + (side ? ' ' + side : '');
    el.innerHTML = Art.zoneIcon(kind, side);
    return el;
  }

  /* ---------------- navigation ---------------- */
  /* The duel is meant to be the one landscape screen, but the landscape board
     is not painted yet. Until LANDSCAPE_READY the app stays portrait and never
     asks the activity to rotate, whatever a caller wants: an activity rotated
     to landscape with only a portrait layout is what squeezed the board to two
     pixels on a wide viewport. */
  /* PORTRAIT ONLY. He reversed the landscape decision on Dec 15: the field
     has to work held upright, so the activity is never asked to rotate and
     data-land never turns on. The landscape layer in hisboard.css stays as
     reference and is inert. */
  var LANDSCAPE_READY = false;
  var duelWanted = false;
  /* data-land is the landscape layout being on screen: a duel AND a viewport
     that is actually wider than it is tall. In portrait the duel is portrait. */
  function syncLand() {
    /* web build: a real laptop/desktop viewport gets the wide duel layout. Phones
       keep the portrait board he approved; the wide layer only takes over from
       900px of width, in landscape. */
    var wide = window.innerWidth >= 900 && window.innerWidth > window.innerHeight;
    var land = duelWanted && wide;
    document.documentElement.setAttribute('data-land', land ? 'on' : 'off');
  }
  /* which thumb holds the phone: the whole landscape table mirrors with it */
  var LS_HAND = 'sijal.hand';
  var handSide = 'right';
  try { handSide = localStorage.getItem(LS_HAND) === 'left' ? 'left' : 'right'; } catch (e) {}
  function setHand(side) {
    handSide = side === 'left' ? 'left' : 'right';
    try { localStorage.setItem(LS_HAND, handSide); } catch (e) {}
    document.documentElement.setAttribute('data-hand', handSide);
    /* the wide field has a mirror cut: swap the art rather than flip it */
    var fimg = document.querySelector('#screen-game .field-img');
    if (fimg && typeof fieldSrc === 'function') {
      var want = fieldSrc();
      if (fimg.getAttribute('src') !== want) { fimg.setAttribute('src', want); }
    }
  }
  function duelOrientation(on) {
    var land = !!on; /* web build: the wide duel layout is live on laptops */
    try {
      if (window.DuelHost && window.DuelHost.orientation) {
        window.DuelHost.orientation(land ? 'landscape' : 'portrait');
      }
    } catch (e) {}
    duelWanted = land;
    document.documentElement.setAttribute('data-duel', land ? 'on' : 'off');
    syncLand();
  }

  function show(id) {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) { screens[i].classList.remove('active'); }
    document.getElementById(id).classList.add('active');
    /* the hall spreads behind the whole screen on the menu only */
    document.body.classList.toggle('on-menu', id === 'screen-menu');
    if (id !== 'screen-game') { duelOrientation(false); }
  }
  document.addEventListener('click', function (ev) {
    var nav = ev.target.closest('[data-nav]');
    if (nav) { show('screen-' + nav.dataset.nav); paintMenuAvatar(); }
  });

  /* ================= deck builder ================= */
  function poolCards() {
    return Engine.allCards().filter(function (c) { return !c.token; });
  }
  function worldCards() {
    return Engine.allCards().filter(function (c) { return !c.token && c.set === world; });
  }
  function worldTitle(id) {
    var sets = (DATA && DATA.sets) || [];
    for (var i = 0; i < sets.length; i++) {
      if (sets[i].id === id) { return en() ? (sets[i].titleEn || sets[i].title) : sets[i].title; }
    }
    return id;
  }
  /* the two elements a world leans on, so its starter deck reads like it */
  function worldElements(id) {
    var cnt = {};
    Engine.allCards().forEach(function (c) {
      if (c.token || (c.set || 'egypt') !== id) { return; }
      cnt[c.element] = (cnt[c.element] || 0) + 1;
    });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 2);
  }
  function cardById(id) {
    var all = Engine.allCards();
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) { return all[i]; } }
    return null;
  }
  /* ---------------- several saved decks ----------------
     The player asked to keep more than one deck and pick which one to play at
     any time. Each deck is { id, name, cards }. The old single-deck key is
     migrated into deck one the first time this runs, so nothing is lost. */
  var LS_DECKS = 'pharaoh.decks.v1';
  function decksState() {
    var d = readJSON(LS_DECKS, null);
    if (d && Array.isArray(d.list) && d.list.length) { return d; }
    var old = readJSON(LS_DECK, null);
    var first = { id: 'd1', name: 'المجموعة ١', cards: Array.isArray(old) ? old : [] };
    var st = { active: 'd1', list: [first], seq: 2 };
    writeJSON(LS_DECKS, st);
    return st;
  }
  function decksSave(st) { writeJSON(LS_DECKS, st); }
  function activeDeck() {
    var st = decksState();
    for (var i = 0; i < st.list.length; i++) { if (st.list[i].id === st.active) { return st.list[i]; } }
    return st.list[0];
  }
  function activeDeckCards() {
    var d = activeDeck();
    var known = (d && Array.isArray(d.cards) ? d.cards : []).filter(function (id) { return !!cardById(id); });
    return known.length ? known : null;
  }
  function setActiveDeck(id) {
    var st = decksState();
    st.active = id; decksSave(st);
  }
  function newDeck() {
    var st = decksState();
    var n = st.seq || (st.list.length + 1); st.seq = n + 1;
    var d = { id: 'd' + n, name: 'المجموعة ' + n, cards: [] };
    st.list.push(d); st.active = d.id; decksSave(st);
    return d;
  }

  function savedDeck() {
    return activeDeckCards();
  }
  function autoDeck(forWorld) {
    var w = forWorld || world;
    var deck = AI.autoDeck(worldElements(w), w);
    if (deck.length < Engine.DECK_MIN || deck.length > Engine.DECK_MAX || Engine.validateDeck(deck).length) {
      deck = AI.buildDeck('normal', 3, w);
    }
    return deck;
  }

  /* ---------------- the saved deck, read-only ---------------- */
  /* the player asked to look at the deck they saved without any risk of
     changing it: same cards, same numbers, no tap handlers at all */
  function deckViewList() {
    var deck = savedDeck();
    if (!deck || !deck.length) { deck = deckDraft && deckDraft.length ? deckDraft : autoDeck(); }
    var counts = {};
    deck.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
    return { ids: deck, counts: counts };
  }

  function openDeckView(source) {
    var data = deckViewList();
    var ids = Object.keys(data.counts);
    var cards = ids.map(function (id) { return cardById(id); }).filter(Boolean);
    var monsters = cards.filter(function (c) { return c.type === 'monster'; });
    var spells = cards.filter(function (c) { return c.type === 'spell'; });
    var traps = cards.filter(function (c) { return c.type === 'trap'; });
    var totalAtk = 0, totalDef = 0, levelSum = 0, monsterCount = 0, worlds = {};
    monsters.forEach(function (c) {
      var n = data.counts[c.id];
      totalAtk += (c.atk || 0) * n;
      totalDef += (c.def || 0) * n;
      levelSum += (c.level || 0) * n;
      monsterCount += n;
    });
    cards.forEach(function (c) { worlds[c.set || 'egypt'] = true; });
    var worldNames = Object.keys(worlds).map(function (w) {
      var set = ((DATA && DATA.sets) || []).filter(function (x) { return x.id === w; })[0];
      return set ? (en() ? (set.shortEn || set.titleEn || set.title) : (set.short || set.title)) : w;
    });
    var sum = document.getElementById('dv-sum');
    if (sum) {
      sum.innerHTML =
        '<span class="dv-chip">إجمالي الكروت <b>' + data.ids.length + '</b></span>' +
        '<span class="dv-chip">كروت مختلفة <b>' + cards.length + '</b></span>' +
        '<span class="dv-chip">وحوش <b>' + monsterCount + '</b></span>' +
        '<span class="dv-chip">تعاويذ <b>' + spells.reduce(function (a, c) { return a + data.counts[c.id]; }, 0) + '</b></span>' +
        '<span class="dv-chip">فخاخ <b>' + traps.reduce(function (a, c) { return a + data.counts[c.id]; }, 0) + '</b></span>' +
        '<span class="dv-chip">إجمالي الهجوم <b>' + totalAtk + '</b></span>' +
        '<span class="dv-chip">إجمالي الدفاع <b>' + totalDef + '</b></span>' +
        '<span class="dv-chip">متوسط المستوى <b>' + (monsterCount ? (levelSum / monsterCount).toFixed(1) : '0') + '</b></span>' +
        '<span class="dv-chip">العوالم <b>' + worldNames.length + '</b>' + (worldNames.length ? ' · ' + escapeHtml(worldNames.join(' · ')) : '') + '</span>';
    }
    var grid = document.getElementById('dv-grid');
    if (grid) {
      grid.innerHTML = '';
      cards.sort(function (a, b) {
        var order = { monster: 0, spell: 1, trap: 2 };
        return (order[a.type] - order[b.type]) || ((a.level || 0) - (b.level || 0)) || a.name.localeCompare(b.name, 'ar');
      }).forEach(function (c) {
        var cell = document.createElement('div');
        cell.className = 'cell';
        cell.appendChild(cardEl(c, {}));
        var badge = document.createElement('div');
        badge.className = 'dv-count';
        badge.textContent = '×' + data.counts[c.id];
        cell.appendChild(badge);
        grid.appendChild(cell);
      });
    }
    var src = document.getElementById('dv-src');
    if (src) {
      src.textContent = source === 'game' ? 'من داخل المباراة' : 'من شاشة المجموعة';
    }
    var stamp = document.getElementById('dv-stamp');
    if (stamp && window.BUILD_STAMP) {
      stamp.textContent = 'v' + BUILD_STAMP.version + ' (' + BUILD_STAMP.code + ') · ' + BUILD_STAMP.at + ' · ' + BUILD_STAMP.id;
    }
    var view = document.getElementById('deck-view');
    if (view) { view.classList.add('on'); }
  }

  function closeDeckView() {
    var view = document.getElementById('deck-view');
    if (view) { view.classList.remove('on'); }
  }

  /* the deck picker: one chip per saved deck, a new-deck chip, and a delete on
     the active one. It lives at the top of the deck screen. */
  function renderDeckPicker() {
    var screen = document.getElementById('screen-deck');
    if (!screen) { return; }
    var bar = document.getElementById('deck-picker');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'deck-picker'; bar.className = 'deck-picker';
      var tools = screen.querySelector('.deck-tools');
      if (tools && tools.parentNode) { tools.parentNode.insertBefore(bar, tools); }
      else { screen.insertBefore(bar, screen.firstChild); }
    }
    var st = decksState();
    bar.innerHTML = '';
    st.list.forEach(function (d) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'dp-chip' + (d.id === st.active ? ' on' : '');
      chip.textContent = (d.name || 'مجموعة') + ' (' + (d.cards || []).length + ')';
      chip.addEventListener('click', function () {
        setActiveDeck(d.id);
        deckDraft = (savedDeck() || []).slice();
        renderDeckPicker(); renderDeckScreen();
      });
      bar.appendChild(chip);
    });
    var add = document.createElement('button');
    add.type = 'button'; add.className = 'dp-chip add'; add.textContent = '＋ مجموعة جديدة';
    add.addEventListener('click', function () {
      var d = newDeck();
      deckDraft = [];
      renderDeckPicker(); renderDeckScreen();
      floatInfo(document.getElementById('screen-deck'), d.name);
    });
    bar.appendChild(add);
    if (st.list.length > 1) {
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'dp-chip del'; del.textContent = 'حذف';
      del.addEventListener('click', function () {
        var cur = decksState();
        cur.list = cur.list.filter(function (x) { return x.id !== cur.active; });
        cur.active = cur.list[0].id; decksSave(cur);
        deckDraft = (savedDeck() || []).slice();
        renderDeckPicker(); renderDeckScreen();
      });
      bar.appendChild(del);
    }
  }

  function renderDeckScreen() {
    renderDeckPicker();
    var grid = document.getElementById('deck-grid');
    grid.innerHTML = '';
    document.getElementById('deck-count').textContent = deckDraft.length;

    var setRow = document.getElementById('deck-sets');
    if (setRow) {
      var sets = (DATA && DATA.sets) || [];
      var html = '<button data-set="all" class="' + (deckFilter.set === 'all' ? 'on' : '') + '">' + (en() ? 'All' : 'الكل') + '</button>';
      sets.forEach(function (s) {
        var label = en() ? (s.shortEn || s.titleEn || s.title) : (s.short || s.title);
        html += '<button data-set="' + s.id + '" class="' + (deckFilter.set === s.id ? 'on' : '') + '" title="' +
          escapeHtml(en() ? (s.titleEn || s.title) : s.title) + '">' + escapeHtml(label) + '</button>';
      });
      setRow.innerHTML = html;
    }

    /* the chip labels follow the game language, so the rows are rebuilt when
       the language changes */
    var langKey = en() ? 'en' : 'ar';
    var chips = document.getElementById('deck-chips');
    if (chips.dataset.built !== langKey) {
      var opts = en()
        ? [['all', 'All'], ['fire', 'Fire'], ['water', 'Water'], ['earth', 'Earth'], ['wind', 'Wind'], ['light', 'Light'], ['dark', 'Dark'], ['neutral', 'Neutral']]
        : [['all', 'الكل'], ['fire', 'نار'], ['water', 'ماء'], ['earth', 'أرض'], ['wind', 'ريح'], ['light', 'نور'], ['dark', 'ظلام'], ['neutral', 'عام']];
      chips.innerHTML = opts.map(function (o) {
        return '<button data-el="' + o[0] + '" class="' + (o[0] === deckFilter.element ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('');
      chips.dataset.built = langKey;
      /* a row with one choice is not a filter: it collapses instead of
         spending a line of the screen on itself */
      chips.classList.toggle('solo', chips.children.length <= 1);

    }

    var typeRow = document.getElementById('deck-types');
    if (typeRow && typeRow.dataset.built !== langKey) {
      var tags = en()
        ? [['all', 'All'], ['monster', 'Monster'], ['spell', 'Spell'], ['trap', 'Trap'], ['fusion', 'Fusion']]
        : [['all', 'الكل'], ['monster', 'وحش'], ['spell', 'تعويذة'], ['trap', 'فخ'], ['fusion', 'انصهار']];
      typeRow.innerHTML = tags.map(function (o) {
        return '<button data-type="' + o[0] + '" class="' + (o[0] === deckFilter.type ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('');
      typeRow.dataset.built = langKey;
    }

    var counts = {};
    deckDraft.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });

    var list = poolCards().filter(function (c) {
      if (deckFilter.set !== 'all' && (c.set || 'egypt') !== deckFilter.set) { return false; }
      if (deckFilter.element !== 'all' && c.element !== deckFilter.element) { return false; }
      if (deckFilter.type === 'fusion') {
        if (!c.fusion) { return false; }
      } else if (deckFilter.type !== 'all' && c.type !== deckFilter.type) { return false; }
      if (deckFilter.q && c.name.indexOf(deckFilter.q) < 0) { return false; }
      return true;
    }).sort(function (a, b) {
      return (a.level || 0) - (b.level || 0) || a.name.localeCompare(b.name, 'ar');
    });

    list.forEach(function (c) {
      var n = counts[c.id] || 0;
      var el = cardEl(c, {});
      if (n >= Engine.MAX_COPIES) { el.classList.add('playable'); }
      var cell = document.createElement('div');
      cell.className = 'cell';
      el.classList.add('t-' + c.type);
      /* a coloured type tag in the illustration's outer corner, so the three
         kinds can be told apart at a glance in the grid */
      var tag = document.createElement('div');
      tag.className = 'c-type-tag';
      tag.textContent = en() ? (TAGT_EN[c.type] || c.type) : (TAGT_AR[c.type] || c.type);
      /* the chip belongs in the name band's right end, so it hangs off the card
         itself: inside the art box it was clipped by the painting's overflow */
      el.appendChild(tag);
      cell.appendChild(el);
      /* the copy count rides on the cell corner, outside the card, so it never
         sits on the artwork, the type chip, the name or the text */
      if (n) {
        var badge = document.createElement('div');
        badge.className = 'badge';
        badge.textContent = n;
        cell.appendChild(badge);
      }
      el.addEventListener('click', function () {
        var have = deckDraft.filter(function (x) { return x === c.id; }).length;
        if (have >= Engine.MAX_COPIES) {
          deckDraft = deckDraft.filter(function (x) { return x !== c.id; });
        } else if (deckDraft.length < Engine.DECK_MAX) {
          deckDraft.push(c.id);
        }
        renderDeckScreen();
      });
      grid.appendChild(cell);
    });
  }

  function openDeckScreen() {
    if (deckFilter.set === 'all' && world !== 'all') { deckFilter.set = world; }
    deckDraft = savedDeck() || autoDeck();
    show('screen-deck');
    renderDeckScreen();
  }

  /* the card editor screen is gone. Saved custom cards are still read
     from LS_CUSTOM and merged into the pool by rebuildPool(), so decks,
     progress and every saved card keep working - they are just no
     longer editable in the app. */
  function paintMenuAvatar() {
    var chip = document.getElementById('av-btn-face');
    if (chip && window.AvatarUI) { window.AvatarUI.paintMenuFace(chip); }
  }

  function rebuildPool() {
    var base = DATA.cards.slice();
    Engine.setCardPool(base.concat(customCards));
    deckDraft = deckDraft.filter(function (id) { return !!cardById(id); });
  }

  /* ================= game ================= */
  var tributes = [];
  var PHASE_AR = { draw: 'سحب', standby: 'تحضير', main1: 'رئيسية ١', battle: 'قتال', main2: 'رئيسية ٢', end: 'نهاية' };
  var PHASE_EN = { draw: 'Draw', standby: 'Standby', main1: 'Main 1', battle: 'Battle', main2: 'Main 2', end: 'End' };
  var PHASE_ROW = ['standby', 'main1', 'battle', 'main2', 'end'];

  function difficultyName() {
    var ar = { easy: 'سهل', normal: 'متوسط', hard: 'صعب' };
    var eg = { easy: 'Easy', normal: 'Medium', hard: 'Hard' };
    return (en() ? eg : ar)[difficulty] || (en() ? 'Medium' : 'متوسط');
  }

  function startGame() {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    resultRecorded = false;
    foeLastLp = { p1: 0, p2: 0 };
    if (foePoseTimer) { clearTimeout(foePoseTimer); foePoseTimer = null; }
    if (youPoseTimer) { clearTimeout(youPoseTimer); youPoseTimer = null; }
    foePose = 'base';
    youPose = 'base';
    /* play the deck the player actually saved: the deck screen lets them pick
       cards from any world, so a mixed deck is legal and must not be swapped
       out for a fresh auto deck */
    var deck = savedDeck();
    if (!deck || Engine.validateDeck(deck).length) { deck = autoDeck(); }
    var foeNow = currentFoe();
    var foeCards = foeNow ? foeDeck(foeNow) : AI.buildDeck(difficulty, (Date.now() & 0xffff) + 1, world);
    if (Engine.validateDeck(foeCards).length) { foeCards = autoDeck(); }
    state = Engine.createGame({ p1Deck: deck, p2Deck: foeCards, seed: (Date.now() % 100000) + 1 });
    state.surrender = false;
    selected = null;
    tributes = [];
    zoomOpen = false;
    lastPhaseSeen = null;
    var peekEl = document.getElementById('peek');
    if (peekEl) { peekEl.classList.remove('on'); }
    var vicEl = document.getElementById('victory');
    if (vicEl) { vicEl.classList.remove('on'); vicEl.innerHTML = ''; }
    duelOrientation(true);
    busy = false;
    document.getElementById('overlay').classList.remove('on');
    document.getElementById('foe-intro').classList.remove('on');
    document.getElementById('log-panel').classList.remove('on');
    document.getElementById('foe-diff').textContent = difficultyName();
    show('screen-game');
    renderGame();
    FX.prep();
    /* the opening side comes from the seed, so the duel can start on the
       enemy's turn: say so and let the AI move first */
    var aiStarts = state.active === 'p2';
    FX.turnBeat(aiStarts ? (en() ? 'Opponent starts' : 'الخصم بيبدأ') : (en() ? 'Your turn' : 'دورك'), true);
    FX.sfx('turn');
    if (aiStarts) { afterStep(); }
  }

  window.addEventListener('resize', function () { refit(); });

  /* the prompt and the bars change the room the board has, so the board is
     re-fitted whenever that room changes, not only on a window resize */
  var refitQueued = false;
  function refit() {
    if (refitQueued) { return; }
    refitQueued = true;
    window.requestAnimationFrame(function () {
      refitQueued = false;
      fitLayout();
      if (state) { renderHand(playableUids()); tiltField(); }
    });
  }
  if (window.ResizeObserver) {
    var wrapNode = document.getElementById('board-wrap');
    if (wrapNode) { new ResizeObserver(function () { refit(); }).observe(wrapNode); }
  }
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { fitLayout(); if (state) { renderHand(playableUids()); } }, 90);
  });

  function refreshLegal() {
    /* a set trap waits on its owner, and its owner answers even when it is not
       their turn: the old test hid those answers and the duel deadlocked when
       the enemy's play set off one of the player's traps */
    if (!state || state.winner) { legalCache = []; return; }
    if (state.pending) {
      legalCache = state.pending.side === 'p1' ? Engine.legalActions(state) : [];
      return;
    }
    legalCache = state.active === 'p1' ? Engine.legalActions(state) : [];
  }

  /* which cards in hand can do something right now */
  function handActions(uid) {
    var out = { summon: [], set: [], activate: [] };
    legalCache.forEach(function (a) {
      if (a.uid !== uid) { return; }
      if (a.type === 'summon') { out.summon.push(a); }
      else if (a.type === 'set') { out.set.push(a); }
      else if (a.type === 'activate') { out.activate.push(a); }
    });
    return out;
  }

  function playableUids() {
    var m = {};
    legalCache.forEach(function (a) {
      if (a.type === 'summon' || a.type === 'set' || a.type === 'activate') { m[a.uid] = true; }
    });
    return m;
  }

  function attackUids() {
    var m = {};
    legalCache.forEach(function (a) { if (a.type === 'attack') { m[a.attacker] = true; } });
    return m;
  }

  /* the targets the currently selected card may aim at */
  function targetMap() {
    var m = {};
    if (!selected) { return m; }
    if (selected.kind === 'hand') {
      legalCache.forEach(function (a) {
        if (a.type === 'activate' && a.uid === selected.uid && a.target) { m[a.target] = a; }
      });
    } else if (selected.kind === 'monster') {
      legalCache.forEach(function (a) {
        if (a.type === 'attack' && a.attacker === selected.uid) {
          m[a.target === null ? 'hero' : a.target] = a;
        }
      });
    }
    return m;
  }

  function tributePool() {
    var pool = {};
    if (!selected || selected.kind !== 'hand') { return pool; }
    handActions(selected.uid).summon.forEach(function (a) {
      (a.tributes || []).forEach(function (t) { pool[t] = true; });
    });
    return pool;
  }

  function summonNeeds(uid) {
    var loc = Engine.findInst(state, uid);
    if (!loc) { return 0; }
    return Engine.tributesNeeded(Engine.cardOf(loc.inst).level || 1);
  }

  /* The board is a window cut out of the artwork: 440x688 of its own units
     (tools/gen-board-window.py). It keeps that shape and takes whatever the
     bars, the hand and the button bar leave, so the cards on the field stay as
     big as the screen allows. */
  var FIELD_ASPECT = 432 / 615;
  /* the painted landscape field is a 1280x720 canvas, so a duel in landscape
     keeps 16:9 and puts the hand in its own strip under the board */
  /* 1300x500: the painted landscape canvas, the same numbers the painter uses
     (tools/_field-rects-land.json) */
  var LAND_ASPECT = 1300 / 500;
  function isLandscapeDuel() {
    return document.documentElement.getAttribute('data-duel') === 'on' &&
      window.innerWidth > window.innerHeight;
  }
  function fitLayout() {
    var scr = document.getElementById('screen-game');
    var wrap = document.getElementById('board-wrap');
    var field = document.getElementById('field');
    var hand = document.getElementById('hand-p1');
    if (!scr || !wrap || !field) { return; }
    var W = wrap.clientWidth, H = wrap.clientHeight;
    if (W < 40 || H < 40) { return; }
    var land = isLandscapeDuel();
    var aspect = land ? LAND_ASPECT : FIELD_ASPECT;
    /* the field never touches the screen edge: the board art ends on its own
       ornate frame, so it needs a sliver of dark margin on every side, even
       on a tall screen where the height would allow a wider field */
    var pad = land ? 4 : 0;
    var fw = Math.min(W - pad * 2, (H - pad * 2) * aspect);
    field.style.width = Math.round(fw) + 'px';
    field.style.height = Math.round(fw / aspect) + 'px';
    /* landscape leaves dark margins left and right of the art; the button
       column lives in the left one instead of covering the board */
    if (land) {
      var fh = fw / aspect;
      scr.style.setProperty('--lmargin', Math.max(34, Math.round((W - fw) / 2)) + 'px');
      scr.style.setProperty('--artw', Math.round(fw) + 'px');
      scr.style.setProperty('--arth', Math.round(fh) + 'px');
      scr.style.setProperty('--artx', Math.round((W - fw) / 2) + 'px');
      scr.style.setProperty('--arty', Math.round((H - fh) / 2) + 'px');
    } else {
      scr.style.removeProperty('--lmargin');
      scr.style.removeProperty('--artw');
      scr.style.removeProperty('--arth');
      scr.style.removeProperty('--artx');
      scr.style.removeProperty('--arty');
    }
    /* the hand: as wide as the row allows and never taller than the strip */
    var n = 5;
    if (state && state.players && state.players.p1 && state.players.p1.hand) {
      n = state.players.p1.hand.length;
    }
    n = Math.max(1, n);
    var overlap = 8;
    /* landscape uses the hand frame's own width: the hand must never run off
       the edge, and a big hand overlaps its cards a little rather than making
       every one of them small */
    var availW = land
      ? ((hand && hand.clientWidth) || (scr.clientWidth || 360) - 16)
      : (scr.clientWidth || 360) - 26;
    var overlapFrac = land ? 0.18 : 0;
    var byWidth = Math.floor(availW / Math.max(1, n - overlapFrac * (n - 1)));
    /* the strip keeps its own height, so the board never changes size when
       the hand does: only the cards inside it get bigger or smaller. In
       landscape a card may rise above the strip's curved top edge instead of
       being cut off by the bottom of the screen */
    var stripH = hand ? hand.clientHeight : 0;
    var byHeight = land
      ? Math.floor(((stripH || 60) + 68) * 70 / 104)
      : Math.floor(((stripH || 160) - 34) * 70 / 104);
    var floorW = land ? 28 : 40;
    var capW = land ? 140 : 168;
    fitLayout.cardW = Math.max(floorW, Math.min(capW, Math.min(byHeight, byWidth)));
    scr.style.setProperty('--hcw', fitLayout.cardW + 'px');
  }


  /* =====================================================================
     THE CARDS LIE IN HIS BOARD'S PLANE.
     His painting is drawn in perspective: every cell is a quad, not a
     rectangle. The four corners of every painted cell were read off the
     painting itself (board fractions, x of the cell's top-left, top-right,
     bottom-left, bottom-right), and each card is mapped onto its own cell's
     quad by a homography, so the art, the name plate and the numbers all lie
     in the same plane as the table under them.
     ===================================================================== */
  /* 'stand' or 'fit': the two designs he is choosing between. Change this one
     word to switch the whole field; a page can also set window.__FIELD_MODE. */
  /* SIJAL: LAND is the default now (main chose it at 01:23): the card is the
     cell, so five cells a row read as five cells and the far row is not hidden
     behind the near one. 'stand' stays behind the same one-word switch. */
  var FIELD_MODE = 'land';
  /* SIJAL: 'land' is the cell-shaped face, 'stand' the portrait card. The
     switch is the same one word, so the field can be flipped without a build. */
  function fieldMode() {
    var m = window.__FIELD_MODE;
    if (m === 'fit' || m === 'land') { return m; }
    return FIELD_MODE;
  }
  /* how much of its cell's width a standing card takes: 1 is the full width,
     0.88 leaves a sliver of the cell visible at each side */
  function fieldWidth() {
    var w = parseFloat(window.__FIELD_W);
    return (w > 0.5 && w <= 1) ? w : 1;
  }
  /* Every painted cell, read off the painting itself, as a QUADRILATERAL.
     His cells are trapezoids: each side line leans, so a cell is wider at its
     bottom line than at its top by 10 to 30 pixels across a 1919px board.
     Stored as rectangles, every card came out the width of the cell's top line
     and left his painted cell showing along the bottom and the bottom right of
     the card, which is what he was seeing. The four numbers per cell are
     top-left x, top-right x, bottom-left x, bottom-right x, and ui.js maps the
     card onto that quad. The corrections came from the render: each card's own
     edge was walked outward until his painted line was met, on all four sides
     at two heights, and the row's median correction was applied. */
  /* The four rows of his board, measured on the painting itself
     (img/board/duel-board.webp, 1536x864) by scanning a column down the middle
     of each cell for the hot core of his painted line. Each row's cell edge is
     the second line of the pair: the first belongs to the row behind it or to
     the lip of the platform between them. A card is then built on this quad and
     grown 0.32% of its width past the line's inner edge (see tiltField), so it
     reads flush instead of leaving a sliver of the cell showing. */
  var CELL_QUADS = {
    /* the player's monster row */
    'mon-p1': { y: [0.5127, 0.6574], c: [
      [0.19, 0.3047, 0.1866, 0.3104],
      [0.3176, 0.4323, 0.3142, 0.438],
      [0.4465, 0.5632, 0.4431, 0.5689],
      [0.5773, 0.6934, 0.5739, 0.6991],
      [0.7069, 0.8203, 0.7035, 0.826]
    ] },
    /* the player's spell row */
    'st-p1': { y: [0.6748, 0.8009], c: [
      [0.1751, 0.2884, 0.1709, 0.3027],
      [0.3079, 0.4251, 0.3037, 0.4394],
      [0.4447, 0.5677, 0.4405, 0.582],
      [0.5866, 0.7077, 0.5824, 0.722],
      [0.7259, 0.8372, 0.7217, 0.8515]
    ] },
    /* the opponent's monster row */
    'mon-p2': { y: [0.2697, 0.4044], c: [
      [0.2111, 0.3242, 0.2103, 0.3292],
      [0.3309, 0.4421, 0.3301, 0.4471],
      [0.4481, 0.5579, 0.4473, 0.5629],
      [0.564, 0.6751, 0.5632, 0.6801],
      [0.6818, 0.7943, 0.681, 0.7993]
    ] },
    /* the opponent's spell row */
    'st-p2': { y: [0.1493, 0.2558], c: [
      [0.2448, 0.3371, 0.2346, 0.3507],
      [0.3503, 0.4439, 0.3401, 0.4575],
      [0.457, 0.548, 0.4468, 0.5616],
      [0.5612, 0.6548, 0.551, 0.6684],
      [0.668, 0.7603, 0.6578, 0.7739]
    ] },
  };

  /* square (0,0)-(1,1) to a quad, as a projective matrix */
  function quadHomography(x0, x1, x2, x3) {
    var y0 = 0, y1 = 0, y2 = 1, y3 = 1;
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    var dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var den = dx1 * dy2 - dy1 * dx2;
    var g = 0, h = 0;
    if (Math.abs(den) > 1e-9) {
      g = (dx3 * dy2 - dx2 * dy3) / den;
      h = (dx1 * dy3 - dy1 * dx3) / den;
    }
    return {
      a: x1 - x0 + g * x1, b: x3 - x0 + h * x3, c: x0,
      d: y1 - y0 + g * y1, e: y3 - y0 + h * y3, f: y0,
      g: g, h: h
    };
  }
  function hApply(m, u, v) {
    var w = m.g * u + m.h * v + 1;
    return { x: (m.a * u + m.b * v + m.c) / w, y: (m.d * u + m.e * v + m.f) / w };
  }

  function tiltField() {
    if (!state) { return; }
    var img = document.getElementById('board-img');
    if (!img) { return; }
    var bb = img.getBoundingClientRect();
    if (!bb.width || !bb.height) { return; }
    /* one line to switch the whole field between the two designs:
       'stand' = cell width, portrait, bottom edge on the cell's bottom edge,
                 the card rises above its cell;
       'fit'   = the whole portrait card inside the cell's four edges, narrower
                 than the cell, with the cell's frame showing at its sides;
       'fill'  = the card takes the cell's exact box. */
    /* SIJAL FIX: the spell rows were given the cell's exact box, which is a
       wide rectangle: the card's own portrait back and a face-up spell were
       both squashed flat into it. A set card is a card, so it takes 'fitp':
       the card's own 2:3 shape inside the cell, standing on the cell's
       bottom line. The monster rows are untouched. */
    /* a set card takes the same box as a monster: the cell is the card on
       every row, so a face-down row and a face-up row are built the same */
    var MODE = { 'mon-p1': fieldMode(), 'st-p1': fieldMode(), 'mon-p2': fieldMode(), 'st-p2': fieldMode() };
    document.documentElement.setAttribute('data-fieldmode', fieldMode());
    /* SIJAL: the far two rows land about 1.5px low against the painted lines
       (4.3/1000 of the board height, measured off the render on all ten far
       cells); the near rows already sit on their lines to 0.1/1000. This is
       the one correction, applied to the far rows only, in fractions of the
       board height. It is a measurement, not a redesign: remove a line to
       undo it. */
    /* the far rows needed a 1.5px lift while a cell was stored as a rectangle;
       with the cell's quad grown to the painted line, the lift is zero. The
       hook stays so a per-row correction can be made without touching the
       geometry code. */
    var Y_NUDGE = {};
    var rows = ['mon-p1', 'st-p1', 'mon-p2', 'st-p2'];
    for (var r = 0; r < rows.length; r++) {
      var id = rows[r], spec = CELL_QUADS[id];
      var rowEl = document.getElementById(id);
      if (!rowEl || !spec) { continue; }
      var cards = rowEl.querySelectorAll('.minion, .setcard');
      for (var i = 0; i < cards.length; i++) {
        var el = cards[i];
        /* an occupied cell wraps its card in a slot, so the card is no longer
           a child of the row: its cell index is the index of its host slot.
           Reading the card's own index gave -1 and skipped every card that
           was actually on the field. */
        var host = (el.parentNode && el.parentNode !== rowEl) ? el.parentNode : el;
        var idx = Array.prototype.indexOf.call(rowEl.children, host);
        if (idx < 0 || idx > 4) { continue; }
        var q = spec.c[idx];
        var ny = (Y_NUDGE[id] || 0) * bb.height;
        var yT = bb.top + spec.y[0] * bb.height + ny, yB = bb.top + spec.y[1] * bb.height + ny;
        var xTL = bb.left + q[0] * bb.width, xTR = bb.left + q[1] * bb.width;
        var xBL = bb.left + q[2] * bb.width, xBR = bb.left + q[3] * bb.width;
        var cellM = solveQuad(xTL, yT, xTR, yT, xBR, yB, xBL, yB);
        if (!cellM) { continue; }
        /* the card's box IS the painted line: the quad above is the hot core
           of his own cell line, measured on the painting, so a card laid on it
           covers the line's inner half and shows no cell between itself and the
           frame. An earlier version grew the quad by 0.32% to chase the line's
           thickness, but the grow was applied after this quad was solved, so it
           only stretched the card's layout box and the card still landed on the
           line: it is gone rather than fixed, because overshooting would push
           each card 6px into its neighbour's gap. */
        var cellW = Math.abs(xBR - xBL), cellH = Math.abs(yB - yT);
        if (cellW < 6 || cellH < 6) { continue; }
        /* the card is as wide as its cell: standing mode lets it rise above the
           cell, fill mode keeps it inside the cell */
        var mode = MODE[id];
        var destW, destH, vAnchor = 1;
        if (mode === 'fill' || mode === 'land') { destW = cellW; destH = cellH; }
        else if (mode === 'fitp') {
          /* the card's own 2:3 shape, as tall as the cell allows, standing on
             the cell's bottom line so the painted frame shows above it */
          var clr = 0.04;
          destH = cellH * (1 - 2 * clr);
          destW = destH * (2 / 3);
          vAnchor = 1;
        }
        else if (mode === 'fit') {
          /* the card keeps its true 2:3 portrait shape and sits inside the
             painted cell with clearance on all four sides, so the frame of the
             cell shows around it and nothing of the card leaves the cell */
          var clear = 0.06;
          var availH = cellH * (1 - 2 * clear), availW = cellW * (1 - 2 * clear);
          destH = availH; destW = destH * (2 / 3);
          if (destW > availW) { destW = availW; destH = destW * 1.5; }
          vAnchor = 0.5;
        }
        else {
          /* stand: the card is as wide as its cell's own bottom edge, stands
             on the cell's bottom line, and its true 2:3 height carries it up
             above the cell's top line the way a card lies on a real board */
          destW = cellW * fieldWidth();
          destH = destW * 1.5;
        }
        /* land: the card is the cell, and its face is composed for the wide
           shape by the .landc block; the illustration is set to slice so it
           covers the window instead of being squeezed into it */
        if (mode === 'land') {
          el.classList.add('landc');
          var lsvg = el.querySelector('.c-art svg');
          if (lsvg) { lsvg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); }
        } else if (el.classList.contains('landc')) {
          el.classList.remove('landc');
        }
        el.style.setProperty('width', destW + 'px', 'important');
        el.style.setProperty('height', destH + 'px', 'important');
        el.style.setProperty('transform', 'none', 'important');
        var cr = el.getBoundingClientRect();
        if (!cr.width || !cr.height) { continue; }
        var hf = Math.min(1.9, destH / cellH);
        var xr = Math.min(1, destW / cellW);
        var x0 = (1 - xr) / 2, x1 = 1 - x0;
        /* a couple of pixels of clearance inside the painted frame at the
           bottom, so no corner of the card bleeds over the frame line */
        var iy = (mode === 'fill' || mode === 'land') ? 0 : Math.min(0.04, 2 / cellH);
        var v1 = 1 - iy, v0 = v1 - hf;
        if (vAnchor === 0.5) { v0 = (1 - hf) / 2; v1 = v0 + hf; }
        var A = hApply(cellM, x0, v0), B = hApply(cellM, x1, v0);
        var C = hApply(cellM, x1, v1), D = hApply(cellM, x0, v1);
        var ox = cr.left, oy = cr.top;
        var H = solveQuad(A.x - ox, A.y - oy, B.x - ox, B.y - oy,
                          C.x - ox, C.y - oy, D.x - ox, D.y - oy);
        if (!H) { continue; }
        /* the box the matrix must map is the element's own layout box: the
           rect with the transform off can be a different size, which left the
           card drawn a few percent inside its cell instead of on it */
        var w = el.offsetWidth || cr.width, h = el.offsetHeight || cr.height;
        el.style.setProperty('transform-origin', '0 0', 'important');
        var put = function (M) {
          /* column-major: m11 m12 m13 m14 | m21 m22 m23 m24 | ... The x row is
             divided by the box width and the y row by its height, so m12 is
             d/h and m21 is b/w. Swapping those two is what pushed every card
             off its cell's centre. */
          el.style.setProperty('transform', 'matrix3d(' + [
            M.a / w, M.d / h, 0, M.g / w,
            M.b / w, M.e / h, 0, M.h / h,
            0, 0, 1, 0,
            M.c, M.f, 0, 1
          ].join(',') + ')', 'important');
        };
        put(H);
        /* depth comes from the card's own projected centre, never from the
           order of the rows in the document: a card whose centre is lower on
           the screen is nearer the viewer and is drawn in front */
        var pcz = el.getBoundingClientRect();
        el.style.setProperty('z-index', String(1000 + Math.round(pcz.top + pcz.height / 2)), 'important');
      }
    }
    paintZones();
  
    /* SIJAL FIX: a long card name is cut off by the band's own ellipsis. The
       name is shrunk until it fits its band instead of being truncated, so no
       card on the board shows a half name. */
    var names = document.querySelectorAll('#screen-game .zones .c-name, #screen-game #hand-p1 .card .c-name');
    for (var ni = 0; ni < names.length; ni++) {
      var nm = names[ni];
      nm.style.removeProperty('font-size');
      if (!nm.clientWidth) { continue; }
      var fs = parseFloat(getComputedStyle(nm).fontSize) || 0;
      if (!fs) { continue; }
      /* the band clips with an ellipsis, so scrollWidth reports no overflow;
         a Range measures the text's real width whatever the clipping says */
      var rng = document.createRange();
      var guard = 0;
      /* the band is a centred flex row with its own padding, so the name box
         can be as wide as its text while the band clips it: the width that
         matters is the band's inner width, not the name's own */
      var host = nm.parentElement, avail = nm.clientWidth;
      if (host && host.clientWidth) {
        var hk = getComputedStyle(host);
        avail = host.clientWidth - (parseFloat(hk.paddingLeft) || 0) -
                (parseFloat(hk.paddingRight) || 0) - 3;
      }
      if (!(avail > 6)) { avail = nm.clientWidth; }
      for (;;) {
        rng.selectNodeContents(nm);
        if (rng.getBoundingClientRect().width <= avail + 1 || guard >= 16) { break; }
        fs *= 0.93;
        nm.style.setProperty('font-size', fs + 'px', 'important');
        guard++;
      }
    }
}

  /* the general square-to-quad solve for a full (x, y) quad */
  function solveQuad(x0, y0, x1, y1, x2, y2, x3, y3) {
    var sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    var a, b, c, d, e, f, g = 0, h = 0;
    if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
      a = x1 - x0; b = x2 - x1; c = x0;
      d = y1 - y0; e = y2 - y1; f = y0;
    } else {
      var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
      var dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
      var den = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(den) < 1e-9) { return null; }
      g = (dx3 * dy2 - dx2 * dy3) / den;
      h = (dx1 * dy3 - dy1 * dx3) / den;
      a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0;
      d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
    }
    return { a: a, b: b, c: c, d: d, e: e, f: f, g: g, h: h };
  }

  function renderGame() {
    fitLayout();
    /* the sheet is never an empty frame: if no card has been tapped yet, the
       arena emblem holds it */
    var peekBox = document.getElementById('peek');
    if (peekBox && !peekBox.innerHTML) { peekRest(); }
    if (!state) { return; }
    refreshLegal();
    var p1 = state.players.p1, p2 = state.players.p2;
    var plays = playableUids(), atks = attackUids(), tgts = targetMap(), pool = tributePool();

    document.getElementById('hp-p1').textContent = p1.lp;
    document.getElementById('hp-p2').textContent = p2.lp;
    /* the music follows the duel: either side under 4000 lifts it, under 1000
       lifts it again, and it comes back down if the life climbs */
    if (FX && typeof FX.musicTension === 'function') { FX.musicTension(Math.min(p1.lp, p2.lp)); }
    var lpMax = Engine.START_LP || 3000;
    var fill1 = document.getElementById('lp-fill-p1');
    var fill2 = document.getElementById('lp-fill-p2');
    if (fill1) { fill1.style.width = Math.max(0, Math.min(100, p1.lp / lpMax * 100)) + '%'; }
    if (fill2) { fill2.style.width = Math.max(0, Math.min(100, p2.lp / lpMax * 100)) + '%'; }
    document.getElementById('deck-p1').textContent = p1.deck.length;
    document.getElementById('deck-p2').textContent = p2.deck.length;
    document.getElementById('grave-p1').textContent = p1.grave.length;
    document.getElementById('grave-p2').textContent = p2.grave.length;
    document.getElementById('foe-hand').textContent = p2.hand.length;

    /* the player and the foe both get a real face when their art exists;
       otherwise the old arena icon stays exactly as it was */
    var youArt = (window.PLAYER && window.PLAYER.art) || '';
    var p1Face = document.getElementById('hero-p1');
    var p2Face = document.getElementById('hero-p2');
    var p1NameEl = document.querySelector('#bar-p1 .lb-name');
    if (p1NameEl) {
      var nick = (window.AvatarPick && window.AvatarPick.name()) || '';
      if (nick) {
        /* the player's own name replaces «أنت» in both languages, as plain text */
        if (p1NameEl.textContent !== nick) { p1NameEl.textContent = nick; }
        if (p1NameEl.getAttribute('data-ar') !== nick) {
          p1NameEl.setAttribute('data-ar', nick);
          p1NameEl.setAttribute('data-en', nick);
        }
      } else if (p1NameEl.getAttribute('data-ar') !== 'أنت') {
        p1NameEl.setAttribute('data-ar', 'أنت');
        p1NameEl.setAttribute('data-en', 'You');
        p1NameEl.textContent = en() ? 'You' : 'أنت';
      }
    }
    var youPick = (window.AvatarPick && window.AvatarPick.art()) || null;
    if (youPick) {
      /* a picked preset replaces the shipped portrait set in the match bar */
      if (!p1Face.querySelector('.av-portrait.preset')) {
        p1Face.innerHTML = '<span class="av-portrait preset">' +
          '<img class="lb-portrait" id="you-face-img" alt=""></span>';
      }
      var pimg = document.getElementById('you-face-img');
      if (pimg && pimg.getAttribute('src') !== youPick) { pimg.src = youPick; }
    } else if (youArt) {
      if (!document.getElementById('you-face-img')) {
        p1Face.innerHTML = '<img class="lb-portrait" id="you-face-img" alt="">';
      }
      var yimg = document.getElementById('you-face-img');
      var ysrc = youArt + '-' + youPose + '.webp';
      if (yimg && yimg.getAttribute('src') !== ysrc) { yimg.src = ysrc; }
    } else {
      p1Face.innerHTML = Art.heroIcon(arena, 'you');
    }
    if (!currentFoe()) { p2Face.innerHTML = Art.heroIcon(arena, 'foe'); }

    var heroTargetable = !!tgts['hero'];
    document.getElementById('hero-p2').classList.toggle('targetable', heroTargetable);
    document.getElementById('lp-p2').classList.toggle('targetable', heroTargetable);
    /* with an empty enemy field the portrait itself is the direct-attack
       target, so it grows and says so */
    var bar2 = document.getElementById('bar-p2');
    var badge = document.getElementById('direct-badge');
    if (heroTargetable && bar2 && !badge) {
      badge = document.createElement('span');
      badge.id = 'direct-badge';
      badge.textContent = en() ? 'tap the portrait' : 'اضغط على الصورة';
      bar2.appendChild(badge);
    } else if (!heroTargetable && badge) {
      badge.remove();
    }

    renderField('p1', { ready: atks, targets: tgts, tributes: pool });
    renderField('p2', { ready: {}, targets: tgts, tributes: {} });

    renderHand(plays);
    renderPhaseBar();
    renderPrompt();
    renderZoom();

    var pill = document.getElementById('turn-pill');
    pill.textContent = state.active === 'p1' ? (en() ? 'Your turn' : 'دورك') : (en() ? 'Enemy turn' : 'دور الخصم');
    pill.classList.toggle('foe', state.active !== 'p1');
    document.getElementById('turn-num').textContent = state.turn;
    var diffEl = document.getElementById('foe-diff');
    if (diffEl) { diffEl.textContent = difficultyName(); }
    var foeNow = currentFoe();
    if (foeNow) {
      var nameEl = document.getElementById('foe-name');
      if (nameEl) { nameEl.textContent = en() ? foeNow.name.en : foeNow.name.ar; }
      var face = document.getElementById('hero-p2');
      if (face) {
        if (!document.getElementById('foe-face-img')) {
          face.innerHTML = '<img class="lb-portrait" id="foe-face-img" alt="">';
        }
        var fimg = document.getElementById('foe-face-img');
        var want = foeArt(foeNow, foePose);
        if (fimg && fimg.getAttribute('src') !== want) { fimg.src = want; }
      }
      if (diffEl) {
        diffEl.textContent = (en() ? 'Level ' : 'المستوى ') + foeLevel(foeNow) + ' · ' + foeStars(foeNow.stars);
      }
    }
    var lp1 = state.players.p1.lp, lp2 = state.players.p2.lp;
    if (foeLastLp.p1 && lp1 < foeLastLp.p1) {
      setYouPose('hurt', 1500);
      if (foeNow) { setFoePose('attack', 1500); foeSay('taunt', 2400); }
    }
    if (foeLastLp.p2 && lp2 < foeLastLp.p2) {
      setYouPose('attack', 1500);
      if (foeNow) { setFoePose('hurt', 1500); foeSay('hurt', 2200); }
    }
    foeLastLp.p1 = lp1;
    foeLastLp.p2 = lp2;

    renderLog();
    paintReadouts();
    renderGraves();
    wireGraves();
    wireGraveChip();
    if (state.phase !== lastPhaseSeen) {
      if (lastPhaseSeen) { phaseCue(state.phase); }
      lastPhaseSeen = state.phase;
    }
    refit();
    updatePreview();
    fitNames(document.getElementById('hand-p1'));
    fitNames(document.querySelector('.field'));
    if (state.winner) {
      setTimeout(showResult, Math.round(820 * (FX.pace ? FX.pace() : 1)));
    }
  }

  /* Every zone is drawn as its own overlay on top of his painting, never baked
     into it, so a zone can change state without touching the art. Three
     states, not two: empty (dimmed interior, thin outline, soft ambient glow
     and an engraved symbol), occupied (the card is the subject, the zone goes
     quiet around it with a contact shadow), and selected or a valid target
     (brighter border, stronger glow, a slow pulse). */
  function paintZones() {
    if (!state) { return; }
    var img = document.getElementById('board-img');
    if (!img) { return; }
    var bb = img.getBoundingClientRect();
    if (!bb.width || !bb.height) { return; }
    var host = document.getElementById('zone-layer');
    if (!host) {
      host = document.createElement('div');
      host.id = 'zone-layer';
      document.getElementById('screen-game').appendChild(host);
    }
    var targets = targetMap();
    var sel = selected && selected.kind === 'monster' ? selected.uid : null;
    var rows = ['mon-p2', 'st-p2', 'mon-p1', 'st-p1'];
    var svg = '<svg width="100%" height="100%" viewBox="0 0 ' + innerWidth + ' ' + innerHeight + '" preserveAspectRatio="none">' +
      '<defs><filter id="zone-blur" x="-30%" y="-30%" width="160%" height="160%">' +
      '<feGaussianBlur stdDeviation="3.2"/></filter></defs>';
    for (var r = 0; r < rows.length; r++) {
      var id = rows[r], spec = CELL_QUADS[id], rowEl = document.getElementById(id);
      if (!spec || !rowEl) { continue; }
      var yT = bb.top + spec.y[0] * bb.height, yB = bb.top + spec.y[1] * bb.height;
      for (var i = 0; i < 5; i++) {
        var q = spec.c[i];
        var pts = [
          (bb.left + q[0] * bb.width) + ',' + yT,
          (bb.left + q[1] * bb.width) + ',' + yT,
          (bb.left + q[2] * bb.width) + ',' + yB,
          (bb.left + q[3] * bb.width) + ',' + yB
        ].join(' ');
        var child = rowEl.children[i];
        var cardEl = child && child.classList &&
          (child.classList.contains('minion') || child.classList.contains('setcard')) ? child : null;
        var st = 'empty';
        if (cardEl) {
          var uid = cardEl.getAttribute('data-uid');
          st = (targets && uid && targets[uid]) || (sel && uid === sel) ? 'selected' : 'occupied';
        }
        if (cardEl) {
          /* a soft contact shadow on the surface under the card, drawn in the
             cell's own plane so it cannot spill into a neighbouring cell */
          var sh = [
            (bb.left + (q[0] + (q[1] - q[0]) * 0.10) * bb.width) + ',' + (yB - (yB - yT) * 0.34),
            (bb.left + (q[1] - (q[1] - q[0]) * 0.10) * bb.width) + ',' + (yB - (yB - yT) * 0.34),
            (bb.left + (q[3] - (q[3] - q[2]) * 0.06) * bb.width) + ',' + (yB - 1),
            (bb.left + (q[2] + (q[3] - q[2]) * 0.06) * bb.width) + ',' + (yB - 1)
          ].join(' ');
          svg += '<polygon class="zone-shadow" filter="url(#zone-blur)" points="' + sh + '"/>';
        }
        svg += '<polygon class="zone ' + st + '" points="' + pts + '"/>';
        if (st === 'empty') {
          var cx = (bb.left + ((q[0] + q[1]) / 2) * bb.width);
          var cy = (yT + yB) / 2;
          var rad = Math.abs(bb.left + q[1] * bb.width - bb.left - q[0] * bb.width) * 0.11;
          svg += '<g class="zone-glyph"><circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) +
                 '" r="' + rad.toFixed(1) + '"/><path d="M' + (cx - rad * 1.5).toFixed(1) + ' ' + cy.toFixed(1) +
                 'H' + (cx + rad * 1.5).toFixed(1) + 'M' + cx.toFixed(1) + ' ' + (cy - rad * 1.5).toFixed(1) +
                 'V' + (cy + rad * 1.5).toFixed(1) + '"/></g>';
        }
      }
    }
    svg += '</svg>';
    host.innerHTML = svg;
  }

  /* tapping a card on the field shows a larger, undistorted copy over the
     board. That is where the whole name and the description are read: the
     field card itself carries only a short name and its two numbers. */
  function zoomCard(el) {
    var old = document.getElementById('card-zoom');
    if (old && old.parentNode) { old.parentNode.removeChild(old); }
    var wrap = document.createElement('div');
    wrap.id = 'card-zoom';
    wrap.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:500;' +
      'display:flex;align-items:center;justify-content:center;background:rgba(4,4,8,.86)';
    var clone = el.cloneNode(true);
    clone.removeAttribute('style');
    clone.style.cssText = 'position:relative;height:78vh;width:auto;aspect-ratio:2/3;' +
      'transform:none;margin:0;box-shadow:0 12px 48px rgba(0,0,0,.85)';
    var nm = clone.querySelector('.c-name');
    if (nm) {
      nm.style.setProperty('white-space', 'normal', 'important');
      nm.style.setProperty('text-overflow', 'clip', 'important');
      nm.style.setProperty('font-size', '4cqw', 'important');
    }
    wrap.appendChild(clone);
    wrap.addEventListener('click', function () {
      if (wrap.parentNode) { wrap.parentNode.removeChild(wrap); }
    });
    document.body.appendChild(wrap);
  }
  /* a long press on any field card opens the zoom. A tap stays the action
     (select, attack) on every card he can act with, so there is one rule and
     no card behaves differently. */
  var LP_MS = 480, lpTimer = null, lpFired = false;
  function fieldCardAt(ev) {
    return ev.target && ev.target.closest
      ? ev.target.closest('#screen-game .zones .minion, #screen-game .zones .setcard') : null;
  }
  document.addEventListener('pointerdown', function (ev) {
    var card = fieldCardAt(ev);
    if (!card) { return; }
    lpFired = false;
    lpTimer = setTimeout(function () {
      lpTimer = null;
      lpFired = true;
      zoomCard(card);
    }, LP_MS);
  }, true);
  function cancelLP() {
    if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
  }
  document.addEventListener('pointerup', cancelLP, true);
  document.addEventListener('pointercancel', cancelLP, true);
  document.addEventListener('pointermove', cancelLP, true);
  /* the release after a long press must not also count as the card's action */
  document.addEventListener('click', function (ev) {
    if (lpFired) { lpFired = false; ev.stopPropagation(); ev.preventDefault(); }
  }, true);

  /* the big ATK/DEF numbers that float above each monster on the field.
     They live on their own layer because the card clips its own box. */
    tiltField();

  function paintReadouts() {
    var field = document.getElementById('field');
    if (!field) { return; }
    var layer = document.getElementById('readout-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'readout-layer';
      field.appendChild(layer);
    }
    layer.innerHTML = '';
    var fr = field.getBoundingClientRect();
    ['p1', 'p2'].forEach(function (side) {
      var row = document.getElementById('mon-' + side);
      if (!row) { return; }
      Array.prototype.forEach.call(row.children, function (cell) {
        var el = cell.classList.contains('minion') ? cell : cell.querySelector('.minion');
        if (!el || el.dataset.atk == null) { return; }
        var r = el.getBoundingClientRect();
        if (!r.width) { return; }
        var b = document.createElement('div');
        b.className = 'mon-stats';
        b.style.left = (r.left - fr.left + r.width / 2).toFixed(1) + 'px';
        b.style.top = (r.top - fr.top - 5).toFixed(1) + 'px';
        b.innerHTML = '<span class="a">' + ICON_SWORD + '<b class="num">' + el.dataset.atk + '</b></span>' +
          '<span class="sep"></span>' +
          '<span class="d">' + ICON_SHIELD + '<b class="num">' + el.dataset.def + '</b></span>';
        layer.appendChild(b);
        /* the badge never spills over its neighbours: shrink it to the zone width */
        var pw = b.offsetWidth;
        if (pw > r.width - 2) {
          b.style.transformOrigin = '50% 100%';
          b.style.transform = 'translate(-50%, -100%) scale(' + ((r.width - 2) / pw).toFixed(3) + ')';
        }
      });
    });
  }

  function renderField(side, opts) {
    var p = state.players[side];
    var monRow = document.getElementById('mon-' + side);
    var stRow = document.getElementById('st-' + side);
    monRow.innerHTML = '';
    stRow.innerHTML = '';

    for (var i = 0; i < Engine.ZONES; i++) {
      var inst = p.monsters[i];
      if (!inst) { monRow.appendChild(slotEl('mon', side)); continue; }
      var isSel = selected && selected.kind === 'monster' && selected.uid === inst.uid;
      var canAttack = side === 'p1' && !!opts.ready[inst.uid] && state.active === 'p1' && !state.pending;
      var el = monsterEl(inst, side, {
        ready: side === 'p1' && !!opts.ready[inst.uid] && !isSel,
        canAttack: canAttack,
        selected: isSel,
        targetable: !!opts.targets[inst.uid],
        tribute: !!opts.tributes[inst.uid],
        picked: tributes.indexOf(inst.uid) >= 0
      });
      (function (node, uid, sd, canAtk) {
        node.addEventListener('click', function (ev) {
          ev.stopPropagation();
          onMonsterTap(uid, sd);
        });
        if (canAtk) {
          node.addEventListener('pointerdown', function (ev) { onAttackDragStart(ev, uid, sd); });
        }
      })(el, inst.uid, side, canAttack);
      /* Keep every occupied cell inside the same mapped slot quad as an empty
         cell. The slot's projective transform then carries the card with the
         board perspective instead of leaving a flat card floating above it. */
      var monCell = slotEl('mon', side);
      monCell.innerHTML = '';
      monCell.appendChild(el);
      monRow.appendChild(monCell);
    }

    for (var j = 0; j < Engine.ZONES; j++) {
      var sp = p.spells[j];
      if (!sp) { stRow.appendChild(slotEl('st', side)); continue; }
      var cel = spellEl(sp, side, {
        targetable: !!opts.targets[sp.uid],
        selected: selected && selected.uid === sp.uid
      });
      (function (node, uid, sd) {
        node.addEventListener('click', function (ev) {
          ev.stopPropagation();
          onSpellTap(uid, sd);
        });
      })(cel, sp.uid, side);
      var spellCell = slotEl('st', side);
      spellCell.innerHTML = '';
      spellCell.appendChild(cel);
      stRow.appendChild(spellCell);
    }
  }

  function renderHand(plays) {
    var p1 = state.players.p1;
    var hand = document.getElementById('hand-p1');
    hand.innerHTML = '';
    var n = p1.hand.length;
    var centre = (n - 1) / 2;
    var nodes = [];
    p1.hand.forEach(function (h) {
      var card = Engine.card(h.cardId);
      var live = !!plays[h.uid];
      var el = cardEl(card, { uid: h.uid, playable: live, dead: !live });
      var isSel = !!(selected && selected.kind === 'hand' && selected.uid === h.uid);
      if (isSel) { el.classList.add('selected'); }
      /* a hold reads the card; a tap still plays it */
      (function (cardId, node) {
        var hold = null, held = false;
        node.addEventListener('pointerdown', function () {
          held = false;
          hold = setTimeout(function () { held = true; showPeek(cardId, 3200); }, 380);
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
          node.addEventListener(ev, function () { if (hold) { clearTimeout(hold); hold = null; } });
        });
        node.addEventListener('click', function (ev) {
          if (held) { held = false; ev.stopPropagation(); return; }
          ev.stopPropagation();
          onHandTap(h.uid);
        });
      })(h.cardId, el);
      hand.appendChild(el);
      nodes.push(el);
    });
    if (!nodes.length) { hand.style.setProperty('--hcw', '0px'); return; }
    var availW = (hand.clientWidth || 400) - 6;
    var budget = fitLayout.cardW || 150;
    /* the fan overlaps the cards anyway, so they may be a little wider than
       an even split: they stay as big as the field cards */
    var fitW = Math.floor((availW * 1.18 - 4 * (nodes.length - 1)) / nodes.length);
    /* the hand card can never be taller than the strip it stands in */
    /* leave room for the fan: the outer cards tilt and sit lower */
    var stripH = (hand.clientHeight || 120) - 22;
    /* in landscape the strip is short, so a legible card is allowed to rise
       above it: the fan may cover the bottom edge of the board, never the
       screen edge */
    var land = document.documentElement.getAttribute('data-land') === 'on';
    var maxByHeight = Math.max(44, Math.floor(stripH * (land ? 1.42 : 1) * 70 / 104));
    var target = Math.max(44, Math.min(budget, fitW, maxByHeight));
    hand.style.setProperty('--hcw', target + 'px');
    var cardW = nodes[0].offsetWidth || target;
    var avail = (hand.clientWidth || 690) - 4;
    var stepPx = nodes.length > 1 ? Math.min(cardW - 2, (avail - cardW) / (nodes.length - 1)) : 0;
    var overlap = Math.max(0, cardW - stepPx);
    /* a real fan: the cards tilt away from the middle and drop at the ends in
       an arc, and the selected one lifts clear of the row and grows a little.
       The tilt is capped so a card's name stays readable on a 390-wide phone */
    var maxRot = overlap > 6 ? (nodes.length > 6 ? 9 : (nodes.length > 4 ? 11 : 12)) : 0;
    /* the arc needs room to bend: in a short strip the cards already fill it,
       so the fan keeps its tilt and drops the arc instead of clipping */
    var arc = stripH >= 78 ? Math.min(9, stripH * 0.06) : 0;
    var place = function () {
      nodes.forEach(function (el, i) {
        var off = i - centre;
        var t = centre > 0 ? (off / centre) : 0;
        var rot = -t * maxRot;
        var isSel = el.classList.contains('selected');
        /* the row bends into an arc, and the bend only ever lifts a card: the
           middle sits higher than the ends, so nothing drops below the strip */
        var drop = (t * t - 1) * arc;
        el.style.marginLeft = el.style.marginRight = (-overlap / 2).toFixed(1) + 'px';
        el.style.transformOrigin = '50% 120%';
        el.style.transform = 'rotate(' + rot.toFixed(1) + 'deg) translateY(' +
          (isSel ? -12 : drop).toFixed(1) + 'px)' +
          (isSel ? ' scale(1.12)' : '');
        el.style.zIndex = String(10 + i + (isSel ? 20 : 0));
      });
    };
    place();
    for (var pass = 0; pass < 4 && nodes.length > 1; pass++) {
      var band = hand.getBoundingClientRect();
      var lo = Infinity, hi = -Infinity;
      nodes.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.left < lo) { lo = r.left; }
        if (r.right > hi) { hi = r.right; }
      });
      var slack = Math.max(0, (band.left + 2) - lo) + Math.max(0, hi - (band.right - 2));
      if (slack <= 1) { break; }
      overlap = Math.min(cardW - 4, overlap + slack / (nodes.length - 1) + 2);
      place();
    }
    /* the hand is rebuilt after the board's own fit, so its names have to be
       measured again on the nodes that are actually on screen */
    fitNames(hand);
  }

  function selectedCard() {
    if (!state || !selected) { return null; }
    var loc = Engine.findInst(state, selected.uid);
    if (!loc) { return null; }
    return { card: Engine.cardOf(loc.inst), inst: loc.inst, zone: loc.zone, side: loc.side };
  }

  /* ---------------- the card, full screen ----------------
     There is no side panel any more: tapping a card anywhere opens it here,
     at the biggest size that fits, with the same words and the same buttons
     the prompt strip would show. A tap outside, or the x, puts it away. */
  var zoomOpen = false;
  /* where the card that was tapped sits on the screen: the enlarged card grows
     out of that spot instead of taking the whole page */
  var zoomAnchor = null;

  function anchorOfUid(uid) {
    if (uid === undefined || uid === null) { return null; }
    var list = document.querySelectorAll('[data-uid="' + uid + '"]');
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (r.width > 1 && r.height > 1) {
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      }
    }
    return null;
  }

  /* the card keeps its own spot: hand cards grow upward out of the hand,
     board cards grow from their middle, and the buttons ride under it. The
     box is clamped inside the screen so the board and the rest of the hand
     stay visible. */
  function placeZoom() {
    var sheet = document.querySelector('#zoom .zoom-sheet');
    var scr = document.getElementById('screen-game');
    if (!sheet || !scr) { return; }
    var W = scr.clientWidth || window.innerWidth;
    var H = scr.clientHeight || window.innerHeight;
    var a = zoomAnchor;
    /* big enough to read the text, small enough to leave the board and the
       rest of the hand in view */
    var tw = Math.max(190, Math.min(W * 0.64, H * 0.52 * 70 / 104));
    var th = tw * 104 / 70;
    sheet.style.width = tw + 'px';
    sheet.style.setProperty('--zw', tw + 'px');
    var cx = a ? a.x + a.w / 2 : W / 2;
    var left = cx - tw / 2;
    var top;
    if (a && a.y > H * 0.58) {
      top = a.y + a.h - th;                 /* hand: grows up from the card */
    } else if (a) {
      top = a.y + a.h / 2 - th / 2;         /* board: grows from its middle */
    } else {
      top = H / 2 - th / 2;
    }
    var m = 8;
    left = Math.min(Math.max(m, left), Math.max(m, W - tw - m));
    var extra = Math.max(0, sheet.offsetHeight - th);
    /* the player's life bar stays readable: the sheet stops above it instead of
       letting the hint and the action row sit on top of the HP number */
    var bar = document.getElementById('bar-p1');
    var barTop = bar ? bar.getBoundingClientRect().top : H;
    var floorLimit = Math.min(H - m, barTop - 6);
    top = Math.min(Math.max(m, top), Math.max(m, floorLimit - th - extra));
    sheet.style.left = Math.round(left) + 'px';
    sheet.style.top = Math.round(top) + 'px';
    var ox = a ? (a.x + a.w / 2 - left) : tw / 2;
    var oy = a ? (a.y + a.h / 2 - top) : th / 2;
    sheet.style.transformOrigin = Math.round(ox) + 'px ' + Math.round(oy) + 'px';
    sheet.style.setProperty('--z0', (a ? Math.max(0.34, a.w / tw) : 0.6).toFixed(3));
    var xb = document.querySelector('#zoom .zoom-x');
    if (xb) {
      var xs = 28;
      xb.style.left = Math.round(Math.min(W - xs - 4, Math.max(4, left + tw - xs + 8))) + 'px';
      xb.style.top = Math.round(Math.min(H - xs - 4, Math.max(4, top - xs * 0.55))) + 'px';
    }
  }

  function closeZoom() {
    if (!zoomOpen) { return; }
    zoomOpen = false;
    renderZoom();
  }

  function renderZoom() {
    var box = document.getElementById('zoom');
    var cardBox = document.getElementById('zoom-card');
    var nameEl = document.getElementById('zoom-name');   /* optional */
    var scr = document.getElementById('screen-game');
    if (!box || !cardBox) { return; }
    var sel = zoomOpen ? selectedCard() : null;
    if (!sel) {
      box.classList.remove('on');
      cardBox.innerHTML = '';
      if (nameEl) { nameEl.textContent = ''; }
      if (scr) { scr.classList.remove('zoomed'); }
      return;
    }
    var card = sel.card;
    var big = cardEl(card);
    if (sel.zone === 'monsters') {
      var atkEl = big.querySelector('.c-atk');
      var defEl = big.querySelector('.c-hp');
      if (atkEl) { atkEl.innerHTML = ICON_SWORD + '<b class="num">' + Engine.atkOf(sel.inst) + '</b>'; }
      if (defEl) { defEl.innerHTML = ICON_SHIELD + '<b class="num">' + Engine.defOf(sel.inst) + '</b>'; }
    }
    cardBox.innerHTML = '';
    cardBox.appendChild(big);
    if (nameEl) {
      var bits = [
        en() ? (EL_EN[card.element] || '') : (EL_AR[card.element] || ''),
        en() ? (KIND_EN[card.type] || '') : (KIND_AR[card.type] || '')
      ];
      if (card.type === 'monster') { bits.push((en() ? 'Level ' : 'مستوى ') + (card.level || 1)); }
      nameEl.textContent = bits.filter(Boolean).join(' · ');
    }
    box.classList.add('on');
    if (scr) { scr.classList.add('zoomed'); }
    fitNames(cardBox);
    /* the prompt copy and the action row live in the sheet, so they have to be
       in place before the sheet is measured and clamped */
    renderPrompt();
    placeZoom();
  }

  function renderPhaseBar() {
    var bar = document.getElementById('phase-bar');
    if (!bar) { return; }
    var mine = state.active === 'p1';
    var html = '';
    PHASE_ROW.forEach(function (ph) {
      var on = state.phase === ph || (ph === 'standby' && state.phase === 'draw');
      html += '<span class="ph' + (on ? ' on' : '') + (mine ? '' : ' foe') + '">' +
        (en() ? PHASE_EN[ph] : PHASE_AR[ph]) + '</span>';
    });
    bar.innerHTML = html;
    var nextBtn = document.getElementById('btn-phase');
    if (nextBtn) {
      var canNext = mine && !state.winner && !state.pending && state.phase !== 'end';
      nextBtn.disabled = !canNext;
      nextBtn.textContent = en() ? 'Next' : 'التالى';
    }
    /* the battle button takes the turn straight to the battle phase, and only
       while there is a battle phase still ahead of it */
    var battleBtn = document.getElementById('btn-battle');
    if (battleBtn) {
      var canBattle = mine && !state.winner && !state.pending &&
        state.phase !== 'battle' && state.phase !== 'end';
      battleBtn.disabled = !canBattle;
    }
    var endBtn = document.getElementById('btn-end');
    if (endBtn) {
      endBtn.disabled = !mine || !!state.winner || !!state.pending;
      endBtn.classList.toggle('wait', !mine);
    }
  }

  /* What the game is asking right now, as data. The strip above the buttons
     and the full-screen card show the same words and the same buttons. */
  function promptModel() {
    if (!state) { return null; }
    var out = { txt: '', btns: [] };
    function btn(kind, label, cls, off) {
      out.btns.push({ k: kind, label: label, cls: cls || '', off: !!off });
    }
    if (state.pending && state.pending.side === 'p1') {
      var trap = state.players.p1.spells[state.pending.zone];
      var tName = trap ? Engine.cardOf(trap).name : 'فخ';
      out.txt = (en() ? 'Trap ready: ' : 'فخ جاهز: ') + '<b>' + escapeHtml(tName) + '</b> — ' +
        (en() ? 'activate it?' : 'تفعّله؟');
      btn('trap-yes', en() ? 'Activate' : 'فعّل الفخ', 'primary');
      btn('trap-no', en() ? 'Skip' : 'سيبها');
      return out;
    }
    if (selected && selected.kind === 'hand') {
      var acts = handActions(selected.uid);
      var need = summonNeeds(selected.uid);
      if (acts.summon.length && need > 0) {
        var ready = acts.summon.filter(function (a) {
          var t = (a.tributes || []).slice().sort().join(',');
          return t === tributes.slice().sort().join(',') && tributes.length === need;
        });
        out.txt = en()
          ? 'Pick ' + need + ' tribute' + (need > 1 ? 's' : '') + ' on your side (' + tributes.length + '/' + need + ')'
          : 'اختار ' + need + ' تقدمة من مخلوقاتك (' + tributes.length + '/' + need + ')';
        btn('summon-yes', en() ? 'Tribute summon' : 'استدى بالتقدمة', 'primary', !ready.length);
        if (!tributes.length) { btn('aim', en() ? 'Pick on the board' : 'اختار من الملعب'); }
        btn('cancel', en() ? 'Cancel' : 'إلغاء');
      } else if (acts.summon.length) {
        out.txt = (en() ? 'Summon ' : 'استدعى ') + '<b>' + escapeHtml(cardNameOf(selected.uid)) + '</b>?';
        btn('summon-yes', en() ? 'Summon' : 'استدعى', 'primary');
        btn('summon-set', en() ? 'Set face down' : 'حطّه بالضهر');
        btn('cancel', en() ? 'Cancel' : 'إلغاء');
      } else if (acts.activate.length) {
        var needsTarget = acts.activate.some(function (a) { return !!a.target; });
        if (!needsTarget) {
          out.txt = (en() ? 'Play ' : 'شغّل ') + '<b>' + escapeHtml(cardNameOf(selected.uid)) + '</b>?';
          btn('play-yes', en() ? 'Activate' : 'فعّلها', 'primary');
          if (acts.set.length) { btn('set-yes', en() ? 'Set face down' : 'حطّها بالضهر'); }
          btn('cancel', en() ? 'Cancel' : 'إلغاء');
        } else {
          out.txt = en() ? 'Pick a target on the board' : 'اختار الهدف من الملعب';
          btn('aim', en() ? 'Pick on the board' : 'اختار من الملعب');
          btn('cancel', en() ? 'Cancel' : 'إلغاء');
        }
      } else if (acts.set.length) {
        out.txt = (en() ? 'Set ' : 'حط ') + '<b>' + escapeHtml(cardNameOf(selected.uid)) + '</b> ' +
          (en() ? 'face down?' : 'بالضهر؟');
        btn('set-yes', en() ? 'Set' : 'حطّه', 'primary');
        btn('cancel', en() ? 'Cancel' : 'إلغاء');
      }
      return out;
    }
    if (selected && selected.kind === 'monster') {
      var posActs = legalCache.filter(function (a) { return a.type === 'changePos' && a.uid === selected.uid; });
      var canAtk = legalCache.some(function (a) { return a.type === 'attack' && a.attacker === selected.uid; });
      /* a spell or trap sitting face down on the field can be activated from
         here on a later turn */
      var fieldActs = legalCache.filter(function (a) { return a.type === 'activate' && a.uid === selected.uid; });
      if (fieldActs.length && !fieldActs.some(function (a) { return !!a.target; })) {
        out.txt = (en() ? 'Activate ' : 'فعّل ') + '<b>' + escapeHtml(cardNameOf(selected.uid)) + '</b>?';
        btn('play-yes', en() ? 'Activate' : 'فعّلها', 'primary');
        btn('cancel', en() ? 'Cancel' : 'إلغاء');
        return out;
      }
      if (posActs.length) {
        var loc = Engine.findInst(state, selected.uid);
        var faceDown = !!(loc && loc.inst.faceDown);
        var toDef = !!(loc && loc.inst.pos === 'atk');
        out.txt = (en() ? 'Change position of ' : 'تغيّر وضع ') + '<b>' + escapeHtml(cardNameOf(selected.uid)) + '</b>' +
          (en() ? '?' : '؟');
        if (faceDown) {
          btn('flip-atk', en() ? 'Flip up in attack' : 'اقلب هجوم', 'primary');
          btn('flip-def', en() ? 'Flip up in defence' : 'اقلب دفاع');
        } else {
          btn('pos-yes', en() ? 'Switch to ' + (toDef ? 'defense' : 'attack') : 'حوّله لـ' + (toDef ? 'دفاع' : 'هجوم'), 'primary');
        }
        btn('cancel', en() ? 'Cancel' : 'إلغاء');
      } else if (canAtk) {
        out.txt = en()
          ? 'Drag the sword onto the enemy you want to hit — or tap the attacker, then the target'
          : 'اسحب السيف من الوحش على اللي عايز تضربه — أو دوس على المهاجم وبعدها على الهدف';
        btn('aim', en() ? 'Pick a target' : 'اختار الهدف', 'primary');
      }
      return out;
    }
    return out;
  }

  function promptBtnHtml(b) {
    return '<button class="ctl ' + b.cls + '" data-pr="' + b.k + '"' + (b.off ? ' disabled' : '') + '>' +
      b.label + '</button>';
  }

  function renderPrompt() {
    var m = promptModel();
    var txt = m ? m.txt : '';
    var btns = m && m.btns.length ? m.btns.map(promptBtnHtml).join('') : '';
    var box = document.getElementById('prompt');
    if (box) {
      box.innerHTML = txt ? '<div class="pr-txt">' + txt + '</div>' +
        (btns ? '<div class="pr-btns">' + btns + '</div>' : '') : '';
      box.classList.toggle('on', !!txt);
    }
    var acts = document.getElementById('zoom-acts');
    if (acts) { acts.innerHTML = btns; }
    var hint = document.getElementById('zoom-hint');
    if (hint) { hint.innerHTML = txt; }
  }

  function cardNameOf(uid) {
    var loc = Engine.findInst(state, uid);
    if (!loc) { return ''; }
    var c = Engine.cardOf(loc.inst);
    return en() ? (c.nameEn || c.name) : c.name;
  }

  /* ---------------- the attack sword ---------------- */
  /* Press on a monster that can attack and the sword comes out of it. Drag it
     onto an enemy monster (or onto the enemy itself for a direct attack) and
     let go: that is the attack. A plain tap still selects the card, so the old
     tap-the-attacker-then-the-target way keeps working. */
  var drag = null;
  var suppressTapUntil = 0;

  function swordNode() { return document.getElementById('atk-sword'); }
  function hintNode() { return document.getElementById('aim-hint'); }

  function attackActionsFor(uid) {
    var out = [];
    legalCache.forEach(function (a) {
      if (a.type === 'attack' && a.attacker === uid) { out.push(a); }
    });
    return out;
  }

  function actionForTarget(uidOrNull) {
    if (!drag) { return null; }
    for (var i = 0; i < drag.acts.length; i++) {
      var t = drag.acts[i].target === undefined ? null : drag.acts[i].target;
      if (t === uidOrNull) { return drag.acts[i]; }
    }
    return null;
  }

  function clearDragTargets() {
    var nodes = document.querySelectorAll('.drag-target');
    for (var i = 0; i < nodes.length; i++) { nodes[i].classList.remove('drag-target'); }
  }

  function clearDragMarks() {
    clearDragTargets();
    var src = document.querySelectorAll('.drag-source');
    for (var i = 0; i < src.length; i++) { src[i].classList.remove('drag-source'); }
  }

  /* The blade is carried, not teleported. It chases the finger through a
     frame-rate independent spring (same feel at 30, 60 or 120Hz), leans into
     the direction it travels, drags a soft trail, and does exactly one hit
     test per frame instead of one per pointer sample. Everything it moves is
     transform and opacity, so the compositor carries it. */
  var SW = null;
  function swordState() {
    if (!SW) { SW = { x: 0, y: 0, tx: 0, ty: 0, fx: 0, fy: 0, ang: 0, speed: 0, raf: 0, last: 0 }; }
    return SW;
  }
  function swordTrailNode() { return document.getElementById('atk-sword-trail'); }
  function clampSword(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function swordPaint() {
    var s = swordNode(), t = swordTrailNode(), st = SW;
    if (!st) { return; }
    var w = window.innerWidth || 360, h = window.innerHeight || 640;
    var sx = clampSword(st.x, 44, w - 44), sy = clampSword(st.y, 76, h - 20);
    if (s) {
      var grow = 1 + Math.min(.08, st.speed / 3400);
      s.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0) rotate(' +
        st.ang.toFixed(2) + 'deg) scale(' + grow.toFixed(3) + ')';
    }
    if (t) {
      t.style.opacity = Math.min(.5, st.speed / 1100).toFixed(2);
      t.style.transform = 'translate3d(' + clampSword(st.fx, 44, w - 44).toFixed(1) + 'px,' +
        clampSword(st.fy, 76, h - 20).toFixed(1) + 'px,0) rotate(' + st.ang.toFixed(2) + 'deg)';
    }
  }
  function swordStep(ts) {
    var st = SW;
    if (!st) { return; }
    var dt = st.last ? Math.min(64, ts - st.last) : 16.7;
    st.last = ts;
    var k = 1 - Math.exp(-dt / 40);       /* where the blade is */
    var kt = 1 - Math.exp(-dt / 90);      /* how it leans */
    var kf = 1 - Math.exp(-dt / 110);     /* how far the trail lags */
    var px = st.x, py = st.y;
    st.x += (st.tx - st.x) * k;
    st.y += (st.ty - st.y) * k;
    var vx = (st.x - px) / dt, vy = (st.y - py) / dt;
    st.speed = Math.sqrt(vx * vx + vy * vy) * 1000;
    st.fx += (st.x - st.fx) * kf;
    st.fy += (st.y - st.fy) * kf;
    if (st.speed > 18) {
      var want = Math.atan2(vy, vx) * 180 / Math.PI + 90;
      var turn = ((want - st.ang + 540) % 360) - 180;
      st.ang += turn * kt + Math.max(-9, Math.min(9, vx * 24)) * kt;
    }
    swordPaint();
    if (drag && drag.moved) { swordAim(st.tx, st.ty); }
    var settled = Math.abs(st.tx - st.x) < .4 && Math.abs(st.ty - st.y) < .4 && st.speed < 10;
    if (settled) {
      st.x = st.tx; st.y = st.ty; st.speed = 0;
      swordPaint();
      if (!drag) { st.raf = 0; st.last = 0; return; }
    }
    st.raf = window.requestAnimationFrame(swordStep);
  }
  function swordAt(x, y) {
    var st = swordState();
    if (!st.raf && !st.x && !st.y) { st.x = x; st.y = y; st.fx = x; st.fy = y; }
    st.tx = x; st.ty = y;
    if (!st.raf) { st.last = 0; st.raf = window.requestAnimationFrame(swordStep); }
  }
  /* which target the blade is over: one call per frame, never per sample */
  function swordAim(x, y) {
    var hit = targetUnder(x, y);
    var key = hit ? (hit.uid === null ? 'hero' : hit.uid) : null;
    if (key === drag.key) { return; }
    clearDragTargets();
    drag.key = key;
    drag.pick = hit ? hit.action : null;
    if (hit) {
      FX.sfx('aim');
      hit.node.classList.add('drag-target');
      if (hit.uid === null) {
        var lp = document.getElementById('lp-p2');
        if (lp) { lp.classList.add('drag-target'); }
      }
    }
  }

  function showSword(on) {
    var s = swordNode(), h = hintNode();
    if (s) { s.classList.toggle('on', !!on); }
    if (h) { h.classList.toggle('on', !!on); }
  }

  /* what is under the finger right now, if it is something we may hit */
  function targetUnder(x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el || !el.closest) { return null; }
    var mon = el.closest('[data-uid]');
    if (mon && mon.dataset.side === 'p2') {
      var a = actionForTarget(mon.dataset.uid);
      if (a) { return { node: mon, uid: mon.dataset.uid, action: a }; }
      return null;
    }
    var hero = el.closest('#hero-p2, #lp-p2');
    if (hero) {
      var h = actionForTarget(null);
      if (h) { return { node: hero, uid: null, action: h }; }
    }
    return null;
  }

  function onAttackDragStart(ev, uid, side) {
    if (!state || state.winner || busy || state.pending) { return; }
    if (state.active !== 'p1' || side !== 'p1') { return; }
    if (ev.button !== undefined && ev.button !== 0) { return; }
    var acts = attackActionsFor(uid);
    if (!acts.length) { return; }
    FX.sfx('grip');
    SW = null;
    var srcNode = elUid(uid);
    var srcBox = srcNode ? srcNode.getBoundingClientRect() : null;
    drag = {
      uid: uid, acts: acts, x0: ev.clientX, y0: ev.clientY, moved: false, pick: null, key: undefined,
      cx: srcBox ? srcBox.left + srcBox.width / 2 : ev.clientX,
      cy: srcBox ? srcBox.top + srcBox.height / 2 : ev.clientY
    };
    document.addEventListener('pointermove', onAttackDragMove, { passive: true });
    document.addEventListener('pointerup', onAttackDragEnd);
    document.addEventListener('pointercancel', onAttackDragEnd);
  }

  function onAttackDragMove(ev) {
    if (!drag) { return; }
    var dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0;
    if (!drag.moved) {
      if (Math.sqrt(dx * dx + dy * dy) < 9) { return; }
      drag.moved = true;
      var src = elUid(drag.uid);
      if (src) { src.classList.add('drag-source'); }
      showSword(true);
      FX.sfx('sword');
    }
    swordAt(ev.clientX, ev.clientY);
  }

  function onAttackDragEnd(ev) {
    document.removeEventListener('pointermove', onAttackDragMove);
    document.removeEventListener('pointerup', onAttackDragEnd);
    document.removeEventListener('pointercancel', onAttackDragEnd);
    var d = drag;
    drag = null;
    clearDragMarks();
    showSword(false);
    if (!d || !d.moved) { return; }        /* a plain tap: the click handler does the old job */
    if (d.pick && ev.type !== 'pointercancel') {
      suppressTapUntil = Date.now() + 500;
      commit(d.pick);
    } else {
      floatInfo(document.getElementById('screen-game'),
        en() ? 'Drop the sword on a target' : 'سيب السيف على الهدف');
    }
  }

  /* ---------------- input ---------------- */
  function onHandTap(uid) {
    if (!state || state.winner || state.active !== 'p1' || busy) { return; }
    /* while a prompt waits, a tap on a hand card only opens it to be read */
    if (state.pending) {
      var pendCard = Engine.findInst(state, uid);
      if (pendCard && pendCard.inst) { showPeek(pendCard.inst.cardId, 3200); }
      return;
    }
    var isSel = !!(selected && selected.kind === 'hand' && selected.uid === uid);
    if (!isSel) {
      selected = { kind: 'hand', uid: uid };
      tributes = [];
      zoomAnchor = anchorOfUid(uid);
      /* portrait has the panel under the hand, so the card is read there
         instead of a sheet opening over the board; landscape keeps the sheet */
      zoomOpen = isLandscapeDuel();
      renderGame();
      return;
    }
    var acts = handActions(uid);
    /* a card that needs tributes stays on its card: tapping it again must not
       quietly set it face down instead of summoning it */
    if (acts.summon.length && summonNeeds(uid) > 0) { zoomOpen = true; renderGame(); return; }
    if (acts.summon.length && summonNeeds(uid) === 0) {
      commit(acts.summon.filter(function (a) { return !a.faceDown; })[0]);
      return;
    }
    if (acts.activate.length && !acts.activate.some(function (a) { return !!a.target; })) {
      commit(acts.activate[0]);
      return;
    }
    if (acts.set.length) { commit(acts.set[0]); return; }
    renderGame();
  }

  function onMonsterTap(uid, side) {
    if (!state || state.winner || busy) { return; }
    if (Date.now() < suppressTapUntil) { return; }
    var tgts = targetMap();
    if (!state.pending && tgts[uid]) { commit(tgts[uid]); return; }
    /* not a legal target: the tap is a request to read the card */
    var looked = Engine.findInst(state, uid);
    if (looked && looked.inst) { showPeek(looked.inst.cardId, 3200); }

    /* picking a tribute */
    var pool = tributePool();
    if (side === 'p1' && pool[uid]) {
      var i = tributes.indexOf(uid);
      if (i >= 0) { tributes.splice(i, 1); }
      else {
        /* never pick more than the summon needs */
        var need = 0;
        if (selected && selected.kind === 'hand') {
          var sa = handActions(selected.uid).summon;
          if (sa.length) { need = (sa[0].tributes || []).length; }
        }
        if (!need || tributes.length < need) { tributes.push(uid); }
      }
      renderGame();
      return;
    }

    if (side !== 'p1' || state.active !== 'p1') {
      selected = { kind: 'monster', uid: uid };
      tributes = [];
      zoomAnchor = anchorOfUid(uid);
      zoomOpen = true;
      renderGame();
      return;
    }
    if (selected && selected.kind === 'monster' && selected.uid === uid) {
      selected = null;
      zoomOpen = false;
    } else {
      selected = { kind: 'monster', uid: uid };
      zoomAnchor = anchorOfUid(uid);
      zoomOpen = true;
    }
    tributes = [];
    renderGame();
  }

  function onSpellTap(uid, side) {
    if (!state || state.winner || busy) { return; }
    if (Date.now() < suppressTapUntil) { return; }
    /* a prompt never takes the cards away: the player can open the card he is
       being asked about, read it, and answer afterwards. The prompt is drawn
       from state.pending, so opening a card cannot answer it for him. */
    var tgts = targetMap();
    if (!state.pending && tgts[uid]) { commit(tgts[uid]); return; }
    selected = { kind: 'monster', uid: uid };
    tributes = [];
    zoomAnchor = anchorOfUid(uid);
    zoomOpen = true;
    renderGame();
  }

  function onEnemyHeroTap() {
    if (!state || state.winner || busy || state.pending) { return; }
    if (Date.now() < suppressTapUntil) { return; }
    var tgts = targetMap();
    if (tgts['hero']) { commit(tgts['hero']); }
    else { selected = null; renderGame(); }
  }

  function promptAction(kind) {
    if (!state) { return; }
    if (kind === 'aim') { closeZoom(); return; }
    if (kind === 'trap-yes' || kind === 'trap-no') {
      commit({ type: 'resolvePending', activate: kind === 'trap-yes' });
      return;
    }
    if (!selected) { return; }
    var acts = handActions(selected.uid);
    if (kind === 'summon-yes') {
      var need = summonNeeds(selected.uid);
      if (need === 0) {
        commit(acts.summon.filter(function (a) { return !a.faceDown; })[0]);
        return;
      }
      var key = tributes.slice().sort().join(',');
      var pickAct = acts.summon.filter(function (a) {
        return (a.tributes || []).slice().sort().join(',') === key;
      })[0];
      if (pickAct) { commit(pickAct); }
      return;
    }
    if (kind === 'summon-set') {
      var setAct = acts.summon.filter(function (a) { return a.faceDown; })[0];
      if (setAct) { commit(setAct); }
      return;
    }
    if (kind === 'play-yes') {
      var act = acts.activate.filter(function (a) { return !a.target; })[0];
      if (act) { commit(act); }
      return;
    }
    if (kind === 'set-yes') {
      if (acts.set[0]) { commit(acts.set[0]); }
      return;
    }
    if (kind === 'pos-yes') {
      var posAct = legalCache.filter(function (a) { return a.type === 'changePos' && a.uid === selected.uid; })[0];
      if (posAct) { commit(posAct); }
      return;
    }
    if (kind === 'flip-atk' || kind === 'flip-def') {
      var want = kind === 'flip-atk' ? 'atk' : 'def';
      var flipAct = legalCache.filter(function (a) {
        return a.type === 'changePos' && a.uid === selected.uid && a.to === want;
      })[0];
      if (flipAct) { commit(flipAct); }
      return;
    }
    if (kind === 'cancel') {
      selected = null;
      tributes = [];
      zoomOpen = false;
      renderGame();
    }
  }

  function sameAction(a, b) {
    if (!a || !b || a.type !== b.type) { return false; }
    if (a.type === 'resolvePending') { return !!a.activate === !!b.activate; }
    if (a.uid !== b.uid) { return false; }
    if (a.type === 'changePos') { return (a.to || '') === (b.to || ''); }
    if (a.type === 'summon') {
      return !!a.faceDown === !!b.faceDown &&
        (a.tributes || []).slice().sort().join(',') === (b.tributes || []).slice().sort().join(',');
    }
    if (a.type === 'attack') { return a.attacker === b.attacker && a.target === b.target; }
    if (a.type === 'activate') { return (a.target || null) === (b.target || null); }
    return true;
  }

  function commit(action) {
    if (!state) { return; }
    if (action.type !== 'resolvePending' && !legalCache.some(function (a) { return sameAction(a, action); })) {
      floatInfo(document.getElementById('screen-game'), en() ? 'Not allowed' : 'الحركة دي مش مسموحة');
      return;
    }
    var before = state.log.length;
    var snap = snapOf(state);
    var next = Engine.applyAction(state, action);
    state = next;
    selected = null;
    tributes = [];
    zoomOpen = false;
    renderGame();
    animate(before, snap);
    afterStep();
  }

  /* ---------------- the app leaves the screen ----------------
     Android tells the page when the activity pauses, resumes or stops. The
     game is a duel with a clock, a music bed and effect sounds, so nothing may
     keep running behind another app: the audio device is handed back, the
     foe's timer and the animation loop are dropped, and coming back picks the
     duel up on the same turn, hand and board. */
  var paused = false;

  function pauseGame() {
    if (paused) { return; }
    paused = true;
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    if (typeof showSword === 'function') { showSword(false); }
    if (FX && FX.suspendAudio) { FX.suspendAudio(); }
    document.documentElement.setAttribute('data-paused', 'on');
  }

  function resumeGame() {
    if (!paused) { return; }
    paused = false;
    document.documentElement.removeAttribute('data-paused');
    if (FX && FX.resumeAudio) { FX.resumeAudio(); }
    if (!state || state.winner) { return; }
    /* the foe was in the middle of its move: take the turn up again */
    if (state.active === 'p2' || (state.pending && state.pending.side === 'p2')) {
      scheduleAI();
    } else {
      busy = false;
      renderGame();
      ensureLive();
    }
  }

  /* the host calls this from onPause, onResume and onStop */
  window.PHARAOH_LIFECYCLE = function (what) {
    if (what === 'pause' || what === 'stop') { pauseGame(); }
    else if (what === 'resume') { resumeGame(); }
    return paused;
  };
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { pauseGame(); } else { resumeGame(); }
  });
  window.addEventListener('pagehide', pauseGame);
  window.addEventListener('pageshow', resumeGame);

  /* ---------------- the duel always has a driver ----------------
     A duel must never sit in a state where the player's taps do nothing and
     nothing else is going to move it. That can happen three ways: the foe is
     on move with no timer, the foe owes an answer to a trap window with no
     timer, or the player's own turn has no legal action left. This runs after
     every action and puts the duel back on its feet instead of freezing. */
  var liveGuard = 0;
  function ensureLive() {
    if (!state || state.winner || paused) { return; }
    if (liveGuard > 4) { return; }
    var acts = Engine.legalActions(state);
    if (state.pending) {
      if (state.pending.side === 'p2' && !aiTimer && !busy) { liveGuard += 1; scheduleAI(); }
      return;
    }
    if (state.active === 'p2' && !aiTimer && !busy) { liveGuard += 1; scheduleAI(); return; }
    if (!acts.length && state.active === 'p1' && !aiTimer) {
      /* the phase has nothing left in it: hand it on rather than stall */
      liveGuard += 1;
      var next = Engine.applyAction(state, { type: 'nextPhase' });
      if (next !== state) {
        var before = state.log.length;
        var snap = snapOf(state);
        state = next;
        selected = null;
        tributes = [];
        zoomOpen = false;
        renderGame();
        animate(before, snap);
        afterStep();
      }
    }
  }

  function afterStep() {
    if (!state || state.winner) { return; }
    /* a trap of yours waits for your answer, never for the enemy's */
    if (state.pending && state.pending.side !== 'p2') { busy = false; renderGame(); ensureLive(); return; }
    if (state.active === 'p2' || (state.pending && state.pending.side === 'p2')) { scheduleAI(); }
    ensureLive();
  }

  function scheduleAI() {
    if (paused) { return; }
    /* online duel: the other side is a person on another device, so the bot
       must never take their turn; their actions arrive over the socket */
    if (window.DuelNet && window.DuelNet.active) { busy = false; FX.thinking(false); return; }
    if (aiTimer) { clearTimeout(aiTimer); }
    busy = true;
    FX.thinking(true);
    aiTimer = setTimeout(function () {
      aiTimer = null;
      FX.thinking(false);
      if (!state || state.winner) { busy = false; return; }
      if (state.pending && state.pending.side !== 'p2') { busy = false; renderGame(); return; }
      var act = AI.chooseAction(state, difficulty);
      if (!act) { busy = false; return; }
      var before = state.log.length;
      var snap = snapOf(state);
      var next = Engine.applyAction(state, act);
      if (next === state) { busy = false; return; }
      state = next;
      renderGame();
      animate(before, snap);
      if (state.winner) { busy = false; return; }
      if (state.pending && state.pending.side !== 'p2') { busy = false; return; }
      if (state.active === 'p2' || (state.pending && state.pending.side === 'p2')) { scheduleAI(); }
      else { busy = false; }
    }, 460);
  }

  function nextPhase() {
    if (!state || state.winner || state.active !== 'p1' || state.pending) { return; }
    commit({ type: 'nextPhase' });
  }

  /* straight to the battle phase: the same step the next button takes, taken
     as far as the battle phase, and never past it */
  function toBattle() {
    if (!state || state.winner || state.active !== 'p1' || state.pending) { return; }
    if (state.phase === 'battle' || state.phase === 'end') { return; }
    var before = state.log.length;
    var snap = snapOf(state);
    var guard = 0;
    while (!state.winner && state.active === 'p1' && !state.pending &&
           state.phase !== 'battle' && state.phase !== 'end' && guard++ < 5) {
      state = Engine.applyAction(state, { type: 'nextPhase' });
    }
    selected = null;
    tributes = [];
    zoomOpen = false;
    renderGame();
    animate(before, snap);
    afterStep();
  }

  function endTurn() {
    if (!state || state.winner || state.active !== 'p1' || state.pending) { return; }
    var before = state.log.length;
    var snap = snapOf(state);
    var guard = 0;
    while (!state.winner && state.active === 'p1' && state.phase !== 'end' && guard++ < 4) {
      state = Engine.applyAction(state, { type: 'nextPhase' });
    }
    selected = null;
    tributes = [];
    zoomOpen = false;
    renderGame();
    animate(before, snap);
    afterStep();
  }

  /* ---------------- animations & log ---------------- */
  function snapOf(s) {
    var out = { uids: {}, lp: { p1: 0, p2: 0 }, rect: {}, pos: {}, html: {} };
    if (!s) { return out; }
    ['p1', 'p2'].forEach(function (side) {
      out.lp[side] = s.players[side].lp;
      s.players[side].monsters.concat(s.players[side].spells).forEach(function (inst) {
        if (!inst) { return; }
        out.uids[inst.uid] = true;
        var node = elUid(inst.uid);
        if (node) {
          var r = node.getBoundingClientRect();
          out.rect[inst.uid] = { x: r.left, y: r.top, w: r.width, h: r.height };
          out.html[inst.uid] = node.outerHTML;
        }
      });
    });
    return out;
  }

  /* a card on the board, never the stand-in copy that is busy shattering */
  function elUid(uid) { return document.querySelector('#field [data-uid="' + uid + '"]'); }

  /* the card that was in that zone a moment ago, rebuilt at its old spot */
  function ghostCard(uid, snap) {
    var r = snap && snap.rect ? snap.rect[uid] : null;
    if (!r) { return null; }
    var g = document.createElement('div');
    g.className = 'fx-ghost';
    g.style.left = r.x + 'px';
    g.style.top = r.y + 'px';
    g.style.width = r.w + 'px';
    g.style.height = r.h + 'px';
    if (snap.html && snap.html[uid]) {
      g.innerHTML = snap.html[uid];
      /* the copy must not answer for the card it copies */
      Array.prototype.forEach.call(g.querySelectorAll('[data-uid]'), function (n) { n.removeAttribute('data-uid'); });
    }
    document.body.appendChild(g);
    return g;
  }

  function ghostAt(r) {
    var g = document.createElement('div');
    g.className = 'fx-ghost';
    g.style.left = r.x + 'px';
    g.style.top = r.y + 'px';
    g.style.width = r.w + 'px';
    g.style.height = r.h + 'px';
    document.body.appendChild(g);
    setTimeout(function () { g.remove(); }, Math.round(1700 * (FX.pace ? FX.pace() : 1)));
    return g;
  }

  /* a float is anchored to a box and then grows to the right: near the edge of
     the screen (the hero faces sit in the corner) it used to run off and lose
     digits, so every float is pulled back inside the viewport */
  function clampFloat(f) {
    var r = f.getBoundingClientRect();
    var pad = 8;
    var left = parseFloat(f.style.left) || 0;
    if (r.right > window.innerWidth - pad) { left -= (r.right - (window.innerWidth - pad)); }
    if (r.left < pad) { left += (pad - r.left); }
    f.style.left = left + 'px';
  }

  function floatAt(x, y, text, cls) {
    var f = document.createElement('div');
    f.className = 'float ' + (cls || '');
    f.textContent = text;
    f.style.left = (x - 10) + 'px';
    f.style.top = y + 'px';
    document.body.appendChild(f);
    clampFloat(f);
    setTimeout(function () { f.remove(); }, 900);
  }

  /* ---------------- numbers on the board ----------------
     Every floating number lives inside the board: never on the turn chip,
     never on a life bar, and two numbers that land together step apart
     instead of printing on top of each other. */
  var liveFloats = [];
  function boardBox() {
    /* in the wide (laptop) layout the visible field is the four zone rows, not
       the portrait #field box, so the clamp has to follow the rows that are on
       screen or every number is pushed to the portrait coordinates */
    if (document.documentElement.getAttribute('data-land') === 'on') {
      var ids = ['st-p2', 'mon-p2', 'mon-p1', 'st-p1'];
      var l = 1e9, t = 1e9, r = -1e9, b = -1e9, any = false;
      for (var i = 0; i < ids.length; i++) {
        var e = document.getElementById(ids[i]);
        if (!e) { continue; }
        var q = e.getBoundingClientRect();
        if (q.width < 5 || q.height < 5) { continue; }
        any = true;
        l = Math.min(l, q.left); t = Math.min(t, q.top);
        r = Math.max(r, q.right); b = Math.max(b, q.bottom);
      }
      if (any) { return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }; }
    }
    var f = document.getElementById('field');
    return f ? f.getBoundingClientRect() : null;
  }
  function placeFloat(f, r) {
    var w = f.offsetWidth || 44;
    var h = f.offsetHeight || 26;
    var b = boardBox();
    var pad = 8;
    var rise = 30;               /* the animation lifts the number 26px */
    var left = r.left + r.width / 2 - w / 2;
    var top = r.top + r.height / 3 - h / 2;
    if (b) {
      left = Math.min(Math.max(left, b.left + pad), b.right - w - pad);
      top = Math.min(Math.max(top, b.top + pad + rise), b.bottom - h - pad);
    }
    var guard = 0;
    while (guard < 8 && liveFloats.some(function (o) {
      return Math.abs(o.left - left) < w * 0.75 && Math.abs(o.top - top) < h * 1.05;
    })) {
      top -= (h + 5);
      if (b && top < b.top + pad + rise) {
        top = r.top + r.height / 3 - h / 2;
        left += (w * 0.7);
      }
      guard += 1;
    }
    f.style.left = left + 'px';
    f.style.top = top + 'px';
    var rec = { left: left, top: top };
    liveFloats.push(rec);
    setTimeout(function () {
      var i = liveFloats.indexOf(rec);
      if (i >= 0) { liveFloats.splice(i, 1); }
      if (f.parentNode) { f.remove(); }
    }, 950);
  }

  function floatText(el, text, cls) {
    if (!el) { return; }
    var f = document.createElement('div');
    f.className = 'float ' + (cls || '');
    f.textContent = text;
    document.body.appendChild(f);
    placeFloat(f, el.getBoundingClientRect());
  }

  function floatInfo(el, text) {
    if (!el) { return; }
    var f = document.createElement('div');
    f.className = 'float info';
    f.textContent = text;
    document.body.appendChild(f);
    placeFloat(f, el.getBoundingClientRect());
  }

  /* ---------------- the card beside the board ----------------
     Whatever was just played, or whatever the player taps, shows itself at the
     field's right edge: art, name, type, the whole text and the numbers. It
     clears itself, so the board is never held hostage by it. */
  var peekTimer = null;
  /* the reserved panel under the hand: the selected card, whole, at the one
     size the layout can give it. It is drawn from the same face image the
     card itself uses, so the panel can never disagree with the card. */
  function updatePreview() {
    var box = document.getElementById('hand-preview');
    if (!box) { return; }
    var img = box.querySelector('.pv-face');
    var id = null;
    if (selected && state) {
      if (selected.kind === 'hand') {
        var hl = (state.players.p1 && state.players.p1.hand) || [];
        for (var i = 0; i < hl.length; i++) {
          if (hl[i].uid === selected.uid) { id = hl[i].cardId; break; }
        }
      } else {
        var f = Engine.findInst(state, selected.uid);
        if (f && f.inst) { id = f.inst.cardId; }
      }
    }
    if (!id) {
      box.classList.remove('on');
      img.removeAttribute('src');
      return;
    }
    var want = 'cards/' + id + '.webp';
    if (img.getAttribute('src') !== want) { img.setAttribute('src', want); }
    /* the panel reads the card rather than shrinking it: the face is a
       thumbnail, and the words are set at a size a phone can read. The card's
       own text is never scaled down to fit a panel. */
    var c = Engine.card(id);
    var nm = box.querySelector('.pv-name'), st = box.querySelector('.pv-stats'), tx = box.querySelector('.pv-text');
    if (c) {
      if (nm) { nm.textContent = LANG === 'en' ? (c.nameEn || c.name) : (c.name || c.nameEn || ''); }
      if (st) {
        var bits = [];
        /* only a monster carries numbers; a spell or a trap showing ATK 0 reads
           as a bug, not as a card */
        if (c.type === 'monster') {
          if (c.atk != null) { bits.push('ATK ' + c.atk); }
          if (c.def != null) { bits.push('DEF ' + c.def); }
          if (c.level != null) { bits.push('LV ' + c.level); }
        }
        st.textContent = bits.join('   ');
        st.style.display = bits.length ? '' : 'none';
      }
      if (tx) { tx.textContent = (LANG === 'en' ? (c.textEn || c.text) : (c.text || c.textEn || '')) || ''; }
    }
    /* face-up or face-down is his choice, not ours: the engine already offers
       both actions, so the panel asks which one instead of deciding for him */
    var act = box.querySelector('.pv-actions');
    if (!act) { act = document.createElement('div'); act.className = 'pv-actions'; box.appendChild(act); }
    act.innerHTML = '';
    if (selected && selected.kind === 'hand' && state && state.active === 'p1' && !state.winner && !state.pending && !busy) {
      var ha = handActions(selected.uid) || { summon: [], set: [], activate: [] };
      var mk = function (label, fn) {
        var b = document.createElement('button');
        b.className = 'pv-btn'; b.type = 'button'; b.textContent = label;
        /* the panel is re-rendered on a timer, which can replace the button
           between mousedown and click and swallow the click: act on pointerdown */
        var fired = false;
        var go = function (e) { e.preventDefault(); e.stopPropagation(); if (fired) { return; } fired = true; fn(); };
        b.addEventListener('pointerdown', go);
        b.addEventListener('click', function (e) { e.stopPropagation(); if (fired) { return; } fired = true; fn(); });
        act.appendChild(b);
      };
      if (ha.summon && ha.summon.length) {
        var up = ha.summon.filter(function (x) { return !x.faceDown; })[0];
        var dn = ha.summon.filter(function (x) { return x.faceDown; })[0];
        if (up) { mk('استدعاء', function () { commit(up); }); }
        if (dn) { mk('بالوجه السفلي', function () { commit(dn); }); }
      }
      if (ha.set && ha.set.length) { mk('تعيين مقلوب', function () { commit(ha.set[0]); }); }
      if (ha.activate && ha.activate.length) {
        var plain = ha.activate.filter(function (x) { return !x.target; })[0];
        if (plain) { mk('تفعيل', function () { commit(plain); }); }
      }
    }
    /* a monster (or a face-down spell) already on the field: the panel offers
       its legal field actions - flip / change position, and activating a set
       card - so a position can be changed on a later turn, never the turn it
       was summoned (the engine already refuses that) */
    if (selected && selected.kind === 'monster' && state && state.active === 'p1' && !state.winner && !state.pending && !busy) {
      var posActs = legalCache.filter(function (a) { return a.type === 'changePos' && a.uid === selected.uid; });
      var fActs = legalCache.filter(function (a) { return a.type === 'activate' && a.uid === selected.uid; });
      var loc = Engine.findInst(state, selected.uid);
      var down = !!(loc && loc.inst && loc.inst.faceDown);
      var addBtn = function (label, action) {
        var b = document.createElement('button');
        b.className = 'pv-btn'; b.type = 'button'; b.textContent = label;
        var done = false;
        var go = function (e) { e.preventDefault(); e.stopPropagation(); if (done) { return; } done = true; commit(action); };
        b.addEventListener('pointerdown', go);
        b.addEventListener('click', function (e) { e.stopPropagation(); if (done) { return; } done = true; commit(action); });
        act.appendChild(b);
      };
      if (fActs.length && !fActs.some(function (a) { return !!a.target; })) {
        addBtn(LANG === 'en' ? 'Activate' : 'فعّلها', fActs[0]);
      }
      if (posActs.length) {
        if (down) {
          var fa = posActs.filter(function (a) { return a.to === 'atk'; })[0];
          var fd = posActs.filter(function (a) { return a.to === 'def'; })[0];
          if (fa) { addBtn(LANG === 'en' ? 'Flip up in attack' : 'اقلب هجوم', fa); }
          if (fd) { addBtn(LANG === 'en' ? 'Flip up in defence' : 'اقلب دفاع', fd); }
        } else {
          addBtn(LANG === 'en' ? 'Change position' : 'غيّر الوضع', posActs[0]);
        }
      }
    }
    box.classList.add('on');
  }

  function showPeek(cardId, hold) {
    var box = document.getElementById('peek');
    if (!box) { return; }
    var c = cardId && Engine.card(cardId);
    if (!c) { return; }
    /* the peek is the card itself, the same face the hand uses, set inside his
       painted side panel: one face to keep right, and the card reads as a card
       instead of a sheet glued to the board */
    box.innerHTML = '';
    /* the peek draws the same node the hand draws: the card in the player's
       hand is cloned, face and all, and only its size differs */
    var pkSrc = null;
    var handList = (state && state.players && state.players.p1 && state.players.p1.hand) || [];
    for (var hi = 0; hi < handList.length; hi++) {
      if (handList[hi].cardId === cardId) {
        pkSrc = document.querySelector('#hand-p1 .card[data-uid="' + handList[hi].uid + '"]');
        break;
      }
    }
    var pkCard = pkSrc ? pkSrc.cloneNode(true) : cardEl(c, {});
    pkCard.classList.remove('playable', 'selected');
    pkCard.classList.add('peek-card');
    box.appendChild(pkCard);
    box.classList.add('on');
    if (window.FaceFit && window.FaceFit.run) { setTimeout(window.FaceFit.run, 0); }
    /* landscape gives the sheet a real frame, so the last card stays in it
       until another one is tapped; portrait still clears itself */
    if (peekTimer) { clearTimeout(peekTimer); }
    if (!isLandscapeDuel()) {
      peekTimer = setTimeout(function () { box.classList.remove('on'); }, hold || 2600);
    }
  }

  /* Before the first tap the sheet is never an empty black box: it shows the
     arena emblem, quietly, until a card takes its place. */
  function peekRest() {
    var box = document.getElementById('peek');
    if (!box || !isLandscapeDuel()) { return; }
    /* a duel always has a card in the side panel: the newest card in the hand
       sits there until the player taps or plays another one */
    var hand = state && state.players && state.players.p1 && state.players.p1.hand;
    if (hand && hand.length) {
      showPeek(hand[hand.length - 1].cardId, 0);
      return;
    }
    if (box.dataset.rest === arena && box.classList.contains('on')) { return; }
    box.innerHTML = '<div class="pk pk-rest">' +
      '<span class="pk-emblem"><i></i><b>' + escapeHtml(ARENAS[arena].ar) + '</b><i></i></span>' +
      '</div>';
    box.dataset.rest = arena;
    box.classList.add('on');
  }

  /* the graveyard chip walks its cards through the same panel */
  var graveWalk = 0;
  function peekGrave() {
    if (!state) { return; }
    var grave = state.players.p1.grave || [];
    if (!grave.length) { return; }
    graveWalk = graveWalk % grave.length;
    var entry = grave[grave.length - 1 - graveWalk];
    showPeek(entry.cardId, 3600);
    graveWalk = (graveWalk + 1) % grave.length;
  }
  /* ---------------- the graveyards ----------------
     Every card that leaves the board or the hand lands in its owner's grave,
     in order. Each player gets a tile in the strip beside the board: a stacked
     card back and the count. Tapping one opens the whole grave, newest first,
     as readable card faces. Closing it puts the duel back exactly as it was. */
  var graveSide = 'p1';

  function graveOf(side) {
    if (!state || !state.players || !state.players[side]) { return []; }
    return state.players[side].grave || [];
  }

  function graveOwnerName(side) {
    if (side === 'p1') {
      var nick = (window.AvatarPick && window.AvatarPick.name()) || '';
      return nick || (en() ? 'Your grave' : 'مقبرتك');
    }
    var foe = currentFoe();
    if (foe) { return en() ? (foe.name.en || foe.name.ar) : (foe.name.ar || foe.name.en); }
    return en() ? 'Foe grave' : 'مقبرة الخصم';
  }

  function renderGraves() {
    ['p1', 'p2'].forEach(function (side) {
      var tile = document.getElementById('gy-' + side);
      if (!tile) { return; }
      var grave = graveOf(side);
      var count = document.getElementById('gy-count-' + side);
      if (count) { count.textContent = grave.length; }
      var stack = document.getElementById('gy-stack-' + side);
      if (stack) {
        /* the cards that are actually in there: their own art and their name,
           newest first, so the grave reads at a glance and not as a number */
        /* one card at a time in his side panel: the newest card in the grave,
           not a row of them */
        var recent = grave.slice(-1);
        stack.innerHTML = recent.map(function (inst) {
          var c = Engine.card(inst.cardId);
          var nm = en() ? (c.nameEn || c.name) : c.name;
          return '<span class="gy-card" data-card="' + escapeHtml(c.id) + '">' +
            /* the grave thumbnail is the card image itself now, so nothing
               reads the art folder for a card face any more */
            '<img src="cards/' + c.id + '.webp" alt="" draggable="false">' +
            '<b>' + escapeHtml(nm || '') + '</b></span>';
        }).join('');
      }
      tile.classList.toggle('empty', !grave.length);
      var cap = document.getElementById('gy-cap-' + side);
      if (cap) {
        var gLabel = en() ? (side === 'p1' ? 'Your grave' : 'Foe grave')
                          : (side === 'p1' ? 'مقبرتك' : 'مقبرة الخصم');
        cap.textContent = gLabel + ' · ' + grave.length;
      }
    });
  }

  function wireGraves() {
    ['p1', 'p2'].forEach(function (side) {
      var tile = document.getElementById('gy-' + side);
      if (!tile || tile.dataset.wired) { return; }
      tile.dataset.wired = '1';
      tile.addEventListener('click', function (ev) { ev.stopPropagation(); openGrave(side); });
      tile.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openGrave(side); }
      });
    });
  }

  function openGrave(side) {
    if (!state) { return; }
    graveSide = side === 'p2' ? 'p2' : 'p1';
    var grave = graveOf(graveSide);
    var cards = grave.map(function (g) { return Engine.card(g.cardId); }).filter(Boolean);
    var seen = {};
    cards.forEach(function (c) { seen[c.id] = (seen[c.id] || 0) + 1; });
    var title = document.getElementById('gv-title');
    if (title) {
      title.textContent = (en() ? 'Grave · ' : 'مقبرة · ') + graveOwnerName(graveSide);
      title.setAttribute('data-ar', 'مقبرة · ' + graveOwnerName(graveSide));
      title.setAttribute('data-en', 'Grave · ' + graveOwnerName(graveSide));
    }
    var total = document.getElementById('gv-count');
    if (total) { total.textContent = grave.length + (en() ? ' cards' : ' كارت'); }
    var sum = document.getElementById('gv-sum');
    if (sum) {
      var kinds = { monster: 0, spell: 0, trap: 0 };
      cards.forEach(function (c) { if (kinds[c.type] != null) { kinds[c.type] += 1; } });
      sum.innerHTML =
        '<span class="dv-chip">' + (en() ? 'Monsters' : 'وحوش') + ' <b>' + kinds.monster + '</b></span>' +
        '<span class="dv-chip">' + (en() ? 'Spells' : 'تعاويذ') + ' <b>' + kinds.spell + '</b></span>' +
        '<span class="dv-chip">' + (en() ? 'Traps' : 'فخاخ') + ' <b>' + kinds.trap + '</b></span>' +
        '<span class="dv-chip">' + (en() ? 'Different cards' : 'كروت مختلفة') + ' <b>' + Object.keys(seen).length + '</b></span>';
    }
    var grid = document.getElementById('gv-grid');
    if (grid) {
      grid.innerHTML = '';
      if (!grave.length) {
        var empty = document.createElement('div');
        empty.className = 'gv-empty';
        empty.textContent = en() ? 'The grave is empty.' : 'المقبرة فاضية.';
        grid.appendChild(empty);
      } else {
        /* newest first: the last card in is the first card read. On the wide
           table the screen is short, so each card is a row with its art, name
           and full text; upright there is room for the card faces themselves. */
        var wide = isLandscapeDuel();
        grid.classList.toggle('gv-rows', wide);
        grave.slice().reverse().forEach(function (g) {
          var c = Engine.card(g.cardId);
          if (!c) { return; }
          if (wide) {
            var row = document.createElement('div');
            row.className = 'gv-row';
            row.dataset.cardId = c.id;
            var elName = en() ? (EL_EN[c.element] || c.elementEn || '') : (EL_AR[c.element] || '');
            var kind = en() ? (KIND_EN[c.type] || c.typeEn || '') : (KIND_AR[c.type] || '');
            var stats = c.type === 'monster'
              ? '<span class="gv-stats"><span class="c-atk">' + ICON_SWORD + '<b>' + c.atk + '</b></span>' +
                '<span class="c-hp">' + ICON_SHIELD + '<b>' + c.def + '</b></span>' +
                (c.level ? '<span class="gv-lvl">' + (en() ? 'Level ' : 'مستوى ') + c.level + '</span>' : '') + '</span>'
              : '';
            row.innerHTML = '<span class="gv-thumb">' + Art.cardArt(c) + '</span>' +
              '<span class="gv-body">' +
                '<span class="gv-name">' + escapeHtml(en() ? (c.nameEn || c.name) : c.name) + '</span>' +
                '<span class="gv-meta">' + escapeHtml(elName) + ' · ' + escapeHtml(kind) + '</span>' +
                '<span class="gv-text">' + escapeHtml(cardTextOf(c, LANG)) + '</span>' +
                stats +
              '</span>';
            grid.appendChild(row);
          } else {
            var cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.cardId = c.id;
            cell.appendChild(cardEl(c, {}));
            grid.appendChild(cell);
          }
        });
      }
    }
    var stamp = document.getElementById('gv-stamp');
    if (stamp && window.BUILD_STAMP) {
      stamp.textContent = 'v' + BUILD_STAMP.version + ' (' + BUILD_STAMP.code + ') · ' +
        BUILD_STAMP.at + ' · ' + BUILD_STAMP.id;
    }
    var view = document.getElementById('grave-view');
    if (view) { view.classList.add('on'); }
  }

  function closeGrave() {
    var view = document.getElementById('grave-view');
    if (view) { view.classList.remove('on'); }
  }

  function graveOpen() {
    var view = document.getElementById('grave-view');
    return !!(view && view.classList.contains('on'));
  }

  function wireGraveChip() {
    /* in portrait the two grave counts on the life bars are the way in */
    [['p1', 'grave-p1'], ['p2', 'grave-p2']].forEach(function (pair) {
      var chip = document.getElementById(pair[1]);
      if (!chip) { return; }
      var host = chip.parentNode;
      if (!host || host.dataset.peekWired) { return; }
      host.dataset.peekWired = '1';
      host.style.cursor = 'pointer';
      host.addEventListener('click', function (ev) { ev.stopPropagation(); openGrave(pair[0]); });
    });
  }

  /* ---------------- the phase beat ----------------
     A short Arabic cue for the phase that just started, quieter than the turn
     beat and gone in a second. */
  var PHASE_CUE_AR = { draw: 'مرحلة السحب', standby: 'مرحلة التحضير', main1: 'المرحلة الرئيسية',
    battle: 'مرحلة القتال', main2: 'المرحلة الرئيسية ٢', end: 'نهاية الدور' };
  var PHASE_CUE_EN = { draw: 'Draw phase', standby: 'Standby phase', main1: 'Main phase',
    battle: 'Battle phase', main2: 'Main phase 2', end: 'End of turn' };
  var lastPhaseSeen = null;
  function phaseCue(phase) {
    var host = document.getElementById('screen-game');
    if (!host || !phase) { return; }
    var old = document.getElementById('fx-phase');
    if (old) { old.remove(); }
    var d = document.createElement('div');
    d.id = 'fx-phase';
    d.className = 'fx-phase';
    d.textContent = en() ? (PHASE_CUE_EN[phase] || phase) : (PHASE_CUE_AR[phase] || phase);
    var pace = FX.pace ? FX.pace() : 1;
    d.style.animationDuration = Math.round(1050 * pace) + 'ms';
    host.appendChild(d);
    setTimeout(function () { if (d.parentNode) { d.remove(); } }, Math.round(1120 * pace));
  }

  /* ---------------- the win is a moment ----------------
     The board stays where it is, dimmed, and the card that won is shown large
     before the result panel arrives. */
  function victoryBeat(done) {
    var host = document.getElementById('screen-game');
    var box = document.getElementById('victory');
    var won = !!(state && state.winner === 'p1');
    var pace = FX.pace ? FX.pace() : 1;
    function finish() {
      if (box) { box.classList.remove('on'); box.innerHTML = ''; }
      if (done) { done(); }
    }
    if (!host || !box || !state) { finish(); return; }
    /* the win is the only thing on screen: the reading strip steps aside */
    var peekEl = document.getElementById('peek');
    if (peekEl) { peekEl.classList.remove('on'); }
    var side = state.winner === 'p2' ? 'p2' : 'p1';
    var best = null;
    state.players[side].monsters.forEach(function (m) {
      if (!m) { return; }
      var c = Engine.card(m.cardId);
      if (!c) { return; }
      if (!best || (c.atk || 0) > (Engine.card(best.cardId).atk || 0)) { best = m; }
    });
    if (!best && state.lastEvent && state.lastEvent.aUid) {
      var last = Engine.findInst(state, state.lastEvent.aUid);
      if (last) { best = last.inst; }
    }
    var card = best ? Engine.card(best.cardId) : null;
    box.className = won ? 'on' : 'on lose';
    box.innerHTML =
      '<div class="vic-inner">' +
        '<div class="vic-ribbon">' + (won ? 'فوز' : 'خسارة') + '</div>' +
        (card ? '<div class="vic-card"><img src="' + PharaohArt.artSrc(card) + '" alt="">' +
          '<div class="vic-name">' + escapeHtml(en() ? card.nameEn : card.name) + '</div></div>' : '') +
        '<div class="vic-line">' + (won ? 'نقاط حياتك: ' : 'نقاط حياة الخصم: ') +
          state.players[side].lp + ' · ' + (en() ? 'turns ' : 'الأدوار ') + state.turn + '</div>' +
      '</div>';
    setTimeout(finish, Math.round(1900 * pace));
  }

  function animate(fromIndex, snap) {
    if (!state) { return; }
    var pace = FX.pace ? FX.pace() : 1;
    snap = snap || { uids: {}, lp: { p1: 0, p2: 0 }, rect: {} };
    var entries = state.log.slice(fromIndex);
    var delay = 0;

    /* 1) new cards drop into their zones */
    ['p1', 'p2'].forEach(function (side) {
      state.players[side].monsters.concat(state.players[side].spells).forEach(function (inst) {
        if (!inst || snap.uids[inst.uid]) { return; }
        (function (node, d, cardId) {
          if (!node) { return; }
          setTimeout(function () {
            FX.summon(node);
            FX.flash(node, null);
            FX.sfx('summon');
            showPeek(cardId, 1800);
            var cell = node.parentNode;
            if (cell && cell.classList) {
              cell.classList.add('cell-land');
              setTimeout(function () { cell.classList.remove('cell-land'); }, 560);
            }
          }, d);
        })(elUid(inst.uid), delay, inst.cardId);
        delay += 120;
      });
    });

    /* 2) the battle: the attacker lunges, the target takes it */
    var ghosts = {};
    function ghostFor(uid) {
      if (!ghosts[uid]) { ghosts[uid] = ghostCard(uid, snap); }
      return ghosts[uid];
    }
    var ev = state.lastEvent;
    if (ev && ev.kind === 'battle') {
      var foeSide = ev.side === 'p1' ? 'p2' : 'p1';
      /* either card may already be off the board: a stand-in at its old spot
         keeps the strike readable */
      var atkEl = elUid(ev.aUid) || ghostFor(ev.aUid);
      var tgtEl = ev.tUid ? (elUid(ev.tUid) || ghostFor(ev.tUid))
        : document.getElementById('hero-' + foeSide);
      /* the slash still lands on the portrait, but the number prints on the
         life bar: on a 34px face in the screen corner it was unreadable */
      var tgtBar = ev.tUid ? null : document.getElementById('hp-' + foeSide);
      (function (a, t, d, e, bn) {
        setTimeout(function () {
          if (a && t) { FX.lunge(a, t, 190); }
          FX.sfx('attack');
        }, d);
        setTimeout(function () {
          if (t) { FX.slash(t); FX.flash(t, null); FX.sfx('hit'); }
          /* the number lands on whoever paid it */
          var payer = e.killed === 'a' ? a : (bn || t);
          if (e.damage > 0) { floatText(payer, '-' + e.damage, 'hit'); }
          else if (e.both) { floatText(payer, '×', 'hit'); }
          FX.shake(e.damage >= 500 ? 3 : 2);
          FX.buzz(e.damage > 0 ? 26 : 14);
        }, d + Math.round(62 * pace));
      })(atkEl, tgtEl, delay, ev, tgtBar);
      delay += Math.round(150 * pace);
    }

    /* 3) life points move */
    ['p1', 'p2'].forEach(function (side) {
      var from = snap.lp[side];
      var to = state.players[side].lp;
      if (from === to) { return; }
      var node = document.getElementById('hp-' + side);
      (function (n, a, b, d) {
        setTimeout(function () {
          var lost = b < a;
          if (n) {
            FX.tick(n, a, b, 300);
            floatText(n, (lost ? '-' : '+') + Math.abs(b - a), lost ? 'dmg big' : 'heal');
          }
          FX.sfx(lost ? 'tick' : 'heal');
        }, d);
      })(node, from, to, delay);
      delay += 130;
    });

    /* 4) cards that left the field break up where they stood */
    var gone = [];
    Object.keys(snap.uids).forEach(function (uid) {
      if (!elUid(uid)) { gone.push(uid); }
    });
    gone.forEach(function (uid) {
      if (!snap.rect[uid]) { return; }
      (function (node, d) {
        setTimeout(function () { if (node) { FX.shatter(node); } }, d);
      })(ghostFor(uid), Math.max(0, delay - Math.round(120 * pace)));
      delay += 60;
    });

    /* 5) a trap flipping up */
    entries.forEach(function (e) {
      if (e.kind !== 'activate') { return; }
      var row = document.getElementById('st-' + (e.side === 'p2' ? 'p2' : 'p1'));
      (function (node, entry, d) {
        setTimeout(function () {
          if (node) { floatText(node, (en() ? 'Trap: ' : 'فخ: ') + nameOf(entry.cardId), 'info'); }
          FX.sfx('trap');
        }, d);
      })(row, e, delay);
      delay += 140;
    });

    /* 6) the turn changes hands */
    entries.forEach(function (e) {
      if (e.kind !== 'phase' || e.text.indexOf('مرحلة السحب') < 0) { return; }
      var mine = state.active === 'p1';
      setTimeout(function () {
        FX.turnBeat(mine ? (en() ? 'Your turn' : 'دورك') : (en() ? 'Enemy turn' : 'دور الخصم'), mine);
        FX.sfx(mine ? 'turn' : 'foeTurn');
      }, delay);
      delay += 240;
    });

    if (state.winner) { FX.sfx(state.winner === 'p1' ? 'win' : 'lose'); }
  }

  function nameOf(id) {
    var c = cardById(id);
    return c ? c.name : id;
  }

  function renderLog() {
    var body = document.getElementById('log-body');
    if (!body || !state) { return; }
    var rows = state.log.slice(-90);
    body.innerHTML = rows.map(function (e) {
      var cls = e.kind === 'battle' || e.kind === 'destroy' ? 't' : (e.kind === 'trap' || e.kind === 'activate' ? 'trap' : '');
      return '<div class="' + cls + '">' + escapeHtml(e.text) + '</div>';
    }).join('');
    body.scrollTop = body.scrollHeight;
  }

  function renderMenuProgress() {
    var box = document.getElementById('menu-progress');
    if (box) {
      box.innerHTML =
        '<span class="ps-cell"><b>' + progress.wins + '</b>' + (en() ? 'wins' : 'انتصار') + '</span>' +
        '<span class="ps-cell"><b>' + progress.losses + '</b>' + (en() ? 'losses' : 'هزيمة') + '</span>' +
        '<span class="ps-cell"><b>' + (progress.best || 0) + '</b>' + (en() ? 'best streak' : 'أفضل سلسلة') + '</span>' +
        '<span class="ps-cell"><b>' + playedCount() + '/' + worldIds().length + '</b>' + (en() ? 'worlds played' : 'عوالم اتلعبت') + '</span>';
    }
    var curW = document.getElementById('world-current');
    if (curW) { curW.textContent = worldTitle(world); }
    var openW = document.getElementById('world-open-note');
    if (openW) {
      openW.textContent = worldIds().length + (en() ? ' worlds open' : ' عالم متاح');
    }
    var note = document.getElementById('progress-note');
    if (note) {
      note.textContent = (en()
        ? progress.wins + ' wins · ' + progress.losses + ' losses · best streak ' + (progress.best || 0) +
          ' · ' + playedCount() + ' of ' + worldIds().length + ' worlds played'
        : progress.wins + ' انتصار · ' + progress.losses + ' هزيمة · أفضل سلسلة ' + (progress.best || 0) +
          ' · ' + playedCount() + ' من ' + worldIds().length + ' عالم اتلعب');
    }
    var last = document.getElementById('last-result');
    if (last) {
      var l = progress.last;
      if (!l) { last.textContent = ''; }
      else {
        last.innerHTML = (l.won ? (en() ? 'Last duel: win' : 'آخر مبارزة: فوز') : (en() ? 'Last duel: loss' : 'آخر مبارزة: خسارة')) +
          ' · ' + worldTitle(l.world) + ' · ' + (en() ? 'turn ' : 'دور ') + l.turns;
      }
    }
  }

  /* one duel is recorded once, however many times the overlay repaints */
  var resultRecorded = false;
  function recordResult() {
    if (resultRecorded || !state || !state.winner) { return null; }
    resultRecorded = true;
    var won = state.winner === 'p1';
    if (won) {
      progress.wins += 1;
      progress.streak += 1;
      progress.best = Math.max(progress.best || 0, progress.streak);
    } else {
      progress.losses += 1;
      progress.streak = 0;
    }
    progress.worlds[world] = (progress.worlds[world] || 0) + 1;
    progress.last = { won: won, turns: state.turn, lp: state.players.p1.lp,
                      world: world, arena: arena };
    saveProgress();
    FX.buzz(won ? [18, 60, 26] : 40);
    return { won: won };
  }

  function showResult() {
    var ov = document.getElementById('overlay');
    var title = document.getElementById('ov-title');
    var sub = document.getElementById('ov-sub');
    var res = recordResult();
    var lines = [];
    if (state.winner === 'p1') {
      title.textContent = en() ? 'You win!' : 'كسبت!';
      title.className = 'ov-title win';
      lines.push((en() ? 'Life left: ' : 'نقاط حياتك: ') + state.players.p1.lp + ' / ' +
                 (Engine.START_LP));
      lines.push((en() ? 'Turns: ' : 'الأدوار: ') + state.turn);
      lines.push((en() ? 'Streak: ' : 'سلسلة انتصارات: ') + progress.streak +
                 (progress.best > 1 ? ' · ' + (en() ? 'best ' : 'أفضل ') + progress.best : ''));
    } else if (state.winner === 'p2') {
      title.textContent = en() ? 'You lost' : 'خسرت';
      title.className = 'ov-title lose';
      if (state.surrender) {
        lines.push(en() ? 'You withdrew from the duel.' : 'انسحبت من المبارزة.');
      } else {
        lines.push((en() ? 'Enemy life left: ' : 'نقاط حياة الخصم: ') + state.players.p2.lp);
      }
      lines.push((en() ? 'Turns: ' : 'الأدوار: ') + state.turn);
      lines.push(en() ? 'Streak reset. Rework the deck and go again.'
                      : 'السلسلة رجعت صفر. عدّل مجموعتك وارجع تاني.');
    } else {
      title.textContent = en() ? 'Draw' : 'تعادل';
      title.className = 'ov-title';
      lines.push((en() ? 'Turns: ' : 'الأدوار: ') + state.turn);
    }
    sub.innerHTML = lines.map(function (l) { return '<span class="ov-line">' + escapeHtml(l) + '</span>'; }).join('');
    var stats = document.getElementById('ov-stats');
    if (stats) {
      stats.innerHTML =
        '<span>' + (en() ? 'Wins ' : 'انتصارات ') + progress.wins + '</span>' +
        '<span>' + (en() ? 'Losses ' : 'هزائم ') + progress.losses + '</span>' +
        '<span>' + (en() ? 'Best streak ' : 'أفضل سلسلة ') + (progress.best || 0) + '</span>';
    }
    var next = document.getElementById('ov-next');
    if (next) {
      next.textContent = en() ? 'Worlds' : 'العوالم';
    }
    if (state.winner === 'p1' || state.winner === 'p2') {
      setYouPose(state.winner === 'p1' ? 'win' : 'lose', 0);
    }
    var foeEnd = currentFoe();
    if (foeEnd) {
      var foeWon = state.winner === 'p2';
      bumpFoeRecord(foeEnd, state.winner === 'p1');
      setFoePose(foeWon ? 'win' : 'lose', 0);
      var said = foeLine(foeEnd, foeWon ? 'win' : 'lose');
      if (said) {
        sub.innerHTML += '<span class="ov-line ov-foe-said">' +
          escapeHtml((en() ? foeEnd.name.en : foeEnd.name.ar) + ': ' + said) + '</span>';
      }
    }
    renderMenuProgress();
    victoryBeat(function () { ov.classList.add('on'); });
  }


  /* ================= opponents =================
     A foe is a fixed character: its own world, its own deck, its own level and
     its own words. The level is computed from the deck it actually plays, so
     tuning the deck moves the number with it. */
  var LS_FOE = 'pharaoh.foe.v1';
  var LS_FOE_REC = 'sijal.foes.v1';
  var currentFoeId = localStorage.getItem(LS_FOE) || '';
  var foeDeckCache = {};
  var foePose = 'base';
  var youPose = 'base';
  var youPoseTimer = null;
  var foePoseTimer = null;
  var foeLastLp = { p1: 0, p2: 0 };

  function foeList() { return window.FOES || []; }
  function foeById(id) {
    var l = foeList();
    for (var i = 0; i < l.length; i++) { if (l[i].id === id) { return l[i]; } }
    return null;
  }
  function currentFoe() { return foeById(currentFoeId); }
  function foeDiff(f) { return f.stars <= 2 ? 'easy' : (f.stars === 3 ? 'normal' : 'hard'); }
  function foeSeed(id) {
    var h = 7;
    for (var i = 0; i < id.length; i++) { h = (h * 31 + id.charCodeAt(i)) % 100003; }
    return h;
  }
  function foeDeck(f) {
    if (foeDeckCache[f.id]) { return foeDeckCache[f.id]; }
    var d = AI.buildDeck(foeDiff(f), foeSeed(f.id), f.world, f.stars, f.balance || 0);
    if (Engine.validateDeck(d).length) { d = AI.buildDeck('normal', 11, f.world); }
    foeDeckCache[f.id] = d;
    return d;
  }
  function foeLevel(f) {
    var d = foeDeck(f), m = [], atk = 0, def = 0;
    d.forEach(function (id) {
      var c = Engine.card(id);
      if (c && c.type === 'monster') { m.push(c); atk += (c.atk || 0); def += (c.def || 0); }
    });
    var n = m.length || 1;
    var power = (((atk / n) + (def / n)) / 2) / 1000;
    return Math.max(1, Math.min(30, Math.round(1 + power * 3 + f.stars * 3.2)));
  }
  function foeStars(n) {
    var out = '';
    for (var i = 0; i < n; i++) { out += '★'; }
    return out;
  }
  function foeLine(f, kind) {
    var arr = (f.lines && f.lines[kind]) || [];
    if (!arr.length) { return ''; }
    var pick = arr[Math.floor(Math.random() * arr.length)];
    return en() ? pick.en : pick.ar;
  }
  function foeArt(f, pose) { return (f.art || '') + '-' + (pose || 'base') + '.webp'; }
  function foeRecords() { return readJSON(LS_FOE_REC, {}) || {}; }
  function foeRecord(f) {
    var r = foeRecords()[f.id];
    return r || { w: 0, l: 0 };
  }
  function bumpFoeRecord(f, won) {
    var all = foeRecords();
    var r = all[f.id] || { w: 0, l: 0 };
    if (won) { r.w += 1; } else { r.l += 1; }
    all[f.id] = r;
    localStorage.setItem(LS_FOE_REC, JSON.stringify(all));
  }
  function setFoePose(pose, holdMs) {
    var f = currentFoe();
    if (!f) { return; }
    foePose = pose;
    var img = document.getElementById('foe-face-img');
    if (img) { img.src = foeArt(f, pose); }
    if (foePoseTimer) { clearTimeout(foePoseTimer); foePoseTimer = null; }
    if (holdMs) {
      foePoseTimer = setTimeout(function () {
        foePose = 'base';
        var back = document.getElementById('foe-face-img');
        if (back) { back.src = foeArt(f, 'base'); }
        foePoseTimer = null;
      }, holdMs);
    }
  }
  function setYouPose(pose, holdMs) {
    var art = (window.PLAYER && window.PLAYER.art) || '';
    var avEl = document.querySelector('#hero-p1 .av-portrait');
    if (avEl) {
      /* the drawn character has no pose frames, so the same beats play as a
         short transform on the portrait itself */
      avEl.className = 'av-portrait' + (pose && pose !== 'base' ? ' pose-' + pose : '');
      if (youPoseTimer) { clearTimeout(youPoseTimer); youPoseTimer = null; }
      if (holdMs) {
        youPoseTimer = setTimeout(function () {
          var back = document.querySelector('#hero-p1 .av-portrait');
          if (back) { back.className = 'av-portrait'; }
          youPoseTimer = null;
        }, holdMs);
      }
      return;
    }
    if (!art) { return; }
    youPose = pose;
    var img = document.getElementById('you-face-img');
    if (img) { img.src = art + '-' + pose + '.webp'; }
    if (youPoseTimer) { clearTimeout(youPoseTimer); youPoseTimer = null; }
    if (holdMs) {
      youPoseTimer = setTimeout(function () {
        youPose = 'base';
        var back = document.getElementById('you-face-img');
        if (back) { back.src = art + '-base.webp'; }
        youPoseTimer = null;
      }, holdMs);
    }
  }
  function foeSay(kind, holdMs) {
    var f = currentFoe();
    if (!f) { return; }
    var el = document.getElementById('foe-say');
    var txt = foeLine(f, kind);
    if (!el || !txt) { return; }
    el.textContent = txt;
    el.classList.add('on');
    clearTimeout(foeSay._t);
    foeSay._t = setTimeout(function () { el.classList.remove('on'); }, holdMs || 2600);
  }
  function renderFoes() {
    var grid = document.getElementById('foes-grid');
    if (!grid) { return; }
    grid.innerHTML = '';
    foeList().forEach(function (f) {
      var rec = foeRecord(f);
      var card = document.createElement('div');
      card.className = 'foe-card' + (f.id === currentFoeId ? ' on' : '');
      card.setAttribute('data-foe', f.id);
      card.innerHTML =
        '<img src="' + foeArt(f, 'base') + '" alt="">' +
        '<div class="fc-body">' +
          '<span class="fc-name">' + escapeHtml(en() ? f.name.en : f.name.ar) + '</span>' +
          '<span class="fc-title">' + escapeHtml(en() ? f.title.en : f.title.ar) + '</span>' +
          '<div class="fc-meta">' +
            '<span class="fc-lvl">' + (en() ? 'Lv ' : 'مستوى ') + foeLevel(f) + '</span>' +
            '<span class="fc-stars">' + foeStars(f.stars) + '</span>' +
            '<span class="fc-rec">' + rec.w + ' / ' + rec.l + '</span>' +
          '</div>' +
        '</div>';
      card.addEventListener('click', function () {
        currentFoeId = f.id;
        localStorage.setItem(LS_FOE, f.id);
        updateMenuFoe();
        renderFoes();
      });
      grid.appendChild(card);
    });
  }
  function updateMenuFoe() {
    var el = document.getElementById('foe-current');
    var note = document.getElementById('foe-open-note');
    var f = currentFoe();
    if (el) {
      el.textContent = f ? (en() ? f.name.en : f.name.ar) + ' — ' + (en() ? f.title.en : f.title.ar)
                         : (en() ? 'No opponent' : 'بدون خصم');
    }
    if (note) {
      note.textContent = f ? ((en() ? 'Level ' : 'المستوى ') + foeLevel(f) + ' · ' + foeStars(f.stars)) : '';
    }
  }
  function showFoeIntro() {
    var f = currentFoe();
    var box = document.getElementById('foe-intro');
    if (!f || !box) { startGame(); return; }
    document.getElementById('fi-art').src = foeArt(f, 'base');
    document.getElementById('fi-name').textContent = en() ? f.name.en : f.name.ar;
    document.getElementById('fi-title').textContent = (en() ? f.title.en : f.title.ar) + ' · ' +
      (en() ? 'Level ' : 'المستوى ') + foeLevel(f);
    document.getElementById('fi-line').textContent = foeLine(f, 'intro');
    show('screen-game');
    box.classList.add('on');
  }
  function onPlay() {
    if (currentFoe()) { showFoeIntro(); } else { startGame(); }
  }

  /* ================= wiring ================= */
  function init() {
    customCards = readJSON(LS_CUSTOM, []);
    rebuildPool();
    var firstScreen = document.querySelector('.screen.active');
    document.body.classList.toggle('on-menu', !!firstScreen && firstScreen.id === 'screen-menu');

    /* the player's own logo is the game's mark now */
    var mark = document.getElementById('logo-mark');
    if (mark) { mark.innerHTML = '<img class="logo-img" src="img/logo.webp" alt="">'; }
    document.getElementById('medal-wing').innerHTML = Art.wing();
    var glyphs = [Art.zoneIcon('mon'), Art.zoneIcon('st'), Art.avatar('eye'), Art.avatar('scarab'), Art.wing()];
    ['frieze-l', 'frieze-r'].forEach(function (id) {
      var col = document.getElementById(id);
      if (!col) { return; }
      var out = '';
      for (var i = 0; i < 26; i++) { out += '<span class="glyph">' + glyphs[i % glyphs.length] + '</span>'; }
      col.innerHTML = out;
    });
    var traps = Engine.allCards().filter(function (c) { return c.type === 'trap'; }).length;
    var total = Engine.allCards().length;
    document.getElementById('menu-foot').innerHTML =
      total + ' كارت في اللعبة · ' + traps + ' فخ · ' + customCards.length + ' كارت من عندك<br>' +
      'المحرك والقواعد والرسومات كلها معمولة من الأول';

    var pick = document.getElementById('diff-pick');
    Array.prototype.forEach.call(pick.children, function (b) {
      if (b.dataset.diff === difficulty) { b.classList.add('on'); } else { b.classList.remove('on'); }
      b.addEventListener('click', function () {
        difficulty = b.dataset.diff;
        localStorage.setItem(LS_DIFF, difficulty);
        Array.prototype.forEach.call(pick.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });

    var worldRow = document.getElementById('world-pick');
    /* worlds come from the data, so a new set shows up without touching the html */
    function buildWorldRow() {
      if (!worldRow) { return; }
      var sets = (window.PHARAOH_DATA && window.PHARAOH_DATA.sets) || [];
      if (!sets.length) { return; }
      var want = (en() ? 'en|' : 'ar|') + sets.map(function (s) { return s.id; }).join(',');
      if (worldRow.dataset.built === want) { return; }
      worldRow.innerHTML = sets.map(function (s) {
        var label = en() ? (s.titleEn || s.title) : s.title;
        return '<button data-world="' + s.id + '">' + escapeHtml(label) + '</button>';
      }).join('');
      worldRow.dataset.built = want;
    }
    function paintWorld() {
      if (!worldRow) { return; }
      buildWorldRow();
      Array.prototype.forEach.call(worldRow.children, function (b) {
        b.classList.toggle('on', b.dataset.world === world);
        if (b.dataset.world) {
          var t = worldTitle(b.dataset.world);
          b.textContent = t;
        }
      });
      var cur = document.getElementById('world-current');
      if (cur) { cur.textContent = worldTitle(world); }
      var open = document.getElementById('world-open-note');
      if (open) {
        open.textContent = worldIds().length + (en() ? ' worlds open' : ' عالم متاح');
      }
      var note = document.getElementById('world-note');
      if (note) {
        var n = worldCards().length;
        note.textContent = en()
          ? (n + ' cards in ' + worldTitle(world) + ' · your deck and the enemy\'s come from this world')
          : (n + ' كارت في ' + worldTitle(world) + ' · مجموعتك ومجموعة الخصم من العالم ده');
      }
    }
    if (worldRow) {
      worldRow.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-world]');
        if (!b) { return; }
        world = b.dataset.world;
        try { localStorage.setItem(LS_WORLD, world); } catch (err) {}
        paintWorld();
        FX.sfx('turn');
      });
    }
    paintWorld();

    /* ---------------- the worlds screen ---------------- */
    function renderWorldsScreen() {
      var grid = document.getElementById('worlds-grid');
      if (!grid) { return; }
      var sets = DATA.sets || [];
      var html = '';
      sets.forEach(function (set, i) {
        var cards = Engine.allCards().filter(function (c) { return c.set === set.id; });
        var arts = cards.filter(function (c) { return !c.token; }).slice(0, 3)
          .map(function (c) { return '<img src="' + Art.artSrc(c) + '" alt="">'; }).join('');
        var played = (progress.worlds[set.id] || 0);
        html += '<button class="world-card' + (set.id === world ? ' on' : '') +
          '" data-world="' + set.id + '">' +
          '<span class="wc-art">' + arts + '</span>' +
          '<span class="wc-name">' + escapeHtml(en() ? (set.titleEn || set.title) : set.title) + '</span>' +
          '<span class="wc-meta">' + cards.length + (en() ? ' cards' : ' كارت') +
          (played ? ' · ' + played + (en() ? ' duels' : ' مبارزة') : '') +
          '</span></button>';
      });
      grid.innerHTML = html;
      var note = document.getElementById('worlds-note');
      if (note) {
        note.textContent = en()
          ? 'Every world is open from the start. Your deck and the enemy deck come from the world you pick.'
          : 'كل العوالم مفتوحة من الأول. مجموعتك ومجموعة الخصم من العالم اللي تختاره.';
      }
    }
    var worldsGrid = document.getElementById('worlds-grid');
    if (worldsGrid) {
      worldsGrid.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-world]');
        if (!b || b.disabled) { return; }
        world = b.dataset.world;
        try { localStorage.setItem(LS_WORLD, world); } catch (err) {}
        paintWorld();
        renderWorldsScreen();
        renderMenuProgress();
        FX.sfx('turn');
        show('screen-menu');
      });
    }
    var worldsBtn = document.getElementById('btn-worlds');
    if (worldsBtn) { worldsBtn.addEventListener('click', function () { renderWorldsScreen(); show('screen-worlds'); }); }
    renderWorldsScreen();

    var arenaRow = document.getElementById('arena-pick');
    /* a duel is landscape and everything else is portrait, so the field image
       has two canvases: the portrait one and the wide-table one */
    function fieldSrc() {
      var land = false;
      try { land = window.matchMedia('(orientation: landscape)').matches; } catch (e) {}
      if (!land) { return 'img/field-win-' + arena + '.webp'; }
      /* the painter delivers a mirror cut of every wide field, so the left
         hand gets its own file instead of a flipped copy of the right one */
      var hand = document.documentElement.getAttribute('data-hand') === 'left' ? '-mirror' : '';
      return 'img/field-land-' + arena + hand + '.webp';
    }
    function paintArena() {
      document.documentElement.setAttribute('data-arena', arena);
      var img = document.querySelector('#screen-game .field-img');
      var want = fieldSrc();
      if (img && img.getAttribute('src') !== want) { img.setAttribute('src', want); }
      if (arenaRow) {
        Array.prototype.forEach.call(arenaRow.children, function (b) {
          if (!b.dataset.arena) { return; }
          b.classList.toggle('on', b.dataset.arena === arena);
          b.textContent = en() ? ARENAS[b.dataset.arena].en : ARENAS[b.dataset.arena].ar;
        });
      }
      peekRest();
      /* the button keeps one short label: the board itself shows which arena */
      var ab = document.getElementById('btn-arena');
      if (ab) { ab.textContent = en() ? 'Arena' : 'الملعب'; }
      if (state) { renderGame(); }
    }
    window.addEventListener('resize', function () { paintArena(); });
    window.addEventListener('orientationchange', function () { setTimeout(paintArena, 120); });
    function setArena(k) {
      if (!ARENAS[k] || ARENAS_ON.indexOf(k) < 0) { return; }
      arena = k;
      try { localStorage.setItem(LS_ARENA, arena); } catch (err) {}
      paintArena();
      FX.sfx('turn');
      FX.musicStart(arena);
    }
    if (arenaRow) {
      Array.prototype.forEach.call(arenaRow.children, function (b) {
        if (!b.dataset.arena) { return; }
        b.style.display = ARENAS_ON.indexOf(b.dataset.arena) < 0 ? 'none' : '';
      });
      arenaRow.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-arena]');
        if (b) { setArena(b.dataset.arena); }
      });
    }
    var arenaBtn = document.getElementById('btn-arena');
    if (arenaBtn) {
      arenaBtn.addEventListener('click', function () {
        setArena(ARENA_ORDER[(ARENA_ORDER.indexOf(arena) + 1) % ARENA_ORDER.length]);
      });
    }
    paintArena();
    ARENA_ORDER.forEach(function (k) {
      if (k === arena) { return; }
      var pre = new Image();
      pre.src = ARENAS[k].img;
    });

    document.getElementById('btn-play').addEventListener('click', onPlay);
    var foesBtn = document.getElementById('btn-foes');
    if (foesBtn) { foesBtn.addEventListener('click', function () { renderFoes(); show('screen-foes'); }); }
    var fiStart = document.getElementById('fi-start');
    if (fiStart) { fiStart.addEventListener('click', startGame); }
    renderFoes();
    updateMenuFoe();
    document.getElementById('btn-deck').addEventListener('click', openDeckScreen);
    var avBtn = document.getElementById('btn-avatar');
    if (avBtn) {
      avBtn.addEventListener('click', function () {
        show('screen-avatar');
        if (window.AvatarUI) { window.AvatarUI.mount(); }
      });
    }
    paintMenuAvatar();
    document.getElementById('btn-about').addEventListener('click', function () {
      document.getElementById('about-panel').classList.add('on');
    });
    document.getElementById('btn-about-close').addEventListener('click', function () {
      document.getElementById('about-panel').classList.remove('on');
    });

    document.getElementById('deck-search').addEventListener('input', function (e) {
      deckFilter.q = e.target.value.trim();
      renderDeckScreen();
    });
    var setRowEl = document.getElementById('deck-sets');
    if (setRowEl) {
      setRowEl.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-set]');
        if (!b) { return; }
        deckFilter.set = b.dataset.set;
        saveDeckFilter();
        renderDeckScreen();
      });
    }
    document.getElementById('deck-chips').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-el]');
      if (!b) { return; }
      deckFilter.element = b.dataset.el;
      saveDeckFilter();
      Array.prototype.forEach.call(document.querySelectorAll('#deck-chips button'), function (x) {
        x.classList.toggle('on', x === b);
      });
      renderDeckScreen();
    });
    var typeRowEl = document.getElementById('deck-types');
    if (typeRowEl) {
      typeRowEl.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-type]');
        if (!b) { return; }
        deckFilter.type = b.dataset.type;
        saveDeckFilter();
        Array.prototype.forEach.call(typeRowEl.querySelectorAll('button'), function (x) {
          x.classList.toggle('on', x === b);
        });
        renderDeckScreen();
      });
    }
    var lookBtn = document.getElementById('btn-deck-look');
    if (lookBtn) { lookBtn.addEventListener('click', function () { openDeckView('deck'); }); }
    var lookGame = document.getElementById('btn-deck-look-game');
    if (lookGame) { lookGame.addEventListener('click', function () { openDeckView('game'); }); }
    var dvClose = document.getElementById('btn-dv-close');
    if (dvClose) { dvClose.addEventListener('click', closeDeckView); }
    var gvClose = document.getElementById('btn-gv-close');
    if (gvClose) { gvClose.addEventListener('click', closeGrave); }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && graveOpen()) { closeGrave(); }
    });
    document.getElementById('btn-deck-save').addEventListener('click', function () {
      if (deckDraft.length < Engine.DECK_MIN || deckDraft.length > Engine.DECK_MAX) {
        alert('المجموعة لازم تكون بين ' + Engine.DECK_MIN + ' و' + Engine.DECK_MAX + ' كارت. عندك ' + deckDraft.length + '.');
        return;
      }
      var st = decksState();
      var d = st.list.filter(function (x) { return x.id === st.active; })[0] || st.list[0];
      d.cards = deckDraft.slice();
      decksSave(st);
      writeJSON(LS_DECK, deckDraft);
      floatInfo(document.getElementById('screen-deck'), 'اتحفظت في ' + d.name);
      renderDeckPicker();
      show('screen-menu');
    });
    document.getElementById('btn-deck-auto').addEventListener('click', function () {
      deckDraft = autoDeck();
      renderDeckScreen();
    });
    /* emptying the deck throws the whole build away, so it asks first */
    var clearSheet = document.getElementById('clear-sheet');
    function paintClearSheet() {
      if (!clearSheet) { return; }
      var t = clearSheet.querySelector('.pause-title');
      var n = clearSheet.querySelector('.wd-note');
      var no = document.getElementById('clear-no');
      var yes = document.getElementById('clear-yes');
      if (t) { t.textContent = en() ? 'Empty the deck?' : 'تفريغ المجموعة؟'; }
      if (n) { n.textContent = en() ? 'Every card leaves the deck and you pick again from scratch.'
                                    : 'هتتشال كل الكروت من المجموعة وترجع تختار من الأول.'; }
      if (no) { no.textContent = en() ? 'No, keep it' : 'لأ، سيبها'; }
      if (yes) { yes.textContent = en() ? 'Yes, empty it' : 'أيوه، فرّغ'; }
    }
    document.getElementById('btn-deck-clear').addEventListener('click', function () {
      if (!deckDraft || !deckDraft.length) { return; }
      paintClearSheet();
      if (clearSheet) { clearSheet.classList.add('on'); }
      FX.sfx('trap');
    });
    document.getElementById('clear-no').addEventListener('click', function () {
      if (clearSheet) { clearSheet.classList.remove('on'); }
      FX.sfx('turn');
    });
    document.getElementById('clear-yes').addEventListener('click', function () {
      if (clearSheet) { clearSheet.classList.remove('on'); }
      deckDraft = [];
      renderDeckScreen();
      FX.sfx('trap');
    });


    document.getElementById('btn-end').addEventListener('click', endTurn);
    var phaseBtn = document.getElementById('btn-phase');
    if (phaseBtn) { phaseBtn.addEventListener('click', nextPhase); }
    var battleBtn = document.getElementById('btn-battle');
    if (battleBtn) { battleBtn.addEventListener('click', toBattle); }
    var promptBox = document.getElementById('prompt');
    if (promptBox) {
      promptBox.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-pr]');
        if (!b) { return; }
        ev.stopPropagation();
        promptAction(b.dataset.pr);
      });
    }
    var zoomBox = document.getElementById('zoom');
    if (zoomBox) {
      zoomBox.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-pr]') || ev.target.closest('.zoom-card')) { return; }
        selected = null; tributes = []; zoomOpen = false; renderGame();
      });
    }
    var zoomX = document.getElementById('zoom-x');
    if (zoomX) {
      zoomX.addEventListener('click', function (ev) {
        ev.stopPropagation();
        selected = null; tributes = []; zoomOpen = false; renderGame();
      });
    }
    var zoomActs = document.getElementById('zoom-acts');
    if (zoomActs) {
      zoomActs.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-pr]');
        if (!b) { return; }
        ev.stopPropagation();
        promptAction(b.dataset.pr);
      });
    }
    var lpT = document.getElementById('lp-p2');
    if (lpT) { lpT.addEventListener('click', onEnemyHeroTap); }
    document.getElementById('btn-log').addEventListener('click', function () {
      document.getElementById('log-panel').classList.toggle('on');
    });
    document.getElementById('btn-log-close').addEventListener('click', function () {
      document.getElementById('log-panel').classList.remove('on');
    });
    document.getElementById('hero-p2').addEventListener('click', onEnemyHeroTap);
    document.getElementById('hp-p2').addEventListener('click', onEnemyHeroTap);
    /* --- the pause sheet --- */
    var pauseSheet = document.getElementById('pause-sheet');
    var pauseBtn = document.getElementById('btn-pause');
    var pauseSound = document.getElementById('pause-sound');
    function paintPauseSound() {
      if (!pauseSound) { return; }
      pauseSound.textContent = FX.muted()
        ? (en() ? 'Sound: off' : 'الصوت: مقفول')
        : (en() ? 'Sound: on' : 'الصوت: شغّال');
    }
    function setPaused(on) {
      if (!pauseSheet) { return; }
      pauseSheet.classList.toggle('on', !!on);
      if (on) {
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        FX.thinking(false);
        paintPauseSound();
      } else if (state && !state.winner &&
                 (state.active === 'p2' || (state.pending && state.pending.side === 'p2'))) {
        scheduleAI();
      }
    }
    if (pauseBtn) { pauseBtn.addEventListener('click', function () { FX.sfx('turn'); setPaused(true); }); }
    document.getElementById('pause-resume').addEventListener('click', function () { setPaused(false); });
    if (pauseSound) {
      pauseSound.addEventListener('click', function () {
        FX.setMuted(!FX.muted());
        paintPauseSound();
        paintMute();
      });
    }
    /* leaving a duel always asks first: it costs the match */
    var wdSheet = document.getElementById('wd-sheet');
    var wdWhy = null;
    function askWithdraw(why) {
      wdWhy = why;
      if (wdSheet) { wdSheet.classList.add('on'); }
      FX.sfx('trap');
    }
    function closeWithdraw() {
      if (wdSheet) { wdSheet.classList.remove('on'); }
      wdWhy = null;
    }
    document.getElementById('pause-quit').addEventListener('click', function () { askWithdraw('withdraw'); });
    document.getElementById('pause-menu').addEventListener('click', function () { askWithdraw('menu'); });
    document.getElementById('wd-no').addEventListener('click', function () {
      closeWithdraw();
      FX.sfx('turn');
    });
    document.getElementById('wd-yes').addEventListener('click', function () {
      var why = wdWhy;
      closeWithdraw();
      setPaused(false);
      if (!state || state.winner) { return; }
      state.surrender = true;
      state.winner = 'p2';
      showResult();
      if (why === 'menu') {
        document.getElementById('overlay').classList.remove('on');
        show('screen-menu');
      }
    });

    document.getElementById('ov-again').addEventListener('click', startGame);
    var ovNext = document.getElementById('ov-next');
    if (ovNext) {
      ovNext.addEventListener('click', function () {
        document.getElementById('overlay').classList.remove('on');
        renderWorldsScreen();
        show('screen-worlds');
      });
    }
    document.getElementById('ov-menu').addEventListener('click', function () {
      document.getElementById('overlay').classList.remove('on');
      show('screen-menu');
    });
    document.addEventListener('click', function (ev) {
      if (!ev.target.closest('.card') && !ev.target.closest('.minion') && !ev.target.closest('.setcard') &&
          !ev.target.closest('#prompt') && !ev.target.closest('.rail')) {
        if (selected || tributes.length) { selected = null; tributes = []; zoomOpen = false; renderGame(); }
      }
    });

    function applyStaticLang() {
      var nodes = document.querySelectorAll('[data-ar]');
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var v = en() ? n.getAttribute('data-en') : n.getAttribute('data-ar');
        if (v) { n.textContent = v; }
      }
      var endBtn = document.getElementById('btn-end');
      if (endBtn) { endBtn.textContent = en() ? 'End turn' : 'إنهاء الدور'; }
      var logBtn = document.getElementById('btn-log');
      if (logBtn) { logBtn.textContent = en() ? 'Log' : 'سجل'; }
      var lg = document.querySelector('.log-head span');
      if (lg) { lg.textContent = en() ? 'Play log' : 'سجل اللعب'; }
      var searchBox = document.getElementById('deck-search');
      if (searchBox) { searchBox.placeholder = en() ? 'Search a card by name…' : 'دوّر على كارت بالاسم…'; }
      document.documentElement.lang = en() ? 'en' : 'ar';
      document.documentElement.dir = en() ? 'ltr' : 'rtl';
      if (typeof paintMute === 'function') { paintMute(); }
      if (typeof paintWorld === 'function') { paintWorld(); }
      if (typeof paintArena === 'function') { paintArena(); }
    }

    function setLang(lang) {
      LANG = lang === 'en' ? 'en' : 'ar';
      try { localStorage.setItem('sijal.lang', LANG); } catch (e) { /* private mode */ }
      applyStaticLang();
      markLangButtons();
      renderMenuProgress();
      renderWorldsScreen();
      if (state) { renderGame(); }
    }

    function markLangButtons() {
      var btns = document.querySelectorAll('.lang-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('on', btns[i].dataset.lang === LANG);
      }
    }

    var langBtns = document.querySelectorAll('.lang-btn');
    for (var li = 0; li < langBtns.length; li++) {
      langBtns[li].addEventListener('click', function () { setLang(this.dataset.lang); });
    }

    /* --- which side the board sits on: set once, kept --- */
    function markHandButtons() {
      var btns = document.querySelectorAll('.hand-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('on', btns[i].dataset.hand === handSide);
      }
    }
    var handBtns = document.querySelectorAll('.hand-btn');
    for (var hi = 0; hi < handBtns.length; hi++) {
      handBtns[hi].addEventListener('click', function () {
        setHand(this.dataset.hand);
        markHandButtons();
        if (state) { renderGame(); }
      });
    }
    markHandButtons();
    /* --- music --- */
    var musicBtn = document.getElementById('btn-music');
    function paintMusic() {
      if (!musicBtn) { return; }
      var off = !FX.musicEnabled();
      musicBtn.textContent = en() ? (off ? 'Music: off' : 'Music: on') : (off ? 'الموسيقى: مقفولة' : 'الموسيقى: شغّالة');
      musicBtn.classList.toggle('off', off);
    }
    if (musicBtn) {
      musicBtn.addEventListener('click', function () {
        FX.setMusic(!FX.musicEnabled());
        paintMusic();
        FX.sfx('turn');
      });
    }
    paintMusic();

    /* --- vibration --- */
    var vibBtn = document.getElementById('btn-vib');
    function paintVib() {
      if (!vibBtn) { return; }
      var off = !FX.vibrateEnabled();
      vibBtn.textContent = en() ? (off ? 'Vibration: off' : 'Vibration: on') : (off ? 'الاهتزاز: مقفول' : 'الاهتزاز: شغّال');
      vibBtn.classList.toggle('off', off);
    }
    if (vibBtn) {
      vibBtn.addEventListener('click', function () {
        FX.setVibrate(!FX.vibrateEnabled());
        paintVib();
      });
    }
    paintVib();

    /* the progress line lives in renderMenuProgress, one source for both */
    function paintProgressNote() { renderMenuProgress(); }
    var resetBtn = document.getElementById('btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (resetBtn.dataset.armed !== '1') {
          resetBtn.dataset.armed = '1';
          resetBtn.textContent = en() ? 'Tap again to erase everything' : 'اضغط تاني للمسح النهائي';
          return;
        }
        resetBtn.dataset.armed = '';
        resetBtn.textContent = en() ? 'Reset progress' : 'تصفير التقدّم';
        progress = blankProgress();
        progress.seen = true;
        saveProgress();
        renderMenuProgress();
        renderWorldsScreen();
        paintProgressNote();
        FX.sfx('trap');
      });
    }
    paintProgressNote();

    var muteBtn = document.getElementById('btn-mute');
    function paintMute() {
      if (!muteBtn) { return; }
      var off = FX.muted();
      muteBtn.textContent = en() ? (off ? 'Sound: off' : 'Sound: on') : (off ? 'الصوت: مقفول' : 'الصوت: شغّال');
      muteBtn.classList.toggle('off', !!off);
    }
    if (muteBtn) {
      muteBtn.addEventListener('click', function () {
        FX.setMuted(!FX.muted());
        paintMute();
        if (!FX.muted()) { FX.sfx('turn'); }
      });
    }
    paintMute();

    applyStaticLang();
    renderMenuProgress();
    FX.musicStart(arena);

    /* web build: the rules panel never opens by itself - it is a button only */
    if (!progress.seen) {
      progress.seen = true;
      saveProgress();
    }


    /* ---------------- the loading screen ----------------
       It counts real asset loads (the three boards, the world thumbnails and the
       fonts) and only lifts once they are in, with a floor so it never flickers
       and a ceiling so a slow file can never hold the game hostage. */
    function bootLoader() {
      var el = document.getElementById('loader');
      if (!el) { return; }
      var fill = document.getElementById('ld-fill');
      var note = document.getElementById('ld-note');
      var pctEl = document.getElementById('ld-pct');
      var total = 0, done = 0, finished = false;

      function paint() {
        var pct = total ? Math.min(100, Math.round((done / total) * 100)) : 100;
        if (fill) { fill.style.width = pct + '%'; }
        if (pctEl) { pctEl.textContent = pct + '%'; }
        var bar = fill && fill.parentNode;
        if (bar) {
          bar.classList.toggle('st-half', pct >= 50 && pct < 100);
          bar.classList.toggle('st-full', pct >= 100);
        }
        if (note) {
          note.textContent = pct < 34
            ? (en() ? 'Setting up the boards…' : 'بنجهّز الملاعب…')
            : pct < 78
              ? (en() ? 'Dealing the cards…' : 'بنجهّز الكروت…')
              : (en() ? 'One moment…' : 'لحظة واحدة…');
        }
      }
      function finish() {
        if (finished) { return; }
        finished = true;
        if (fill) { fill.style.width = '100%'; }
        if (pctEl) { pctEl.textContent = '100%'; }
        var bar2 = fill && fill.parentNode;
        if (bar2) { bar2.classList.remove('st-half'); bar2.classList.add('st-full'); }
        var floor = 950 - (window.performance && performance.now ? performance.now() : 0);
        setTimeout(function () {
          el.classList.add('done');
          setTimeout(function () { if (el.parentNode) { el.parentNode.removeChild(el); } }, 460);
        }, Math.max(0, floor));
      }
      function step() {
        done += 1;
        paint();
        if (done >= total) { finish(); }
      }

      var urls = [];
      /* his three card faces are decoded before the first card is drawn, so no
         card ever shows a bare box while its own frame is still loading */
      urls.push('img/card/front.webp', 'img/card/front-spell.webp', 'img/card/front-trap.webp');
      ARENA_ORDER.forEach(function (a) { urls.push(ARENAS[a].img); });
      (DATA.sets || []).forEach(function (set) {
        Engine.allCards().filter(function (c) { return c.set === set.id && !c.token; })
          .slice(0, 3).forEach(function (c) { urls.push(Art.artSrc(c)); });
      });
      total = urls.length + 1;   /* the fonts are the last one */
      paint();
      urls.forEach(function (u) {
        var img = new Image();
        img.onload = step;
        img.onerror = step;
        img.src = u;
      });
      if (document.fonts && document.fonts.ready) { document.fonts.ready.then(step, step); }
      else { step(); }
      setTimeout(finish, 8000);
    }
    bootLoader();

    window.PHARAOH = {
      startGame: startGame,
      getState: function () { return state; },
      openGrave: function (side) { openGrave(side); },
      closeGrave: function () { closeGrave(); },
      graveOpen: function () { return graveOpen(); },
      graveOf: function (side) { return graveOf(side).slice(); },
      setDifficulty: function (d) { difficulty = d; },
      showScreen: show,
      applyDebug: function (action) { commit(action); },
      refresh: function () { renderGame(); tiltField(); },
      cardEl: cardEl,
      isBusy: function () { return busy; },
      paused: function () { return paused; },
      ensureLive: function () { ensureLive(); },
      selection: function () { return selected; },
      tributes: function () { return tributes; },
      setLang: function (l) { setLang(l); },
      setArena: function (k) { setArena(k); },
      arena: function () { return arena; },
      lang: function () { return LANG; },
      legal: function () { refreshLegal(); return legalCache; },
      progress: function () { return progress; },
      resetProgress: function () { progress = blankProgress(); progress.seen = true; saveProgress(); renderMenuProgress(); },
      showResult: function () { showResult(); },
      endDuel: function (winner) { if (state) { state.winner = winner; showResult(); } }
    };
  }

  /* ---------------- the wide-viewport stage ----------------
     A viewport wider than it is tall gets the portrait layout inside a fixed
     390x844 stage, scaled to fit and centred, so nothing is ever squeezed:
     the board keeps its share of the height whatever the screen does. */
  function fitStage() {
    syncLand();
    var s = Math.min(1, window.innerWidth / 390, window.innerHeight / 844);
    document.documentElement.style.setProperty('--stage-scale', s.toFixed(4));
  }
  setHand(handSide);
  fitStage();
  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', fitStage);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* ---------------- online duel hook ----------------
     Additive: js/net.js drives a two-player duel through these four calls.
     Nothing here runs unless a room is open, so single-player is untouched. */
  window.DuelNetHook = {
    myDeck: function () {
      var d = savedDeck();
      if (!d || Engine.validateDeck(d).length) { d = autoDeck(); }
      return d;
    },
    startOnline: function (opts) {
      if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
      /* both clients build the SAME game: p1 is the host's deck and p2 the
         guest's, in that order, whoever is looking. The shuffle draws from one
         rng stream, so building in the other order would hand out different
         cards; the guest only mirrors the result for display. */
      var p1 = opts.p1Deck || [];
      var p2 = opts.p2Deck || [];
      state = Engine.createGame({ p1Deck: p1, p2Deck: p2, seed: opts.seed });
      state.surrender = false;
      selected = null;
      tributes = [];
      zoomOpen = false;
      busy = false;
      show('screen-game');
      refreshLegal();
      renderGame();
      return state;
    },
    applyRemote: function (action) {
      if (!state) { return null; }
      var before = state.log.length;
      var snap = snapOf(state);
      var next = Engine.applyAction(state, action);
      if (next === state) { return null; }
      state = next;
      /* the other player's move changes what is legal for us, so the cache the
         input checks against has to be rebuilt before the board is drawn */
      refreshLegal();
      renderGame();
      animate(before, snap);
      return state;
    },
    getState: function () { return state; },
    setState: function (s) { state = s; renderGame(); },
    commit: commit
  };
})();
