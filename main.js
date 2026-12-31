/* ==========================================================================
   第一束光 · 2027 — main interactions
   Modules: helpers · sky · countdown · orbit · wishes · fireworks · letter
   ========================================================================== */

(function () {
  'use strict';

  var CONFIG = window.LOVE_CONFIG || {};
  var audio = window.FirstLightAudio || {
    supported: false, toggle: function () { return false; }, isEnabled: function () { return false; },
    playBurst: function () {}, playChime: function () {}
  };
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var TAU = Math.PI * 2;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pad2(n) { return String(Math.max(0, Math.floor(n))).padStart(2, '0'); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  /* Modest, dependency-free SHA-256 so the gate never stores a plain password.
     (A front-end gate is a door, not a vault — it keeps casual eyes out.) */
  function sha256Hex(input) {
    var bytes;
    try {
      bytes = new TextEncoder().encode(input);
    } catch (e) {
      var s = unescape(encodeURIComponent(input));
      bytes = new Uint8Array(s.length);
      for (var k = 0; k < s.length; k++) bytes[k] = s.charCodeAt(k) & 255;
    }
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var rotr = function (x, n) { return (x >>> n) | (x << (32 - n)); };
    var len = bytes.length;
    var total = ((len + 9 + 63) >> 6) << 6;
    var m = new Uint8Array(total);
    m.set(bytes);
    m[len] = 0x80;
    var bitLen = len * 8;
    var hi = Math.floor(bitLen / 4294967296);
    var lo = bitLen >>> 0;
    m[total - 8] = (hi >>> 24) & 255; m[total - 7] = (hi >>> 16) & 255; m[total - 6] = (hi >>> 8) & 255; m[total - 5] = hi & 255;
    m[total - 4] = (lo >>> 24) & 255; m[total - 3] = (lo >>> 16) & 255; m[total - 2] = (lo >>> 8) & 255; m[total - 1] = lo & 255;
    var w = new Uint32Array(64);
    for (var off = 0; off < total; off += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = ((m[off + i * 4] << 24) | (m[off + i * 4 + 1] << 16) | (m[off + i * 4 + 2] << 8) | m[off + i * 4 + 3]) >>> 0;
      }
      for (i = 16; i < 64; i++) {
        var s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
        var s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g)) >>> 0;
        var t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = '';
    for (var j = 0; j < 8; j++) out += ('00000000' + H[j].toString(16)).slice(-8);
    return out;
  }

  /* ======================================================================
     Gate — the private entrance (name + passphrase)
     ====================================================================== */
  var GATE_KEY = 'firstlight.gate.ok';
  function gatePassed() {
    try { return !!(window.sessionStorage && window.sessionStorage.getItem(GATE_KEY) === '1'); }
    catch (e) { return false; }
  }

  function initGate() {
    var gate = $('#gate');
    var main = $('#main');
    var header = $('#siteHeader');
    var rail = $('#chapterRail');
    if (!gate) return;
    var cfg = CONFIG.gate || {};

    function setBackgroundInert(on) {
      [main, header, rail].forEach(function (el) { if (el) el.inert = !!on; });
    }
    function hideGate(animate) {
      if (!animate || reduceMotion) {
        gate.classList.remove('is-leaving');
        gate.hidden = true;
        return;
      }
      gate.classList.add('is-leaving');
      window.setTimeout(function () { gate.hidden = true; }, 960);
    }
    function openGate(animate) {
      document.body.classList.remove('is-locked');
      setBackgroundInert(false);
      hideGate(animate);
    }

    // Gate switched off in config, or already unlocked in this tab.
    if (cfg.enabled === false || gatePassed()) { openGate(false); return; }

    var form = $('#gateForm');
    var userEl = $('#gateUser');
    var passEl = $('#gatePass');
    var errEl = $('#gateError');
    var submitBtn = $('#gateSubmit');
    if (!form || !userEl || !passEl || !errEl) { openGate(false); return; }

    // Lock the letter until the right name + passphrase come in.
    document.body.classList.add('is-locked');
    setBackgroundInert(true);
    if (!cfg.userHash || !cfg.passHash) { openGate(false); return; }

    function fail(message, focusEl) {
      errEl.textContent = message || cfg.error || '名字或暗号不对，再想想。';
      errEl.classList.add('is-visible');
      form.classList.remove('is-error');
      void form.offsetWidth; // restart the shake
      form.classList.add('is-error');
      passEl.value = '';
      if (focusEl) { try { focusEl.focus({ preventScroll: true }); } catch (e) { focusEl.focus(); } }
    }

    form.addEventListener('input', function () {
      if (errEl.classList.contains('is-visible')) errEl.classList.remove('is-visible');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = userEl.value.trim();
      var pass = passEl.value.trim();
      if (!name) { fail('先写下你的名字吧。', userEl); return; }
      if (!pass) { fail('还差我们的暗号。', passEl); return; }

      var userOk = sha256Hex(cfg.salt + '|' + name) === cfg.userHash;
      var passOk = sha256Hex(cfg.salt + '|' + pass) === cfg.passHash;
      if (!userOk || !passOk) { fail(cfg.error, name ? passEl : userEl); return; }

      // Unlocked — let the light in.
      errEl.classList.remove('is-visible');
      passEl.value = '';
      try { passEl.blur(); } catch (e2) {}
      try { window.sessionStorage.setItem(GATE_KEY, '1'); } catch (e3) {}

      var r = submitBtn ? submitBtn.getBoundingClientRect() : null;
      if (r) microBurst(r.left + r.width / 2, r.top + r.height / 2, 26, { power: 1.35 });

      // First real gesture on the page: fade the ambient sound in (header toggle stays in sync).
      var soundBtn = $('#soundToggle');
      if (audio.supported && !audio.isEnabled() && soundBtn && !soundBtn.disabled) {
        soundBtn.click();
      }

      openGate(true);

      // The letter always starts from the very top.
      window.scrollTo(0, 0);
      var cta = $('#catchLight');
      if (cta) {
        window.setTimeout(function () {
          try { cta.focus({ preventScroll: true }); } catch (e4) {}
        }, 1000);
      }
    });

    // Desktop: put the caret in the first field once the page has settled.
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      window.setTimeout(function () {
        try { userEl.focus({ preventScroll: true }); } catch (e5) {}
      }, 420);
    }
  }

  /* ======================================================================
     Micro light particles (buttons / seal / lanterns)
     ====================================================================== */
  var fxLayer = $('#fxLayer');
  function microBurst(x, y, count, options) {
    if (reduceMotion || !fxLayer || !document.body.animate) return;
    var opts = options || {};
    var n = count || 12;
    var power = opts.power || 1;
    var colors = opts.colors || ['#fff5df', '#ffd09a', '#ffab8c', '#ff9fae'];
    for (var i = 0; i < n; i++) {
      (function (i) {
        var s = document.createElement('span');
        s.className = 'micro-spark';
        var c = colors[i % colors.length];
        s.style.background = 'radial-gradient(circle, #fff9ee 0%, ' + c + ' 46%, rgba(255,150,100,0) 76%)';
        s.style.boxShadow = '0 0 10px ' + c;
        var size = rand(4, 8.5);
        s.style.width = size.toFixed(1) + 'px';
        s.style.height = size.toFixed(1) + 'px';
        s.style.margin = (-size / 2).toFixed(1) + 'px 0 0 ' + (-size / 2).toFixed(1) + 'px';
        fxLayer.appendChild(s);
        var angle = (i / n) * TAU + rand(-0.3, 0.3);
        var dist = rand(42, 132) * power;
        var dx = Math.cos(angle) * dist;
        var dy = Math.sin(angle) * dist - rand(8, 34);
        if (!s.animate) { s.remove(); return; }
        var anim = s.animate([
          { transform: 'translate(' + x + 'px,' + y + 'px) scale(1)', opacity: 1 },
          { transform: 'translate(' + (x + dx * 0.72) + 'px,' + (y + dy * 0.72) + 'px) scale(.85)', opacity: 0.95, offset: 0.65 },
          { transform: 'translate(' + (x + dx) + 'px,' + (y + dy + rand(18, 46)) + 'px) scale(0)', opacity: 0 }
        ], { duration: rand(720, 1250), easing: 'cubic-bezier(.16,.72,.25,1)', fill: 'forwards' });
        if (anim && anim.finished) { anim.finished.then(function () { s.remove(); }).catch(function () { s.remove(); }); }
        else { setTimeout(function () { s.remove(); }, 1400); }
      })(i);
    }
  }

  /* ======================================================================
     Sky canvas (twinkling stars + occasional shooting star)
     ====================================================================== */
  function initSky() {
    var canvas = $('#skyCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var w = 0, h = 0, dpr = 1, stars = [], shoot = null, nextShoot = 0, lastT = 0, resizeTimer = null;

    function buildStars() {
      var count = Math.round(clamp((w * h) / 9500, 54, 190));
      stars = [];
      for (var i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * w, y: Math.random() * h,
          r: rand(0.35, 1.35), a: rand(0.22, 0.78),
          phase: Math.random() * TAU, speed: rand(0.4, 1.3),
          big: Math.random() < 0.07
        });
      }
    }

    function resize() {
      w = window.innerWidth; h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
    }

    function draw(t) {
      var dt = lastT ? Math.min((t - lastT) / 1000, 0.05) : 0.016;
      lastT = t;
      ctx.clearRect(0, 0, w, h);

      if (document.body.classList.contains('is-paper')) {
        window.requestAnimationFrame(draw);
        return;
      }

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var alpha = s.a * (0.58 + 0.42 * Math.sin(t * 0.001 * s.speed + s.phase));
        if (alpha <= 0.02) continue;
        ctx.fillStyle = 'rgba(255, 240, 220, ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
        if (s.big) {
          var len = s.r * 4.6;
          ctx.strokeStyle = 'rgba(255, 232, 205, ' + (alpha * 0.42).toFixed(3) + ')';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(s.x - len, s.y); ctx.lineTo(s.x + len, s.y);
          ctx.moveTo(s.x, s.y - len); ctx.lineTo(s.x, s.y + len);
          ctx.stroke();
        }
      }

      if (!reduceMotion) {
        if (!shoot && t > nextShoot) {
          shoot = {
            x: rand(w * 0.08, w * 0.72), y: rand(-20, h * 0.32),
            vx: rand(460, 680), vy: rand(150, 260),
            age: 0, life: rand(0.75, 1.05), length: rand(100, 180)
          };
          nextShoot = t + rand(5200, 11500);
        }
        if (shoot) {
          shoot.age += dt;
          var p = shoot.age / shoot.life;
          var hx = shoot.x + shoot.vx * shoot.age;
          var hy = shoot.y + shoot.vy * shoot.age;
          var speed = Math.sqrt(shoot.vx * shoot.vx + shoot.vy * shoot.vy);
          var tx = hx - (shoot.vx / speed) * shoot.length;
          var ty = hy - (shoot.vy / speed) * shoot.length;
          var fade = Math.sin(Math.min(p, 1) * Math.PI);
          var grad = ctx.createLinearGradient(hx, hy, tx, ty);
          grad.addColorStop(0, 'rgba(255, 243, 224, ' + (0.95 * fade).toFixed(3) + ')');
          grad.addColorStop(0.25, 'rgba(255, 210, 165, ' + (0.55 * fade).toFixed(3) + ')');
          grad.addColorStop(1, 'rgba(255, 190, 140, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 248, 236, ' + (0.95 * fade).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(hx, hy, 1.6, 0, TAU);
          ctx.fill();
          if (shoot.age >= shoot.life) shoot = null;
        }
      }

      window.requestAnimationFrame(draw);
    }

    resize();
    nextShoot = performance.now() + 3200;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 160);
    });
    window.requestAnimationFrame(draw);
  }

  /* ======================================================================
     Countdown
     ====================================================================== */
  function parseLocalDate(str) {
    if (str instanceof Date) return str;
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(str || ''));
    if (!m) return new Date(2027, 0, 1, 0, 0, 0);
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }

  function initCountdown() {
    var root = $('#countdown');
    if (!root) return;
    var target = parseLocalDate(CONFIG.targetDate || '2027-01-01T00:00:00');
    var label = $('#countdownLabel');
    var units = {
      days: $('[data-unit="days"]', root),
      hours: $('[data-unit="hours"]', root),
      minutes: $('[data-unit="minutes"]', root),
      seconds: $('[data-unit="seconds"]', root)
    };
    var beforeText = (CONFIG.countdown && CONFIG.countdown.before) || '距离 2027 还有';
    var afterText = (CONFIG.countdown && CONFIG.countdown.after) || '2027 已经到来';
    var lastSeconds = null;

    function render() {
      var now = new Date();
      var diff = target.getTime() - now.getTime();
      var arrived = diff <= 0;
      var ms = arrived ? -diff : diff;
      var days = Math.floor(ms / 86400000);
      var hours = Math.floor((ms % 86400000) / 3600000);
      var minutes = Math.floor((ms % 3600000) / 60000);
      var seconds = Math.floor((ms % 60000) / 1000);
      if (seconds === lastSeconds) return;
      lastSeconds = seconds;
      units.days.textContent = pad2(days);
      units.hours.textContent = pad2(hours);
      units.minutes.textContent = pad2(minutes);
      units.seconds.textContent = pad2(seconds);
      if (label) label.textContent = arrived ? afterText : beforeText;
      root.classList.toggle('is-arrived', arrived);
      root.setAttribute('aria-label', (arrived ? afterText : beforeText) + ' ' + days + ' 天 ' + hours + ' 小时 ' + minutes + ' 分 ' + seconds + ' 秒');
    }

    render();
    window.setInterval(render, 250);
  }

  /* ======================================================================
     Orbit — 3D memory carousel
     ====================================================================== */
  function frameMarkup(m, altText) {
    var tones = ['rose', 'coral', 'teal', 'violet', 'gold'];
    var tone = tones.indexOf(m.tone) >= 0 ? m.tone : 'rose';
    var hasPhoto = !!m.photo;
    return '' +
      '<div class="photo-frame tone-' + tone + '">' +
        '<div class="photo-art" aria-hidden="true">' +
          '<span class="art-orbit"></span>' +
          '<span class="art-char">' + esc(m.char || String(m.title || '').slice(0, 1)) + '</span>' +
          '<span class="art-word">' + esc(m.en || '') + '</span>' +
          (hasPhoto ? '' : '<span class="art-slot">照片位 · 放入我们的合照</span>') +
        '</div>' +
        (hasPhoto ? '<img class="photo-img" src="' + esc(m.photo) + '" alt="' + esc(altText) + '" loading="lazy" decoding="async">' : '') +
        '<div class="photo-shade"></div>' +
        '<span class="photo-no">' + esc(m.no || '') + '</span>' +
        '<span class="photo-year">' + esc(m.year || '') + '</span>' +
        '<div class="photo-caption">' +
          '<span class="pc-title">' + esc(m.title || '') + '</span>' +
          '<span class="pc-en">' + esc(m.en || '') + '</span>' +
        '</div>' +
      '</div>';
  }

  function bindImageFallback(root, m) {
    var img = root.querySelector('.photo-img');
    if (!img) return;
    img.addEventListener('error', function () {
      img.remove();
      var art = root.querySelector('.photo-art');
      if (art && !art.querySelector('.art-slot')) {
        var slot = document.createElement('span');
        slot.className = 'art-slot';
        slot.textContent = '照片位 · 放入我们的合照';
        art.appendChild(slot);
      }
    }, { once: true });
  }

  function initOrbit() {
    var stage = $('#orbitStage');
    if (!stage) return;
    var items = (CONFIG.memories || []).slice();
    var info = $('#memoryInfo');
    var dotsWrap = $('#memDots');
    var prevBtn = $('#memPrev');
    var nextBtn = $('#memNext');
    var miNo = $('#miNo');
    var miOf = $('.mi-of', info);
    var miEn = $('#miEn');
    var miTitle = $('#miTitle');
    var miText = $('#miText');
    var dialog = $('#photoDialog');
    var pdFrame = $('#pdFrame');
    var pdNo = $('#pdNo');
    var pdOf = $('#pdOf');
    var pdTitle = $('#pdTitle');
    var pdEn = $('#pdEn');
    var pdText = $('#pdText');
    var pdClose = $('#pdClose');
    var pdPrev = $('#pdPrev');
    var pdNext = $('#pdNext');

    if (!items.length) {
      stage.innerHTML = '<p style="color:rgba(248,240,228,.6);text-align:center;padding-top:45%">在 config.js 里添加回忆吧。</p>';
      return;
    }

    var len = items.length;
    var active = 0;
    var cards = [];
    var dots = [];
    var isVisible = false;
    var isHover = false;
    var lastInteract = 0;
    var lastDragEnd = -1000;
    var dialogIndex = 0;
    var autoTimer = null;
    var resizeRaf = null;
    var drag = { active: false, moved: false, id: null, startX: 0, startY: 0, dx: 0 };

    if (miOf) miOf.textContent = '/ ' + pad2(len);
    stage.innerHTML = '';
    dotsWrap.innerHTML = '';

    items.forEach(function (m, i) {
      var card = document.createElement('article');
      card.className = 'memory-card';
      card.dataset.index = String(i);
      card.innerHTML = frameMarkup(m, (m.title || '回忆') + '，我们的合照');
      bindImageFallback(card, m);
      stage.appendChild(card);
      cards.push(card);

      var dot = document.createElement('button');
      dot.type = 'button';
      dot.innerHTML = '<i></i>';
      dot.setAttribute('aria-label', '第 ' + (i + 1) + ' 张回忆：' + (m.title || ''));
      dot.addEventListener('click', function () { goTo(i, true); });
      dotsWrap.appendChild(dot);
      dots.push(dot);
    });

    function normalize(i) { return ((i % len) + len) % len; }

    function updateInfo(animate) {
      var m = items[active];
      miNo.textContent = m.no || pad2(active + 1);
      miEn.textContent = m.en || '';
      miTitle.textContent = m.title || '';
      miText.textContent = m.text || '';
      dots.forEach(function (d, i) {
        var on = i === active;
        d.classList.toggle('is-active', on);
        d.setAttribute('aria-current', on ? 'true' : 'false');
      });
      if (animate && !reduceMotion && info && info.animate) {
        info.animate([
          { opacity: 0.2, transform: 'translateY(9px)', filter: 'blur(4px)' },
          { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' }
        ], { duration: 480, easing: 'cubic-bezier(.22,.8,.25,1)' });
      }
    }

    function layoutCards(dragDx, skipTransition) {
      var W = stage.clientWidth || 680;
      var shift = clamp(W * 0.272, 104, 205);
      var dragShift = dragDx ? clamp(dragDx * 0.55, -W * 0.42, W * 0.42) : 0;
      var half = len / 2;

      cards.forEach(function (card, i) {
        var offset = i - active;
        if (offset > half) offset -= len;
        if (offset < -half) offset += len;
        var abs = Math.abs(offset);
        var sign = offset === 0 ? 0 : (offset > 0 ? 1 : -1);

        var tx = offset * shift + dragShift;
        var tz = abs === 0 ? 70 : abs === 1 ? -70 : -240;
        var ry = abs === 0 ? 0 : -sign * (abs === 1 ? 24 : 38);
        var scale = abs === 0 ? 1 : abs === 1 ? 0.84 : 0.7;
        var opacity = abs === 0 ? 1 : abs === 1 ? 0.62 : abs === 2 ? 0.2 : 0;
        if (len <= 2 && abs > 0) { opacity = 0; }

        if (skipTransition) {
          card.style.transition = 'none';
        } else if (!stage.classList.contains('is-dragging')) {
          card.style.transition = '';
        }

        card.style.transform = 'translate(-50%, -50%) translate3d(' + tx.toFixed(2) + 'px, 0px, ' + tz + 'px) rotateY(' + ry + 'deg) scale(' + scale + ')';
        card.style.opacity = String(opacity);
        card.style.filter = abs === 0 ? 'none' : 'brightness(' + (abs === 1 ? 0.74 : 0.52) + ') saturate(' + (abs === 1 ? 0.84 : 0.65) + ')';
        card.style.zIndex = String(30 - abs * 4);
        card.style.pointerEvents = abs <= 1 ? 'auto' : 'none';
        card.classList.toggle('is-active', abs === 0);
        card.setAttribute('aria-hidden', abs === 0 ? 'false' : 'true');
        card.setAttribute('aria-label', abs === 0 ? '打开大图：' + (items[i].title || '') : (abs === 1 ? '切换到：' + (items[i].title || '') : (items[i].title || '')));
      });

      if (skipTransition) {
        // Force style flush, then restore transitions for later updates.
        void stage.offsetWidth;
        cards.forEach(function (card) { card.style.transition = ''; });
      }
    }

    function goTo(index, fromUser) {
      active = normalize(index);
      if (fromUser) lastInteract = performance.now();
      updateInfo(true);
      layoutCards(0, false);
    }

    function openPhoto(index) {
      if (!dialog || typeof dialog.showModal !== 'function') return;
      dialogIndex = normalize(index);
      renderDialog();
      dialog.showModal();
      document.body.classList.add('modal-open');
      if (audio.isEnabled && audio.isEnabled()) audio.playChime(79, 0.035);
    }

    function renderDialog() {
      var m = items[dialogIndex];
      if (!pdFrame) return;
      pdFrame.innerHTML = frameMarkup(m, (m.title || '回忆') + '，我们的合照');
      bindImageFallback(pdFrame, m);
      pdNo.textContent = m.no || pad2(dialogIndex + 1);
      pdOf.textContent = '/ ' + pad2(len);
      pdTitle.textContent = m.title || '';
      pdEn.textContent = m.en || '';
      pdText.textContent = m.text || '';
      if (!reduceMotion && pdFrame.animate) {
        pdFrame.animate([{ opacity: 0.35, transform: 'scale(1.015)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.22,.8,.25,1)' });
      }
    }

    if (dialog) {
      if (pdClose) pdClose.addEventListener('click', function () { dialog.close(); });
      if (pdPrev) pdPrev.addEventListener('click', function () {
        dialogIndex = normalize(dialogIndex - 1);
        active = dialogIndex; updateInfo(false); layoutCards(0, false); renderDialog(); lastInteract = performance.now();
      });
      if (pdNext) pdNext.addEventListener('click', function () {
        dialogIndex = normalize(dialogIndex + 1);
        active = dialogIndex; updateInfo(false); layoutCards(0, false); renderDialog(); lastInteract = performance.now();
      });
      dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
      dialog.addEventListener('close', function () {
        document.body.classList.remove('modal-open');
        lastInteract = performance.now();
      });
      dialog.addEventListener('cancel', function () {
        document.body.classList.remove('modal-open');
      });
    }

    /* Pointer drag */
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag.active = true; drag.moved = false; drag.id = e.pointerId;
      drag.startX = e.clientX; drag.startY = e.clientY; drag.dx = 0;
      lastInteract = performance.now();
    });

    window.addEventListener('pointermove', function (e) {
      if (!drag.active || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) { drag.active = false; return; }
        if (Math.abs(dx) < 7) return;
        drag.moved = true;
        stage.classList.add('is-dragging');
      }
      drag.dx = dx;
      layoutCards(dx, false);
    }, { passive: true });

    function endDrag(e) {
      if (!drag.active) return;
      if (e && e.pointerId !== undefined && drag.id !== null && e.pointerId !== drag.id) return;
      var dx = drag.dx;
      var wasMoved = drag.moved;
      drag.active = false; drag.moved = false; drag.id = null; drag.dx = 0;
      stage.classList.remove('is-dragging');
      if (wasMoved) {
        lastDragEnd = performance.now();
        var threshold = clamp(stage.clientWidth * 0.075, 34, 56);
        if (Math.abs(dx) > threshold) {
          goTo(active + (dx < 0 ? 1 : -1), true);
        } else {
          layoutCards(0, false);
        }
      }
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    /* Click / tap */
    stage.addEventListener('click', function (e) {
      if (performance.now() - lastDragEnd < 280) return;
      var card = e.target.closest ? e.target.closest('.memory-card') : null;
      if (!card || !stage.contains(card)) return;
      var idx = parseInt(card.dataset.index, 10);
      if (isNaN(idx)) return;
      if (idx === active) openPhoto(idx);
      else goTo(idx, true);
    });

    /* Keyboard */
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(active - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1, true); }
      else if (e.key === 'Enter' || e.key === ' ') {
        if (document.activeElement === stage) { e.preventDefault(); openPhoto(active); }
      }
    });

    prevBtn.addEventListener('click', function () { goTo(active - 1, true); });
    nextBtn.addEventListener('click', function () { goTo(active + 1, true); });

    stage.addEventListener('pointerenter', function () { isHover = true; });
    stage.addEventListener('pointerleave', function () { isHover = false; });
    stage.addEventListener('focusin', function () { isHover = true; });
    stage.addEventListener('focusout', function () { isHover = false; });

    window.addEventListener('resize', function () {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(function () { layoutCards(0, true); });
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        isVisible = entries[0].isIntersecting;
      }, { threshold: 0.25 }).observe(stage);
    } else {
      isVisible = true;
    }

    autoTimer = window.setInterval(function () {
      if (reduceMotion || !isVisible || isHover || drag.active || document.hidden) return;
      if (dialog && dialog.open) return;
      if (performance.now() - lastInteract < 7000) return;
      goTo(active + 1, false);
    }, 5600);

    updateInfo(false);
    layoutCards(0, true);
  }

  /* ======================================================================
     Wishes — three sky lanterns
     ====================================================================== */
  function initWishes() {
    var field = $('#lanternField');
    if (!field) return;
    var wishes = (CONFIG.wishes || []).slice();
    var panel = $('#wishPanel');
    var kicker = $('#wishKicker');
    var status = $('#wishStatus');
    var titleEl = $('#wishTitle');
    var textEl = $('#wishText');
    var complete = $('#wishesComplete');
    var section = $('#wishes');
    var durations = ['6.6s', '7.4s', '6.9s'];
    var delays = ['0s', '-2.2s', '-4.1s'];
    var lit = {};
    var litCount = 0;
    var allDone = false;

    wishes.forEach(function (w, i) {
      var slot = document.createElement('div');
      slot.className = 'lantern-slot slot-' + (i + 1);
      slot.style.setProperty('--dur', durations[i % durations.length]);
      slot.style.setProperty('--delay', delays[i % delays.length]);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lantern-btn';
      btn.dataset.index = String(i);
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', '点亮第 ' + (i + 1) + ' 盏灯：' + (w.key || ''));
      btn.innerHTML = '' +
        '<span class="lantern" aria-hidden="true">' +
          '<span class="lantern-body"></span>' +
          '<span class="lantern-flame"></span>' +
          '<span class="lantern-base"></span>' +
        '</span>' +
        '<span class="lantern-label"><b>' + esc(w.no || pad2(i + 1)) + '</b><span>' + esc(w.key || '') + '</span></span>';
      slot.appendChild(btn);
      field.appendChild(slot);
      btn.addEventListener('click', function () { light(i); });
    });

    function light(i) {
      var w = wishes[i];
      if (!w) return;
      var firstTime = !lit[i];
      lit[i] = true;
      if (firstTime) litCount += 1;

      var btn = field.querySelector('.lantern-btn[data-index="' + i + '"]');
      if (btn) {
        btn.classList.add('is-lit');
        btn.setAttribute('aria-pressed', 'true');
        if (!reduceMotion && btn.animate) {
          btn.animate([
            { transform: 'translateY(-16px) scale(1.045)' },
            { transform: 'translateY(-21px) scale(1.07)' },
            { transform: 'translateY(-16px) scale(1.045)' }
          ], { duration: 700, easing: 'cubic-bezier(.22,.8,.25,1)' });
        }
        var r = btn.getBoundingClientRect();
        microBurst(r.left + r.width / 2, r.top + r.height * 0.34, firstTime ? 11 : 5, { power: 0.8, colors: ['#ffe2b5', '#ffc58f', '#ff9e84', '#ffd9a2'] });
      }

      panel.classList.add('is-active');
      kicker.textContent = 'WISH ' + (w.no || pad2(i + 1)) + ' / ' + pad2(wishes.length);
      status.textContent = '已点亮';
      titleEl.textContent = w.title || '';
      textEl.textContent = w.text || '';
      if (!reduceMotion && panel.animate) {
        panel.animate([
          { transform: 'translateY(5px)' },
          { transform: 'translateY(0)' }
        ], { duration: 460, easing: 'cubic-bezier(.22,.8,.25,1)' });
        var inner = $('#wishPanelInner');
        if (inner && inner.animate) {
          inner.animate([
            { opacity: 0.15, filter: 'blur(4px)' },
            { opacity: 1, filter: 'blur(0)' }
          ], { duration: 520, easing: 'cubic-bezier(.22,.8,.25,1)' });
        }
      }
      if (audio.isEnabled && audio.isEnabled()) audio.playChime([69, 74, 77][i % 3], 0.05);

      if (litCount === wishes.length && !allDone) {
        allDone = true;
        status.textContent = '全部点亮';
        if (complete) {
          complete.hidden = false;
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () { complete.classList.add('is-visible'); });
          });
        }
        if (section) section.classList.add('is-complete');
        window.setTimeout(function () {
          var fr = field.getBoundingClientRect();
          microBurst(fr.left + fr.width / 2, fr.top + fr.height * 0.42, 26, { power: 1.35, colors: ['#ffe2b5', '#ffc58f', '#ff9e84', '#ffd9a2', '#fff2dc'] });
        }, 380);
      }
    }
  }

  /* ======================================================================
     Fireworks — interactive canvas
     ====================================================================== */
  function initFireworks() {
    var section = $('#fireworks');
    var canvas = $('#fwCanvas');
    var msgEl = $('#fwMessage');
    var hintEl = $('#fwHint');
    var launchBtn = $('#fwLaunch');
    var countEl = $('#fwCount');
    if (!section || !canvas) return { salute: function () {} };
    var ctx = canvas.getContext('2d');
    if (!ctx) return { salute: function () {} };

    var W = 0, H = 0, dpr = 1;
    var rockets = [], particles = [], flashes = [], bgStars = [];
    var running = false, visible = false, rafId = null, lastT = 0;
    var userCount = 0, msgIndex = -1, pendingSalute = 0;
    var autoTimers = [], saluteTimers = [], msgTimer = null;
    var reduced = reduceMotion;

    var WHITE = [255, 246, 232];
    var PALETTES = [
      { main: [255, 209, 141], alt: [255, 131, 163] }, // champagne + rose
      { main: [255, 133, 164], alt: [255, 231, 198] }, // rose + cream
      { main: [132, 244, 220], alt: [255, 215, 156] }, // mint + gold
      { main: [202, 171, 255], alt: [255, 158, 188] }, // lilac + pink
      { main: [255, 181, 129], alt: [255, 240, 210] }, // coral + ivory
      { main: [152, 193, 255], alt: [255, 209, 166] }  // blue + peach
    ];
    var STYLES = ['peony', 'peony', 'peony', 'chrysanthemum', 'chrysanthemum', 'ring', 'ring', 'willow'];

    function resize() {
      var rect = section.getBoundingClientRect();
      var nw = Math.round(rect.width), nh = Math.round(rect.height);
      if (!nw || !nh) return;
      W = nw; H = nh;
      dpr = Math.min(window.devicePixelRatio || 1, W < 640 ? 1.75 : 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rockets.length = 0;
      particles.length = 0;
      flashes.length = 0;
      buildBgStars();
    }

    function buildBgStars() {
      bgStars = [];
      var count = Math.round(clamp((W * H) / 13000, 22, 82));
      for (var i = 0; i < count; i++) {
        bgStars.push({
          x: Math.random(), y: Math.random() * 0.8,
          r: rand(0.4, 1.25), a: rand(0.16, 0.5),
          phase: Math.random() * TAU, speed: rand(0.6, 1.7)
        });
      }
    }

    function brighten(c, t) {
      return [Math.round(c[0] + (255 - c[0]) * t), Math.round(c[1] + (255 - c[1]) * t), Math.round(c[2] + (255 - c[2]) * t)];
    }
    function pickColor(main, alt, whiteChance) {
      var r = Math.random();
      if (r < whiteChance) return WHITE;
      if (r < whiteChance + 0.24) return alt;
      return main;
    }
    function pickPalette(style) {
      if (style === 'willow') return Math.random() < 0.5 ? PALETTES[0] : PALETTES[4];
      if (style === 'ring') return Math.random() < 0.5 ? PALETTES[1] : PALETTES[3];
      return PALETTES[Math.floor(Math.random() * PALETTES.length)];
    }
    function pickStyle() {
      if (reduced) return Math.random() < 0.5 ? 'peony' : 'ring';
      return STYLES[Math.floor(Math.random() * STYLES.length)];
    }

    function maxParticles() { return W < 640 ? 850 : 1850; }

    function emitRocket(opts) {
      if (!W || !H) resize();
      if (!W || !H) return;
      var o = opts || {};
      var narrow = W < 640;
      var style = o.style || pickStyle();
      var palette = o.palette || pickPalette(style);
      var tyLo = H * (narrow ? 0.17 : 0.13);
      var tyHi = H * (narrow ? 0.42 : 0.5);
      var tx = clamp(
        o.tx != null ? o.tx : (narrow ? rand(W * 0.32, W * 0.68) : rand(W * 0.22, W * 0.78)),
        W * (narrow ? 0.28 : 0.06), W * (narrow ? 0.72 : 0.94)
      );
      var ty = clamp(
        o.ty != null ? o.ty : rand(H * 0.2, narrow ? H * 0.38 : H * 0.42),
        Math.max(70, tyLo), tyHi
      );
      var sx = clamp(tx + rand(-W * 0.16, W * 0.16), W * 0.06, W * 0.94);
      rockets.push({
        sx: sx, sy: H + 10, tx: tx, ty: ty, x: sx, y: H + 10, px: sx, py: H + 10,
        t: 0, dur: rand(0.76, 1.0) + Math.abs(H + 10 - ty) / H * 0.15,
        curve: rand(-W * 0.026, W * 0.026),
        style: style, palette: palette,
        power: (o.power || 1) * (style === 'willow' ? 0.94 : 1),
        countScale: reduced ? 0.55 : 1,
        auto: !!o.auto
      });
    }

    function emitRandom(opts) {
      var o = opts || {};
      var narrow = W < 640;
      emitRocket({
        tx: narrow ? rand(W * 0.32, W * 0.68) : rand(W * 0.2, W * 0.8),
        ty: narrow ? rand(H * 0.2, H * 0.36) : rand(H * 0.2, H * 0.42),
        style: o.style, power: o.power, auto: !!o.auto
      });
    }

    function addParticle(p) {
      if (particles.length >= maxParticles()) return;
      particles.push(p);
    }

    function explode(r) {
      var x = r.x, y = r.y;
      var pal = r.palette;
      var base = Math.round(clamp(Math.min(W, H) * 0.145, 64, 124) * r.countScale);
      var narrow = W < 640;
      var S = clamp(Math.min(W, H) * (narrow ? 0.41 : 0.43), narrow ? 140 : 150, 320) * r.power;
      var style = r.style;
      var soft = style === 'willow' ? 1.04 : 1.12;

      flashes.push({
        x: x, y: y, age: 0, life: 0.46,
        radius: S * rand(0.62, 0.8),
        color: brighten(pal.main, 0.45),
        alt: pal.alt
      });

      function add(angle, speed, life, color, size, drag, gravity, core, fade, glow) {
        addParticle({
          x: x, y: y, px: x, py: y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          life: life * rand(0.88, 1.12), age: 0,
          r: color[0], g: color[1], b: color[2],
          size: size, drag: drag, gravity: gravity,
          core: !!core, glow: glow == null ? (core || size >= 2.35) : !!glow,
          fade: fade || soft,
          twinkle: Math.random() < 0.2, phase: Math.random() * TAU
        });
      }

      if (style === 'ring') {
        var n = Math.round(base * 0.94);
        for (var i = 0; i < n; i++) {
          var a = (i / n) * TAU + rand(-0.016, 0.016);
          var col = i % 3 === 0 ? pal.alt : pal.main;
          add(a, S * rand(0.95, 1.03), rand(1.75, 2.25), col, rand(2.5, 3.1), 1.28, 58, i % 2 === 0, 1.03, true);
        }
        var n2 = Math.round(base * 0.5);
        for (var j = 0; j < n2; j++) {
          var a2 = (j / n2) * TAU + 0.24;
          add(a2, S * rand(0.43, 0.5), rand(1.35, 1.8), j % 2 ? pal.alt : brighten(pal.alt, 0.38), rand(2.1, 2.6), 1.42, 52, j % 3 === 0, 1.08, true);
        }
        var n3 = Math.round(base * 0.34);
        for (var k = 0; k < n3; k++) {
          add(rand(0, TAU), S * rand(0.1, 0.34), rand(0.95, 1.5), k % 2 ? WHITE : brighten(pal.main, 0.35), rand(2, 2.5), 1.8, 42, true, 1.05, true);
        }
      } else if (style === 'willow') {
        var nw = Math.round(base * 0.98);
        for (var w = 0; w < nw; w++) {
          var aw = rand(0, TAU);
          var cw = pickColor(pal.main, pal.alt, 0.04);
          add(aw, S * rand(0.4, 0.95), rand(2.5, 3.4), cw, rand(2.2, 2.9), 1.42, rand(122, 150), w % 4 === 0, 1.0, w % 3 === 0);
        }
        var nf = Math.round(base * 0.3);
        for (var c = 0; c < nf; c++) {
          add(rand(0, TAU), S * rand(0.08, 0.28), rand(0.9, 1.6), c % 2 ? brighten(pal.alt, 0.3) : WHITE, rand(2, 2.5), 2, 44, true, 1.05, true);
        }
      } else if (style === 'chrysanthemum') {
        var outer = Math.round(base * 0.92);
        for (var q = 0; q < outer; q++) {
          var aq = (q / outer) * TAU + rand(-0.035, 0.035);
          var cq = q % 2 === 0 ? pal.main : (q % 5 === 0 ? WHITE : pal.alt);
          add(aq, S * rand(0.78, 1.02), rand(1.65, 2.25), cq, rand(2.4, 3.0), 1.3, 80, q % 2 === 0, 1.08, q % 2 === 0);
        }
        var innerN = Math.round(base * 0.56);
        for (var q2 = 0; q2 < innerN; q2++) {
          var aq2 = (q2 / innerN) * TAU + rand(-0.06, 0.06);
          var cq2 = q2 % 2 ? pal.alt : brighten(pal.main, 0.4);
          add(aq2, S * rand(0.4, 0.58), rand(1.3, 1.8), cq2, rand(2.1, 2.7), 1.45, 70, q2 % 2 === 0, 1.08, true);
        }
        var coreN = Math.round(base * 0.26);
        for (var s = 0; s < coreN; s++) {
          add(rand(0, TAU), S * rand(0.08, 0.3), rand(0.9, 1.45), s % 2 ? WHITE : pal.alt, rand(1.9, 2.4), 1.95, 42, true, 1.05, true);
        }
      } else {
        var outerP = Math.round(base * 1.04);
        for (var p = 0; p < outerP; p++) {
          var ap = rand(0, TAU);
          var sp = S * (0.28 + 0.72 * Math.sqrt(Math.random())) * rand(0.9, 1.04);
          var cp = pickColor(pal.main, pal.alt, 0.14);
          add(ap, sp, rand(1.5, 2.25), cp, rand(2.1, 2.9), rand(1.22, 1.56), rand(72, 96), Math.random() < 0.44, 1.1, Math.random() < 0.55);
        }
        var coreP = Math.round(base * 0.3);
        for (var s2 = 0; s2 < coreP; s2++) {
          add(rand(0, TAU), S * rand(0.08, 0.3), rand(0.9, 1.5), s2 % 2 ? WHITE : brighten(pal.alt, 0.25), rand(1.9, 2.4), 1.95, 42, true, 1.05, true);
        }
        // a handful of slow glittering stragglers for depth
        for (var g = 0; g < 16; g++) {
          add(rand(0, TAU), S * rand(0.1, 0.22), rand(2.0, 2.8), brighten(pal.main, 0.35), rand(1.7, 2.1), 2.1, 55, false, 1.0, false);
        }
      }

      if (audio.playBurst) audio.playBurst(r.auto ? 0.4 : 0.82);
    }

    function update(dt) {
      for (var i = rockets.length - 1; i >= 0; i--) {
        var r = rockets[i];
        r.t += dt;
        var p = Math.min(r.t / r.dur, 1);
        r.px = r.x; r.py = r.y;
        r.x = r.sx + (r.tx - r.sx) * p + Math.sin(p * Math.PI) * r.curve;
        r.y = r.sy + (r.ty - r.sy) * (1 - Math.pow(1 - p, 2.15));

        // trail sparks
        var trailCount = reduced ? 0 : 3;
        var tc = brighten(r.palette.main, 0.3);
        for (var c = 0; c < trailCount; c++) {
          if (particles.length >= maxParticles()) break;
          particles.push({
            x: r.x + rand(-1.6, 1.6), y: r.y + rand(-1.5, 1.5), px: r.x, py: r.y,
            vx: rand(-20, 20), vy: rand(14, 62),
            life: rand(0.4, 0.8), age: 0,
            r: tc[0], g: tc[1], b: tc[2],
            size: rand(1.7, 2.5), drag: 2, gravity: 52,
            core: c === 0, glow: c === 0, fade: 1.15, twinkle: false, phase: 0
          });
        }

        if (p >= 1) {
          explode(r);
          rockets.splice(i, 1);
        }
      }

      for (var f = flashes.length - 1; f >= 0; f--) {
        flashes[f].age += dt;
        if (flashes[f].age >= flashes[f].life) flashes.splice(f, 1);
      }

      for (var k = particles.length - 1; k >= 0; k--) {
        var pt = particles[k];
        pt.age += dt;
        if (pt.age >= pt.life) {
          particles[k] = particles[particles.length - 1];
          particles.pop();
          continue;
        }
        var damp = Math.exp(-pt.drag * dt);
        pt.vx *= damp;
        pt.vy = pt.vy * damp + pt.gravity * dt;
        pt.px = pt.x; pt.py = pt.y;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
    }

    function draw(now) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      var t = now * 0.001;
      for (var i = 0; i < bgStars.length; i++) {
        var s = bgStars[i];
        var sa = s.a * (0.55 + 0.45 * Math.sin(t * s.speed + s.phase));
        if (sa <= 0.02) continue;
        ctx.fillStyle = 'rgba(255, 240, 222, ' + sa.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, TAU);
        ctx.fill();
      }

      // explosion flashes
      for (var f = 0; f < flashes.length; f++) {
        var fl = flashes[f];
        var fp = fl.age / fl.life;
        var fk = Math.pow(1 - fp, 1.8);
        var fr = fl.radius * (0.3 + 0.7 * easeOutCubic(fp));
        var fg = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fr);
        fg.addColorStop(0, 'rgba(' + fl.color[0] + ',' + fl.color[1] + ',' + fl.color[2] + ',' + (0.72 * fk).toFixed(3) + ')');
        fg.addColorStop(0.32, 'rgba(' + fl.alt[0] + ',' + fl.alt[1] + ',' + fl.alt[2] + ',' + (0.3 * fk).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(' + fl.alt[0] + ',' + fl.alt[1] + ',' + fl.alt[2] + ',0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fr, 0, TAU);
        ctx.fill();
      }

      // rockets
      for (var r = 0; r < rockets.length; r++) {
        var rk = rockets[r];
        var rc = brighten(rk.palette.main, 0.45);
        ctx.strokeStyle = 'rgba(' + rc[0] + ',' + rc[1] + ',' + rc[2] + ',.2)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(rk.px, rk.py);
        ctx.lineTo(rk.x, rk.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(' + rc[0] + ',' + rc[1] + ',' + rc[2] + ',.95)';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(rk.px, rk.py);
        ctx.lineTo(rk.x, rk.y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 250, 240, 1)';
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2.7, 0, TAU);
        ctx.fill();
      }

      // particles
      for (var p = 0; p < particles.length; p++) {
        var pt = particles[p];
        var k = 1 - pt.age / pt.life;
        var alpha = Math.pow(k, pt.fade) * 0.98;
        if (pt.twinkle) alpha *= 0.72 + 0.28 * Math.sin(pt.age * 22 + pt.phase);
        if (alpha <= 0.012) continue;

        var tail = 0.052;
        var tx = pt.x - pt.vx * tail;
        var ty = pt.y - pt.vy * tail;
        var width = Math.max(0.9, pt.size * (0.42 + 0.58 * k));
        var colorStr = pt.r + ',' + pt.g + ',' + pt.b;

        if (pt.glow) {
          ctx.strokeStyle = 'rgba(' + colorStr + ',' + (alpha * 0.2).toFixed(3) + ')';
          ctx.lineWidth = width * 3.2;
          ctx.beginPath();
          ctx.moveTo(tx - pt.vx * tail * 0.5, ty - pt.vy * tail * 0.5);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(' + colorStr + ',' + alpha.toFixed(3) + ')';
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();

        if (pt.core) {
          ctx.fillStyle = 'rgba(255, 250, 240, ' + (alpha * 0.9).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(0.7, pt.size * 0.42), 0, TAU);
          ctx.fill();
        }
      }
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min((now - lastT) / 1000, 0.05);
      if (dt < 0) dt = 0.016;
      lastT = now;
      update(dt);
      draw(now);
      rafId = window.requestAnimationFrame(frame);
    }

    function start() {
      if (running) return;
      if (!W || !H) resize();
      running = true;
      lastT = performance.now();
      rafId = window.requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      clearAutoTimers();
    }
    function clearAutoTimers() {
      autoTimers.forEach(function (id) { window.clearTimeout(id); });
      autoTimers = [];
    }
    function scheduleAuto() {
      clearAutoTimers();
      if (reduced) return;
      autoTimers.push(window.setTimeout(function () {
        if (visible) emitRandom({ auto: true, power: 0.86 });
      }, 480));
      autoTimers.push(window.setTimeout(function () {
        if (visible) emitRandom({ auto: true, power: 0.92 });
      }, 2250));
    }

    function launchSalute(count) {
      if (hintEl) hintEl.classList.add('is-hidden');
      var n = count || 3;
      var narrow = W < 640;
      for (var i = 0; i < n; i++) {
        (function (i) {
          var id = window.setTimeout(function () {
            if (!visible) return;
            var k = (i + 0.5) / n;
            emitRandom({
              tx: narrow
                ? W * (0.33 + 0.34 * k) + rand(-W * 0.025, W * 0.025)
                : W * (0.2 + 0.6 * k) + rand(-W * 0.06, W * 0.06),
              ty: narrow ? H * rand(0.21, 0.33) : H * rand(0.16, 0.34),
              power: i === n - 1 ? 1.08 : rand(0.94, 1.04),
              auto: false
            });
          }, i * 360 + 60);
          saluteTimers.push(id);
        })(i);
      }
    }

    function salute(count) {
      if (!visible) { pendingSalute = Math.max(pendingSalute, count || 3); return; }
      launchSalute(count || 3);
    }

    function updateMessage(n) {
      var cfg = (CONFIG.fireworks && CONFIG.fireworks.messages) || [];
      var zeroText = (CONFIG.fireworks && CONFIG.fireworks.zero) || '';
      var found = null, foundIndex = -1;
      for (var i = 0; i < cfg.length; i++) {
        if (n >= cfg[i].at) { found = cfg[i]; foundIndex = i; }
      }
      if (!found) {
        if (msgIndex === -1) return;
        msgIndex = -1;
        msgEl.textContent = zeroText;
        msgEl.classList.remove('is-final');
        return;
      }
      if (foundIndex === msgIndex) return;
      msgIndex = foundIndex;
      window.clearTimeout(msgTimer);
      var apply = function () {
        msgEl.textContent = found.text || '';
        msgEl.classList.toggle('is-final', !!found.final);
        msgEl.classList.remove('is-swapping');
      };
      if (reduced) {
        apply();
      } else {
        msgEl.classList.add('is-swapping');
        msgTimer = window.setTimeout(apply, 200);
      }
      if (found.final) {
        window.setTimeout(function () { launchSalute(3); }, 420);
      }
    }

    function userLaunch(x, y) {
      if (!W || !H) resize();
      if (!running) start();
      var narrow = W < 640;
      emitRocket({
        tx: x != null ? (narrow ? clamp(x, W * 0.3, W * 0.7) : x) : (narrow ? rand(W * 0.34, W * 0.66) : rand(W * 0.26, W * 0.74)),
        ty: y != null
          ? clamp(y, Math.max(70, H * (narrow ? 0.17 : 0.11)), H * (narrow ? 0.42 : 0.52))
          : rand(narrow ? H * 0.2 : H * 0.15, narrow ? H * 0.36 : H * 0.38),
        power: rand(0.95, 1.12),
        auto: false
      });
      userCount += 1;
      countEl.textContent = pad2(userCount);
      countEl.classList.remove('is-pop');
      void countEl.offsetWidth;
      countEl.classList.add('is-pop');
      if (hintEl) hintEl.classList.add('is-hidden');
      updateMessage(userCount);

      // A few golden flecks around the touch point for a tactile feel
      if (x != null && y != null) {
        var rect = section.getBoundingClientRect();
        microBurst(rect.left + x, rect.top + y, 5, { power: 0.55, colors: ['#ffe2b5', '#ffc58f', '#ffd9a2'] });
      }
    }

    section.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('button, a')) return;
      var rect = section.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
      userLaunch(x, y);
    });

    if (launchBtn) {
      launchBtn.addEventListener('click', function () {
        if (W < 640) userLaunch(rand(W * 0.34, W * 0.66), rand(H * 0.22, H * 0.34));
        else userLaunch(rand(W * 0.26, W * 0.74), rand(H * 0.16, H * 0.38));
      });
    }

    function onResize() {
      resize();
      if (visible) {
        if (!running) start();
      }
    }
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(onResize, 150);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        var was = visible;
        visible = entries[0].isIntersecting;
        if (visible) {
          if (!W || !H) resize();
          if (!running) start();
          if (pendingSalute > 0) {
            var n = pendingSalute;
            pendingSalute = 0;
            launchSalute(n);
          } else if (!was) {
            scheduleAuto();
          }
        } else {
          stop();
        }
      }, { threshold: 0.28 }).observe(section);
    } else {
      visible = true;
      resize();
      start();
      scheduleAuto();
    }

    if (msgEl) msgEl.textContent = (CONFIG.fireworks && CONFIG.fireworks.zero) || '轻轻点一下夜空，让今晚亮起来。';
    resize();

    return {
      salute: salute,
      launchAt: function (x, y) { userLaunch(x, y); },
      getCount: function () { return userCount; },
      getStats: function () { return { rockets: rockets.length, particles: particles.length, flashes: flashes.length, running: running, visible: visible }; }
    };
  }

  /* ======================================================================
     Letter — populate + open seal
     ====================================================================== */
  function initLetter() {
    var L = (CONFIG.letter || {});
    var sheet = $('#letterSheet');
    var body = $('#letterBody');
    var overlay = $('#sealOverlay');
    var btn = $('#openLetter');
    if (!sheet || !btn) return;
    var opened = false;

    var setText = function (sel, val) { var el = $(sel); if (el) el.textContent = val == null ? '' : val; };
    setText('#letterTo', L.to || '');
    setText('#letterDate', L.date || '');
    setText('#letterGreeting', L.greeting || '');
    setText('#letterClosing', L.closing || '');
    setText('#letterPs', L.ps || '');
    setText('#letterSignSmall', L.signSmall || '');
    setText('#letterSignName', L.signName || '');

    var wrap = $('#letterParagraphs');
    if (wrap) {
      wrap.innerHTML = '';
      (L.paragraphs || []).forEach(function (text) {
        var p = document.createElement('p');
        p.className = 'para';
        p.textContent = text;
        wrap.appendChild(p);
      });
    }
    function open() {
      if (opened) return;
      opened = true;
      sheet.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      if (overlay) {
        overlay.setAttribute('aria-hidden', 'true');
        overlay.style.pointerEvents = 'none';
      }
      var r = btn.getBoundingClientRect();
      microBurst(r.left + r.width / 2, r.top + r.height / 2, 20, { power: 1.15, colors: ['#ffd8b0', '#ffb48c', '#ff8f9f', '#fff2dc'] });
      if (audio.isEnabled && audio.isEnabled()) {
        audio.playChime(72, 0.055);
        window.setTimeout(function () { audio.playChime(77, 0.045); }, 180);
        window.setTimeout(function () { audio.playChime(81, 0.04); }, 360);
      }
    }

    btn.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    if (overlay) overlay.addEventListener('click', function () { open(); });
  }

  /* ======================================================================
     White noise: header, progress, chapter spy, sound toggle, replay
     ====================================================================== */
  function initChrome(fireworks) {
    var header = $('#siteHeader');
    var bar = $('#scrollProgressBar');
    var paper = $('#paper');
    var fwSection = $('#fireworks');
    var railLinks = $$('.chapter-rail a');
    var navLinks = $$('.main-nav a');
    var sectionIds = ['cover', 'prologue', 'orbit', 'wishes', 'fireworks', 'letter'];
    var sections = sectionIds.map(function (id) { return document.getElementById(id); }).filter(Boolean);
    var lastActive = '';
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      var max = Math.max(1, docH - vh);
      if (bar) bar.style.transform = 'scaleX(' + clamp(y / max, 0, 1).toFixed(4) + ')';
      if (header) header.classList.toggle('is-scrolled', y > 26);

      if (paper) {
        var paperTop = paper.getBoundingClientRect().top;
        document.body.classList.toggle('is-paper', paperTop < 92);
      }

      var probe = vh * 0.46;
      var active = 'cover';
      for (var i = 0; i < sections.length; i++) {
        var r = sections[i].getBoundingClientRect();
        if (r.top <= probe && r.bottom > probe) { active = sections[i].id; break; }
      }
      if (y + vh >= docH - 4) active = 'letter';

      if (active !== lastActive) {
        lastActive = active;
        railLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-rail') === active); });
        navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-nav') === active); });
      }
    }
    function requestTick() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', requestTick);
    window.addEventListener('load', requestTick);
    update();

    /* Catch-the-light button */
    var catchBtn = $('#catchLight');
    if (catchBtn) {
      catchBtn.addEventListener('click', function () {
        var r = catchBtn.getBoundingClientRect();
        microBurst(r.left + r.width * 0.55, r.top + r.height * 0.5, 18, { power: 1.1 });
        if (audio.isEnabled && audio.isEnabled()) audio.playChime(77, 0.045);
      });
    }

    /* Sound toggle */
    var soundBtn = $('#soundToggle');
    if (soundBtn) {
      var label = $('.sound-label', soundBtn);
      if (!audio.supported) {
        soundBtn.disabled = true;
        soundBtn.setAttribute('aria-label', '当前浏览器暂不支持环境声音');
        if (label) label.textContent = '无声音';
      } else {
        soundBtn.addEventListener('click', function () {
          var on = audio.toggle();
          soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
          soundBtn.setAttribute('aria-label', on ? '关闭环境声音' : '开启环境声音');
          if (label) label.textContent = on ? '声音 · 开' : '声音';
        });
        // Sound restored after a reload (see audio.js) — keep the header button in sync.
        window.addEventListener('firstlight:soundchange', function (e) {
          var on = !!(e && e.detail && e.detail.on);
          soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
          soundBtn.setAttribute('aria-label', on ? '关闭环境声音' : '开启环境声音');
          if (label) label.textContent = on ? '声音 · 开' : '声音';
        });
      }
    }

    /* Replay fireworks from the letter */
    var replay = $('#replayFireworks');
    if (replay && fwSection) {
      replay.addEventListener('click', function (e) {
        e.preventDefault();
        fireworks.salute(3);
        if (reduceMotion) {
          fwSection.scrollIntoView({ behavior: 'auto', block: 'start' });
        } else {
          var top = fwSection.getBoundingClientRect().top + (window.pageYOffset || 0);
          window.scrollTo({ top: top, behavior: 'smooth' });
        }
      });
    }
  }

  /* ======================================================================
     Subtle hero parallax (desktop / fine pointer only)
     ====================================================================== */
  function initHeroParallax() {
    if (reduceMotion) return;
    if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
    var hero = $('#cover');
    var visual = $('.hero-visual', hero);
    if (!hero || !visual) return;
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = null, settleFrames = 0;

    function loop() {
      cx += (tx - cx) * 0.075;
      cy += (ty - cy) * 0.075;
      if (Math.abs(tx - cx) < 0.02 && Math.abs(ty - cy) < 0.02) {
        cx = tx; cy = ty; settleFrames += 1;
      } else {
        settleFrames = 0;
      }
      if (cx === 0 && cy === 0 && tx === 0 && ty === 0) {
        visual.style.transform = '';
      } else {
        visual.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0)';
      }
      if (settleFrames > 3) {
        raf = null;
        settleFrames = 0;
        return;
      }
      raf = window.requestAnimationFrame(loop);
    }
    function kick() {
      if (raf === null) {
        settleFrames = 0;
        raf = window.requestAnimationFrame(loop);
      }
    }
    hero.addEventListener('pointermove', function (e) {
      if (window.innerWidth <= 900) return;
      var r = hero.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - 0.5;
      var ny = (e.clientY - r.top) / r.height - 0.5;
      tx = clamp(nx * 16, -10, 10);
      ty = clamp(ny * 14, -9, 9);
      kick();
    });
    hero.addEventListener('pointerleave', function () {
      tx = 0; ty = 0;
      kick();
    });
  }

  /* ======================================================================
     Scroll reveal
     ====================================================================== */
  function initReveal() {
    var els = $$('.reveal');
    if (!els.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ======================================================================
     Boot
     ====================================================================== */
  function boot() {
    initGate();
    initCountdown();
    initOrbit();
    initWishes();
    initLetter();
    initSky();
    var fireworks = initFireworks();
    initChrome(fireworks);
    initHeroParallax();
    initReveal();

    // A small public handle for debugging / future customization.
    window.FirstLight = {
      config: CONFIG,
      fireworks: fireworks,
      audio: audio,
      microBurst: microBurst
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
