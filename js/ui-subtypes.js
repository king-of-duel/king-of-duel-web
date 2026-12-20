/* KING OF DUEL - UI rendering for the new subtypes.

   ui.js (195 KB, not pasted) binds to the DOM ids in index.html:

   #field-deck rows #st-p2 #mon-p2 #mon-p1 #st-p1, #hand-p1,

   #peek, #hand-preview (.pv-face/.pv-name/.pv-stats/.pv-text),

   #zoom-card/#zoom-acts, #deck-grid with #deck-sets/#deck-chips/

   #deck-types, #grave-view/#gv-grid. This file is the additive

   layer ui.js calls when it renders a card element; it changes no

   existing rendering for the 1,670 cards.



   Owner rulings honoured here:

   - Spell/trap element is metadata only: NO element gem, icon or

     colour band is drawn on spell/trap frames; the owner's drawn

     frames stay as they are. Monsters keep their element.

   - Chess race (pawn/king/queen/rook/bishop/knight) is shown as a

     small Arabic race label on the card, from card.race only.

   - Fusion monsters get the fusion frame class; quick-play,

     continuous, equip, field, ritual and counter subtypes get a

     subtype ribbon with the Arabic subtype name.

   - Board geometry is NOT touched here: slot placement stays with

     board916.js/arena-quads.js and the measured grid in

     docs/BOARD-TARGET.md (rows y .191-.368/.389-.573/.597-.794/

     .814-.993, cols x .0752-.2246/.2529-.4014/.4287-.5742/

     .6016-.75/.7773-.9268 of the 1024x1272 plate). */

