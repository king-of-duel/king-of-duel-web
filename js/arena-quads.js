/* The twenty cells of the crystal plate, as fractions of the plate image
   itself (img/arena/plate-land.webp 1300x820, img/arena/plate-port.webp
   900x1281). Corners run top-left, top-right, bottom-right, bottom-left.

   Measured off the plate art, not off a card: each cell's dark interior is
   found as a blob, and the cell's edge is the midpoint between two interiors,
   capped at half the largest border seen (11px), which puts the corner on the
   painted line rather than on the inner glow. The script that produced these
   numbers is tools/measure-arena-cells.py; run it against a new plate with
   `python3 tools/measure-arena-cells.py` and paste the table it prints.
   The old table here was 1.5 to 3 percent narrow and shifted right, which
   left every card standing inside its cell; that is why it was re-measured.

   These quads are used only while the crystal plate is on screen, which is the
   portrait layout: in landscape his own painting is the board and ui.js places
   the cards from CELL_QUADS instead. */
window.KOD_QUADS = [
  {n:1,land:[[23.31, 17.68], [34.38, 17.68], [34.38, 28.78], [23.31, 28.78]],port:[[23.44, 35.36], [34.33, 35.36], [34.33, 40.52], [23.44, 40.52]]},
  {n:2,land:[[34.38, 17.68], [45.15, 17.68], [45.15, 28.78], [34.38, 28.78]],port:[[34.33, 35.36], [45.11, 35.36], [45.11, 40.52], [34.33, 40.52]]},
  {n:3,land:[[45.15, 17.68], [55.62, 17.68], [55.62, 28.78], [45.15, 28.78]],port:[[45.11, 35.36], [55.56, 35.36], [55.56, 40.52], [45.11, 40.52]]},
  {n:4,land:[[55.62, 17.68], [66.38, 17.68], [66.38, 28.78], [55.62, 28.78]],port:[[55.56, 35.36], [66.33, 35.36], [66.33, 40.52], [55.56, 40.52]]},
  {n:5,land:[[66.38, 17.68], [77.31, 17.68], [77.31, 28.78], [66.38, 28.78]],port:[[66.33, 35.36], [77.22, 35.36], [77.22, 40.52], [66.33, 40.52]]},
  {n:6,land:[[20.23, 28.78], [32.85, 28.78], [32.85, 42.32], [20.23, 42.32]],port:[[20.22, 40.52], [32.89, 40.52], [32.89, 46.76], [20.22, 46.76]]},
  {n:7,land:[[32.85, 28.78], [44.62, 28.78], [44.62, 42.32], [32.85, 42.32]],port:[[32.89, 40.52], [44.67, 40.52], [44.67, 46.76], [32.89, 46.76]]},
  {n:8,land:[[44.62, 28.78], [56.15, 28.78], [56.15, 42.32], [44.62, 42.32]],port:[[44.67, 40.52], [56.22, 40.52], [56.22, 46.76], [44.67, 46.76]]},
  {n:9,land:[[56.15, 28.78], [68.00, 28.78], [68.00, 42.32], [56.15, 42.32]],port:[[56.22, 40.52], [68.00, 40.52], [68.00, 46.76], [56.22, 46.76]]},
  {n:10,land:[[68.00, 28.78], [80.46, 28.78], [80.46, 42.32], [68.00, 42.32]],port:[[68.00, 40.52], [80.44, 40.52], [80.44, 46.76], [68.00, 46.76]]},
  {n:11,land:[[17.77, 50.12], [31.00, 50.12], [31.00, 64.76], [17.77, 64.76]],port:[[17.56, 49.73], [30.89, 49.73], [30.89, 56.44], [17.56, 56.44]]},
  {n:12,land:[[31.00, 50.12], [43.92, 50.12], [43.92, 64.76], [31.00, 64.76]],port:[[30.89, 49.73], [43.89, 49.73], [43.89, 56.44], [30.89, 56.44]]},
  {n:13,land:[[43.92, 50.12], [57.00, 50.12], [57.00, 64.76], [43.92, 64.76]],port:[[43.89, 49.73], [57.00, 49.73], [57.00, 56.44], [43.89, 56.44]]},
  {n:14,land:[[57.00, 50.12], [70.15, 50.12], [70.15, 64.76], [57.00, 64.76]],port:[[57.00, 49.73], [70.11, 49.73], [70.11, 56.44], [57.00, 56.44]]},
  {n:15,land:[[70.15, 50.12], [83.23, 50.12], [83.23, 64.76], [70.15, 64.76]],port:[[70.11, 49.73], [83.22, 49.73], [83.22, 56.44], [70.11, 56.44]]},
  {n:16,land:[[16.00, 64.76], [29.69, 64.76], [29.69, 77.68], [16.00, 77.68]],port:[[16.11, 56.44], [29.67, 56.44], [29.67, 62.37], [16.11, 62.37]]},
  {n:17,land:[[29.69, 64.76], [43.46, 64.76], [43.46, 77.68], [29.69, 77.68]],port:[[29.67, 56.44], [43.44, 56.44], [43.44, 62.37], [29.67, 62.37]]},
  {n:18,land:[[43.46, 64.76], [57.69, 64.76], [57.69, 77.68], [43.46, 77.68]],port:[[43.44, 56.44], [57.67, 56.44], [57.67, 62.37], [43.44, 62.37]]},
  {n:19,land:[[57.69, 64.76], [71.69, 64.76], [71.69, 77.68], [57.69, 77.68]],port:[[57.67, 56.44], [71.56, 56.44], [71.56, 62.37], [57.67, 62.37]]},
  {n:20,land:[[71.69, 64.76], [84.92, 64.76], [84.92, 77.68], [71.69, 77.68]],port:[[71.56, 56.44], [84.89, 56.44], [84.89, 62.37], [71.56, 62.37]]},
];
/* ===========================================================================
   His board already carries the perspective: the rows nearer the bottom are
   wider and shallower than the rows above. So the field is not tilted at all.
   His plate is drawn as it is, scaled to fit the field box without cropping a
   single slot row, and every slot is mapped onto the four corners the painter
   measured off his own neon lines. The card inside a slot is a child of the
   slot, so it inherits that same homography: it lies on his board exactly as
   he drew it, and a tap lands where the card looks.
   ========================================================================= */
