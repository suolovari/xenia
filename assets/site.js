/* Xenia Schwarzkopf: menu, the cardboard mask, photo peek. No dependencies. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ------------------------------------------------------------ menu (phones) */
  var top = document.querySelector('.top');
  var toggle = top && top.querySelector('.nav-toggle');
  if (toggle) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      top.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    top.querySelectorAll('.nav a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && top.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (top.classList.contains('is-open') && !top.contains(e.target)) setOpen(false);
    });
    var wide = window.matchMedia('(min-width: 900px)');
    var onWide = function () { if (wide.matches) setOpen(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide);
  }

  /* ------------------------------------------------------------ the mask */
  var mask = document.querySelector('.mask');
  if (mask) {
    var svg = mask.querySelector('.mask-svg');
    var hole = mask.querySelector('.hole-img');
    var fig = mask.closest('.mask-fig');
    var desc = document.getElementById('hole-desc');
    var photos = JSON.parse(mask.getAttribute('data-photos'));
    var alts = JSON.parse(mask.getAttribute('data-alts'));
    var looks = JSON.parse(mask.getAttribute('data-looks') || '[]');
    var current = 0;
    var busy = false;
    var loaded = {};

    var preload = function (src) {
      if (!loaded[src]) {
        loaded[src] = new Promise(function (resolve) {
          var im = new Image();
          im.onload = im.onerror = function () { resolve(); };
          im.src = src;
        });
      }
      return loaded[src];
    };

    var warm = function () { photos.slice(1).forEach(preload); };
    if (document.readyState === 'complete') warm();
    else window.addEventListener('load', warm);

    var animate = function (el, frames, opts) {
      if (reduce.matches || !el.animate) return Promise.resolve(null);
      var a = el.animate(frames, opts);
      return a.finished.then(function () { return a; }, function () { return a; });
    };

    mask.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      current = (current + 1) % photos.length;
      var src = photos[current];
      fig.classList.add('is-used');
      mask.setAttribute('data-look', String(looks[current] != null ? looks[current] : current % 2));
      animate(svg, [
        { rotate: '-3deg' }, { rotate: '-8deg' }, { rotate: '1.5deg' }, { rotate: '-4.5deg' }, { rotate: '-3deg' }
      ], { duration: 640, easing: 'ease-out' });

      animate(hole, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' })
        .then(function (out) {
          return preload(src).then(function () { return out; });
        })
        .then(function (out) {
          hole.setAttribute('href', src);
          var back = animate(hole, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
          if (out) out.cancel();
          return back;
        })
        .then(function () {
          if (desc) desc.textContent = alts[current];
          busy = false;
        });
    });

    /* the eyes follow the pointer */
    var eyes = Array.prototype.map.call(mask.querySelectorAll('.m-eye'), function (g) {
      return { cx: +g.getAttribute('data-cx'), cy: +g.getAttribute('data-cy'), pupil: g.querySelector('.m-pupil') };
    });
    var px = 0, py = 0, frame = 0;
    var look = function () {
      frame = 0;
      var r = svg.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return;
      var sx = 600 / r.width, sy = 700 / r.height;
      eyes.forEach(function (e) {
        var dx = (px - (r.left + e.cx / sx)) * sx;
        var dy = (py - (r.top + e.cy / sy)) * sy;
        var d = Math.sqrt(dx * dx + dy * dy);
        var k = d > 0 ? Math.min(22, d / 9) / d : 0;
        e.pupil.style.transform = 'translate(' + (dx * k).toFixed(1) + 'px, ' + (dy * k).toFixed(1) + 'px)';
      });
    };
    var follow = function (ev) {
      px = ev.clientX;
      py = ev.clientY;
      if (!frame) frame = requestAnimationFrame(look);
    };
    window.addEventListener('pointermove', follow, { passive: true });
    window.addEventListener('pointerdown', follow, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () {
      eyes.forEach(function (e) { e.pupil.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------ peek on facet rows */
  var peek = document.querySelector('.peek');
  var facets = document.querySelectorAll('.facet');
  if (peek && facets.length) {
    var pimg = peek.querySelector('img');
    var w = 0, h = 0;
    var place = function (x, y) {
      if (!w) { w = peek.offsetWidth; h = peek.offsetHeight; }
      var left = x + 28;
      if (left + w > window.innerWidth - 12) left = x - 28 - w;
      var topY = Math.max(12, Math.min(y - h * 0.6, window.innerHeight - h - 12));
      peek.style.translate = left + 'px ' + topY + 'px';
    };
    var warmed = false;
    var warmPeeks = function () {
      if (warmed) return;
      warmed = true;
      facets.forEach(function (li) { var im = new Image(); im.src = li.getAttribute('data-peek'); });
    };
    window.addEventListener('resize', function () { w = 0; });

    facets.forEach(function (li) {
      var det = li.querySelector('details');
      var sum = li.querySelector('summary');
      sum.addEventListener('pointerenter', function (e) {
        if (!finePointer.matches || e.pointerType !== 'mouse' || det.open) return;
        warmPeeks();
        pimg.src = li.getAttribute('data-peek');
        peek.style.setProperty('--clip', 'url(#spot-' + li.getAttribute('data-spot') + ')');
        place(e.clientX, e.clientY);
        peek.classList.add('is-on');
      });
      sum.addEventListener('pointermove', function (e) {
        if (peek.classList.contains('is-on')) place(e.clientX, e.clientY);
      });
      sum.addEventListener('pointerleave', function () { peek.classList.remove('is-on'); });
      det.addEventListener('toggle', function () { if (det.open) peek.classList.remove('is-on'); });
    });
    window.addEventListener('scroll', function () { peek.classList.remove('is-on'); }, { passive: true });
  }
})();
