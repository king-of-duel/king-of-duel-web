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

  var t = null;
  function soon() { if (t) clearTimeout(t); t = setTimeout(fix, 50); }
  window.addEventListener('resize', soon);
  document.addEventListener('click', soon, true);
  new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['data-land'] });
  setInterval(fix, 700);
  soon();
})();
