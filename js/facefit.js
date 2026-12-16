/* One fitter for every card face.
   The face is laid out in percentages of the card, but the text sizes were
   written in container-query units. A WebView without container-query support
   drops those declarations and the old fixed sizes come back: a 20px number in
   a 13px plate, a 36px name over the star bar. So every size is measured from
   the card's own pixels here and written inline, which works on every device
   and keeps one number size across 1 to 4 digits. */
(function () {
  var RATIO = 0.62;   /* advance per digit in the condensed black face */
  var LONG = 4;       /* the widest number in the set */

  function px(el, prop, v) { el.style.setProperty(prop, v, 'important'); }

  function fitCard(card) {
    /* the face is the rendered image now: nothing in the DOM face is built, so
       there is nothing to fit and every query below would come back null */
    if (card.classList && card.classList.contains('has-face')) { return; }
    var w = card.offsetWidth, h = card.offsetHeight;
    if (!w || !h) { return; }

    /* ---- the face as one measured layout, in the card's own pixels ----
       name bar, art, stat band: each in its own band, nothing overlapping, and
       the art runs behind the stat band to the card's bottom edge */
    /* the lift is the same card face at a larger size: it gets the same
       measured layout as every other card, not a layout of its own */
    if (true) {
      var art = card.querySelector('.c-art');
      if (art) {
        px(art, 'position', 'absolute');
        /* the frame asset's own art window, measured off the PNG: the clear
           hole runs x 45..978 of 1024 and y 210..992 of 1536, so left 4.39%,
           width 91.12%, top 13.67%, height 50.98%. The painting lives inside
           the window and nothing of it runs under the plates or the panel */
        px(art, 'left', (w * 0.0439).toFixed(1) + 'px');
        px(art, 'top', (h * 0.1367).toFixed(1) + 'px');
        px(art, 'width', (w * 0.9112).toFixed(1) + 'px');
        /* the spell and trap frames have no plate row, so their window runs
           from the same top down to the divider above the description panel
           at 73.5 percent, instead of stopping above the plates at 64.65 */
        var artTall = card.classList.contains('spell') || card.classList.contains('trap') ||
                      card.classList.contains('is-spell') || card.classList.contains('is-trap');
        px(art, 'height', (h * (artTall ? 0.5983 : 0.5098)).toFixed(1) + 'px');
        px(art, 'overflow', 'hidden');
        /* the illustration fills its window: a contained image leaves a strip
           of the frame's own description panel showing under the art */
        px(art, 'background-size', 'cover');
        px(art, 'background-position', 'center top');
        var aim = art.querySelector('img');
        if (aim) {
          px(aim, 'width', '100%');
          px(aim, 'height', '100%');
          px(aim, 'object-fit', 'cover');
          px(aim, 'object-position', 'center top');
          px(aim, 'display', 'block');
        }
        var ain = art.firstElementChild;
        if (ain && ain !== aim) {
          px(ain, 'width', '100%');
          px(ain, 'height', '100%');
          px(ain, 'background-size', 'cover');
          px(ain, 'background-position', 'center top');
        }
      }
      var bd2 = card.querySelector('.c-band');
      if (bd2) {
        px(bd2, 'position', 'absolute');
        /* a small card has no room to spare: the name takes the whole bar and
           the star row steps aside; a larger card keeps the stars in the bar */
        var narrow = w < 120;
        px(bd2, 'left', (w * (narrow ? 0.415 : 0.44)).toFixed(1) + 'px');
        px(bd2, 'top', (h * 0.030).toFixed(1) + 'px');
        px(bd2, 'width', (w * (narrow ? 0.55 : 0.525)).toFixed(1) + 'px');
        px(bd2, 'height', (h * 0.082 + 1).toFixed(1) + 'px');   /* one pixel of headroom: a letter never touches the bar's border */
      }
      var zoom = !!card.closest('#card-zoom');
      if (zoom) {
        /* the enlarged card lives outside the screens, so the face's own layout
           is written here instead of coming from the screen-scoped rules */
        /* the enlarged card carries the card's own frame: the frame rules are
           scoped to the screens and this card lives outside them */
        /* an image-face card carries its own frame in the image: drawing the
           old frame behind it only loads bytes nobody can see */
        if (!card.classList.contains('has-face')) {
          if (card.dataset.el) {
            var fk = card.dataset.fusion === '1' ? 'frame-nopanel-fusion' : 'frame-nopanel-' + card.dataset.el;
            px(card, 'background-image', 'url(img/cardframes/' + fk + '.png)');
          } else if (card.classList.contains('spell')) {
            px(card, 'background-image', 'url(img/cardframes/nopanel-spell.png)');
          } else if (card.classList.contains('trap')) {
            px(card, 'background-image', 'url(img/cardframes/nopanel-trap.png)');
          }
        }
        px(card, 'background-size', '100% 100%');
        px(card, 'background-repeat', 'no-repeat');
        px(card, 'background-position', 'center center');
        var bdz = card.querySelector('.c-band');
        if (bdz) {
          px(bdz, 'display', 'flex'); px(bdz, 'align-items', 'center'); px(bdz, 'justify-content', 'center');
          px(bdz, 'overflow', 'hidden'); px(bdz, 'z-index', '6');
          px(bdz, 'background', 'none'); px(bdz, 'border', '0'); px(bdz, 'box-shadow', 'none');
        }
        /* the stat layer must be a transparent frame here too: the screen-scoped
           rule that makes it transparent does not reach the enlarged card, and
           its own panel would paint over the name */
        var stz = card.querySelector('.c-stats');
        if (stz) {
          px(stz, 'position', 'absolute'); px(stz, 'inset', '0');
          px(stz, 'background', 'none'); px(stz, 'border', '0'); px(stz, 'box-shadow', 'none');
          px(stz, 'z-index', '3');
        }
        var nmz = card.querySelector('.c-name');
        if (nmz) {
          px(nmz, 'display', 'flex'); px(nmz, 'align-items', 'center'); px(nmz, 'justify-content', 'center');
          px(nmz, 'width', '100%'); px(nmz, 'height', '100%');
          px(nmz, 'color', '#fff'); px(nmz, 'font-weight', '700');
          px(nmz, 'text-shadow', '0 1px 2px #000, 0 0 6px rgba(0,0,0,.9)');
        }
        /* the enlarged card is the one place the whole text is read, so the art
           stops above the frame's plates and the text takes the frame's box */
        if (art) { px(art, 'height', (h * 0.565).toFixed(1) + 'px'); }
        var zt = card.querySelector('.c-text');
        if (zt) {
          px(zt, 'display', 'block');
          px(zt, 'position', 'absolute');
          px(zt, 'left', (w * 0.06).toFixed(1) + 'px');
          px(zt, 'top', (h * 0.752).toFixed(1) + 'px');
          px(zt, 'width', (w * 0.88).toFixed(1) + 'px');
          px(zt, 'height', (h * 0.198).toFixed(1) + 'px');
          px(zt, 'overflow', 'hidden');
          px(zt, 'text-align', 'center');
          px(zt, 'display', 'flex'); px(zt, 'align-items', 'center'); px(zt, 'justify-content', 'center');
          px(zt, 'color', '#f6ecd6');
          px(zt, 'line-height', '1.32');
          px(zt, 'z-index', '4');
          /* fill the frame's box: grow the text until the block nearly fills it,
             so no empty band of panel is left under the last line */
          var fitZoomText = function () {
            var zf = w * 0.044, zg = 0;
            px(zt, 'font-size', zf.toFixed(1) + 'px');
            if (!zt.getBoundingClientRect().height) { return false; }
            while (zg++ < 16) {
              var zr = document.createRange(); zr.selectNodeContents(zt);
              var zch = zr.getBoundingClientRect().height;
              var zbox = zt.getBoundingClientRect().height;
              if (!zbox || zch > zbox * 0.90 || zf > w * 0.078) { break; }
              zf *= 1.045;
              px(zt, 'font-size', zf.toFixed(1) + 'px');
            }
            return true;
          };
          if (!fitZoomText()) {
            var ztries = 0;
            var zretry = function () {
              if (fitZoomText() || ++ztries > 8) { return; }
              setTimeout(zretry, 120);
            };
            setTimeout(zretry, 120);
          }
          /* the Arabic face loads after the first pass, and the fallback face
             wraps to more lines, so the fit is redone once fonts are ready */
          if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fitZoomText); }
        }
      }
      var pa = card.querySelector('.c-atk'), ph = card.querySelector('.c-hp');
      /* the frame paints the plates: the ATK bar runs x 5.4 to 42.5 percent and
         the DEF bar x 47 to 86, both y 69.6 to 73.6, with the label in the left
         half. We draw only the number, right aligned in the right half. */
      var pt = zoom ? (h * 0.678).toFixed(1) + 'px' : (h * 0.696).toFixed(1) + 'px';
      var phh = zoom ? (h * 0.064).toFixed(1) + 'px' : (h * 0.040).toFixed(1) + 'px';
      /* the plates are drawn, not inherited from the frame: outline, label,
         and the number centred inside the plate, all inside the card */
      var pr = (w * 0.014).toFixed(1) + 'px';
      var lblF = Math.max(5, h * 0.030).toFixed(1) + 'px';
      function plate(el, bg, lbl) {
        if (!el) { return; }
        px(el, 'position', 'absolute');
        px(el, 'top', pt); px(el, 'height', phh);
        px(el, 'left', el === pa ? (w * 0.054).toFixed(1) + 'px' : (w * 0.47).toFixed(1) + 'px');
        px(el, 'width', el === pa ? (w * 0.371).toFixed(1) + 'px' : (w * 0.39).toFixed(1) + 'px');
        px(el, 'background', 'none');
        px(el, 'box-shadow', 'none');
        px(el, 'border-radius', '0');
        px(el, 'font-size', lblF);
        px(el, 'color', '#f3e2b6');
        px(el, 'letter-spacing', '0.02em');
        /* in the hand's fan the card in front covers the left end of the
           plate, which is exactly where a label would sit: the number is what
           has to be read there, so the hand centres it and carries no label */
        var inHand = !!card.closest('#hand-p1') || !!card.closest('#card-zoom');
        px(el, 'justify-content', 'flex-end');
        px(el, 'padding', '0 ' + (w * 0.045).toFixed(1) + 'px');
        px(el, 'box-sizing', 'border-box');
        px(el, 'overflow', 'hidden');
        /* the frame's own bar already carries the sword and the ATK label, so
           nothing of ours is drawn in the label's half */
        var lb = el.querySelector('.pl-lbl');
        if (lb) { lb.style.display = 'none'; }
        return;
        if (!lb) {
          lb = document.createElement('span');
          lb.className = 'pl-lbl';
          el.insertBefore(lb, el.firstChild);
        }
        lb.textContent = lbl;
        px(lb, 'flex', '0 0 auto');
        px(lb, 'font-size', (h * 0.022).toFixed(2) + 'px');
        px(lb, 'font-weight', '800');
        px(lb, 'color', '#e9cf94');
        px(lb, 'text-shadow', '0 1px 2px #000');
        px(lb, 'padding', '0 ' + (w * 0.012).toFixed(1) + 'px 0 0');
        px(lb, 'line-height', '1');
        px(lb, 'padding', '0 ' + (w * 0.012).toFixed(1) + 'px');
      }
      /* the element symbol, drawn inside the frame's own medallion: it is how
         the card is told apart at a glance, so it is a drawn symbol sized to
         the medallion, not left to the frame's empty disc */
      if (card.dataset.el) {
        var med = card.querySelector('.el-med');
        if (!med && card.classList.contains('has-face')) { med = null; }
        if (!med && !card.classList.contains('has-face')) {
          med = document.createElement('span');
          med.className = 'el-med';
          card.appendChild(med);
        }
        var icon = card.dataset.fusion === '1' ? 'fusion' : card.dataset.el;
        var msz = (w * (zoom ? 0.132 : 0.148)).toFixed(1) + 'px';
        px(med, 'position', 'absolute');
        px(med, 'left', (w * (zoom ? 0.090 : 0.077)).toFixed(1) + 'px');
        px(med, 'top', (h * (zoom ? 0.042 : 0.035)).toFixed(1) + 'px');
        px(med, 'width', msz); px(med, 'height', msz);
        if (zoom) {
          /* the nopanel frame has no medallion socket of its own, so the ring is
             drawn here: a complete gold ring on the disc, above everything */
          px(med, 'border', (w * 0.006).toFixed(1) + 'px solid #d8b25c');
          px(med, 'border-radius', '50%');
          px(med, 'box-sizing', 'content-box');
          px(med, 'background-origin', 'border-box');
          px(med, 'box-shadow', '0 0 ' + (w * 0.010).toFixed(1) + 'px rgba(0,0,0,.85), inset 0 0 ' + (w * 0.012).toFixed(1) + 'px rgba(0,0,0,.75)');
        }
        px(med, 'background', 'url(img/cardframes/icon-' + icon + '.png) center center / contain no-repeat');
        /* the dark element's medallion art is nearly black (mean luma 53), so
           on the dark disc it read as an empty ring. Lifted, it shows. */
        var dimIco = (icon === 'dark' || icon === 'neutral');
        px(med, 'filter', (dimIco ? 'brightness(1.6) contrast(1.06) ' : '') +
          'drop-shadow(0 1px 2px rgba(0,0,0,.95)) drop-shadow(0 0 3px rgba(0,0,0,.55))');
        px(med, 'z-index', zoom ? '8' : '6');
        px(med, 'pointer-events', 'none');
      }

      plate(pa, 'linear-gradient(180deg,#4a1108,#230603)', 'ATK');
      plate(ph, 'linear-gradient(180deg,#0a2a4a,#03101f)', 'DEF');

      /* the level stars: their own space at the right end of the name bar,
         inside the bar, never straddling its edge */
      var st = card.querySelector('.b916-stars');
      if (st) {
        /* the level lives in the slot the frame paints below the name bar's
           right end (x 84-96%, y 10.5-14.5% of the card). Level 1 to 3 is the
           star row, right aligned inside the slot; level 4 and up is the
           level as a numeral filling the slot's inner height and centred in
           it, because a six-star row at hand size is 2.1px a star and reads
           as a dotted line. */
        if (st.parentNode !== card) { card.appendChild(st); }
        var lit = 0, kids0 = st.children;
        for (var q0 = 0; q0 < kids0.length; q0++) {
          if (kids0[q0].classList.contains('on')) { lit++; }
        }
        var slotL = w * 0.84, slotW = w * 0.12;
        var slotT = h * 0.105, slotH = h * 0.040;
        var innerW = slotW * 0.90, innerH = slotH * 0.70;
        var numMode = lit >= 4;
        var slot = Math.min(innerH, innerW / Math.max(1, lit));
        var gapS = Math.max(0.2, slot * 0.10);
        var kids = st.children;
        for (var si = 0; si < kids.length; si++) {
          var on = kids[si].classList.contains('on');
          px(kids[si], 'display', on ? 'block' : 'none');
          px(kids[si], 'width', slot.toFixed(2) + 'px');
          px(kids[si], 'height', slot.toFixed(2) + 'px');
          px(kids[si], 'flex', '0 0 auto');
          px(kids[si], 'background', 'url(img/cardframes/star.png) center center / contain no-repeat');
        }
        px(st, 'position', 'absolute');
        px(st, 'left', (slotL + slotW * 0.05).toFixed(1) + 'px');
        px(st, 'top', (slotT + (slotH - innerH) / 2).toFixed(1) + 'px');
        px(st, 'right', 'auto');
        px(st, 'width', innerW.toFixed(1) + 'px');
        px(st, 'height', innerH.toFixed(1) + 'px');
        px(st, 'display', (lit && !numMode) ? 'flex' : 'none');
        px(st, 'align-items', 'center');
        px(st, 'justify-content', 'flex-end');
        px(st, 'gap', gapS.toFixed(2) + 'px');
        px(st, 'margin', '0');
        px(st, 'z-index', '6');
        st.__slot = slot;
        /* the numeral: centred in the slot, as tall as its inner height, in
           the same gold as the name */
        var lvNum = card.querySelector('.lvl-slot');
        if (numMode) {
          if (!lvNum) {
            lvNum = document.createElement('span');
            lvNum.className = 'lvl-slot';
            card.appendChild(lvNum);
          }
          lvNum.textContent = String(lit);
          px(lvNum, 'position', 'absolute');
          px(lvNum, 'left', slotL.toFixed(1) + 'px');
          px(lvNum, 'top', (slotT + (slotH - innerH) / 2).toFixed(1) + 'px');
          px(lvNum, 'width', slotW.toFixed(1) + 'px');
          px(lvNum, 'height', innerH.toFixed(1) + 'px');
          px(lvNum, 'display', 'flex');
          px(lvNum, 'align-items', 'center');
          px(lvNum, 'justify-content', 'center');
          px(lvNum, 'font-weight', '800');
          px(lvNum, 'font-size', (innerH * 0.96).toFixed(2) + 'px');
          px(lvNum, 'line-height', '1');
          px(lvNum, 'color', '#f4e8c4');
          px(lvNum, 'text-shadow', '0 1px 2px #000, 0 0 4px rgba(0,0,0,.9)');
          px(lvNum, 'z-index', '6');
          px(lvNum, 'pointer-events', 'none');
        } else if (lvNum) {
          px(lvNum, 'display', 'none');
        }
      /* a card on the board still has to say its level: at that size the
           stars are too small to count, so the level is a numeral beside the
           element medallion, in the slot the star row leaves empty */
        /* the numeral that stood in for the stars on small cards is gone: it
           was painted on top of the star row on a 117px hand card, which is
           why the hand looked like it had no stars at all */
        var oldn0 = card.querySelector('.lvl-num');
        if (oldn0 && oldn0.parentNode) { oldn0.parentNode.removeChild(oldn0); }
        card.__lvlNum = null;
      }
    }

    /* ATK and DEF: one size per card, set from the longest number in the set,
       so a 600 and a 3100 are never set at different sizes and both fit */
    var atk = card.querySelector('.c-stats .c-atk');
    if (atk) {
      var bw = atk.offsetWidth || w * 0.42;
      var bh = atk.offsetHeight || h * 0.086;
      /* the number fills the plate's height and is squeezed sideways only as
         far as it must be to stay inside the plate, so a field card reads */
      /* the plate is 8.6 percent of the card and the number sits inside it at
         the largest size that fits, never below a readable floor */
      /* the plate now carries its own ATK/DEF label, so the number gets the
         plate's width minus the label, not the whole plate */
      var room = bw * 0.72;
      var fs = Math.min(bh * 0.72, 26);
      var need = LONG * RATIO * fs;
      var sx = need > room ? room / need : 1;
      if (sx < 0.62) { fs = fs * (sx / 0.62); sx = 0.62; }
      if (fs > 5) {
        var nums = card.querySelectorAll('.c-stats .num');
        for (var i = 0; i < nums.length; i++) {
          px(nums[i], 'font-size', fs.toFixed(2) + 'px');
          px(nums[i], 'line-height', '1');
          px(nums[i], 'letter-spacing', '-0.02em');
          px(nums[i], 'white-space', 'nowrap');
          px(nums[i], 'transform-origin', 'center center');
          px(nums[i], 'flex', '0 0 auto');
          px(nums[i], 'text-align', 'center');
          /* the fan covers the plate's left edge by a hair, so the number is
             nudged clear of it rather than sitting under the card in front */
          if (card.closest('#hand-p1')) {
            px(nums[i], 'position', 'relative');
            px(nums[i], 'left', '2.5px');
          }
          px(nums[i], 'transform', sx < 0.995 ? 'scaleX(' + sx.toFixed(3) + ')' : 'none');
        }
      }
    }

    /* the name: shrink to fit its bar, wrap to a second line only when it
       still does not fit, never an ellipsis */
    var nm = card.querySelector('.c-name');
    var band = card.querySelector('.c-band');
    if (nm && band) {
      /* the band's own height and padding were written in container-query
         units, which this webview drops, so the name ran from edge to edge and
         its first letters sat under the element medallion. measured here. */
      /* the name's own box: the band's content width, not its outer width,
         or the size is fitted to space the text cannot use */
      /* a max-height left by the previous pass would clamp the box this pass
         measures, so it is cleared before measuring */
      px(nm, 'max-height', 'none');
      var bwd = nm.clientWidth || band.clientWidth, bht = nm.clientHeight || band.clientHeight;
      if (bwd && bht) {
        px(nm, 'overflow', 'hidden');
        px(nm, 'text-overflow', 'clip');
        px(nm, 'text-align', 'center');
        /* a pixel of clearance at the top and the bottom of the bar, so a font
           fallback on the device cannot push a letter through the border */
        var fitH = Math.max(6, bht - 2);
        px(nm, 'max-height', bht + 'px');
        px(nm, 'word-break', 'keep-all');
        /* ONE line, always. The name shrinks to the width left after the star
           row, and when it still does not fit at the floor the star row is
           what gives way, never the name: a wrapped name fills the whole bar
           and leaves nothing readable. */
        px(nm, 'white-space', 'nowrap');
        px(nm, 'overflow-wrap', 'normal');
        px(nm, 'line-height', '1.02');
        var rng = document.createRange();
        var widthAt = function (f) {
          px(nm, 'font-size', f.toFixed(2) + 'px');
          rng.selectNodeContents(nm);
          return rng.getBoundingClientRect().width;
        };
        var floor1 = Math.max(6.5, h * 0.024);
        var fitLine = function (avail) {
          var f = Math.min(fitH * 0.92, 20);
          var wd = widthAt(f);
          if (wd > avail) { f = Math.max(floor1, f * (avail / wd) * 0.98); wd = widthAt(f); }
          return { f: f, w: wd, ok: wd <= avail + 0.6 };
        };
        var r1 = fitLine(bwd - 2);
        if (!r1.ok) {
          /* the name never loses a letter: the floor gives way, not the word */
          var fl2 = r1.f;
          while (fl2 > 3.6 && widthAt(fl2) > bwd - 2) { fl2 -= 0.15; }
          r1 = { f: fl2, w: widthAt(fl2), ok: true };
        }
        if (false) {
          /* decided once per card and remembered, so the layout cannot
             oscillate between passes: stars shown, name measured, stars
             dropped, and back again */
          card.__dropStars = 1;
          px(st, 'display', 'none');
          void band.offsetWidth;
          var bwd2 = nm.clientWidth || band.clientWidth;
          r1 = fitLine(bwd2 - 2);
          if (!r1.ok) {
            /* last resort: still one line, the font drops below the floor */
            var fl = r1.f;
            while (fl > 4.2 && widthAt(fl) > bwd2 - 2) { fl -= 0.2; }
            r1 = { f: fl, w: widthAt(fl), ok: true };
          }
        } else if (r1.ok && card.__dropStars) {
          card.__dropStars = 0;
        }
        px(nm, 'font-size', r1.f.toFixed(2) + 'px');
        px(nm, 'line-height', (r1.f * 1.02).toFixed(2) + 'px');
        var nameFs = r1.f;
        if (card.__lvlNum) { px(card.__lvlNum, 'font-size', nameFs.toFixed(2) + 'px'); }
      }
    }

    var lv = card.querySelector('.c-lvl');
    if (lv) { px(lv, 'font-size', Math.max(5, h * 0.020).toFixed(2) + 'px'); }

    var meta = card.querySelector('.c-meta');
    if (meta) { px(meta, 'font-size', Math.max(5, h * 0.022).toFixed(2) + 'px'); }

    var tx = card.querySelector('.c-text');
    if (tx && tx.textContent.replace(/\s/g, '')) {
      var tw = tx.clientWidth || w * 0.85;
      var th = tx.clientHeight || h * 0.2;
      var tf = Math.max(7, Math.min(h * 0.030, tw / 20));
      for (var m = 0; m < 24; m++) {
        px(tx, 'font-size', tf.toFixed(2) + 'px');
        if (tx.scrollHeight <= th + 1) { break; }
        tf -= 0.4;
        if (tf <= 7) { break; }
      }
      px(tx, 'font-size', tf.toFixed(2) + 'px');
    }
  }


  /* the hand sits on the player bar: measured from the bar's own top edge, so
     no dead band can open between them at any screen ratio */
  function anchorHand() {
    var hand = document.getElementById('hand-p1');
    var bar = document.getElementById('bar-p1');
    if (!hand || !bar || !hand.offsetHeight) { return; }
    var br = bar.getBoundingClientRect();
    if (!br.height) { return; }
    /* the strip is only as tall as the cards it holds, so nothing empty can
       sit between the field and the hand */
    /* the strip keeps the height the layout gives it, from the foot of the
       painted board to the bar, so its own ledge fills that space instead of
       leaving a bare band; the cards sit at the foot of the strip */
    hand.style.setProperty('align-items', 'flex-end', 'important');
    hand.style.setProperty('padding-bottom', '2px', 'important');
    /* the board is scaled to cover the screen, so its origin sits left of the
       viewport; centring the cards keeps the first and last card on screen */
    hand.style.setProperty('justify-content', 'flex-start', 'important');
    hand.style.setProperty('padding-inline', '10px', 'important');
  }


  /* the field block is pulled down onto the hand, so no band of empty board can
     open between the last row of wells and the cards in hand */
  /* the four rows are placed by the stylesheet so they fill the board from the
     rival's plate to the hand; nothing moves them at runtime any more, which is
     what used to open a band under the field */
  function anchorFieldOld() {
    var hand = document.getElementById('hand-p1');
    var ids = ['st-p2', 'mon-p2', 'mon-p1', 'st-p1'];
    var zs = [];
    for (var i = 0; i < ids.length; i++) { var z = document.getElementById(ids[i]); if (z) zs.push(z); }
    if (!hand || zs.length !== 4 || !hand.offsetHeight) { return; }
    var last = zs[3];
    var handTop = hand.getBoundingClientRect().top;
    var gap = Math.max(6, Math.round(window.innerHeight * 0.008));
    var want = handTop - gap;
    var have = last.getBoundingClientRect().bottom;
    var delta = Math.round(want - have);
    if (!delta || Math.abs(delta) > window.innerHeight * 0.25) { return; }
    for (var k = 0; k < zs.length; k++) {
      var t = parseFloat(zs[k].dataset.baseTop || '0');
      if (!t) { t = zs[k].getBoundingClientRect().top; zs[k].dataset.baseTop = String(t); }
      zs[k].style.setProperty('top', Math.round(t + delta) + 'px', 'important');
    }
  }

  function run() {
    anchorHand();
    /* anchorField is retired: the rows are placed by the stylesheet */
    var cards = document.querySelectorAll('#screen-game .card, #screen-deck .card, #peek .card, #lift .card, #card-zoom .card');
    for (var i = 0; i < cards.length; i++) { fitCard(cards[i]); }
  }

  window.FaceFit = { run: run };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 80); });
  } else { setTimeout(run, 80); }
  setInterval(run, 350);
  window.addEventListener('resize', function () { setTimeout(run, 90); });
})();
