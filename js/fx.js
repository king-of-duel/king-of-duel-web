/* =====================================================================
   PharaohFX — the duel's motion and sound.
   Sound is synthesized in WebAudio (no audio files, nothing to download);
   motion is transform/opacity only, so a cheap phone keeps its frame rate.
   ===================================================================== */
(function (global) {
  'use strict';

  var doc = global.document;
  var mute = false;
  try { mute = global.localStorage.getItem('sijal.mute') === '1'; } catch (e) {}
  var ctx = null, master = null;
  var musicOn = true, vibOn = true;
  try { musicOn = global.localStorage.getItem('sijal.music') !== '0'; } catch (e) {}
  try { vibOn = global.localStorage.getItem('sijal.vib') !== '0'; } catch (e) {}
  var pace = 1;              /* >1 stretches every beat (screenshots) */

  /* ------------------------------- audio ------------------------------- */
  /* while the app is in the background nothing may make a sound: the context
     is suspended (which hands the audio device back to the phone) and every
     scheduler that would queue another note is stopped */
  var suspended = false;
  var resumeMusicAfter = false;

  function ac() {
    if (ctx) {
      if (suspended) { return ctx; }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    var A = global.AudioContext || global.webkitAudioContext;
    if (!A) { return null; }
    try { ctx = new A(); } catch (e) { return null; }
    master = ctx.createGain();
    master.gain.value = 0.4;
    master.connect(ctx.destination);
    return ctx;
  }
  function unlock() { ac(); }
  if (doc) {
    doc.addEventListener('pointerdown', unlock, { once: true });
    doc.addEventListener('touchstart', unlock, { once: true });
  }

  function tone(o) {
    var c = ac(); if (!c || mute) { return; }
    var t = c.currentTime + (o.delay || 0);
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.to) { osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.dur); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain || 0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + o.dur + 0.03);
  }

  function hiss(o) {
    var c = ac(); if (!c || mute) { return; }
    var t = c.currentTime + (o.delay || 0);
    var dur = o.dur || 0.16;
    var n = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, n, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) {
      var k = 1 - i / n;
      d[i] = (Math.random() * 2 - 1) * k * k;
    }
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.value = o.freq || 900;
    f.Q.value = o.q || 1.1;
    var g = c.createGain(); g.gain.value = o.gain || 0.22;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.03);
  }

  var SFX = {
    attack: function () {
      hiss({ freq: 1150, q: 0.8, gain: 0.32, dur: 0.15 });
      tone({ freq: 120, to: 44, dur: 0.24, gain: 0.34 });
      hiss({ freq: 2800, q: 1.6, gain: 0.1, dur: 0.07 });
    },
    summon: function () {
      tone({ freq: 158, to: 52, dur: 0.3, gain: 0.3 });
      hiss({ freq: 430, q: 0.7, gain: 0.16, dur: 0.24 });
      tone({ freq: 520, to: 760, dur: 0.14, type: 'triangle', gain: 0.06, delay: 0.05 });
    },
    tick: function () { tone({ freq: 430, to: 300, dur: 0.07, type: 'square', gain: 0.055 }); },
    turn: function () {
      tone({ freq: 660, dur: 0.14, type: 'triangle', gain: 0.1 });
      tone({ freq: 990, dur: 0.2, type: 'triangle', gain: 0.075, delay: 0.1 });
    },
    foeTurn: function () {
      tone({ freq: 300, dur: 0.16, type: 'triangle', gain: 0.09 });
      tone({ freq: 224, dur: 0.22, type: 'triangle', gain: 0.07, delay: 0.11 });
    },
    trap: function () {
      hiss({ freq: 1900, q: 2, gain: 0.18, dur: 0.2 });
      tone({ freq: 880, to: 260, dur: 0.3, type: 'sawtooth', gain: 0.055 });
    },
    grip: function () {
      tone({ freq: 320, to: 240, dur: 0.05, type: 'square', gain: 0.05 });
    },
    sword: function () {
      tone({ freq: 1180, to: 1720, dur: 0.13, type: 'triangle', gain: 0.1 });
      hiss({ freq: 3400, q: 2.2, gain: 0.1, dur: 0.1 });
    },
    aim: function () {
      tone({ freq: 960, dur: 0.045, type: 'square', gain: 0.045 });
      tone({ freq: 1440, dur: 0.06, type: 'triangle', gain: 0.04, delay: 0.02 });
    },
    hit: function () {
      hiss({ freq: 760, q: 1.1, gain: 0.26, dur: 0.12 });
      tone({ freq: 220, to: 58, dur: 0.17, gain: 0.28 });
    },
    block: function () {
      tone({ freq: 1500, to: 900, dur: 0.13, type: 'triangle', gain: 0.11 });
      hiss({ freq: 3200, q: 2, gain: 0.09, dur: 0.09 });
    },
    heal: function () { tone({ freq: 660, to: 990, dur: 0.24, gain: 0.09 }); },
    win: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone({ freq: f, dur: 0.3, type: 'triangle', gain: 0.11, delay: i * 0.11 });
      });
    },
    lose: function () {
      [392, 330, 262].forEach(function (f, i) {
        tone({ freq: f, dur: 0.36, type: 'sine', gain: 0.13, delay: i * 0.17 });
      });
    }
  };

  function sfx(name) {
    var f = SFX[name];
    if (f) { try { f(); } catch (e) {} }
    try { duckMusic(); } catch (e) {}
  }

  /* ------------------------------ motion ------------------------------ */
  function dur(ms) { return Math.round(ms * pace); }

  function elOf(sel) { return typeof sel === 'string' ? doc.querySelector(sel) : sel; }

  function colorOf(node) {
    try {
      var v = global.getComputedStyle(node).getPropertyValue('--el');
      if (v && v.trim()) { return v.trim(); }
    } catch (e) {}
    return '255, 220, 150';
  }

  function lunge(attacker, target, ms) {
    attacker = elOf(attacker); target = elOf(target);
    if (!attacker || !target) { return; }
    ms = ms || 190;
    var a = attacker.getBoundingClientRect(), t = target.getBoundingClientRect();
    var dx = (t.left + t.width / 2) - (a.left + a.width / 2);
    var dy = (t.top + t.height / 2) - (a.top + a.height / 2);
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    /* it has to actually reach the other card, not lean toward it */
    var reach = Math.max(24, Math.min(d * 0.88, d - Math.min(a.width, t.width) * 0.35));
    attacker.style.setProperty('--dx', (dx / d * reach).toFixed(1) + 'px');
    attacker.style.setProperty('--dy', (dy / d * reach).toFixed(1) + 'px');
    /* it leans into the swing, so the card reads as charging, not sliding */
    attacker.style.setProperty('--lrot', (dx >= 0 ? 7 : -7) + 'deg');
    attacker.style.setProperty('--lunge-dur', dur(ms) + 'ms');
    attacker.classList.remove('fx-lunge');
    void attacker.offsetWidth;
    attacker.classList.add('fx-lunge');
    setTimeout(function () { attacker.classList.remove('fx-lunge'); }, dur(ms) + 80);
  }

  /* the strike itself: a burst where the blade lands, and sparks off it */
  function slash(target, color) {
    target = elOf(target);
    if (!target) { return; }
    var r = target.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var size = Math.max(r.width, r.height) * 1.5;
    var b = doc.createElement('div');
    b.className = 'fx-slash';
    b.style.left = cx + 'px';
    b.style.top = cy + 'px';
    b.style.width = size + 'px';
    b.style.height = size + 'px';
    b.style.animationDuration = dur(240) + 'ms';
    doc.body.appendChild(b);
    setTimeout(function () { b.remove(); }, dur(240) + 70);

    var col = color || colorOf(target);
    for (var i = 0; i < 8; i++) {
      var a = (Math.PI * 2 / 8) * i + Math.random() * 0.5;
      var dist = 26 + Math.random() * 34;
      var sp = doc.createElement('div');
      sp.className = 'fx-spark';
      sp.style.left = cx + 'px';
      sp.style.top = cy + 'px';
      sp.style.setProperty('--sx', (Math.cos(a) * dist).toFixed(1) + 'px');
      sp.style.setProperty('--sy', (Math.sin(a) * dist).toFixed(1) + 'px');
      sp.style.animationDuration = dur(220 + Math.random() * 90) + 'ms';
      sp.style.background = 'radial-gradient(circle, #fff8dd, rgba(' + col + ', .95) 58%, rgba(' + col + ', 0))';
      doc.body.appendChild(sp);
      (function (node) { setTimeout(function () { node.remove(); }, dur(420)); })(sp);
    }
  }

  /* a card leaving the board: it stays a beat, then breaks up and fades */
  function shatter(node) {
    node = elOf(node);
    if (!node) { return; }
    node.classList.add('fx-shatter');
    setTimeout(function () { if (node.parentNode) { node.remove(); } }, dur(340) + 30);
  }

  function flash(target, color) {
    target = elOf(target);
    if (!target) { return; }
    var r = target.getBoundingClientRect();
    var size = Math.max(r.width, r.height) * 1.6;
    var f = doc.createElement('div');
    f.className = 'fx-flash';
    f.style.left = (r.left + r.width / 2) + 'px';
    f.style.top = (r.top + r.height / 2) + 'px';
    f.style.width = size + 'px';
    f.style.height = size + 'px';
    f.style.setProperty('--fx-col', color || colorOf(target));
    f.style.animationDuration = dur(300) + 'ms';
    doc.body.appendChild(f);
    setTimeout(function () { f.remove(); }, dur(300) + 60);
  }

  function shake(power) {
    var host = doc.getElementById('screen-game');
    if (!host) { return; }
    var p = Math.max(1, Math.min(3, power || 1));
    host.style.setProperty('--fx-amp', (2 + p * 2) + 'px');
    host.style.setProperty('--fx-shake-dur', dur(110 + p * 70) + 'ms');
    host.classList.remove('fx-shake');
    void host.offsetWidth;
    host.classList.add('fx-shake');
    setTimeout(function () { host.classList.remove('fx-shake'); }, dur(110 + p * 70) + 80);
  }

  function hit(node, color) {
    node = elOf(node);
    if (!node) { return; }
    node.classList.remove('fx-hit');
    void node.offsetWidth;
    node.classList.add('fx-hit');
    flash(node, color);
    setTimeout(function () { node.classList.remove('fx-hit'); }, dur(340) + 80);
  }

  function summon(node) {
    node = elOf(node);
    if (!node) { return; }
    node.classList.add('fx-summon');
    var ring = doc.createElement('i');
    ring.className = 'fx-ring';
    node.appendChild(ring);
    setTimeout(function () {
      node.classList.remove('fx-summon');
      if (ring.parentNode) { ring.remove(); }
    }, dur(520) + 80);
  }

  function tick(node, from, to, ms) {
    node = elOf(node);
    if (!node || from === to) { return; }
    var num = node.querySelector('.num') || node;
    var total = dur(ms || 300);
    var t0 = 0;
    function frame(now) {
      if (!t0) { t0 = now; }
      var p = Math.min(1, (now - t0) / total);
      /* ease out, so the counter settles instead of stopping dead */
      var e = 1 - Math.pow(1 - p, 2.2);
      num.textContent = Math.round(from + (to - from) * e);
      if (p < 1) { global.requestAnimationFrame(frame); }
    }
    global.requestAnimationFrame(frame);
  }

  function turnBeat(text, mine) {
    var host = doc.getElementById('screen-game');
    if (!host) { return; }
    var old = doc.getElementById('fx-turn');
    if (old) { old.remove(); }
    var b = doc.createElement('div');
    b.id = 'fx-turn';
    b.className = 'fx-turn' + (mine ? ' mine' : ' foe');
    b.textContent = text;
    b.style.animationDuration = dur(1100) + 'ms';
    host.appendChild(b);
    setTimeout(function () { if (b.parentNode) { b.remove(); } }, dur(1100) + 80);
  }

  function thinking(on) {
    var host = doc.getElementById('screen-game');
    if (!host) { return; }
    var chip = doc.getElementById('fx-think');
    if (!on) { if (chip) { chip.remove(); } return; }
    if (chip) { return; }
    chip = doc.createElement('div');
    chip.id = 'fx-think';
    chip.className = 'fx-think';
    chip.innerHTML = '<i></i><i></i><i></i>';
    host.appendChild(chip);
  }

  /* ------------------------------ music -------------------------------
     One continuous bed per arena, synthesized in WebAudio: no files, nothing
     to download. Three layers ride on each other - layer 0 opens the duel,
     layer 1 joins while either side is under 4000 life, layer 2 under 1000 -
     and a layer change ramps its own gain, so the music follows the duel
     without ever restarting. Sound effects duck the bed instead of fighting it. */
  var MUSIC_TRIM = 0.562;   /* -5 dB on the whole music bus */
  var music = { timer: null, fast: null, theme: 'egypt', step: 0, fastStep: 0, level: 0, bus: null, duck: null, trim: null };
  var SCALES = {
    egypt:  [0, 3, 5, 7, 10, 7, 5, 3],       /* minor pentatonic, temple */
    city:   [0, 2, 4, 7, 9, 7, 4, 2],
    space:  [0, 5, 7, 10, 12, 10, 7, 5]
  };
  var ROOT = { egypt: 196, city: 220, space: 174 };
  var HIJAZ = [0, 1, 4, 5, 7, 8, 11];        /* the tension ostinato, one octave up */

  /* ---- the bed: the track he chose, under the synthesized layers ----
     The file is the music now; the synthesized layers ride on top of it. It is
     read once from the app's own assets, decoded once, and played as a
     crossfade loop: every pass hands over to the next one two and a half
     seconds before it ends, so the produced fade-out at the end of the file
     never leaves a hole in a duel that runs past three minutes. The bed runs
     through a low-pass and its own gain, both of which follow the duel, and it
     ducks with the rest of the music when a sound effect fires. */
  var BED_URL = 'audio/duel-theme.m4a';
  var BED_XFADE = 2.5;
  var BED_STATE = [
    { gain: 0.42, cut: 850 },     /* opening: under the board, gently closed */
    { gain: 1.00, cut: 16000 },   /* either side under 4000: the bed comes up */
    { gain: 1.00, cut: 16000 }    /* under 1000: the bed stays up, tension joins */
  ];
  var LAYER_BOOST = 1.8;   /* the synthesized layers sit under a produced track */
  var bed = { buf: null, loading: false, failed: false, filter: null, gain: null,
              nextAt: 0, timer: null, len: 0, level: -1, srcs: [], passes: 0, log: [] };

  function bedNodes() {
    var c = ac();
    if (!c) { return null; }
    if (bed.gain) { return bed; }
    if (!musicBus()) { return null; }
    bed.filter = c.createBiquadFilter();
    bed.filter.type = 'lowpass';
    bed.filter.frequency.value = BED_STATE[0].cut;
    bed.filter.Q.value = 0.6;
    bed.gain = c.createGain();
    bed.gain.gain.value = 0.0001;
    bed.filter.connect(bed.gain);
    bed.gain.connect(music.duck);
    return bed;
  }
  /* where the track can hand back to its own beginning: the last point that
     still plays at the body level of the piece. The file ends on a produced
     fade-out, and crossfading into that fade would leave a hole, so the loop
     stops before it and the crossfade always mixes two full-level passages. */
  function bedLoopPoint(buf) {
    var ch = buf.getChannelData(0), sr = buf.sampleRate;
    var step = Math.max(1, Math.floor(sr * 0.1));
    var n = Math.floor(ch.length / step);
    if (n < 40) { return Math.max(8, buf.duration - BED_XFADE); }
    var rms = new Float32Array(n), i, j, s2, v;
    for (i = 0; i < n; i++) {
      s2 = 0;
      for (j = 0; j < step; j++) { v = ch[i * step + j]; s2 += v * v; }
      rms[i] = Math.sqrt(s2 / step);
    }
    var sorted = Array.prototype.slice.call(rms).sort(function (a, b) { return a - b; });
    var med = sorted[Math.floor(sorted.length / 2)] || 0.01;
    var floor = med * 0.5;                     /* six dB under the body */
    var end = n - 1;
    while (end > n * 0.4 && rms[end] < floor) { end -= 1; }
    return Math.max(8, Math.min(buf.duration - 0.2, (end + 1) * 0.1));
  }
  /* one envelope for a whole pass: equal-power in, hold, equal-power out. It is
     a single automation event, so nothing can overlap and leave a hole. */
  function bedEnvelope(total, xf, first) {
    var n = 2048, curve = new Float32Array(n);
    var inLen = first ? Math.min(1.4, total / 4) : xf;
    var inN = Math.max(2, Math.round(n * inLen / total));
    var outN = Math.max(2, Math.round(n * xf / total));
    for (var i = 0; i < n; i++) {
      var g = 1;
      if (i < inN) {
        var p = i / inN;
        g = first ? p : Math.sin(p * Math.PI / 2);
      }
      if (i >= n - outN) {
        var q = (i - (n - outN)) / outN;
        g = Math.min(g, Math.cos(q * Math.PI / 2));
      }
      curve[i] = Math.max(0.0001, g);
    }
    return curve;
  }
  function bedLoad() {
    if (bed.buf || bed.loading || bed.failed) { return; }
    var c = ac();
    if (!c || !global.XMLHttpRequest) { return; }
    bed.loading = true;
    var xhr = new global.XMLHttpRequest();
    xhr.open('GET', BED_URL, true);
    xhr.responseType = 'arraybuffer';
    xhr.onload = function () {
      if (!xhr.response || !xhr.response.byteLength) { bed.failed = true; bed.loading = false; return; }
      var ok = function (buf) {
        bed.buf = buf;
        bed.loading = false;
        bed.len = bedLoopPoint(buf);
        bed.nextAt = 0;
        bed.passes = 0;
        bedSchedule();
        bedLevel(music.level, true);
      };
      var no = function () { bed.failed = true; bed.loading = false; };
      try { c.decodeAudioData(xhr.response, ok, no); } catch (e) { no(); }
    };
    xhr.onerror = function () { bed.failed = true; bed.loading = false; };
    xhr.send();
  }
  function bedSchedule() {
    var c = ac(), b = bedNodes();
    if (!c || !b || !bed.buf || !musicOn || mute) { return; }
    var now = c.currentTime;
    if (!bed.nextAt || bed.nextAt < now - 0.25) { bed.nextAt = now + 0.08; }
    while (bed.nextAt < now + 4) {
      var at = bed.nextAt;
      var s = c.createBufferSource();
      s.buffer = bed.buf;
      var g = c.createGain();
      s.connect(g);
      g.connect(bed.filter);
      var xf = Math.min(BED_XFADE, bed.len / 4);
      var end = at + bed.len;
      try {
        g.gain.setValueCurveAtTime(bedEnvelope(bed.len, xf, bed.passes === 0), at, bed.len);
      } catch (e) {
        g.gain.setValueAtTime(1, at);
      }
      s.start(at, 0, bed.len);
      s.stop(end + 0.05);
      bed.srcs.push({ src: s, end: end });
      bed.log.push({ at: +at.toFixed(2), end: +end.toFixed(2), xf: +xf.toFixed(2), pass: bed.passes, scheduledAt: +now.toFixed(2) });
      if (bed.log.length > 8) { bed.log.shift(); }
      bed.passes += 1;
      bed.nextAt = end - BED_XFADE;
    }
    while (bed.srcs.length > 6) { bed.srcs.shift(); }
  }
  function bedStop() {
    if (bed.timer) { global.clearInterval(bed.timer); bed.timer = null; }
    var c = ctx;
    if (c) {
      for (var i = 0; i < bed.srcs.length; i++) {
        try { bed.srcs[i].src.stop(c.currentTime + 0.02); } catch (e) {}
      }
    }
    bed.srcs = [];
    bed.nextAt = 0;
    bed.passes = 0;
    bed.level = -1;
    if (bed.gain && c) {
      bed.gain.gain.cancelScheduledValues(c.currentTime);
      bed.gain.gain.setValueAtTime(Math.max(0.0001, bed.gain.gain.value), c.currentTime);
      bed.gain.gain.linearRampToValueAtTime(0.0001, c.currentTime + 1.1);
    }
  }
  function bedLevel(n, force) {
    var c = ac(), b = bedNodes();
    if (!c || !b) { return; }
    n = Math.max(0, Math.min(2, Number(n) || 0));
    if (n === bed.level && !force) { return; }
    bed.level = n;
    var st = BED_STATE[n], t = c.currentTime;
    bed.gain.gain.cancelScheduledValues(t);
    bed.gain.gain.setValueAtTime(Math.max(0.0001, bed.gain.gain.value), t);
    bed.gain.gain.linearRampToValueAtTime(st.gain, t + 2.2);
    bed.filter.frequency.cancelScheduledValues(t);
    bed.filter.frequency.setValueAtTime(Math.max(60, bed.filter.frequency.value), t);
    bed.filter.frequency.exponentialRampToValueAtTime(st.cut, t + 2.2);
  }

  function musicBus() {
    var c = ac();
    if (!c) { return null; }
    if (music.bus) { return music.bus; }
    music.duck = c.createGain();
    music.duck.gain.value = 1;
    /* one trim for the whole music bus: the effects keep their level, so the
       music steps back without the game getting quieter */
    music.trim = c.createGain();
    music.trim.gain.value = MUSIC_TRIM;
    music.duck.connect(music.trim);
    music.trim.connect(master);
    music.bus = [];
    for (var i = 0; i < 3; i++) {
      var g = c.createGain();
      g.gain.value = i === 0 ? 1 : 0;
      g.connect(music.duck);
      music.bus.push(g);
    }
    return music.bus;
  }
  function mTone(layer, freq, o) {
    o = o || {};
    var c = ac(), bus = musicBus();
    if (!c || !bus || mute || !musicOn) { return; }
    var t = c.currentTime + (o.delay || 0.02);
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) { osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.dur || 1.9)); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain || 0.045, t + (o.attack || 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (o.dur || 1.9));
    osc.connect(g); g.connect(bus[layer]);
    osc.start(t); osc.stop(t + (o.dur || 1.9) + 0.05);
  }
  function mDrum(layer, o) {
    o = o || {};
    var c = ac(), bus = musicBus();
    if (!c || !bus || mute || !musicOn) { return; }
    var t = c.currentTime + (o.delay || 0.02);
    /* body: a short falling sine */
    var osc = c.createOscillator(), og = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(o.freq || 88, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, (o.freq || 88) * 0.55), t + 0.16);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(o.gain || 0.07, t + 0.012);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(og); og.connect(bus[layer]);
    osc.start(t); osc.stop(t + 0.34);
    /* skin: a burst of band-passed noise */
    var n = Math.max(1, Math.floor(c.sampleRate * 0.09));
    var buf = c.createBuffer(1, n, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) { d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    var src = c.createBufferSource(); src.buffer = buf;
    var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = o.skin || 900; bp.Q.value = 0.8;
    var ng = c.createGain(); ng.gain.value = (o.gain || 0.07) * 0.55;
    src.connect(bp); bp.connect(ng); ng.connect(bus[layer]);
    src.start(t);
  }
  function duckMusic() {
    var c = ctx, m = music.duck;
    if (!c || !m || mute || !musicOn) { return; }
    var t = c.currentTime;
    m.gain.cancelScheduledValues(t);
    m.gain.setValueAtTime(Math.max(0.35, m.gain.value), t);
    m.gain.linearRampToValueAtTime(0.55, t + 0.05);
    m.gain.linearRampToValueAtTime(1, t + 0.45);
  }
  function musicTick() {
    if (mute || !musicOn) { return; }
    if (!musicBus()) { return; }
    var scale = SCALES[music.theme] || SCALES.egypt;
    var root = ROOT[music.theme] || 196;
    var f = root * Math.pow(2, (scale[music.step % scale.length]) / 12);
    var tri = music.theme === 'space';
    /* layer 0 is the slow arpeggio that opens the duel; once his track is the
       bed it has nothing left to do, and it only comes back if the file could
       not be read, so a duel is never silent */
    if (!bed.buf || bed.failed) {
      mTone(0, f, { type: tri ? 'triangle' : 'sine', gain: 0.045, attack: 0.35, dur: 1.9 });
      if (music.step % 4 === 0) { mTone(0, f / 2, { gain: 0.028, attack: 0.6, dur: 2.6 }); }
    }
    /* layer 1: a pulse underneath once the life totals come down */
    if (music.level >= 1) {
      if (music.step % 2 === 0) { mDrum(1, { freq: 92, gain: 0.06 }); }
      if (music.step % 4 === 2) { mTone(1, (f / 2) * 1.5, { type: 'triangle', gain: 0.03, attack: 0.5, dur: 2.2 }); }
    }
    /* layer 2: a heartbeat and a held tremor for the last stretch */
    if (music.level >= 2) {
      mDrum(2, { freq: 74, gain: 0.075, skin: 700 });
      mDrum(2, { freq: 66, gain: 0.045, skin: 600, delay: 0.22 });
      mTone(2, f * 2, { type: 'sine', gain: 0.018, attack: 0.8, dur: 1.8 });
    }
    music.step += 1;
  }
  function musicFastTick() {
    if (mute || !musicOn || music.level < 2) { return; }
    if (!musicBus()) { return; }
    var root = ROOT[music.theme] || 196;
    var semi = HIJAZ[music.fastStep % HIJAZ.length] + 12;
    mTone(2, root * Math.pow(2, semi / 12), { type: 'triangle', gain: 0.026, attack: 0.008, dur: 0.32 });
    music.fastStep += 1;
  }
  function musicLevel(n) {
    n = Math.max(0, Math.min(2, Number(n) || 0));
    if (n === music.level) { return; }
    music.level = n;
    var c = ac(), bus = musicBus();
    if (!c || !bus) { return; }
    var t = c.currentTime;
    /* the pulse and the tension layer were balanced against quiet synth tones;
       under a full produced track they need the extra headroom to be heard */
    var boost = (bed.buf && !bed.failed) ? LAYER_BOOST : 1;
    for (var i = 0; i < 3; i++) {
      var target = i <= n ? (i === 0 ? 1 : 0.85 * boost) : 0.0001;
      bus[i].gain.cancelScheduledValues(t);
      bus[i].gain.setValueAtTime(Math.max(0.0001, bus[i].gain.value), t);
      bus[i].gain.linearRampToValueAtTime(target, t + 2.2);
    }
    bedLevel(n);
  }
  /* the duel tells the music how much life is left; either side counts */
  function musicTension(lp) {
    var v = Number(lp);
    if (!isFinite(v)) { return; }
    musicLevel(v < 1000 ? 2 : (v < 4000 ? 1 : 0));
  }
  function suspendAudio() {
    if (suspended) { return; }
    suspended = true;
    resumeMusicAfter = !!music.timer;
    if (music.timer) { global.clearInterval(music.timer); music.timer = null; }
    if (music.fast) { global.clearInterval(music.fast); music.fast = null; }
    if (bed.timer) { global.clearInterval(bed.timer); bed.timer = null; }
    if (ctx && ctx.state !== 'closed') {
      try { ctx.suspend(); } catch (e) {}
    }
  }

  function resumeAudio() {
    if (!suspended) { return; }
    suspended = false;
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    if (resumeMusicAfter) {
      resumeMusicAfter = false;
      if (musicOn) { musicStart(); }
    }
  }

  function audioState() {
    return {
      suspended: suspended,
      context: ctx ? ctx.state : 'none',
      musicTimer: !!music.timer,
      fastTimer: !!music.fast,
      bedTimer: !!bed.timer
    };
  }

  function musicStart(theme) {
    if (theme) { music.theme = theme; }
    if (music.timer) { return; }
    music.level = 0;
    music.step = 0;
    music.fastStep = 0;
    var bus = musicBus();
    if (bus) {
      bus[0].gain.value = 1; bus[1].gain.value = 0; bus[2].gain.value = 0;
    }
    musicTick();
    music.timer = global.setInterval(musicTick, 1250);
    if (!music.fast) { music.fast = global.setInterval(musicFastTick, 625); }
    bedLoad();
    bedSchedule();
    if (!bed.timer) { bed.timer = global.setInterval(bedSchedule, 900); }
    bedLevel(0, true);
  }
  function musicStop() {
    if (music.timer) { global.clearInterval(music.timer); music.timer = null; }
    if (music.fast) { global.clearInterval(music.fast); music.fast = null; }
    bedStop();
    var c = ctx;
    if (c && music.bus) {
      var t = c.currentTime;
      for (var i = 0; i < 3; i++) {
        music.bus[i].gain.cancelScheduledValues(t);
        music.bus[i].gain.setValueAtTime(Math.max(0.0001, music.bus[i].gain.value), t);
        music.bus[i].gain.linearRampToValueAtTime(0.0001, t + 1.2);
      }
    }
    music.level = 0;
  }
  function setMusicOn(on) {
    musicOn = !!on;
    try { global.localStorage.setItem('sijal.music', musicOn ? '1' : '0'); } catch (e) {}
    if (!musicOn) { musicStop(); } else { musicStart(); }
  }
  function buzz(pattern) {
    if (!vibOn) { return; }
    var nav = global.navigator;
    if (nav && typeof nav.vibrate === 'function') {
      try { nav.vibrate(pattern || 18); } catch (e) {}
    }
  }
  function setVibrateOn(on) {
    vibOn = !!on;
    try { global.localStorage.setItem('sijal.vib', vibOn ? '1' : '0'); } catch (e) {}
    if (vibOn) { buzz(12); }
  }

  global.PharaohFX = {
    sfx: sfx,
    lunge: lunge,
    slash: slash,
    shatter: shatter,
    flash: flash,
    shake: shake,
    hit: hit,
    summon: summon,
    tick: tick,
    turnBeat: turnBeat,
    thinking: thinking,
    prep: ac,
    setPace: function (x) { pace = Math.max(0.25, Number(x) || 1); },
    pace: function () { return pace; },
    setMuted: function (m) {
      mute = !!m;
      try { global.localStorage.setItem('sijal.mute', mute ? '1' : '0'); } catch (e) {}
    },
    muted: function () { return mute; },
    musicStart: musicStart,
    musicStop: musicStop,
    musicLevel: musicLevel,
    musicTension: musicTension,
    musicCurrentLevel: function () { return music.level; },
    musicGraph: function () { return music.duck ? { duck: music.duck, trim: music.trim, bus: music.bus } : null; },
    musicBed: function () {
      return { ready: !!bed.buf, failed: !!bed.failed, loading: !!bed.loading, level: bed.level,
        loopSeconds: bed.len, passes: bed.passes, xfade: BED_XFADE,
        gain: bed.gain ? bed.gain.gain.value : null, cutoff: bed.filter ? bed.filter.frequency.value : null,
        nodes: bed.gain ? { filter: bed.filter, gain: bed.gain } : null, log: bed.log.slice() };
    },
    /* test hook: shorten the loop so the seam can be measured in seconds */
    musicBedTestLoop: function (sec) {
      if (!bed.buf) { return false; }
      bedStop();
      bed.len = Math.max(6, Math.min(bed.buf.duration, Number(sec) || 0));
      bed.nextAt = 0;
      bed.passes = 0;
      bedSchedule();
      if (!bed.timer) { bed.timer = global.setInterval(bedSchedule, 900); }
      bedLevel(music.level, true);
      return true;
    },
    suspendAudio: suspendAudio,
    resumeAudio: resumeAudio,
    audioState: audioState,
    setMusic: setMusicOn,
    musicEnabled: function () { return musicOn; },
    setVibrate: setVibrateOn,
    vibrateEnabled: function () { return vibOn; },
    buzz: buzz
  };
})(window);
