/* KING OF DUEL - effect-resolution bridge.

   PharaohEngine (www/js/engine.js) stays authoritative: pure

   applyAction(state, action), legalActions(state) single source of

   truth. This bridge only runs the compiled program of a new-200

   card (programId) through the generic interpreter

   (effects_engine.js) on a converted copy of the duel state, then

   writes the result back into the Pharaoh state shape.



   Load order in www/index.html, after engine.js:

     <script src="js/cards.new200.js"></script>

     <script (classic build)>

       import { EffectsEngine } from './js/effects_engine.js';

       import { EFFECTS_NEW_200 } from './js/effects_new_200.js';

       window.PharaohEffectsEngine = EffectsEngine;

       window.PHARAOH_PROGRAMS_NEW_200 = EFFECTS_NEW_200;

     </script>

     <script src="js/effects-bridge.js"></script>

   (cards_new_200.js / effects_new_200.js are ES modules; the rest

   of the app is classic scripts, hence the module shim.)



   Engine hooks (exact patch points in www/js/engine.js):

   1. cloneInst: preserve program fields, or every applyAction

      clone drops them:

        counters: i.counters || {}, restrictions: i.restrictions || [],

        immunities: i.immunities || [], hidden: !!i.hidden,

        nameOverride: i.nameOverride || null,

        extraAttacks: i.extraAttacks || 0

   2. doActivate: after the staysOnField branch and before

      resolveEffect(state, side, c, action.target, played), add:

        if (c.programId && root.PharaohBridge) {

          root.PharaohBridge.resolveProgram(state, side, c, action.target, CARDS_LIST);

          return state; // bridge already sent the spell to the grave

        }

      (root = the UMD global; in the factory use globalThis.

      CARDS_LIST is ORDER, the pool setCardPool stored.)

      Fusion spells keep the native path instead when

      c.effect.kind === 'fusion' and the program has no extra

      clause; the bridge path also handles them, including the

      conditional bonus, so route all programId cards here.

   3. fusionParts: accept generic fusion spells. When

      e.materials is {set, count:2} and e.result is null, find any

      pair in hand/field whose ids match a fusion recipe in

      PHARAOH_PROGRAMS_NEW_200 (program.fusion.materials), set

      need/result from that recipe, then continue unchanged.

      PharaohBridge.genericFusionParts(state, side, c, cardOf)

      returns {materials:[id,id], result:id} or null for this.

   4. legalActions: a set quick-play spell is already usable the

      turn it is set (subOf 'quick'); opponent-turn quick-play

      (new142 ruling) needs a response window like traps:

      checkTrapTrigger gains a sibling checkQuickTrigger(state,

      side, trigger, ctx) scanning face-down spells with

      subOf(c)==='quick' and c.programId, setting state.pending

      with ctx.type 'quick'; doResolvePending then calls

      PharaohBridge.resolveProgram for the pending card instead

      of the trap branch. Until that patch lands, quick fusion

      works in your own main phases and from set position.

   5. doSummon / doAttack / toGrave / beginTurn: after the native

      passive/summon-effect handling, emit program triggers:

        PharaohBridge.emitProgram(state, 'summon', {side, uid})

        ... 'attack_declare', 'destroy', 'graveyard_entry',

            'turn_start', 'end_phase'

      so triggered programs (counters, on-destroy, standby) fire

      through the same conversion path. */

