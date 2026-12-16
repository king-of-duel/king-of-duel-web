/* =========================================================================
   WIDE LAYOUT REALIGNMENT (web build only)

   The landscape layer positions every overlay (field, piles, life bars, hand,
   buttons) against the painting drawn with object-fit: contain. The laptop
   layout wants the painting to cover the band, which scales it by
   s = bandH / containH and crops (containW * s - bandW) / 2 from each side.
   This file moves the overlays through the same affine map, so the cells land
   on the painted slots again:

       x' = s * x + dx        dx = (bandW - containW * s) / 2
       y' = s * (y - oy)      oy = (bandH - containH) / 2   (contain letterbox)

   It only runs when html[data-land="on"] and puts everything back otherwise.
   ========================================================================= */
(function () {
  var WRAPPED = ['board-wrap', 'bar-p1', 'bar-p2', 'controls', 'hand-p1', 'peek', 'foe-say', 'medal'];
  var layer = null;
  var NAT_W = 1536, NAT_H = 864;   /* img/board/duel-board.webp */

  function build() {
    if (layer) return layer;
    var game = document.getElementById('screen-game');
    if (!game) return null;
    layer = document.createElement('div');
    layer.id = 'land-layer';
    layer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;transform-origin:0 0;pointer-events:none;';
    game.appendChild(layer);
    WRAPPED.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.style.pointerEvents = 'auto';
      layer.appendChild(el);
    });
    return layer;
  }

  function align() {
    var root = document.documentElement;
    var on = root.getAttribute('data-land') === 'on';
    var game = document.getElementById('screen-game');
    if (!game) return;
    if (!on) {
      if (layer) { layer.style.transform = ''; }
      return;
    }
    var L = build();
    if (!L) return;
    var bandW = game.clientWidth, bandH = game.clientHeight;
    if (!bandW || !bandH) return;
    /* contain size the old rules assumed: the painting fits the width */
    var cw = bandW, ch = Math.round(bandW * NAT_H / NAT_W);
    if (ch > bandH) { ch = bandH; cw = Math.round(bandH * NAT_W / NAT_H); }
    var s = Math.max(bandW / cw, bandH / ch);          /* cover scale */
    var oy = (bandH - ch) / 2;                          /* contain letterbox */
    var dx = (bandW - cw * s) / 2;
    L.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + (-oy * s).toFixed(2) + 'px) scale(' + s.toFixed(5) + ')';
  }

  var t = null;
  function soon() { if (t) clearTimeout(t); t = setTimeout(align, 60); }
  window.addEventListener('resize', soon);
  window.addEventListener('orientationchange', soon);
  document.addEventListener('click', soon, true);
  new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['data-land'] });
  setInterval(align, 900);
  soon();
})();
