/* =========================================================================
   روح الفرعون — محرك القواعد (نظام المبارزة الكلاسيكي: نقاط حياة 8000،
   استدعاء واحد في الدور، تقدمة للمستويات العالية، مراحل الدور، قتال
   هجوم/دفاع، فخاخ تتحط بالضهر الأول).
   Engine: pure functions. applyAction(state, action) returns a NEW state and
   never mutates its input. legalActions(state) is the single source of truth
   for the player, the AI and the tests.
   ========================================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.PharaohEngine = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CARDS = {};
  var ORDER = [];

  var START_LP = 8000;
  var ZONES = 5;
  /* the deck the player actually duels with: at least DECK_MIN, at most DECK_MAX */
  var DECK_MIN = 40, DECK_MAX = 80;
  var DECK_SIZE = DECK_MIN; /* kept for older callers: the minimum legal deck */
  var MAX_COPIES = 3;
  var PHASES = ['draw', 'standby', 'main1', 'battle', 'main2', 'end'];

  function setCardPool(list) {
    CARDS = {};
    ORDER = [];
    for (var i = 0; i < list.length; i++) { CARDS[list[i].id] = list[i]; ORDER.push(list[i]); }
  }
  function card(id) { return CARDS[id]; }
  function allCards() { return ORDER.slice(); }
  function other(side) { return side === 'p1' ? 'p2' : 'p1'; }

  /* ---------------- new-200 program bridge (additive) ----------------
     Cards from the 200-card expansion carry programId; their compiled
     effect programs run through PharaohBridge (www/js/effects-bridge.js)
     on a converted copy of this state. Without the bridge loaded, or for
     every pre-existing card, behaviour is exactly as before. */
  var emittingProgram = false;
  function bridge() {
    return (typeof globalThis !== 'undefined' && globalThis.PharaohBridge) || null;
  }
  function resolveProgramCard(state, side, c, target) {
    var b = bridge();
    if (!b || !c || !c.programId) { return false; }
    b.resolveProgram(state, side, c, target || null, ORDER);
    return true;
  }
  function emitProgram(state, eventName, side) {
    var b = bridge();
    if (!b || emittingProgram || state.winner) { return; }
    emittingProgram = true;
    try { b.emitProgram(state, eventName, { side: side }, ORDER); }
    finally { emittingProgram = false; }
  }

  /* ---------------- randomness (deterministic for tests) ---------------- */
  function nextRandom(state) {
    state.rng = (state.rng * 1664525 + 1013904223) % 4294967296;
    return state.rng / 4294967296;
  }
  function shuffle(state, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(nextRandom(state) * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------------- state ---------------- */
  function cloneInst(i) {
    if (!i) { return null; }
    return {
      uid: i.uid, cardId: i.cardId, faceDown: i.faceDown, pos: i.pos,
      turnSet: i.turnSet, attacked: i.attacked, posChanged: i.posChanged,
      summonedTurn: i.summonedTurn, atkBoost: i.atkBoost || 0, defBoost: i.defBoost || 0,
      negated: !!i.negated,
      /* a card that stays on the table keeps its link to the monster it is
         attached to, and the aura a continuous card gives is recomputed but
         has to survive a clone so a copied state reads the same numbers */
      equipUid: i.equipUid || null, auraAtk: i.auraAtk || 0, auraDef: i.auraDef || 0,
      /* the per-turn attack allowance has to survive a clone, otherwise any
         effect that copies the state hands every monster a fresh attack and
         a battle against a self-replacing monster never ends */
      attackCount: i.attackCount || 0, stunned: !!i.stunned,
      stunSetTurn: i.stunSetTurn || 0, stunnedThisTurn: !!i.stunnedThisTurn,
      /* a monster whose abilities were negated keeps that state across clones,
         and the scaling ATK bonus is carried so a clone never loses it */
      silenced: !!i.silenced, scaleBoost: i.scaleBoost || 0,
      /* new-200 program state survives clones like every other boost */
      counters: i.counters ? JSON.parse(JSON.stringify(i.counters)) : {},
      restrictions: (i.restrictions || []).slice(),
      immunities: (i.immunities || []).slice(),
      hidden: !!i.hidden, nameOverride: i.nameOverride || null,
      extraAttacks: i.extraAttacks || 0,
      programAtkBoost: i.programAtkBoost || 0,
      programDefBoost: i.programDefBoost || 0,
      token: i.token || null
    };
  }
  function clonePlayer(p) {
    return {
      lp: p.lp,
      /* an armour spell's shield has to survive a clone, like every boost */
      armorBoost: p.armorBoost || 0, armorUntilTurn: p.armorUntilTurn || 0,
      deck: p.deck.slice(),
      hand: p.hand.map(cloneInst),
      monsters: p.monsters.map(cloneInst),
      spells: p.spells.map(cloneInst),
      grave: p.grave.map(cloneInst),
      banished: (p.banished || []).map(cloneInst)
    };
  }
  function cloneState(s) {
    return {
      rng: s.rng, turn: s.turn, active: s.active, phase: s.phase,
      normalSummoned: s.normalSummoned,
      /* Burst effects can grant an extra attack for the current turn. This is
         duel state (not a UI flag), so it must survive every immutable action
         transition just like phase, locks and pending effects. */
      extraAttack: s.extraAttack ? JSON.parse(JSON.stringify(s.extraAttack)) : {},
      players: { p1: clonePlayer(s.players.p1), p2: clonePlayer(s.players.p2) },
      winner: s.winner, pending: s.pending ? JSON.parse(JSON.stringify(s.pending)) : null,
      log: s.log.slice(), uidSeq: s.uidSeq, lastEvent: s.lastEvent ? JSON.parse(JSON.stringify(s.lastEvent)) : null,
      lock: s.lock ? JSON.parse(JSON.stringify(s.lock)) : { p1: { spell: 0, trap: 0 }, p2: { spell: 0, trap: 0 } },
      lockActive: s.lockActive ? JSON.parse(JSON.stringify(s.lockActive)) : { p1: { spell: false, trap: false }, p2: { spell: false, trap: false } }
    };
  }

  function log(state, text, kind, data) {
    var entry = { turn: state.turn, side: state.active, text: text, kind: kind || 'info' };
    if (data) { for (var k in data) { if (Object.prototype.hasOwnProperty.call(data, k)) { entry[k] = data[k]; } } }
    state.log.push(entry);
    if (state.log.length > 60) { state.log.shift(); }
  }
  function event(state, ev) { state.lastEvent = ev; }

  function newInst(state, cardId) {
    state.uidSeq += 1;
    return {
      uid: 'u' + state.uidSeq, cardId: cardId, faceDown: false, pos: 'atk',
      turnSet: 0, attacked: false, posChanged: false, summonedTurn: 0,
      atkBoost: 0, defBoost: 0, negated: false
    };
  }

  function cardOf(inst) { return CARDS[inst.cardId] || {}; }
  function isMonster(inst) { return cardOf(inst).type === 'monster'; }
  function isSpell(inst) { return cardOf(inst).type === 'spell'; }
  function isTrap(inst) { return cardOf(inst).type === 'trap'; }

  function atkOf(inst) {
    var c = cardOf(inst);
    return Math.max(0, (c.atk || 0) + (inst.atkBoost || 0) + (inst.scaleBoost || 0) +
      (inst.auraBoost || 0) + (inst.auraAtk || 0) + (inst.programAtkBoost || 0));
  }

  /* ---------------- the nine spell and trap types ----------------
     A card with no sub is a normal spell or a normal trap. The subtype decides
     where the card lives and how long it works:
       normal     resolves once, then goes to the grave
       cont       resolves and stays face up in the spell/trap row
       equip      attaches to one of your monsters and goes when it goes
       quick      a set quick-play spell can be used the turn it is set
       field      one per player, stays face up, reaches both sides
       ritual     summons a ritual monster by tributing for it
       counter    a trap that answers a card and negates it
     Only a subtype the engine knows is honoured; anything else is normal. */
  var SUBS = { normal: 1, cont: 1, equip: 1, quick: 1, field: 1, ritual: 1, counter: 1 };
  function subOf(c) {
    if (!c || c.type === 'monster') { return null; }
    var s = c.sub;
    if (!s || !SUBS[s]) { return 'normal'; }
    if (c.type === 'trap' && (s === 'quick' || s === 'field' || s === 'ritual')) { return 'normal'; }
    if (c.type === 'spell' && s === 'counter') { return 'normal'; }
    return s;
  }
  function staysOnField(c) {
    var s = subOf(c);
    return s === 'cont' || s === 'equip' || s === 'field';
  }
  function isFieldCard(c) { return subOf(c) === 'field'; }
  function fieldCardOf(p) {
    for (var i = 0; i < p.spells.length; i++) {
      var s = p.spells[i];
      if (s && !s.faceDown && isFieldCard(cardOf(s))) { return { inst: s, index: i }; }
    }
    return null;
  }

  /* every face-up continuous, equip and field card recomputes what it gives
     the monsters, from scratch, so a card that leaves the table gives nothing
     back and the numbers can never drift */
  function refreshAuras(state) {
    var sides = ['p1', 'p2'];
    for (var si = 0; si < 2; si++) {
      var pl = state.players[sides[si]];
      for (var i = 0; i < pl.monsters.length; i++) {
        if (pl.monsters[i]) { pl.monsters[i].auraAtk = 0; pl.monsters[i].auraDef = 0; }
      }
    }
    for (var s2 = 0; s2 < 2; s2++) {
      var side = sides[s2];
      var p = state.players[side];
      for (var z = 0; z < p.spells.length; z++) {
        var inst = p.spells[z];
        if (!inst || inst.faceDown) { continue; }
        var c = cardOf(inst);
        var sub = subOf(c);
        if (sub !== 'cont' && sub !== 'equip' && sub !== 'field') { continue; }
        var per = c.persist;
        if (!per || !per.amount) { continue; }
        var stat = per.stat === 'def' ? 'auraDef' : 'auraAtk';
        if (sub === 'equip') {
          var tgt = inst.equipUid ? findInst(state, inst.equipUid) : null;
          if (tgt && tgt.zone === 'monsters') { tgt.inst[stat] = (tgt.inst[stat] || 0) + per.amount; }
          continue;
        }
        var scope = per.scope || 'own';
        for (var w = 0; w < 2; w++) {
          if (scope === 'own' && sides[w] !== side) { continue; }
          if (scope === 'foe' && sides[w] === side) { continue; }
          var q = state.players[sides[w]];
          for (var mi = 0; mi < q.monsters.length; mi++) {
            var m = q.monsters[mi];
            if (m && !m.faceDown) { m[stat] = (m[stat] || 0) + per.amount; }
          }
        }
      }
    }
  }

  /* ATK that scales with the game instead of a fixed number:
     atkScale { from: 'graveMonsters'|'handSize'|'turnNumber', per: N, cap: N }
     recomputed after every action, so it is always current and atkOf stays pure */
  function refreshScales(state) {
    var sides = ['p1', 'p2'];
    for (var si = 0; si < 2; si++) {
      var pl = state.players[sides[si]];
      for (var i = 0; i < pl.monsters.length; i++) {
        var m = pl.monsters[i];
        if (!m) { continue; }
        var c = cardOf(m);
        var sc = c && c.atkScale;
        if (!sc || m.silenced) { m.scaleBoost = 0; continue; }
        var n = 0;
        if (sc.from === 'graveMonsters') {
          for (var g = 0; g < pl.grave.length; g++) {
            var gc = cardOf(pl.grave[g]);
            if (gc && gc.type === 'monster') { n += 1; }
          }
        } else if (sc.from === 'handSize') {
          n = pl.hand.length;
        } else if (sc.from === 'turnNumber') {
          n = state.turn || 0;
        }
        var bonus = n * (sc.per || 0);
        if (sc.cap) { bonus = Math.min(sc.cap, bonus); }
        m.scaleBoost = bonus;
      }
    }
    /* an aura monster lifts the monsters immediately beside it */
    for (var si2 = 0; si2 < 2; si2++) {
      var pl2 = state.players[sides[si2]];
      for (var a = 0; a < pl2.monsters.length; a++) {
        if (pl2.monsters[a]) { pl2.monsters[a].auraBoost = 0; }
      }
      for (var b = 0; b < pl2.monsters.length; b++) {
        var src = pl2.monsters[b];
        if (!src || src.faceDown) { continue; }
        var pas = passiveOf(src);
        if (!pas || pas.kind !== 'auraAdjacent') { continue; }
        var amt = pas.amount || 0;
        for (var d = -1; d <= 1; d += 2) {
          var nb = pl2.monsters[b + d];
          if (nb) { nb.auraBoost = (nb.auraBoost || 0) + amt; }
        }
      }
    }
  }

  /* a monster an effect cannot touch: immunity is per source card type */
  function immuneTo(card, sourceType) {
    if (!card) { return false; }
    if (sourceType === 'spell') { return !!card.immuneSpells; }
    if (sourceType === 'trap') { return !!card.immuneTraps; }
    return false;
  }
  function defOf(inst) {
    var c = cardOf(inst);
    return Math.max(0, (c.def || 0) + (inst.defBoost || 0) + (inst.auraDef || 0) +
      (inst.programDefBoost || 0));
  }
  function tributesNeeded(level) {
    if (level >= 7) { return 2; }
    if (level >= 5) { return 1; }
    return 0;
  }
  function monstersOf(p) { return p.monsters.filter(function (m) { return !!m; }); }
  function spellZonesOf(p) { return p.spells.filter(function (m) { return !!m; }); }

  function findInst(state, uid) {
    var sides = ['p1', 'p2'];
    for (var s = 0; s < 2; s++) {
      var p = state.players[sides[s]];
      var lists = [p.monsters, p.spells, p.hand];
      for (var l = 0; l < lists.length; l++) {
        for (var i = 0; i < lists[l].length; i++) {
          if (lists[l][i] && lists[l][i].uid === uid) {
            return { side: sides[s], zone: l === 0 ? 'monsters' : (l === 1 ? 'spells' : 'hand'), index: i, inst: lists[l][i] };
          }
        }
      }
    }
    return null;
  }

  /* ---------------- set passives ----------------
     Every world has exactly one signature mechanic, carried by its monsters as
     a `passive` field: { on: 'death'|'attack'|'defend'|'standby', kind, amount }.
     The engine knows the vocabulary; tools/gen-set.mjs refuses a card whose
     passive belongs to another world. */
  function passiveOf(inst) {
    if (inst && inst.silenced) { return null; }
    var c = cardOf(inst);
    return c && c.passive ? c.passive : null;
  }

  function firePassive(state, side, hookName, inst) {
    var pas = passiveOf(inst);
    if (!pas || pas.on !== hookName) { return; }
    var foe = other(side);
    var amount = pas.amount || 0;
    if (pas.kind === 'curse') {
      damageLp(state, foe, amount);
      log(state, 'لعنة: ' + amount + ' ضرر', 'damage');
    } else if (pas.kind === 'muster') {
      var p = state.players[side];
      var best = -1, bestLv = 99;
      for (var i = 0; i < p.deck.length; i++) {
        var c = cardOf({ cardId: p.deck[i] });
        if (!c || c.type !== 'monster' || c.token) { continue; }
        if ((c.level || 1) < bestLv) { bestLv = c.level || 1; best = i; }
      }
      if (best >= 0 && freeMonsterZone(p) >= 0) {
        var id = p.deck.splice(best, 1)[0];
        var ni = newInst(state, id);
        ni.pos = 'atk'; ni.faceDown = false; ni.summonedTurn = state.turn;
        p.monsters[freeMonsterZone(p)] = ni;
        log(state, 'استنفار: ' + cardOf(ni).name + ' نزل مكانه', 'summon', { uid: ni.uid });
        event(state, { kind: 'summon', side: side, uid: ni.uid });
      }
    } else if (pas.kind === 'spawn') {
      var p2 = state.players[side];
      if (freeMonsterZone(p2) >= 0 && pas.token) {
        var ti = newInst(state, pas.token);
        ti.pos = 'def'; ti.faceDown = false; ti.summonedTurn = state.turn;
        p2.monsters[freeMonsterZone(p2)] = ti;
        log(state, 'تكاثر: توكن جديد', 'summon', { uid: ti.uid });
      }
    }
  }

  function toGrave(state, side, inst, zone, index) {
    var p = state.players[side];
    if (p[zone][index]) { p[zone][index] = null; }
    var ret = (zone === 'monsters') ? passiveOf(inst) : null;
    if (ret && ret.kind === 'returnToHand') {
      var home = cloneInst(inst);
      home.faceDown = false; home.pos = 'atk'; home.attacked = false;
      home.atkBoost = 0; home.defBoost = 0;
      p.hand.push(home);
      log(state, 'رجع لإيد صاحبه بدل ما يموت', 'bounce');
      return;
    }
    /* an equipped card goes to the grave with the monster it was attached to */
    if (zone === 'monsters') {
      for (var eq = 0; eq < p.spells.length; eq++) {
        var eqInst = p.spells[eq];
        if (eqInst && eqInst.equipUid === inst.uid) {
          p.spells[eq] = null;
          var eqGone = cloneInst(eqInst);
          eqGone.faceDown = false; eqGone.equipUid = null;
          p.grave.push(eqGone);
          log(state, 'التجهيز راح مع المخلوق', 'destroy');
        }
      }
    }
    var g = cloneInst(inst);
    g.faceDown = false; g.atkBoost = 0; g.defBoost = 0;
    p.grave.push(g);
    if (zone === 'monsters') { firePassive(state, side, 'death', inst); }
    if (cardOf(inst).programId) { emitProgram(state, 'graveyard_entry', side); }
  }

  function damageLp(state, side, amount) {
    if (amount <= 0) { return; }
    var p = state.players[side];
    p.lp = Math.max(0, p.lp - amount);
    event(state, { kind: 'damage', side: side, amount: amount, lp: p.lp });
    if (p.lp <= 0) { state.winner = other(side); }
  }

  function healLp(state, side, amount) {
    if (amount <= 0) { return; }
    var p = state.players[side];
    p.lp = Math.min(START_LP * 2, p.lp + amount);
    event(state, { kind: 'heal', side: side, amount: amount, lp: p.lp });
  }

  /* every face-up monster on one side loses ATK (and half of it in DEF)
     until the end of the turn — the board-wide weakening effect */
  function weakenSide(state, side, amount, sourceType) {
    if (amount <= 0) { return; }
    var p = state.players[side];
    for (var i = 0; i < p.monsters.length; i++) {
      var m = p.monsters[i];
      if (!m || m.faceDown) { continue; }
      /* a monster immune to the card type that caused the sweep is untouched */
      if (sourceType && immuneTo(cardOf(m), sourceType)) { continue; }
      m.atkBoost = (m.atkBoost || 0) - amount;
      m.defBoost = (m.defBoost || 0) - Math.round(amount / 2);
    }
  }

  /* token monsters summoned by an effect: they arrive face-up in attack
     position and take the first free monster zones */
  function specialSummonTokens(state, side, e) {
    var p = state.players[side];
    var n = e.count || 1;
    for (var i = 0; i < n; i++) {
      var zone = freeMonsterZone(p);
      if (zone < 0) { break; }
      var inst = newInst(state, e.token);
      if (!cardOf(inst)) { break; }
      inst.pos = 'atk';
      inst.faceDown = false;
      inst.summonedTurn = state.turn;
      p.monsters[zone] = inst;
      log(state, 'استدعى ' + cardOf(inst).name, 'summon', { uid: inst.uid });
      event(state, { kind: 'summon', side: side, uid: inst.uid });
    }
  }

  /* a card condition. 'alone' = you control exactly one monster. A card whose
     condition is not met does nothing, which is exactly what its text says. */
  function condOk(state, side, e) {
    if (!e || !e.cond) { return true; }
    if (e.cond === 'alone') {
      var p = state.players[side];
      var n = 0;
      for (var i = 0; i < p.monsters.length; i++) { if (p.monsters[i]) { n += 1; } }
      return n === 1;
    }
    return true;
  }

  /* a monster's own effect when it is Normal Summoned face-up */
  function applySummonEffect(state, side, c, inst) {
    var e = c.summonEffect;
    if (!e || (inst && inst.silenced)) { return; }
    if (!condOk(state, side, e)) { return; }
    var foe = other(side);
    if (e.kind === 'damage') {
      damageLp(state, foe, e.amount || 0);
      log(state, 'تأثير ' + c.name + ': ' + (e.amount || 0) + ' ضرر', 'damage');
    } else if (e.kind === 'heal') {
      healLp(state, side, e.amount || 0);
      log(state, 'تأثير ' + c.name + ': +' + (e.amount || 0) + ' نقطة حياة', 'heal');
    } else if (e.kind === 'draw') {
      drawCards(state, side, e.amount || 1);
      log(state, 'تأثير ' + c.name + ': سحب ' + (e.amount || 1), 'draw');
    } else if (e.kind === 'buffSelf') {
      inst.atkBoost = (inst.atkBoost || 0) + (e.amount || 0);
      log(state, 'تأثير ' + c.name + ': +' + (e.amount || 0) + ' هجوم', 'buff');
    } else if (e.kind === 'weakenAll') {
      weakenSide(state, foe, e.amount || 0, 'monster');
      log(state, 'تأثير ' + c.name + ': -' + (e.amount || 0) + ' هجوم لكل مخلوقات الخصم', 'buff');
    } else if (e.kind === 'specialSummon') {
      specialSummonTokens(state, side, e);
    }
  }

  /* armour: a face-up monster can soak part of the battle damage that would
     hit its controller. Spell and trap damage is never reduced. */
  function armorOf(state, side) {
    var p = state.players[side];
    var total = 0;
    for (var i = 0; i < p.monsters.length; i++) {
      var m = p.monsters[i];
      if (!m || m.faceDown) { continue; }
      var c = cardOf(m);
      if (c && c.armor) { total += c.armor; }
    }
    /* an armour spell shields the player himself for the rest of the turn */
    total += p.armorBoost || 0;
    return total;
  }
  function battleDamage(state, side, amount, armorOverride) {
    if (amount <= 0) { return; }
    var armor = (armorOverride == null) ? armorOf(state, side) : armorOverride;
    var cut = Math.min(amount, armor);
    if (cut > 0) { log(state, 'تصفيح: ' + cut + ' ضرر اتصد', 'battle'); }
    if (amount - cut > 0) { damageLp(state, side, amount - cut); }
  }

  function drawCards(state, side, n) {
    var p = state.players[side];
    for (var i = 0; i < n; i++) {
      if (!p.deck.length) { state.winner = other(side); log(state, 'خلصت الكروت — خسارة'); return; }
      var id = p.deck.shift();
      p.hand.push(newInst(state, id));
    }
  }

  /* ---------------- turn flow ---------------- */
  function beginTurn(state, side, opts) {
    state.active = side;
    state.turn += 1;
    if (!state.lock) { state.lock = { p1: { spell: 0, trap: 0 }, p2: { spell: 0, trap: 0 } }; }
    if (!state.lockActive) { state.lockActive = { p1: { spell: false, trap: false }, p2: { spell: false, trap: false } }; }
    state.lockActive[side] = { spell: false, trap: false };
    if (state.lock[side].spell > 0) { state.lock[side].spell -= 1; state.lockActive[side].spell = true; }
    if (state.lock[side].trap > 0) { state.lock[side].trap -= 1; state.lockActive[side].trap = true; }
    state.normalSummoned = false;
    state.extraAttack = {};
    state.phase = 'draw';
    var p = state.players[side];
    // monsters get their attack/position flags back, temporary boosts wear off
    for (var i = 0; i < p.monsters.length; i++) {
      var m = p.monsters[i];
      if (m) {
        m.attacked = false; m.attackCount = 0; m.posChanged = false;
        /* a frozen monster must miss its own next turn, so the stun is marked
           here instead of being cleared: endTurn clears it after that turn */
        if (m.stunned) { m.stunnedThisTurn = true; }
      }
    }
    log(state, 'مرحلة السحب', 'phase');
    if (!(opts && opts.skipDraw)) {
      if (!p.deck.length) {
        state.winner = other(side);
        log(state, 'الكروت خلصت — ' + (side === 'p1' ? 'الخصم' : 'أنت') + ' كسب', 'end');
        return;
      }
      var id = p.deck.shift();
      p.hand.push(newInst(state, id));
    }
    state.phase = 'standby';
    log(state, 'مرحلة التحضير', 'phase');
    for (var pi = 0; pi < p.monsters.length; pi++) {
      var pm = p.monsters[pi];
      if (!pm) { continue; }
      var pas = passiveOf(pm);
      if (!pas || pas.on !== 'standby') { continue; }
      if (pas.kind === 'rebirth') {
        var g2 = p.grave.filter(function (x) { var cc = cardOf(x); return cc && cc.type === 'monster' && !cc.token; });
        if (g2.length) {
          var gidx = p.grave.indexOf(g2[0]);
          var back = p.grave.splice(gidx, 1)[0];
          back.atkBoost = 0; back.defBoost = 0; back.faceDown = false;
          p.hand.push(back);
          log(state, 'بعث: ' + cardOf(back).name + ' رجع لإيدك', 'draw');
        }
      } else if (pas.kind === 'armament') {
        pm.atkBoost = (pm.atkBoost || 0) + (pas.amount || 0);
        log(state, 'تسليح: +' + (pas.amount || 0) + ' هجوم', 'buff');
      } else if (pas.kind === 'heal') {
        healLp(state, side, pas.amount || 0);
        log(state, 'حكاية: +' + (pas.amount || 0) + ' نقطة حياة', 'heal');
      }
    }
    state.phase = 'main1';
    log(state, 'المرحلة الرئيسية ١', 'phase');
    emitProgram(state, 'turn_start', side);
  }

  function createGame(opts) {
    opts = opts || {};
    var state = {
      rng: opts.seed == null ? 12345 : opts.seed,
      turn: 0, active: 'p1', phase: 'main1', normalSummoned: false,
      players: {
        p1: { lp: START_LP, deck: [], hand: [], monsters: [null, null, null, null, null], spells: [null, null, null, null, null], grave: [], banished: [] },
        p2: { lp: START_LP, deck: [], hand: [], monsters: [null, null, null, null, null], spells: [null, null, null, null, null], grave: [], banished: [] }
      },
      winner: null, pending: null, log: [], uidSeq: 0, lastEvent: null,
      lock: { p1: { spell: 0, trap: 0 }, p2: { spell: 0, trap: 0 } },
      lockActive: { p1: { spell: false, trap: false }, p2: { spell: false, trap: false } }
    };
    var p1 = shuffle(state, opts.p1Deck || []).slice();
    var p2 = shuffle(state, opts.p2Deck || []).slice();
    state.players.p1.deck = p1;
    state.players.p2.deck = p2;
    state.turn = 0;
    /* both sides open with five cards and the opening turn does not draw, so
       nobody starts a card ahead; who starts comes from the seed */
    drawCards(state, 'p1', 5);
    drawCards(state, 'p2', 5);
    var first = opts.first;
    /* the player always opens: a seeded coin flip could start the duel on the
       enemy's turn, and its opening burn effects took life off before the
       player had made a single move, so the board never showed a clean 8000 */
    if (!first) { first = 'p1'; }
    beginTurn(state, first, { skipDraw: true });
    return state;
  }

  /* ---------------- legal actions ---------------- */
  function canNormalSummon(state, side, inst) {
    var p = state.players[side];
    var c = cardOf(inst);
    if (!c || c.type !== 'monster') { return false; }
    if (p.monsters.filter(function (m) { return !m; }).length === 0) { return false; }
    var need = tributesNeeded(c.level || 1);
    return monstersOf(p).length >= need;
  }

  function freeMonsterZone(p) { return p.monsters.indexOf(null); }
  function freeSpellZone(p) { return p.spells.indexOf(null); }

  function legalActions(state) {
    var side = state.active;
    var p = state.players[side];
    var out = [];
    if (state.winner) { return out; }
    if (state.pending) {
      /* a set trap is waiting on its owner: the only legal moves are to fire
         it or let the attack through, and they belong in the legal list like
         any other action so no consumer can stall on an empty list */
      out.push({ type: 'resolvePending', activate: true });
      out.push({ type: 'resolvePending', activate: false });
      return out;
    }

    if (state.phase === 'main1' || state.phase === 'main2') {
      for (var i = 0; i < p.hand.length; i++) {
        var inst = p.hand[i];
        var c = cardOf(inst);
        if (!c) { continue; }
        if (c.type === 'monster') {
          if (!state.normalSummoned && canNormalSummon(state, side, inst)) {
            var need = tributesNeeded(c.level || 1);
            var tribs = monstersOf(p).map(function (m) { return m.uid; });
            // every combination of the needed tributes
            if (need === 0) {
              out.push({ type: 'summon', uid: inst.uid, tributes: [], faceDown: false });
              out.push({ type: 'summon', uid: inst.uid, tributes: [], faceDown: true });
            } else if (need === 1) {
              tribs.forEach(function (t) {
                out.push({ type: 'summon', uid: inst.uid, tributes: [t], faceDown: false });
                out.push({ type: 'summon', uid: inst.uid, tributes: [t], faceDown: true });
              });
            } else if (need === 2) {
              for (var a = 0; a < tribs.length; a++) {
                for (var b = a + 1; b < tribs.length; b++) {
                  out.push({ type: 'summon', uid: inst.uid, tributes: [tribs[a], tribs[b]], faceDown: false });
                  out.push({ type: 'summon', uid: inst.uid, tributes: [tribs[a], tribs[b]], faceDown: true });
                }
              }
            }
          }
        } else if (c.type === 'spell') {
          if (state.lockActive && state.lockActive[side] && state.lockActive[side].spell) { continue; }
          if ((c.effect || {}).kind === 'fusion') {
            if (fusionParts(state, side, c)) { out.push({ type: 'activate', uid: inst.uid, target: null }); }
            continue;
          }
          var targets = spellTargets(state, side, c);
          if (targets.length === 0 && !needsTarget(c)) {
            out.push({ type: 'activate', uid: inst.uid, target: null });
          }
          targets.forEach(function (t) { out.push({ type: 'activate', uid: inst.uid, target: t }); });
          if (freeSpellZone(p) >= 0) { out.push({ type: 'set', uid: inst.uid }); }
        } else if (c.type === 'trap') {
          if (freeSpellZone(p) >= 0) { out.push({ type: 'set', uid: inst.uid }); }
        }
      }
      // traps that were set before this turn can be used in your own main phase
      for (var s = 0; s < p.spells.length; s++) {
        var sp = p.spells[s];
        if (!sp) { continue; }
        var spc = cardOf(sp);
        if (!spc) { continue; }
        /* a set card waits a turn, except a quick-play spell, which is the one
           type you can hold and use at once */
        if (sp.turnSet >= state.turn && subOf(spc) !== 'quick') { continue; }
        if (spc.type === 'trap') {
          if (trapUsableNow(spc) &&
              !(state.lockActive && state.lockActive[side] && state.lockActive[side].trap)) {
            out.push({ type: 'activate', uid: sp.uid, target: null });
          }
        } else if (spc.type === 'spell') {
          /* a spell that was set face down can be activated on a later turn */
          if (state.lockActive && state.lockActive[side] && state.lockActive[side].spell) { continue; }
          if ((spc.effect || {}).kind === 'fusion') {
            if (fusionParts(state, side, spc)) { out.push({ type: 'activate', uid: sp.uid, target: null }); }
            continue;
          }
          var setTargets = spellTargets(state, side, spc);
          if (setTargets.length === 0 && !needsTarget(spc)) {
            out.push({ type: 'activate', uid: sp.uid, target: null });
          }
          setTargets.forEach(function (t) { out.push({ type: 'activate', uid: sp.uid, target: t }); });
        }
      }
      for (var m = 0; m < p.monsters.length; m++) {
        var mon = p.monsters[m];
        if (!mon || mon.posChanged || mon.summonedTurn === state.turn) { continue; }
        if (mon.faceDown) {
          /* a monster set face down can be flipped face up, in attack or in
             defence — the flip counts as this turn's one position change */
          out.push({ type: 'changePos', uid: mon.uid, to: 'atk' });
          out.push({ type: 'changePos', uid: mon.uid, to: 'def' });
        } else {
          out.push({ type: 'changePos', uid: mon.uid });
        }
      }
      out.push({ type: 'nextPhase' });
    }

    if (state.phase === 'battle') {
      /* the duel opens without a strike: the starting side may not attack on
         turn 1, whichever side starts */
      if (state.turn <= 1) { out.push({ type: 'nextPhase' }); return out; }
      var foe = state.players[other(side)];
      var enemyMonsters = foe.monsters.filter(function (x) { return !!x; });
      /* a face-up monster with guard must be attacked first */
      var guards = enemyMonsters.filter(function (x) { return !x.faceDown && cardOf(x).guard; });
      var attackTargets = guards.length ? guards : enemyMonsters;
      for (var k = 0; k < p.monsters.length; k++) {
        var att = p.monsters[k];
        if (!att || att.faceDown || att.pos !== 'atk' || att.stunned) { continue; }
        var attPas = passiveOf(att);
        var allowedAttacks = (attPas && attPas.kind === 'doubleStrike') ? 2 : 1;
        if (state.extraAttack && state.extraAttack[side]) { allowedAttacks += 1; }
        if ((att.attackCount || 0) >= allowedAttacks) { continue; }
        var canDirect = enemyMonsters.length === 0 ||
          (cardOf(att).keywords || []).indexOf('direct') >= 0;
        if (canDirect) {
          out.push({ type: 'attack', attacker: att.uid, target: null });
        }
        if (enemyMonsters.length > 0) {
          attackTargets.forEach(function (t) { out.push({ type: 'attack', attacker: att.uid, target: t.uid }); });
        }
      }
      out.push({ type: 'nextPhase' });
    }

    if (state.phase === 'main2' || state.phase === 'end') { /* main2 already covers */ }
    return out;
  }

  function needsTarget(c) {
    var e = c.effect || {};
    if (subOf(c) === 'equip') { return true; }
    return e.kind === 'banish' || e.kind === 'destroyMonster' || e.kind === 'buffAtk' || e.kind === 'buffDef' ||
      e.kind === 'destroySpellTrap' || e.kind === 'returnToHand' ||
      (e.kind === 'burst' && e.targeted);
  }
  function trapUsableNow(c) {
    var e = c.effect || {};
    return e.kind === 'buffAtk' || e.kind === 'buffDef' || e.kind === 'damage';
  }

  function spellTargets(state, side, c) {
    var e = c.effect || {};
    var foe = state.players[other(side)];
    var own = state.players[side];
    var out = [];
    if (e.kind === 'banish') {
      foe.monsters.forEach(function (m) { if (m && !cardOf(m).untargetable) { out.push(m.uid); } });
    } else if (e.kind === 'destroyMonster') {
      foe.monsters.forEach(function (m) { if (m && !cardOf(m).untargetable) { out.push(m.uid); } });
    } else if (e.kind === 'buffAtk' || e.kind === 'buffDef' || subOf(c) === 'equip') {
      own.monsters.forEach(function (m) { if (m && !m.faceDown) { out.push(m.uid); } });
    } else if (e.kind === 'returnToHand' || (e.kind === 'burst' && e.targeted)) {
      foe.monsters.forEach(function (m) { if (m && !cardOf(m).untargetable) { out.push(m.uid); } });
    } else if (e.kind === 'destroySpellTrap') {
      foe.spells.forEach(function (s) { if (s) { out.push(s.uid); } });
    }
    return out;
  }

  /* ---------------- actions ---------------- */
  function doSummon(state, action) {
    var side = state.active;
    var p = state.players[side];
    var loc = findInst(state, action.uid);
    if (!loc || loc.side !== side || loc.zone !== 'hand') { return state; }
    var c = cardOf(loc.inst);
    var need = tributesNeeded(c.level || 1);
    if (need !== (action.tributes || []).length) { return state; }
    if (state.normalSummoned) { return state; }
    // pay tributes
    for (var t = 0; t < (action.tributes || []).length; t++) {
      var tl = findInst(state, action.tributes[t]);
      if (!tl || tl.side !== side || tl.zone !== 'monsters') { return state; }
      toGrave(state, side, tl.inst, 'monsters', tl.index);
      log(state, 'قدّم ' + cardOf(tl.inst).name + ' كتقدمة', 'tribute', { uid: tl.inst.uid });
    }
    p.hand.splice(loc.index, 1);
    var zone = freeMonsterZone(p);
    var inst = cloneInst(loc.inst);
    inst.summonedTurn = state.turn;
    inst.faceDown = !!action.faceDown;
    inst.pos = action.pos === 'def' || inst.faceDown ? 'def' : 'atk';
    p.monsters[zone] = inst;
    state.normalSummoned = true;
    if (action.faceDown) {
      log(state, 'حط مخلوق بالضهر', 'summon', { uid: inst.uid, faceDown: true });
      event(state, { kind: 'set', side: side, uid: inst.uid });
    } else {
      log(state, 'استدعى ' + c.name + ' (مستوى ' + (c.level || 1) + ')', 'summon', { uid: inst.uid });
      event(state, { kind: 'summon', side: side, uid: inst.uid });
      applySummonEffect(state, side, c, inst);
      emitProgram(state, 'summon', side);
      if (!state.winner && !checkTrapTrigger(state, other(side), 'summon', { summonedUid: inst.uid, side: side })) {
        checkQuickTrigger(state, other(side), 'summon', { summonedUid: inst.uid, side: side });
      }
    }
    return state;
  }

  function doSet(state, action) {
    var side = state.active;
    var p = state.players[side];
    var loc = findInst(state, action.uid);
    if (!loc || loc.side !== side || loc.zone !== 'hand') { return state; }
    var c = cardOf(loc.inst);
    if (c.type === 'monster') { return state; }
    var zone = freeSpellZone(p);
    if (zone < 0) { return state; }
    p.hand.splice(loc.index, 1);
    var inst = cloneInst(loc.inst);
    inst.faceDown = true;
    inst.turnSet = state.turn;
    p.spells[zone] = inst;
    log(state, 'حط ' + (c.type === 'trap' ? 'فخ' : 'تعويذة') + ' بالضهر', 'set', { uid: inst.uid, cardId: c.id });
    event(state, { kind: 'set', side: side, uid: inst.uid });
    return state;
  }

  function doActivate(state, action) {
    var side = state.active;
    var p = state.players[side];
    var loc = findInst(state, action.uid);
    if (!loc || loc.side !== side) { return state; }
    var c = cardOf(loc.inst);
    if (c.type === 'monster') { return state; }
    var fromHand = loc.zone === 'hand';
    var sub = subOf(c);
    if (c.type === 'trap' && fromHand) { return state; }
    if (c.type === 'trap' && loc.inst.turnSet >= state.turn) { return state; }
    /* a set spell waits a turn, except a quick-play, which is the whole point
       of the type: it can be used the turn it was set */
    if (c.type === 'spell' && loc.zone === 'spells' && loc.inst.turnSet >= state.turn && sub !== 'quick') {
      return state;
    }
    /* an equip needs one of your own face-up monsters to attach to */
    if (sub === 'equip') {
      var eqT = action.target ? findInst(state, action.target) : null;
      if (!eqT || eqT.side !== side || eqT.zone !== 'monsters' || eqT.inst.faceDown) { return state; }
    }

    /* continuous, equip and field cards do not resolve and leave: they sit
       face up on the table and keep working until something removes them */
    if (staysOnField(c)) {
      if (sub === 'field') {
        var oldField = fieldCardOf(p);
        if (oldField && !(loc.zone === 'spells' && oldField.index === loc.index)) {
          toGrave(state, side, oldField.inst, 'spells', oldField.index);
        }
      }
      var slot = (loc.zone === 'spells') ? loc.index : freeSpellZone(p);
      if (slot < 0) { return state; }
      var placed = cloneInst(loc.inst);
      placed.faceDown = false;
      placed.turnSet = state.turn;
      placed.equipUid = sub === 'equip' ? action.target : null;
      if (fromHand) { p.hand.splice(loc.index, 1); }
      p.spells[slot] = placed;
      log(state, 'ثبّت ' + c.name, 'activate', { uid: placed.uid, cardId: c.id });
      event(state, { kind: 'activate', side: side, cardId: c.id });
      resolveProgramCard(state, side, c, action.target);
      return state;
    }

    // send the card to the graveyard (spells/traps resolve to grave)
    if (fromHand) { p.hand.splice(loc.index, 1); }
    else { p.spells[loc.index] = null; }
    var played = cloneInst(loc.inst);
    played.faceDown = false;
    log(state, 'فعّل ' + c.name, 'activate', { uid: loc.inst.uid, cardId: c.id });
    event(state, { kind: 'activate', side: side, cardId: c.id });
    if (c.type === 'spell') {
      /* a set trap answers a spell before the spell happens, so the spell is
         held here until the trap window closes (declined or fired) */
      var spellCtx = { cardId: c.id, side: side, spellPlayed: played, spellTarget: action.target || null };
      if (checkTrapTrigger(state, other(side), 'spell', spellCtx)) { return state; }
      if (checkQuickTrigger(state, other(side), 'spell', spellCtx)) { return state; }
    }
    if (resolveProgramCard(state, side, c, action.target)) { return state; }
    resolveEffect(state, side, c, action.target, played);
    p.grave.push(played);
    return state;
  }

  /* a world's own passive, fired as a card */
  function applyBurst(state, side, c) {
    var b = c.burst || {};
    var amt = b.amount || 0;
    var foe = other(side);
    var p = state.players[side];
    if (b.kind === 'curse' || b.kind === 'burn') {
      damageLp(state, foe, amt);
      log(state, (b.kind === 'curse' ? 'لعنة' : 'نفس ناري') + ': ' + amt + ' ضرر', 'damage');
    } else if (b.kind === 'heal') {
      healLp(state, side, amt);
    } else if (b.kind === 'armament' || b.kind === 'formation') {
      for (var ai = 0; ai < p.monsters.length; ai++) {
        if (p.monsters[ai]) { p.monsters[ai].atkBoost = (p.monsters[ai].atkBoost || 0) + amt; }
      }
      log(state, 'كل وحوشك +' + amt + ' هجوم', 'buff');
    } else if (b.kind === 'freeze' || b.kind === 'drown') {
      for (var fi = 0; fi < state.players[foe].monsters.length; fi++) {
        var fm = state.players[foe].monsters[fi];
        if (fm && !immuneTo(cardOf(fm), 'trap')) { fm.atkBoost = (fm.atkBoost || 0) - amt; }
      }
      log(state, 'كل وحوش الخصم -' + amt + ' هجوم', 'buff');
    } else if (b.kind === 'vacuum') {
      for (var vi = 0; vi < state.players[foe].monsters.length; vi++) {
        var vm = state.players[foe].monsters[vi];
        if (vm && !immuneTo(cardOf(vm), 'trap')) { vm.defBoost = (vm.defBoost || 0) - defOf(vm); }
      }
      log(state, 'انعدام: دفاع الخصم بقى صفر', 'buff');
    } else if (b.kind === 'revive') {
      reviveStrongest(state, side);
    } else if (b.kind === 'muster') {
      var times = b.count || 1;
      for (var mI = 0; mI < times; mI++) { firePassive(state, side, 'death', { cardId: c.id, uid: 'burst' }); }
    } else if (b.kind === 'rebirth') {
      var rb = p.grave.filter(function (x) { var cc = cardOf(x); return cc && cc.type === 'monster' && !cc.token; });
      if (rb.length) {
        var ridx = p.grave.indexOf(rb[0]);
        var rcard = p.grave.splice(ridx, 1)[0];
        rcard.atkBoost = 0; rcard.defBoost = 0; rcard.faceDown = false;
        p.hand.push(rcard);
        log(state, 'بعث: ' + cardOf(rcard).name + ' رجع لإيدك', 'draw');
      }
    } else if (b.kind === 'scorch') {
      damageLp(state, foe, amt || 500);
      for (var ci = 0; ci < state.players[foe].monsters.length; ci++) {
        var cm = state.players[foe].monsters[ci];
        if (cm && !immuneTo(cardOf(cm), 'trap')) { cm.defBoost = (cm.defBoost || 0) - 200; }
      }
      log(state, 'حرق: ' + (amt || 500) + ' ضرر ودفاعهم نزل', 'damage');
    } else if (b.kind === 'gravity') {
      var heaviest = -1, heavyAtk = -1;
      for (var hi = 0; hi < state.players[foe].monsters.length; hi++) {
        var hm = state.players[foe].monsters[hi];
        if (hm && !immuneTo(cardOf(hm), 'trap') && atkOf(hm) > heavyAtk) { heavyAtk = atkOf(hm); heaviest = hi; }
      }
      if (heaviest >= 0) {
        var gm = state.players[foe].monsters[heaviest];
        gm.pos = 'def';
        gm.faceDown = false;
        log(state, 'جاذبية: أقوى وحش للخصم اتجبر يدافع', 'buff');
      }
    } else if (b.kind === 'undertow') {
      var deepest = -1, deepAtk = -1;
      for (var ui = 0; ui < state.players[foe].monsters.length; ui++) {
        var um = state.players[foe].monsters[ui];
        if (um && !immuneTo(cardOf(um), 'trap') && atkOf(um) > deepAtk) { deepAtk = atkOf(um); deepest = ui; }
      }
      if (deepest >= 0) {
        var tm = state.players[foe].monsters[deepest];
        var half = Math.floor(atkOf(tm) / 2);
        tm.atkBoost = (tm.atkBoost || 0) - half;
        log(state, 'تيار: أقوى وحش للخصم خسر ' + half + ' هجوم', 'buff');
      }
    } else if (b.kind === 'volley') {
      var shots = p.monsters.filter(function (x) { return !!x; }).length;
      var dmgV = shots * (amt || 200);
      if (dmgV > 0) { damageLp(state, foe, dmgV); log(state, 'وابل: ' + dmgV + ' ضرر', 'damage'); }
    } else if (b.kind === 'stun') {
      var worst = -1, worstAtk = -1;
      for (var si = 0; si < state.players[foe].monsters.length; si++) {
        var sm = state.players[foe].monsters[si];
        if (sm && !immuneTo(cardOf(sm), 'trap') && atkOf(sm) > worstAtk) { worstAtk = atkOf(sm); worst = si; }
      }
      if (worst >= 0) {
        state.players[foe].monsters[worst].stunned = true;
        log(state, 'تجميد: أقوى وحش للخصم مش هيهجم دوره الجاي', 'buff');
      }
    } else if (b.kind === 'guard') {
      for (var gi = 0; gi < p.monsters.length; gi++) {
        if (p.monsters[gi]) { p.monsters[gi].defBoost = (p.monsters[gi].defBoost || 0) + amt; }
      }
      log(state, 'كل وحوشك +' + amt + ' دفاع', 'buff');
    } else if (b.kind === 'returnToHand') {
      var bounce = -1, bounceAtk = -1;
      for (var bi = 0; bi < state.players[foe].monsters.length; bi++) {
        var bm = state.players[foe].monsters[bi];
        if (bm && !immuneTo(cardOf(bm), 'trap') && atkOf(bm) > bounceAtk) { bounceAtk = atkOf(bm); bounce = bi; }
      }
      if (bounce >= 0) {
        var moved = state.players[foe].monsters[bounce];
        state.players[foe].monsters[bounce] = null;
        moved.faceDown = false; moved.pos = 'atk'; moved.attacked = false;
        moved.atkBoost = 0; moved.defBoost = 0;
        state.players[foe].hand.push(moved);
        log(state, 'أقوى وحش للخصم رجع لإيده', 'bounce');
      }
    } else if (b.kind === 'judgement') {
      for (var ji = 0; ji < state.players[foe].monsters.length; ji++) {
        var jm = state.players[foe].monsters[ji];
        if (!jm) { continue; }
        if (immuneTo(cardOf(jm), 'trap')) { log(state, 'محصّن ضد الفخاخ: ' + cardOf(jm).name, 'trap'); continue; }
        toGrave(state, foe, jm, 'monsters', ji);
      }
      log(state, 'حكم: كل وحوش الخصم اتدمرت', 'destroy');
    } else if (b.kind === 'discipline') {
      var aloneCount = p.monsters.filter(function (x) { return !!x; }).length;
      if (aloneCount === 1) {
        for (var di = 0; di < p.monsters.length; di++) {
          if (p.monsters[di]) { p.monsters[di].atkBoost = (p.monsters[di].atkBoost || 0) + amt; }
        }
        log(state, 'انضباط: +' + amt + ' هجوم', 'buff');
      }
    } else if (b.kind === 'doubleStrike') {
      state.extraAttack = state.extraAttack || {};
      state.extraAttack[side] = true;
      log(state, 'سرعة: وحوشك تهجم مرتين الدور ده', 'buff');
    } else if (b.kind === 'spawn' && b.token && freeMonsterZone(p) >= 0) {
      var si = newInst(state, b.token);
      si.pos = 'def'; si.faceDown = false; si.summonedTurn = state.turn;
      p.monsters[freeMonsterZone(p)] = si;
      log(state, 'تكاثر', 'summon');
    }
    return state;
  }

  function resolveEffect(state, side, c, target, played) {
    var e = c.effect || {};
    var foe = other(side);
    if (!condOk(state, side, e)) {
      log(state, 'شرط ' + c.name + ' مش متحقق', 'trap');
      return state;
    }
    if (e.kind === 'fusion') {
      return resolveFusion(state, side, c);
    }
    if (e.kind === 'banish' && target) {
      var bl = findInst(state, target);
      if (bl && bl.side === foe && bl.zone === 'monsters') {
        if (immuneTo(cardOf(bl.inst), c.type)) {
          log(state, 'محصّن: ' + cardOf(bl.inst).name, 'trap');
          return state;
        }
        var pFoe = state.players[foe];
        pFoe.monsters[bl.index] = null;
        bl.inst.faceDown = false;
        bl.inst.pos = 'atk';
        bl.inst.atkBoost = 0;
        bl.inst.defBoost = 0;
        if (!pFoe.banished) { pFoe.banished = []; }
        pFoe.banished.push(bl.inst);
        log(state, 'اتنفى نهائياً: ' + cardOf(bl.inst).name, 'banish');
        event(state, { kind: 'banish', side: foe, uid: bl.inst.uid });
      }
      return state;
    }
    if (e.kind === 'trapLock') {
      state.lock = state.lock || { p1: { spell: 0, trap: 0 }, p2: { spell: 0, trap: 0 } };
      state.lock[foe].trap = 1;
      log(state, 'الخصم مش هيفعّل فخاخ دوره الجاي', 'trap');
      return state;
    }
    if (e.kind === 'destroyMonster' && target) {
      var tl = findInst(state, target);
      if (tl && tl.side === foe && tl.zone === 'monsters' && immuneTo(cardOf(tl.inst), c.type)) {
        log(state, 'محصّن ضد ' + (c.type === 'spell' ? 'التعاويذ' : 'الفخاخ') + ': ' + cardOf(tl.inst).name, 'trap');
        return state;
      }
      if (tl && tl.side === foe && tl.zone === 'monsters') {
        toGrave(state, tl.side, tl.inst, 'monsters', tl.index);
        log(state, 'تدمير ' + cardOf(tl.inst).name, 'destroy');
        event(state, { kind: 'destroy', side: foe, uid: tl.inst.uid });
      }
    } else if (e.kind === 'damage') {
      damageLp(state, foe, e.amount || 0);
      log(state, 'ضرر ' + (e.amount || 0) + ' على الخصم', 'damage');
    } else if (e.kind === 'buffAtk' && target) {
      var al = findInst(state, target);
      if (al && al.side === side && al.zone === 'monsters') {
        al.inst.atkBoost = (al.inst.atkBoost || 0) + (e.amount || 0);
        log(state, '+' + (e.amount || 0) + ' هجوم حتى نهاية الدور', 'buff');
      }
    } else if (e.kind === 'buffDef' && target) {
      var dl = findInst(state, target);
      if (dl && dl.side === side && dl.zone === 'monsters') {
        dl.inst.defBoost = (dl.inst.defBoost || 0) + (e.amount || 0);
        log(state, '+' + (e.amount || 0) + ' دفاع حتى نهاية الدور', 'buff');
      }
    } else if (e.kind === 'draw') {
      drawCards(state, side, e.amount || 1);
      log(state, 'سحب ' + (e.amount || 1) + ' كارت', 'draw');
    } else if (e.kind === 'heal') {
      healLp(state, side, e.amount || 0);
      log(state, 'استرجع ' + (e.amount || 0) + ' نقطة حياة', 'heal');
    } else if (e.kind === 'armor') {
      /* a shield on the player: battle damage aimed at him is cut by N */
      var pArm = state.players[side];
      pArm.armorBoost = (pArm.armorBoost || 0) + (e.amount || 0);
      /* it has to survive this turn and the opponent's next turn, so the
         shield expires at the end of turn+1, not at the end of this one */
      pArm.armorUntilTurn = Math.max(pArm.armorUntilTurn || 0, state.turn + 1);
      log(state, 'تصفيح: ضرر القتال عليك ينزل بـ' + (e.amount || 0) + ' لحد نهاية دور الخصم الجاي', 'buff');
    } else if (e.kind === 'weakenAll') {
      weakenSide(state, foe, e.amount || 0, c.type);
      log(state, 'كل مخلوقات الخصم خسرت ' + (e.amount || 0) + ' هجوم', 'buff');
    } else if (e.kind === 'specialSummon') {
      specialSummonTokens(state, side, e);
    } else if (e.kind === 'destroySpellTrap' && target) {
      var sl = findInst(state, target);
      if (sl && sl.side === foe && sl.zone === 'spells') {
        toGrave(state, sl.side, sl.inst, 'spells', sl.index);
        log(state, 'تدمير تعويذة/فخ للخصم', 'destroy');
      }
    } else if (e.kind === 'burst' && e.targeted && target) {
      var tl2 = findInst(state, target);
      if (tl2 && tl2.side === foe && tl2.zone === 'monsters') {
        var cut2 = (c.burst && c.burst.amount) || 0;
        tl2.inst.atkBoost = (tl2.inst.atkBoost || 0) - cut2;
        log(state, 'مخلوق الخصم خسر ' + cut2 + ' هجوم', 'buff');
      }
    } else if (e.kind === 'burst') {
      applyBurst(state, side, c);
    } else if (e.kind === 'destroyAllMonsters') {
      var wiped = 0;
      for (var mi = 0; mi < state.players[foe].monsters.length; mi++) {
        var dm = state.players[foe].monsters[mi];
        if (!dm) { continue; }
        toGrave(state, foe, dm, 'monsters', mi);
        event(state, { kind: 'destroy', side: foe, uid: dm.uid });
        wiped += 1;
      }
      if (wiped) { log(state, 'كل مخلوقات الخصم اتدمرت', 'destroy'); }
    } else if (e.kind === 'returnToHand' && target) {
      var hl = findInst(state, target);
      if (hl && hl.side === foe && hl.zone === 'monsters') {
        var back = hl.inst;
        state.players[hl.side].monsters[hl.index] = null;
        back.faceDown = false;
        back.pos = 'atk';
        back.attacked = false;
        back.atkBoost = 0;
        back.defBoost = 0;
        state.players[hl.side].hand.push(back);
        log(state, 'المخلوق رجع لإيد الخصم', 'bounce');
        event(state, { kind: 'bounce', side: hl.side, uid: back.uid });
      }
    } else if (e.kind === 'reviveFromGrave') {
      reviveStrongest(state, side);
    } else if (e.kind === 'negateAttackDestroy' && played && played.uid) {
      /* handled by the trap chain */
    }
    return state;
  }

  /* the strongest monster in your grave comes back in attack position */
  function reviveStrongest(state, side) {
    var p = state.players[side];
    var best = -1, bestAtk = -1;
    for (var i = 0; i < p.grave.length; i++) {
      var c = cardOf(p.grave[i]);
      if (!c || c.type !== 'monster' || c.token) { continue; }
      if ((c.atk || 0) > bestAtk) { bestAtk = c.atk || 0; best = i; }
    }
    if (best < 0) { log(state, 'مفيش مخلوق في المقبرة', 'summon'); return; }
    var zone = freeMonsterZone(p);
    if (zone < 0) { log(state, 'الملعب مليان', 'summon'); return; }
    var inst = p.grave.splice(best, 1)[0];
    inst.pos = 'atk';
    inst.faceDown = false;
    inst.attacked = false;
    inst.summonedTurn = state.turn;
    inst.atkBoost = 0;
    inst.defBoost = 0;
    p.monsters[zone] = inst;
    log(state, 'رجع من المقبرة: ' + cardOf(inst).name, 'summon', { uid: inst.uid });
    event(state, { kind: 'summon', side: side, uid: inst.uid });
  }

  /* ---------------- fusion ----------------
     A fusion spell names two materials and the monster it makes. A material
     counts wherever its owner controls it - on his side of the field or in his
     hand - and the fusion monster is taken from the deck or the hand. If any
     piece is missing the card is not offered as a move at all, so it can never
     be played for nothing. */
  function fusionParts(state, side, c) {
    var e = c.effect || {};
    if (e.kind !== 'fusion') { return null; }
    var p = state.players[side];
    var need = Array.isArray(e.materials) ? e.materials.slice() : [];
    var resultId = e.result;
    if (need.length !== 2 || !resultId) {
      /* generic fusion spell (materials {set,count:2}, result null):
         the bridge finds a hand/field pair matching a fusion recipe */
      var b = bridge();
      var generic = b && b.genericFusionParts(state, side, c, cardOf);
      if (!generic) { return null; }
      need = generic.materials.slice();
      resultId = generic.result;
    }
    var found = [];
    for (var n = 0; n < need.length; n++) {
      var hit = null;
      for (var i = 0; i < p.monsters.length; i++) {
        var m = p.monsters[i];
        if (m && m.cardId === need[n]) { hit = { cardId: need[n], from: 'field', uid: m.uid, index: i }; break; }
      }
      if (!hit) {
        for (var h = 0; h < p.hand.length; h++) {
          if (p.hand[h] && p.hand[h].cardId === need[n]) { hit = { cardId: need[n], from: 'hand', uid: p.hand[h].uid, index: h }; break; }
        }
      }
      if (!hit) { return null; }
      found.push(hit);
    }
    var freed = 0;
    for (var f = 0; f < found.length; f++) { if (found[f].from === 'field') { freed += 1; } }
    if (freeMonsterZone(p) + freed <= 0) { return null; }
    var resultFrom = null;
    if (p.deck.indexOf(resultId) >= 0) { resultFrom = 'deck'; }
    else {
      for (var k = 0; k < p.hand.length; k++) {
        if (p.hand[k] && p.hand[k].cardId === resultId) { resultFrom = 'hand'; break; }
      }
    }
    if (!resultFrom) { return null; }
    return { parts: found, result: resultId, resultFrom: resultFrom };
  }

  function resolveFusion(state, side, c) {
    var fp = fusionParts(state, side, c);
    if (!fp) { return state; }
    var p = state.players[side];
    /* the materials leave wherever they were, newest first so indexes hold */
    var byIndex = fp.parts.slice().sort(function (a, b) { return b.index - a.index; });
    for (var i = 0; i < byIndex.length; i++) {
      var part = byIndex[i];
      if (part.from === 'field') {
        var ml = findInst(state, part.uid);
        if (ml && ml.zone === 'monsters') {
          toGrave(state, side, ml.inst, 'monsters', ml.index);
          log(state, 'مادة الانصهار: ' + cardOf(ml.inst).name, 'tribute');
        }
      } else {
        for (var h = 0; h < p.hand.length; h++) {
          if (p.hand[h] && p.hand[h].uid === part.uid) {
            var used = p.hand.splice(h, 1)[0];
            used.faceDown = false;
            p.grave.push(used);
            log(state, 'مادة الانصهار: ' + cardOf(used).name, 'tribute');
            break;
          }
        }
      }
    }
    var resultId = fp.result;
    if (fp.resultFrom === 'deck') {
      var di = p.deck.indexOf(resultId);
      if (di < 0) { return state; }
      p.deck.splice(di, 1);
    } else {
      var removed = false;
      for (var k2 = 0; k2 < p.hand.length; k2++) {
        if (p.hand[k2] && p.hand[k2].cardId === resultId) { p.hand.splice(k2, 1); removed = true; break; }
      }
      if (!removed) { return state; }
    }
    var zone = freeMonsterZone(p);
    if (zone < 0) {
      /* the field filled up while resolving: the card still goes to the grave,
         which is why this case is also kept out of the legal moves */
      log(state, 'مفيش مكان للمخلوق المندمج', 'summon');
      return state;
    }
    var inst = newInst(state, resultId);
    if (!inst) { return state; }
    inst.pos = 'atk';
    inst.faceDown = false;
    inst.summonedTurn = state.turn;
    p.monsters[zone] = inst;
    log(state, 'انصهر: ' + cardOf(inst).name, 'summon', { uid: inst.uid });
    event(state, { kind: 'summon', side: side, uid: inst.uid });
    return state;
  }

  /* ---------------- traps ---------------- */
  function checkTrapTrigger(state, side, trigger, ctx) {
    /* a trap lock covers the response window, not only activating by hand */
    if (state.lockActive && state.lockActive[side] && state.lockActive[side].trap) { return false; }
    var p = state.players[side];
    for (var i = 0; i < p.spells.length; i++) {
      var s = p.spells[i];
      if (!s || !s.faceDown) { continue; }
      var c = cardOf(s);
      if (c.type !== 'trap') { continue; }
      var e = c.effect || {};
      if (e.trigger !== trigger) { continue; }
      if (s.turnSet >= state.turn) { continue; }
      state.pending = { side: side, uid: s.uid, zone: i, trigger: trigger, ctx: ctx };
      log(state, 'فرصة لتفعيل فخ', 'trap');
      return true;
    }
    return false;
  }

  /* a set quick-play spell answers on the opponent's turn (owner ruling:
     quick-play fusion is playable then, like any quick-play). Same pending
     window as traps; the held action resumes in doResolvePending. */
  function checkQuickTrigger(state, side, trigger, ctx) {
    if (!bridge()) { return false; }
    if (state.lockActive && state.lockActive[side] && state.lockActive[side].spell) { return false; }
    var p = state.players[side];
    for (var i = 0; i < p.spells.length; i++) {
      var s = p.spells[i];
      if (!s || !s.faceDown) { continue; }
      var c = cardOf(s);
      if (c.type !== 'spell' || subOf(c) !== 'quick' || !c.programId) { continue; }
      if ((c.effect || {}).kind === 'fusion' && !fusionParts(state, side, c)) { continue; }
      state.pending = { side: side, uid: s.uid, zone: i, trigger: trigger, kind: 'quick', ctx: ctx };
      log(state, 'فرصة لتفعيل تعويذة سريعة', 'trap');
      return true;
    }
    return false;
  }

  /* the spell that was waiting on a trap window finally happens, unless the
     trap that answered it was a negation */
  function finishHeldSpell(state, ctx, negated) {
    if (!ctx || !ctx.spellPlayed) { return; }
    var side = ctx.side;
    var played = ctx.spellPlayed;
    var c = CARDS[played.cardId] || {};
    if (negated) {
      log(state, 'التعويذة اتلغت: ' + (c.name || ''), 'trap');
      state.players[side].grave.push(played);
    } else if (!resolveProgramCard(state, side, c, ctx.spellTarget)) {
      resolveEffect(state, side, c, ctx.spellTarget, played);
      state.players[side].grave.push(played);
    }
  }

  function doResolvePending(state, action) {
    var pend = state.pending;
    if (!pend) { return state; }
    state.pending = null;
    if (pend.kind === 'quick') {
      var qp = state.players[pend.side];
      var qInst = qp.spells[pend.zone];
      if (action.activate && qInst) {
        var qc = cardOf(qInst);
        log(state, 'فعّل التعويذة السريعة: ' + qc.name, 'activate');
        event(state, { kind: 'activate', side: pend.side, cardId: qc.id });
        resolveProgramCard(state, pend.side, qc, null);
      }
      finishHeldSpell(state, pend.ctx, false);
      if (pend.ctx && pend.ctx.type === 'attack') { resolveAttack(state, pend.ctx); }
      return state;
    }
    var p = state.players[pend.side];
    var trapInst = p.spells[pend.zone];
    if (!action.activate || !trapInst) {
      finishHeldSpell(state, pend.ctx, false);
      if (pend.ctx && pend.ctx.type === 'attack') { resolveAttack(state, pend.ctx); }
      return state;
    }
    var c = cardOf(trapInst);
    var e = c.effect || {};
    if (!condOk(state, pend.side, e)) {
      /* the trap's condition is not met: it stays set and the attack goes through */
      log(state, 'الفخ مش جاهز: ' + c.name, 'trap');
      finishHeldSpell(state, pend.ctx, false);
      if (pend.ctx && pend.ctx.type === 'attack') { resolveAttack(state, pend.ctx); }
      return state;
    }
    p.spells[pend.zone] = null;
    var used = cloneInst(trapInst);
    used.faceDown = false;
    log(state, 'فعّل الفخ: ' + c.name, 'activate');
    event(state, { kind: 'activate', side: pend.side, cardId: c.id });

    var ctx = pend.ctx || {};
    if (e.kind === 'negateAttackDestroy') {
      var al = findInst(state, ctx.attacker);
      if (al) {
        toGrave(state, al.side, al.inst, 'monsters', al.index);
        log(state, 'الهجوم اتلغى و' + cardOf(al.inst).name + ' اتدمر', 'destroy');
        event(state, { kind: 'destroy', side: al.side, uid: al.inst.uid });
      }
      p.grave.push(used);
      return state;                      // the attack is cancelled
    }
    if (e.kind === 'damage') {
      damageLp(state, other(pend.side), e.amount || 0);
      log(state, 'الفخ عمل ' + (e.amount || 0) + ' ضرر', 'damage');
    } else if (e.kind === 'draw') {
      drawCards(state, pend.side, e.amount || 1);
      log(state, 'الفخ سحب ' + (e.amount || 1) + ' كارت', 'draw');
    } else if (e.kind === 'destroySummon' && ctx.summonedUid) {
      var sl = findInst(state, ctx.summonedUid);
      if (sl) {
        toGrave(state, sl.side, sl.inst, 'monsters', sl.index);
        log(state, 'المخلوق المستدعى اتدمر', 'destroy');
        event(state, { kind: 'destroy', side: sl.side, uid: sl.inst.uid });
      }
    } else if (e.kind === 'burst') {
      applyBurst(state, pend.side, c);
    } else if (e.kind === 'reflect' && ctx.attacker) {
      var rl = findInst(state, ctx.attacker);
      if (rl) {
        var back = atkOf(rl.inst);
        damageLp(state, other(pend.side), back);
        log(state, 'الفخ رد ' + back + ' ضرر على الخصم', 'damage');
      }
    } else if (e.kind === 'negateSpell') {
      log(state, 'التعويذة اتلغت', 'trap');
    } else if ((e.kind === 'spellLock' || e.kind === 'negateMonsterEffect') && e.kind === 'spellLock') {
      /* handled below, next to the spell that was waiting on it */
    } else if ((e.kind === 'negateEffect' || e.kind === 'negateMonsterEffect') && ctx.summonedUid) {
      var nl = findInst(state, ctx.summonedUid);
      if (nl && !immuneTo(cardOf(nl.inst), 'trap')) {
        nl.inst.silenced = true;
        nl.inst.scaleBoost = 0;
        nl.inst.auraBoost = 0;
        log(state, 'تأثيرات ' + cardOf(nl.inst).name + ' اتلغت', 'trap');
      }
    }
    if (e.kind === 'spellLock' && ctx && ctx.side) {
      state.lock = state.lock || { p1: { spell: 0, trap: 0 }, p2: { spell: 0, trap: 0 } };
      state.lock[ctx.side].spell = 1;
      log(state, 'الخصم مش هيفعّل تعاويذ دوره الجاي', 'trap');
    }
    p.grave.push(used);
    finishHeldSpell(state, ctx, e.kind === 'negateSpell' || e.kind === 'spellLock');
    if (ctx.type === 'attack') { resolveAttack(state, ctx); }
    return state;
  }

  /* ---------------- battle ---------------- */
  function doAttack(state, action) {
    var side = state.active;
    var p = state.players[side];
    if (state.turn <= 1) { return state; }
    var al = findInst(state, action.attacker);
    if (!al || al.side !== side || al.zone !== 'monsters') { return state; }
    if (al.inst.faceDown || al.inst.pos !== 'atk') { return state; }
    /* the same allowance legalActions offers: one attack, or two for a
       double-strike monster, plus one more when a card grants it */
    var dPas = passiveOf(al.inst);
    var allowed = (dPas && dPas.kind === 'doubleStrike') ? 2 : 1;
    if (state.extraAttack && state.extraAttack[side]) { allowed += 1; }
    if ((al.inst.attackCount || 0) >= allowed) { return state; }
    var ctx = { type: 'attack', attacker: action.attacker, target: action.target || null, side: side };
    if (checkTrapTrigger(state, other(side), 'attack', ctx)) { return state; }
    if (checkQuickTrigger(state, other(side), 'attack', ctx)) { return state; }
    emitProgram(state, 'attack_declare', side);
    if (!findInst(state, action.attacker)) { return state; }
    resolveAttack(state, ctx);
    return state;
  }

  function resolveAttack(state, ctx) {
    var beforeDefender = ctx && ctx.target ? findInst(state, ctx.target) : null;
    var dPasPre = beforeDefender ? passiveOf(beforeDefender.inst) : null;
    resolveAttackInner(state, ctx);
    /* a defender that punishes attackers takes the attacker with it */
    if (dPasPre && dPasPre.kind === 'defendDestroy' && !state.winner) {
      var al2 = ctx && ctx.attacker ? findInst(state, ctx.attacker) : null;
      if (al2 && al2.zone === 'monsters') {
        var attCard = cardOf(al2.inst);
        if (!attCard.battleProof) {
          toGrave(state, al2.side, al2.inst, 'monsters', al2.index);
          log(state, 'الدفاع دمّر المهاجم: ' + (attCard.name || ''), 'destroy');
          event(state, { kind: 'destroy', side: al2.side, uid: al2.inst.uid });
        }
      }
    }
    return state;
  }

  function resolveAttackInner(state, ctx) {
    var side = ctx.side;
    var p = state.players[side];
    var foe = other(side);
    var al = findInst(state, ctx.attacker);
    if (!al || al.side !== side || al.zone !== 'monsters') { return; }
    var attacker = al.inst;
    attacker.attacked = true;
    attacker.attackCount = (attacker.attackCount || 0) + 1;
    var burnPas = passiveOf(attacker);
    if (burnPas && burnPas.kind === 'burn') {
      damageLp(state, foe, burnPas.amount || 0);
      log(state, 'نفس ناري: ' + (burnPas.amount || 0) + ' ضرر', 'damage');
    }
    var aCard = cardOf(attacker);
    var aAtk = atkOf(attacker);
    var aPas = passiveOf(attacker);
    if (aPas && aPas.kind === 'discipline') {
      var aloneNow = p.monsters.filter(function (x) { return !!x; }).length;
      if (aloneNow === 1) { aAtk += (aPas.amount || 0); log(state, 'انضباط: +' + (aPas.amount || 0) + ' هجوم', 'buff'); }
    }
    if (aPas && aPas.kind === 'formation') {
      var mineCount = p.monsters.filter(function (x) { return !!x; }).length;
      if (mineCount >= 3) { aAtk += (aPas.amount || 0); log(state, 'حشد: +' + (aPas.amount || 0) + ' هجوم', 'buff'); }
    }

    if (!ctx.target) {
      // direct attack
      battleDamage(state, foe, aAtk);
      log(state, 'هجوم مباشر بـ' + aAtk, 'battle', { aUid: attacker.uid, tUid: null, direct: true, damage: aAtk });
      event(state, { kind: 'battle', direct: true, side: side, aUid: attacker.uid, tUid: null, damage: aAtk });
      return;
    }
    var tl = findInst(state, ctx.target);
    if (!tl || tl.side !== foe || tl.zone !== 'monsters') { return; }
    var defender = tl.inst;
    var dCard = cardOf(defender);
    var dPas = passiveOf(defender);
    if (aPas && aPas.kind === 'vacuum' && (defender.pos === 'def' || defender.faceDown)) {
      defender.faceDown = false;
      defender.defBoost = -defOf(defender);
      log(state, 'انعدام: الدفاع اتحسب صفر', 'battle');
    }
    if (dPas && dPas.kind === 'freeze' && !defender.faceDown) {
      attacker.atkBoost = (attacker.atkBoost || 0) - (dPas.amount || 0);
      log(state, 'تجميد: المهاجم خسر ' + (dPas.amount || 0) + ' هجوم', 'buff');
    }
    if (dPas && dPas.kind === 'drown' && !defender.faceDown) {
      var drownLoss = Math.floor(atkOf(attacker) / 2);
      attacker.atkBoost = (attacker.atkBoost || 0) - drownLoss;
      log(state, 'غرق: المهاجم خسر ' + drownLoss + ' هجوم', 'buff');
    }
    /* armour counts for the whole battle, even for a defender that the same
       blow destroys, so it is measured before anything leaves the field */
    var foeArmor = armorOf(state, foe);
    var myArmor = armorOf(state, side);

    if (defender.pos === 'def' || defender.faceDown) {
      var dDef = defOf(defender);
      if (defender.faceDown) { defender.faceDown = false; }   // flipped face-up when attacked
      if (aAtk > dDef) {
        var pierce = !!(aCard.keywords && aCard.keywords.indexOf('pierce') >= 0);
        if (dCard.battleProof) {
          log(state, 'مش بيتدمر بالمعركة: ' + dCard.name, 'battle');
        } else {
          toGrave(state, foe, defender, 'monsters', tl.index);
          log(state, 'المدافع اتدمر', 'destroy', { uid: defender.uid, side: foe });
          event(state, { kind: 'destroy', side: foe, uid: defender.uid });
        }
        if (pierce) {
          battleDamage(state, foe, aAtk - dDef, foeArmor);
          log(state, 'اختراق: ' + (aAtk - dDef) + ' ضرر', 'battle');
        }
      } else if (aAtk < dDef) {
        battleDamage(state, side, dDef - aAtk, myArmor);
        log(state, 'الهجوم ارتد: ' + (dDef - aAtk) + ' ضرر', 'battle', { aUid: attacker.uid, tUid: defender.uid, damage: dDef - aAtk });
      } else {
        log(state, 'تعادل — مفيش ضرر', 'battle');
      }
      event(state, { kind: 'battle', side: side, aUid: attacker.uid, tUid: defender.uid, aAtk: aAtk, dDef: dDef, damage: aAtk > dDef ? 0 : 0 });
      return;
    }

    var dAtk = atkOf(defender);
    if (aAtk === dAtk) {
      toGrave(state, side, attacker, 'monsters', al.index);
      toGrave(state, foe, defender, 'monsters', tl.index);
      log(state, 'تعادل — الاتنين اتدمرروا', 'battle', { aUid: attacker.uid, tUid: defender.uid, damage: 0, both: true });
      event(state, { kind: 'battle', side: side, aUid: attacker.uid, tUid: defender.uid, aAtk: aAtk, dAtk: dAtk, damage: 0, both: true });
      return;
    }
    if (aAtk > dAtk) {
      toGrave(state, foe, defender, 'monsters', tl.index);
      battleDamage(state, foe, aAtk - dAtk, foeArmor);
      log(state, 'المدافع اتدمر و' + (aAtk - dAtk) + ' ضرر', 'battle', { aUid: attacker.uid, tUid: defender.uid, damage: aAtk - dAtk, killed: 't' });
      event(state, { kind: 'battle', side: side, aUid: attacker.uid, tUid: defender.uid, aAtk: aAtk, dAtk: dAtk, damage: aAtk - dAtk, killed: 't' });
    } else {
      toGrave(state, side, attacker, 'monsters', al.index);
      battleDamage(state, side, dAtk - aAtk, myArmor);
      log(state, 'المهاجم اتدمر و' + (dAtk - aAtk) + ' ضرر عليك', 'battle', { aUid: attacker.uid, tUid: defender.uid, damage: dAtk - aAtk, killed: 'a' });
      event(state, { kind: 'battle', side: side, aUid: attacker.uid, tUid: defender.uid, aAtk: aAtk, dAtk: dAtk, damage: dAtk - aAtk, killed: 'a' });
    }
  }

  function doChangePos(state, action) {
    var side = state.active;
    var loc = findInst(state, action.uid);
    if (!loc || loc.side !== side || loc.zone !== 'monsters') { return state; }
    var inst = loc.inst;
    if (inst.posChanged || inst.summonedTurn === state.turn) { return state; }
    if (inst.faceDown) {
      /* flip summon: turn it face up, in the position the player picked */
      inst.faceDown = false;
      inst.pos = action.to === 'def' ? 'def' : 'atk';
      inst.posChanged = true;
      log(state, 'قلب ' + cardOf(inst).name + ' لـ' + (inst.pos === 'atk' ? 'هجوم' : 'دفاع'), 'pos');
      return state;
    }
    inst.pos = inst.pos === 'atk' ? 'def' : 'atk';
    inst.posChanged = true;
    log(state, 'غيّر وضع ' + cardOf(inst).name + ' لـ' + (inst.pos === 'atk' ? 'هجوم' : 'دفاع'), 'pos');
    return state;
  }

  function doNextPhase(state) {
    var i = PHASES.indexOf(state.phase);
    if (state.phase === 'main1') { state.phase = 'battle'; log(state, 'مرحلة القتال', 'phase'); return state; }
    if (state.phase === 'battle') { state.phase = 'main2'; log(state, 'المرحلة الرئيسية ٢', 'phase'); return state; }
    if (state.phase === 'main2') { return endTurn(state); }
    return state;
  }

  function endTurn(state) {
    var p = state.players[state.active];
    // temporary boosts wear off at the end of the turn
    p.monsters.forEach(function (m) {
      if (!m) { return; }
      m.atkBoost = 0; m.defBoost = 0;
      /* a monster that sat out this turn because it was frozen thaws now */
      if (m.stunnedThisTurn) { m.stunned = false; m.stunnedThisTurn = false; }
    });
    /* armour runs out at the end of the turn it names, whichever side's
       turn that is */
    ['p1', 'p2'].forEach(function (sd) {
      var pl = state.players[sd];
      if (pl.armorBoost && state.turn >= (pl.armorUntilTurn || 0)) {
        pl.armorBoost = 0;
        pl.armorUntilTurn = 0;
      }
    });
    state.phase = 'end';
    log(state, 'نهاية الدور', 'phase');
    emitProgram(state, 'end_phase', state.active);
    if (!state.winner) { beginTurn(state, other(state.active)); }
    return state;
  }

  function sameAction(a, b) {
    if (!a || !b || a.type !== b.type) { return false; }
    if (a.uid !== b.uid) { return false; }
    if (a.type === 'summon') {
      return !!a.faceDown === !!b.faceDown &&
        (a.tributes || []).slice().sort().join(',') === (b.tributes || []).slice().sort().join(',');
    }
    if (a.type === 'attack') { return a.attacker === b.attacker && a.target === b.target; }
    if (a.type === 'activate') { return (a.target || null) === (b.target || null); }
    return true;
  }

  function applyAction(state0, action) {
    var state = cloneState(state0);
    refreshScales(state);
    refreshAuras(state);
    var out = applyActionInner(state, action);
    if (out && out.players) { refreshScales(out); refreshAuras(out); }
    return out;
  }

  function applyActionInner(state, action) {
    if (!action || state.winner) { return state; }
    if (action.type === 'resolvePending') { return doResolvePending(state, action); }
    if (state.pending) { return state; }
    var legal = legalActions(state);
    var ok = legal.some(function (a) { return sameAction(a, action); });
    if (!ok) { return state; }
    switch (action.type) {
      case 'summon': return doSummon(state, action);
      case 'set': return doSet(state, action);
      case 'activate': return doActivate(state, action);
      case 'attack': return doAttack(state, action);
      case 'changePos': return doChangePos(state, action);
      case 'nextPhase': return doNextPhase(state);
      default: return state;
    }
  }

  function validateDeck(deckIds) {
    var errs = [];
    if (!deckIds || deckIds.length < DECK_MIN || deckIds.length > DECK_MAX) {
      errs.push('المجموعة لازم تكون بين ' + DECK_MIN + ' و' + DECK_MAX + ' كارت، وعندك ' + ((deckIds && deckIds.length) || 0));
    }
    var counts = {};
    (deckIds || []).forEach(function (id) {
      if (!CARDS[id]) { errs.push('كارت مش معروف: ' + id); return; }
      if (CARDS[id].token) { errs.push('كارت الرموز مش بيتحط في الديك: ' + id); return; }
      counts[id] = (counts[id] || 0) + 1;
    });
    for (var k in counts) { if (counts[k] > MAX_COPIES) { errs.push('أكتر من ' + MAX_COPIES + ' نسخ من ' + k); } }
    return errs;
  }

  return {
    START_LP: START_LP, ZONES: ZONES, DECK_SIZE: DECK_SIZE, DECK_MIN: DECK_MIN, DECK_MAX: DECK_MAX, MAX_COPIES: MAX_COPIES,
    PHASES: PHASES, tributesNeeded: tributesNeeded,
    setCardPool: setCardPool, card: card, allCards: allCards, other: other,
    createGame: createGame, legalActions: legalActions, applyAction: applyAction,
    validateDeck: validateDeck, cloneState: cloneState,
    atkOf: atkOf, defOf: defOf, cardOf: cardOf, findInst: findInst,
    immuneTo: immuneTo, refreshScales: refreshScales, fusionParts: fusionParts,
    subOf: subOf, staysOnField: staysOnField, refreshAuras: refreshAuras
  };
});
