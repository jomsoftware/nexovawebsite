/* Nexova public site. Everything readable is in the HTML; this file adds the contact form submit,
   the header state, the industry picker, and two decorative canvas scenes (dawn skyline, digital twin).
   Scenes draw only while on screen, cap the pixel ratio at 2, and draw a single still frame under reduced motion. */
(function () {
  'use strict';
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- contact form ---------- */
  var form = document.getElementById('contact-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var m = document.getElementById('form-msg'), b = form.querySelector('button');
      b.disabled = true;
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (d) { m.textContent = d.message; m.hidden = false; if (d.ok) form.reset(); })
        .catch(function () { m.textContent = 'Something went wrong. Please email us directly.'; m.hidden = false; })
        .then(function () { b.disabled = false; });
    });
  }

  /* ---------- header and mobile menu ---------- */
  var header = document.querySelector('[data-header]');
  var mnav = document.querySelector('.mnav');
  if (mnav) mnav.addEventListener('click', function (e) { if (e.target.closest('a')) mnav.open = false; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mnav) mnav.open = false; });

  /* ---------- helpers ---------- */
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(c1, c2, t) {
    var a = c1.match(/\w\w/g), b = c2.match(/\w\w/g), out = [];
    for (var i = 0; i < 3; i++) out.push(Math.round(lerp(parseInt(a[i], 16), parseInt(b[i], 16), t)));
    return 'rgb(' + out.join(',') + ')';
  }
  function hash(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }
  function fit(cv) {
    var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
    var x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    return { x: x, W: r.width, H: r.height };
  }

  var scenes = [];
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target._sceneVisible = e.isIntersecting; });
  }, { rootMargin: '120px' });

  /* ---------- dawn skyline (home hero) ---------- */
  // Each landmark stands for one industry, matched by the industry's URL slug.
  var LM = [
    { slug: 'local-government', x: .44, w: .09, h: .16, type: 'hall' },
    { slug: 'healthcare-clinics', x: .54, w: .07, h: .27, type: 'hosp' },
    { slug: 'banking-finance', x: .62, w: .045, h: .44, type: 'tower' },
    { slug: 'retail-distribution', x: .675, w: .09, h: .13, type: 'mall' },
    { slug: 'manufacturing-bpo', x: .775, w: .10, h: .21, type: 'fact' },
    { slug: 'sports-recreation', x: .885, w: .11, h: .09, type: 'stad' },
    { slug: 'energy-power', x: 0, w: .40, h: .05, type: 'solar' }
  ];

  function dawn(cv) {
    var s = { cv: cv, ctx: null, t: RM ? .55 : .12, focus: '' };
    var host = cv.parentElement;
    s.draw = function (time) {
      var c = s.ctx; if (!c) return;
      var x = c.x, W = c.W, H = c.H, t = s.t, hz = H * .8, k, i;
      var g = x.createLinearGradient(0, 0, 0, hz);
      g.addColorStop(0, mix('040b17', '15365e', t)); g.addColorStop(.6, mix('08182e', '3d5a86', t)); g.addColorStop(1, mix('0d2a4a', 'f2a65a', t));
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (i = 0; i < 140; i++) {
        x.fillStyle = 'rgba(255,255,255,' + Math.max(0, (1 - t * 1.3) * (.25 + .6 * hash(i, 3)) * (.7 + .3 * Math.sin(time / 700 + i))) + ')';
        x.fillRect(hash(i, 1) * W, hash(i, 2) * hz * .75, 1.4, 1.4);
      }
      var sx = W * .88, sy = hz + 40 - t * Math.min(260, H * .42);
      var sg = x.createRadialGradient(sx, sy, 0, sx, sy, 280);
      sg.addColorStop(0, 'rgba(255,214,130,' + .55 * t + ')'); sg.addColorStop(1, 'rgba(255,214,130,0)');
      x.fillStyle = sg; x.fillRect(0, 0, W, hz);
      x.fillStyle = 'rgba(255,226,160,' + Math.min(1, t * 1.6) + ')'; x.beginPath(); x.arc(sx, sy, 34, 0, 7); x.fill();
      x.fillStyle = mix('0a1a2e', '40597a', t); x.beginPath(); x.moveTo(0, hz);
      for (var px = 0; px <= W; px += 8) x.lineTo(px, hz - H * .13 - Math.sin(px / W * 7 + 1) * H * .03 - Math.sin(px / W * 17) * H * .015);
      x.lineTo(W, hz); x.fill();
      var gg = x.createLinearGradient(0, hz, 0, H);
      gg.addColorStop(0, mix('0a1828', '24384d', t)); gg.addColorStop(1, '#040b17');
      x.fillStyle = gg; x.fillRect(0, hz, W, H - hz);
      var bld = mix('050d19', '1d2f45', t * .8);
      for (k = 0; k < LM.length; k++) {
        var l = LM[k], bx = l.x * W, bw = l.w * W, bh = l.h * H * (W < 700 ? .5 : 1), by = hz - bh, on = l.slug === s.focus;
        if (l.type !== 'solar') {
          // keep the skyline to the right of the copy: start lower on phones, further right on wide screens
          var start = W < 700 ? .3 : W > 1100 ? .57 : .46, f = (1 - start) / .56;
          bx = W * (start + (l.x - .44) * f); bw *= f;
        }
        if (l.type === 'solar') {
          for (var r = 0; r < 3; r++) for (var cc = 0; cc < 14; cc++) {
            var ppx = bx + cc * bw / 14 + r * 6, ppy = H * .86 + r * H * .035, pw = bw / 14 - 4;
            x.fillStyle = on ? 'rgba(70,140,210,.95)' : mix('0d2440', '2c5f8f', t);
            x.beginPath(); x.moveTo(ppx, ppy); x.lineTo(ppx + pw, ppy); x.lineTo(ppx + pw + 6, ppy + H * .025); x.lineTo(ppx + 6, ppy + H * .025); x.fill();
            if (on || t > .6) { x.fillStyle = 'rgba(255,240,200,' + (on ? .5 : .2) + ')'; x.fillRect(ppx + 2, ppy + 1, pw * .4, 1.5); }
          }
          continue;
        }
        x.fillStyle = bld; x.beginPath();
        if (l.type === 'hall') { x.rect(bx, by, bw, bh); x.moveTo(bx - 6, by); x.lineTo(bx + bw / 2, by - bh * .35); x.lineTo(bx + bw + 6, by); x.rect(bx + bw * .42, by - bh * .6, bw * .16, bh * .3); }
        else if (l.type === 'hosp') { x.rect(bx, by, bw, bh); x.rect(bx + bw * .25, by - bh * .18, bw * .5, bh * .18); }
        else if (l.type === 'tower') { x.rect(bx, by, bw, bh); x.moveTo(bx, by); x.lineTo(bx + bw / 2, by - bh * .12); x.lineTo(bx + bw, by); }
        else if (l.type === 'mall') { x.rect(bx, by, bw, bh); x.rect(bx + bw * .1, by - bh * .25, bw * .8, bh * .25); }
        else if (l.type === 'fact') {
          x.moveTo(bx, hz); x.lineTo(bx, by);
          for (i = 0; i < 4; i++) { x.lineTo(bx + bw * (i + .25) / 4, by - bh * .3); x.lineTo(bx + bw * (i + 1) / 4, by); }
          x.lineTo(bx + bw, hz); x.rect(bx + bw * .12, by - bh * .9, bw * .06, bh * .9); x.rect(bx + bw * .3, by - bh * .75, bw * .05, bh * .75);
        } else if (l.type === 'stad') {
          x.moveTo(bx, hz); x.quadraticCurveTo(bx, by, bx + bw * .2, by); x.lineTo(bx + bw * .8, by); x.quadraticCurveTo(bx + bw, by, bx + bw, hz);
          x.rect(bx + bw * .05, by - bh * 1.9, 3, bh * 1.9); x.rect(bx + bw * .93, by - bh * 1.9, 3, bh * 1.9);
        }
        x.fill();
        if (on) { x.strokeStyle = 'rgba(245,176,65,.9)'; x.lineWidth = 1.5; x.stroke(); }
        if (l.type === 'stad') {
          var a = on ? 1 : Math.max(.25, 1 - t);
          x.fillStyle = 'rgba(255,240,200,' + a + ')';
          x.fillRect(bx + bw * .05 - 4, by - bh * 1.9 - 3, 11, 5); x.fillRect(bx + bw * .93 - 4, by - bh * 1.9 - 3, 11, 5);
        }
        if (l.type === 'hosp') { x.fillStyle = on ? '#ff6b5a' : 'rgba(255,107,90,.7)'; var cx = bx + bw / 2, cy = by - bh * .09; x.fillRect(cx - 7, cy - 2, 14, 4); x.fillRect(cx - 2, cy - 7, 4, 14); }
        var cols = Math.max(2, Math.floor(bw / 12)), rows = Math.max(2, Math.floor(bh / 14));
        for (var rr = 0; rr < rows; rr++) for (var c2 = 0; c2 < cols; c2++) {
          var hv = hash(k * 31 + c2, rr * 7), lit = on ? hv < .85 : hv < .18 + .5 * t;
          if (!lit) continue;
          var fl = RM ? 1 : .75 + .25 * Math.sin(time / (300 + hv * 900) + hv * 20);
          x.fillStyle = 'rgba(255,207,122,' + (on ? .95 : .65) * fl + ')';
          x.fillRect(bx + 4 + c2 * (bw - 8) / cols, by + 6 + rr * (bh - 10) / rows, Math.max(2, (bw - 8) / cols - 4), 3);
        }
      }
      // shade behind the copy so text keeps its contrast whatever the sky colour
      var fw = W < 700 ? W : W * .62, fade = x.createLinearGradient(0, 0, fw, 0);
      fade.addColorStop(0, 'rgba(4,11,23,' + (W < 700 ? .62 : .55) + ')'); fade.addColorStop(1, 'rgba(4,11,23,' + (W < 700 ? .4 : 0) + ')');
      x.fillStyle = fade; x.fillRect(0, 0, fw, hz * .9);
    };
    s.scroll = function () {
      if (RM) return;
      var r = host.getBoundingClientRect();
      s.t = Math.min(1, Math.max(.12, .12 + (-r.top + innerHeight * .3) / (r.height * 1.1)));
    };
    return s;
  }

  /* ---------- isometric digital twin ---------- */
  var TWIN_SEED = { 'energy-power': 0, 'manufacturing-bpo': 5 };
  function twin(cv) {
    var slug = cv.getAttribute('data-industry') || 'energy-power', seed = TWIN_SEED[slug] || 0;
    var st = (seed + 3) * 7919, boxes = [], used = {}, N = 7, n, alertIdx;
    function rnd() { st = st * 16807 % 2147483647; return st / 2147483647; }
    for (n = 0; n < 13; n++) {
      var a = Math.floor(rnd() * N), b = Math.floor(rnd() * N);
      if (used[a + ',' + b]) continue; used[a + ',' + b] = 1;
      boxes.push({ a: a, b: b, h: .5 + rnd() * 2, flat: slug === 'energy-power' && n < 5, sensor: rnd() < .6 });
    }
    boxes.sort(function (p, q) { return p.a + p.b - (q.a + q.b); });
    alertIdx = boxes.findIndex(function (o) { return o.sensor && !o.flat; });
    var s = { cv: cv, ctx: null, grow: RM ? 1 : 0 };
    s.draw = function (time) {
      var c = s.ctx; if (!c) return;
      var x = c.x, W = c.W, H = c.H, tw = Math.min(W / (N + .2), 120), th = tw / 2, ox = W / 2, oy = H * .62 - N * th / 2, i;
      if (!RM && s.grow < 1) s.grow = Math.min(1, s.grow + .025);
      var grow = s.grow;
      function P(a, b, z) { return [ox + (a - b) * tw / 2, oy + (a + b) * th / 2 - z * th * 1.5]; }
      x.clearRect(0, 0, W, H);
      x.strokeStyle = 'rgba(108,195,236,.16)'; x.lineWidth = 1;
      for (i = 0; i <= N; i++) {
        var p = P(i, 0, 0), q = P(i, N, 0); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke();
        p = P(0, i, 0); q = P(N, i, 0); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke();
      }
      x.setLineDash([4, 6]); x.lineDashOffset = RM ? 0 : -(time / 40) % 10; x.strokeStyle = 'rgba(36,161,217,.55)';
      for (i = 1; i < boxes.length; i++) {
        var o1 = boxes[i - 1], o2 = boxes[i]; if (!o1.sensor || !o2.sensor) continue;
        var e1 = P(o1.a + .5, o1.b + .5, 0), e2 = P(o2.a + .5, o2.b + .5, 0);
        x.beginPath(); x.moveTo(e1[0], e1[1]); x.lineTo(e1[0], e2[1]); x.lineTo(e2[0], e2[1]); x.stroke();
      }
      x.setLineDash([]);
      var label = null;
      boxes.forEach(function (o, k) {
        var h = (o.flat ? .12 : o.h) * grow, a = o.a + .12, b = o.b + .12, sz = .76;
        var t0 = P(a, b, h), t1 = P(a + sz, b, h), t2 = P(a + sz, b + sz, h), t3 = P(a, b + sz, h), g1 = P(a + sz, b, 0), g2 = P(a + sz, b + sz, 0), g3 = P(a, b + sz, 0);
        function poly(pts, fill) { x.fillStyle = fill; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (var j = 1; j < pts.length; j++) x.lineTo(pts[j][0], pts[j][1]); x.closePath(); x.fill(); }
        poly([t3, t2, g2, g3], o.flat ? '#1d5a8c' : '#0f3354');
        poly([t1, t2, g2, g1], o.flat ? '#174c78' : '#123d63');
        poly([t0, t1, t2, t3], o.flat ? '#2b78b5' : '#1b4b74');
        x.strokeStyle = 'rgba(108,195,236,.45)'; x.stroke();
        if (!o.flat) {
          x.fillStyle = 'rgba(255,214,130,.55)';
          for (var r = 0; r < Math.floor(h * 3); r++) { if (hash(k, r) < .55) { var wy = P(a + sz, b + sz * .5, h - (r + .6) / 3)[1]; x.fillRect(P(a + sz, b + sz * .25, 0)[0], wy, 3, 2); } }
        }
        if (o.sensor && grow >= 1) {
          var ctr = P(a + sz / 2, b + sz / 2, h), al = k === alertIdx && (RM || (time % 9000) < 4500), ph = RM ? .3 : (time / 1200 + k * .3) % 1;
          x.fillStyle = al ? '#f5b041' : '#6cc3ec'; x.beginPath(); x.arc(ctr[0], ctr[1], 3.2, 0, 7); x.fill();
          x.strokeStyle = al ? 'rgba(245,176,65,' + (1 - ph) + ')' : 'rgba(108,195,236,' + (.8 - ph * .8) + ')';
          x.beginPath(); x.arc(ctr[0], ctr[1], 3 + ph * (al ? 18 : 12), 0, 7); x.stroke();
          if (al) label = ctr;
        }
      });
      if (label) {
        x.font = '600 13px Inter, system-ui, sans-serif';
        var lw = x.measureText('Caught early').width;
        x.fillStyle = 'rgba(6,22,38,.92)'; x.fillRect(label[0] + 10, label[1] - 24, lw + 12, 20);
        x.fillStyle = '#f5b041'; x.fillText('Caught early', label[0] + 16, label[1] - 9);
      }
    };
    return s;
  }

  document.querySelectorAll('canvas.scene').forEach(function (cv) {
    if (!cv.getContext) return;
    var s = cv.getAttribute('data-scene') === 'twin' ? twin(cv) : dawn(cv);
    scenes.push(s); seen.observe(cv);
  });
  var dawnScene = scenes.filter(function (s) { return s.scroll; })[0];

  function sizeAll() { scenes.forEach(function (s) { s.ctx = fit(s.cv); if (RM) s.draw(0); }); }
  if (scenes.length) {
    sizeAll();
    if ('ResizeObserver' in window) {
      var pending = 0;
      var ro = new ResizeObserver(function () { cancelAnimationFrame(pending); pending = requestAnimationFrame(sizeAll); });
      scenes.forEach(function (s) { ro.observe(s.cv); });
    }
  }

  /* ---------- industry picker, synced with the skyline ---------- */
  var list = document.querySelector('[data-industries]');
  var items = list ? Array.prototype.slice.call(list.querySelectorAll('.ind')) : [];
  var userPicked = false;
  function pick(li) {
    items.forEach(function (x) { x.classList.toggle('on', x === li); });
    if (dawnScene) { dawnScene.focus = li.getAttribute('data-slug'); if (RM) dawnScene.draw(0); }
    updateTag(li);
  }
  var tag = null;
  if (dawnScene && items.length) {
    tag = document.createElement('a');
    tag.className = 'hero-tag';
    dawnScene.cv.parentElement.appendChild(tag);
  }
  function updateTag(li) {
    if (!tag) return;
    var a = li.querySelector('.ind-tab');
    tag.href = a.getAttribute('href');
    tag.innerHTML = '';
    var b = document.createElement('b'); b.textContent = a.textContent;
    tag.appendChild(b);
    tag.appendChild(document.createTextNode(': ' + li.querySelector('.outcome').textContent));
  }
  if (items.length) {
    pick(items[0]);
    var wide = window.matchMedia('(min-width: 901px)');
    list.addEventListener('click', function (e) {
      var a = e.target.closest('.ind-tab'); if (!a) return;
      var li = a.closest('.ind');
      // first click on a closed industry opens it; a click on the open one follows the link to its page
      if (!li.classList.contains('on')) { e.preventDefault(); userPicked = true; pick(li); }
    });
    list.addEventListener('mouseover', function (e) {
      if (!wide.matches) return;
      var a = e.target.closest('.ind-tab'); if (a) { userPicked = true; pick(a.closest('.ind')); }
    });
    list.addEventListener('focusin', function (e) {
      var a = e.target.closest('.ind-tab'); if (a && wide.matches) { userPicked = true; pick(a.closest('.ind')); }
    });
    // the hero slowly tours the industries until the reader picks one
    if (!RM && dawnScene) {
      var n = 0;
      setInterval(function () {
        if (userPicked || document.hidden || !dawnScene.cv._sceneVisible) return;
        n = (n + 1) % items.length; pick(items[n]);
      }, 4200);
    }
  }

  /* ---------- twin readings tick gently ---------- */
  var meters = document.querySelectorAll('[data-meters] dd');
  if (meters.length && !RM) {
    setInterval(function () {
      if (document.hidden) return;
      meters.forEach(function (dd) {
        var v = parseFloat(dd.getAttribute('data-v')), d = parseInt(dd.getAttribute('data-d'), 10) || 0;
        var unit = dd.textContent.replace(/^[\d.,\s]+/, '').trim();
        if (/^of /.test(unit)) { var max = parseFloat(unit.slice(3)); var nv = Math.min(max, Math.max(max - 3, Math.round(v + (Math.random() < .5 ? -1 : 1) * (Math.random() < .3 ? 1 : 0)))); }
        else nv = v + (Math.random() - .5) * Math.max(.1, v * .015);
        nv = d ? nv : Math.round(nv);
        dd.setAttribute('data-v', nv);
        dd.textContent = nv.toFixed(d) + (unit ? ' ' + unit : '');
      });
    }, 1600);
  }

  /* ---------- scroll: header line, sunrise, process rail ---------- */
  var rail = document.querySelector('[data-rail]');
  function onScroll() {
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);
    if (dawnScene) dawnScene.scroll();
    if (rail) {
      if (RM) { rail.style.setProperty('--fill', '100%'); }
      else {
        var r = rail.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * .85 - r.top) / (innerHeight * .5)));
        rail.style.setProperty('--fill', (p * 100).toFixed(1) + '%');
      }
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- one animation loop for all scenes ---------- */
  if (!RM && scenes.length) {
    var loop = function (time) {
      if (!document.hidden) scenes.forEach(function (s) { if (s.cv._sceneVisible && s.ctx) s.draw(time); });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
})();
