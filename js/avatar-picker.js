/* King of Duel — avatar picker prototype (isolated).
 * The player picks one ready-made character instead of assembling a face.
 * Nothing here draws character art: the roster is 20 boys + 20 girls, and every
 * one of those 40 slots is an empty marked place until approved art lands. The
 * original portrait that ships today sits above the grid as the default.
 */
(function () {
  'use strict';

  var PER_GENDER = 20;
  /* the character that ships today: painted, five poses, kept as the default */
  var DEFAULT_ART = 'img/you-base.webp';
  var KEY = 'pharaoh.avatar.preset.v1';
  /* the player's own name: its own key, so it survives every avatar change */
  var NAME_KEY = 'pharaoh.playername.v1';
  var NAME_MAX = 16;
  var built = false;
  var els = {};
  var gender = 'm';
  var statusTimer = null;

  function en() { return document.documentElement.lang === 'en'; }
  function t(ar, eng) { return en() ? eng : ar; }

  /* the approved roster, written by tools/install-avatars.mjs */
  function presets() {
    var list = window.AVATAR_PRESETS;
    return Array.isArray(list) ? list : [];
  }

  /* selection: null = the original portrait, otherwise a preset id */
  function readPick() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      return (typeof v === 'string' && v) ? v : null;
    } catch (e) { return null; }
  }
  function writePick(id) {
    try { localStorage.setItem(KEY, JSON.stringify(id)); } catch (e) {}
  }

  /* plain text, trimmed and capped; anything else is the player's business */
  function cleanName(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  }
  function readName() {
    try { return cleanName(JSON.parse(localStorage.getItem(NAME_KEY) || '""')); }
    catch (e) { return ''; }
  }
  function writeName(v) {
    var n = cleanName(v);
    try {
      if (n) { localStorage.setItem(NAME_KEY, JSON.stringify(n)); }
      else { localStorage.removeItem(NAME_KEY); }
    } catch (e) {}
    return n;
  }

  /* a preset's name comes from the manifest as { ar, en } */
  function presetLabel(p) {
    if (!p || !p.name) { return ''; }
    if (typeof p.name === 'string') { return p.name; }
    return (en() ? p.name.en : p.name.ar) || p.name.ar || p.name.en || '';
  }

  function say(msg) {
    if (!els.status) { return; }
    els.status.textContent = msg;
    els.status.classList.add('on');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { els.status.classList.remove('on'); }, 1600);
  }

  function paintPreview() {
    var pick = readPick();
    var known = presets().filter(function (p) { return p.id === pick; })[0];
    if (pick && !known) { pick = null; writePick(null); }
    els.preview.innerHTML = '<img class="av-preview-img" src="' +
      (known ? known.src : DEFAULT_ART) + '" alt="">';
    els.preview.classList.add('on');
    els.name.textContent = known ? presetLabel(known) : t('شخصيتك الحالية', 'Your current character');
    if (els.originTag) {
      els.originTag.textContent = known ? t('اضغط للرجوع', 'Tap to return') : t('مختارة', 'Selected');
    }
    if (els.origin) { els.origin.classList.toggle('on', !known); }
    var chip = document.getElementById('av-btn-face');
    if (chip) { window.AvatarUI.paintMenuFace(chip); }
  }

  function paintTabs() {
    var list = presets();
    var nm = list.filter(function (p) { return p.gender === 'm'; }).length;
    var nf = list.filter(function (p) { return p.gender === 'f'; }).length;
    var bm = els.gender.querySelector('.av-gbtn[data-g="m"]');
    var bf = els.gender.querySelector('.av-gbtn[data-g="f"]');
    if (bm) { bm.textContent = t('ولد', 'Boys') + ' · ' + nm + '/' + PER_GENDER; }
    if (bf) { bf.textContent = t('بنت', 'Girls') + ' · ' + nf + '/' + PER_GENDER; }
  }

  function paintGrid() {
    var list = presets().filter(function (p) { return p.gender === gender; });
    var pick = readPick();
    var html = '';
    for (var i = 0; i < PER_GENDER; i++) {
      var p = list[i];
      if (p) {
        html += '<button class="av-cell filled' + (p.id === pick ? ' on' : '') + '" data-id="' + p.id + '">' +
                '<span class="av-cell-face"><img class="av-cell-art" src="' + p.src + '" alt=""></span>' +
                '<span class="av-cell-name">' + presetLabel(p) + '</span>' +
                '<span class="av-cell-tag">' + t('مختار', 'Selected') + '</span></button>';
      } else {
        html += '<div class="av-cell empty" data-slot="' + (i + 1) + '" aria-disabled="true">' +
                '<span class="av-cell-face ghost"><span class="av-cell-num">' + (i + 1) + '</span></span>' +
                '<span class="av-cell-name">' + t('قريبًا', 'Soon') + '</span>' +
                '<span class="av-cell-tag hold">·</span></div>';
      }
    }
    els.pick.innerHTML = html;
    els.pick.scrollTop = 0;
    paintTabs();
  }

  function select(id) {
    var next = (id === 'original') ? null : id;
    if (readPick() === next) { return; }
    writePick(next);
    paintPreview();
    paintGrid();
    say(t('اتحفظ ✓', 'Saved ✓'));
  }

  function build() {
    if (built) { return; }
    els.preview = document.getElementById('av-preview');
    els.pick = document.getElementById('av-pick');
    els.gender = document.getElementById('av-gender');
    els.origin = document.getElementById('av-origin');
    els.pname = document.getElementById('av-playername');
    els.originTag = document.getElementById('av-origin-tag');
    els.status = document.getElementById('av-status');
    els.name = document.getElementById('av-name');
    if (!els.preview || !els.pick) { return; }

    if (els.origin) {
      els.origin.addEventListener('click', function () { select('original'); });
    }
    if (els.pname) {
      var nameTimer = null;
      els.pname.addEventListener('input', function () {
        clearTimeout(nameTimer);
        nameTimer = setTimeout(function () {
          var saved = writeName(els.pname.value);
          els.pname.value = saved;
          say(saved ? t('الاسم اتحفظ ✓', 'Name saved ✓') : t('الاسم رجع «أنت»', 'Name reset to You'));
        }, 350);
      });
      els.pname.addEventListener('change', function () {
        clearTimeout(nameTimer);
        els.pname.value = writeName(els.pname.value);
      });
    }
    els.gender.addEventListener('click', function (ev) {
      var b = ev.target.closest('.av-gbtn');
      if (!b) { return; }
      gender = b.getAttribute('data-g');
      [].forEach.call(els.gender.querySelectorAll('.av-gbtn'), function (x) {
        x.classList.toggle('on', x === b);
      });
      paintGrid();
    });
    els.pick.addEventListener('click', function (ev) {
      var cell = ev.target.closest('.av-cell');
      if (!cell) { return; }
      if (cell.classList.contains('empty')) {
        say(t('الشخصية دي لسه مش موجودة', 'This character is not in yet'));
        cell.classList.add('bump');
        setTimeout(function () { cell.classList.remove('bump'); }, 260);
        return;
      }
      select(cell.getAttribute('data-id'));
    });
    built = true;
  }

  function mount() {
    build();
    if (!built) { return; }
    if (els.pname) { els.pname.value = readName(); }
    paintPreview();
    paintGrid();
    if (!els.status.textContent) {
      els.status.textContent = t('الاختيار بيتحفظ تلقائيًا', 'Your pick saves automatically');
    }
  }

  /* the duel reads this: null means the painted original, otherwise the
     picked preset's art */
  window.AvatarPick = {
    id: function () { return readPick(); },
    name: function () { return readName(); },
    art: function () {
      var p = presets().filter(function (x) { return x.id === readPick(); })[0];
      return p ? p.src : null;
    }
  };

  window.AvatarUI = {
    mount: mount,
    paintMenuFace: function (el) {
      if (!el) { return; }
      var p = presets().filter(function (x) { return x.id === readPick(); })[0];
      el.innerHTML = p ? '<img class="av-btn-img" src="' + p.src + '" alt="">'
                       : '<img class="av-btn-img" src="' + DEFAULT_ART + '" alt="">';
      el.classList.add('on');
    }
  };
})();
