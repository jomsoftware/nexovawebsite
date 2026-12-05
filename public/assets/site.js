/* Nexova public site. All copy is server-rendered; this file adds the scroll progress bar, reveal-on-scroll,
   the scroll-driven story, the capability and industry pickers, the agent demo (a local simulation, nothing is sent),
   the project carousel, and the contact form submit. Motion is skipped under prefers-reduced-motion. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ns = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    var n = document.createElementNS(ns, tag);
    Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    parent.appendChild(n);
    return n;
  }

  /* ---------- contact form ---------- */
  var form = $('contact-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var m = $('form-msg'), b = form.querySelector('button[type=submit]');
      b.disabled = true;
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (d) { m.textContent = d.message; m.hidden = false; if (d.ok) form.reset(); })
        .catch(function () { m.textContent = 'Something went wrong. Please email us directly.'; m.hidden = false; })
        .then(function () { b.disabled = false; });
    });
  }

  /* ---------- reveal on scroll ---------- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach(function (e) { io.observe(e); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (e) { e.classList.add('visible'); });
  }

  /* ---------- progress bar and scroll story ---------- */
  var story = $('story'), dots = $('dots');
  var chapters = dots ? [].slice.call(dots.children) : [];
  var nodes = [];
  if (story && chapters.length) {
    var labels = ['REQUESTS', 'DOCUMENTS', 'PEOPLE', 'SYSTEMS', 'DATA', 'OUTCOMES'];
    var scatter = [[90, 70], [440, 100], [130, 340], [480, 340], [260, 70], [290, 350]];
    nodes = labels.map(function (l, i) {
      var g = el('g', {}, $('nodes'));
      el('rect', { x: -57, y: -21, width: 114, height: 42, fill: i % 2 ? '#b6cdd0' : '#f6f5ef' }, g);
      var t = el('text', { x: 0, y: 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 'bold', fill: '#153640' }, g);
      t.textContent = l;
      return { g: g, path: el('line', { x2: 280, y2: 210 }, $('links')), from: scatter[i] };
    });
  }
  var last = -1;
  function onScroll() {
    var doc = document.documentElement;
    var bar = $('progress');
    if (bar) bar.style.width = (scrollY / Math.max(1, doc.scrollHeight - innerHeight) * 100) + '%';
    if (!nodes.length) return;
    var r = story.getBoundingClientRect();
    var p = Math.min(1, Math.max(0, (74 - r.top) / Math.max(1, story.offsetHeight - innerHeight + 74)));
    var n = chapters.length, stage = Math.min(n - 1, Math.floor(p * n));
    if (last !== stage) {
      last = stage;
      var c = chapters[stage].dataset;
      $('chapterNo').textContent = c.no; $('chapterTitle').textContent = c.title; $('chapterText').textContent = c.text;
      chapters.forEach(function (e, i) { e.classList.toggle('on', i <= stage); });
    }
    var t = reduce ? (stage ? 1 : 0) : Math.min(1, p * 1.8);
    nodes.forEach(function (o, i) {
      var a = i * Math.PI / 3 - Math.PI / 2;
      var x = o.from[0] * (1 - t) + (280 + 165 * Math.cos(a)) * t;
      var y = o.from[1] * (1 - t) + (210 + 150 * Math.sin(a)) * t;
      o.g.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + ((1 - t) * (i % 2 ? 8 : -8)) + ')');
      o.path.setAttribute('x1', x); o.path.setAttribute('y1', y);
      o.path.setAttribute('opacity', Math.max(0, (p - 0.12) * 2));
    });
    $('core').setAttribute('opacity', Math.max(0, Math.min(1, (p - 0.4) * 4)));
  }
  var pending = false;
  addEventListener('scroll', function () {
    if (!pending) { pending = true; requestAnimationFrame(function () { onScroll(); pending = false; }); }
  }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- pickers: capabilities and industries ---------- */
  function picker(group, show) {
    if (!group) return;
    var bs = [].slice.call(group.querySelectorAll('button'));
    bs.forEach(function (b, i) {
      b.addEventListener('click', function () {
        bs.forEach(function (x, j) { x.classList.toggle('active', i === j); x.setAttribute('aria-pressed', i === j ? 'true' : 'false'); });
        show(b, i);
      });
    });
    if (bs.length) show(bs[0], 0);
  }
  picker($('capList'), function (b, i) {
    $('capIndex').textContent = String(i + 1).padStart(2, '0') + ' / ' + b.dataset.name;
    $('capDescription').textContent = b.dataset.desc;
    var v = $('capGraphic');
    while (v.firstChild) v.removeChild(v.firstChild);
    for (var k = 0; k < 5; k++) {
      var x = 40 + k * 85, y = 105 + Math.sin(k * 1.6 + i) * 44, fill = k === 2 ? '#d8ef64' : '#006c98';
      el('line', { x1: x, y1: y, x2: 210, y2: 105, stroke: '#006c98', 'stroke-width': 2, 'stroke-dasharray': '4 5' }, v);
      el(i % 2 ? 'circle' : 'rect', i % 2 ? { cx: x, cy: y, r: 23, fill: fill } : { x: x - 20, y: y - 20, width: 40, height: 40, fill: fill }, v);
    }
    el('circle', { cx: 210, cy: 105, r: 34, fill: '#153640' }, v);
    el('text', { x: 210, y: 110, fill: 'white', 'text-anchor': 'middle', 'font-size': 14 }, v).textContent = b.dataset.label;
  });
  picker($('industryTabs'), function (b) { $('industryOutput').textContent = b.dataset.text; });

  /* ---------- agent demo (simulation only) ---------- */
  var tasks = {
    'Procurement': ['Purchase request received.', 'Compare quotation and validate policy.'],
    'Finance': ['Invoice received.', 'Extract fields and check reconciliation.'],
    'Human resources': ['Onboarding request received.', 'Check policy and prepare tasks.'],
    'Operations': ['Operational exception received.', 'Classify exception and coordinate response.'],
    'Customer service': ['Support request received.', 'Retrieve knowledge and prepare response.'],
    'Management': ['Planning request received.', 'Summarize forecast and prepare decision support.']
  };
  if ($('run')) {
    var token = 0, delay = reduce ? 0 : 850;
    var step = function (n) {
      [].forEach.call($('steps').children, function (e, i) { e.className = 'step' + (i < n ? ' done' : i === n ? ' active' : ''); });
    };
    var log = function (t) { $('log').textContent += '\n' + t; };
    var decide = function (on) { $('approve').disabled = $('reject').disabled = !on; };
    var reset = function () {
      token++; step(-1); decide(false);
      $('log').textContent = 'Ready. Choose a scenario and run the workflow.';
      $('run').disabled = $('scenario').disabled = false;
    };
    $('run').onclick = function () {
      var t = ++token, task = tasks[$('scenario').value];
      $('run').disabled = $('scenario').disabled = true;
      step(0); $('log').textContent = '01  ' + task[0];
      setTimeout(function () {
        if (t !== token) return;
        step(1); log('02  ' + task[1]);
        setTimeout(function () {
          if (t !== token) return;
          step(2); log('03  Awaiting authorized human decision.'); decide(true);
        }, delay);
      }, delay);
    };
    $('reset').onclick = reset;
    $('scenario').onchange = reset;
    $('approve').onclick = function () { step(4); log('04  Approved. Illustrative action recorded in audit log.'); decide(false); };
    $('reject').onclick = function () { log('04  Returned for review. No action executed.'); decide(false); };
  }

  /* ---------- project carousel ---------- */
  var track = $('track');
  if (track && $('prev')) {
    ['prev', 'next'].forEach(function (id, i) {
      $(id).onclick = function () {
        track.scrollBy({ left: (i ? 1 : -1) * (track.firstElementChild.offsetWidth + 22), behavior: reduce ? 'auto' : 'smooth' });
      };
    });
  }
})();
