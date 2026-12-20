// KING OF DUEL - generic effect-program interpreter.

//

// Executes the declarative programs in effects_new_200.js (and, by

// design, any future card compiled to the same format) against a

// plain-data duel state. Adding a card never requires touching this

// file: a card is data { trigger, condition, cost, target,

// operations[] } and every operation is a generic op handler below.

// New mechanics are added by registering a generic op / condition /

// trigger alias, never by special-casing a card id.

//

// This is a repo-independent runtime: it does not assume the

// existing engine's internals. When repository access arrives, the

// host engine owns rendering/AI/input and calls this interpreter

// through validated commands (activate, declareAttack, emit, ...);

// the UI never mutates state directly.

//

// Conventions:

// - Players are 0 and 1. Card instances have runtime uids distinct

//   from database card ids.

// - All player-facing strings are Arabic (LOG_AR / REASON_AR).

//   Code identifiers and comments are English.

// - Ambiguities flagged in the compiled programs are NOT silently

//   resolved here. Token fields the card text leaves null come from

//   config.tokenDefaults and log an Arabic warning; chess

//   categories resolve only from race/tags/category data on the

//   card record, so category effects have no legal target until

//   that data exists. new100's graveyard clause evaluates exactly

//   as written (materials come from hand/field, so it is false).



const ELEMENT_AR_TO_EN = {

  "نار": "fire", "ريح": "wind", "أرض": "earth",

  "نور": "light", "ظلام": "dark", "ماء": "water",

};

const CARD_TYPE_AR_TO_EN = {

  "وحش": "monster", "انصهار": "fusion", "تعويذة": "spell", "فخ": "trap",

};

const SUBTYPE_AR_TO_EN = {

  "عادية": "normal", "مستمرة": "continuous", "تجهيز": "equip",

  "سريعة": "quick_play", "ميدان": "field", "طقس": "ritual",

  "مضادة": "counter",

};



// Trigger registry: canonical trigger name -> duel events that fire

// it. Host code emits events; programs subscribe by trigger name.

// Aliases (on_attack, on_destroyed, on_damage) map onto the names

// used by the compiled programs.

const TRIGGER_REGISTRY = {

  on_summon: ["summon"],

  on_special_summon: ["special_summon"],

  on_fusion_summon: ["fusion_summon"],

  on_enter_field: ["enter_field", "summon", "special_summon", "fusion_summon"],

  on_attack_declare: ["attack_declare"],

  on_attack: ["attack_declare"],

  on_battle: ["battle_start"],

  before_damage_calculation: ["before_damage_calculation"],

  after_battle: ["after_battle"],

  on_battle_destroy: ["battle_destroy"],

  on_destroy: ["destroy"],

  on_destroyed: ["destroy", "battle_destroy"],

  on_graveyard_entry: ["graveyard_entry"],

  on_card_leave_graveyard: ["leave_graveyard"],

  on_leave_field: ["leave_field"],

  on_return_to_hand: ["return_to_hand"],

  on_battle_damage: ["battle_damage"],

  on_battle_damage_dealt: ["battle_damage_dealt"],

  on_damage: ["battle_damage", "effect_damage"],

  on_life_points_changed: ["life_points_changed"],

  on_card_targeted: ["card_targeted"],

  on_card_equipped: ["card_equipped"],

  on_position_change: ["position_change"],

  on_effect_activation: ["effect_activation"],

  on_spell_activation: ["spell_activation"],

  on_trap_activation: ["trap_activation"],

  on_atk_reduced_by_card_effect: ["atk_reduced_by_card_effect"],

  on_turn_start: ["turn_start"],

  on_battle_phase: ["battle_phase_start"],

  on_end_phase: ["end_phase"],

  activated: [],       // manual activation window, not an event

  continuous: [],      // evaluated dynamically, never chained

};



// Arabic player-facing log line per operation. {name} is the source

// card, {target} the first affected card, {value} a numeric amount.

const LOG_AR = {

  add_counter: "وُضعت علامة على {target}.",

  remove_counter: "أُزيلت علامة من {target}.",

  add_to_hand: "أُضيفت {target} إلى اليد.",

  calculate_battle_with_base_stats: "تُحسب المعركة بالقيم الأساسية.",

  change_position: "تغيّر وضع {target}.",

  choice: "اختار اللاعب أحد الخيارات.",

  choose: "اختار اللاعب أحد الخيارات.",

  choose_one: "اختار اللاعب أحد الخيارات.",

  conditional: "تحقق شرط التأثير.",

  copy_atk: "نسخ {name} قيمة الهجوم.",

  create_token: "استُدعي رمز {target}.",

  damage: "تلقى الخصم {value} نقطة ضرر.",

  damage_monster: "تلقى {target} {value} نقطة ضرر.",

  declare_card_name: "أعلن اللاعب اسم بطاقة.",

  delay_expiring_effect: "تأجل انتهاء تأثير حتى نهاية الدور التالية.",

  destroy: "دُمّرت {target}.",

  draw: "سحب اللاعب بطاقة.",

  equip: "جُهّزت {name} إلى {target}.",

  fusion_summon: "استُدعي {target} بالانصهار!",

  gain_extra_attack: "يستطيع {target} شن هجوم إضافي.",

  grant_action: "مُنح {target} إجراءً إضافياً.",

  grant_immunity: "أصبح {target} محصناً.",

  heal: "استعاد اللاعب {value} نقطة حياة.",

  hide_card: "اختفى {target} مؤقتاً.",

  ignore_atk_modifiers: "تُجاهل تعديلات الهجوم في هذه المعركة.",

  ignore_modifier: "تُجاهل تعديل واحد على {target}.",

  look_at_card: "نظر اللاعب إلى بطاقة.",

  look_at_top_of_deck: "نظر اللاعب إلى أعلى مجموعته.",

  modify_atk: "تغيّر هجوم {target} بمقدار {value}.",

  modify_def: "تغيّر دفاع {target} بمقدار {value}.",

  move_card: "انتقلت {target} إلى منطقة أخرى.",

  move_zone_position: "انتقل {target} إلى منطقة وحش أخرى.",

  negate_attack: "أُلغي الهجوم!",

  negate_effect: "أُبطل التأثير!",

  negate_effect_activation: "مُنع تفعيل التأثير.",

  negate_targeting: "أُلغي استهداف {target}.",

  normal_summon: "استُدعي {target} استدعاءً عادياً إضافياً.",

  optional: "اختار اللاعب تنفيذ التأثير الاختياري.",

  optional_choice: "اختار اللاعب أحد الخيارات.",

  pay_life_points: "دفع اللاعب {value} نقطة حياة.",

  prevent_attack_targeting: "لا يمكن استهداف {target} بالهجمات.",

  prevent_battle_damage: "مُنع ضرر المعركة.",

  prevent_damage: "مُنع {value} نقطة من الضرر.",

  prevent_destruction: "لا يمكن تدمير {target}.",

  prevent_position_change: "لا يمكن تغيير وضع {target}.",

  redirect_attack: "تحوّل الهجوم إلى {target}.",

  reduce_battle_damage: "انخفض ضرر المعركة بمقدار {value}.",

  remove_temporary_atk_modifiers: "أُلغيت تعزيزات الهجوم المؤقتة.",

  reorder_top_of_deck: "أُعيد ترتيب أعلى المجموعة.",

  restrict_action: "قُيّد إجراء {target}.",

  restrict_zone: "حُظرت منطقة وحش لدى الخصم مؤقتاً.",

  return_to_deck: "أُعيدت {target} إلى المجموعة.",

  return_to_hand: "أُعيدت {target} إلى اليد.",

  reveal_card: "كُشفت بطاقة.",

  reveal_from_hand: "كشف اللاعب بطاقة من يده.",

  reveal_subtype: "كُشف النوع الفرعي للبطاقة.",

  reveal_top_of_deck: "كُشفت البطاقة العليا من المجموعة.",

  reverse_stat_change: "عُكس تغيير القيمة على {target}.",

  schedule_delayed_effect: "سيُفعّل تأثير مؤجل لاحقاً.",

  schedule_effect: "سيُفعّل تأثير مؤجل لاحقاً.",

  schedule_modifier: "سيتغير هجوم {target} لاحقاً.",

  send_to_graveyard: "أُرسلت {target} إلى المقبرة.",

  set_atk_equal_to_def: "أصبح هجوم {target} مساوياً لدفاعه.",

  set_card: "وُضعت {target} في وضع الدفاع.",

  set_name: "تغيّر اسم {target} مؤقتاً.",

  shuffle_deck: "خُلطت المجموعة.",

  special_summon: "استُدعي {target} استدعاءً خاصاً.",

  swap_atk_def: "تبادل هجوم {target} ودفاعه.",

  swap_zone_position: "تبادل الوحشان موقعيهما.",

  transfer_equip: "انتقلت بطاقة التجهيز إلى {target}.",

  transfer_modifier: "انتقل تعديل القيمة إلى {target}.",

  token_defaults_warning: "تنبيه: خصائص الرمز غير مذكورة في نص البطاقة؛ طُبقت قيم افتراضية قابلة للضبط.",

  activation: "فعّل اللاعب تأثير {name}.",

  chain_link: "أُضيف {name} إلى السلسلة.",

  chain_resolve: "تُحل السلسلة.",

  summon: "استُدعي {target}.",

  attack: "هاجم {name}.",

  illegal: "لا يمكن تنفيذ هذا الإجراء الآن.",

};



const REASON_AR = {

  wrong_phase: "لا يمكن التفعيل في هذه المرحلة.",

  wrong_turn: "ليس دور هذا اللاعب.",

  chain_open: "لا يمكن التفعيل أثناء سلسلة مفتوحة.",

  speed_too_low: "سرعة هذه البطاقة لا تكفي للرد.",

  once_per_turn: "استُخدم هذا التأثير مرة في هذا الدور.",

  once_per_duel: "استُخدم هذا التأثير مرة في هذه المبارزة.",

  no_legal_target: "لا يوجد هدف قانوني.",

  cost_unpayable: "لا يمكن دفع تكلفة التأثير.",

  condition_unmet: "شرط التأثير غير متحقق.",

  source_zone: "البطاقة ليست في منطقة تسمح بالتفعيل.",

  first_turn_attack: "لا يمكن الهجوم في الدور الأول.",

  restricted: "هذا الإجراء مقيد بتأثير بطاقة.",

  immune: "الهدف محصن ضد هذا التأثير.",

  no_zone: "لا توجد منطقة وحش فارغة.",

  fusion_materials: "مواد الانصهار غير قانونية.",

  fusion_no_recipe: "لا توجد وصفة انصهار لهذه المواد.",

};



const isMonsterCard = (card) =>

  card && (card.card_type === "وحش" || card.card_type === "انصهار" ||

           card.card_type === "monster" || card.card_type === "fusion");

const isFusionCard = (card) =>

  card && (card.card_type === "انصهار" || card.card_type === "fusion");

const cardTypeEn = (card) => CARD_TYPE_AR_TO_EN[card?.card_type] ?? card?.card_type;

const subtypeEn = (card) => SUBTYPE_AR_TO_EN[card?.subtype] ?? card?.subtype;

const elementEn = (card) => ELEMENT_AR_TO_EN[card?.element] ?? card?.element;



// Chess (and similar) categories come only from explicit data:

// card.category, card.race, or card.tags. Never guessed from names.

function categoryOf(card) {

  if (!card) return null;

  if (card.category) return card.category;

  if (Array.isArray(card.tags) && card.tags.length) return card.tags;

  return card.race ?? null;

}

function hasCategory(card, category) {

  const value = categoryOf(card);

  return Array.isArray(value) ? value.includes(category) : value === category;

}



let nextUid = 1;



class EffectsEngine {