(function (root) {

  'use strict';



  var SUB_AR = {

    normal: 'عادية', cont: 'مستمرة', equip: 'تجهيز', quick: 'سريعة',

    field: 'ميدان', ritual: 'طقس', counter: 'مضادة'

  };

  var RACE_AR = {

    pawn: 'بيدق', king: 'ملك', queen: 'ملكة',

    rook: 'قلعة', bishop: 'فيل', knight: 'حصان'

  };

  var ELEMENT_AR = {

    fire: 'نار', water: 'ماء', earth: 'أرض',

    wind: 'ريح', light: 'نور', dark: 'ظلام'

  };



  function isFusion(card) {

    return !!card && card.type === 'monster' &&

      (card.programId && card.rarity === 'legend' || card.fusion === true);

  }

  function subtypeOf(card) {

    if (!card || card.type === 'monster') { return null; }

    return SUB_AR[card.sub] ? card.sub : 'normal';

  }



  /* Decorate a rendered card element in place. ui.js calls this

     after building the element for hand/board/peek/zoom/deck-grid

     rendering; safe to call repeatedly. */

  function decorateCardElement(el, card, lang) {

    if (!el || !card) { return el; }

    el.classList.add('card-' + card.type);

    if (card.set) { el.classList.add('set-' + card.set); }

    if (isFusion(card)) { el.classList.add('card-fusion'); }

    var sub = subtypeOf(card);

    if (sub) { el.classList.add('sub-' + sub); }

    el.querySelectorAll('.subtype-ribbon,.race-label,.element-gem')

      .forEach(function (n) { n.remove(); });



    if (sub && sub !== 'normal') {

      var ribbon = document.createElement('span');

      ribbon.className = 'subtype-ribbon sub-' + sub;

      ribbon.textContent = lang === 'en' ? sub : SUB_AR[sub];

      el.appendChild(ribbon);

    }

    if (card.race && RACE_AR[card.race]) {

      var race = document.createElement('span');

      race.className = 'race-label race-' + card.race;

      race.textContent = lang === 'en' ? card.race : RACE_AR[card.race];

      el.appendChild(race);

    }

    /* Element gem: monsters only. Spell/trap frames are the

       owner's drawings and carry no element mark (ruling 6). */

    if (card.type === 'monster' && card.element && ELEMENT_AR[card.element]) {

      var gem = document.createElement('span');

      gem.className = 'element-gem element-' + card.element;

      gem.title = lang === 'en' ? card.element : ELEMENT_AR[card.element];

      el.appendChild(gem);

    }

    return el;

  }



  /* Preview/peek text block (#hand-preview, #peek, #zoom-card):

     name, stats line and effect text, Arabic first, English only

     when the player chose it and a translation exists. */

  function previewModel(card, lang) {

    if (!card) { return { name: '', stats: '', text: '' }; }

    var useEn = lang === 'en' && card.nameEn;

    var stats = '';

    if (card.type === 'monster') {

      stats = (useEn ? 'Level ' : 'المستوى ') + (card.level || 0) +

        ' · ' + (useEn ? 'ATK ' : 'هجوم ') + (card.atk || 0) +

        ' / ' + (useEn ? 'DEF ' : 'دفاع ') + (card.def || 0);

      if (card.race && RACE_AR[card.race]) {

        stats += ' · ' + (useEn ? card.race : RACE_AR[card.race]);

      }

    } else {

      var sub = subtypeOf(card);

      stats = (card.type === 'spell'

        ? (useEn ? 'Spell' : 'تعويذة') : (useEn ? 'Trap' : 'فخ')) +

        (sub && sub !== 'normal'

          ? ' · ' + (useEn ? sub : SUB_AR[sub]) : '');

      /* no element in the stats line for spells/traps either */

    }

    return {

      name: useEn ? card.nameEn : card.name,

      stats: stats,

      text: useEn && card.textEn ? card.textEn : (card.text || '')

    };

  }



  function fillPreview(rootEl, card, lang) {

    if (!rootEl) { return; }

    var model = previewModel(card, lang);

    var name = rootEl.querySelector('.pv-name');

    var stats = rootEl.querySelector('.pv-stats');

    var text = rootEl.querySelector('.pv-text');

    if (name) { name.textContent = model.name; }

    if (stats) { stats.textContent = model.stats; }

    if (text) { text.textContent = model.text; }

    var hint = rootEl.querySelector('.pv-hint');

    if (hint) { hint.style.display = card ? 'none' : ''; }

  }



  /* Deck-builder subtype filter chips (#deck-types): additive

     options ui.js can merge into its existing type filter. */

  var SUBTYPE_FILTERS = [

    { key: 'fusion', ar: 'انصهار', en: 'Fusion',

      match: function (c) { return isFusion(c); } },

    { key: 'quick', ar: 'سريعة', en: 'Quick-Play',

      match: function (c) { return subtypeOf(c) === 'quick'; } },

    { key: 'cont', ar: 'مستمرة', en: 'Continuous',

      match: function (c) { return subtypeOf(c) === 'cont'; } },

    { key: 'equip', ar: 'تجهيز', en: 'Equip',

      match: function (c) { return subtypeOf(c) === 'equip'; } },

    { key: 'field', ar: 'ميدان', en: 'Field',

      match: function (c) { return subtypeOf(c) === 'field'; } },

    { key: 'counter', ar: 'مضادة', en: 'Counter',

      match: function (c) { return subtypeOf(c) === 'counter'; } },

    { key: 'chess-race', ar: 'قطع الشطرنج', en: 'Chess pieces',

      match: function (c) { return !!c.race; } }

  ];



  var CSS = [

    '.subtype-ribbon{position:absolute;top:4%;inset-inline-start:4%;',

    'padding:0 .45em;border-radius:999px;font-size:.62em;line-height:1.7;',

    'background:rgba(10,14,24,.72);color:#f2d98c;border:1px solid rgba(242,217,140,.55);',

    'pointer-events:none;z-index:3}',

    '.subtype-ribbon.sub-quick{color:#9fe8ff;border-color:rgba(159,232,255,.6)}',

    '.subtype-ribbon.sub-counter{color:#ffb3c2;border-color:rgba(255,179,194,.6)}',

    '.subtype-ribbon.sub-field{color:#b7f0b1;border-color:rgba(183,240,177,.6)}',

    '.race-label{position:absolute;bottom:4%;inset-inline-end:4%;',

    'padding:0 .45em;border-radius:999px;font-size:.62em;line-height:1.7;',

    'background:rgba(10,14,24,.72);color:#fff;border:1px solid rgba(255,255,255,.45);',

    'pointer-events:none;z-index:3}',

    '.element-gem{position:absolute;top:4%;inset-inline-end:4%;width:.72em;height:.72em;',

    'border-radius:50%;pointer-events:none;z-index:3;',

    'box-shadow:0 0 0 1px rgba(0,0,0,.45) inset}',

    '.element-fire{background:#e2572b}.element-water{background:#2b7fe2}',

    '.element-earth{background:#8a6a3b}.element-wind{background:#7fd6a4}',

    '.element-light{background:#f6e3a8}.element-dark{background:#4b3a6b}',

    '.card-fusion{outline:2px solid rgba(167,110,255,.75);outline-offset:-2px}'

  ].join('');



  function injectCss() {

    if (typeof document === 'undefined') { return; }

    if (document.getElementById('ui-subtypes-css')) { return; }

    var style = document.createElement('style');

    style.id = 'ui-subtypes-css';

    style.textContent = CSS;

    document.head.appendChild(style);

  }



  root.PharaohUiSubtypes = {

    decorateCardElement: decorateCardElement,

    previewModel: previewModel,

    fillPreview: fillPreview,

    SUBTYPE_FILTERS: SUBTYPE_FILTERS,

    injectCss: injectCss,

    isFusion: isFusion, subtypeOf: subtypeOf

  };

  if (typeof module === 'object' && module.exports) { module.exports = root.PharaohUiSubtypes; }

})(typeof globalThis !== 'undefined' ? globalThis : this);
