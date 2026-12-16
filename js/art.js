/* =========================================================================
   روح الفرعون — الرسم
   Every card gets its own illustration, drawn from code, keyed to that card's
   `art` motif (dragon, scorpion, net, pit...). Same id, same picture, forever.
   Nothing here is traced from anything: all shapes are written by hand below.
   ========================================================================= */
(function (root) {
  'use strict';

  var PALETTE = {
    fire:    { deep: '#2a0a04', mid: '#7d1f06', glow: '#ff7a18', spark: '#ffd08a', ink: '#160603' },
    water:   { deep: '#04202b', mid: '#0b4d63', glow: '#31a8c9', spark: '#a8ecff', ink: '#03141a' },
    earth:   { deep: '#1e1608', mid: '#4c3512', glow: '#b98a2e', spark: '#f0d69a', ink: '#120d05' },
    wind:    { deep: '#0a2422', mid: '#145a52', glow: '#38b39a', spark: '#c6f7ea', ink: '#051615' },
    light:   { deep: '#2a2410', mid: '#7d6520', glow: '#ffd35c', spark: '#fff8dc', ink: '#1a1508' },
    dark:    { deep: '#150a1e', mid: '#3d1c52', glow: '#a86ee0', spark: '#e6ccff', ink: '#0c0612' },
    neutral: { deep: '#1a1712', mid: '#4a4038', glow: '#b8a284', spark: '#efe4d0', ink: '#100e0b' }
  };

  function hash(str) {
    var x = 2166136261;
    for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
    return x >>> 0;
  }
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function poly(cx, cy, r, n, rot) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = rot + (i / n) * Math.PI * 2;
      pts.push((cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1));
    }
    return pts.join(' ');
  }
  function star(cx, cy, r1, r2, n, rot) {
    var pts = [];
    for (var i = 0; i < n * 2; i++) {
      var a = rot + (i / (n * 2)) * Math.PI * 2;
      var r = i % 2 ? r2 : r1;
      pts.push((cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1));
    }
    return pts.join(' ');
  }

  /* ---------------- motif library ----------------------------------------
     Each motif draws inside a 100x130 box, centred around (50, 62), and must
     stay readable when the card is only 60 pixels wide on a phone. */
  var MOTIFS = {

    /* ---- creatures ---- */
    dragon: function (o) {
      var p = o.pal;
      o.add('<path d="M50 52 L14 24 L24 60 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 52 L86 24 L76 60 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M46 44 C64 50 66 72 52 82 C44 88 34 90 24 88" fill="none" stroke="' + p.glow + '" stroke-width="9" stroke-linecap="round"/>');
      o.add('<path d="M46 44 C64 50 66 72 52 82 C44 88 34 90 24 88" fill="none" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/>');
      o.add('<path d="M38 40 L50 30 L62 40 L56 54 L44 54 Z" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M44 30 L40 20 M56 30 L60 20" stroke="' + p.spark + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<circle cx="45" cy="42" r="2.6" fill="' + p.spark + '"/><circle cx="55" cy="42" r="2.6" fill="' + p.spark + '"/>');
    },
    serpent: function (o) {
      var p = o.pal;
      o.add('<path d="M30 96 C58 92 34 70 56 62 C74 55 62 40 48 40" fill="none" stroke="' + p.glow + '" stroke-width="11" stroke-linecap="round"/>');
      o.add('<path d="M30 96 C58 92 34 70 56 62 C74 55 62 40 48 40" fill="none" stroke="' + p.spark + '" stroke-width="2.2" opacity="0.5"/>');
      o.add('<path d="M40 32 L60 34 L56 50 L42 48 Z" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M50 48 L50 58 M50 58 L45 63 M50 58 L55 63" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="45" cy="38" r="2.4" fill="' + p.spark + '"/><circle cx="55" cy="39" r="2.4" fill="' + p.spark + '"/>');
    },
    bird: function (o) {
      var p = o.pal;
      o.add('<path d="M50 58 C34 44 18 42 12 52 C24 54 34 64 48 66 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 58 C66 44 82 42 88 52 C76 54 66 64 52 66 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 62 C46 76 44 86 40 96 M50 62 C54 76 56 86 60 96" stroke="' + p.glow + '" stroke-width="4" stroke-linecap="round" fill="none"/>');
      o.add('<ellipse cx="50" cy="58" rx="9" ry="14" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M50 46 L58 40 L50 36 L42 40 Z" fill="' + p.spark + '"/>');
      o.add('<circle cx="47" cy="52" r="2" fill="' + p.spark + '"/><circle cx="53" cy="52" r="2" fill="' + p.spark + '"/>');
    },
    bat: function (o) {
      var p = o.pal;
      o.add('<path d="M50 56 C40 40 24 34 10 40 C20 46 18 56 26 62 C34 68 44 66 50 60 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 56 C60 40 76 34 90 40 C80 46 82 56 74 62 C66 68 56 66 50 60 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<ellipse cx="50" cy="64" rx="8" ry="12" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M44 54 L40 44 M56 54 L60 44" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round"/>');
      o.add('<circle cx="46" cy="62" r="2.2" fill="' + p.spark + '"/><circle cx="54" cy="62" r="2.2" fill="' + p.spark + '"/>');
    },
    scorpion: function (o) {
      var p = o.pal;
      o.add('<path d="M62 78 C82 76 86 56 72 46" fill="none" stroke="' + p.glow + '" stroke-width="6" stroke-linecap="round"/>');
      o.add('<path d="M72 46 L76 36 L68 38 Z" fill="' + p.spark + '"/>');
      o.add('<ellipse cx="48" cy="74" rx="16" ry="10" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M34 70 C26 66 22 62 18 56 M34 78 C26 80 20 82 14 82" stroke="' + p.glow + '" stroke-width="3" fill="none" stroke-linecap="round"/>');
      o.add('<path d="M18 56 L10 50 L16 62 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M40 84 L36 94 M50 84 L50 96 M58 84 L62 94" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<circle cx="40" cy="70" r="2.2" fill="' + p.spark + '"/>');
    },
    turtle: function (o) {
      var p = o.pal;
      o.add('<path d="M24 74 C24 52 76 52 76 74 Z" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="2.5"/>');
      o.add('<path d="M50 54 L50 74 M38 58 L34 74 M62 58 L66 74" stroke="' + p.glow + '" stroke-width="1.6" opacity="0.8"/>');
      o.add('<ellipse cx="50" cy="74" rx="30" ry="6" fill="' + p.ink + '"/>');
      o.add('<path d="M76 70 C86 68 88 60 84 54 C80 50 74 52 74 58 Z" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="82" cy="58" r="2" fill="' + p.spark + '"/>');
      o.add('<path d="M30 78 L28 88 M44 80 L44 90 M58 78 L60 88" stroke="' + p.glow + '" stroke-width="3" stroke-linecap="round"/>');
    },
    fish: function (o) {
      var p = o.pal;
      o.add('<path d="M20 62 C34 44 64 44 78 62 C64 80 34 80 20 62 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.5"/>');
      o.add('<path d="M78 62 L92 50 L88 62 L92 74 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M46 48 C50 38 58 38 60 46" fill="none" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<circle cx="34" cy="60" r="3.4" fill="' + p.spark + '"/><circle cx="34" cy="60" r="1.4" fill="' + p.ink + '"/>');
      o.add('<path d="M44 70 L50 78 M56 70 L60 77" stroke="' + p.glow + '" stroke-width="2" opacity="0.8"/>');
    },
    whale: function (o) {
      var p = o.pal;
      o.add('<path d="M14 66 C26 44 70 42 84 62 C72 80 30 84 14 66 Z" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2.5"/>');
      o.add('<path d="M84 62 L96 48 L92 64 L96 78 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M40 46 C40 34 44 28 50 24 M50 24 C54 30 56 34 56 44" fill="none" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round"/>');
      o.add('<circle cx="30" cy="62" r="3" fill="' + p.spark + '"/>');
      o.add('<path d="M36 74 C48 80 62 78 70 72" fill="none" stroke="' + p.glow + '" stroke-width="2"/>');
    },
    octopus: function (o) {
      var p = o.pal;
      o.add('<path d="M26 60 C26 40 74 40 74 60 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.5"/>');
      o.add('<path d="M30 58 C22 74 26 86 34 92 M42 60 C36 78 40 88 46 94 M58 60 C64 78 60 88 54 94 M70 58 C78 74 74 86 66 92" fill="none" stroke="' + p.glow + '" stroke-width="4.4" stroke-linecap="round"/>');
      o.add('<circle cx="41" cy="52" r="4" fill="' + p.spark + '"/><circle cx="59" cy="52" r="4" fill="' + p.spark + '"/>');
      o.add('<circle cx="41" cy="52" r="1.6" fill="' + p.ink + '"/><circle cx="59" cy="52" r="1.6" fill="' + p.ink + '"/>');
    },
    shell: function (o) {
      var p = o.pal;
      o.add('<path d="M50 96 L24 62 C24 40 76 40 76 62 Z" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="2.5"/>');
      o.add('<path d="M50 96 L38 52 M50 96 L50 46 M50 96 L62 52 M50 96 L26 66 M50 96 L74 66" stroke="' + p.glow + '" stroke-width="1.6" opacity="0.85"/>');
      o.add('<circle cx="50" cy="94" r="5" fill="' + p.spark + '"/>');
    },
    urchin: function (o) {
      var p = o.pal, i;
      for (i = 0; i < 14; i++) {
        var a = (i / 14) * Math.PI * 2;
        o.add('<line x1="' + (50 + Math.cos(a) * 14).toFixed(1) + '" y1="' + (62 + Math.sin(a) * 14).toFixed(1) +
          '" x2="' + (50 + Math.cos(a) * 34).toFixed(1) + '" y2="' + (62 + Math.sin(a) * 34).toFixed(1) +
          '" stroke="' + p.glow + '" stroke-width="3" stroke-linecap="round"/>');
      }
      o.add('<circle cx="50" cy="62" r="15" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<circle cx="45" cy="59" r="2.4" fill="' + p.spark + '"/><circle cx="55" cy="59" r="2.4" fill="' + p.spark + '"/>');
    },
    wolf: function (o) {
      var p = o.pal;
      o.add('<path d="M28 70 C34 58 58 58 66 70 C70 78 62 84 46 84 C34 84 26 78 28 70 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M64 62 L78 54 L80 66 L70 70 Z" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M66 54 L64 42 L72 50 M76 52 L78 40 L84 50" fill="' + p.glow + '" opacity="0.9"/>');
      o.add('<circle cx="74" cy="58" r="2.2" fill="' + p.spark + '"/>');
      o.add('<path d="M28 72 C20 66 16 58 18 50" fill="none" stroke="' + p.glow + '" stroke-width="4" stroke-linecap="round"/>');
      o.add('<path d="M34 84 L32 96 M44 84 L44 96 M58 84 L58 96 M66 82 L68 94" stroke="' + p.glow + '" stroke-width="3.4" stroke-linecap="round"/>');
    },
    camel: function (o) {
      var p = o.pal;
      o.add('<path d="M22 74 C22 64 34 60 48 60 C56 52 66 56 70 62 C78 64 80 72 78 78 L26 78 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M76 66 C82 58 82 46 78 38 C74 44 72 56 72 64 Z" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="76" cy="36" r="5" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<circle cx="78" cy="35" r="1.6" fill="' + p.spark + '"/>');
      o.add('<path d="M30 78 L30 94 M42 78 L42 94 M64 78 L64 94 M74 78 L74 94" stroke="' + p.glow + '" stroke-width="3.4" stroke-linecap="round"/>');
    },
    warrior: function (o) {
      var p = o.pal;
      o.add('<path d="M34 92 C34 74 44 66 50 66 C56 66 66 74 66 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<circle cx="50" cy="56" r="10" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<circle cx="46" cy="55" r="1.8" fill="' + p.spark + '"/><circle cx="54" cy="55" r="1.8" fill="' + p.spark + '"/>');
      o.add('<path d="M74 34 L74 84 M68 44 L80 44" stroke="' + p.spark + '" stroke-width="4" stroke-linecap="round"/>');
      o.add('<path d="M74 34 L74 42" stroke="' + p.glow + '" stroke-width="6" stroke-linecap="round"/>');
      o.add('<path d="M26 70 L18 88 L30 88 Z" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
    },
    knight: function (o) {
      var p = o.pal;
      o.add('<path d="M32 94 C32 76 42 68 50 68 C58 68 68 76 68 94 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M40 66 C40 50 60 50 60 66 Z" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M40 58 L60 58 M50 50 L50 58" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<path d="M50 66 L50 46" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<path d="M30 74 L22 60 L26 56 L36 70 Z" fill="' + p.glow + '" opacity="0.9"/>');
      o.add('<circle cx="50" cy="60" r="2" fill="' + p.spark + '"/>');
    },
    mage: function (o) {
      var p = o.pal;
      o.add('<path d="M34 96 L50 60 L66 96 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 60 C42 52 42 42 50 36 C58 42 58 52 50 60 Z" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<circle cx="47" cy="48" r="1.8" fill="' + p.spark + '"/><circle cx="53" cy="48" r="1.8" fill="' + p.spark + '"/>');
      o.add('<path d="M72 96 L72 40" stroke="' + p.glow + '" stroke-width="3.4" stroke-linecap="round"/>');
      o.add('<circle cx="72" cy="34" r="7" fill="' + p.spark + '"/>');
      o.add('<circle cx="72" cy="34" r="12" fill="none" stroke="' + p.glow + '" stroke-width="1.4" opacity="0.7"/>');
    },
    merfolk: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="52" r="10" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M40 44 L44 36 L50 42 L56 36 L60 44" fill="' + p.spark + '"/>');
      o.add('<path d="M50 62 C42 72 42 84 50 92 C58 84 58 72 50 62 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 92 C40 96 32 96 26 92 C34 88 42 86 50 84 C58 86 66 88 74 92 C68 96 60 96 50 92 Z" fill="' + p.glow + '" opacity="0.9"/>');
      o.add('<circle cx="46" cy="51" r="1.8" fill="' + p.spark + '"/><circle cx="54" cy="51" r="1.8" fill="' + p.spark + '"/>');
    },
    giant: function (o) {
      var p = o.pal;
      o.add('<path d="M26 96 C26 70 36 60 50 60 C64 60 74 70 74 96 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<circle cx="50" cy="46" r="11" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2.2"/>');
      o.add('<circle cx="46" cy="45" r="2" fill="' + p.spark + '"/><circle cx="54" cy="45" r="2" fill="' + p.spark + '"/>');
      o.add('<circle cx="22" cy="80" r="9" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="78" cy="80" r="9" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M42 60 L58 60" stroke="' + p.spark + '" stroke-width="2" opacity="0.6"/>');
    },
    golem: function (o) {
      var p = o.pal;
      o.add('<rect x="30" y="62" width="40" height="34" rx="4" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<rect x="36" y="44" width="28" height="20" rx="4" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<rect x="14" y="66" width="12" height="22" rx="3" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<rect x="74" y="66" width="12" height="22" rx="3" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M42 52 L46 60 L42 68 M56 52 L52 60 L56 68" stroke="' + p.spark + '" stroke-width="2.2" fill="none"/>');
      o.add('<circle cx="42" cy="50" r="2" fill="' + p.spark + '"/><circle cx="58" cy="50" r="2" fill="' + p.spark + '"/>');
    },
    elemental: function (o) {
      var p = o.pal;
      o.add('<path d="M50 24 C64 44 76 56 70 74 C64 92 36 92 30 74 C24 56 36 44 50 24 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<path d="M50 44 C58 56 62 64 58 74 C54 82 46 82 42 74 C38 64 42 56 50 44 Z" fill="' + p.spark + '" opacity="0.9"/>');
      o.add('<circle cx="50" cy="66" r="6" fill="' + p.ink + '"/>');
      o.add('<circle cx="50" cy="66" r="2.6" fill="' + p.spark + '"/>');
    },
    ghost: function (o) {
      var p = o.pal;
      o.add('<path d="M32 92 L32 58 C32 42 68 42 68 58 L68 92 C62 86 58 92 54 86 C50 92 46 86 42 92 C38 86 34 92 32 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4" opacity="0.95"/>');
      o.add('<ellipse cx="43" cy="60" rx="5" ry="6" fill="' + p.spark + '"/>');
      o.add('<ellipse cx="57" cy="60" rx="5" ry="6" fill="' + p.spark + '"/>');
      o.add('<ellipse cx="43" cy="61" rx="2" ry="2.6" fill="' + p.ink + '"/>');
      o.add('<ellipse cx="57" cy="61" rx="2" ry="2.6" fill="' + p.ink + '"/>');
      o.add('<path d="M44 74 C48 78 52 78 56 74" stroke="' + p.spark + '" stroke-width="2" fill="none"/>');
    },
    rock: function (o) {
      var p = o.pal;
      o.add('<polygon points="22,88 34,58 58,50 78,66 74,90" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<path d="M40 62 L48 76 L42 88 M58 56 L60 72 L72 78" stroke="' + p.spark + '" stroke-width="1.8" fill="none" opacity="0.8"/>');
      o.add('<polygon points="14,94 22,86 26,94" fill="' + p.glow + '"/>');
      o.add('<polygon points="78,94 84,84 90,94" fill="' + p.glow + '" opacity="0.8"/>');
    },
    worm: function (o) {
      var p = o.pal;
      o.add('<path d="M24 88 C34 88 34 70 44 70 C54 70 54 52 64 52 C74 52 76 40 70 34" fill="none" stroke="' + p.mid + '" stroke-width="14" stroke-linecap="round"/>');
      o.add('<path d="M24 88 C34 88 34 70 44 70 C54 70 54 52 64 52 C74 52 76 40 70 34" fill="none" stroke="' + p.glow + '" stroke-width="2" stroke-linecap="round" opacity="0.7"/>');
      o.add('<circle cx="70" cy="34" r="9" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<circle cx="67" cy="32" r="1.8" fill="' + p.spark + '"/><circle cx="74" cy="32" r="1.8" fill="' + p.spark + '"/>');
      o.add('<path d="M64 40 L60 46 M76 40 L80 46" stroke="' + p.spark + '" stroke-width="2"/>');
    },
    spiral: function (o) {
      var p = o.pal, d = 'M50 62', i;
      for (i = 0; i < 34; i++) {
        var a = i * 0.42, r = 2 + i * 1.15;
        d += ' L' + (50 + Math.cos(a) * r).toFixed(1) + ' ' + (62 + Math.sin(a) * r * 1.1).toFixed(1);
      }
      o.add('<path d="' + d + '" fill="none" stroke="' + p.glow + '" stroke-width="4.4" stroke-linecap="round"/>');
      o.add('<circle cx="50" cy="62" r="4" fill="' + p.spark + '"/>');
    },

    /* ---- spells ---- */
    bolt: function (o) {
      var p = o.pal;
      o.add('<polygon points="56,20 34,64 50,64 42,104 70,54 54,54 64,20" fill="' + p.glow + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<polygon points="56,26 40,60 52,60 46,92 64,56 52,56 60,26" fill="' + p.spark + '" opacity="0.45"/>');
    },
    fireball: function (o) {
      var p = o.pal;
      o.add('<path d="M50 30 C64 30 74 42 74 56 C74 72 62 84 50 84 C38 84 26 72 26 56 C26 42 36 30 50 30 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M50 44 C58 44 62 50 62 57 C62 66 56 72 50 72 C44 72 38 66 38 57 C38 50 42 44 50 44 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M40 84 C36 94 30 98 22 100 M50 88 C50 96 48 100 44 104 M60 84 C64 94 70 96 78 98" stroke="' + p.glow + '" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>');
    },
    wave: function (o) {
      var p = o.pal, i;
      for (i = 0; i < 4; i++) {
        var y = 40 + i * 16;
        o.add('<path d="M12 ' + y + ' C26 ' + (y - 14) + ' 34 ' + (y + 14) + ' 50 ' + y +
          ' C66 ' + (y - 14) + ' 74 ' + (y + 14) + ' 88 ' + y + '" fill="none" stroke="' +
          (i % 2 ? p.spark : p.glow) + '" stroke-width="' + (4 - i * 0.4).toFixed(1) + '" stroke-linecap="round"/>');
      }
    },
    shield: function (o) {
      var p = o.pal;
      o.add('<path d="M50 24 L78 34 L78 62 C78 82 62 96 50 102 C38 96 22 82 22 62 L22 34 Z" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="2.6"/>');
      o.add('<path d="M50 40 L50 88 M34 58 L66 58" stroke="' + p.spark + '" stroke-width="5" stroke-linecap="round"/>');
      o.add('<path d="M50 24 L78 34 L78 62 C78 82 62 96 50 102 Z" fill="' + p.glow + '" opacity="0.25"/>');
    },
    heal: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="62" r="30" fill="none" stroke="' + p.glow + '" stroke-width="2" opacity="0.55"/>');
      o.add('<circle cx="50" cy="62" r="22" fill="none" stroke="' + p.glow + '" stroke-width="1.4" opacity="0.35"/>');
      o.add('<path d="M50 40 L50 84 M28 62 L72 62" stroke="' + p.spark + '" stroke-width="12" stroke-linecap="round"/>');
    },
    cards: function (o) {
      var p = o.pal;
      o.add('<rect x="20" y="46" width="34" height="48" rx="4" fill="' + p.deep + '" stroke="' + p.glow + '" stroke-width="2" transform="rotate(-14 37 70)"/>');
      o.add('<rect x="34" y="40" width="34" height="48" rx="4" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2" transform="rotate(-4 51 64)"/>');
      o.add('<rect x="48" y="44" width="34" height="48" rx="4" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2" transform="rotate(8 65 68)"/>');
      o.add('<path d="M58 58 L70 58 M58 66 L70 66 M58 74 L66 74" stroke="' + p.spark + '" stroke-width="2" transform="rotate(8 65 68)"/>');
    },
    portal: function (o) {
      var p = o.pal;
      o.add('<ellipse cx="50" cy="62" rx="30" ry="36" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<ellipse cx="50" cy="62" rx="21" ry="27" fill="none" stroke="' + p.glow + '" stroke-width="1.6" opacity="0.7"/>');
      o.add('<ellipse cx="50" cy="62" rx="11" ry="16" fill="' + p.spark + '" opacity="0.85"/>');
      o.add('<circle cx="50" cy="62" r="4" fill="' + p.ink + '"/>');
    },
    quake: function (o) {
      var p = o.pal;
      o.add('<path d="M10 92 L34 92 L40 80 L52 96 L62 84 L74 92 L90 92" fill="none" stroke="' + p.glow + '" stroke-width="4" stroke-linejoin="round"/>');
      o.add('<path d="M30 88 L26 70 M50 88 L56 66 M70 88 L66 72" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round"/>');
      o.add('<polygon points="42,26 62,34 58,52 38,46" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M20 44 L28 40 M76 40 L84 44" stroke="' + p.spark + '" stroke-width="2" opacity="0.7"/>');
    },
    storm: function (o) {
      var p = o.pal;
      o.add('<circle cx="38" cy="44" r="14" fill="' + p.mid + '"/><circle cx="58" cy="40" r="17" fill="' + p.mid + '"/><circle cx="72" cy="48" r="12" fill="' + p.mid + '"/>');
      o.add('<path d="M50 56 L40 78 L50 78 L44 96 L64 72 L54 72 L60 56 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M26 66 L22 84 M74 66 L70 84 M86 58 L84 74" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>');
    },
    ice: function (o) {
      var p = o.pal;
      o.add('<polygon points="50,22 74,44 66,84 34,84 26,44" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<path d="M50 22 L50 84 M26 44 L74 44 M34 84 L66 44 M66 84 L34 44" stroke="' + p.spark + '" stroke-width="1.5" opacity="0.75"/>');
      o.add('<path d="M50 40 L58 56 L50 72 L42 56 Z" fill="' + p.spark + '" opacity="0.7"/>');
    },
    sun: function (o) {
      var p = o.pal, i;
      for (i = 0; i < 12; i++) {
        var a = (i / 12) * Math.PI * 2;
        o.add('<line x1="' + (50 + Math.cos(a) * 22).toFixed(1) + '" y1="' + (62 + Math.sin(a) * 22).toFixed(1) +
          '" x2="' + (50 + Math.cos(a) * 34).toFixed(1) + '" y2="' + (62 + Math.sin(a) * 34).toFixed(1) +
          '" stroke="' + p.glow + '" stroke-width="3.4" stroke-linecap="round"/>');
      }
      o.add('<circle cx="50" cy="62" r="17" fill="' + p.spark + '"/>');
      o.add('<circle cx="50" cy="62" r="9" fill="' + p.glow + '"/>');
    },
    power: function (o) {
      var p = o.pal;
      o.add('<path d="M50 26 L72 52 L58 52 L58 70 L42 70 L42 52 L28 52 Z" fill="' + p.glow + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M34 88 L50 74 L66 88" fill="none" stroke="' + p.spark + '" stroke-width="3.4" stroke-linecap="round"/>');
      o.add('<path d="M34 100 L50 86 L66 100" fill="none" stroke="' + p.spark + '" stroke-width="2.6" stroke-linecap="round" opacity="0.6"/>');
    },
    wings: function (o) {
      var p = o.pal;
      o.add('<path d="M50 88 C34 84 18 70 16 44 C32 50 44 62 50 76 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M50 88 C66 84 82 70 84 44 C68 50 56 62 50 76 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M50 84 L50 36" stroke="' + p.spark + '" stroke-width="3.4" stroke-linecap="round"/>');
      o.add('<path d="M30 60 L44 68 M70 60 L56 68" stroke="' + p.spark + '" stroke-width="1.8" opacity="0.7"/>');
    },
    blast: function (o) {
      var p = o.pal;
      o.add('<polygon points="' + star(50, 62, 36, 14, 9, 0.2) + '" fill="' + p.glow + '"/>');
      o.add('<polygon points="' + star(50, 62, 20, 8, 7, 0.9) + '" fill="' + p.spark + '"/>');
      o.add('<circle cx="50" cy="62" r="6" fill="' + p.ink + '"/>');
    },
    mana: function (o) {
      var p = o.pal;
      o.add('<path d="M50 22 C64 46 74 58 74 72 C74 86 62 96 50 96 C38 96 26 86 26 72 C26 58 36 46 50 22 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M50 44 C58 58 64 66 64 74 C64 82 58 88 50 88 C42 88 36 82 36 74 C36 66 42 58 50 44 Z" fill="' + p.spark + '" opacity="0.85"/>');
      o.add('<circle cx="50" cy="72" r="5" fill="' + p.ink + '"/>');
    },
    skull: function (o) {
      var p = o.pal;
      o.add('<path d="M28 58 C28 38 72 38 72 58 C72 70 66 74 64 80 L36 80 C34 74 28 70 28 58 Z" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<circle cx="40" cy="58" r="7" fill="' + p.spark + '"/><circle cx="60" cy="58" r="7" fill="' + p.spark + '"/>');
      o.add('<circle cx="40" cy="58" r="3" fill="' + p.ink + '"/><circle cx="60" cy="58" r="3" fill="' + p.ink + '"/>');
      o.add('<path d="M44 80 L44 90 M50 80 L50 92 M56 80 L56 90" stroke="' + p.spark + '" stroke-width="2.4"/>');
    },

    /* ---- traps ---- */
    net: function (o) {
      var p = o.pal, i;
      o.add('<rect x="18" y="34" width="64" height="60" rx="6" fill="none" stroke="' + p.glow + '" stroke-width="3"/>');
      for (i = 1; i < 5; i++) {
        o.add('<line x1="' + (18 + i * 12.8) + '" y1="34" x2="' + (18 + i * 12.8) + '" y2="94" stroke="' + p.glow + '" stroke-width="1.4" opacity="0.75"/>');
        o.add('<line x1="18" y1="' + (34 + i * 12) + '" x2="82" y2="' + (34 + i * 12) + '" stroke="' + p.glow + '" stroke-width="1.4" opacity="0.75"/>');
      }
      o.add('<circle cx="50" cy="64" r="8" fill="' + p.spark + '"/>');
      o.add('<path d="M18 34 L10 26 M82 34 L90 26" stroke="' + p.spark + '" stroke-width="2.4"/>');
    },
    pit: function (o) {
      var p = o.pal, i;
      o.add('<ellipse cx="50" cy="74" rx="34" ry="18" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2.6"/>');
      for (i = 0; i < 5; i++) {
        var x = 24 + i * 13;
        o.add('<polygon points="' + x + ',76 ' + (x + 6) + ',54 ' + (x + 12) + ',76" fill="' + p.spark + '" opacity="0.85"/>');
      }
      o.add('<path d="M20 44 L30 38 M80 44 L70 38" stroke="' + p.glow + '" stroke-width="2" opacity="0.6"/>');
    },
    mirror: function (o) {
      var p = o.pal;
      o.add('<ellipse cx="50" cy="62" rx="26" ry="34" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="2.6"/>');
      o.add('<path d="M36 44 C42 52 42 72 36 82" fill="none" stroke="' + p.spark + '" stroke-width="3" opacity="0.8"/>');
      o.add('<path d="M60 40 L62 50 L72 52 L62 54 L60 64 L58 54 L48 52 L58 50 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M50 96 L50 106" stroke="' + p.glow + '" stroke-width="4"/>');
    },
    bomb: function (o) {
      var p = o.pal;
      o.add('<circle cx="48" cy="72" r="24" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<circle cx="40" cy="64" r="7" fill="' + p.spark + '" opacity="0.55"/>');
      o.add('<path d="M56 50 C62 40 70 40 74 32" fill="none" stroke="' + p.glow + '" stroke-width="3.4" stroke-linecap="round"/>');
      o.add('<polygon points="' + star(76, 28, 8, 3, 5, 0.4) + '" fill="' + p.spark + '"/>');
      o.add('<path d="M30 96 L66 96" stroke="' + p.glow + '" stroke-width="2" opacity="0.5"/>');
    },
    eye: function (o) {
      var p = o.pal;
      o.add('<path d="M14 62 C30 40 70 40 86 62 C70 84 30 84 14 62 Z" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2.6"/>');
      o.add('<circle cx="50" cy="62" r="13" fill="' + p.glow + '"/>');
      o.add('<circle cx="50" cy="62" r="6" fill="' + p.ink + '"/>');
      o.add('<circle cx="46" cy="58" r="2.4" fill="' + p.spark + '"/>');
      o.add('<path d="M50 34 L50 24 M34 38 L28 30 M66 38 L72 30" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round"/>');
    },
    thorn: function (o) {
      var p = o.pal, i;
      for (i = 0; i < 7; i++) {
        var a = -Math.PI / 2 + (i - 3) * 0.42;
        o.add('<polygon points="50,72 ' + (50 + Math.cos(a) * 12).toFixed(1) + ',' + (72 + Math.sin(a) * 12).toFixed(1) +
          ' ' + (50 + Math.cos(a) * 40).toFixed(1) + ',' + (72 + Math.sin(a) * 40).toFixed(1) + '" fill="' + p.glow + '"/>');
      }
      o.add('<circle cx="50" cy="76" r="12" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<path d="M24 96 L76 96" stroke="' + p.glow + '" stroke-width="3" opacity="0.6"/>');
    },
    snare: function (o) {
      var p = o.pal;
      o.add('<ellipse cx="50" cy="66" rx="26" ry="20" fill="none" stroke="' + p.glow + '" stroke-width="4.4"/>');
      o.add('<path d="M50 46 L50 26" stroke="' + p.glow + '" stroke-width="4" stroke-linecap="round"/>');
      o.add('<path d="M32 58 L36 66 L42 58 L48 66 L54 58 L60 66 L66 58" fill="none" stroke="' + p.spark + '" stroke-width="2.4" stroke-linejoin="round"/>');
      o.add('<ellipse cx="50" cy="66" rx="26" ry="20" fill="none" stroke="' + p.spark + '" stroke-width="1.2" opacity="0.6"/>');
    },
    rune: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="62" r="32" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<circle cx="50" cy="62" r="24" fill="none" stroke="' + p.glow + '" stroke-width="1.2" opacity="0.6"/>');
      o.add('<path d="M50 40 L50 84 M38 52 L62 72 M62 52 L38 72" stroke="' + p.spark + '" stroke-width="3" stroke-linecap="round"/>');
      o.add('<circle cx="50" cy="62" r="4" fill="' + p.spark + '"/>');
    },
    /* ---- the last shared families, split one per card ---- */
    sanddragon: function (o) {
      var p = o.pal;
      o.add('<path d="M22 84 C30 66 44 58 56 60 C64 61 70 56 72 48" fill="none" stroke="' + p.mid + '" stroke-width="9" stroke-linecap="round"/>');
      o.add('<path d="M22 84 C30 66 44 58 56 60 C64 61 70 56 72 48" fill="none" stroke="' + p.glow + '" stroke-width="2" stroke-dasharray="4 5"/>');
      o.add('<path d="M72 48 C78 40 88 40 92 46 C86 50 80 54 74 56 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 58 L44 40 L58 46 Z" fill="' + p.spark + '" opacity="0.85"/>');
      o.add('<circle cx="86" cy="46" r="2.2" fill="' + p.spark + '"/>');
    },
    flooddragon: function (o) {
      var p = o.pal;
      o.add('<path d="M50 24 C58 44 44 56 50 74 C54 86 66 88 74 82" fill="none" stroke="' + p.mid + '" stroke-width="10" stroke-linecap="round"/>');
      o.add('<path d="M50 24 C58 44 44 56 50 74 C54 86 66 88 74 82" fill="none" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M74 82 C84 78 90 84 88 92 C80 90 74 90 70 88 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M20 92 C30 86 42 94 52 88 C62 82 72 92 82 86" fill="none" stroke="' + p.glow + '" stroke-width="2.4" opacity="0.8"/>');
      o.add('<circle cx="46" cy="34" r="2.2" fill="' + p.spark + '"/>');
    },
    rockdragon: function (o) {
      var p = o.pal;
      o.add('<path d="M24 84 L36 50 L58 44 L76 58 L72 84 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M36 50 L44 66 L34 84 M44 66 L66 60" fill="none" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.7"/>');
      o.add('<path d="M58 44 L62 30 L70 42 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M76 58 L88 50 L86 62 Z" fill="' + p.glow + '"/>');
      o.add('<circle cx="52" cy="62" r="2.6" fill="' + p.spark + '"/>');
    },
    stoneknight: function (o) {
      var p = o.pal;
      o.add('<rect x="38" y="26" width="24" height="22" rx="4" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M44 36 L50 36 M56 36 L62 36" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<path d="M32 92 L32 56 L68 56 L68 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 56 L50 92 M32 70 L68 70" stroke="' + p.spark + '" stroke-width="1.4" opacity="0.6"/>');
    },
    windblade: function (o) {
      var p = o.pal;
      o.add('<path d="M28 92 L68 28" stroke="' + p.spark + '" stroke-width="4" stroke-linecap="round"/>');
      o.add('<path d="M28 92 L24 84 M68 28 L60 34" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<path d="M30 40 C44 32 56 40 70 34 M26 58 C42 50 56 58 72 52" fill="none" stroke="' + p.glow + '" stroke-width="2" opacity="0.75"/>');
      o.add('<circle cx="34" cy="78" r="2.4" fill="' + p.spark + '"/>');
    },
    dustvortex: function (o) {
      var p = o.pal;
      o.add('<path d="M22 34 C44 24 66 34 78 30" fill="none" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<path d="M26 52 C46 42 68 52 78 46" fill="none" stroke="' + p.spark + '" stroke-width="2.6"/>');
      o.add('<path d="M32 70 C50 60 68 70 74 64" fill="none" stroke="' + p.glow + '" stroke-width="2.2" opacity="0.7"/>');
      o.add('<path d="M40 88 C52 80 64 88 68 82" fill="none" stroke="' + p.spark + '" stroke-width="2" opacity="0.5"/>');
      o.add('<circle cx="30" cy="30" r="1.8" fill="' + p.spark + '"/><circle cx="72" cy="58" r="1.6" fill="' + p.spark + '"/>');
    },
    cyclone: function (o) {
      var p = o.pal;
      o.add('<path d="M50 20 C34 34 30 48 40 58 C50 68 66 62 66 74 C66 86 54 92 42 94" fill="none" stroke="' + p.mid + '" stroke-width="7" stroke-linecap="round"/>');
      o.add('<path d="M50 20 C34 34 30 48 40 58 C50 68 66 62 66 74 C66 86 54 92 42 94" fill="none" stroke="' + p.spark + '" stroke-width="1.8"/>');
      o.add('<path d="M74 40 L82 32 M70 58 L80 54" stroke="' + p.glow + '" stroke-width="2" stroke-linecap="round" opacity="0.7"/>');
      o.add('<circle cx="50" cy="20" r="3" fill="' + p.spark + '"/>');
    },
    coralward: function (o) {
      var p = o.pal;
      o.add('<path d="M50 92 L50 56" stroke="' + p.mid + '" stroke-width="6" stroke-linecap="round"/>');
      o.add('<path d="M50 56 C42 46 34 44 26 48 M50 56 C58 46 66 44 74 48 M50 62 C44 54 36 52 30 56 M50 62 C56 54 64 52 70 56" fill="none" stroke="' + p.glow + '" stroke-width="3" stroke-linecap="round"/>');
      o.add('<circle cx="26" cy="48" r="2.6" fill="' + p.spark + '"/><circle cx="74" cy="48" r="2.6" fill="' + p.spark + '"/>');
      o.add('<path d="M36 86 C44 80 56 80 64 86" fill="none" stroke="' + p.spark + '" stroke-width="2" opacity="0.7"/>');
    },
    stoneshield: function (o) {
      var p = o.pal;
      o.add('<path d="M50 24 L74 34 L74 62 C74 80 62 90 50 96 C38 90 26 80 26 62 L26 34 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 34 L62 40 L62 60 C62 72 56 80 50 84 Z" fill="' + p.spark + '" opacity="0.35"/>');
      o.add('<path d="M38 44 L50 56 L44 66" fill="none" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.7"/>');
    },
    wardspell: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="62" r="26" fill="none" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<circle cx="50" cy="62" r="18" fill="none" stroke="' + p.spark + '" stroke-width="1.4" opacity="0.8"/>');
      o.add('<path d="M50 40 L58 62 L50 84 L42 62 Z" fill="' + p.spark + '" opacity="0.9"/>');
      o.add('<path d="M26 30 L34 38 M74 30 L66 38 M26 94 L34 86 M74 94 L66 86" stroke="' + p.glow + '" stroke-width="2" stroke-linecap="round"/>');
    },
    tidedraw: function (o) {
      var p = o.pal;
      o.add('<path d="M14 56 C26 46 40 56 52 48 C64 40 76 50 88 44" fill="none" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<path d="M14 74 C26 64 40 74 52 66 C64 58 76 68 88 62" fill="none" stroke="' + p.spark + '" stroke-width="2.6" opacity="0.85"/>');
      o.add('<rect x="40" y="80" width="20" height="16" rx="2" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M50 84 L50 92" stroke="' + p.spark + '" stroke-width="1.6"/>');
    },
    gustdraw: function (o) {
      var p = o.pal;
      o.add('<rect x="34" y="46" width="18" height="24" rx="2" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<rect x="52" y="36" width="18" height="34" rx="2" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2" opacity="0.9"/>');
      o.add('<path d="M20 92 C34 84 48 92 60 84 C70 78 80 84 86 80" fill="none" stroke="' + p.glow + '" stroke-width="2.4" opacity="0.8"/>');
      o.add('<path d="M24 30 L32 24 M70 26 L78 32" stroke="' + p.spark + '" stroke-width="2" stroke-linecap="round"/>');
    },
    wanderer: function (o) {
      var p = o.pal;
      o.add('<circle cx="46" cy="40" r="8" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M34 92 C34 68 58 68 58 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M66 30 L66 92" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<circle cx="66" cy="26" r="5" fill="' + p.spark + '"/>');
      o.add('<path d="M24 60 C30 56 34 60 32 66 C36 66 38 70 34 74" fill="none" stroke="' + p.spark + '" stroke-width="1.8" opacity="0.7"/>');
    },

    /* ---- the rest of the pool: one drawing per card ---- */
    pebble: function (o) {
      var p = o.pal;
      o.add('<ellipse cx="50" cy="70" rx="26" ry="18" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M36 66 L46 74 L40 82 M58 62 L64 72" fill="none" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.7"/>');
      o.add('<ellipse cx="42" cy="64" rx="6" ry="3" fill="' + p.spark + '" opacity="0.35"/>');
    },
    boulder: function (o) {
      var p = o.pal;
      o.add('<path d="M18 88 L26 46 L48 34 L74 48 L82 88 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M26 46 L48 62 L44 88 M48 62 L74 48" fill="none" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.75"/>');
      o.add('<path d="M56 40 L60 30 L66 40" fill="' + p.spark + '" opacity="0.5"/>');
    },
    rolling: function (o) {
      var p = o.pal;
      o.add('<circle cx="40" cy="74" r="16" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<circle cx="68" cy="80" r="11" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<circle cx="62" cy="52" r="8" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M14 58 L34 52 M20 44 L40 40" stroke="' + p.spark + '" stroke-width="2" opacity="0.6" stroke-linecap="round"/>');
    },
    warcamel: function (o) {
      var p = o.pal;
      o.add('<path d="M26 76 C26 60 34 54 44 54 C50 54 54 50 58 46 C62 42 70 44 72 50 L72 56 C66 56 62 60 62 66 L62 76" fill="none" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<path d="M26 66 L26 80 M34 68 L34 82 M56 70 L56 82 M64 70 L64 82" stroke="' + p.glow + '" stroke-width="2.4" stroke-linecap="round"/>');
      o.add('<path d="M34 56 L52 56 L52 66 L34 66 Z" fill="' + p.spark + '" opacity="0.85"/>');
      o.add('<circle cx="70" cy="48" r="2.4" fill="' + p.spark + '"/>');
    },
    herder: function (o) {
      var p = o.pal;
      o.add('<circle cx="34" cy="44" r="8" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M22 92 C22 70 46 70 46 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M52 92 L52 46" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<path d="M64 74 C64 64 70 60 76 60 C82 60 86 64 86 72 L86 78" fill="none" stroke="' + p.spark + '" stroke-width="2.6"/>');
      o.add('<path d="M64 78 L64 90 M86 78 L86 90" stroke="' + p.spark + '" stroke-width="2.2" stroke-linecap="round"/>');
    },
    caravan: function (o) {
      var p = o.pal;
      o.add('<circle cx="70" cy="34" r="10" fill="' + p.spark + '" opacity="0.5"/>');
      o.add('<path d="M14 84 C14 72 20 68 28 68 C34 68 38 64 42 60 C46 56 52 58 54 64 L54 68 C48 68 44 72 44 78 L44 84" fill="none" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<path d="M58 88 C58 78 64 74 70 74 C76 74 80 78 80 86 L80 90" fill="none" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M20 90 L20 82 M40 90 L40 82 M66 92 L66 86 M78 92 L78 86" stroke="' + p.glow + '" stroke-width="2" stroke-linecap="round"/>');
    },
    smoke: function (o) {
      var p = o.pal;
      o.add('<path d="M50 92 C34 92 24 82 28 70 C30 62 38 58 44 58 C44 48 52 42 60 44 C66 34 82 36 84 48 C92 52 92 66 84 72 C88 82 80 92 68 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<ellipse cx="44" cy="70" rx="3.6" ry="4.6" fill="' + p.spark + '"/><ellipse cx="62" cy="70" rx="3.6" ry="4.6" fill="' + p.spark + '"/>');
      o.add('<path d="M46 82 C50 86 56 86 60 82" fill="none" stroke="' + p.spark + '" stroke-width="2"/>');
    },
    seafog: function (o) {
      var p = o.pal;
      o.add('<path d="M10 52 C26 44 42 58 58 50 C72 44 82 50 90 54" fill="none" stroke="' + p.glow + '" stroke-width="3" opacity="0.9"/>');
      o.add('<path d="M8 68 C26 60 44 74 60 66 C74 60 84 66 92 70" fill="none" stroke="' + p.spark + '" stroke-width="2.6" opacity="0.75"/>');
      o.add('<path d="M12 84 C28 76 46 90 62 82 C74 76 84 82 90 86" fill="none" stroke="' + p.glow + '" stroke-width="2.2" opacity="0.55"/>');
      o.add('<circle cx="36" cy="40" r="2.4" fill="' + p.spark + '" opacity="0.7"/><circle cx="64" cy="36" r="1.8" fill="' + p.spark + '" opacity="0.6"/>');
    },
    furnace: function (o) {
      var p = o.pal;
      o.add('<path d="M24 88 L24 44 C24 36 76 36 76 44 L76 88 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M34 88 L34 66 C34 58 66 58 66 66 L66 88 Z" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M50 84 C42 78 42 70 50 62 C58 70 58 78 50 84 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M20 40 L80 40" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round"/>');
    },
    mudgiant: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="34" r="11" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M30 92 C30 62 70 62 70 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M30 68 C22 74 20 82 22 92 M70 68 C78 74 80 82 78 92" fill="none" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<path d="M42 80 C46 84 54 84 58 80" fill="none" stroke="' + p.spark + '" stroke-width="2" opacity="0.8"/>');
    },
    lavagiant: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="32" r="11" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M28 92 C28 60 72 60 72 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 62 L44 74 L52 78 L46 92 M60 66 L66 80" fill="none" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<circle cx="46" cy="30" r="2" fill="' + p.spark + '"/><circle cx="54" cy="30" r="2" fill="' + p.spark + '"/>');
    },
    oasis: function (o) {
      var p = o.pal;
      o.add('<ellipse cx="50" cy="86" rx="34" ry="10" fill="' + p.glow + '" opacity="0.35"/>');
      o.add('<path d="M50 84 L50 44" stroke="' + p.mid + '" stroke-width="4"/>');
      o.add('<path d="M50 44 C38 34 24 34 16 42 C28 42 40 46 50 52 C60 46 72 42 84 42 C76 34 62 34 50 44 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M28 90 C38 84 62 84 72 90" fill="none" stroke="' + p.spark + '" stroke-width="2" opacity="0.8"/>');
    },
    silverfish: function (o) {
      var p = o.pal;
      o.add('<path d="M22 62 C34 46 62 46 74 62 C62 78 34 78 22 62 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M74 62 L90 50 L86 62 L90 74 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M40 50 L36 74 M52 48 L50 76 M64 50 L62 74" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.8"/>');
      o.add('<circle cx="32" cy="60" r="3" fill="' + p.spark + '"/>');
    },
    shark: function (o) {
      var p = o.pal;
      o.add('<path d="M14 66 C30 50 60 50 76 62 C64 74 34 78 14 66 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M52 54 L58 34 L66 56 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M76 62 L92 54 L86 62 L92 70 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M26 70 L34 74 M42 72 L50 76" stroke="' + p.spark + '" stroke-width="1.8" opacity="0.8"/>');
      o.add('<circle cx="26" cy="62" r="2.4" fill="' + p.spark + '"/>');
    },
    tidelturtle: function (o) {
      var p = o.pal;
      o.add('<path d="M24 74 C24 52 76 52 76 74 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M18 84 C28 76 40 84 50 78 C60 72 72 82 82 76" fill="none" stroke="' + p.spark + '" stroke-width="2.6" opacity="0.85"/>');
      o.add('<path d="M76 70 C86 68 88 60 84 54 C80 50 74 52 74 58 Z" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="82" cy="58" r="2" fill="' + p.spark + '"/>');
    },
    mountainturtle: function (o) {
      var p = o.pal;
      o.add('<path d="M20 76 L34 46 L50 60 L62 40 L80 76 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 60 L50 76 M34 46 L42 76" stroke="' + p.spark + '" stroke-width="1.4" opacity="0.6"/>');
      o.add('<path d="M80 72 C90 70 92 62 88 56 C84 52 78 54 78 60 Z" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M28 80 L26 90 M48 80 L48 90 M66 80 L68 90" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round"/>');
    },
    sparkbolt: function (o) {
      var p = o.pal;
      o.add('<path d="M56 20 L34 66 L50 66 L42 100 L70 54 L52 54 Z" fill="' + p.spark + '"/>');
      o.add('<circle cx="34" cy="34" r="2.4" fill="' + p.glow + '"/><circle cx="70" cy="86" r="2" fill="' + p.glow + '"/>');
      o.add('<path d="M22 52 L32 56 M74 40 L66 44" stroke="' + p.glow + '" stroke-width="2" stroke-linecap="round" opacity="0.7"/>');
    },
    pebblebolt: function (o) {
      var p = o.pal;
      o.add('<circle cx="46" cy="62" r="16" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M38 56 L50 66 L44 74" fill="none" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.8"/>');
      o.add('<path d="M68 46 L84 38 M70 62 L88 60 M68 78 L84 86" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round" opacity="0.75"/>');
    },
    fuelgem: function (o) {
      var p = o.pal;
      o.add('<path d="M50 34 L74 56 L50 94 L26 56 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 34 L50 94 M26 56 L74 56" stroke="' + p.spark + '" stroke-width="1.2" opacity="0.6"/>');
      o.add('<path d="M50 52 C56 60 54 68 50 74 C46 68 44 60 50 52 Z" fill="' + p.spark + '"/>');
    },
    deal: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="62" r="22" fill="none" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<circle cx="50" cy="62" r="13" fill="' + p.mid + '" stroke="' + p.spark + '" stroke-width="1.6"/>');
      o.add('<path d="M44 62 L50 56 L56 62 L50 68 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M20 62 L30 56 M80 62 L70 68" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round"/>');
    },
    colddrop: function (o) {
      var p = o.pal;
      o.add('<path d="M50 24 C64 44 70 56 64 70 C60 80 40 80 36 70 C30 56 36 44 50 24 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 46 L50 66 M41 56 L59 56 M43 49 L57 63 M57 49 L43 63" stroke="' + p.spark + '" stroke-width="2" stroke-linecap="round"/>');
    },
    mend: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="62" r="26" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 44 L50 80 M34 62 L66 62" stroke="' + p.spark + '" stroke-width="7" stroke-linecap="round"/>');
      o.add('<circle cx="50" cy="62" r="34" fill="none" stroke="' + p.spark + '" stroke-width="1" opacity="0.4"/>');
    },
    root: function (o) {
      var p = o.pal;
      o.add('<path d="M50 20 L50 62" stroke="' + p.mid + '" stroke-width="5"/>');
      o.add('<path d="M50 62 C40 74 30 78 20 86 M50 62 C60 74 70 78 80 86 M50 62 L50 96 M50 70 C44 78 40 86 38 94 M50 70 C56 78 60 86 62 94" fill="none" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<circle cx="50" cy="24" r="5" fill="' + p.spark + '"/>');
    },
    warcry: function (o) {
      var p = o.pal;
      o.add('<path d="M26 44 L58 30 L58 82 L26 68 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M62 40 C72 48 72 64 62 72 M70 32 C86 46 86 66 70 80" fill="none" stroke="' + p.spark + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<circle cx="34" cy="56" r="3" fill="' + p.spark + '"/>');
    },
    sandstorm: function (o) {
      var p = o.pal;
      o.add('<path d="M22 44 C40 32 62 40 76 34" fill="none" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<path d="M18 62 C40 48 64 58 82 50" fill="none" stroke="' + p.spark + '" stroke-width="2.6" opacity="0.85"/>');
      o.add('<path d="M24 80 C44 68 66 76 80 70" fill="none" stroke="' + p.glow + '" stroke-width="2.2" opacity="0.6"/>');
      o.add('<circle cx="34" cy="34" r="1.8" fill="' + p.spark + '"/><circle cx="62" cy="70" r="2.2" fill="' + p.spark + '"/><circle cx="72" cy="44" r="1.6" fill="' + p.spark + '"/>');
    },
    greatstorm: function (o) {
      var p = o.pal;
      o.add('<path d="M28 56 C22 44 34 32 46 36 C50 24 70 24 74 38 C86 38 88 56 76 58 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M50 60 L40 80 L50 80 L44 100 L64 74 L52 74 L58 60 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M28 68 L20 80 M72 66 L80 78" stroke="' + p.spark + '" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>');
    },

    /* ---- warriors, one drawing per card ---- */
    swordsman: function (o) {
      var p = o.pal;
      o.add('<circle cx="46" cy="44" r="9" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M32 92 C32 68 60 68 60 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M64 40 L64 86" stroke="' + p.spark + '" stroke-width="3.4" stroke-linecap="round"/>');
      o.add('<path d="M58 40 L70 40" stroke="' + p.spark + '" stroke-width="3"/>');
      o.add('<path d="M26 72 L40 72 L33 88 Z" fill="' + p.glow + '" opacity="0.85"/>');
    },
    axeman: function (o) {
      var p = o.pal;
      o.add('<circle cx="44" cy="44" r="9" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M30 92 C30 68 58 68 58 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M64 30 L64 92" stroke="' + p.spark + '" stroke-width="3.2" stroke-linecap="round"/>');
      o.add('<path d="M64 34 C78 34 84 44 78 52 C72 44 68 40 64 40 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M64 34 C52 34 46 42 50 50 C56 44 60 40 64 40 Z" fill="' + p.spark + '" opacity="0.85"/>');
    },
    spearman: function (o) {
      var p = o.pal;
      o.add('<circle cx="40" cy="46" r="8.5" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M27 92 C27 70 53 70 53 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M62 22 L62 96" stroke="' + p.spark + '" stroke-width="2.8" stroke-linecap="round"/>');
      o.add('<path d="M62 14 L68 28 L56 28 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M56 34 L68 34" stroke="' + p.glow + '" stroke-width="2" opacity="0.8"/>');
    },
    bowman: function (o) {
      var p = o.pal;
      o.add('<circle cx="42" cy="46" r="8.5" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M29 92 C29 70 55 70 55 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M70 30 C84 50 84 74 70 94" fill="none" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<path d="M70 30 L70 94" stroke="' + p.spark + '" stroke-width="1.2" opacity="0.8"/>');
      o.add('<path d="M52 62 L78 62" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<path d="M78 62 L72 58 M78 62 L72 66" stroke="' + p.spark + '" stroke-width="2"/>');
    },
    shieldbearer: function (o) {
      var p = o.pal;
      o.add('<circle cx="38" cy="42" r="8" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M26 92 C26 66 50 66 50 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M56 34 L80 34 L80 66 C80 82 68 90 56 94 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M68 42 L68 82 M60 54 L76 54" stroke="' + p.spark + '" stroke-width="2.4"/>');
    },
    duelist: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="46" r="9" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M36 92 C36 68 64 68 64 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M28 30 L44 62 M72 30 L56 62" stroke="' + p.spark + '" stroke-width="3" stroke-linecap="round"/>');
      o.add('<circle cx="50" cy="66" r="3.4" fill="' + p.glow + '"/>');
      o.add('<path d="M24 26 L32 34 M76 26 L68 34" stroke="' + p.glow + '" stroke-width="2"/>');
    },
    hammerer: function (o) {
      var p = o.pal;
      o.add('<circle cx="44" cy="44" r="9" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M30 92 C30 68 58 68 58 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M66 34 L66 92" stroke="' + p.spark + '" stroke-width="3" stroke-linecap="round"/>');
      o.add('<rect x="54" y="22" width="24" height="13" rx="3" fill="' + p.glow + '"/>');
    },
    mercenary: function (o) {
      var p = o.pal;
      o.add('<path d="M36 44 C36 30 56 30 56 44 L58 52 L34 52 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M32 92 C32 70 60 70 60 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="70" cy="58" r="9" fill="none" stroke="' + p.spark + '" stroke-width="2.4"/>');
      o.add('<path d="M70 54 L70 62 M67 58 L73 58" stroke="' + p.spark + '" stroke-width="1.8"/>');
      o.add('<path d="M24 40 L34 34" stroke="' + p.glow + '" stroke-width="2"/>');
    },

    /* ---- mages, one drawing per card ---- */
    oracle: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="70" r="18" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<circle cx="50" cy="70" r="11" fill="' + p.glow + '" opacity="0.35"/>');
      o.add('<circle cx="50" cy="70" r="4" fill="' + p.spark + '"/>');
      o.add('<path d="M26 96 C34 84 44 82 50 82 C56 82 66 84 74 96" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M34 26 L38 20 M66 26 L62 20 M50 18 L50 26" stroke="' + p.spark + '" stroke-width="2" stroke-linecap="round"/>');
    },
    hooded: function (o) {
      var p = o.pal;
      o.add('<path d="M50 22 C64 22 72 34 72 48 L70 60 L30 60 L28 48 C28 34 36 22 50 22 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<ellipse cx="50" cy="48" rx="10" ry="8" fill="' + p.ink + '"/>');
      o.add('<circle cx="46" cy="47" r="2" fill="' + p.spark + '"/><circle cx="54" cy="47" r="2" fill="' + p.spark + '"/>');
      o.add('<path d="M34 60 C34 82 66 82 66 60" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 92 L50 104" stroke="' + p.glow + '" stroke-width="2.4"/>');
    },
    scrollmage: function (o) {
      var p = o.pal;
      o.add('<circle cx="44" cy="42" r="8.5" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M30 92 C30 70 58 70 58 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<rect x="56" y="52" width="34" height="26" rx="3" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M62 60 L84 60 M62 66 L80 66 M62 72 L74 72" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.9"/>');
      o.add('<path d="M56 52 L56 78 M90 52 L90 78" stroke="' + p.glow + '" stroke-width="3"/>');
    },
    stormmage: function (o) {
      var p = o.pal;
      o.add('<circle cx="46" cy="44" r="9" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M32 92 C32 70 60 70 60 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M68 24 L58 50 L68 50 L56 84 L80 46 L68 46 L76 24 Z" fill="' + p.spark + '"/>');
    },
    sage: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="40" r="9" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M42 48 C42 62 58 62 58 48 Z" fill="' + p.spark + '" opacity="0.85"/>');
      o.add('<path d="M34 92 C34 70 66 70 66 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<rect x="34" y="66" width="32" height="20" rx="2" fill="' + p.ink + '" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M50 66 L50 86" stroke="' + p.spark + '" stroke-width="1.6"/>');
      o.add('<path d="M32 30 L34 22 L50 26 L66 22 L68 30" fill="' + p.glow + '" opacity="0.9"/>');
    },
    witch: function (o) {
      var p = o.pal;
      o.add('<path d="M32 40 L50 16 L68 40 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M28 40 L72 40" stroke="' + p.spark + '" stroke-width="3" stroke-linecap="round"/>');
      o.add('<circle cx="50" cy="52" r="8" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M36 92 C36 68 64 68 64 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M34 74 C42 68 58 68 66 74" fill="none" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<circle cx="50" cy="82" r="3" fill="' + p.spark + '"/>');
    },

    /* ---- birds ---- */
    eagle: function (o) {
      var p = o.pal;
      o.add('<path d="M50 56 C40 44 24 40 10 44 C22 52 26 60 30 68 C36 62 44 60 50 60 C56 60 64 62 70 68 C74 60 78 52 90 44 C76 40 60 44 50 56 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<ellipse cx="50" cy="62" rx="9" ry="12" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="50" cy="46" r="6" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 50 L54 56 L46 56 Z" fill="' + p.spark + '"/>');
    },
    hawk: function (o) {
      var p = o.pal;
      o.add('<path d="M50 44 C42 34 30 32 20 36 C30 42 32 50 34 56 C40 52 46 52 50 52 C54 52 60 52 66 56 C68 50 70 42 80 36 C70 32 58 34 50 44 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 52 L50 86" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<circle cx="50" cy="40" r="5.4" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 44 L56 50 L44 50 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M44 66 L50 78 L56 66" fill="none" stroke="' + p.spark + '" stroke-width="2"/>');
    },
    dove: function (o) {
      var p = o.pal;
      o.add('<path d="M30 66 C30 50 46 42 58 46 C66 48 72 54 74 60 C66 58 60 60 56 64 C50 70 40 74 30 66 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="70" cy="54" r="6" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M76 54 L84 52 L76 58 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M44 60 C40 44 34 36 26 30 C30 44 34 54 40 62 Z" fill="' + p.glow + '" opacity="0.85"/>');
      o.add('<path d="M34 76 L28 88 M46 78 L44 90" stroke="' + p.glow + '" stroke-width="2.2" stroke-linecap="round"/>');
    },
    roc: function (o) {
      var p = o.pal;
      o.add('<path d="M50 52 C36 34 16 26 4 30 C16 40 20 52 24 64 C32 56 42 54 50 56 C58 54 68 56 76 64 C80 52 84 40 96 30 C84 26 64 34 50 52 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<ellipse cx="50" cy="64" rx="10" ry="14" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="50" cy="46" r="7" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M56 46 L66 50 L56 54 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M42 78 L38 96 M58 78 L62 96" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round"/>');
    },
    vulture: function (o) {
      var p = o.pal;
      o.add('<path d="M50 58 C42 44 28 38 14 40 C24 48 26 58 28 68 C36 62 44 62 50 64 C56 62 64 62 72 68 C74 58 76 48 86 40 C72 38 58 44 50 58 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M42 30 C46 34 54 34 58 30" fill="' + p.ink + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<circle cx="50" cy="42" r="6" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 46 C54 48 54 54 50 56 C46 54 46 48 50 46 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M50 64 L50 92" stroke="' + p.glow + '" stroke-width="3"/>');
    },
    heron: function (o) {
      var p = o.pal;
      o.add('<path d="M40 96 C40 76 48 60 58 50 C64 44 70 40 74 38" fill="none" stroke="' + p.glow + '" stroke-width="3.4" stroke-linecap="round"/>');
      o.add('<circle cx="76" cy="34" r="6" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M82 34 L92 32 L82 38 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M46 66 C34 62 26 66 20 74 C32 74 40 74 48 70 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M36 96 L48 96 M40 96 L40 88" stroke="' + p.spark + '" stroke-width="2.4" stroke-linecap="round"/>');
    },

    /* ---- merfolk ---- */
    mermaid: function (o) {
      var p = o.pal;
      o.add('<circle cx="50" cy="40" r="9" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M38 52 C38 70 50 74 50 84 C50 74 62 70 62 52 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M50 84 C42 92 34 92 28 96 C36 96 44 96 50 90 C56 96 64 96 72 96 C66 92 58 92 50 84 Z" fill="' + p.glow + '"/>');
      o.add('<path d="M34 30 C40 22 60 22 66 30" fill="none" stroke="' + p.spark + '" stroke-width="2" opacity="0.8"/>');
      o.add('<circle cx="44" cy="58" r="2.4" fill="' + p.spark + '"/><circle cx="56" cy="64" r="2" fill="' + p.spark + '"/>');
    },
    waverider: function (o) {
      var p = o.pal;
      o.add('<path d="M18 78 C28 66 40 66 50 78 C60 90 72 90 84 78" fill="none" stroke="' + p.glow + '" stroke-width="3"/>');
      o.add('<circle cx="50" cy="44" r="8" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M40 56 C40 66 60 66 60 56 L60 74 L40 74 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M62 40 L74 28" stroke="' + p.spark + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<path d="M22 62 C30 56 38 58 42 64" fill="none" stroke="' + p.spark + '" stroke-width="2" opacity="0.8"/>');
    },
    deepqueen: function (o) {
      var p = o.pal;
      o.add('<path d="M36 40 L44 26 L50 38 L56 26 L64 40 Z" fill="' + p.spark + '"/>');
      o.add('<circle cx="50" cy="46" r="8.5" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M34 92 C34 68 66 68 66 92 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2"/>');
      o.add('<path d="M40 74 C46 80 54 80 60 74" fill="none" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M30 58 C22 64 20 74 24 84 M70 58 C78 64 80 74 76 84" fill="none" stroke="' + p.glow + '" stroke-width="2"/>');
    },

    /* ---- the elemental family, split so no two of them share a drawing ---- */
    spark: function (o) {
      var p = o.pal;
      o.add('<path d="M50 18 L56 50 L88 62 L56 70 L50 100 L44 70 L12 62 L44 50 Z" fill="' + p.spark + '" opacity="0.95"/>');
      o.add('<path d="M50 40 L53 58 L70 64 L53 68 L50 84 L47 68 L30 64 L47 58 Z" fill="#fff8e0"/>');
      o.add('<circle cx="26" cy="34" r="2.6" fill="' + p.glow + '"/><circle cx="76" cy="88" r="2" fill="' + p.glow + '"/>');
      o.add('<circle cx="70" cy="30" r="1.6" fill="' + p.spark + '"/><circle cx="30" cy="92" r="1.6" fill="' + p.spark + '"/>');
    },
    ember: function (o) {
      var p = o.pal;
      o.add('<path d="M50 22 L78 40 L78 78 L50 96 L22 78 L22 40 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.4"/>');
      o.add('<path d="M50 34 L64 44 L58 62 L66 74 L50 84 L34 74 L42 62 L36 44 Z" fill="' + p.spark + '" opacity="0.9"/>');
      o.add('<path d="M50 44 L56 58 L50 70 L44 58 Z" fill="#fff6dd"/>');
      o.add('<circle cx="50" cy="58" r="20" fill="none" stroke="' + p.glow + '" stroke-width="1" opacity="0.5"/>');
    },
    wisp: function (o) {
      var p = o.pal;
      o.add('<path d="M50 20 C66 40 74 56 68 72 C63 86 50 92 44 100 C36 88 26 74 30 58 C33 44 42 32 50 20 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<ellipse cx="43" cy="58" rx="3.4" ry="4.6" fill="' + p.spark + '"/><ellipse cx="57" cy="58" rx="3.4" ry="4.6" fill="' + p.spark + '"/>');
      o.add('<path d="M44 72 C47 76 53 76 56 72" fill="none" stroke="' + p.spark + '" stroke-width="2" stroke-linecap="round"/>');
      o.add('<path d="M50 30 C56 40 58 48 56 54" fill="none" stroke="' + p.spark + '" stroke-width="1.2" opacity="0.6"/>');
    },
    lamp: function (o) {
      var p = o.pal;
      o.add('<path d="M30 74 C30 62 44 54 50 54 C56 54 70 62 70 74 C70 84 62 90 50 90 C38 90 30 84 30 74 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M70 70 C80 66 86 60 88 52" fill="none" stroke="' + p.glow + '" stroke-width="3" stroke-linecap="round"/>');
      o.add('<path d="M30 72 C22 70 16 66 14 60" fill="none" stroke="' + p.glow + '" stroke-width="3" stroke-linecap="round"/>');
      o.add('<path d="M50 50 C56 40 52 30 46 24 C58 28 64 40 58 50 Z" fill="' + p.spark + '"/>');
      o.add('<circle cx="50" cy="74" r="7" fill="' + p.spark + '" opacity="0.9"/>');
    },
    jar: function (o) {
      var p = o.pal;
      o.add('<path d="M34 40 L66 40 L70 74 C70 84 60 90 50 90 C40 90 30 84 30 74 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M30 48 L70 48" stroke="' + p.spark + '" stroke-width="2"/>');
      o.add('<path d="M50 44 C46 30 40 22 32 18 M50 44 C54 32 60 24 68 20" fill="none" stroke="' + p.spark + '" stroke-width="2.6" stroke-linecap="round"/>');
      o.add('<circle cx="50" cy="70" r="9" fill="none" stroke="' + p.spark + '" stroke-width="1.6" opacity="0.7"/>');
      o.add('<path d="M44 70 C47 66 53 66 56 70" fill="none" stroke="' + p.spark + '" stroke-width="1.6"/>');
    },
    ore: function (o) {
      var p = o.pal;
      o.add('<path d="M22 82 L34 44 L54 34 L74 50 L80 82 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M34 44 L46 62 L40 82 M46 62 L74 50" fill="none" stroke="' + p.spark + '" stroke-width="1.4" opacity="0.7"/>');
      o.add('<path d="M52 40 L58 30 L64 42 Z" fill="' + p.spark + '"/>');
      o.add('<path d="M26 68 L34 62 L40 72 Z" fill="' + p.spark + '" opacity="0.85"/>');
    },
    breeze: function (o) {
      var p = o.pal;
      o.add('<path d="M16 44 C34 32 52 48 70 38 C78 34 84 36 88 40" fill="none" stroke="' + p.spark + '" stroke-width="3.4" stroke-linecap="round"/>');
      o.add('<path d="M14 62 C32 50 50 66 68 56 C76 52 82 54 86 58" fill="none" stroke="' + p.glow + '" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>');
      o.add('<path d="M20 80 C36 70 52 84 68 76 C76 72 82 74 86 78" fill="none" stroke="' + p.spark + '" stroke-width="2" stroke-linecap="round" opacity="0.7"/>');
      o.add('<path d="M74 26 L80 18 L82 28 Z" fill="' + p.spark + '" opacity="0.9"/>');
    },
    dust: function (o) {
      var p = o.pal;
      o.add('<path d="M50 30 C64 34 72 46 68 58 C64 70 50 74 40 68" fill="none" stroke="' + p.glow + '" stroke-width="2.6"/>');
      o.add('<path d="M40 68 C30 62 30 50 38 44 C44 40 52 42 54 48" fill="none" stroke="' + p.spark + '" stroke-width="2.2"/>');
      o.add('<circle cx="58" cy="50" r="3" fill="' + p.spark + '"/>');
      o.add('<circle cx="30" cy="30" r="2" fill="' + p.glow + '"/><circle cx="72" cy="36" r="1.8" fill="' + p.glow + '"/>');
      o.add('<circle cx="66" cy="82" r="2.4" fill="' + p.spark + '" opacity="0.8"/><circle cx="34" cy="84" r="1.6" fill="' + p.spark + '" opacity="0.7"/>');
      o.add('<circle cx="50" cy="62" r="18" fill="none" stroke="' + p.glow + '" stroke-width="0.8" opacity="0.35"/>');
    },
    whirl: function (o) {
      var p = o.pal;
      o.add('<path d="M32 26 L68 26 L42 60 L64 60 L34 96 L44 66 L22 66 Z" fill="' + p.mid + '" stroke="' + p.glow + '" stroke-width="2.2"/>');
      o.add('<path d="M30 40 C40 34 58 34 66 42" fill="none" stroke="' + p.spark + '" stroke-width="1.8" opacity="0.85"/>');
      o.add('<path d="M28 74 C40 68 58 68 66 76" fill="none" stroke="' + p.spark + '" stroke-width="1.8" opacity="0.7"/>');
      o.add('<circle cx="50" cy="52" r="4" fill="' + p.spark + '"/>');
    },

  };

  /* ---------------- card frame + art ---------------- */
  var cache = Object.create(null);

  /* the illustration slot: an external PNG per card (art/<id>.png), with the
     code-drawn SVG as the fallback until that PNG exists. The art window is
     100x76 units — the top 58% of a 100x130 card — so motifs are scaled to
     sit centred inside it instead of being cropped. */
  var missing = Object.create(null);

  function isTokenCard(card) { return !!(card && (card.token || card.rarity === 'token')); }
  /* every token shares one painting: his own token art, cropped to the
     illustration window */
  function artSrc(card) {
    return isTokenCard(card) ? 'art/token-stone.webp' : 'art/' + card.id + '.webp';
  }

  /* webp first (small in the APK), then a plain png, then the drawn SVG */
  function noArt(img, id) {
    if (img.getAttribute('data-try') !== 'png') {
      img.setAttribute('data-try', 'png');
      img.src = 'art/' + id + '.png';
      return;
    }
    img.parentNode && img.parentNode.removeChild(img);
    missing[id] = 1;
    delete cache[id];
  }

  /* the same back design as cardBack(), drawn for the wide illustration
     window so a face-up token still shows its name and stats */
  function tokenArt(element) {
    var seed = hash('tok-' + (element || 'neutral'));
    var uid = 't' + (seed % 99999);
    var o = [];
    o.push('<svg viewBox="0 0 100 76" preserveAspectRatio="xMidYMid slice" class="art-svg" aria-hidden="true">');
    o.push('<defs><linearGradient id="tb' + uid + '" x1="0" y1="0" x2="0" y2="1">');
    o.push('<stop offset="0%" stop-color="#1b3055"/><stop offset="55%" stop-color="#0d1729"/><stop offset="100%" stop-color="#0a1322"/>');
    o.push('</linearGradient><radialGradient id="tg' + uid + '" cx="50%" cy="50%" r="58%">');
    o.push('<stop offset="0%" stop-color="#e3c169" stop-opacity="0.26"/><stop offset="100%" stop-color="#e3c169" stop-opacity="0"/>');
    o.push('</radialGradient></defs>');
    o.push('<rect width="100" height="76" fill="url(#tb' + uid + ')"/>');
    o.push('<rect width="100" height="76" fill="url(#tg' + uid + ')"/>');
    o.push('<rect x="3" y="3" width="94" height="70" rx="6" fill="none" stroke="#e3c169" stroke-width="1.1" opacity="0.5"/>');
    o.push('<rect x="6" y="6" width="88" height="64" rx="4" fill="none" stroke="#e3c169" stroke-width="0.5" opacity="0.22"/>');
    o.push('<g transform="translate(0,10) scale(1,1)" fill="#e3c169">');
    o.push('<circle cx="50" cy="28" r="9"/>');
    o.push('<path d="M41 26 C30 18 18 16 6 20 C16 24 18 28 20 32 C28 30 34 32 40 33 Z"/>');
    o.push('<path d="M59 26 C70 18 82 16 94 20 C84 24 82 28 80 32 C72 30 66 32 60 33 Z"/>');
    o.push('<path d="M46 38 L54 38 L52 45 L48 45 Z"/>');
    o.push('</g>');
    o.push('<circle cx="50" cy="62" r="2.6" fill="#e3c169" opacity="0.7"/>');
    o.push('</svg>');
    return o.join('');
  }

  /* a card whose own illustration has not arrived yet still gets a picture of
     its own: a motif picked from the library by the card's slug, so a board of
     new cards does not read as twenty copies of one glyph. */
  var CREATURE_MOTIFS = ['dragon', 'serpent', 'bird', 'bat', 'scorpion', 'turtle', 'fish', 'whale',
    'octopus', 'shell', 'urchin', 'wolf', 'camel', 'warrior', 'knight', 'mage', 'merfolk',
    'giant', 'golem', 'elemental', 'ghost', 'rock', 'worm'];
  var SPELL_MOTIFS = ['spiral', 'bolt', 'fireball', 'wave', 'shield', 'heal', 'cards', 'portal',
    'quake', 'storm', 'ice', 'sun', 'power', 'wings', 'blast', 'mana', 'skull'];
  function placeholderMotif(card) {
    var keys = (card.type === 'creature' || card.type === 'monster') ? CREATURE_MOTIFS : SPELL_MOTIFS;
    var h = hash(String(card.art || card.id));
    return keys[h % keys.length];
  }

  /* the element, drawn tiny: the only colour on a card that has no art yet */
  function emblem(el, x, y, r) {
    var p = PALETTE[el] || PALETTE.neutral;
    var c = p.glow, k = r * 0.56;
    var f = ' fill="' + c + '" opacity="0.9"';
    if (el === 'fire') {
      return '<path d="M' + x + ' ' + (y - k) + ' L' + (x + k) + ' ' + (y + k * 0.8) + ' L' + (x - k) + ' ' + (y + k * 0.8) + ' Z"' + f + '/>';
    }
    if (el === 'water') {
      return '<path d="M' + x + ' ' + (y - k) + ' L' + (x + k * 0.9) + ' ' + (y + k * 0.5) + ' L' + (x - k * 0.9) + ' ' + (y + k * 0.5) + ' Z"' + f + '/>';
    }
    if (el === 'earth') {
      return '<rect x="' + (x - k * 0.78) + '" y="' + (y - k * 0.78) + '" width="' + (k * 1.56) + '" height="' + (k * 1.56) + '"' + f + '/>';
    }
    if (el === 'wind') {
      return '<circle cx="' + x + '" cy="' + y + '" r="' + (k * 0.9) + '" fill="none" stroke="' + c + '" stroke-width="' + (r * 0.26).toFixed(2) + '" opacity="0.9"/>';
    }
    if (el === 'light') {
      return '<path d="M' + x + ' ' + (y - k) + ' L' + (x + k * 0.3) + ' ' + (y - k * 0.3) + ' L' + (x + k) + ' ' + y +
        ' L' + (x + k * 0.3) + ' ' + (y + k * 0.3) + ' L' + x + ' ' + (y + k) + ' L' + (x - k * 0.3) + ' ' + (y + k * 0.3) +
        ' L' + (x - k) + ' ' + y + ' L' + (x - k * 0.3) + ' ' + (y - k * 0.3) + ' Z"' + f + '/>';
    }
    if (el === 'dark') {
      return '<circle cx="' + x + '" cy="' + y + '" r="' + k + '"' + f + '/>' +
        '<circle cx="' + (x + k * 0.42) + '" cy="' + (y - k * 0.12) + '" r="' + (k * 0.82) + '" fill="#0a0806"/>';
    }
    return '<path d="M' + x + ' ' + (y - k) + ' L' + (x + k * 0.8) + ' ' + y + ' L' + x + ' ' + (y + k) + ' L' + (x - k * 0.8) + ' ' + y + ' Z"' + f + '/>';
  }

  function cardArt(card) {
    /* a token that really has no painting (one summoned mid-duel, which is
       not in the card list) still gets the old token panel; every token in
       the set now carries his own token art, so this only fires on a miss */
    if (isTokenCard(card) && missing[card.id]) { return tokenArt(card.element); }
    if (cache[card.id]) { return cache[card.id]; }
    var p = PALETTE[card.element] || PALETTE.neutral;
    var seed = hash(card.id);
    var rand = rng(seed);
    var uid = 'a' + (seed % 100000);
    var out = [];

    /* meet, never slice: the whole illustration is shown inside the window and
       nothing of the subject is cut off. The window behind it is washed in the
       card's own element colour so it still reads full, with no letterbox. */
    out.push('<svg viewBox="0 0 100 76" preserveAspectRatio="xMidYMid meet" class="art-svg" aria-hidden="true">');
    out.push('<defs>');
    out.push('<radialGradient id="bg' + uid + '" cx="50%" cy="38%" r="82%">');
    out.push('<stop offset="0%" stop-color="#1a1510"/><stop offset="58%" stop-color="#0f0c09"/><stop offset="100%" stop-color="#070605"/>');
    out.push('</radialGradient>');
    out.push('<linearGradient id="fl' + uid + '" x1="0" y1="0" x2="0" y2="1">');
    out.push('<stop offset="0%" stop-color="#05050a" stop-opacity="0"/><stop offset="100%" stop-color="#05050a" stop-opacity="0.7"/>');
    out.push('</linearGradient>');
    out.push('</defs>');
    /* A card whose illustration has not been painted yet gets carved stone,
       the same stone the board is cut from: no bright fill, no drawn picture.
       The element is a small emblem in the corner and the card's own motif is
       only engraved faintly, so it reads as "not painted yet" on purpose. */
    out.push('<rect width="100" height="76" fill="url(#bg' + uid + ')"/>');
    for (var bl = 0; bl < 7; bl++) {
      out.push('<ellipse cx="' + (6 + rand() * 88).toFixed(1) + '" cy="' + (6 + rand() * 64).toFixed(1) +
        '" rx="' + (8 + rand() * 22).toFixed(1) + '" ry="' + (4 + rand() * 11).toFixed(1) +
        '" fill="#3b3126" opacity="0.05"/>');
    }
    out.push('<rect x="2.4" y="2.4" width="95.2" height="71.2" rx="3" fill="none" stroke="#6a5840" stroke-width="0.6" opacity="0.40"/>');
    out.push('<rect x="4.8" y="4.8" width="90.4" height="66.4" rx="2" fill="none" stroke="#6a5840" stroke-width="0.35" opacity="0.18"/>');

    var stonePal = { deep: '#141110', mid: '#241d16', glow: '#6d5c40', spark: '#8d7752', ink: '#0c0a08' };
    var draw = MOTIFS[card.art] || MOTIFS[placeholderMotif(card)] || MOTIFS.elemental;
    var g = { pal: stonePal, rand: rand, add: function (x) { out.push(x); } };
    out.push('<g opacity="0.30" transform="translate(50 40) scale(0.66) translate(-50 -62)">');
    draw(g);
    out.push('</g>');


    if (card.type === 'trap') {
      out.push('<path d="M24 67 L50 60 L76 67" fill="none" stroke="#8d7752" stroke-width="1.1" opacity="0.4"/>');
    }
    out.push('<rect y="52" width="100" height="24" fill="url(#fl' + uid + ')"/>');
    out.push('</svg>');
    /* the element emblem sits in its own layer, outside the sliced art box, so
       it is never cropped away on tall cards */
    out.push('<svg class="art-emblem" viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" aria-hidden="true">');
    out.push('<circle cx="12" cy="12" r="9.2" fill="#0a0806" stroke="' + p.mid + '" stroke-width="0.9" opacity="0.95"/>');
    out.push(emblem(card.element, 12, 12, 9.2));
    out.push('</svg>');

    /* the painting is portrait and the window is landscape, so the sides are
       filled by mirroring the painting outward on each side: the reflection
       continues the scene instead of smearing it, and it carries the picture's
       own colour and light. The sharp painting on top is feathered into them. */
    var src = artSrc(card);
    var img = missing[card.id] ? ''
      : '<img class="ca-img" style="object-position:' + (card.focus || '50% 40%') + '" src="' + src + '" alt="" draggable="false" ' +
        'onload="this.parentNode.classList.add(\'has-art\')" ' +
        'onerror="PharaohArt.noArt(this,\'' + card.id + '\')">';
    cache[card.id] = img + out.join('');
    return cache[card.id];
  }

  /* face-down card back: lapis with a gold winged sun */
  function cardBack(element) {
    /* his own card back: the gold dragon in its rune circle, the same image
       everywhere a card is face down */
    return '<img class="card-back-img" src="img/card/back.webp" alt="" aria-hidden="true">';
  }

  function heroArt(element, crown) {
    var p = PALETTE[element] || PALETTE.neutral;
    var seed = hash('hero-' + element);
    var rand = rng(seed);
    var uid = 'h' + (seed % 99999);
    var s = [];
    s.push('<svg viewBox="0 0 60 60" class="hero-svg" aria-hidden="true">');
    s.push('<defs><radialGradient id="hg' + uid + '" cx="50%" cy="40%" r="70%">');
    s.push('<stop offset="0%" stop-color="' + p.glow + '"/><stop offset="68%" stop-color="' + p.mid + '"/><stop offset="100%" stop-color="' + p.deep + '"/></radialGradient></defs>');
    s.push('<circle cx="30" cy="30" r="29" fill="url(#hg' + uid + ')"/>');
    s.push('<path d="M19 40 C19 24 41 24 41 40 L44 52 L36 49 L30 54 L24 49 L16 52 Z" fill="#12101a" opacity="0.9"/>');
    s.push('<path d="M23 34 L27 34 M33 34 L37 34" stroke="' + p.spark + '" stroke-width="2" stroke-linecap="round"/>');
    if (crown) {
      s.push('<path d="M20 22 L24 14 L30 20 L36 14 L40 22" fill="' + p.spark + '" opacity="0.9"/>');
    }
    s.push('<circle cx="30" cy="30" r="29" fill="none" stroke="' + p.spark + '" stroke-width="1" opacity="0.5"/>');
    s.push('</svg>');
    return s.join('');
  }

  /* empty-zone glyphs: an ankh for monster zones, a lotus for spell/trap zones */
  function zoneIcon(kind, side) {
    /* the foe's empty zones carry a serpent's face, the player's carry the ankh,
       so an empty board still says whose side is whose */
    if (side === 'p2') {
      return '<svg viewBox="-2 -1 60 60" class="zone-svg" aria-hidden="true">' +
        '<path d="M12 40 C12 22 26 12 38 16 C46 19 48 28 42 33 C37 37 29 34 29 27 C29 22 34 20 37 23"/>' +
        '<path d="M12 40 C8 44 8 50 12 52 L20 52 C24 50 24 44 20 40"/>' +
        '<circle cx="44" cy="24" r="1.8"/><path d="M38 16 L36 8 M42 15 L44 7"/></svg>';
    }
    if (kind === 'st') {
      return '<svg viewBox="0 0 60 60" class="zone-svg" aria-hidden="true">' +
        '<path d="M30 8 C38 20 40 32 30 46 C20 32 22 20 30 8 Z"/>' +
        '<path d="M30 46 C18 40 10 30 8 18 C20 22 27 32 30 46 Z"/>' +
        '<path d="M30 46 C42 40 50 30 52 18 C40 22 33 32 30 46 Z"/>' +
        '<rect x="6" y="48" width="48" height="5" rx="2"/></svg>';
    }
    return '<svg viewBox="0 0 40 60" class="zone-svg" aria-hidden="true">' +
      '<ellipse cx="20" cy="14" rx="9" ry="11" fill="none" stroke="currentColor" stroke-width="5"/>' +
      '<rect x="17" y="24" width="6" height="32"/><rect x="4" y="29" width="32" height="6"/></svg>';
  }

  /* the winged sun that sits in the middle of the table and on card backs */
  function wing() {
    return '<svg viewBox="0 0 100 40" aria-hidden="true">' +
      '<circle cx="50" cy="21" r="9"/>' +
      '<path d="M41 19 C30 11 18 9 6 13 C16 17 18 21 20 25 C28 23 34 25 40 26 Z"/>' +
      '<path d="M59 19 C70 11 82 9 94 13 C84 17 82 21 80 25 C72 23 66 25 60 26 Z"/>' +
      '<path d="M46 31 L54 31 L52 38 L48 38 Z"/></svg>';
  }

  /* round status-bar avatars: a scarab for the opponent, an eye for you */
  function avatar(kind) {
    if (kind === 'scarab') {
      return '<svg viewBox="0 0 60 60" aria-hidden="true">' +
        '<ellipse cx="30" cy="32" rx="12" ry="16"/>' +
        '<circle cx="30" cy="13" r="6"/>' +
        '<path d="M18 22 L6 14 M42 22 L54 14 M17 32 L4 32 M43 32 L56 32 M18 44 L6 52 M42 44 L54 52" ' +
        'stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
    }
    return '<svg viewBox="0 0 60 40" aria-hidden="true">' +
      '<path d="M2 20 C14 6 46 6 58 20 C46 34 14 34 2 20 Z" fill="none" stroke="currentColor" stroke-width="4"/>' +
      '<circle cx="30" cy="20" r="6"/>' +
      '<path d="M30 30 L30 38 M22 34 L38 34" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
  }

  /* the two round status icons, drawn for whichever floor is on the table */
  function heroIcon(arenaKind, who) {
    if (arenaKind === 'street') {
      return who === 'you'
        ? '<svg viewBox="0 0 60 60" aria-hidden="true">' +
          '<path d="M30 4 C41 4 47 13 47 24 L47 40 C47 50 40 56 30 56 C20 56 13 50 13 40 L13 24 C13 13 19 4 30 4 Z"/>' +
          '<path d="M15 26 C19 20 41 20 45 26 C45 34 19 34 15 26 Z" fill="#101010"/>' +
          '<rect x="22" y="46" width="16" height="5" rx="2.5" fill="#101010"/>' +
          '<path d="M8 30 L3 26 M52 30 L57 26" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round"/></svg>'
        : '<svg viewBox="0 0 60 60" aria-hidden="true">' +
          '<path d="M30 6 C42 6 48 16 48 27 C48 41 39 53 30 57 C21 53 12 41 12 27 C12 16 18 6 30 6 Z"/>' +
          '<path d="M19 24 L28 30 L19 34 Z" fill="#0d0d0d"/>' +
          '<path d="M41 24 L32 30 L41 34 Z" fill="#0d0d0d"/>' +
          '<path d="M24 44 L36 44" stroke="#0d0d0d" stroke-width="4" fill="none" stroke-linecap="round"/>' +
          '<path d="M16 12 L10 4 M44 12 L50 4" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round"/></svg>';
    }
    if (arenaKind === 'space') {
      return who === 'you'
        ? '<svg viewBox="0 0 60 60" aria-hidden="true">' +
          '<circle cx="30" cy="28" r="16"/>' +
          '<path d="M14 26 C19 19 41 19 46 26 C41 34 19 34 14 26 Z" fill="#071018"/>' +
          '<path d="M18 34 L10 44 L24 40 Z" fill="#071018"/>' +
          '<path d="M42 34 L50 44 L36 40 Z" fill="#071018"/>' +
          '<path d="M22 48 C25 44 35 44 38 48 C34 52 26 52 22 48 Z" fill="#071018"/></svg>'
        : '<svg viewBox="0 0 60 60" aria-hidden="true">' +
          '<path d="M30 8 C41 8 47 18 47 30 C47 43 39 53 30 53 C21 53 13 43 13 30 C13 18 19 8 30 8 Z"/>' +
          '<path d="M20 26 L29 31 L20 35 Z" fill="#071018"/>' +
          '<path d="M40 26 L31 31 L40 35 Z" fill="#071018"/>' +
          '<path d="M24 43 L36 43" stroke="#071018" stroke-width="4" fill="none" stroke-linecap="round"/>' +
          '<path d="M17 14 L9 5 M43 14 L51 5" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round"/></svg>';
    }
    return avatar(who === 'you' ? 'eye' : 'scarab');
  }

  root.PharaohArt = {
    cardArt: cardArt,
    artSrc: artSrc,
    noArt: noArt,
    cardBack: cardBack,
    tokenArt: tokenArt,
    heroArt: heroArt,
    zoneIcon: zoneIcon,
    wing: wing,
    avatar: avatar,
    heroIcon: heroIcon,
    PALETTE: PALETTE,
    motifs: Object.keys(MOTIFS)
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
