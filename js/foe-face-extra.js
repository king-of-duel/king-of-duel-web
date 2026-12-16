/* The foe portrait in the opponent panel.
   ui.js already picks the current foe and swaps poses (base, attack, hurt,
   win, lose) on #foe-face-img. This file only guards the edges: a pose file
   that will not load falls back to that foe's base, and an image element that
   somehow has no source gets one from the foe the player picked. It never
   falls back to the generic arena icon. */
(function () {
  'use strict';
  var LS_FOE = 'pharaoh.foe.v1';
  var FOE_ART = /^(.*\/foes\/[^/]+?)(?:-[a-z0-9]+)?\.webp$/i;

  function foeArt() {
    var id = '';
    try { id = localStorage.getItem(LS_FOE) || ''; } catch (e) { id = ''; }
    var list = window.FOES || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id && list[i].art) { return list[i].art; }
    }
    return '';
  }

  function toBase(img) {
    var src = img.getAttribute('src') || '';
    if (!src) { return false; }
    var m = FOE_ART.exec(src);
    if (!m) { return false; }
    var base = m[1] + '-base.webp';
    if (base === src) { return false; }
    img.setAttribute('data-fell-back', '1');
    img.src = base;
    return true;
  }

  /* error does not bubble, so listen in the capture phase */
  document.addEventListener('error', function (ev) {
    var img = ev.target;
    if (img && img.id === 'foe-face-img') { toBase(img); }
  }, true);

  function seed() {
    var img = document.getElementById('foe-face-img');
    if (!img) { return; }
    if (!img.getAttribute('src')) {
      var art = foeArt();
      if (art) { img.src = art + '-base.webp'; }
    }
  }

  document.addEventListener('DOMContentLoaded', seed);
  setInterval(seed, 500);
})();