(function () {
  var PLATE = { land: [1300, 820], port: [900, 1281] };

  function multmm(a, b) {
    var c = [];
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) {
        var s = 0;
        for (var k = 0; k < 3; k++) { s += a[3 * i + k] * b[3 * k + j]; }
        c[3 * i + j] = s;
      }
    }
    return c;
  }
  function multmv(m, v) {
    return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
            m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
            m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  }
  function adj(m) {
    return [
      m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
      m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
      m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]
    ];
  }
  function basisToPoints(p1, p2, p3, p4) {
    var m = [p1[0], p2[0], p3[0], p1[1], p2[1], p3[1], 1, 1, 1];
    var v = multmv(adj(m), [p4[0], p4[1], 1]);
    return multmm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
  }
  function projection(src, dst) {
    return multmm(basisToPoints(dst[0], dst[1], dst[2], dst[3]),
                  adj(basisToPoints(src[0], src[1], src[2], src[3])));
  }
  /* A homography is only defined up to a scale factor, and the two adjugates
     above leave this one about 1e14 times too large. Feeding that to CSS threw
     away every digit that matters: the matrices came out as garbage in the
     billions and the board would have been nonsense if the plate had ever been
     on screen. Normalising by h[8] keeps the same mapping in sane numbers. */
  function matrix3d(h) {
    var s = h[8];
    if (s && isFinite(s) && Math.abs(s) > 1e-12) {
      h = [h[0] / s, h[1] / s, h[2] / s, h[3] / s, h[4] / s,
           h[5] / s, h[6] / s, h[7] / s, 1];
    }
    return 'matrix3d(' + [
      h[0], h[3], 0, h[6],
      h[1], h[4], 0, h[7],
      0, 0, 1, 0,
      h[2], h[5], 0, h[8]
    ].join(',') + ')';
  }

  /* DOM order of the four rows, top to bottom, and the quad rows they carry */
  var ROWS = [['st-p2', 0], ['mon-p2', 5], ['mon-p1', 10], ['st-p1', 15]];

  function plateRect(inner, which) {
    var pw = PLATE[which][0], ph = PLATE[which][1];
    var w = inner.clientWidth, h = inner.clientHeight;
    if (!w || !h) { return null; }
    var s = Math.min(w / pw, h / ph);
    var W = pw * s, H = ph * s;
    return { x: (w - W) / 2, y: (h - H) / 2, w: W, h: H };
  }

  function apply() {
    var root = document.documentElement;
    if (root.getAttribute('data-arena') !== 'crystal') { return; }
    var inner = document.querySelector('#screen-game .field-inner');
    if (!inner) { return; }
    var which = root.getAttribute('data-land') === 'on' ? 'land' : 'port';
    var pr = plateRect(inner, which);
    if (!pr) { return; }
    var plate = document.getElementById('arena-plate');
    if (plate) {
      var want = 'img/arena/plate-' + which + '.webp';
      if (plate.getAttribute('src') !== want) { plate.setAttribute('src', want); }
      plate.style.width = pr.w + 'px';
      plate.style.height = pr.h + 'px';
      plate.style.left = pr.x + 'px';
      plate.style.top = pr.y + 'px';
    }
    /* our live panels sit on his painted ones: they are placed from the
       plate's own on-screen rect, exactly as they were from the art's */
    var scr = document.getElementById('screen-game');
    if (scr) {
      var ir = inner.getBoundingClientRect();
      scr.style.setProperty('--artx', Math.round(ir.left + pr.x) + 'px');
      scr.style.setProperty('--arty', Math.round(ir.top + pr.y) + 'px');
      scr.style.setProperty('--artw', Math.round(pr.w) + 'px');
      scr.style.setProperty('--arth', Math.round(pr.h) + 'px');
    }
    for (var r = 0; r < ROWS.length; r++) {
      var rowEl = document.getElementById(ROWS[r][0]);
      if (!rowEl) { continue; }
      var slots = rowEl.querySelectorAll('.slot');
      for (var c = 0; c < slots.length && c < 5; c++) {
        var q = window.KOD_QUADS[ROWS[r][1] + c];
        if (!q) { continue; }
        var pts = q[which].map(function (p) {
          return [pr.x + p[0] / 100 * pr.w, pr.y + p[1] / 100 * pr.h];
        });
        var w0 = (Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) +
                  Math.hypot(pts[2][0] - pts[3][0], pts[2][1] - pts[3][1])) / 2;
        var h0 = (Math.hypot(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]) +
                  Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])) / 2;
        var el = slots[c];
        el.style.position = 'absolute';
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.width = w0.toFixed(2) + 'px';
        el.style.height = h0.toFixed(2) + 'px';
        el.style.transformOrigin = '0 0';
        el.style.transform = matrix3d(projection(
          [[0, 0], [w0, 0], [w0, h0], [0, h0]], pts));
      }
    }
  }

  window.KOD_APPLY_QUADS = apply;
  window.addEventListener('resize', function () { setTimeout(apply, 60); });
  window.addEventListener('orientationchange', function () { setTimeout(apply, 220); });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(apply, 400); });
  setInterval(apply, 900);
})();