  constructor({ cards, effects, config = {}, cardLookup = null } = {}) {

    this.cardsById = new Map((cards ?? []).map((c) => [c.id, c]));

    this.cardLookup = cardLookup;

    this.warnedUnknownIds = new Set();

    this.programsById = new Map((effects ?? []).map((p) => [p.id, p]));

    this.config = {

      startingLifePoints: 8000,

      monsterZones: 5,

      spellTrapZones: 5,

      // Owner-ruling placeholders for token fields the card text

      // leaves null (new040/new043). Surfaced, never hidden.

      tokenDefaults: { level: 1, element: null, world_id: null, position: "defense" },

      ...config,

    };

    this.opHandlers = new Map();

    this.conditionHandlers = new Map();

    this.triggerRegistry = { ...TRIGGER_REGISTRY };

    registerBuiltinOps(this);

    registerBuiltinConditions(this);

    this.state = null;

  }



  // Extensibility: generic mechanics only, keyed by op/condition

  // name - never by card id.

  registerOp(name, handler, logAr) {

    this.opHandlers.set(name, handler);

    if (logAr) LOG_AR[name] = logAr;

  }

  registerCondition(name, handler) { this.conditionHandlers.set(name, handler); }

  registerTrigger(name, events) { this.triggerRegistry[name] = events; }

  opVocabulary() { return [...this.opHandlers.keys()].sort(); }



  createDuel({ decks = [[], []], firstPlayer = 0 } = {}) {

    const makePlayer = (deckIds, owner) => ({

      lifePoints: this.config.startingLifePoints,

      deck: deckIds.map((id) => this.#instance(id, owner, "deck")),

      hand: [], graveyard: [], banished: [],

      monsterZones: Array(this.config.monsterZones).fill(null),

      spellTrapZones: Array(this.config.spellTrapZones).fill(null),

      fieldSpell: null,

    });

    this.state = {

      players: [makePlayer(decks[0] ?? [], 0), makePlayer(decks[1] ?? [], 1)],

      turn: 1, activePlayer: firstPlayer, phase: "main",

      chain: [], log: [], scheduled: [], usedEffects: new Map(),

      attack: null, lastBattle: null, winner: null,

    };

    return this.state;

  }



  setCardDB(cards, cardLookup) {
    const entries = cards instanceof Map ? [...cards.entries()]
      : Array.isArray(cards) ? cards.map((c) => [c.id, c])
      : Object.entries(cards ?? {});
    for (const [id, card] of entries) {
      if (id && card && !this.cardsById.has(id)) this.cardsById.set(id, card);
    }
    if (cardLookup) this.cardLookup = cardLookup;
    return this.cardsById.size;
  }

  cardById(id) {
    if (this.cardsById.has(id)) return this.cardsById.get(id);
    if (typeof this.cardLookup === "function") {
      const found = this.cardLookup(id);
      if (found) { this.cardsById.set(id, found); return found; }
    }
    if (!this.warnedUnknownIds.has(id)) {
      this.warnedUnknownIds.add(id);
      this.log("warn", { cardId: id }, { ar: "تحذير: بطاقة غير معروفة " + id + " — ستُعامل كبطاقة عادية بلا تأثير" });
    }
    const plain = { id, name_ar: id, name_en: id, card_type: "وحش", subtype: null,
      element: null, stars: 1, atk: 0, def: 0, effect_ar: "", art: null, race: null };
    this.cardsById.set(id, plain);
    return plain;
  }

  #instance(cardId, owner, zone) {

    const card = this.cardById(cardId);

    return {

      uid: nextUid++, cardId, owner, controller: owner, zone,

      position: null, faceUp: zone !== "deck",

      counters: {}, modifiers: [], restrictions: [], immunities: [],

      equippedTo: null, nameOverride: null, hidden: false,

      token: null, summonTurn: null, summonMethod: null,

      positionChangedTurn: null, attacksThisTurn: 0, battlesThisTurn: 0,

      extraAttacks: 0, storedUnder: [], damageTaken: 0,

    };

  }



  // ---------- state accessors ----------

  get players() { return this.state.players; }

  opponentOf(p) { return 1 - p; }

  cardOf(inst) { return inst?.token ?? (inst ? this.cardById(inst.cardId) : undefined); }

  nameOf(inst) {

    if (!inst) return "";

    return inst.nameOverride ?? this.cardOf(inst)?.name_ar ?? inst.cardId;

  }

  allInstances() {

    const out = [];

    for (const pl of this.players) {

      out.push(...pl.deck, ...pl.hand, ...pl.graveyard, ...pl.banished);

      out.push(...pl.monsterZones.filter(Boolean));

      out.push(...pl.spellTrapZones.filter(Boolean));

      if (pl.fieldSpell) out.push(pl.fieldSpell);

    }

    return out;

  }

  find(uid) { return this.allInstances().find((i) => i.uid === uid) ?? null; }

  monstersOf(p) { return this.players[p].monsterZones.filter(Boolean); }

  spellsTrapsOf(p) {

    const pl = this.players[p];

    return [...pl.spellTrapZones.filter(Boolean), ...(pl.fieldSpell ? [pl.fieldSpell] : [])];

  }

  fieldCardsOf(p) { return [...this.monstersOf(p), ...this.spellsTrapsOf(p)]; }

  freeMonsterZone(p) { return this.players[p].monsterZones.indexOf(null); }

  freeSpellTrapZone(p) { return this.players[p].spellTrapZones.indexOf(null); }



  log(op, ctx = {}, extra = {}) {

    const template = LOG_AR[op] ?? LOG_AR.activation;

    const text = template

      .replace("{name}", ctx.source ? this.nameOf(ctx.source) : "")

      .replace("{target}", extra.targetName ?? (extra.target ? this.nameOf(extra.target) : ""))

      .replace("{value}", extra.value ?? ctx.value ?? "");

    const entry = { op, ar: text, turn: this.state.turn, phase: this.state.phase, ...extra };

    delete entry.target;

    this.state.log.push(entry);

    return entry;

  }



  // ---------- zone movement ----------

  #removeFromZone(inst) {

    const pl = this.players[inst.controller];

    const pull = (arr) => { const i = arr.indexOf(inst); if (i >= 0) arr.splice(i, 1); };

    pull(pl.deck); pull(pl.hand); pull(pl.graveyard); pull(pl.banished);

    pl.monsterZones = pl.monsterZones.map((z) => (z === inst ? null : z));

    pl.spellTrapZones = pl.spellTrapZones.map((z) => (z === inst ? null : z));

    if (pl.fieldSpell === inst) pl.fieldSpell = null;

    for (const other of this.allInstances())

