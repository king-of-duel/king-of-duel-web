/* =========================================================================
   WIDE LAYOUT: give the field slots real hit boxes (web build only).

   hisboard.css sets `html[data-land="on"] .zones > .slot { display: contents }`,
   which flattens the five slot elements of every zone: they measure 0x0, so a
   tap on the field lands on nothing and no card can be placed. Inline !important
   geometry (a CSS rule loses to his !important rule and to the containing
   block) puts each slot back as one fifth of its zone.
   ========================================================================= */
(function () {
  var ZONES = ['st-p2', 'mon-p2', 'mon-p1', 'st-p1'];

  function fix() {
    var on = document.documentElement.getAttribute('data-land') === 'on';
    ZONES.forEach(function (id) {
      var z = document.getElementById(id);
      if (!z) return;
      if (!on) {
        z.style.removeProperty('position');
        [].forEach.call(z.children, function (s) { s.removeAttribute('style'); });
        return;
      }
      /* never touch the zone's own positioning: his rules place it absolutely */
      z.style.removeProperty('position');
      var kids = [].filter.call(z.children, function (s) {
        return s.classList && s.classList.contains('slot');
      });
      var r = z.getBoundingClientRect();
      var w = r.width / 5;
      if (w < 8 || r.height < 8) return;
      kids.forEach(function (s, i) {
        /* fixed geometry straight from the zone's measured box: no dependency on
           which ancestor happens to be the containing block */
        s.style.setProperty('display', 'block', 'important');
        s.style.setProperty('position', 'fixed', 'important');
        s.style.setProperty('top', r.top + 'px', 'important');
        s.style.setProperty('left', (r.left + w * i) + 'px', 'important');
        s.style.setProperty('width', w + 'px', 'important');
        s.style.setProperty('height', r.height + 'px', 'important');
        s.style.setProperty('margin', '0', 'important');
        s.style.setProperty('right', 'auto', 'important');
        s.style.setProperty('bottom', 'auto', 'important');
      });
      /* a transformed/filtered ancestor makes fixed position relative to it, so
         correct once against the slot's own measured box */
      kids.forEach(function (s, i) {
        var sr = s.getBoundingClientRect();
        var wantX = r.left + w * i, wantY = r.top;
        var dx = wantX - sr.left, dy = wantY - sr.top;
        if (Math.abs(dx) > 1) s.style.setProperty('left', (parseFloat(s.style.left) + dx) + 'px', 'important');
        if (Math.abs(dy) > 1) s.style.setProperty('top', (parseFloat(s.style.top) + dy) + 'px', 'important');
      });
    });
  }


  /* ---------------- portrait: slots follow the painted rows ----------------
     In portrait his slot boxes are 66x95 while the painted cell row is
     390x116 (measured), so a summoned card sits in the top corner of its cell
     and taps near the edges miss. Lay the five slots out inside the painted
     row's own rect instead. */
  var PORTRAIT = [
    ['mon-p2', 'b916-layer-opponent-monsters'],
    ['st-p2', 'b916-layer-opponent-spells'],
    ['mon-p1', 'b916-layer-player-monsters'],
    ['st-p1', 'b916-layer-player-spells']
  ];

  function fixPortrait() {
    var p916 = document.documentElement.getAttribute('data-p916') === 'on';
    if (!p916) { return; }
    PORTRAIT.forEach(function (pair) {
      var z = document.getElementById(pair[0]);
      var lay = document.getElementById(pair[1]);
      if (!z || !lay) { return; }
      var lr = lay.getBoundingClientRect();
      if (lr.width < 40 || lr.height < 40) { return; }
      var kids = [].filter.call(z.children, function (s) { return s.classList && s.classList.contains('slot'); });
      if (kids.length !== 5) { return; }
      var padX = lr.width * 0.012, padY = lr.height * 0.04;
      var cw = (lr.width - padX * 2) / 5, ch = lr.height - padY * 2;
      kids.forEach(function (s, i) {
        s.style.setProperty('position', 'fixed', 'important');
        s.style.setProperty('display', 'block', 'important');
        s.style.setProperty('left', (lr.left + padX + cw * i) + 'px', 'important');
        s.style.setProperty('top', (lr.top + padY) + 'px', 'important');
        s.style.setProperty('width', cw + 'px', 'important');
        s.style.setProperty('height', ch + 'px', 'important');
        s.style.setProperty('margin', '0', 'important');
        /* the card keeps his fixed size and centres itself with a translate;
           scale it so it fills the taller cell without touching his rules */
        var card = s.querySelector('.card');
        if (card) {
          var cr = card.getBoundingClientRect();
          var k = cr.height > 4 ? ch / cr.height : 1;
          if (k > 1.02 || k < 0.98) {
            card.style.setProperty('transform', 'translate(-50%, -50%) scale(' + k.toFixed(3) + ')', 'important');
          }
        }
      });
    });
  }

  var t = null;
  function soon() { if (t) clearTimeout(t); t = setTimeout(function () { fix(); fixPortrait(); }, 50); }
  window.addEventListener('resize', soon);
  document.addEventListener('click', soon, true);
  new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['data-land'] });
  setInterval(function () { fix(); fixPortrait(); }, 700);
  soon();
  fixPortrait();
})();