(function (root) {

  'use strict';



  var SIDES = ['p1', 'p2'];

  function sideIndex(side) { return side === 'p1' ? 0 : 1; }

  function phaseToInterpreter(phase) {

    return phase === 'main1' || phase === 'main2' ? 'main' : phase;

  }



  function makeInterpreter(cards) {

    var Engine = root.PharaohEffectsEngine;

    if (!Engine) { throw new Error('PharaohEffectsEngine not loaded'); }

    var engine = new Engine({

      cards: cards,

      effects: root.PHARAOH_PROGRAMS_NEW_200 || [],

      config: { tokenDefaults: { level: 1, element: null, world_id: null, position: 'defense' } },

      /* any id in the full PHARAOH_DATA pool resolves, not only

         the 200 program cards; unknown ids degrade to a plain

         card with an Arabic warning inside the interpreter */

      cardLookup: function (id) {

        var pool = (root.PHARAOH_DATA && root.PHARAOH_DATA.cards) || [];

        for (var i = 0; i < pool.length; i++) {

          if (pool[i].id === id) { return adaptCard(pool[i]); }

        }

        return null;

      }

    });

    seedCardDB(engine);

    return engine;

  }



  /* Seed the interpreter registry with the full pool (all 1,870

     records after register), programs staying keyed separately. */

  function seedCardDB(engine) {

    var pool = (root.PHARAOH_DATA && root.PHARAOH_DATA.cards) || [];

    if (engine && engine.setCardDB && pool.length) {

      engine.setCardDB(pool.map(adaptCard));

    }

    return engine;

  }

  function adaptCard(c) {

    return {

      id: c.id, name_ar: c.name, name_en: c.nameEn, world_id: c.set,

      card_type: c.type === 'monster'

        ? (c.programId && c.rarity === 'legend' ? 'انصهار' : 'وحش')

        : c.type === 'spell' ? 'تعويذة' : 'فخ',

      subtype: ({ normal: 'عادية', cont: 'مستمرة', equip: 'تجهيز',

        quick: 'سريعة', field: 'ميدان', ritual: 'طقس',

        counter: 'مضادة' })[c.sub] || null,

      element: c.element || null, stars: c.level || null,

      atk: c.type === 'monster' ? c.atk : null,

      def: c.type === 'monster' ? c.def : null,

      effect_ar: c.text, art: null, race: c.race || null

    };

  }



  /* Pharaoh state -> interpreter state. Uids are preserved so the

     write-back can match instances one to one. */

  function convertIn(engine, state, cardsById) {

    engine.createDuel({ decks: [[], []], firstPlayer: sideIndex(state.active) });

    engine.state.turn = state.turn;

    engine.state.phase = phaseToInterpreter(state.phase);

    SIDES.forEach(function (side) {

      var src = state.players[side];

      var dst = engine.players[sideIndex(side)];

      dst.lifePoints = src.lp;

      dst.deck = src.deck.map(function (id) { return place(engine, id, side, 'deck'); });

      dst.hand = src.hand.map(function (inst) { return convertInst(engine, inst, side, 'hand'); });

      dst.graveyard = src.grave.map(function (inst) { return convertInst(engine, inst, side, 'graveyard'); });

      dst.banished = (src.banished || []).map(function (inst) { return convertInst(engine, inst, side, 'banished'); });

      dst.monsterZones = src.monsters.map(function (inst) {

        return inst ? convertInst(engine, inst, side, 'monster') : null;

      });

      dst.spellTrapZones = src.spells.map(function (inst) {

        return inst ? convertInst(engine, inst, side, 'spell_trap') : null;

      });

    });

    return engine;

  }

  function place(engine, cardId, side, zone) {

    var inst = engine.place(cardId, sideIndex(side), zone === 'deck' ? 'deck' : zone);

    return inst;

  }

  function convertInst(engine, src, side, zone) {

    var inst = engine.place(src.cardId, sideIndex(side), 'deck');

    // move into the right zone without firing triggers

    engine.moveTo(inst, zone, {

      position: src.pos === 'def' ? (src.faceDown ? 'face_down_defense' : 'defense') : 'attack',

      faceUp: !src.faceDown

    });

    inst.uid = src.uid;

    inst.faceDown = !!src.faceDown;

    inst.counters = Object.assign({}, src.counters || {});

    inst.restrictions = (src.restrictions || []).slice();

    inst.immunities = (src.immunities || []).slice();

    inst.hidden = !!src.hidden;

    inst.nameOverride = src.nameOverride || null;

    inst.extraAttacks = src.extraAttacks || 0;

    inst.summonTurn = src.summonedTurn || null;

    if (src.atkBoost) { inst.modifiers.push({ stat: 'atk', value: src.atkBoost, duration: 'until_end_of_turn' }); }

    if (src.defBoost) { inst.modifiers.push({ stat: 'def', value: src.defBoost, duration: 'until_end_of_turn' }); }

    if (src.programAtkBoost) { inst.modifiers.push({ stat: 'atk', value: src.programAtkBoost, duration: 'permanent' }); }

    if (src.programDefBoost) { inst.modifiers.push({ stat: 'def', value: src.programDefBoost, duration: 'permanent' }); }

    return inst;

  }



  /* Interpreter state -> Pharaoh state (mutates the clone that

     applyAction already made; the input state stays untouched). */

  function convertBack(engine, state) {

    var originals = {};

    SIDES.forEach(function (side) {

      var p = state.players[side];

      p.hand.concat(p.monsters, p.spells, p.grave, p.banished || [])

        .forEach(function (inst) { if (inst) { originals[inst.uid] = inst; } });

    });

    SIDES.forEach(function (side) {

      var src = engine.players[sideIndex(side)];

      var dst = state.players[side];

      dst.lp = src.lifePoints;

      dst.deck = src.deck.map(function (inst) { return inst.cardId; });

      dst.hand = src.hand.map(function (i) { return toPharaohInst(i, originals[i.uid]); });

      dst.grave = src.graveyard.map(function (i) { return toPharaohInst(i, originals[i.uid]); });

      dst.banished = src.banished.map(function (i) { return toPharaohInst(i, originals[i.uid]); });

      dst.monsters = padZones(src.monsterZones.map(function (inst) {

        return inst ? toPharaohInst(inst, originals[inst.uid]) : null;

      }));

      dst.spells = padZones(src.spellTrapZones.map(function (inst) {

        return inst ? toPharaohInst(inst, originals[inst.uid]) : null;

      }));

      if (src.fieldSpell) {

        var slot = dst.spells.indexOf(null);

        if (slot >= 0) { dst.spells[slot] = toPharaohInst(src.fieldSpell, originals[src.fieldSpell.uid]); }

      }

    });

    if (engine.state.winner != null) {

      state.winner = SIDES[engine.state.winner];

    }

    engine.state.log.forEach(function (entry) {

      state.log.push({ turn: state.turn, side: state.active, text: entry.ar, kind: 'effect' });

    });

    if (state.log.length > 60) { state.log = state.log.slice(-60); }

    return state;

  }

  function padZones(zones) {

    var out = zones.slice(0, 5);

    while (out.length < 5) { out.push(null); }

    return out;

  }

  function toPharaohInst(inst, orig) {

    orig = orig || {};

    var atkBoost = 0, defBoost = 0, programAtkBoost = 0, programDefBoost = 0;

    (inst.modifiers || []).forEach(function (m) {

      var permanent = m.duration !== 'until_end_of_turn';

      if (m.stat === 'atk') { if (permanent) { programAtkBoost += m.value; } else { atkBoost += m.value; } }

      if (m.stat === 'def') { if (permanent) { programDefBoost += m.value; } else { defBoost += m.value; } }

    });

    return {

      uid: inst.uid, cardId: inst.cardId, faceDown: !!inst.faceDown,

      pos: inst.position === 'defense' || inst.position === 'face_down_defense' ? 'def' : 'atk',

      turnSet: orig.turnSet || 0, attacked: (inst.attacksThisTurn || 0) > 0, posChanged: false,

      summonedTurn: inst.summonTurn || orig.summonedTurn || 0, atkBoost: atkBoost, defBoost: defBoost,

      programAtkBoost: programAtkBoost, programDefBoost: programDefBoost,

      negated: !!orig.negated, equipUid: inst.equippedTo || null, auraAtk: 0, auraDef: 0,

      attackCount: inst.attacksThisTurn || orig.attackCount || 0, stunned: !!orig.stunned,

      stunSetTurn: orig.stunSetTurn || 0, stunnedThisTurn: !!orig.stunnedThisTurn,

      silenced: !!orig.silenced, scaleBoost: orig.scaleBoost || 0, auraBoost: orig.auraBoost || 0,

      counters: inst.counters || {}, restrictions: inst.restrictions || [],

      immunities: inst.immunities || [], hidden: !!inst.hidden,

      nameOverride: inst.nameOverride || null, extraAttacks: inst.extraAttacks || 0,

      token: inst.token || null

    };

  }



  function cardsForInterpreter(state, pharaohCards) {

    return (pharaohCards || []).map(adaptCard);

  }



  /* Run one card's compiled program. trigger selects the effect:

     'activate' for manual/spell/trap activation, otherwise the

     duel event name for triggered programs. */

  function resolveProgram(state, side, card, targetUid, pharaohCards, trigger, sourceUid) {

    var cards = cardsForInterpreter(state, pharaohCards);

    var engine = convertIn(makeInterpreter(cards), state);

    var program = (root.PHARAOH_PROGRAMS_NEW_200 || [])

      .filter(function (p) { return p.id === card.programId; })[0];

    if (!program) { return state; }

    var source = engine.allInstances().filter(function (inst) {

      return inst.cardId === card.id && inst.controller === sideIndex(side) &&

        ['hand', 'monster', 'spell_trap'].indexOf(inst.zone) >= 0;

    })[0];

    if (!source) {

      /* doActivate/finishHeldSpell remove the played card from

         hand/zone before resolution, so the source lookup misses

         by design. Synthesize the resolving source instance from

         the card argument (uid from the engine action when the

         hook passes it) in the spell_trap zone and continue;

         the interpreter sends it to the graveyard itself.

         Never bail here: a legal activation must resolve. */

      source = engine.place(card.id, sideIndex(side), 'spell_trap');

      if (sourceUid) { source.uid = sourceUid; }

      source.faceUp = true;

    }

    if (trigger && trigger !== 'activate') {

      engine.emit(trigger, { controller: sideIndex(side) });

    } else {

      var index = program.effects.findIndex(function (e) {

        return ['activated', 'on_spell_activation', 'on_trap_activation'].indexOf(e.trigger) >= 0;

      });

      if (index < 0) { index = 0; }

      var result = engine.activate(source, index, {

        controller: sideIndex(side), force: true,

        choices: targetUid ? { targets: [targetUid] } : {}

      });

      if (result && !result.ok) {

        state.log.push({ turn: state.turn, side: side, kind: 'effect',

          text: 'تعذّر تنفيذ تأثير ' + card.name + ': ' +

            ((result.reasonsAr || result.reasons || []).join('، ')) });

      }

    }

    return convertBack(engine, state);

  }



  function emitProgram(state, event, ctx, pharaohCards) {

    var cards = cardsForInterpreter(state, pharaohCards);

    var engine = convertIn(makeInterpreter(cards), state);

    engine.emit(event, { controller: sideIndex(ctx.side) });

    return convertBack(engine, state);

  }



  /* Generic fusion spells (materials {set,count:2}, result null):

     find a hand/field pair matching a known fusion recipe. */

  function genericFusionParts(state, side, card, cardOf) {

    var programs = root.PHARAOH_PROGRAMS_NEW_200 || [];

    var p = state.players[side];

    var pool = p.monsters.filter(Boolean).concat(p.hand)

      .filter(function (inst) { var c = cardOf(inst); return c && c.type === 'monster' && c.set === card.set; });

    for (var i = 0; i < pool.length; i++) {

      for (var j = 0; j < pool.length; j++) {

        if (i === j) { continue; }

        var pair = [pool[i].cardId, pool[j].cardId].sort().join('+');

        for (var k = 0; k < programs.length; k++) {

          var recipe = programs[k].fusion && programs[k].fusion.materials;

          if (recipe && recipe.slice().sort().join('+') === pair) {

            return { materials: [pool[i].cardId, pool[j].cardId], result: programs[k].id };

          }

        }

      }

    }

    return null;

  }



  root.PharaohBridge = {

    seedCardDB: seedCardDB,

    resolveProgram: resolveProgram,

    emitProgram: emitProgram,

    genericFusionParts: genericFusionParts,

    convertIn: convertIn, convertBack: convertBack

  };

  if (typeof module === 'object' && module.exports) { module.exports = root.PharaohBridge; }

})(typeof globalThis !== 'undefined' ? globalThis : this);