      other.storedUnder = other.storedUnder.filter((u) => u !== inst.uid);

  }



  moveTo(inst, zone, { position = null, faceUp = true, deckPosition = "top" } = {}) {

    const from = inst.zone;

    this.#removeFromZone(inst);

    const pl = this.players[inst.controller];

    inst.zone = zone;

    if (zone === "monster") {

      const slot = this.freeMonsterZone(inst.controller);

      if (slot < 0) { inst.zone = from; return false; }

      pl.monsterZones[slot] = inst;

      inst.position = position ?? "attack";

      inst.faceUp = faceUp && inst.position !== "face_down_defense";

    } else if (zone === "spell_trap") {

      const slot = this.freeSpellTrapZone(inst.controller);

      if (slot < 0) { inst.zone = from; return false; }

      pl.spellTrapZones[slot] = inst;

      inst.position = null; inst.faceUp = faceUp;

    } else if (zone === "field_spell") {

      pl.fieldSpell = inst; inst.faceUp = true; inst.position = null;

    } else if (zone === "deck") {

      if (deckPosition === "bottom") pl.deck.push(inst); else pl.deck.unshift(inst);

      inst.position = null; inst.faceUp = false;

    } else {

      pl[zone].push(inst);

      inst.position = null; inst.faceUp = zone !== "hand" ? faceUp : true;

    }

    if (zone !== "monster" && zone !== "spell_trap" && zone !== "field_spell") {

      inst.modifiers = inst.modifiers.filter((m) => m.duration === "permanent");

      inst.restrictions = []; inst.immunities = []; inst.hidden = false;

      inst.equippedTo = null; inst.nameOverride = null;

    }

    return true;

  }



  drawCards(player, count, ctx = {}) {

    const drawn = [];

    for (let i = 0; i < count; i++) {

      const top = this.players[player].deck[0];

      if (!top) { this.state.winner = this.opponentOf(player); break; }

      this.moveTo(top, "hand");

      drawn.push(top);

    }

    if (drawn.length) this.log("draw", ctx, { target: drawn[0], count: drawn.length });

    return drawn;

  }



  // Test/setup helper and host command: place a card directly.

  place(cardId, player, zone, options = {}) {

    const inst = this.#instance(cardId, player, "deck");

    this.players[player].deck.push(inst);

    const targetZone = zone === "field"

      ? (isMonsterCard(this.cardOf(inst)) ? "monster" : "spell_trap") : zone;

    this.moveTo(inst, targetZone, options);

    if (targetZone === "monster") {

      inst.summonTurn = options.summonTurn ?? this.state.turn;

      inst.summonMethod = options.summonMethod ?? "normal";

    }

    return inst;

  }



  // ---------- stats, continuous effects, immunity ----------

  #continuousEffects() {

    const out = [];

    for (const inst of this.allInstances()) {

      if (!["monster", "spell_trap", "field_spell"].includes(inst.zone) || !inst.faceUp) continue;

      const program = this.programsById.get(inst.cardId);

      for (const [index, effect] of (program?.effects ?? []).entries())

        if (effect.trigger === "continuous") out.push({ source: inst, effect, index });

    }

    return out;

  }



  #continuousApplies(source, effect, inst, op) {

    const ctx = this.#ctx(source, effect, { selected: [inst] });

    if (!this.evaluateCondition(effect.condition, ctx)) return false;

    const targets = this.resolveTargets(effect.target ?? op.target, ctx, { forCheck: true });

    if (!effect.target && !op.target) return inst === source;

    return targets.includes(inst);

  }



  effectiveStat(inst, stat) {

    const card = this.cardOf(inst);

    let value = (stat === "atk" ? card?.atk : card?.def) ?? 0;

    for (const mod of inst.modifiers)

      if (mod.stat === stat && !mod.expired) value += mod.value;

    if (inst.atkEqualsDef && stat === "atk") value = this.effectiveStat(inst, "def");

    for (const { source, effect } of this.#continuousEffects())

      for (const op of effect.operations) {

        if (op.op === `modify_${stat}` && this.#continuousApplies(source, effect, inst, op))

          value += op.value ?? 0;

        if (op.op === "swap_atk_def" && inst === source) {

          const other = stat === "atk" ? card?.def ?? 0 : card?.atk ?? 0;

          value = other + inst.modifiers.filter((m) => m.stat === stat).reduce((s, m) => s + m.value, 0);

        }

      }

    return Math.max(0, value);

  }

  effectiveAtk(inst) { return this.effectiveStat(inst, "atk"); }

  effectiveDef(inst) { return this.effectiveStat(inst, "def"); }



  immunitiesOf(inst) {

    const out = [...inst.immunities];

    for (const { source, effect } of this.#continuousEffects())

      for (const op of effect.operations) {

        if (["grant_immunity", "prevent_destruction", "prevent_attack_targeting",

             "prevent_position_change"].includes(op.op) &&

            this.#continuousApplies(source, effect, inst, op))

          out.push({ ...op, sourceUid: source.uid, controller: source.controller });

      }

    return out;

  }



  // Immunity/negation hook consulted by every destructive or

  // targeting operation and by attack declaration.

  isImmune(inst, kind, byController = null) {

    return this.immunitiesOf(inst).some((imm) => {

      if (byController !== null && imm.controller === byController &&

          imm.op !== "prevent_destruction") return false;

      const what = imm.immunity ?? imm.op;

      if (kind === "destruction_by_card_effect")

        return imm.op === "prevent_destruction" &&

          !["battle"].includes(imm.destruction_source ?? imm.destruction_type ?? imm.by);

      if (kind === "destruction_by_battle")

        return imm.op === "prevent_destruction" &&

          ["battle", undefined].includes(imm.destruction_source ?? imm.destruction_type ?? imm.by);

      if (kind === "destruction_by_trap")

        return imm.op === "prevent_destruction" &&

          (imm.destruction_source === "trap_effects" || imm.by === "card_effect");

      if (kind === "attack_targeting")

        return imm.op === "prevent_attack_targeting" || what === "attack_targeting" ||

               what === "opponent_attack_targeting";

      if (kind === "effect_targeting")

        return ["opponent_effect_targeting", "opponent_card_effect_targeting",

                "targeting_effect"].includes(what);

      if (kind === "spell_effects") return what === "spell_effects" || imm.immune_to === "spell_effects";

      if (kind === "position_change_by_opponent")

        return imm.op === "prevent_position_change";

      return what === kind;

    });

  }



  restrictionsOf(inst) {

    const out = [...inst.restrictions];

    for (const { source, effect } of this.#continuousEffects())

      for (const op of effect.operations)

        if (op.op === "restrict_action" && this.#continuousApplies(source, effect, inst, op))

          out.push({ ...op, sourceUid: source.uid });

    return out;

  }
isRestricted(inst, action) {

  return this.restrictionsOf(inst).some((r) =>

    r.action === action ||

    (action === "attack" && r.action === "attack_monsters_in_defense_position" &&

     this.state.attack?.target?.position === "defense"));

}



destroyCard(inst, { by = "card_effect", controller = null, ctx = {} } = {}) {

  if (!inst || !["monster", "spell_trap", "field_spell"].includes(inst.zone)) return false;

  const kind = by === "battle" ? "destruction_by_battle"

    : by === "trap_effect" ? "destruction_by_trap" : "destruction_by_card_effect";

  if (this.isImmune(inst, kind, controller)) {

    this.log("prevent_destruction", ctx, { target: inst });

    return false;

  }

  const fromZone = inst.zone;

  this.moveTo(inst, "graveyard");

  this.log("destroy", ctx, { target: inst });

  this.emit("destroy", { destroyed: inst, by, controller, fromZone });

  this.emit("graveyard_entry", { entered: inst, fromZone, by, controller });

  this.emit("leave_field", { left: inst, fromZone });

  return true;

}



// ---------- targeting and legality ----------

matchesFilter(inst, filter = {}, ctx = {}) {

  const card = this.cardOf(inst);

  if (!card) return false;

  if (filter.world_id && card.world_id !== filter.world_id) return false;

  if (filter.card_type && cardTypeEn(card) !== filter.card_type &&

      !(filter.card_type === "monster" && isMonsterCard(card))) return false;

  if (filter.type && cardTypeEn(card) !== filter.type &&

      !(filter.type === "monster" && isMonsterCard(card))) return false;

  if (filter.subtype && subtypeEn(card) !== filter.subtype) return false;

  if (filter.element && elementEn(card) !== filter.element) return false;

  if (filter.category && !hasCategory(card, filter.category)) return false;

  if (filter.level_at_most != null && !(card.stars <= filter.level_at_most)) return false;

  if (filter.level_less_than != null && !(card.stars < filter.level_less_than)) return false;

  if (filter.level_greater_than_selected &&

      !(card.stars > (ctx.selected?.[0] ? this.cardOf(ctx.selected[0])?.stars ?? 0 : 0))) return false;

  if (filter.face_up && !inst.faceUp) return false;

  if (filter.face_up_card && !inst.faceUp) return false;

  if (filter.position && inst.position !== filter.position) return false;

  if (filter.exclude_source && inst === ctx.source) return false;

  if (filter.excluding_source && inst === ctx.source) return false;

  if (filter.exclude_summoned_card && inst === ctx.summoned) return false;

  if (filter.exclude_current_attack_target && inst === this.state.attack?.target) return false;

  if (filter.exclude_previously_selected && ctx.selected?.includes(inst)) return false;

  if (filter.def_lt != null && !(this.effectiveDef(inst) < filter.def_lt)) return false;

  if (filter.def_lt_source_def && ctx.source &&

      !(this.effectiveDef(inst) < this.effectiveDef(ctx.source))) return false;

  if (filter.exclude_subtype && subtypeEn(card) === filter.exclude_subtype) return false;

  if (filter.zone && inst.zone !== filter.zone &&

      !(filter.zone === "own_hand" && inst.zone === "hand") &&

      !(filter.zone === "own_graveyard" && inst.zone === "graveyard") &&

      !(filter.zone === "opponent_graveyard" && inst.zone === "graveyard") &&

      !(filter.zone === "opponent_field" && ["monster", "spell_trap"].includes(inst.zone)) &&

      !(filter.zone === "own_field" && ["monster", "spell_trap"].includes(inst.zone)) &&

      !(filter.zone === "revealed" && ctx.revealed?.includes(inst))) return false;

  if (filter.battle_participants && ctx.battle &&

      ![ctx.battle.attacker, ctx.battle.target].includes(inst)) return false;

  return true;

}



#poolFor(type, ctx) {

  const me = ctx.controller, opp = this.opponentOf(me);

  switch (type) {

    case "source_card": return ctx.source ? [ctx.source] : [];

    case "selected_card": case "selected_cards": return ctx.selected ?? [];

    case "summoned_card": return ctx.summoned ? [ctx.summoned] : [];

    case "revealed_card": case "revealed_cards": return ctx.revealed ?? [];

    case "drawn_card": return ctx.drawn ?? [];

    case "attacking_monster": return this.state.attack?.attacker ? [this.state.attack.attacker] : [];

    case "attack_target": return this.state.attack?.target ? [this.state.attack.target] : [];

    case "battle_opponent": {

      const b = ctx.battle ?? this.state.lastBattle;

      if (!b) return [];

      return [b.attacker === ctx.source ? b.target : b.attacker].filter(Boolean);

    }

    case "equipped_monster": {

      const host = ctx.source?.equippedTo ? this.find(ctx.source.equippedTo) : null;

      return host ? [host] : [];

    }

    case "own_monsters": return this.monstersOf(me);

    case "opponent_monsters": return this.monstersOf(opp);

    case "all_monsters": return [...this.monstersOf(0), ...this.monstersOf(1)];

    case "own_hand": return this.players[me].hand;

    case "own_graveyard": return this.players[me].graveyard;

    case "opponent_graveyard": return this.players[opp].graveyard;

    case "own_spells": case "own_spell_trap_zone": return this.spellsTrapsOf(me);

    case "deck": return this.players[me].deck;

    case "opponent_deck": return this.players[opp].deck;

    case "controller": case "opponent": return [];

    case "activating_card": case "activating_effect": case "event_card": case "event_effect":

      return ctx.activatingCard ? [ctx.activatingCard] : [];

    case "effect_target": return ctx.eventTargets ?? [];

    case "affected_monster": return ctx.affected ? [ctx.affected] : [];

    case "cards_stored_under_source":

      return (ctx.source?.storedUnder ?? []).map((u) => this.find(u)).filter(Boolean);

    case "countered_card":

      return this.allInstances().filter((i) => (i.counters[ctx.counter] ?? 0) > 0);

    case "fusion_summoned_monster": return ctx.summoned ? [ctx.summoned] : [];

    default: return [];

  }

}



// Resolve a declarative target spec to instances. Selection among

// legal candidates is the host's choice (options.chooser); the

// default is the first legal candidates, which keeps tests and

// AI legal-action enumeration deterministic.

resolveTargets(spec, ctx, { forCheck = false } = {}) {

  if (!spec) return ctx.selected ?? [];

  if (Array.isArray(spec)) return spec.flatMap((s) => this.resolveTargets(s, ctx, { forCheck }));

  const pool = this.#poolFor(spec.type, ctx)

    .filter((inst) => this.matchesFilter(inst, spec.filter ?? {}, ctx));

  const count = spec.count ?? 1;

  if (count === "all" || count === "all_selected") return pool;

  if (forCheck) return pool.slice(0, Math.max(count, 1));

  if (ctx.chooser && pool.length > count) {

    const picked = ctx.chooser({ kind: "target", pool, count, ctx });

    if (Array.isArray(picked) && picked.length) return picked.slice(0, count);

  }

  if (ctx.choices?.targets?.length) {

    const wanted = ctx.choices.targets

      .map((uid) => pool.find((i) => i.uid === uid)).filter(Boolean);

    if (wanted.length) return wanted.slice(0, count);

  }

  return pool.slice(0, count);

}



legalTargets(spec, ctx) {

  if (!spec) return [];

  return this.#poolFor(spec.type, ctx)

    .filter((inst) => this.matchesFilter(inst, spec.filter ?? {}, ctx));

}



#ctx(source, effect, extra = {}) {

  return {

    engine: this, source, effect,

    controller: extra.controller ?? source?.controller ?? this.state.activePlayer,

    selected: extra.selected ?? [], revealed: extra.revealed ?? [],

    choices: extra.choices ?? {}, chooser: extra.chooser ?? null,

    event: extra.event ?? {}, battle: extra.battle ?? this.state.lastBattle,

    summoned: extra.summoned ?? null, activatingCard: extra.activatingCard ?? null,

    eventTargets: extra.eventTargets ?? [], affected: extra.affected ?? null,

    fusionMaterials: extra.fusionMaterials ?? [], drawn: extra.drawn ?? [],

    negated: false, value: extra.value,

  };

}



evaluateCondition(condition, ctx) {

  if (condition == null) return true;

  if (condition.all) return condition.all.every((c) => this.evaluateCondition(c, ctx));

  if (condition.any) return condition.any.some((c) => this.evaluateCondition(c, ctx));

  if (condition.not) return !this.evaluateCondition(condition.not, ctx);

  const handler = this.conditionHandlers.get(condition.type);

  if (handler) return Boolean(handler(condition, ctx, this));

  return builtinCondition(condition, ctx, this);

}



// ---------- activation windows, chain, priority ----------

effectSpeed(source, effect) {

  const card = this.cardOf(source);

  if (subtypeEn(card) === "counter") return 3;

  if (subtypeEn(card) === "quick_play" || cardTypeEn(card) === "trap") return 2;

  return 1;

}



canActivate(source, effectIndex, options = {}) {

  const reasons = [];

  const program = this.programsById.get(source?.cardId);

  const effect = program?.effects?.[effectIndex];

  if (!source || !effect) return { ok: false, reasons: ["source_zone"] };

  const card = this.cardOf(source);

  const controller = options.controller ?? source.controller;

  const speed = this.effectSpeed(source, effect);

  const isSpellTrap = ["spell", "trap"].includes(cardTypeEn(card));

  if (effect.trigger === "continuous") reasons.push("source_zone");

  if (isSpellTrap && !["hand", "spell_trap", "field_spell"].includes(source.zone) &&

      !(cardTypeEn(card) === "trap" && source.zone === "spell_trap"))

    reasons.push("source_zone");

  if (!isSpellTrap && effect.trigger === "activated" && source.zone !== "monster" &&

      source.zone !== "hand")

    reasons.push("source_zone");

  if (speed === 1 && this.state.chain.length) reasons.push("chain_open");

  if (speed === 1 && controller !== this.state.activePlayer) reasons.push("wrong_turn");

  if (speed === 1 && !["main"].includes(this.state.phase)) reasons.push("wrong_phase");

  if (cardTypeEn(card) === "trap" && source.zone === "hand" && !options.fromHand)

    reasons.push("source_zone");

  const topSpeed = this.state.chain.at(-1)?.speed ?? 0;

  if (this.state.chain.length && speed < topSpeed) reasons.push("speed_too_low");

  if (effect.once_per) {

    const key = `${source.uid}:${effectIndex}`;

    const used = this.state.usedEffects.get(key);

    if (effect.once_per === "turn" && used === this.state.turn) reasons.push("once_per_turn");

    if (effect.once_per === "duel" && used != null) reasons.push("once_per_duel");

  }

  const ctx = this.#ctx(source, effect, {

    ...options,

    event: options.event ?? { controller: this.state.chain.at(-1)?.controller,

                              activatingCard: this.state.chain.at(-1)?.source,

                              targets: this.state.chain.at(-1)?.ctx.selected ?? [],

                              effect: this.state.chain.at(-1)?.effect },

  });

  if (!this.evaluateCondition(effect.condition, ctx)) reasons.push("condition_unmet");

  if (effect.target && this.legalTargets(effect.target, ctx).length === 0 &&

      !["controller", "opponent"].includes(effect.target.type))

    reasons.push("no_legal_target");

  if (effect.cost && !this.#costPayable(effect.cost, ctx)) reasons.push("cost_unpayable");

  return { ok: reasons.length === 0, reasons,

           reasonsAr: reasons.map((r) => REASON_AR[r] ?? r) };

}



#normalizeCost(cost) {

  if (!cost) return null;

  if (cost.op) return cost;

  if (cost.type && this.opHandlers.has(cost.type)) return { ...cost, op: cost.type };

  return cost;

}

#costPayable(cost, ctx) {

  const op = this.#normalizeCost(cost);

  if (op.op === "pay_life_points")

    return this.players[ctx.controller].lifePoints > (op.value ?? 0);

  if (op.op === "remove_counter") {

    const target = this.resolveTargets(op.target, ctx, { forCheck: true })[0] ?? ctx.source;

    return (target?.counters[op.counter] ?? 0) >= (op.count ?? 1);

  }

  if (op.target) return this.legalTargets(op.target, ctx).length > 0 ||

    Boolean(op.from_zone);

  return true;

}

#payCost(cost, ctx) {

  const op = this.#normalizeCost(cost);

  this.executeOperation(op, ctx);

}



