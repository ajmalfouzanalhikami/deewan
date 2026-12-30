/* Deewan — reader behaviour. Everything here is progressive enhancement:
   the site reads fine with JavaScript off. */
(function () {
  'use strict';
  var D = document.documentElement;
  var KEY = 'deewan:prefs';
  var DEF = { theme: 'light', font: 'serif', size: 1.06, lh: 1.95, measure: 34, motion: 'full', mode: 'scroll' };

  function prefs() {
    try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return Object.assign({}, DEF); }
  }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }
  function apply(p) {
    D.dataset.theme = p.theme; D.dataset.font = p.font;
    D.dataset.motion = p.motion; D.dataset.mode = p.mode;
    D.style.setProperty('--fs', p.size + 'rem');
    D.style.setProperty('--lh', p.lh);
    D.style.setProperty('--measure', p.measure + 'rem');
  }


  var GISCUS_THEME = { light: 'light', sepia: 'light', dark: 'dark', tile: 'dark_dimmed' };
  function syncGiscus() {
    var t = GISCUS_THEME[D.dataset.theme] || 'light';
    document.querySelectorAll('iframe.giscus-frame').forEach(function (f) {
      try { f.contentWindow.postMessage({ giscus: { setConfig: { theme: t } } }, 'https://giscus.app'); } catch (e) {}
    });
  }

  /* ---------- settings panel ---------- */
  var panel = document.getElementById('settings');
  function syncPanel() {
    if (!panel) return;
    var p = prefs();
    panel.querySelectorAll('.seg [data-value]').forEach(function (b) {
      var g = b.parentElement.dataset.group;
      b.setAttribute('aria-pressed', String(p[g] === b.dataset.value));
    });
    panel.querySelectorAll('.swatch').forEach(function (b) {
      b.setAttribute('aria-pressed', String(p.theme === b.dataset.value));
    });
    panel.querySelectorAll('[data-range]').forEach(function (r) {
      r.value = p[r.dataset.range];
    });
  }
  function openPanel(on) {
    if (!panel) return;
    panel.classList.toggle('open', on);
    panel.setAttribute('aria-hidden', String(!on));
    if (on) { var f = panel.querySelector('button, input'); if (f) f.focus(); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open-settings]');
    if (t) { openPanel(true); return; }
    if (e.target.closest('[data-close-settings]')) { openPanel(false); return; }
    if (panel && panel.classList.contains('open') && !e.target.closest('#settings')) openPanel(false);
  });
  if (panel) {
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-value]');
      if (!b) return;
      var p = prefs();
      var g = b.parentElement.dataset.group;
      var reload = g === 'mode' && p.mode !== b.dataset.value;
      p[g] = b.dataset.value;
      save(p); apply(p); syncPanel(); syncGiscus();
      if (reload) setTimeout(function () { location.reload(); }, 120);
    });
    panel.addEventListener('input', function (e) {
      var r = e.target.closest('[data-range]');
      if (!r) return;
      var p = prefs();
      p[r.dataset.range] = parseFloat(r.value);
      save(p); apply(p);
    });
  }
  syncPanel();
  apply(prefs());
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') openPanel(false);
  });

  /* ---------- opening doors ---------- */
  var opening = document.getElementById('opening');
  if (opening) {
    var seen = false;
    try { seen = localStorage.getItem('deewan:opened') === '1'; } catch (e) {}
    var small = window.matchMedia('(max-width: 860px)').matches;
    if (seen || small || prefs().motion === 'none') {
      opening.remove();
    } else {
      opening.hidden = false;
      opening.setAttribute('aria-hidden', 'false');
      D.style.overflow = 'hidden';
      var close = function () {
        opening.classList.add('open');
        try { localStorage.setItem('deewan:opened', '1'); } catch (e) {}
        D.style.overflow = '';
        setTimeout(function () { opening.classList.add('done'); }, 900);
        setTimeout(function () { if (opening.parentNode) opening.remove(); }, 2000);
      };
      var btn = opening.querySelector('[data-open-door]');
      var skip = opening.querySelector('[data-skip-door]');
      if (btn) btn.addEventListener('click', close);
      if (skip) skip.addEventListener('click', close);
      opening.addEventListener('pointerdown', close, { passive: true });
      opening.addEventListener('click', close);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
      setTimeout(close, 2200);
    }
  }

  /* ---------- reveal + ornaments ---------- */
  var io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  var prose = document.querySelector('.prose');
  if (prose) {
    // the cover is taken from the first image; don't show the same picture twice
    var covEl = document.querySelector('.article-cover img');
    var firstImg = prose.querySelector('img');
    if (covEl && firstImg) {
      var a = (covEl.getAttribute('src') || '').split('?')[0];
      var b = (firstImg.getAttribute('src') || '').split('?')[0];
      if (a && a === b) {
        var wrapP = firstImg.closest('p');
        firstImg.remove();
        if (wrapP && !wrapP.textContent.trim() && !wrapP.querySelector('img')) wrapP.remove();
      }
    }
    // ornaments that draw themselves between sections
    var ornSvg = '<svg class="ornament" viewBox="0 0 120 26" aria-hidden="true">' +
      '<line x1="0" y1="13" x2="44" y2="13"/><line x1="76" y1="13" x2="120" y2="13"/>' +
      '<path d="M60 3 L68 13 L60 23 L52 13 Z"/><circle cx="60" cy="13" r="2.4"/></svg>';
    var kids = Array.prototype.slice.call(prose.children);
    var count = 0;
    kids.forEach(function (el) {
      if (el.tagName === 'P' || el.tagName === 'DIV') {
        count++;
        var prev = el.previousElementSibling;
        var quiet = el.hasAttribute('data-no-ornament') || (prev && prev.hasAttribute('data-no-ornament'));
        if (count % 7 === 0 && !quiet) {
          var d = document.createElement('div');
          d.innerHTML = ornSvg;
          var svg = d.firstChild;
          svg.querySelectorAll('path,circle,line').forEach(function (n) {
            var len = 0;
            try { len = n.getTotalLength ? n.getTotalLength() : 0; } catch (e) {}
            n.style.setProperty('--len', String(Math.ceil(len || 200)));
          });
          prose.insertBefore(svg, el);
        }
      }
    });
    if (D.dataset.motion !== 'none' && 'IntersectionObserver' in window) {
      var oio = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('drawn'); oio.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -12% 0px' });
      prose.querySelectorAll('.ornament').forEach(function (o) { oio.observe(o); });
    } else {
      prose.querySelectorAll('.ornament').forEach(function (o) { o.classList.add('drawn'); });
    }

    // drop cap: first grapheme cluster of the first real paragraph
    var firstP = null;
    Array.prototype.some.call(prose.querySelectorAll('p'), function (p) {
      if (p.textContent.trim().length > 40 && !p.querySelector('img')) { firstP = p; return true; }
      return false;
    });
    if (firstP) {
      var walker = document.createTreeWalker(firstP, NodeFilter.SHOW_TEXT, null);
      var node = walker.nextNode();
      if (node && node.nodeValue.trim() && node.parentNode === firstP) {
        var txt = node.nodeValue;
        var lead = txt.length - txt.replace(/^\s+/, '').length;
        var graphemes = null;
        try {
          if (window.Intl && Intl.Segmenter) {
            var seg = new Intl.Segmenter('ml', { granularity: 'grapheme' });
            var it = seg.segment(txt.slice(lead));
            var first = it[Symbol.iterator]().next();
            graphemes = first.value ? first.value.segment : null;
          }
        } catch (e) {}
        if (!graphemes) graphemes = txt.slice(lead, lead + 1);
        var span = document.createElement('span');
        span.className = 'dropcap';
        span.textContent = graphemes;
        node.nodeValue = txt.slice(0, lead) + txt.slice(lead + graphemes.length);
        firstP.insertBefore(span, node);
      }
    }

    // contents list
    var heads = Array.prototype.slice.call(prose.querySelectorAll('h2, h3'));
    if (heads.length >= 2) {
      var det = document.createElement('details');
      det.className = 'toc';
      var sum = document.createElement('summary');
      sum.textContent = 'ഉള്ളടക്കം';
      det.appendChild(sum);
      var ol = document.createElement('ol');
      heads.forEach(function (h, i) {
        if (!h.id) h.id = 'sec-' + i;
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.textContent;
        li.appendChild(a);
        if (h.tagName === 'H3') li.style.marginInlineStart = '1rem';
        ol.appendChild(li);
      });
      det.appendChild(ol);
      prose.insertBefore(det, prose.firstChild);
    }

    // pull quotes: short blockquotes get the display treatment
    prose.querySelectorAll('blockquote').forEach(function (b) {
      if (b.textContent.trim().length < 230) b.classList.add('pull-quote');
    });

    // image zoom
    var zoom = document.createElement('dialog');
    zoom.className = 'zoom';
    zoom.innerHTML = '<button class="close" type="button" aria-label="അടയ്ക്കുക">✕</button><img alt="" />';
    document.body.appendChild(zoom);
    var zoomImg = zoom.querySelector('img');
    prose.addEventListener('click', function (e) {
      var img = e.target.closest('img');
      if (!img) return;
      if (img.closest('a')) return;
      e.preventDefault();
      zoomImg.src = img.currentSrc || img.src;
      zoomImg.alt = img.alt || '';
      if (zoom.showModal) zoom.showModal(); else window.open(img.src, '_blank');
    });
    zoom.querySelector('.close').addEventListener('click', function () { zoom.close(); });
    zoom.addEventListener('click', function (e) { if (e.target === zoom) zoom.close(); });
  }

  /* ---------- reading progress + resume ---------- */
  var bar = document.querySelector('.progress i');
  if (bar) {
    var tick = function () {
      var h = document.body.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
      bar.style.width = (p * 100).toFixed(2) + '%';
      return p;
    };
    window.addEventListener('scroll', tick, { passive: true });
    tick();
  }

  var art = document.querySelector('[data-slug]');
  if (art) {
    var slug = art.dataset.slug;
    var posKey = 'deewan:pos:' + slug;
    var resumeBar = document.querySelector('[data-resume]');
    var saved = 0;
    try { saved = parseFloat(localStorage.getItem(posKey) || '0') || 0; } catch (e) {}
    if (resumeBar && saved > 0.15 && saved < 0.97) {
      resumeBar.hidden = false;
      resumeBar.querySelector('button').addEventListener('click', function () {
        var h = document.body.scrollHeight - window.innerHeight;
        window.scrollTo({ top: saved * h, behavior: 'smooth' });
        resumeBar.hidden = true;
      });
    }
    var savePos = function () {
      var h = document.body.scrollHeight - window.innerHeight;
      if (h <= 0) return;
      var p = window.scrollY / h;
      if (p > 0.02 && p < 0.985) { try { localStorage.setItem(posKey, p.toFixed(4)); } catch (e) {} }
    };
    var st = null;
    window.addEventListener('scroll', function () {
      if (st) return;
      st = setTimeout(function () { st = null; savePos(); }, 600);
    }, { passive: true });
  }

  /* ---------- page-turn mode ---------- */
  if (prose && D.dataset.mode === 'page') {
    var nodes = Array.prototype.slice.call(prose.children).filter(function (n) {
      return !n.classList.contains('toc') && !n.classList.contains('page-nav');
    });
    if (nodes.length) {
      var pages = [], cur = [], len = 0, LIMIT = 1500;
      nodes.forEach(function (n) {
        var t = n.textContent.length + (n.querySelector && n.querySelector('img') ? 700 : 0);
        if (len + t > LIMIT && cur.length) { pages.push(cur); cur = []; len = 0; }
        cur.push(n); len += t;
      });
      if (cur.length) pages.push(cur);
      var holder = document.createElement('div');
      var nav = document.createElement('div');
      nav.className = 'page-nav';
      nav.innerHTML = '<button class="tool" type="button" data-pg="prev" aria-label="മുൻ പേജ്">‹ മുൻപ്</button>' +
        '<span data-pg-count>1 / ' + pages.length + '</span>' +
        '<button class="tool" type="button" data-pg="next" aria-label="അടുത്ത പേജ്">അടുത്തത് ›</button>';
      pages.forEach(function (grp, i) {
        var d = document.createElement('div');
        d.className = 'turn' + (i === 0 ? ' on' : '');
        d.setAttribute('data-page', String(i + 1));
        grp.forEach(function (n) { d.appendChild(n); });
        holder.appendChild(d);
      });
      prose.appendChild(holder);
      prose.appendChild(nav);
      var idx = 0;
      var show = function (i) {
        idx = Math.max(0, Math.min(pages.length - 1, i));
        holder.querySelectorAll('.turn').forEach(function (t, j) { t.classList.toggle('on', j === idx); });
        var c = nav.querySelector('[data-pg-count]');
        if (c) c.textContent = (idx + 1) + ' / ' + pages.length;
        window.scrollTo({ top: Math.max(0, (art ? art.offsetTop : 0) + 120), behavior: 'smooth' });
        if (bar) bar.style.width = (((idx + 1) / pages.length) * 100).toFixed(2) + '%';
      };
      nav.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pg]');
        if (!b) return;
        show(b.dataset.pg === 'next' ? idx + 1 : idx - 1);
      });
      document.addEventListener('keydown', function (e) {
        if (e.target.closest('input, textarea, select')) return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); show(idx + 1); }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(idx - 1); }
      });
      show(0);
    }
  }

  /* ---------- article tools: focus, listen, ambient ---------- */
  var focusBtn = document.querySelector('[data-focus-btn]');
  if (focusBtn) {
    focusBtn.addEventListener('click', function () {
      var on = D.dataset.focus === 'on';
      D.dataset.focus = on ? 'off' : 'on';
      focusBtn.setAttribute('aria-pressed', String(!on));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  var listenBtn = document.querySelector('[data-listen]');
  if (listenBtn) {
    var synth = window.speechSynthesis;
    var speaking = false, chunks = [], ci = 0;
    var stopAll = function () {
      if (synth) synth.cancel();
      speaking = false; ci = 0;
      listenBtn.setAttribute('aria-pressed', 'false');
      listenBtn.querySelector('span').textContent = 'കേൾക്കുക';
    };
    listenBtn.addEventListener('click', function () {
      if (!synth) {
        alert('ഈ ബ്രൗസറിൽ വായിച്ചുകേൾപ്പിക്കാൻ കഴിയുന്നില്ല.');
        return;
      }
      if (speaking) { stopAll(); return; }
      var text = (prose ? prose.innerText : '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      chunks = [];
      for (var i = 0; i < text.length; i += 220) chunks.push(text.slice(i, i + 220));
      ci = 0;
      var voice = null;
      try {
        voice = (synth.getVoices() || []).filter(function (v) { return /^ml/i.test(v.lang); })[0] || null;
      } catch (e) {}
      var speak = function () {
        if (ci >= chunks.length) { stopAll(); return; }
        var u = new SpeechSynthesisUtterance(chunks[ci]);
        u.lang = 'ml-IN';
        if (voice) u.voice = voice;
        u.rate = 0.95;
        u.onend = function () { ci++; if (speaking) speak(); };
        u.onerror = function () { stopAll(); };
        synth.speak(u);
      };
      speaking = true;
      listenBtn.setAttribute('aria-pressed', 'true');
      listenBtn.querySelector('span').textContent = 'നിർത്തുക';
      if (!voice) {
        var note = document.querySelector('[data-listen-note]');
        if (note) note.hidden = false;
      }
      speak();
    });
    window.addEventListener('beforeunload', function () { if (synth) synth.cancel(); });
  }

  var ambBtn = document.querySelector('[data-ambient]');
  if (ambBtn) {
    var ctx = null, ambOn = false, nodesA = [];
    var startAmb = function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = ctx || new AC();
      if (ctx.state === 'suspended') ctx.resume();
      var master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 620;
      filt.connect(master);
      [110, 164.81, 220.5].forEach(function (f, i) {
        var o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = f;
        var g = ctx.createGain(); g.gain.value = 0.28 / (i + 1);
        o.connect(g); g.connect(filt); o.start();
        nodesA.push(o);
      });
      var lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      var lg = ctx.createGain(); lg.gain.value = 0.0006;
      lfo.connect(lg); lg.connect(master.gain); lfo.start();
      nodesA.push(lfo);
      master.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 3);
      return true;
    };
    ambBtn.addEventListener('click', function () {
      if (!ambOn) {
        if (!startAmb()) { alert('ഈ ബ്രൗസറിൽ ശബ്ദം സാധ്യമല്ല.'); return; }
        ambOn = true; ambBtn.setAttribute('aria-pressed', 'true');
      } else {
        try { nodesA.forEach(function (n) { n.stop(); }); } catch (e) {}
        nodesA = []; ambOn = false; ambBtn.setAttribute('aria-pressed', 'false');
      }
    });
  }

  /* ---------- quote card ---------- */
  var fab = document.getElementById('quote-fab');
  if (fab && prose) {
    var lastSel = '';
    document.addEventListener('selectionchange', function () {
      var s = window.getSelection();
      if (!s || s.isCollapsed) { fab.classList.remove('on'); return; }
      var txt = s.toString().trim();
      if (txt.length < 12) { fab.classList.remove('on'); return; }
      if (!prose.contains(s.anchorNode)) { fab.classList.remove('on'); return; }
      lastSel = txt.slice(0, 320);
      var r = s.getRangeAt(0).getBoundingClientRect();
      fab.style.left = Math.max(12, Math.min(window.innerWidth - 180, r.left)) + 'px';
      fab.style.top = Math.max(70, r.top + window.scrollY - 46) + 'px';
      fab.classList.add('on');
    });
    var wrapText = function (ctx2, text, maxW) {
      var words = text.split(/\s+/), lines = [], line = '';
      words.forEach(function (w) {
        var t = line ? line + ' ' + w : w;
        if (ctx2.measureText(t).width > maxW && line) { lines.push(line); line = w; }
        else line = t;
      });
      if (line) lines.push(line);
      return lines;
    };
    fab.addEventListener('click', function () {
      var prev = document.getElementById('quote-preview');
      if (!prev) return;
      var cv = prev.querySelector('canvas');
      var c = cv.getContext('2d');
      var W = 1080, H = 1080;
      cv.width = W; cv.height = H;
      c.fillStyle = '#fdfaf2'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#17396b'; c.lineWidth = 3; c.strokeRect(40, 40, W - 80, H - 80);
      c.strokeStyle = '#b58f34'; c.lineWidth = 1; c.strokeRect(58, 58, W - 116, H - 116);
      c.fillStyle = '#b58f34';
      c.font = '28px "Noto Serif Malayalam", serif';
      c.textAlign = 'center';
      c.fillText('❋', W / 2, 130);
      c.fillStyle = '#201d19';
      c.font = '600 46px "Noto Serif Malayalam", serif';
      c.textAlign = 'right';
      var lines = wrapText(c, lastSel, W - 240);
      var maxLines = 11;
      if (lines.length > maxLines) {
        lines = lines.slice(0, maxLines);
        lines[maxLines - 1] = lines[maxLines - 1].replace(/[.…]?$/, '…');
      }
      var startY = H / 2 - (lines.length * 74) / 2 + 30;
      lines.forEach(function (l, i) { c.fillText(l, W - 120, startY + i * 74); });
      c.fillStyle = '#56503f';
      c.font = '32px "Manjari", sans-serif';
      c.fillText('ദീവാൻ · അജ്മൽ ഫൗസാൻ അൽഹികമി', W - 120, H - 130);
      prev.classList.add('on');
      var dl = prev.querySelector('[data-dl]');
      var sh = prev.querySelector('[data-share-img]');
      cv.toBlob(function (blob) {
        if (!blob) return;
        var url = URL.createObjectURL(blob);
        dl.href = url;
        dl.download = 'deewan-quote.png';
        if (sh) {
          sh.onclick = function () {
            var file = new File([blob], 'deewan-quote.png', { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
              navigator.share({ files: [file], title: 'ദീവാൻ', text: lastSel }).catch(function () {});
            } else { window.open(url, '_blank'); }
          };
        }
      }, 'image/png');
    });
    var prev = document.getElementById('quote-preview');
    if (prev) {
      prev.addEventListener('click', function (e) {
        if (e.target === prev || e.target.closest('[data-close-quote]')) prev.classList.remove('on');
      });
    }
  }


  /* ---------- comments (giscus, GitHub Discussions) ---------- */
  var giscusEl = document.querySelector('[data-giscus]');
  if (giscusEl) {
    var mountGiscus = function () {
      if (giscusEl.querySelector('script')) return;
      var sc = document.createElement('script');
      sc.src = 'https://giscus.app/client.js';
      sc.async = true;
      sc.crossOrigin = 'anonymous';
      var cfg = {
        'data-repo': 'ajmalfouzanalhikami/deewan',
        'data-repo-id': 'R_kgDOWjFVuQ',
        'data-category': 'Announcements',
        'data-category-id': 'DIC_kwDOWjFVuc4DOhfz',
        'data-mapping': 'specific',
        'data-term': giscusEl.dataset.term || location.pathname,
        'data-strict': '1',
        'data-reactions-enabled': '1',
        'data-emit-metadata': '0',
        'data-input-position': 'bottom',
        'data-theme': GISCUS_THEME[D.dataset.theme] || 'light',
        'data-lang': 'en',
        'data-loading': 'lazy'
      };
      Object.keys(cfg).forEach(function (k) { sc.setAttribute(k, cfg[k]); });
      giscusEl.appendChild(sc);
    };
    if ('IntersectionObserver' in window) {
      var gio = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { mountGiscus(); gio.disconnect(); } });
      }, { rootMargin: '400px' });
      gio.observe(giscusEl);
    } else {
      mountGiscus();
    }
  }

  /* ---------- reactions (device only) ---------- */
  document.querySelectorAll('[data-react]').forEach(function (b) {
    var k = 'deewan:react:' + (art ? art.dataset.slug : '') + ':' + b.dataset.react;
    try { if (localStorage.getItem(k) === '1') b.setAttribute('aria-pressed', 'true'); } catch (e) {}
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-pressed') === 'true';
      b.setAttribute('aria-pressed', String(!on));
      try { localStorage.setItem(k, on ? '0' : '1'); } catch (e) {}
    });
  });

  /* ---------- share buttons ---------- */
  document.querySelectorAll('[data-share]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var u = location.href, t = document.title;
      var kind = a.dataset.share;
      if (kind === 'copy') {
        e.preventDefault();
        if (navigator.clipboard) navigator.clipboard.writeText(u);
        a.setAttribute('aria-pressed', 'true');
        var s = a.querySelector('span'); if (s) { var old = s.textContent; s.textContent = 'പകർത്തി'; setTimeout(function () { s.textContent = old; }, 1600); }
      } else if (kind === 'wa') {
        e.preventDefault();
        window.open('https://wa.me/?text=' + encodeURIComponent(t + ' — ' + u), '_blank');
      } else if (kind === 'tg') {
        e.preventDefault();
        window.open('https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(t), '_blank');
      } else if (kind === 'native') {
        e.preventDefault();
        if (navigator.share) navigator.share({ title: t, url: u }).catch(function () {});
      }
    });
  });

  /* ---------- search ---------- */
  var searchForm = document.querySelector('[data-search]');
  if (searchForm) {
    var input = searchForm.querySelector('input');
    var out = document.querySelector('[data-results]');
    var countEl = document.querySelector('[data-count]');
    var idxData = null;
    var activeLabel = '', activeYear = '';
    var norm = function (s) {
      return (s || '').normalize('NFC').toLowerCase();
    };
    var load = function () {
      return fetch(searchForm.dataset.index, { credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .then(function (d) { idxData = d; render(); });
    };
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var hl = function (text, q) {
      if (!q) return esc(text);
      var t = esc(text);
      q.split(/\s+/).filter(Boolean).forEach(function (w) {
        var safe = esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        try { t = t.replace(new RegExp('(' + safe + ')', 'gi'), '<mark>$1</mark>'); } catch (e) {}
      });
      return t;
    };
    var render = function () {
      if (!idxData) return;
      var q = norm(input.value).trim();
      var rows = idxData.posts.filter(function (p) {
        if (activeLabel && p.labels.indexOf(activeLabel) === -1) return false;
        if (activeYear && String(p.year) !== activeYear) return false;
        if (!q) return true;
        var hay = norm(p.title + ' ' + p.text);
        return q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
      });
      rows.sort(function (a, b) {
        var at = q && norm(a.title).indexOf(q) !== -1 ? 1 : 0;
        var bt = q && norm(b.title).indexOf(q) !== -1 ? 1 : 0;
        if (at !== bt) return bt - at;
        return a.date < b.date ? 1 : -1;
      });
      var lim = rows.slice(0, 60);
      out.innerHTML = lim.map(function (p) {
        var snippet = p.text.slice(0, 190);
        if (q) {
          var i = norm(p.text).indexOf(q.split(/\s+/)[0]);
          if (i > 60) snippet = '…' + p.text.slice(i - 40, i + 150);
        }
        return '<a class="result" href="' + p.url + '"><h3>' + hl(p.title, q) + '</h3>' +
          '<p>' + hl(snippet, q) + '</p>' +
          '<p class="ui" style="font-size:.76rem;color:var(--ink-faint)">' + p.dateText + (p.labels.length ? ' · ' + esc(p.labels.join(', ')) : '') + '</p></a>';
      }).join('');
      if (countEl) countEl.textContent = q || activeLabel || activeYear
        ? rows.length + ' ഫലങ്ങൾ' : 'എല്ലാ ലേഖനങ്ങളും: ' + idxData.posts.length;
      if (!rows.length) out.innerHTML = '<p class="notice">ഒന്നും കണ്ടെത്തിയില്ല. വേറൊരു വാക്ക് നോക്കൂ.</p>';
    };
    input.addEventListener('input', function () {
      if (!idxData) load(); else render();
      var u = new URL(location.href);
      if (input.value) u.searchParams.set('q', input.value); else u.searchParams.delete('q');
      history.replaceState(null, '', u);
    });
    document.querySelectorAll('[data-label]').forEach(function (b) {
      b.addEventListener('click', function () {
        activeLabel = activeLabel === b.dataset.label ? '' : b.dataset.label;
        document.querySelectorAll('[data-label]').forEach(function (x) {
          x.setAttribute('aria-pressed', String(x.dataset.label === activeLabel));
        });
        render();
      });
    });
    document.querySelectorAll('[data-year]').forEach(function (b) {
      b.addEventListener('click', function () {
        activeYear = activeYear === b.dataset.year ? '' : b.dataset.year;
        document.querySelectorAll('[data-year]').forEach(function (x) {
          x.setAttribute('aria-pressed', String(x.dataset.year === activeYear));
        });
        render();
      });
    });
    var q0 = new URLSearchParams(location.search).get('q');
    if (q0) input.value = q0;
    load();
  }

  /* ---------- 404 word game ---------- */
  var game = document.querySelector('[data-game]');
  if (game) {
    var words = ['ദീവാൻ', 'മദീന', 'ഖുർആൻ', 'ചരിത്രം', 'വായന', 'യാത്ര', 'ഹദീസ്', 'ഇൽമ്', 'സഫർ', 'കിതാബ്'];
    var word = words[Math.floor(Math.random() * words.length)];
    var chars = Array.from(word);
    var shuffled = chars.slice().sort(function () { return Math.random() - 0.5; });
    var picked = [];
    var slots = game.querySelector('[data-slots]');
    var pool = game.querySelector('[data-pool]');
    var msg = game.querySelector('[data-msg]');
    var draw = function () {
      slots.textContent = picked.map(function (c) { return c; }).join(' ');
      if (picked.length === chars.length) {
        msg.textContent = picked.join('') === chars.join('') ? 'ശരി! കണ്ടെത്തി.' : 'അല്ല, വീണ്ടും ശ്രമിക്കൂ.';
      }
    };
    shuffled.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = c;
      b.addEventListener('click', function () {
        if (picked.length >= chars.length) return;
        picked.push(c); b.disabled = true; draw();
      });
      pool.appendChild(b);
    });
    var reset = game.querySelector('[data-reset]');
    if (reset) reset.addEventListener('click', function () { location.reload(); });
    draw();
  }


  /* ---------- bookmarks + reading history (device only) ---------- */
  var HKEY = 'deewan:history', BKEY = 'deewan:bookmarks';
  var rd = function (k) { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { return []; } };
  var wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var BASE = '/' + (location.pathname.split('/')[1] || '') + '/';
  var artEl = document.querySelector('[data-slug]');
  if (artEl) {
    var sl = artEl.dataset.slug;
    var tEl = document.querySelector('.article-head h1');
    var dEl = document.querySelector('.article-head .eyebrow');
    var rec = { s: sl, t: tEl ? tEl.textContent : document.title, d: dEl ? dEl.textContent : '', at: Date.now() };
    var hist = rd(HKEY).filter(function (x) { return x.s !== sl; });
    hist.unshift(rec);
    wr(HKEY, hist.slice(0, 60));
    var bmBtn = document.querySelector('[data-bookmark]');
    if (bmBtn) {
      var has = function () { return rd(BKEY).some(function (x) { return x.s === sl; }); };
      bmBtn.setAttribute('aria-pressed', String(has()));
      bmBtn.addEventListener('click', function () {
        var list = rd(BKEY);
        var i = -1;
        list.forEach(function (x, j) { if (x.s === sl) i = j; });
        if (i >= 0) { list.splice(i, 1); bmBtn.setAttribute('aria-pressed', 'false'); }
        else { list.unshift(rec); bmBtn.setAttribute('aria-pressed', 'true'); }
        wr(BKEY, list.slice(0, 200));
      });
    }
  }
  var shelfEl = document.querySelector('[data-shelf]');
  if (shelfEl) {
    var draw = function (sel, items, empty) {
      var el = shelfEl.querySelector(sel);
      if (!el) return;
      if (!items.length) {
        el.innerHTML = '<p class="ui" style="font-size:.88rem;color:var(--ink-faint);margin:.4rem 0">' + empty + '</p>';
        return;
      }
      el.innerHTML = items.map(function (x) {
        return '<a class="tl-item" href="' + BASE + x.s + '/"><time>' + (x.d || '') + '</time><span class="t">' + x.t + '</span></a>';
      }).join('');
    };
    draw('[data-shelf-bookmarks]', rd(BKEY), 'ഇതുവരെ ഒന്നും സൂക്ഷിച്ചിട്ടില്ല. ഒരു ലേഖനത്തിൽ "സൂക്ഷിക്കുക" അമർത്തൂ.');
    draw('[data-shelf-history]', rd(HKEY).slice(0, 12), 'ഈ ഉപകരണത്തിൽ ഇതുവരെ വായനയില്ല.');
  }

  /* ---------- studio ---------- */
  var studio = document.querySelector('[data-studio]');
  if (studio) {
    var REPO = 'ajmalfouzanalhikami/deewan';
    var tok = studio.querySelector('[data-token]');
    var out2 = studio.querySelector('[data-status]');
    var ta = studio.querySelector('[data-body]');
    var prev = studio.querySelector('[data-preview]');
    var listEl = studio.querySelector('[data-posts]');
    try { tok.value = localStorage.getItem('deewan:gh') || ''; } catch (e) {}
    tok.addEventListener('change', function () { try { localStorage.setItem('deewan:gh', tok.value.trim()); } catch (e) {} });
    var md = function (s) {
      var html = s
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/^### (.*)$/gm, '<h3>$1</h3>')
        .replace(/^## (.*)$/gm, '<h2>$1</h2>')
        .replace(/^# (.*)$/gm, '<h2>$1</h2>')
        .replace(/!\[(.*?)\]\((.*?)\)/g, '<img alt="$1" src="$2">')
        .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/^&gt; (.*)$/gm, '<blockquote>$1</blockquote>');
      return html.split(/\n{2,}/).map(function (b) {
        return /^<(h2|h3|img|blockquote|ul|ol)/.test(b.trim()) ? b : '<p>' + b.replace(/\n/g, '<br>') + '</p>';
      }).join('\n');
    };
    var upd = function () { if (prev) prev.innerHTML = md(ta.value); };
    ta.addEventListener('input', function () { upd(); try { localStorage.setItem('deewan:draft', ta.value); } catch (e) {} });
    upd();
    var api = function (path, opts) {
      opts = opts || {};
      opts.headers = Object.assign({
        Authorization: 'Bearer ' + tok.value.trim(),
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
      }, opts.headers || {});
      return fetch('https://api.github.com' + path, opts).then(function (r) {
        return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || r.status); return j; });
      });
    };
    var loadList = function () {
      if (!tok.value.trim() || !listEl) return;
      api('/repos/' + REPO + '/contents/src/content/posts').then(function (items) {
        listEl.innerHTML = items.filter(function (i) { return /\.md$/.test(i.name); })
          .map(function (i) { return '<option value="' + i.name + '">' + i.name + '</option>'; }).join('');
      }).catch(function (e) { out2.textContent = 'പട്ടിക ലഭിച്ചില്ല: ' + e.message; });
    };
    var loadBtn = studio.querySelector('[data-load]');
    if (loadBtn) loadBtn.addEventListener('click', loadList);
    var pub = studio.querySelector('[data-publish]');
    if (pub) pub.addEventListener('click', function () {
      var title = studio.querySelector('[data-title]').value.trim();
      var slug = studio.querySelector('[data-slug]').value.trim().replace(/^\/+|\/+$/g, '');
      var labels = studio.querySelector('[data-labels]').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      var when = studio.querySelector('[data-when]').value;
      var cover = studio.querySelector('[data-cover]').value.trim();
      if (!title || !slug || !ta.value.trim()) { out2.textContent = 'തലക്കെട്ട്, വിലാസം, ഉള്ളടക്കം എന്നിവ വേണം.'; return; }
      var iso = when ? new Date(when).toISOString() : new Date().toISOString();
      var fm = ['---', 'title: ' + JSON.stringify(title), 'date: ' + JSON.stringify(iso),
        'labels: [' + labels.map(function (l) { return JSON.stringify(l); }).join(', ') + ']',
        'slug: ' + JSON.stringify(slug), 'cover: ' + JSON.stringify(cover),
        'excerpt: ' + JSON.stringify(ta.value.replace(/\s+/g, ' ').slice(0, 200)),
        'wordCount: ' + ta.value.split(/\s+/).length, 'commentCount: 0', '---', ''].join('\n');
      var file = 'src/content/posts/' + slug.replace(/\//g, '-') + '.md';
      var body = { message: 'post: ' + title, content: btoa(unescape(encodeURIComponent(fm + ta.value))) };
      out2.textContent = 'സൂക്ഷിക്കുന്നു…';
      fetch('https://api.github.com/repos/' + REPO + '/contents/' + file, {
        headers: { Authorization: 'Bearer ' + tok.value.trim(), Accept: 'application/vnd.github+json' }
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (cur) {
        if (cur && cur.sha) body.sha = cur.sha;
        return api('/repos/' + REPO + '/contents/' + file, { method: 'PUT', body: JSON.stringify(body) });
      }).then(function () {
        out2.textContent = 'അയച്ചു. GitHub Actions ഏകദേശം രണ്ടു മിനിറ്റിനുള്ളിൽ പ്രസിദ്ധീകരിക്കും.';
      }).catch(function (e) { out2.textContent = 'പിഴവ്: ' + e.message; });
    });
  }
})();
