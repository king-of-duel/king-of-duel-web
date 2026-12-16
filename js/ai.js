/* =========================================================================
   روح الفرعون — ذكاء الخصم (نظام المبارزة الكلاسيكي)
   The AI plays only through Engine.legalActions / Engine.applyAction, exactly
   like the player, so it can never do something the rules do not allow.
   ========================================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./engine.js')); }
  else { root.PharaohAI = factory(root.PharaohEngine); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Engine) {
  'use strict';

  var DECK_SIZE = (Engine.DECK_MIN || 40);

  function byId(id) { return Engine.card(id); }

  /* ---------------- deck building ---------------- */
  /* Every opponent deck is built to a STAR BUDGET, not to "the strongest cards
     available". Total monster levels are capped, the number of high-level
     monsters is capped, and a spine of low-level monsters is required, so a
     strong character no longer arrives with a wall of eight-star monsters.
     The budget grows with the foe's stars, so a five-star foe is still the
     hardest fight - just a varied one. */
  var SLOTS = {
    easy: { monster: 22, spell: 9, trap: 9 },
    normal: { monster: 22, spell: 10, trap: 8 },
    hard: { monster: 22, spell: 11, trap: 7 }
  };
  var MONSTER_COPIES = 2;      /* variety: never three of the same monster */

  /* `tweak` is the per-opponent correction written in the foe data: it moves
     one opponent up or down its tier without touching the AI or the tier
     itself. Positive = a stronger deck. */
  function starPlan(stars, tweak) {
    var s = Math.max(1, Math.min(5, stars || 3));
    var t = Math.max(-10, Math.min(10, Math.round(tweak || 0)));
    return {
      stars: s,
      budget: Math.round(60 + s * 4 + t * 3.5),            /* total levels across the monsters */
      maxLevel: Math.min(7, Math.max(3, 3 + s + (t >= 4 ? 1 : 0) + (t <= -4 ? -1 : 0))),
      lowFloor: Math.max(2, Math.min(10, Math.max(4, 8 - s) - Math.round(t / 2))),
      highCap: Math.max(0, Math.min(4, s - 2 + (t >= 4 ? 1 : 0))),
      strength: t === 0 ? 0 : (t > 0 ? 1 : -1),
      strengthMag: Math.min(4, Math.abs(t))
    };
  }

  function buildDeck(difficulty, seed, world, stars, tweak) {
    var pool = Engine.allCards().filter(function (c) {
      return !c.token && (!world || !c.set || c.set === world);
    });
    if (!pool.length) { pool = Engine.allCards().filter(function (c) { return !c.token; }); }
    var rnd = mulberry(seed || 7);
    var monsters = pool.filter(function (c) { return c.type === 'monster'; });
    var spells = pool.filter(function (c) { return c.type === 'spell'; });
    var traps = pool.filter(function (c) { return c.type === 'trap'; });

    var want = SLOTS[difficulty] || SLOTS.normal;
    var plan = starPlan(stars || (difficulty === 'hard' ? 5 : (difficulty === 'easy' ? 2 : 3)), tweak);

    /* traps and spells first: they are the scarce half of a world's pool, and
       taking them first means the monsters always fill the rest of the deck
       instead of the deck being topped up with whatever was left over */
    var deck = [];
    fill(deck, traps, want.trap, rnd, false);
    /* spells are the other quality lever: a foe that sits too easy takes the
       removal and damage first, a foe that is too punishing takes the buffs */
    var spellOrder = spells.slice();
    if (plan.strength !== 0) {
      spellOrder.sort(function (a, b) { return cardImpact(b) - cardImpact(a); });
      var cutS = Math.max(1, Math.ceil(spellOrder.length * 0.4));
      spellOrder = plan.strength > 0 ? spellOrder.slice(0, cutS) : spellOrder.slice(-cutS);
    }
    fill(deck, spellOrder, want.spell, rnd, false);

    var slots = Math.max(14, DECK_SIZE - deck.length);
    var scaled = {
      stars: plan.stars,
      strength: plan.strength,
      strengthMag: plan.strengthMag,
      budget: Math.round(plan.budget * slots / 22),
      maxLevel: plan.maxLevel,
      lowFloor: Math.max(2, Math.round(plan.lowFloor * slots / 22)),
      highCap: Math.round(plan.highCap * slots / 22)
    };
    var line = pickMonsters(monsters, slots, scaled, rnd);
    if (line.length < Math.min(14, slots)) {
      /* a world that cannot satisfy the plan still gets a playable deck */
      line = pickMonsters(monsters, slots, { stars: plan.stars, strength: 0, budget: 999,
        maxLevel: 8, lowFloor: 2, highCap: 99 }, rnd);
    }

    deck = line.concat(deck);

    /* if the world is too thin on monsters, top up with spells and traps */
    var spare = shuffle(spells.concat(traps), rnd);
    var i = 0;
    while (deck.length < DECK_SIZE && spare.length && i < 400) {
      var c = spare[i % spare.length];
      if (count(deck, c.id) < Engine.MAX_COPIES) { deck.push(c.id); }
      i += 1;
    }
    while (deck.length > DECK_SIZE) { deck.pop(); }
    return deck;
  }

  /* how much a spell or trap is worth when a foe is choosing its best cards */
  function cardImpact(c) {
    var e = (c && c.effect) || {};
    var k = e.kind || '';
    if (k === 'destroyAllMonsters') { return 100; }
    if (k === 'destroyMonster') { return 85; }
    if (k === 'damage') { return 55 + (e.amount || 0) / 20; }
    if (k === 'weakenAll') { return 60; }
    if (k === 'returnToHand') { return 50; }
    if (k === 'reviveFromGrave' || k === 'specialSummon') { return 45; }
    if (k === 'draw') { return 40; }
    if (k === 'destroySpellTrap') { return 32; }
    if (k === 'burst') { return 30 + (e.amount || 0) / 25; }
    if (k === 'negateAttackDestroy' || k === 'negateSpell' || k === 'reflect' || k === 'destroySummon') { return 48; }
    if (k === 'buffAtk' || k === 'buffDef') { return 22; }
    if (k === 'heal') { return 16; }
    return 10;
  }

  /* the monster half of the deck: a low-level spine, then a weighted draw
     around the average level the budget allows, inside the caps */
  function pickMonsters(monsters, slots, plan, rnd) {
    var best = null;
    for (var attempt = 0; attempt < 24; attempt++) {
      var line = tryLineup(monsters, slots, plan, rnd);
      if (!line) { continue; }
      if (!best || betterLineup(line, best, plan)) { best = line; }
    }
    return best ? best.deck : [];
  }

  function betterLineup(a, b, plan) {
    if (a.ok !== b.ok) { return a.ok; }
    if (plan.strength > 0) { return a.power > b.power; }
    if (plan.strength < 0) { return a.power < b.power; }
    return Math.abs(a.starTotal - plan.budget) < Math.abs(b.starTotal - plan.budget);
  }

  function tryLineup(monsters, slots, plan, rnd) {
    var byLevel = {};
    monsters.forEach(function (c) {
      var lv = Math.min(8, Math.max(1, c.level || 1));
      if (lv > plan.maxLevel) { return; }
      (byLevel[lv] = byLevel[lv] || []).push(c);
    });
    var levels = Object.keys(byLevel).map(Number).sort(function (a, b) { return a - b; });
    if (!levels.length) { return null; }
    var lows = levels.filter(function (l) { return l <= 2; });

    var deck = [], used = {}, starTotal = 0, power = 0, lowCount = 0, highCount = 0;

    /* which cards of a level get used: a foe that sits too easy picks the
       strongest card of every level, a foe that is too punishing picks the
       weakest. The curve stays the same; only the quality inside it moves. */
    function take(lv) {
      var group = byLevel[lv].slice();
      var strength = plan.strength || 0;
      /* graded, not all-or-nothing: a small tweak only leans on the strongest
         or weakest cards some of the time, so the fight can be moved by a few
         points instead of jumping a whole tier */
      var lean = Math.min(1, (plan.strengthMag || 0) / 4);
      if (strength !== 0 && (lean >= 1 || rnd() >= lean)) { strength = 0; }
      var order = group;
      if (strength !== 0 && group.length > 1) {
        group.sort(function (a, b) {
          return ((b.atk || 0) + (b.def || 0) / 2) - ((a.atk || 0) + (a.def || 0) / 2);
        });
        var cut = Math.max(1, Math.ceil(group.length * 0.35));
        order = strength > 0 ? group.slice(0, cut) : group.slice(-cut);
      }
      /* first the slice that carries the foe's strength, then the whole
         level, so a level with only a couple of cards still fills its slots */
      var passes = [shuffle(order, rnd), shuffle(byLevel[lv].slice(), rnd)];
      for (var pass = 0; pass < passes.length; pass++) {
        var list = passes[pass];
        for (var i = 0; i < list.length; i++) {
          var c = list[i];
          if ((used[c.id] || 0) >= MONSTER_COPIES) { continue; }
          used[c.id] = (used[c.id] || 0) + 1;
          deck.push(c.id);
          starTotal += lv;
          power += (c.atk || 0) + (c.def || 0) / 2;
          if (lv <= 2) { lowCount += 1; }
          if (lv >= 6) { highCount += 1; }
          return true;
        }
      }
      return false;
    }

    /* 1) the spine: cheap monsters that make the curve readable */
    var floor = Math.min(plan.lowFloor, slots);
    for (var i = 0; i < floor && lows.length; i++) {
      take(lows[Math.floor(rnd() * lows.length)]);
    }

    /* 2) the rest: drawn around the level the remaining budget can afford */
    while (deck.length < slots) {
      var left = slots - deck.length;
      var room = plan.budget - starTotal;
      var avg = room / left;
      var pickable = levels.filter(function (l) {
        if (l >= 6 && highCount >= plan.highCap) { return false; }
        if (room - l < left - 1) { return false; }
        if (room - l > (left - 1) * plan.maxLevel) { return false; }
        return true;
      });
      if (!pickable.length) { return null; }
      var weights = pickable.map(function (l) { return Math.exp(-Math.pow(l - avg, 2) / 2.4); });
      var total = weights.reduce(function (a, b) { return a + b; }, 0);
      var r = rnd() * total, chosen = pickable[pickable.length - 1];
      for (var k = 0; k < pickable.length; k++) {
        r -= weights[k];
        if (r <= 0) { chosen = pickable[k]; break; }
      }
      if (!take(chosen)) { return null; }
    }

    var distinct = Object.keys(used).length;
    var ok = starTotal <= plan.budget &&
      lowCount >= Math.max(1, plan.lowFloor - 1) &&
      highCount <= plan.highCap &&
      distinct >= Math.min(12, slots);
    return { deck: deck, ok: ok, starTotal: starTotal, power: power };
  }

  function fill(deck, list, n, rnd, strongestFirst) {
    if (!list.length) { return; }
    var added = 0;
    var order = strongestFirst ? list.slice() : shuffle(list.slice(), rnd);
    var pass = 0;
    while (added < n && pass < 8) {
      for (var i = 0; i < order.length && added < n; i++) {
        var c = order[i];
        if (count(deck, c.id) >= Engine.MAX_COPIES) { continue; }
        deck.push(c.id);
        added += 1;
      }
      pass += 1;
    }
  }

  function count(list, id) {
    var n = 0;
    for (var i = 0; i < list.length; i++) { if (list[i] === id) { n += 1; } }
    return n;
  }

  function autoDeck(elements, world) {
    /* the player's own auto deck keeps its full strength: the star budget
       here is the top of the scale, not an opponent's */
    return buildDeck('normal', 11, world, 5);
  }

  function shuffle(a, rnd) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- helpers ---------------- */
  function side(state) { return state.active; }
  function me(state) { return state.players[state.active]; }
  function foe(state) { return state.players[Engine.other(state.active)]; }
  function atkOf(inst) { return Engine.atkOf(inst); }
  function defOf(inst) { return Engine.defOf(inst); }
  function cardOf(inst) { return Engine.cardOf(inst); }
  function liveMonsters(p) { return p.monsters.filter(function (m) { return !!m; }); }

  function pick(list, rnd) { return list[Math.floor(rnd() * list.length)]; }

  function rndFor(state) { return mulberry((state.rng || 1) ^ (state.turn * 2654435761)); }

  /* ---------------- one decision ---------------- */
  function chooseAction(state, difficulty) {
    if (!state || state.winner) { return null; }
    if (state.pending) {
      /* the trap's owner answers it, and that is usually the side that is NOT
         attacking — refusing to answer here froze the duel whenever the AI
         held a trap that fired on the player's attack */
      return pendingChoice(state, difficulty);
    }
    var legal = Engine.legalActions(state);
    if (!legal.length) { return null; }
    var diff = difficulty || 'normal';
    var rnd = rndFor(state);

    if (diff === 'easy' && rnd() < 0.22) {
      /* a soft opponent sometimes just moves on */
      var pass = legal.filter(function (a) { return a.type === 'nextPhase'; });
      if (pass.length && rnd() < 0.5) { return pass[0]; }
    }

    if (state.phase === 'main1' || state.phase === 'main2') {
      return mainChoice(state, legal, diff, rnd);
    }
    if (state.phase === 'battle') {
      return battleChoice(state, legal, diff, rnd);
    }
    return legal[0];
  }

  function pendingChoice(state, difficulty) {
    var pend = state.pending;
    if (!pend) { return null; }
    var trap = state.players[pend.side].spells[pend.zone];
    if (!trap) { return { type: 'resolvePending', activate: false }; }
    var eff = (cardOf(trap).effect || {});
    var worth = eff.kind === 'negateAttackDestroy' || eff.kind === 'destroySummon' ||
      eff.kind === 'negateSpell' || eff.kind === 'damage' || eff.kind === 'draw' || eff.kind === 'reflect';
    if (difficulty === 'easy') { return { type: 'resolvePending', activate: worth && Math.random() < 0.6 }; }
    return { type: 'resolvePending', activate: worth };
  }

  function mainChoice(state, legal, diff, rnd) {
    var mine = me(state);
    var foeP = foe(state);
    var enemy = liveMonsters(foeP);
    var enemyBig = enemy.reduce(function (m, x) { return Math.max(m, atkOf(x)); }, 0);
    var enemyDefBig = enemy.reduce(function (m, x) { return Math.max(m, defOf(x)); }, 0);
    var open = mine.monsters.filter(function (m) { return !m; }).length;

    /* 1) summon: the best value for its tribute cost, not simply the biggest
       card in hand. A tribute summon has to earn its two monsters back. */
    var summons = legal.filter(function (a) { return a.type === 'summon' && !a.faceDown; });
    if (summons.length) {
      var ranked = summons.map(function (a) {
        var inst = Engine.findInst(state, a.uid).inst;
        var c = cardOf(inst);
        var tributes = (a.tributes || []).length;
        var sc = (c.atk || 0) / 100 + (c.def || 0) / 250;
        if (tributes) { sc -= tributes * 7; }
        if (enemyBig > 0 && (c.atk || 0) >= enemyBig) { sc += 7; }
        if (enemyBig > 0 && (c.atk || 0) < enemyBig) { sc -= 3; }
        if (!enemy.length) { sc += 3; }
        if (diff === 'easy') { sc += rnd() * 6; }
        return { a: a, s: sc };
      }).sort(function (x, y) { return y.s - x.s; });
      if (diff !== 'easy' || rnd() > 0.4) { return ranked[0].a; }
      return pick(summons, rnd);
    }

    /* 2) nothing worth summoning in attack: hide the cheapest monster face
       down instead of feeding a bigger enemy a free kill */
    if (diff !== 'easy' && open) {
      var sets = legal.filter(function (a) { return a.type === 'summon' && a.faceDown; });
      if (sets.length && (enemy.length || !liveMonsters(mine).length)) {
        sets.sort(function (a, b) {
          var ca = cardOf(Engine.findInst(state, a.uid).inst);
          var cb = cardOf(Engine.findInst(state, b.uid).inst);
          return ((ca.level || 1) - (cb.level || 1)) || ((ca.atk || 0) - (cb.atk || 0));
        });
        if (diff === 'hard' || enemyBig > 0 || !liveMonsters(mine).length) { return sets[0]; }
      }
    }

    /* 3) spells: the best scored activation it can legally make */
    var acts = legal.filter(function (a) { return a.type === 'activate'; });
    if (acts.length) {
      var scored = acts.map(function (a) { return { a: a, s: scoreActivation(state, a, diff) }; })
        .filter(function (x) { return x.s > 0; })
        .sort(function (x, y) { return y.s - x.s; });
      if (scored.length) { return scored[0].a; }
    }

    /* 4) traps go down face first, in either main phase */
    var trapSets = legal.filter(function (a) {
      if (a.type !== 'set') { return false; }
      var inst = Engine.findInst(state, a.uid);
      return inst && cardOf(inst.inst).type === 'trap';
    });
    if (trapSets.length) { return trapSets[0]; }

    /* 5) position: turn a losing attacker into a wall, or a wall into an
       attacker when nothing on the other side can beat it */
    if (diff !== 'easy') {
      var pos = legal.filter(function (a) { return a.type === 'changePos'; });
      if (pos.length) {
        var bestPos = null, bestGain = 0.5;
        pos.forEach(function (a) {
          var inst = Engine.findInst(state, a.uid).inst;
          var atk = atkOf(inst), def = defOf(inst);
          var gain = 0;
          if (a.to === 'def') {
            if (enemyBig > atk && def > atk) { gain = 4 + (def - atk) / 100; }
          } else if (a.to === 'atk') {
            if ((enemyBig === 0 || atk > enemyBig) && atk >= def) { gain = (enemyBig === 0 ? 3 : 2) + (atk - def) / 100; }
          }
          if (gain > bestGain) { bestGain = gain; bestPos = a; }
        });
        if (bestPos) { return bestPos; }
      }
    }

    /* 6) nothing useful left: go fight */
    var next = legal.filter(function (a) { return a.type === 'nextPhase'; });
    if (next.length) { return next[0]; }
    return legal[0];
  }

  function scoreActivation(state, action, diff) {
    var loc = Engine.findInst(state, action.uid);
    if (!loc) { return 0; }
    var c = cardOf(loc.inst);
    var e = c.effect || {};
    var mine = me(state);
    var foeP = foe(state);
    if (c.type === 'trap') {
      /* traps set earlier can be fired in your own main phase */
      return e.kind === 'damage' ? 3 : 0;
    }
    if (e.kind === 'damage') { return 6; }
    if (e.kind === 'destroyMonster') {
      var target = action.target ? Engine.findInst(state, action.target) : null;
      if (!target) { return 0; }
      return 4 + atkOf(target.inst) / 500;
    }
    if (e.kind === 'draw') { return liveMonsters(mine).length ? 2 : 1; }
    if (e.kind === 'buffAtk' || e.kind === 'buffDef') {
      if (diff === 'easy') { return 1; }
      var al = action.target ? Engine.findInst(state, action.target) : null;
      if (!al) { return 0; }
      var enemyBig = liveMonsters(foeP).reduce(function (m, x) { return Math.max(m, atkOf(x)); }, 0);
      var mineAtk = e.kind === 'buffAtk' ? atkOf(al.inst) + (e.amount || 0) : atkOf(al.inst);
      return mineAtk > enemyBig ? 5 : 1;
    }
    if (e.kind === 'returnToHand') {
      var t2 = action.target ? Engine.findInst(state, action.target) : null;
      return t2 ? 4 + atkOf(t2.inst) / 600 : 0;
    }
    if (e.kind === 'reviveFromGrave') {
      var graveyard = mine.grave.filter(function (g) { var c = cardOf(g); return c && c.type === 'monster'; });
      return graveyard.length && mine.monsters.some(function (m) { return !m; }) ? 5 : 0;
    }
    if (e.kind === 'destroySpellTrap') {
      return action.target ? 3 : 0;
    }
    if (e.kind === 'heal') { return mine.lp < 2200 ? 4 : 1; }
    if (e.kind === 'weakenAll') { return liveMonsters(foeP).length ? 5 : 0; }
    if (e.kind === 'specialSummon') {
      return mine.monsters.filter(function (m) { return !m; }).length ? 5 : 0;
    }
    return 0;
  }

  function battleChoice(state, legal, diff, rnd) {
    var mine = me(state);
    var foeP = foe(state);
    var enemy = liveMonsters(foeP);

    /* spells and traps that are legal in the battle phase come first: a buff
       or a removal can turn an attack that was losing into one that wins */
    if (diff !== 'easy') {
      var acts = legal.filter(function (a) { return a.type === 'activate'; });
      if (acts.length) {
        var ready = acts.map(function (a) { return { a: a, s: scoreActivation(state, a, diff) }; })
          .filter(function (x) { return x.s > 0; })
          .sort(function (x, y) { return y.s - x.s; });
        if (ready.length) { return ready[0].a; }
      }
    }

    var attacks = legal.filter(function (a) { return a.type === 'attack'; });
    if (!attacks.length) {
      var next = legal.filter(function (a) { return a.type === 'nextPhase'; });
      return next.length ? next[0] : legal[0];
    }
    if (diff === 'easy' && rnd() < 0.25) {
      var skip = legal.filter(function (a) { return a.type === 'nextPhase'; });
      if (skip.length) { return skip[0]; }
    }

    var scored = attacks.map(function (a) {
      var attacker = Engine.findInst(state, a.attacker).inst;
      var myAtk = atkOf(attacker);
      if (!a.target) {
        /* direct hit: full damage, nothing lost */
        return { a: a, s: 100 + myAtk / 100 };
      }
      var def = Engine.findInst(state, a.target).inst;
      var hidden = def.faceDown;
      var dDef = defOf(def);
      var dAtk = atkOf(def);
      if (def.pos === 'def' || hidden) {
        if (myAtk > dDef) {
          var pierce = (cardOf(attacker).keywords || []).indexOf('pierce') >= 0;
          return { a: a, s: (hidden ? 3 : 6) + (pierce ? (myAtk - dDef) / 200 : 0) };
        }
        if (myAtk < dDef) { return { a: a, s: -10 - (dDef - myAtk) / 100 }; }
        return { a: a, s: hidden ? 2 : 0 };
      }
      if (myAtk > dAtk) { return { a: a, s: 20 + (myAtk - dAtk) / 100 }; }
      if (myAtk === dAtk) { return { a: a, s: -5 }; }
      return { a: a, s: -20 - (dAtk - myAtk) / 100 };
    });

    scored.sort(function (x, y) { return y.s - x.s; });
    if (diff === 'easy') {
      var ok = scored.filter(function (x) { return x.s > 0; });
      return ok.length ? pick(ok, rnd).a : scored[0].a;
    }
    if (diff === 'normal') {
      var good = scored.filter(function (x) { return x.s > 0; });
      if (good.length) { return good[0].a; }
      if (!enemy.length) { return scored[0].a; }
      var pass = legal.filter(function (x) { return x.type === 'nextPhase'; });
      return pass.length ? pass[0] : null;
    }
    /* hard: never throw a monster away for nothing */
    if (scored[0].s <= 0) {
      var nx = legal.filter(function (a) { return a.type === 'nextPhase'; });
      return nx.length ? nx[0] : null;
    }
    return scored[0].a;
  }

  return {
    buildDeck: buildDeck,
    autoDeck: autoDeck,
    chooseAction: chooseAction
  };
});