// Activate an effect: legality -> cost -> chain link. With

// holdChain the link stays open for responses; otherwise the

// chain resolves immediately (LIFO).

activate(source, effectIndex, options = {}) {

  const legality = this.canActivate(source, effectIndex, options);

  if (!legality.ok) {

    this.log("illegal", { source }, { reasons: legality.reasons });

    return { ok: false, ...legality };

  }

  const effect = this.programsById.get(source.cardId).effects[effectIndex];

  const ctx = this.#ctx(source, effect, {

    ...options,

    event: options.event ?? { controller: this.state.chain.at(-1)?.controller,

                              activatingCard: this.state.chain.at(-1)?.source,

                              targets: this.state.chain.at(-1)?.ctx.selected ?? [],

                              effect: this.state.chain.at(-1)?.effect },

  });

  ctx.selected = effect.target ? this.resolveTargets(effect.target, ctx) : [];

  // Targeting legality: opponent effect-targeting immunity.

  for (const target of ctx.selected)

    if (target.controller !== ctx.controller &&

        this.isImmune(target, "effect_targeting", ctx.controller))

      return { ok: false, reasons: ["immune"], reasonsAr: [REASON_AR.immune] };

  if (effect.cost) this.#payCost(effect.cost, ctx);

  if (effect.once_per)

    this.state.usedEffects.set(`${source.uid}:${effectIndex}`, this.state.turn);

  const card = this.cardOf(source);

  if (["spell", "trap"].includes(cardTypeEn(card)) && source.zone === "hand") {

    const zone = subtypeEn(card) === "field" ? "field_spell" : "spell_trap";

    this.moveTo(source, zone);

  }

  const link = { source, effect, effectIndex, ctx,

                 controller: ctx.controller,

                 speed: this.effectSpeed(source, effect), negated: false };

  this.state.chain.push(link);

  this.log("chain_link", ctx, { target: source, speed: link.speed });

  this.emit("effect_activation", { activatingCard: source, effect,

    controller: ctx.controller, targets: ctx.selected }, { holdChain: true });

  if (cardTypeEn(card) === "spell")

    this.emit("spell_activation", { activatingCard: source, controller: ctx.controller },

      { holdChain: true });

  if (cardTypeEn(card) === "trap")

    this.emit("trap_activation", { activatingCard: source, controller: ctx.controller },

      { holdChain: true });

  if (!options.holdChain) this.resolveChain();

  return { ok: true, link };

}



// Priority: the player who did not activate the top link may

// respond with an effect of equal or higher speed. Returns the

// legal responses for a player (AI and UI share this list).

legalResponses(player) {

  const top = this.state.chain.at(-1);

  if (!top || top.controller === player) return [];

  const out = [];

  for (const inst of [...this.fieldCardsOf(player), ...this.players[player].hand]) {

    const program = this.programsById.get(inst.cardId);

    for (const [index, effect] of (program?.effects ?? []).entries()) {

      if (!["activated", "on_spell_activation", "on_trap_activation",

            "on_effect_activation"].includes(effect.trigger)) continue;

      if (this.canActivate(inst, index, { controller: player }).ok)

        out.push({ source: inst, effectIndex: index, speed: this.effectSpeed(inst, effect) });

    }

  }

  return out;

}



resolveChain() {

  if (!this.state.chain.length) return [];

  this.log("chain_resolve", {});

  const resolved = [];

  while (this.state.chain.length) {

    const link = this.state.chain.pop(); // LIFO

    if (link.negated) {

      this.log("negate_effect", link.ctx, { target: link.source });

      const negatedCard = this.cardOf(link.source);

      if (["spell", "trap"].includes(cardTypeEn(negatedCard)) &&

          !["continuous", "equip", "field"].includes(subtypeEn(negatedCard)) &&

          link.source.zone === "spell_trap")

        this.moveTo(link.source, "graveyard");

      resolved.push({ link, negated: true });

      continue;

    }

    this.log("activation", link.ctx, { target: link.source });

    for (const op of link.effect.operations) this.executeOperation(op, link.ctx);

    const card = this.cardOf(link.source);

    if (["spell", "trap"].includes(cardTypeEn(card)) &&

        !["continuous", "equip", "field"].includes(subtypeEn(card)) &&

        ["spell_trap"].includes(link.source.zone))

      this.moveTo(link.source, "graveyard");

    resolved.push({ link, negated: false });

  }

  return resolved;

}



// Trigger registry dispatch. Collects every program whose trigger

// subscribes to this event, checks conditions/once-per, asks the

// chooser about optional effects, then chains and resolves them

// in turn-player-first order.

emit(event, eventCtx = {}, options = {}) {

  const fired = [];

  const sources = this.allInstances().filter((inst) =>

    ["monster", "spell_trap", "field_spell", "hand", "graveyard"].includes(inst.zone));

  const ordered = sources.sort((a, b) =>

    (a.controller === this.state.activePlayer ? 0 : 1) -

    (b.controller === this.state.activePlayer ? 0 : 1));

  for (const source of ordered) {

    const program = this.programsById.get(source.cardId);

    for (const [index, effect] of (program?.effects ?? []).entries()) {

      if (!(this.triggerRegistry[effect.trigger] ?? []).includes(event)) continue;

      if (["on_spell_activation", "on_trap_activation"].includes(effect.trigger)) continue;

      const ctx = this.#ctx(source, effect, {

        ...options, event: { name: event, ...eventCtx },

        battle: eventCtx.battle ?? this.state.lastBattle,

        summoned: eventCtx.summoned ?? null,

        activatingCard: eventCtx.activatingCard ?? null,

        eventTargets: eventCtx.targets ?? [],

        affected: eventCtx.affected ?? null,

      });

      if (effect.once_per) {

        const used = this.state.usedEffects.get(`${source.uid}:${index}`);

        if (effect.once_per === "turn" && used === this.state.turn) continue;

        if (effect.once_per === "duel" && used != null) continue;

      }

      if (!this.evaluateCondition(effect.condition, ctx)) continue;

      if (effect.target && this.legalTargets(effect.target, ctx).length === 0 &&

          !["controller", "opponent"].includes(effect.target.type)) continue;

      if (effect.optional && options.activateOptional === false) continue;

      if (effect.optional && options.chooser &&

          !options.chooser({ kind: "optional_effect", source, effect, ctx })) continue;

      ctx.selected = effect.target ? this.resolveTargets(effect.target, ctx) : [];

      if (effect.cost) {

        if (!this.#costPayable(effect.cost, ctx)) continue;

        this.#payCost(effect.cost, ctx);

      }

      if (effect.once_per)

        this.state.usedEffects.set(`${source.uid}:${index}`, this.state.turn);

      this.state.chain.push({ source, effect, effectIndex: index, ctx,

        controller: source.controller, speed: 2, negated: false, triggered: true });

      fired.push({ source, effectIndex: index });

    }

  }

  if (fired.length && !options.holdChain) this.resolveChain();

  return fired;

}



executeOperation(op, ctx) {

  const handler = this.opHandlers.get(op.op);

  if (!handler) throw new Error(`no generic handler registered for op: ${op.op}`);

  return handler(op, ctx, this);

}

executeOperations(ops, ctx) {

  let result;

  for (const op of ops ?? []) result = this.executeOperation(op, ctx);

  return result;

}



// ---------- summoning and battle ----------

summon(inst, { method = "normal", position = "attack", fromZone = null } = {}) {

  if (this.freeMonsterZone(inst.controller) < 0) return { ok: false, reasons: ["no_zone"] };

  if (!this.moveTo(inst, "monster", { position })) return { ok: false, reasons: ["no_zone"] };

  inst.summonTurn = this.state.turn;

  inst.summonMethod = method;

  this.log("summon", { source: inst }, { target: inst });

  this.emit("enter_field", { summoned: inst, method, fromZone });

  this.emit(method === "fusion" ? "fusion_summon" : "summon",

    { summoned: inst, method, fromZone });

  if (method !== "normal" && method !== "set")

    this.emit("special_summon", { summoned: inst, method, fromZone });

  return { ok: true, instance: inst };

}



declareAttack(attacker, target = null, options = {}) {

  const reasons = [];

  if (this.state.turn === 1 && attacker.controller === this.state.activePlayer &&

      options.firstTurn !== false && this.state.firstTurnAttackBan !== false)

    reasons.push("first_turn_attack");

  if (attacker.position !== "attack" || attacker.zone !== "monster") reasons.push("restricted");

  if (this.isRestricted(attacker, "attack")) reasons.push("restricted");

  if (target && this.isImmune(target, "attack_targeting", attacker.controller))

    reasons.push("immune");

  if (attacker.attacksThisTurn > attacker.extraAttacks) reasons.push("restricted");

  if (reasons.length) return { ok: false, reasons, reasonsAr: reasons.map((r) => REASON_AR[r]) };



  const battle = { attacker, target, negated: false, direct: !target };

  this.state.attack = battle;

  this.log("attack", { source: attacker }, { target });

  this.emit("attack_declare", { battle, attacker, target,

    controller: attacker.controller }, options);

  if (battle.negated) { this.state.attack = null; return { ok: true, negated: true, battle }; }

  attacker.attacksThisTurn++;

  attacker.battlesThisTurn++;

  if (target) target.battlesThisTurn++;

  this.emit("battle_start", { battle }, options);

  this.emit("before_damage_calculation", { battle }, options);



  const atk = this.effectiveAtk(attacker);

  let damageToDefender = 0, damageToAttacker = 0;

  const destroyed = [];

  if (!target) {

    damageToDefender = atk;

  } else if (target.position === "attack") {

    const targetAtk = this.effectiveAtk(target);

    if (atk > targetAtk) { damageToDefender = atk - targetAtk; destroyed.push(target); }

    else if (atk < targetAtk) { damageToAttacker = targetAtk - atk; destroyed.push(attacker); }

    else destroyed.push(attacker, target);

  } else {

    const def = this.effectiveDef(target);

    if (atk > def) destroyed.push(target);

    else if (atk < def) damageToAttacker = def - atk;

  }

  if (battle.preventBattleDamageFor === attacker.controller) damageToAttacker = 0;

  if (battle.preventBattleDamageFor === this.opponentOf(attacker.controller))

    damageToDefender = 0;

  damageToAttacker = Math.max(0, damageToAttacker - (battle.reduceDamageForAttacker ?? 0));

  damageToDefender = Math.max(0, damageToDefender - (battle.reduceDamageForDefender ?? 0));



  const defender = this.opponentOf(attacker.controller);

  if (damageToDefender) this.dealDamage(defender, damageToDefender,

    { battle: true, source: attacker });

  if (damageToAttacker) this.dealDamage(attacker.controller, damageToAttacker,

    { battle: true, source: target });

  battle.destroyed = [];

  for (const inst of destroyed)

    if (this.destroyCard(inst, { by: "battle", controller: attacker.controller })) {

      battle.destroyed.push(inst);

      this.emit("battle_destroy", { battle, destroyed: inst,

        destroying: inst === attacker ? target : attacker });

    }

  this.state.lastBattle = battle;

  this.state.attack = null;

  this.emit("after_battle", { battle }, options);

  for (const inst of [attacker, target].filter(Boolean))

    inst.modifiers = inst.modifiers.filter((m) => m.duration !== "damage_calculation" &&m.duration !== "damage_calculation_only" && m.duration !== "during_damage_calculation");

return { ok: true, battle, damageToDefender, damageToAttacker };

}



