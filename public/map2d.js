/* The Ayn Jalut map in two dimensions. Real Natural Earth geography in one SVG,
   the six cities as buttons on their own coordinates, and the same four stops,
   notes and slider the 3D version had. No canvas, no WebGL, nothing to fail. */
(function () {
  var host = document.querySelector('.map2d[data-map2d]');
  if (!host) return;
  /* the site can live under a base path (/deewan/), so resolve the picture
     against this script's own address rather than the domain root */
  var self = document.currentScript || document.querySelector('script[src*="map2d.js"]');
  var base = self ? new URL('.', self.src).href : location.href;
  var stage = host.querySelector('.map2d-stage');
  var slider = host.querySelector('.map2d-range');
  var stamp = host.querySelector('.map2d-stamp');
  var note = host.querySelector('.map2d-note');
  var img = host.querySelector('img[data-src]');
  if (img && !img.src) { img.src = base + img.getAttribute('data-src'); }
  var labels = [].slice.call(host.querySelectorAll('.map2d-label'));
  if (!stage || !labels.length) return;

  var STOPS = [
    '1258 ഫെബ്രുവരി · ബാഗ്ദാദ് വീണു',
    '1260 ജനുവരി · അലപ്പോ കീഴടങ്ങി',
    '1260 മാർച്ച് · ദമാസ്കസ് കീഴടങ്ങി',
    '1260 സെപ്റ്റംബർ 3 · ഐൻ ജാലൂത്ത്'
  ];

  /* land or sea, from the same Natural Earth polygons the map is drawn from */
  var MASK = ["111111111111111111111111111111111111111111111111111111111111111111111111", "000111111111111111111111111111111111111111111111111111111111111111111111", "100111111111111111111111111111111111111111111111111111111111111111111111", "100111111111111111111111111111111111111111111111111111111111111111111111", "100111111111111111111111111111111111111111111111111111111111111111111111", "110111111111111111111111111111111111111111111111111111111111111111111111", "110111111111111111111111111111111111111111111111111111111111111111111111", "111100111111111111111111111111111111111111111111111111111111111111111111", "111101111111111111111111111111111111111111111111111111111111111111111111", "111111111111110111111111111111111111111111111111111111111111111111111111", "011000011011110001111100011111111111111111111111111111111111111111111111", "000001111000000000100000011111111111111111111111111111111111111111111111", "110001100000000000111110011111111111111111111111111111111111111111111111", "111110000000000001111100011111111111111111111111111111111111111111111111", "110000000000000001111100011111111111111111111111111111111111111111111111", "000000000000000000110000011111111111111111111111111111111111111111111111", "000000000000000000000000111111111111111111111111111111111111111111111111", "000000000000000000000000111111111111111111111111111111111111111111111111", "000000000000000000000001111111111111111111111111111111111111111111111111", "000000000000000000000001111111111111111111111111111111111111111111111111", "000000000000000000000001111111111111111111111111111111111111111111111111", "100000000000000000000001111111111111111111111111111111111111111111111111", "110100000000001100000011111111111111111111111111111111111111111111111111", "111111100000111111000111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111101111111111111111", "111111111111111111111111111111111111111111111111111111000011111111111111", "111111111111111111111111111111111111111111111111111111000011111111111111", "111111111111111111111111111111111111111111111111111111000001111111111111", "111111111111111111111111111111111111111111111111111111100001111111111111", "111111111111111111111110111111111111111111111111111111100000111111111111", "111111111111111111111000111111111111111111111111111111110000001111111111", "111111111111111111111100011111111111111111111111111111111000000011111111", "111111111111111111111100001111111111111111111111111111111100000001111111", "111111111111111111111100000111111111111111111111111111111111100000000001", "111111111111111111111110000111111111111111111111111111111111100000000011", "111111111111111111111110000111111111111111111111111111111111100000000111", "111111111111111111111111000011111111111111111111111111111111100000001111", "111111111111111111111111100011111111111111111111111111111111100000011111", "111111111111111111111111110001111111111111111111111111111111110111111111"];

  function onLand(cx, cy, w, h) {
    var GW = MASK[0].length, GH = MASK.length;
    var gx = Math.floor(cx / w * GW), gy = Math.floor(cy / h * GH);
    if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return true;
    return MASK[gy].charAt(gx) === '1';
  }

  function layout() {
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    var boxes = [];
    var order = labels.slice().sort(function (a, b) {
      var ab = a.classList.contains('is-big') ? 0 : 1, bb = b.classList.contains('is-big') ? 0 : 1;
      if (ab !== bb) return ab - bb;
      return parseFloat(a.dataset.y) - parseFloat(b.dataset.y);
    });
    /* A label keeps to the side its city is on: Aleppo sits above its pin,
       everything else below. A name never crosses to the other side of its own
       dot, so a city further north can never end up reading below one further
       south, however tight the cluster gets. */
    var STEPS = [7, 13, 20, 29];
    order.forEach(function (el) {
      var pw = el.offsetWidth, ph = el.offsetHeight;
      var x = parseFloat(el.dataset.x) / 100 * w, y = parseFloat(el.dataset.y) / 100 * h;
      var above = el.dataset.side === 'above';
      var DIRS = above
        ? [[1, -0.7], [0, -1], [-1, -0.7], [1, 0], [-1, 0]]
        : [[1, 0.7], [0, 1], [-1, 0.7], [1, 0], [-1, 0]];
      var cands = [];
      for (var si = 0; si < STEPS.length; si++) {
        for (var di = 0; di < DIRS.length; di++) {
          var ux = DIRS[di][0], uy = DIRS[di][1];
          var bx, by;
          if (uy === 0) { bx = x + (ux > 0 ? STEPS[si] : -STEPS[si] - pw); by = y - ph / 2; }
          else {
            bx = x + (ux > 0 ? STEPS[si] : ux < 0 ? -STEPS[si] - pw : -pw / 2);
            by = y + (uy > 0 ? STEPS[si] : -STEPS[si] - ph);
          }
          if (above && by + ph > y - 2) continue;
          if (!above && by < y + 2) continue;
          if (bx < 2 || by < 2 || bx + pw > w - 2 || by + ph > h - 2) continue;
          var hit = false;
          for (var j = 0; j < boxes.length; j++) {
            var q = boxes[j];
            if (bx < q[2] + 3 && bx + pw > q[0] - 3 && by < q[3] + 3 && by + ph > q[1] - 3) { hit = true; break; }
          }
          if (hit) continue;
          var land = onLand(bx + pw / 2, by + ph / 2, w, h);
          cands.push({ bx: bx, by: by, d: Math.hypot(bx + pw / 2 - x, by + ph / 2 - y) + (land ? 0 : 400) });
        }
      }
      cands.sort(function (a, b) { return a.d - b.d; });
      var best = cands.length ? [cands[0].bx, cands[0].by]
        : [Math.min(Math.max(x - pw / 2, 2), w - pw - 2), above ? Math.max(2, y - ph - 7) : Math.min(h - ph - 2, y + 7)];
      boxes.push([best[0], best[1], best[0] + pw, best[1] + ph]);
      el.style.left = best[0] + 'px';
      el.style.top = best[1] + 'px';
    });
  }

  function setStop(i) {
    if (stamp && STOPS[i]) stamp.textContent = STOPS[i];
    labels.forEach(function (el) {
      var on = (+el.dataset.at) <= i;
      el.hidden = !on;
    });
  }

  labels.forEach(function (el) {
    el.addEventListener('click', function () {
      if (!note || !el.dataset.note) return;
      note.textContent = el.dataset.note;
      note.hidden = false;
      labels.forEach(function (o) { o.classList.toggle('is-on', o === el); });
    });
  });
  if (slider) {
    setStop(+slider.value || 0);
    slider.addEventListener('input', function () { setStop(+slider.value); });
  } else { setStop(3); }

  layout();
  if (window.ResizeObserver) { new ResizeObserver(layout).observe(stage); }
  else { window.addEventListener('resize', layout); }
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(layout); }
})();
