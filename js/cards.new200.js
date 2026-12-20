/* KING OF DUEL - register the 200 new cards into PHARAOH_DATA.

   cards_new_200.js keeps the owner's table verbatim (Arabic field names,
   Arabic type/subtype/element words). This file is the one place that turns
   that table into the shape the rest of the app already uses: same keys as
   every card in cards.data.js (id/set/name/nameEn/type/sub/element/level/
   atk/def/text/effect), so the engine, the AI, the deck screen and the
   renderer need no special case.

   Load order (index.html): cards.data.js, cards_new_200.js,
   effects_new_200.js, effects_engine.js, cards.new200.js, then
   window.PharaohNew200.register(window.PHARAOH_DATA).

   register() is idempotent: calling it twice never duplicates a card.
   Nothing here invents art, names or numbers - name_en stays null in the
   source table and falls back to the Arabic name. */
(function (root) {
  'use strict';

  var TYPE = { 'وحش': 'monster', 'انصهار': 'monster', 'تعويذة': 'spell', 'فخ': 'trap' };
  var SUB = {
    'عادية': 'normal', 'تجهيز': 'equip', 'مستمرة': 'cont',
    'ميدان': 'field', 'سريعة': 'quick', 'مضادة': 'counter'
  };
  var ELEMENT = {
    'نور': 'light', 'ظلام': 'dark', 'ماء': 'water',
    'أرض': 'earth', 'ريح': 'wind', 'نار': 'fire'
  };

  var registered = {};

  function programFor(id) {
    var list = root.PHARAOH_PROGRAMS_NEW_200 || [];
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }

  /* the fusion clause a fusion spell carries in its program, translated to
     the engine's own effect shape ({kind:'fusion', materials, result}) so
     legalActions can offer it and the native fusion path still understands
     it. The eight generic world fusion spells have no fixed pair: their
     materials are {set, count:2} with a null result, which the engine's
     patched fusionParts resolves through PharaohBridge. */
  function fusionEffect(src, program) {
    if (!program || !program.effects) { return null; }
    for (var i = 0; i < program.effects.length; i++) {
      var ops = program.effects[i].operations || [];
      for (var j = 0; j < ops.length; j++) {
        if (ops[j].op !== 'fusion_summon') { continue; }
        var mats = ops[j].materials;
        if (Array.isArray(mats) && mats.length === 2) {
          return { kind: 'fusion', materials: mats.slice(), result: ops[j].target_fusion_id || null };
        }
        return { kind: 'fusion', materials: { set: src.world_id, count: 2 }, result: null };
      }
    }
    return null;
  }

  /* bind a card to a real set. world_id is already the repo set id for every
     card in the table; the Arabic short name is the fallback, because the
     owner table binds worlds by name ("حكايات" -> hekayat). */
  function setFor(src, sets) {
    for (var i = 0; i < sets.length; i++) { if (sets[i].id === src.world_id) { return sets[i].id; } }
    var shortName = String(src.world_ar || '').split('/')[0].trim();
    for (var k = 0; k < sets.length; k++) {
      if (sets[k].short === shortName || sets[k].title === shortName) { return sets[k].id; }
    }
    return null;
  }

  function toRepoCard(src, sets) {
    var type = TYPE[src.card_type] || 'monster';
    var program = programFor(src.id);
    var card = {
      id: src.id,
      set: setFor(src, sets),
      name: src.name_ar,
      nameEn: src.name_en || null,
      type: type,
      sub: type === 'monster' ? null : (SUB[src.subtype] || 'normal'),
      element: ELEMENT[src.element] || null,
      level: type === 'monster' ? (src.stars || 1) : 0,
      atk: type === 'monster' ? (src.atk || 0) : 0,
      def: type === 'monster' ? (src.def || 0) : 0,
      rarity: src.card_type === 'انصهار' ? 'legend' : 'common',
      guard: false,
      keywords: [],
      effect: null,
      passive: null,
      burst: null,
      text: src.effect_ar || '',
      textEn: '',
      mechKey: 'new200',
      programId: src.id,
      race: src.race || null,
      art: null,
      new200: true
    };
    if (src.card_type === 'انصهار') { card.fusion = true; }
    if (type === 'spell' && program) {
      var fx = fusionEffect(src, program);
      if (fx) { card.effect = fx; }
    }
    return card;
  }

  function register(DATA) {
    if (!DATA || !Array.isArray(DATA.cards)) { return 0; }
    var src = root.CARDS_NEW_200 || [];
    var sets = Array.isArray(DATA.sets) ? DATA.sets : [];
    var added = 0;
    for (var i = 0; i < src.length; i++) {
      var s = src[i];
      if (!s || !s.id || registered[s.id]) { continue; }
      var exists = false;
      for (var k = 0; k < DATA.cards.length; k++) {
        if (DATA.cards[k].id === s.id) { exists = true; break; }
      }
      if (exists) { registered[s.id] = true; continue; }
      var card = toRepoCard(s, sets);
      DATA.cards.push(card);
      registered[s.id] = true;
      added += 1;
      for (var j = 0; j < sets.length; j++) {
        if (sets[j].id === card.set) { sets[j].count = (sets[j].count || 0) + 1; break; }
      }
    }
    if (DATA.counts && typeof DATA.counts === 'object') {
      DATA.counts.cards = DATA.cards.length;
    }
    return added;
  }

  root.PharaohNew200 = { register: register, toRepoCard: toRepoCard };
  if (typeof module === 'object' && module.exports) { module.exports = root.PharaohNew200; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