dealDamage(player, value, { battle = false, source = null } = {}) {

if (value <= 0) return 0;

this.players[player].lifePoints -= value;

this.log("damage", { source }, { value });

this.emit(battle ? "battle_damage" : "effect_damage",

{ player, value, source });

if (battle && source)

this.emit("battle_damage_dealt", { player, value, source });

this.emit("life_points_changed", { player, delta: -value, source });

if (this.players[player].lifePoints <= 0) this.state.winner = this.opponentOf(player);

return value;

}

heal(player, value, { source = null } = {}) {

this.players[player].lifePoints += value;

this.log("heal", { source }, { value });

this.emit("life_points_changed", { player, delta: value, source, healed: true });

return value;

}



advancePhase(phase) {

this.state.phase = phase;

if (phase === "battle") this.emit("battle_phase_start",

{ controller: this.state.activePlayer });

if (phase === "end") {

this.emit("end_phase", { controller: this.state.activePlayer });

this.#expireModifiers("until_end_of_turn");

this.#expireModifiers("until_end_of_battle_phase");

}

}

endTurn() {

this.advancePhase("end");

const previous = this.state.activePlayer;

this.state.activePlayer = this.opponentOf(previous);

this.state.turn++;

this.state.phase = "draw";

for (const inst of this.allInstances()) {

inst.attacksThisTurn = 0; inst.battlesThisTurn = 0; inst.extraAttacks = 0;

inst.modifiers = inst.modifiers.filter((m) =>

m.duration !== "until_end_of_opponent_turn" ||

inst.controller !== previous);

}

this.#runScheduled();

this.emit("turn_start", { controller: this.state.activePlayer });

}

#expireModifiers(duration) {

for (const inst of this.allInstances())

inst.modifiers = inst.modifiers.filter((m) => m.duration !== duration);

}

#runScheduled() {

const due = this.state.scheduled.filter((s) => s.dueTurn <= this.state.turn);

this.state.scheduled = this.state.scheduled.filter((s) => s.dueTurn > this.state.turn);

for (const item of due) this.executeOperations(item.operations, item.ctx);

}

}



// ---------- generic operation vocabulary ----------

function targetsOf(engine, op, ctx) {

if (op.target) return engine.resolveTargets(op.target, ctx);

return ctx.selected?.length ? ctx.selected : (ctx.source ? [ctx.source] : []);

}

function firstTarget(engine, op, ctx) { return targetsOf(engine, op, ctx)[0] ?? null; }

function numericValue(engine, op, ctx) {

const value = op.value;

if (typeof value === "number") return value;

if (value && typeof value === "object" && value.formula) {

const vars = {

source_atk: ctx.source ? engine.effectiveAtk(ctx.source) : 0,

target_def: ctx.selected?.[0] ? engine.effectiveDef(ctx.selected[0]) : 0,

sent_monster_level: ctx.costCard ? engine.cardOf(ctx.costCard)?.stars ?? 0 : 0,

};

return Math.floor(evalFormula(value.formula, vars));

}

if (op.value_per_card != null && op.count_from) {

const pool = engine.allInstances().filter((inst) =>

inst.controller === ctx.controller &&

inst.zone === (op.count_from.zone === "own_graveyard" ? "graveyard" : op.count_from.zone) &&

engine.matchesFilter(inst, op.count_from.filter ?? {}, ctx));

return Math.min(op.maximum ?? Infinity, pool.length * op.value_per_card);

}

return 0;

}

// Tiny arithmetic parser for declarative formulas (no eval).

function evalFormula(formula, vars) {

const tokens = formula.match(/\d+(?:\.\d+)?|[a-z_]+|[+\-*/()]/gi) ?? [];

let pos = 0;

const peek = () => tokens[pos];

function expr() {

let v = term();

while (peek() === "+" || peek() === "-") { const o = tokens[pos++]; v = o === "+" ? v + term() : v - term(); }

return v;

}

function term() {

let v = factor();

while (peek() === "*" || peek() === "/") { const o = tokens[pos++]; v = o === "*" ? v * factor() : v / factor(); }

return v;

}

function factor() {

const t = tokens[pos++];

if (t === "(") { const v = expr(); pos++; return v; }

if (t === "-") return -factor();

return /^\d/.test(t) ? Number(t) : (vars[t] ?? 0);

}

return expr();

}

function addModifier(engine, inst, stat, value, duration, ctx) {

if (!inst) return;

if (ctx.effect?.trigger === "continuous") return; // dynamic, see effectiveStat

inst.modifiers.push({ stat, value, duration: duration ?? "until_end_of_turn",

                sourceUid: ctx.source?.uid });

engine.log(stat === "atk" ? "modify_atk" : "modify_def", ctx, { target: inst, value });

if (stat === "atk" && value < 0)

engine.emit("atk_reduced_by_card_effect", { affected: inst, value, source: ctx.source });

}

function chooseOption(engine, op, ctx) {

const options = op.options ?? op.choices ?? [];

if (!options.length) return null;

if (ctx.chooser) {

const picked = ctx.chooser({ kind: "choice", options, ctx });

if (typeof picked === "number") return options[picked];

const byLabel = options.find((o) => o.label === picked || o.choice === picked);

if (byLabel) return byLabel;

}

if (ctx.choices?.choice != null)

return options.find((o) => o.label === ctx.choices.choice || o.choice === ctx.choices.choice)

?? options[ctx.choices.choice] ?? options[0];

return options[0];

}



function registerBuiltinOps(engine) {

const on = (name, fn) => engine.registerOp(name, fn);



on("conditional", (op, ctx, e) => {

const branch = e.evaluateCondition(op.condition, ctx) ? op.then : op.else;

return e.executeOperations(branch ?? [], ctx);

});

for (const name of ["choice", "choose", "choose_one", "optional_choice"]) {

on(name, (op, ctx, e) => {

const option = chooseOption(e, op, ctx);

e.log(name, ctx, {});

if (!option) return null;

if (option.cost) e.executeOperation(normalizeOp(e, option.cost), ctx);

return e.executeOperations(option.operations ?? (option.op ? [option] : []), ctx);

});

}

on("optional", (op, ctx, e) => {

if (op.condition && !e.evaluateCondition(op.condition, ctx)) return null;

if (ctx.choices?.optional === false) return null;

e.log("optional", ctx, {});

return e.executeOperations(op.operations ?? [], ctx);

});



on("modify_atk", (op, ctx, e) =>

targetsOf(e, op, ctx).forEach((t) => addModifier(e, t, "atk", numericValue(e, op, ctx), op.duration, ctx)));

on("modify_def", (op, ctx, e) =>

targetsOf(e, op, ctx).forEach((t) => addModifier(e, t, "def", numericValue(e, op, ctx), op.duration, ctx)));

on("swap_atk_def", (op, ctx, e) => {

const t = firstTarget(e, op, ctx); if (!t) return;

const atk = e.effectiveAtk(t), def = e.effectiveDef(t);

addModifier(e, t, "atk", def - atk, op.duration, ctx);

addModifier(e, t, "def", atk - def, op.duration, ctx);

e.log("swap_atk_def", ctx, { target: t });

});

on("copy_atk", (op, ctx, e) => {

const from = op.from ? e.resolveTargets(op.from, ctx)[0] : ctx.selected?.[0];

const t = firstTarget(e, op, ctx);

if (t && from) addModifier(e, t, "atk", e.effectiveAtk(from) - e.effectiveAtk(t), op.duration, ctx);

});

on("set_atk_equal_to_def", (op, ctx, e) => {

const t = firstTarget(e, op, ctx); if (!t) return;

t.atkEqualsDef = true;

e.log("set_atk_equal_to_def", ctx, { target: t });

});

on("transfer_modifier", (op, ctx, e) => {

const from = op.from ? e.resolveTargets(op.from, ctx)[0] : firstTarget(e, op, ctx);

const to = op.to ? e.resolveTargets(op.to, ctx)[0] : firstTarget(e, op, ctx);

const statFrom = op.stat_from ?? op.stat ?? "atk";

const statTo = op.stat_to ?? op.stat ?? "atk";

const value = op.value === "half_of_reduction"

? Math.floor(Math.abs(ctx.event?.value ?? 0) / 2) : (op.value ?? 0);

if (from) addModifier(e, from, statFrom, -value, op.duration, ctx);

if (to) addModifier(e, to, statTo, value, op.duration, ctx);

e.log("transfer_modifier", ctx, { target: to, value });

});

on("remove_temporary_atk_modifiers", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx))

t.modifiers = t.modifiers.filter((m) => !(m.stat === "atk" && m.duration !== "permanent"));

e.log("remove_temporary_atk_modifiers", ctx, {});

});

on("ignore_modifier", (op, ctx, e) => {

const t = firstTarget(e, op, ctx);

if (t) t.modifiers = t.modifiers.filter((m) => !(m.stat === op.stat && m.value > 0));

e.log("ignore_modifier", ctx, { target: t });

});

on("ignore_atk_modifiers", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx))

t.modifiers = t.modifiers.filter((m) => m.stat !== "atk");

e.log("ignore_atk_modifiers", ctx, {});

});

on("calculate_battle_with_base_stats", (op, ctx, e) =>

e.log("calculate_battle_with_base_stats", ctx, {}));

on("reverse_stat_change", (op, ctx, e) => {

const t = firstTarget(e, op, ctx);

const change = ctx.event?.statChange ?? { stat: "atk", value: 0 };

if (t) addModifier(e, t, change.stat, -change.value, "until_end_of_turn", ctx);

e.log("reverse_stat_change", ctx, { target: t });

});

on("schedule_modifier", (op, ctx, e) => {

e.state.scheduled.push({ dueTurn: e.state.turn + 1, ctx,

operations: [{ op: `modify_${op.stat ?? "atk"}`, target: op.target,

             value: op.value, duration: op.duration }] });

e.log("schedule_modifier", ctx, { target: firstTarget(e, op, ctx) });

});



on("damage", (op, ctx, e) => {

const player = op.target?.type === "controller" ? ctx.controller : e.opponentOf(ctx.controller);

return e.dealDamage(player, numericValue(e, op, ctx), { source: ctx.source });

});

on("damage_monster", (op, ctx, e) => {

const t = firstTarget(e, op, ctx); if (!t) return;

t.damageTaken += op.value ?? 0;

e.log("damage_monster", ctx, { target: t, value: op.value });

if (t.damageTaken >= e.effectiveDef(t) && t.position === "defense")

e.destroyCard(t, { by: "card_effect", controller: ctx.controller, ctx });

});

on("heal", (op, ctx, e) => e.heal(ctx.controller, numericValue(e, op, ctx), { source: ctx.source }));

