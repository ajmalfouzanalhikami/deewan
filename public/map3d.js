
/* Ayn Jalut campaign map: a small 3D relief with a time slider and city notes.
   Loads itself when it scrolls near the viewport; falls back to a caption. */
(function () {
  var host = document.querySelector('[data-map3d]');
  if (!host) return;
  var SELF = document.currentScript && document.currentScript.src;
  var BASE = SELF ? new URL('.', SELF).href : location.href;

  var LONW = 22.5, LONE = 56.25, LATN = 48.95, LATS = 22.03;
  var DEPTH = 0.72, LIFT0 = 0.010, LIFTK = 0.062;

  function merc(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)); }
  var MN = merc(LATN), MS = merc(LATS);
  function xOf(lon) { return (lon - LONW) / (LONE - LONW); }
  function zOf(lat) { return (MN - merc(lat)) / (MN - MS); }
  function wx(lon) { return (xOf(lon) - 0.5); }
  function wz(lat) { return (zOf(lat) - 0.5) * DEPTH; }

  var STOPS = [
    { label: '1258 ഫെബ്രുവരി', note: 'ബാഗ്ദാദ് വീണു' },
    { label: '1260 ജനുവരി', note: 'അലപ്പോ കീഴടങ്ങി' },
    { label: '1260 മാർച്ച്', note: 'ദമാസ്കസ് കീഴടങ്ങി' },
    { label: '1260 സെപ്റ്റംബർ 3', note: 'ഐൻ ജാലൂത്ത്' }
  ];

  var CITIES = [
    { name: 'ബാഗ്ദാദ്', lon: 44.36, lat: 33.31, at: 0,
      note: '1258 ഫെബ്രുവരി: ഹുലാഗുവിന്റെ പട നഗരം തകർത്തു; ഖലീഫ അൽ-മുസ്തഅ്സിം കൊല്ലപ്പെട്ടു.' },
    { name: 'അലപ്പോ', lon: 37.16, lat: 36.20, at: 1,
      note: '1260 ജനുവരി: ആറു ദിവസത്തെ ആക്രമണത്തിനു ശേഷം നഗരം വീണു; ഹമായും ഹോംസും കീഴടങ്ങി.' },
    { name: 'ദമാസ്കസ്', lon: 36.29, lat: 33.51, at: 2,
      note: '1260 മാർച്ച്: നഗരം ചെറിയ ചെറുത്തുനിൽപ്പിനു ശേഷം കീഴടങ്ങി; വലിയ നാശം ഒഴിവായി.' },
    { name: 'ഗാസ', lon: 34.47, lat: 31.50, at: 3,
      note: '1260: ബൈബർസിന്റെ മംലൂക്ക് പട ഗാസ വരെ നീങ്ങി.' },
    { name: 'ഐൻ ജാലൂത്ത്', lon: 35.35, lat: 32.55, at: 3, big: true,
      note: '1260 സെപ്റ്റംബർ 3: ഖുതുസിന്റെ പട കിത്ബുകയെ തോൽപ്പിച്ചു.' },
    { name: 'കെയ്റോ', lon: 31.24, lat: 30.04, at: 3,
      note: '1260 ജൂലൈ 26: ഖുതുസ് സൈന്യവുമായി കെയ്റോയിൽ നിന്നു പുറപ്പെട്ടു.' }
  ];

  var ROUTES = [
    { kind: 'mongol', pts: [[44.36, 33.31], [40.0, 35.4], [37.16, 36.20], [36.29, 33.51], [35.35, 32.55]] },
    { kind: 'mamluk', pts: [[31.24, 30.04], [32.9, 31.0], [34.47, 31.50], [35.35, 32.55]] }
  ];

  var started = false;
  function begin() { if (started) return; started = true; init().catch(fail); }
  function fail() {
    host.innerHTML = '<p class="map3d-fallback">ഈ ഭൂപടം ഈ ഉപകരണത്തിൽ കാണിക്കാനായില്ല. ' +
      'ബാഗ്ദാദിൽ നിന്ന് ദമാസ്കസ് വഴി ഐൻ ജാലൂത്ത് വരെയുള്ള യാത്രയാണ് ഇവിടെ കാണിക്കേണ്ടത്.</p>';
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); begin(); } });
    }, { rootMargin: '320px' });
    io.observe(host);
  } else { begin(); }

  function gc(a, b, n) {
    var out = [], lat1 = a[1] * Math.PI / 180, lon1 = a[0] * Math.PI / 180;
    var lat2 = b[1] * Math.PI / 180, lon2 = b[0] * Math.PI / 180;
    var d = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin((lat2 - lat1) / 2), 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin((lon2 - lon1) / 2), 2)));
    for (var i = 0; i <= n; i++) {
      var f = i / n;
      if (d < 1e-9) { out.push(a); continue; }
      var A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      var x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
      var y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
      var z = A * Math.sin(lat1) + B * Math.sin(lat2);
      out.push([Math.atan2(y, x) * 180 / Math.PI, Math.atan2(z, Math.sqrt(x * x + y * y)) * 180 / Math.PI]);
    }
    return out;
  }

  async function init() {
    var THREE = await import(BASE + 'vendor/three.module.min.js');
    var stage = host.querySelector('.map3d-stage');
    var labels = host.querySelector('.map3d-labels');
    var slider = host.querySelector('.map3d-range');
    var stamp = host.querySelector('.map3d-stamp');
    var note = host.querySelector('.map3d-note');
    var W = stage.clientWidth || 640;
    var H = stage.clientHeight || Math.round(W * 0.56);

    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(W, H);
    stage.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var aspect = W / H;
    var view = Math.max(1 / aspect, 0.5) * 1.02;
    var cam = new THREE.OrthographicCamera(-view * aspect / 2, view * aspect / 2, view / 2, -view / 2, 0.01, 10);
    var orbitAz = 0, orbitEl = 0.823, orbitZoom = 1, orbitR = 1.395;
    function placeCam() {
      cam.position.set(
        orbitR * Math.cos(orbitEl) * Math.sin(orbitAz),
        orbitR * Math.sin(orbitEl),
        orbitR * Math.cos(orbitEl) * Math.cos(orbitAz)
      );
      cam.lookAt(0, 0, 0);
      var a = (renderer.domElement.clientWidth || W) / (renderer.domElement.clientHeight || H);
      var v = Math.max(1 / a, 0.5) * 1.02 / orbitZoom;
      cam.left = -v * a / 2; cam.right = v * a / 2; cam.top = v / 2; cam.bottom = -v / 2;
      cam.updateProjectionMatrix();
    }
    placeCam();

    scene.add(new THREE.AmbientLight(0xfff6e6, 1.2));
    var sun = new THREE.DirectionalLight(0xfff1d8, 1.4);
    sun.position.set(-0.6, 1.2, 0.9);
    scene.add(sun);

    var img = await new Promise(function (res, rej) {
      var i = new Image();
      i.onload = function () { res(i); };
      i.onerror = function () { rej(new Error('heightmap')); };
      i.src = BASE + 'maps/aynjalut-terrain.png';
    });
    var cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0);
    var px = cx.getImageData(0, 0, cv.width, cv.height).data;
    function elev(u, v) {
      var x = Math.max(0, Math.min(cv.width - 1, Math.round(u * (cv.width - 1))));
      var y = Math.max(0, Math.min(cv.height - 1, Math.round(v * (cv.height - 1))));
      var k = (y * cv.width + x) * 4;
      return (px[k] * 256 + px[k + 1] + px[k + 2] / 256) - 32768;
    }
    function liftAt(lon, lat) {
      var e = elev(xOf(lon), zOf(lat));
      return e > 0 ? LIFT0 + Math.min(e, 4800) / 4800 * LIFTK : LIFT0;
    }

    var SEGX = 150, SEGZ = 108;
    var geo = new THREE.PlaneGeometry(1, DEPTH, SEGX, SEGZ);
    var pos = geo.attributes.position, colors = [];
    var lowC = new THREE.Color('#e9dfc4'), midC = new THREE.Color('#cdb187'),
        hiC = new THREE.Color('#9c7f5c'), peakC = new THREE.Color('#7d6449'),
        seaC = new THREE.Color('#a9c3d2'), c = new THREE.Color();
    for (var i = 0; i < pos.count; i++) {
      /* The plane's local y runs from +DEPTH/2 to -DEPTH/2 and the mesh is rotated
         -90 degrees about x, so a vertex's world z is -pos.getY(i). zOf is the
         same coordinate the city pins are placed with, which is what keeps the
         ground under them. */
      var gx = pos.getX(i) + 0.5, gz = -pos.getY(i) / DEPTH + 0.5;
      var e = elev(gx, gz);
      var h = e > 0 ? Math.min(e, 4800) / 4800 : 0;
      pos.setZ(i, e > 0 ? LIFT0 + h * LIFTK : 0);
      if (e <= 0) c.copy(seaC);
      else if (h < 0.12) c.copy(lowC).lerp(midC, h / 0.12);
      else if (h < 0.4) c.copy(midC).lerp(hiC, (h - 0.12) / 0.28);
      else c.copy(hiC).lerp(peakC, Math.min(1, (h - 0.4) / 0.4));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    var terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    terrain.rotation.x = -Math.PI / 2;
    var group = new THREE.Group();
    group.add(terrain);
    group.position.y = -0.045;
    scene.add(group);

    var sea = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ color: 0xe3d9bd }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.0465;
    scene.add(sea);

    // slow light on the water: one quad per sea cell of the heightmap
    var uTime = { value: 0 };
    var waterMesh = null;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!reduced) {
      var wverts = [], widx = [], wmap = {};
      function wvid(ix, iz) {
        var k = ix * 4096 + iz;
        if (wmap[k] === undefined) {
          wmap[k] = wverts.length / 3;
          wverts.push(ix / SEGX - 0.5, (0.5 - iz / SEGZ) * DEPTH, 0.0009);
        }
        return wmap[k];
      }
      function isSea(ix, iz) {
        /* same derivation as the terrain: row iz is at world z (0.5 - iz/SEGZ) * DEPTH */
        return elev(ix / SEGX, iz / SEGZ) <= 0;
      }
      for (var wx2 = 0; wx2 < SEGX; wx2++) {
        for (var wz2 = 0; wz2 < SEGZ; wz2++) {
          if (isSea(wx2, wz2) && isSea(wx2 + 1, wz2) && isSea(wx2, wz2 + 1) && isSea(wx2 + 1, wz2 + 1)) {
            var wa = wvid(wx2, wz2), wb = wvid(wx2 + 1, wz2), wc = wvid(wx2, wz2 + 1), wd = wvid(wx2 + 1, wz2 + 1);
            widx.push(wa, wb, wc, wb, wd, wc);
          }
        }
      }
      if (widx.length) {
        var wgeo = new THREE.BufferGeometry();
        wgeo.setAttribute('position', new THREE.Float32BufferAttribute(wverts, 3));
        wgeo.setIndex(widx);
        var wmat = new THREE.ShaderMaterial({
          uniforms: { uTime: uTime },
          transparent: true,
          depthWrite: false,
          vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform float uTime; varying vec2 vP;' +
            'void main(){' +
            ' vec2 p = vP * 88.0;' +
            ' float w = sin(p.x * 0.9 + uTime * 0.55) + sin(p.y * 1.3 - uTime * 0.4) + sin((p.x - p.y) * 0.6 + uTime * 0.3);' +
            ' float g = smoothstep(1.75, 2.65, w);' +
            ' gl_FragColor = vec4(0.90, 0.94, 0.97, g * 0.17);' +
            '}'
        });
        waterMesh = new THREE.Mesh(wgeo, wmat);
        waterMesh.rotation.x = -Math.PI / 2;
        group.add(waterMesh);
      }
    }

    // the clash at Ayn Jalut: dust over the field and a slow ring on the ground
    var AX = 35.35, AY = 32.55;
    var battle = new THREE.Group();
    battle.visible = false;
    var dustCanvas = document.createElement('canvas');
    dustCanvas.width = dustCanvas.height = 128;
    var dctx = dustCanvas.getContext('2d');
    var dgr = dctx.createRadialGradient(64, 64, 3, 64, 64, 62);
    dgr.addColorStop(0, 'rgba(250,245,233,0.95)');
    dgr.addColorStop(0.5, 'rgba(242,234,216,0.42)');
    dgr.addColorStop(1, 'rgba(242,234,216,0)');
    dctx.fillStyle = dgr; dctx.fillRect(0, 0, 128, 128);
    var dust = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(dustCanvas), transparent: true, depthWrite: false, opacity: 0.7
    }));
    dust.position.set(wx(AX), liftAt(AX, AY) + 0.034, wz(AY));
    dust.scale.set(0.19, 0.14, 1);
    battle.add(dust);
    var clash = new THREE.Mesh(
      new THREE.RingGeometry(0.011, 0.015, 32),
      new THREE.MeshBasicMaterial({ color: 0x8c2f1c, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })
    );
    clash.rotation.x = -Math.PI / 2;
    clash.position.set(wx(AX), liftAt(AX, AY) + 0.028, wz(AY));
    battle.add(clash);
    group.add(battle);

    // campaign lines
    ROUTES.forEach(function (r) {
      var pts = [];
      for (var k = 0; k < r.pts.length - 1; k++) {
        var seg = gc(r.pts[k], r.pts[k + 1], 70);
        if (k) seg.shift();
        pts = pts.concat(seg);
      }
      var hs = pts.map(function (p) { return liftAt(p[0], p[1]); });
      var sm = hs.map(function (h, i) {
        var a = Math.max(0, i - 4), b = Math.min(hs.length - 1, i + 4), t = 0, n = 0;
        for (var j = a; j <= b; j++) { t += hs[j]; n++; }
        return t / n;
      });
      var ys = [], prev = null, LIM = 0.0009;
      sm.forEach(function (h) {
        if (prev === null) prev = h;
        else prev = prev + Math.max(-LIM, Math.min(LIM, h - prev));
        ys.push(Math.max(prev, h) + 0.005);
      });
      var v = pts.map(function (p, i) {
        return new THREE.Vector3(wx(p[0]), ys[i], wz(p[1]));
      });
      var curve = new THREE.CatmullRomCurve3(v, false, 'centripetal');
      var tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 240, r.kind === 'mongol' ? 0.0048 : 0.0044, 6, false),
        new THREE.MeshBasicMaterial({ color: r.kind === 'mongol' ? 0xa8321c : 0x14367a })
      );
      group.add(tube);
    });

    // pins
    var pinGeo = new THREE.SphereGeometry(0.009, 14, 12);
    var ringGeo = new THREE.RingGeometry(0.011, 0.016, 22);
    var bigRingGeo = new THREE.RingGeometry(0.019, 0.024, 26);
    function battleGlyph() {
      var g = new THREE.Group();
      var mat = new THREE.MeshBasicMaterial({ color: 0x17396b });
      [-1, 1].forEach(function (sgn) {
        var blade = new THREE.Mesh(new THREE.BoxGeometry(0.0046, 0.0046, 0.045), mat);
        blade.rotation.y = sgn * Math.PI / 4;
        g.add(blade);
        var guard = new THREE.Mesh(new THREE.BoxGeometry(0.0105, 0.0046, 0.0026), mat);
        guard.rotation.y = sgn * Math.PI / 4;
        guard.position.set(-sgn * 0.0128, 0, sgn * 0.0128);
        g.add(guard);
      });
      return g;
    }
    CITIES.forEach(function (ct) {
      var X = wx(ct.lon), Z = wz(ct.lat);
      var y = liftAt(ct.lon, ct.lat) + 0.005;
      var col = ct.big ? 0x17396b : 0x9c5a3c;
      var pin;
      if (ct.big) {
        pin = battleGlyph();
        pin.position.set(X, y + 0.001, Z);
      } else {
        pin = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ color: col }));
        pin.position.set(X, y, Z);
      }
      group.add(pin);
      var ring = new THREE.Mesh(ct.big ? bigRingGeo : ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: ct.big ? 0.42 : 0.5, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(X, y - 0.004, Z);
      group.add(ring);
      ct._w = new THREE.Vector3(X, y, Z);
      ct._pin = pin; ct._ring = ring;
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'map3d-label' + (ct.big ? ' is-big' : '');
      el.textContent = ct.name;
      el.addEventListener('click', function () { showNote(ct); });
      labels.appendChild(el);
      ct._el = el;
    });

    var svgNS = 'http://www.w3.org/2000/svg';
    var leaders = document.createElementNS(svgNS, 'svg');
    leaders.setAttribute('class', 'map3d-leaders');
    stage.appendChild(leaders);
    CITIES.forEach(function (ct) {
      var ln = document.createElementNS(svgNS, 'line');
      ln.setAttribute('stroke', '#7d7261');
      ln.setAttribute('stroke-width', '1');
      ln.setAttribute('opacity', '0.7');
      leaders.appendChild(ln);
      ct._ln = ln;
    });

    function showNote(ct) {
      if (!note) return;
      note.textContent = ct.note;
      note.hidden = false;
      CITIES.forEach(function (o) { if (o._el) o._el.classList.toggle('is-on', o === ct); });
    }

    function setStop(i) {
      if (stamp) stamp.textContent = STOPS[i].label + ' · ' + STOPS[i].note;
      CITIES.forEach(function (ct) {
        var on = ct.at <= i;
        if (ct._pin) { ct._pin.visible = on; ct._ring.visible = on; }
        if (ct._el) ct._el.classList.toggle('is-hidden', !on);
        if (ct._ln) ct._ln.style.display = on ? '' : 'none';
      });
      battle.visible = i >= 3;
    }
    if (slider) slider.addEventListener('input', function () { setStop(+slider.value); if (typeof kick === 'function') kick(); });

    var v3 = new THREE.Vector3();
    function setLabel(ct, cx, cy) {
      var w = ct._el.offsetWidth || 70, h = ct._el.offsetHeight || 20;
      ct._el.style.transform = 'translate(-50%,-50%) translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)';
      if (ct._ln) {
        var bx = cx - w / 2, by = cy - h / 2;
        var tx = Math.min(Math.max(ct._sx, bx + 3), bx + w - 3);
        var ty = cy < ct._sy ? by + h : by;
        ct._ln.setAttribute('x1', ct._sx.toFixed(1));
        ct._ln.setAttribute('y1', ct._sy.toFixed(1));
        ct._ln.setAttribute('x2', tx.toFixed(1));
        ct._ln.setAttribute('y2', ty.toFixed(1));
      }
    }
    function place() {
      var r = renderer.domElement.getBoundingClientRect();
      var W2 = r.width, H2 = r.height;
      leaders.setAttribute('viewBox', '0 0 ' + W2 + ' ' + H2);
      var live = [];
      CITIES.forEach(function (ct) {
        if (!ct._el || !ct._w || ct._el.classList.contains('is-hidden')) return;
        v3.copy(ct._w).project(cam);
        ct._sx = (v3.x * 0.5 + 0.5) * W2;
        ct._sy = (-v3.y * 0.5 + 0.5) * H2;
        live.push(ct);
      });
      if (!live.length) return;
      live.sort(function (a2, b2) { return a2._sx - b2._sx; });
      var pad = 5;
      if (W2 < 560) {
        var top = Infinity, bot = -Infinity;
        live.forEach(function (ct) { top = Math.min(top, ct._sy); bot = Math.max(bot, ct._sy); });
        var rowA = [], rowB = [];
        live.forEach(function (ct, i) { (i % 2 ? rowB : rowA).push(ct); });
        function pack(row, y) {
          var total = row.reduce(function (t, ct) { return t + (ct._el.offsetWidth || 60); }, 0);
          var gaps = Math.max(0, row.length - 1) * 6;
          var x = Math.max(pad, (W2 - total - gaps) / 2);
          row.forEach(function (ct) {
            var w = ct._el.offsetWidth || 60;
            setLabel(ct, Math.min(W2 - pad - w / 2, Math.max(pad + w / 2, x + w / 2)), y);
            x += w + 6;
          });
        }
        var yA = Math.max(pad + 11, top - 30);
        var yB = Math.min(H2 - pad - 11, bot + 40);
        if (yB - yA < 34) { yA = Math.max(pad + 11, yA - 22); yB = Math.min(H2 - pad - 11, yB + 22); }
        pack(rowA, yA);
        pack(rowB, yB);
        return;
      }
      var placed = [];
      function overlaps(x0, y0, x1, y1) {
        for (var i = 0; i < placed.length; i++) {
          var q = placed[i];
          if (x0 < q[2] + 4 && x1 > q[0] - 4 && y0 < q[3] + 4 && y1 > q[1] - 4) return true;
        }
        return false;
      }
      live.slice().sort(function (a2, b2) { return (a2._sy - b2._sy) || (a2._sx - b2._sx); }).forEach(function (ct) {
        var w = ct._el.offsetWidth || 70, h = ct._el.offsetHeight || 20;
        var hw = w / 2, hh = h / 2;
        var shifts = [0, -24, 24, -48, 48, -72, 72];
        var chosen = null;
        for (var k = 0; k < 6 && !chosen; k++) {
          for (var d = 0; d < 2 && !chosen; d++) {
            var cy = ct._sy + (d === 0 ? -1 : 1) * (16 + k * 20);
            for (var si = 0; si < shifts.length; si++) {
              var cx = ct._sx + shifts[si];
              if (cx - hw < pad || cx + hw > W2 - pad) continue;
              if (cy - hh < pad || cy + hh > H2 - pad) continue;
              if (overlaps(cx - hw, cy - hh, cx + hw, cy + hh)) continue;
              chosen = [cx, cy];
              break;
            }
          }
        }
        if (!chosen) {
          chosen = [Math.min(Math.max(ct._sx, pad + hw), W2 - pad - hw),
                    Math.min(Math.max(ct._sy + 16, pad + hh), H2 - pad - hh)];
        }
        var bx = chosen[0] - hw, by = chosen[1] - hh;
        placed.push([bx, by, bx + w, by + h]);
        setLabel(ct, chosen[0], chosen[1]);
      });
    }
    // drag to turn the map, pinch or wheel to zoom
    var cvs = renderer.domElement;
    cvs.style.touchAction = 'none';
    cvs.style.cursor = 'grab';
    var down = {}, lastDist = 0;
    function twoPts() { var k = Object.keys(down); return k.length >= 2 ? [down[k[0]], down[k[1]]] : null; }
    function dist2() { var p = twoPts(); return p ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0; }
    var tap = null;
    cvs.addEventListener('pointerdown', function (e) {
      down[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { cvs.setPointerCapture(e.pointerId); } catch (err) {}
      lastDist = dist2();
      tap = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, moved: 0 };
      cvs.style.cursor = 'grabbing';
      e.preventDefault();
    });
    cvs.addEventListener('pointermove', function (e) {
      var p = down[e.pointerId];
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (tap && tap.id === e.pointerId) tap.moved += Math.abs(dx) + Math.abs(dy);
      if (twoPts()) {
        var d = dist2();
        if (lastDist > 0 && d > 0) {
          orbitZoom = Math.min(3.2, Math.max(1, orbitZoom * (d / lastDist)));
          lastDist = d;
          placeCam(); kick();
        }
        e.preventDefault();
        return;
      }
      orbitAz -= dx * 0.006;
      orbitEl = Math.min(1.36, Math.max(0.34, orbitEl + dy * 0.004));
      placeCam(); kick();
      e.preventDefault();
    });
    function pickAt(cx, cy) {
      var r = cvs.getBoundingClientRect();
      var x = cx - r.left, y = cy - r.top;
      var best = null, bd = 30;
      CITIES.forEach(function (ct) {
        if (!ct._el || ct._el.classList.contains('is-hidden')) return;
        if (typeof ct._sx !== 'number') return;
        var d = Math.hypot(ct._sx - x, ct._sy - y);
        if (d < bd) { bd = d; best = ct; }
      });
      return best;
    }
    function release(e) {
      var wasTap = tap && tap.id === e.pointerId && tap.moved < 7 && (Date.now() - tap.t) < 700;
      var px = tap ? tap.x : 0, py = tap ? tap.y : 0;
      delete down[e.pointerId];
      if (!Object.keys(down).length) { lastDist = 0; cvs.style.cursor = 'grab'; }
      else { lastDist = dist2(); }
      if (e.type === 'pointerup' && wasTap) {
        var hit = pickAt(px, py);
        if (hit) showNote(hit);
      }
      if (e.type === 'pointerup') tap = null;
    }
    cvs.addEventListener('pointerup', release);
    cvs.addEventListener('pointercancel', release);
    cvs.addEventListener('pointerleave', release);
    cvs.addEventListener('wheel', function (e) {
      e.preventDefault();
      orbitZoom = Math.min(3.2, Math.max(1, orbitZoom * (e.deltaY < 0 ? 1.08 : 0.93)));
      placeCam(); kick();
    }, { passive: false });
    host._map3d = {
      cam: cam,
      state: function () { return { az: orbitAz, el: orbitEl, zoom: orbitZoom, x: cam.position.x, y: cam.position.y, z: cam.position.z }; },
      pins: function () { return CITIES.map(function (ct) { return { name: ct.name, x: ct._sx, y: ct._sy, on: !!(ct._el && !ct._el.classList.contains('is-hidden')) }; }); },
      rect: function () { var r = cvs.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; }
    };

    var frames = 0, lastT = 0, onScreen = true;
    function tick(ts) {
      if (reduced) {
        renderer.render(scene, cam); place(); frames++;
        if (frames > 6) { renderer.setAnimationLoop(null); frames = 0; }
        return;
      }
      if (ts - lastT < 33) return;
      var dt = lastT ? Math.min(120, ts - lastT) : 16;
      lastT = ts;
      uTime.value += dt / 1000;
      if (battle.visible) {
        var ph = uTime.value;
        dust.scale.set(0.18 + 0.022 * Math.sin(ph * 0.45), 0.135 + 0.017 * Math.sin(ph * 0.45 + 0.6), 1);
        dust.material.opacity = 0.72 + 0.12 * Math.sin(ph * 0.37 + 1.1);
        var cyc = (ph % 6) / 6;
        clash.scale.setScalar(1 + cyc * 2.6);
        clash.material.opacity = 0.5 * (1 - cyc);
      }
      renderer.render(scene, cam);
      place();
    }
    function kick() { frames = 0; lastT = 0; if (onScreen || reduced) renderer.setAnimationLoop(tick); }
    kick();
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        onScreen = e.isIntersecting;
        if (onScreen) {
          lastT = 0;
          renderer.setAnimationLoop(tick);
          tryAuto();
        } else {
          renderer.setAnimationLoop(null);
          if (soundOn) { audio.pause(); soundOn = false; syncBtn(); }
        }
      });
    }, { threshold: 0.01 });
    io2.observe(host);
    window.addEventListener('resize', function () {
      var w = stage.clientWidth || W, h = stage.clientHeight || Math.round(w * 0.56);
      renderer.setSize(w, h);
      placeCam();
      kick();
    });
    setStop(slider ? +slider.value : 0);
    var soundBtn = document.createElement('button');
    soundBtn.type = 'button';
    soundBtn.className = 'map3d-sound';
    soundBtn.setAttribute('aria-label', 'ശബ്ദം');
    soundBtn.setAttribute('aria-pressed', 'false');
    soundBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M4 9.5v5h3.2L12 18V6L7.2 9.5H4z"/>' +
      '<path class="wave" d="M15.4 8.6a4.8 4.8 0 0 1 0 6.8"/>' +
      '<path class="wave" d="M17.9 6.2a8.2 8.2 0 0 1 0 11.6"/></svg>';
    host.appendChild(soundBtn);
    var audio = new Audio(BASE + 'maps/aynjalut-field.mp3');
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0.55;
    var soundOn = false, autoTried = false;
    function syncBtn() {
      soundBtn.classList.toggle('is-on', soundOn);
      soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      soundBtn.setAttribute('aria-label', soundOn ? 'ശബ്ദം നിർത്തുക' : 'ശബ്ദം');
    }
    function setSound(on) {
      soundOn = on;
      syncBtn();
      if (on) { var pr = audio.play(); if (pr && pr.catch) pr.catch(function () {}); }
      else { audio.pause(); }
    }
    function tryAuto() {
      if (autoTried) return;
      autoTried = true;
      var pr;
      try { pr = audio.play(); } catch (e) { soundOn = false; syncBtn(); return; }
      if (pr && pr.then) {
        pr.then(function () { soundOn = true; syncBtn(); })
          .catch(function () { soundOn = false; syncBtn(); });
      } else if (audio.paused) { soundOn = false; syncBtn(); }
    }
    soundBtn.addEventListener('click', function () { setSound(!soundOn); });
    host.classList.add('is-ready');
  }
})();