on("pay_life_points", (op, ctx, e) => {

e.players[ctx.controller].lifePoints -= op.value ?? 0;

e.log("pay_life_points", ctx, { value: op.value });

e.emit("life_points_changed", { player: ctx.controller, delta: -(op.value ?? 0), source: ctx.source });

});

on("prevent_damage", (op, ctx, e) => e.log("prevent_damage", ctx, { value: op.value }));

on("prevent_battle_damage", (op, ctx, e) => {

if (e.state.attack) e.state.attack.preventBattleDamageFor = ctx.controller;

e.log("prevent_battle_damage", ctx, {});

});

on("reduce_battle_damage", (op, ctx, e) => {

if (e.state.attack) {

if (ctx.controller === e.state.attack.attacker.controller)

e.state.attack.reduceDamageForAttacker = op.value ?? 0;

else e.state.attack.reduceDamageForDefender = op.value ?? 0;

}

e.log("reduce_battle_damage", ctx, { value: op.value });

});



on("draw", (op, ctx, e) => { ctx.drawn = e.drawCards(ctx.controller, op.count ?? 1, ctx); });

on("reveal_top_of_deck", (op, ctx, e) => revealTop(e, op, ctx));

on("look_at_top_of_deck", (op, ctx, e) => revealTop(e, op, ctx));

on("reveal_card", (op, ctx, e) => {

const t = firstTarget(e, op, ctx) ??

e.players[ctx.controller].hand.find((i) => e.matchesFilter(i, op.filter ?? {}, ctx));

ctx.revealed = t ? [t] : [];

e.log("reveal_card", ctx, { target: t });

});

on("reveal_from_hand", (op, ctx, e) => {

const t = ctx.choices?.revealUid

? e.find(ctx.choices.revealUid) : e.players[ctx.controller].hand[0];

ctx.revealed = t ? [t] : [];

e.log("reveal_from_hand", ctx, { target: t });

});

on("reveal_subtype", (op, ctx, e) => e.log("reveal_subtype", ctx, { target: firstTarget(e, op, ctx) }));

on("look_at_card", (op, ctx, e) => e.log("look_at_card", ctx, { target: ctx.selected?.[0] }));

on("declare_card_name", (op, ctx, e) => {

ctx.declaredName = ctx.choices?.declaredName ??

(ctx.selected?.[0] ? e.nameOf(ctx.selected[0]) : null);

e.log("declare_card_name", ctx, {});

});

on("reorder_top_of_deck", (op, ctx, e) => e.log("reorder_top_of_deck", ctx, {}));

on("shuffle_deck", (op, ctx, e) => {

const deck = e.players[ctx.controller].deck;

for (let i = deck.length - 1; i > 0; i--) {

const j = Math.floor((ctx.choices?.random ?? Math.random)() * (i + 1));

[deck[i], deck[j]] = [deck[j], deck[i]];

}

e.log("shuffle_deck", ctx, {});

});



on("add_to_hand", (op, ctx, e) => moveTargets(e, op, ctx, "hand"));

on("return_to_hand", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx)) {

e.moveTo(t, "hand"); e.log("return_to_hand", ctx, { target: t });

e.emit("return_to_hand", { returned: t, by: "card_effect", controller: ctx.controller });

}

});

on("return_to_deck", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx)) {

const position = op.position ?? op.destination ?? "top";

e.moveTo(t, "deck", { deckPosition: position === "bottom" ? "bottom" : "top" });

e.log("return_to_deck", ctx, { target: t });

}

});

on("send_to_graveyard", (op, ctx, e) => {

let pool = targetsOf(e, op, ctx);

if (op.from_zone === "hand")

pool = e.players[ctx.controller].hand

.filter((i) => e.matchesFilter(i, op.filter ?? {}, ctx)).slice(0, op.count ?? 1);

if (op.target?.type === "opponent_deck")

pool = e.players[e.opponentOf(ctx.controller)].deck.slice(0, op.target.count ?? 1);

if (op.target?.type === "deck" && op.target.filter?.top)

pool = e.players[ctx.controller].deck.slice(0, 1);

for (const t of pool) {

ctx.costCard = t;

const fromZone = t.zone;

e.moveTo(t, "graveyard");

e.log("send_to_graveyard", ctx, { target: t });

e.emit("graveyard_entry", { entered: t, fromZone, by: "card_effect", controller: ctx.controller });

e.emit("leave_graveyard", { left: t });

}

});

on("move_card", (op, ctx, e) => {

const destination = op.destination ?? op.to;

for (const t of targetsOf(e, op, ctx)) {

if (destination === "under_source_card" && ctx.source) {

e.moveTo(t, "graveyard"); ctx.source.storedUnder.push(t.uid); t.zone = "stored";

} else if (destination === "bottom_of_deck" || destination === "bottom_of_opponent_deck" ||

         destination === "bottom_of_owner_deck")

e.moveTo(t, "deck", { deckPosition: "bottom" });

else if (destination === "hand" || destination === "own_hand") e.moveTo(t, "hand");

else if (destination === "opponent_graveyard") e.moveTo(t, "graveyard");

else if (destination === "opponent_deck_top") { /* stays on top */ }

else if (destination == null) e.moveTo(t, "banished");

e.log("move_card", ctx, { target: t });

}

});

on("destroy", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx))

e.destroyCard(t, { by: "card_effect", controller: ctx.controller, ctx });

});



on("change_position", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx)) {

if (t.controller !== ctx.controller &&

  e.isImmune(t, "position_change_by_opponent", ctx.controller)) continue;

const to = op.position ?? op.to;

t.position = to === "toggle" || to === "opposite_battle_position" || op.mode === "toggle"

? (t.position === "attack" ? "defense" : "attack") : to;

t.faceUp = t.position !== "face_down_defense";

t.positionChangedTurn = e.state.turn;

e.log("change_position", ctx, { target: t });

e.emit("position_change", { changed: t, controller: t.controller });

}

});

on("move_zone_position", (op, ctx, e) => {

const t = firstTarget(e, op, ctx); if (!t) return;

const zones = e.players[t.controller].monsterZones;

const from = zones.indexOf(t), to = zones.indexOf(null);

if (from >= 0 && to >= 0) { zones[to] = t; zones[from] = null; }

e.log("move_zone_position", ctx, { target: t });

});

on("swap_zone_position", (op, ctx, e) => {

const [a, b] = (op.targets ?? []).map((spec) => e.resolveTargets(spec, ctx)[0]);

if (!a || !b) return;

const zones = e.players[a.controller].monsterZones;

const ia = zones.indexOf(a), ib = zones.indexOf(b);

if (ia >= 0 && ib >= 0) { zones[ia] = b; zones[ib] = a; }

e.log("swap_zone_position", ctx, { target: a });

});

on("hide_card", (op, ctx, e) => {

const t = firstTarget(e, op, ctx); if (!t) return;

t.hidden = true;

t.immunities.push({ op: "prevent_attack_targeting", duration: op.duration, controller: ctx.controller });

e.log("hide_card", ctx, { target: t });

});

on("set_card", (op, ctx, e) => {

const t = firstTarget(e, op, ctx) ??

e.players[ctx.controller].hand.find((i) => e.matchesFilter(i, op.filter ?? {}, ctx));

if (t) { e.summon(t, { method: "set", position: "face_down_defense" });

     e.log("set_card", ctx, { target: t }); }

});

on("set_name", (op, ctx, e) => {

const t = firstTarget(e, op, ctx);

const from = op.name_from ? e.resolveTargets(op.name_from, ctx)[0] : ctx.selected?.[0];

if (t && from) { t.nameOverride = e.nameOf(from); e.log("set_name", ctx, { target: t }); }

});



on("add_counter", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx)) {

t.counters[op.counter] = (t.counters[op.counter] ?? 0) + (op.count ?? 1);

e.log("add_counter", ctx, { target: t });

}

});

on("remove_counter", (op, ctx, e) => {

const t = firstTarget(e, op, ctx) ?? ctx.source; if (!t) return;

t.counters[op.counter] = Math.max(0, (t.counters[op.counter] ?? 0) - (op.count ?? 1));

e.log("remove_counter", ctx, { target: t });

});



on("equip", (op, ctx, e) => {

const host = op.to ? e.resolveTargets(op.to, ctx)[0] : firstTarget(e, op, ctx);

if (!host || !ctx.source) return;

ctx.source.equippedTo = host.uid;

e.log("equip", ctx, { target: host });

e.emit("card_equipped", { equipped: ctx.source, host });

});

on("transfer_equip", (op, ctx, e) => {

const equip = firstTarget(e, op, ctx);

const host = op.to ? e.resolveTargets(op.to, ctx)[0] : ctx.source;

if (equip && host) { equip.equippedTo = host.uid; e.log("transfer_equip", ctx, { target: host }); }

});



on("grant_immunity", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx)) {

if (ctx.effect?.trigger !== "continuous")

t.immunities.push({ ...op, controller: ctx.controller });

e.log("grant_immunity", ctx, { target: t });

}

});

on("prevent_destruction", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx)) {

if (ctx.effect?.trigger !== "continuous")

t.immunities.push({ ...op, controller: ctx.controller });

e.log("prevent_destruction", ctx, { target: t });

}

});

on("prevent_attack_targeting", (op, ctx, e) =>

targetsOf(e, op, ctx).forEach((t) => {

if (ctx.effect?.trigger !== "continuous")

t.immunities.push({ ...op, controller: ctx.controller });

e.log("prevent_attack_targeting", ctx, { target: t });

}));

on("prevent_position_change", (op, ctx, e) =>

targetsOf(e, op, ctx).forEach((t) => {

if (ctx.effect?.trigger !== "continuous")

t.immunities.push({ ...op, controller: ctx.controller });

e.log("prevent_position_change", ctx, { target: t });

}));

on("restrict_action", (op, ctx, e) => {

for (const t of targetsOf(e, op, ctx)) {

if (ctx.effect?.trigger !== "continuous")

t.restrictions.push({ ...op, controller: ctx.controller });

e.log("restrict_action", ctx, { target: t });

}

});

on("restrict_zone", (op, ctx, e) => e.log("restrict_zone", ctx, {}));

on("grant_action", (op, ctx, e) => {

const t = firstTarget(e, op, ctx);

if (t && op.action === "attack") t.extraAttacks += 1;

e.log("grant_action", ctx, { target: t });

});

on("gain_extra_attack", (op, ctx, e) => {

const t = firstTarget(e, op, ctx);

if (t) t.extraAttacks += op.count ?? 1;

e.log("gain_extra_attack", ctx, { target: t });

});



on("negate_attack", (op, ctx, e) => {

if (e.state.attack) e.state.attack.negated = true;

e.log("negate_attack", ctx, {});

});

on("redirect_attack", (op, ctx, e) => {

if (!e.state.attack) return;

const next = op.new_target ? e.resolveTargets(op.new_target, ctx)[0]

: firstTarget(e, op, ctx);

if (next) { e.state.attack.target = next; e.log("redirect_attack", ctx, { target: next }); }

});

on("negate_effect", (op, ctx, e) => negateChainLink(e, ctx, op));

on("negate_effect_activation", (op, ctx, e) => negateChainLink(e, ctx, op));

on("negate_targeting", (op, ctx, e) => {

ctx.negated = true;

e.log("negate_targeting", ctx, { target: firstTarget(e, op, ctx) });

});



on("special_summon", (op, ctx, e) => {

let pool = targetsOf(e, op, ctx);

if (op.from_zone === "hand" || op.from_zone === "own_graveyard") {

const zone = op.from_zone === "hand" ? "hand" : "graveyard";

pool = e.players[ctx.controller][zone]
.filter((i) => e.matchesFilter(i, op.filter ?? {}, ctx)).slice(0, op.count ?? 1);

}

if (op.target?.type === "cards_stored_under_source")

pool = (ctx.source?.storedUnder ?? []).map((u) => e.find(u)).filter(Boolean);

for (const t of pool) {

const result = e.summon(t, { method: "special", position: op.position ?? "attack",

                           fromZone: t.zone });

if (result.ok) { ctx.summoned = t; e.log("special_summon", ctx, { target: t }); }

}

});

on("normal_summon", (op, ctx, e) => {

const t = firstTarget(e, op, ctx) ?? ctx.drawn?.[0];

if (t) { e.summon(t, { method: "normal" }); e.log("normal_summon", ctx, { target: t }); }

});

on("create_token", (op, ctx, e) => createToken(e, op, ctx));

on("fusion_summon", (op, ctx, e) => fusionSummon(e, op, ctx));



on("schedule_effect", (op, ctx, e) => schedule(e, op, ctx));

on("schedule_delayed_effect", (op, ctx, e) => schedule(e, op, ctx));

on("delay_expiring_effect", (op, ctx, e) => e.log("delay_expiring_effect", ctx, {}));

}



function normalizeOp(engine, op) {

return op.op ? op : { ...op, op: op.type };

}

function moveTargets(engine, op, ctx, zone) {

for (const t of targetsOf(engine, op, ctx)) {

engine.moveTo(t, zone);

engine.log(op.op, ctx, { target: t });

}

}

function revealTop(engine, op, ctx) {

const owner = op.target?.filter?.owner === "opponent"

? engine.opponentOf(ctx.controller) : ctx.controller;

ctx.revealed = engine.players[owner].deck.slice(0, op.count ?? 1);

engine.log(op.op, ctx, { target: ctx.revealed[0] });

}

function negateChainLink(engine, ctx, op) {

// Negate the most recent opposing link below this one.

for (let i = engine.state.chain.length - 1; i >= 0; i--) {

const link = engine.state.chain[i];

if (link.controller !== ctx.controller && !link.negated) {

link.negated = true;

engine.log(op.op, ctx, { target: link.source });

return link;

}

}

engine.log(op.op, ctx, {});

return null;

}

function schedule(engine, op, ctx) {

engine.state.scheduled.push({ dueTurn: engine.state.turn + 1, ctx,

                        operations: op.operations ?? [] });

engine.log(op.op, ctx, {});

}



function createToken(engine, op, ctx) {

const def = { ...(op.token ?? {}) };

const defaults = engine.config.tokenDefaults;

const missing = ["level", "element", "world_id", "position"].filter((k) => def[k] == null);

if (missing.length) engine.log("token_defaults_warning", ctx, { missing });

const tokenCard = {

id: `token:${def.name_ar ?? "token"}`, name_ar: def.name_ar ?? "رمز",

card_type: "وحش", subtype: "token",

element: def.element ?? defaults.element,

world_id: def.world_id ?? defaults.world_id ??

engine.cardOf(ctx.source)?.world_id ?? null,

stars: def.level ?? defaults.level, atk: def.atk ?? 0, def: def.def ?? 0,

effect_ar: "", can_be_fusion_material: def.can_be_fusion_material !== false,

};

const inst = {

uid: nextUid++, cardId: tokenCard.id, owner: ctx.controller,

controller: ctx.controller, zone: "deck", position: null, faceUp: true,

counters: {}, modifiers: [], restrictions: [], immunities: [],

equippedTo: null, nameOverride: null, hidden: false, token: tokenCard,

summonTurn: null, summonMethod: null, positionChangedTurn: null,

attacksThisTurn: 0, battlesThisTurn: 0, extraAttacks: 0,

storedUnder: [], damageTaken: 0,

};

engine.players[ctx.controller].deck.push(inst);

const result = engine.summon(inst, { method: "special",

position: def.position ?? defaults.position });

if (result.ok) {

ctx.summoned = inst;

engine.log("create_token", ctx, { target: inst });

}

return inst;

}



// Fusion legality + resolution. Materials must be distinct physical

// cards from hand/field, tokens flagged can_be_fusion_material:

// false are rejected, and generic fusion spells only summon a

// fusion monster whose recipe lists exactly the materials used.

function fusionLegality(engine, op, ctx, materialInstances) {

const reasons = [];

if (!Array.isArray(materialInstances) || materialInstances.length !== 2)

reasons.push("fusion_materials");

const [a, b] = materialInstances ?? [];

if (a && b && a.uid === b.uid) reasons.push("fusion_materials");

for (const material of materialInstances ?? []) {

if (!["hand", "monster"].includes(material.zone)) reasons.push("fusion_materials");

if (!isMonsterCard(engine.cardOf(material))) reasons.push("fusion_materials");

if (material.token && material.token.can_be_fusion_material === false)

reasons.push("fusion_materials");

}

let fusionCard = null;

if (op.target_fusion_id) {

fusionCard = engine.cardsById.get(op.target_fusion_id);

const recipe = engine.programsById.get(op.target_fusion_id)?.fusion?.materials ?? [];

const used = (materialInstances ?? []).map((m) => m.cardId).sort();

if (JSON.stringify(used) !== JSON.stringify([...recipe].sort()))

reasons.push("fusion_no_recipe");

} else {

const used = (materialInstances ?? []).map((m) => m.cardId).sort();

fusionCard = [...engine.cardsById.values()].find((card) => {

if (!isFusionCard(card)) return false;

const recipe = engine.programsById.get(card.id)?.fusion?.materials ?? [];

return JSON.stringify([...recipe].sort()) === JSON.stringify(used);

}) ?? null;

if (!fusionCard) reasons.push("fusion_no_recipe");

if (op.materials?.filter?.world_id)

for (const material of materialInstances ?? [])

if (engine.cardOf(material)?.world_id !== op.materials.filter.world_id)

  reasons.push("fusion_materials");

}

if (engine.freeMonsterZone(ctx.controller) < 0 &&

!(materialInstances ?? []).some((m) => m.zone === "monster"))

reasons.push("no_zone");

return { ok: reasons.length === 0, reasons: [...new Set(reasons)], fusionCard };

}



function fusionSummon(engine, op, ctx) {

let materials = ctx.choices?.materials?.map((uid) => engine.find(uid)).filter(Boolean);

if (!materials?.length) {

const wantedIds = Array.isArray(op.materials) ? op.materials : null;

const pool = [...engine.players[ctx.controller].hand,

          ...engine.monstersOf(ctx.controller)];

materials = wantedIds

? wantedIds.map((id) => pool.find((i) => i.cardId === id)).filter(Boolean)

: pool.filter((i) => engine.matchesFilter(i,

  { world_id: op.materials?.filter?.world_id, card_type: "monster" }, ctx))

  .filter((i) => fusionLegality(engine, op, ctx, [i, pool.find((j) => j !== i)]).fusionCard)

  .slice(0, 2);

if (!wantedIds && materials.length === 2 &&

!fusionLegality(engine, op, ctx, materials).ok) {

// Find any legal pair for a generic fusion spell.

outer: for (const a of pool) for (const b of pool)

if (a !== b && fusionLegality(engine, op, ctx, [a, b]).ok) {

  materials = [a, b]; break outer;

}

}

}

const legality = fusionLegality(engine, op, ctx, materials);

if (!legality.ok) {

engine.log("illegal", ctx, { reasons: legality.reasons });

ctx.fusionFailed = legality.reasons;

return null;

}

ctx.fusionMaterials = materials.map((m) => ({

instance: m, fromZone: m.zone === "monster" ? "field" : m.zone,

wasInGraveyardBeforeFusion: m.zone === "graveyard",

category: categoryOf(engine.cardOf(m)),

level: engine.cardOf(m)?.stars ?? null,

}));

for (const material of materials) engine.moveTo(material, "graveyard");

const fusionInst = engine.players[ctx.controller].deck

.find((i) => i.cardId === legality.fusionCard.id) ??

engine.place(legality.fusionCard.id, ctx.controller, "deck");

const result = engine.summon(fusionInst, { method: "fusion", position: "attack" });

if (result.ok) {

ctx.summoned = fusionInst;

engine.log("fusion_summon", ctx, { target: fusionInst });

}

return fusionInst;

}



// ---------- generic condition predicates ----------

function registerBuiltinConditions(engine) {

engine.registerCondition("__fallback__", () => false);

}



function builtinCondition(cond, ctx, e) {

const name = cond.type;

const me = ctx.controller, opp = e.opponentOf(me);

const source = ctx.source;

const ev = ctx.event ?? {};

const battle = ctx.battle ?? e.state.lastBattle;

const selected = ctx.selected?.[0] ?? null;

const revealed = ctx.revealed?.[0] ?? null;

const ownMonsters = e.monstersOf(me);

const filter = cond.filter ?? {};

const matches = (inst) => e.matchesFilter(inst, filter, ctx);



// Board-state predicates.

if (name === "controls_monster") return ownMonsters.some(matches);

if (name === "controls_other_monster")

return ownMonsters.some((i) => i !== source && matches(i));

if (name === "controls_monsters_at_least" || name === "controls_monster_count_at_least")

return ownMonsters.filter(matches).length >= (cond.count ?? 2);

if (name === "controls_no_monsters") return ownMonsters.length === 0;

if (name === "controls_no_other_monsters")

return ownMonsters.filter((i) => i !== source).length === 0;

if (name === "own_monster_count") return ownMonsters.length === cond.value;

if (name === "own_monster_count_at_least")

return ownMonsters.filter(matches).length >= (cond.count ?? cond.value ?? 1);

if (name === "controls_another_card_with_same_name_as_source")

return e.fieldCardsOf(me).some((i) => i !== source && i.cardId === source?.cardId);

if (name === "graveyard_contains_other_monster")

return e.players[me].graveyard.some((i) => i !== source && matches(i));

if (name === "graveyard_contains_distinct_spells")

return new Set(e.players[me].graveyard

.filter((i) => cardTypeEn(e.cardOf(i)) === "spell").map((i) => i.cardId)).size >= (cond.count_at_least ?? 2);

if (name === "has_empty_monster_zone") return e.freeMonsterZone(me) >= 0;

if (name === "face_up_monster_counts_equal")

return e.monstersOf(0).filter((i) => i.faceUp).length ===

   e.monstersOf(1).filter((i) => i.faceUp).length;

if (name === "counter_count_at_least") {

const target = cond.target === "source_card" ? source : selected ?? source;

return (target?.counters[cond.counter] ?? 0) >= (cond.count ?? 1);

}

if (name === "selected_card_counter_count_at_least")

return (selected?.counters[cond.counter] ?? 0) >= (cond.count ?? 1);

if (name === "has_counter")

return (selected ?? source)?.counters[cond.counter] > 0;

if (name === "quick_play_timing")

return subtypeEn(e.cardOf(source)) === "quick_play";

if (name === "controller_turn") return e.state.activePlayer === me;

if (name === "phase_player_is")

return cond.player === "controller" ? e.state.activePlayer === me

                                : e.state.activePlayer === opp;

if (name === "activating_player_is")

return (ev.controller ?? me) === (cond.player === "opponent" ? opp : me);

if (name === "controller_choice") return ctx.choices?.choice !== false;

if (name === "cost_paid") return true;



// Source-state predicates.

if (name === "source_in_hand") return source?.zone === "hand";

if (name === "source_zone_is") return source?.zone === cond.zone;

if (name === "source_position" || name === "source_position_is" || name === "self_position")

return source?.position === cond.position;

if (name === "source_face_up_on_field")

return source?.faceUp && ["monster", "spell_trap"].includes(source.zone);

if (name === "self_remained_in_position_since_summon")

return source?.position === cond.position;

if (name === "source_did_not_attack_this_turn") return (source?.attacksThisTurn ?? 0) === 0;

if (name === "source_changed_position" || name === "position_changed" ||

name === "position_changed_from_to" || name === "position_became")

return true; // evaluated immediately after the change in-program



// Selected / revealed card predicates.

if (name === "selected_card_position" || name === "selected_card_position_is")

return selected?.position === cond.position;

if (name === "selected_card_type" || name === "selected_card_type_is")

return cardTypeEn(e.cardOf(selected)) === cond.card_type;

if (name === "selected_card_subtype")

return subtypeEn(e.cardOf(selected)) === cond.subtype;

if (name === "selected_card_world_is")

return e.cardOf(selected)?.world_id === cond.world_id;

if (name === "target_level_parity")

return ((e.cardOf(selected)?.stars ?? 0) % 2 === 0) === (cond.parity === "even");

if (name === "revealed_card_type_is" || name === "revealed_card_type")

return cardTypeEn(e.cardOf(revealed)) === cond.card_type;

if (name === "revealed_cards_include_type")

return (ctx.revealed ?? []).some((i) => cond.card_types.includes(cardTypeEn(e.cardOf(i))));

if (name === "revealed_card_element")

return elementEn(e.cardOf(revealed)) === cond.element;

if (name === "revealed_card_level_in")

return (cond.values ?? []).includes(e.cardOf(revealed)?.stars);

if (name === "revealed_card_world_is")

return e.cardOf(revealed)?.world_id === cond.world_id;

if (name === "monster" || name === "spell")

return cardTypeEn(e.cardOf(revealed ?? selected)) === name;

if (name === "returned_card_world_is")

return e.cardOf(selected)?.world_id === cond.world_id;

if (name === "drawn_card_filter")

return (ctx.drawn ?? []).some((i) => e.matchesFilter(i, cond.filter ?? {}, ctx));

if (name === "any_selected_card_targeted_by_pending_effect") return false;

if (name === "any_selected_monster_in_defense_position")

return (ctx.selected ?? []).some((i) => i.position === "defense");



// Fusion predicates. new100's clause is evaluated exactly as

// written: materials come from hand/field, so it stays false.

if (name === "any_fusion_material_from_zone" || name === "any_fusion_material_was_on_field")

return (ctx.fusionMaterials ?? []).some((m) =>

m.fromZone === (cond.zone ?? "field"));

if (name === "all_fusion_materials_from_zone")

return (ctx.fusionMaterials ?? []).length > 0 &&

ctx.fusionMaterials.every((m) => m.fromZone === cond.zone);

if (name === "any_fusion_material_was_in_graveyard_before_fusion")

return (ctx.fusionMaterials ?? []).some((m) => m.wasInGraveyardBeforeFusion);

if (name === "any_fusion_material_category_is")

return (ctx.fusionMaterials ?? []).some((m) =>

Array.isArray(m.category) ? m.category.includes(cond.category) : m.category === cond.category);

if (name === "any_fusion_material_level_at_most")

return (ctx.fusionMaterials ?? []).some((m) => m.level != null && m.level <= cond.value);

if (name === "fusion_succeeded" || name === "fusion_summon_succeeded")

return Boolean(ctx.summoned) && !ctx.fusionFailed;

if (name === "summoned_by_fusion")

return (ev.summoned ?? ctx.summoned ?? source)?.summonMethod === "fusion" ||

   ev.method === "fusion";



// Event predicates: summon / attack / battle / destruction.

const summoned = ev.summoned ?? ctx.summoned ?? null;

if (name === "summoned_monster")

return Boolean(summoned) &&

(cond.controller !== "self" || summoned.controller === me) &&

e.matchesFilter(summoned, filter, ctx);

if (name === "summoned_card_is_other_own_monster")

return Boolean(summoned) && summoned !== source &&

summoned.controller === me && e.matchesFilter(summoned, filter, ctx);

if (name === "summoned_card_from_hand_is_own" || name === "own_monster_summoned_from_hand")

return Boolean(summoned) && summoned.controller === me &&

ev.fromZone === "hand" && e.matchesFilter(summoned, filter, ctx);

if (name === "opponent_monster_summoned_from_hand" ||

name === "opponent_summoned_monster_from_hand")

return Boolean(summoned) && summoned.controller === opp && ev.fromZone === "hand";

if (name === "summoning_player_is")

return summoned?.controller === (cond.player === "opponent" ? opp : me);

if (name === "summoned_from_zone") return ev.fromZone === cond.zone;



const attacker = ev.attacker ?? battle?.attacker ?? e.state.attack?.attacker;

const attackTarget = ev.target ?? battle?.target ?? e.state.attack?.target;

if (name === "attacking_player_is" || name === "attack_declared_by_opponent" ||

name === "opponent_attack_declared")

return attacker?.controller === opp;

if (name === "attacking_card_is_source" || name === "attacking_monster_is_source" ||

name === "source_is_attacking" || name === "self_attack_declared" ||

name === "self_attacked")

return attacker === source;

if (name === "attacking_monster_is_own" || name === "own_monster_attack_declared" ||

name === "own_monster_attacking")

return attacker?.controller === me && e.matchesFilter(attacker, filter, ctx);

if (name === "attack_target_is_source") return attackTarget === source;

if (name === "attack_target_is_own_monster" || name === "opponent_attack_targets_own_monster" ||

name === "opponent_attacks_own_monster")

return attackTarget?.controller === me && e.matchesFilter(attackTarget, filter, ctx);

if (name === "attack_target_is_other_own_monster")

return attackTarget?.controller === me && attackTarget !== source &&

e.matchesFilter(attackTarget, filter, ctx);

if (name === "attack_target_filter")

return Boolean(attackTarget) && e.matchesFilter(attackTarget, filter, ctx) &&

(filter.controller !== "self" || attackTarget.controller === me);

if (name === "attack_target_position" || name === "attack_target_position_is")

return attackTarget?.position === cond.position;

if (name === "opponent_declared_direct_attack" || name === "opponent_direct_attack_declared")

return attacker?.controller === opp && !attackTarget;

if (name === "attacking_monster_stronger_than_source")

return attacker && source && e.effectiveAtk(attacker) > e.effectiveAtk(source);

if (name === "previous_attacker_this_battle_phase_was_other_monster")

return Boolean(e.state.lastBattle?.attacker) &&

e.state.lastBattle.attacker !== source &&

e.matchesFilter(e.state.lastBattle.attacker, filter, ctx);

if (name === "source_atk_greater_than_target_def")

return source && attackTarget && e.effectiveAtk(source) > e.effectiveDef(attackTarget);

if (name === "attack_target_def_less_than")

return attackTarget && e.effectiveDef(attackTarget) < cond.value;

if (name === "battle_opponent_position") {

const other = battle?.attacker === source ? battle?.target : battle?.attacker;

return other?.position === cond.position;

}

if (name === "atk_equal_to_battle_opponent")

return battle && e.effectiveAtk(battle.attacker) === e.effectiveAtk(battle.target);

if (name === "self_atk_less_than_battle_opponent")

return battle && e.effectiveAtk(source) < e.effectiveAtk(

battle.attacker === source ? battle.target : battle.attacker);

if (name === "self_survived_battle" || name === "self_survives_battle" ||

name === "source_survived_battle" || name === "attack_target_not_destroyed" ||

name === "defending_monster_survived_battle")

return source?.zone === "monster";

if (name === "self_first_battle_this_turn") return (source?.battlesThisTurn ?? 0) <= 1;

if (name === "battle_damage_dealt_at_least")

return (ev.value ?? 0) >= cond.value;

if (name === "damage_dealt_by_source_to_opponent" ||

name === "self_dealt_battle_damage_to_opponent")

return ev.source === source && ev.player === opp;

if (name === "controller_took_battle_damage") return ev.player === me;



const destroyed = ev.destroyed ?? null;

if (name === "destroyed_card_is_source" || name === "self_destroyed_in_battle" ||

name === "source_destroyed_in_battle" ||

name === "source_destroyed_in_battle_and_sent_to_graveyard")

return destroyed === source || ev.entered === source;

if (name === "destroyed_card_controller_is")

return destroyed?.controller === (cond.controller === "opponent" ? opp : me);

if (name === "destroying_card_is_source") return ev.destroying === source;

if (name === "destroying_card_is_equipped_monster")

return ev.destroying?.uid === source?.equippedTo;

if (name === "destroyed_card_is_own" || name === "destroyed_card_is_own_monster" ||

name === "own_monster_destroyed_in_battle")

return destroyed?.controller === me && e.matchesFilter(destroyed, filter, ctx);

if (name === "destroyed_monster")

return Boolean(destroyed) &&

destroyed.controller === (cond.controller === "opponent" ? opp : me);

if (name === "destroyed_opponent_monster_in_battle" ||

name === "source_destroyed_opponent_monster_in_battle")

return destroyed?.controller === opp &&

(ev.destroying === source || battle?.attacker === source || battle?.target === source);

if (name === "source_destroyed_one_of_selected_monsters_in_battle")

return Boolean(destroyed) && (ctx.selected ?? []).includes(destroyed);

if (name === "destroyed_card_position_was") return true;

if (name === "destroyed_card") return Boolean(destroyed) && e.matchesFilter(destroyed, filter, ctx);



// Graveyard / zone-change / activation predicates.

if (name === "card_entering_graveyard_is_source") return ev.entered === source;

if (name === "entered_from_zone") return ev.fromZone === cond.zone;

if (name === "previous_zone_is") return ev.fromZone === cond.zone;

if (name === "by_card_effect" || name === "sent_by_card_effect")

return ev.by === "card_effect";

if (name === "monster_entered_graveyard")

return Boolean(ev.entered) && isMonsterCard(e.cardOf(ev.entered));

if (name === "card_left_own_graveyard_to_another_zone") return ev.left?.controller === me;

if (name === "other_own_monster_sent_from_field_to_graveyard")

return Boolean(ev.entered) && ev.entered !== source &&

ev.entered.controller === me && ev.fromZone === "monster";

if (name === "opponent_card_sent_from_field_to_graveyard" ||

name === "opponent_sent_card_from_field_to_graveyard")

return Boolean(ev.entered) && ev.entered.controller === opp;

if (name === "returned_by_card_effect") return ev.by === "card_effect";

if (name === "equipped_to_source") return ev.host === source;

if (name === "equipped_monster_changed_battle_position")

return ev.changed?.uid === source?.equippedTo;

if (name === "own_monster_position_changed")

return ev.changed?.controller === me && e.matchesFilter(ev.changed, filter, ctx);

if (name === "targeted_card_is_source") return (ev.targets ?? []).includes(source);

if (name === "targeted_by_opponent_card_effect")

return ev.controller === opp && (ev.targets ?? []).includes(source);

if (name === "opponent_activated_effect" || name === "opponent_effect_activated" ||

name === "opponent_monster_effect_activated")

return ev.controller === opp;

if (name === "opponent_monster_effect_targets_own_card")

return ev.controller === opp && (ev.targets ?? []).some((t) => t.controller === me);

if (name === "opponent_monster_effect_changes_atk_or_def" ||

name === "activating_effect_modifies_atk_or_def")

return (ev.effect?.operations ?? []).some((op) =>

["modify_atk", "modify_def", "transfer_modifier"].includes(op.op));

if (name === "effect_targets_own_monster")

return (ev.targets ?? []).some((t) => t.controller === me && e.matchesFilter(t, filter, ctx));

if (name === "effect_targets_card_in_own_graveyard" ||

name === "effect_would_return_card_from_own_graveyard_to_hand")

return (ev.targets ?? []).some((t) => t.zone === "graveyard" && t.controller === me);

if (name === "opponent_card_effect_in_graveyard")

return ev.activatingCard?.zone === "graveyard" && ev.controller === opp;

if (name === "opponent_battle_phase_start")

return e.state.activePlayer === opp;

if (name === "affected_monster")

return Boolean(ctx.affected ?? ev.affected) &&

e.matchesFilter(ctx.affected ?? ev.affected, filter, ctx);



// Life-point predicates.

if (name === "controller_healed" || name === "controller_gained_life_points" ||

name === "controller_healed_by_own_card_effect")

return ev.player === me && (ev.delta ?? 0) > 0;

if (name === "opponent_gained_life_points")

return ev.player === opp && (ev.delta ?? 0) > 0;

if (name === "healing_source_filter")

return Boolean(ev.source) && e.matchesFilter(ev.source, filter, ctx);



return false;

}



window.PharaohEffectsEngine = EffectsEngine;