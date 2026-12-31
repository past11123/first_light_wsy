/* ==========================================================================
   第一束光 · 环境声音
   A tiny generative soundscape built with the Web Audio API:
   warm pads, sparse chimes and soft firework bursts. No audio files needed.
   ========================================================================== */

(function () {
  'use strict';

  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    window.FirstLightAudio = {
      supported: false,
      toggle: function () { return false; },
      enable: function () { return false; },
      disable: function () {},
      isEnabled: function () { return false; },
      playBurst: function () {},
      playChime: function () {}
    };
    return;
  }

  var ctx = null;
  var master = null;
  var reverbSend = null;
  var padFilter = null;
  var padGain = null;
  var noiseBuffer = null;
  var enabled = false;
  var padTimer = null;
  var chimeTimer = null;
  var suspendTimer = null;
  var chordIndex = 0;
  var lastBurstAt = 0;

  /* ---- Background music: an actual audio file (config.music) ---- */
  var SOUND_KEY = 'firstlight.sound';
  var GATE_KEY = 'firstlight.gate.ok';
  var musicEl = null;
  var musicCfg;
  var musicFade = 0;
  var musicTargetVol = 0.9;
  var musicWanted = false;
  var musicGestureBound = false;

  // Fmaj9 · Dm9 · Bbmaj7 · C6/9 — warm, slow, a little bittersweet
  var CHORDS = [
    [53, 57, 60, 64, 67],
    [50, 53, 57, 60, 64],
    [46, 50, 53, 57, 60],
    [48, 52, 55, 57, 62]
  ];
  // F major pentatonic across two octaves
  var SCALE = [65, 67, 69, 72, 74, 77, 79, 81, 84];

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function makeImpulse(seconds, decay) {
    var rate = ctx.sampleRate;
    var length = Math.floor(rate * seconds);
    var buffer = ctx.createBuffer(2, length, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);
      for (var i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  function makeNoise(seconds) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function ensureContext() {
    if (ctx) return true;
    try {
      ctx = new AudioCtx();

      master = ctx.createGain();
      master.gain.value = 0.0001;

      if (ctx.createDynamicsCompressor) {
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20;
        comp.knee.value = 24;
        comp.ratio.value = 3;
        comp.attack.value = 0.012;
        comp.release.value = 0.3;
        master.connect(comp);
        comp.connect(ctx.destination);
      } else {
        master.connect(ctx.destination);
      }

      // Lush generated reverb
      var convolver = ctx.createConvolver();
      convolver.buffer = makeImpulse(3.6, 2.6);
      var wet = ctx.createGain();
      wet.gain.value = 0.9;
      convolver.connect(wet);
      wet.connect(master);

      reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.65;
      reverbSend.connect(convolver);

      // Pad bus: warm, low-passed
      padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 760;
      padFilter.Q.value = 0.6;
      padGain = ctx.createGain();
      padGain.gain.value = 0.9;
      padFilter.connect(padGain);
      padGain.connect(master);
      padGain.connect(reverbSend);

      noiseBuffer = makeNoise(1.1);
      return true;
    } catch (err) {
      ctx = null;
      return false;
    }
  }

  function playChord() {
    if (!ctx || !padFilter) return;
    var chord = CHORDS[chordIndex % CHORDS.length];
    chordIndex += 1;
    var now = ctx.currentTime;
    var dur = 8.6;

    chord.forEach(function (note, i) {
      var osc = ctx.createOscillator();
      var osc2 = ctx.createOscillator();
      var gain = ctx.createGain();
      var peak = 0.052 - i * 0.005;

      osc.type = i < 2 ? 'sine' : 'triangle';
      osc.frequency.value = midiToFreq(note);
      osc2.type = 'sine';
      osc2.frequency.value = midiToFreq(note) * (1 + (i % 2 === 0 ? -0.0018 : 0.0018));

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 2.4);
      gain.gain.setValueAtTime(peak, now + 5.9);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 2.2);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(padFilter);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + dur + 2.4);
      osc2.stop(now + dur + 2.4);

      osc.onended = function () {
        try { gain.disconnect(); osc.disconnect(); osc2.disconnect(); } catch (e) {}
      };
    });
  }

  function playChime(note, volume) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    var now = ctx.currentTime;
    var m = typeof note === 'number' ? note : SCALE[Math.floor(Math.random() * SCALE.length)];
    var vol = typeof volume === 'number' ? volume : 0.05;

    var osc = ctx.createOscillator();
    var overtone = ctx.createOscillator();
    var gain = ctx.createGain();
    var overtoneGain = ctx.createGain();
    var panner = null;

    osc.type = 'sine';
    osc.frequency.value = midiToFreq(m);
    overtone.type = 'sine';
    overtone.frequency.value = midiToFreq(m) * 2.004;
    overtoneGain.gain.value = 0.18;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);

    if (ctx.createStereoPanner) {
      panner = ctx.createStereoPanner();
      panner.pan.value = Math.random() * 1.4 - 0.7;
      gain.connect(panner);
      panner.connect(master);
      panner.connect(reverbSend);
    } else {
      gain.connect(master);
      gain.connect(reverbSend);
    }

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 3.6);
    overtone.stop(now + 3.6);
    osc.onended = function () {
      try { gain.disconnect(); osc.disconnect(); overtone.disconnect(); if (panner) panner.disconnect(); } catch (e) {}
    };
  }

  function scheduleChime() {
    window.clearTimeout(chimeTimer);
    if (!enabled) return;
    var wait = 3600 + Math.random() * 4200;
    chimeTimer = window.setTimeout(function () {
      if (!enabled) return;
      if (document.hidden) {
        scheduleChime();
        return;
      }
      if (Math.random() < 0.82) playChime();
      scheduleChime();
    }, wait);
  }

  function playBurst(strength) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    var now = ctx.currentTime;
    if (now - lastBurstAt < 0.075) return;
    lastBurstAt = now;

    var level = typeof strength === 'number' ? strength : 0.9;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 760 + Math.random() * 900;
    filter.Q.value = 0.65;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.115 * level, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    gain.connect(reverbSend);
    src.start(now, Math.random() * 0.3);
    src.stop(now + 0.6);

    // Low, soft thump
    var thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(94, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    var thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.16 * level, now + 0.015);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    thump.connect(thumpGain);
    thumpGain.connect(master);
    thump.start(now);
    thump.stop(now + 0.4);
  }

  /* ---------- Background music ---------- */

  function readMusicCfg() {
    var c = window.LOVE_CONFIG && window.LOVE_CONFIG.music;
    if (!c || c.enabled === false || !c.src) return null;
    return c;
  }

  function ensureMusic() {
    if (musicEl) return musicEl;
    if (musicCfg === undefined) musicCfg = readMusicCfg();
    if (!musicCfg) return null;
    try {
      var el = new Audio();
      el.preload = 'auto';
      el.src = musicCfg.src;
      el.loop = true;
      el.volume = 0;
      musicTargetVol = Math.max(0, Math.min(1, typeof musicCfg.volume === 'number' ? musicCfg.volume : 0.9));
      el.addEventListener('error', function () { musicEl = null; });
      musicEl = el;
    } catch (e) {
      musicEl = null;
    }
    return musicEl;
  }

  function fadeMusic(to, ms, done) {
    if (!musicEl) return;
    window.cancelAnimationFrame(musicFade);
    var from = musicEl.volume;
    var start = 0;
    function step(ts) {
      if (!musicEl) return;
      if (!start) start = ts;
      var k = Math.min(1, (ts - start) / ms);
      try { musicEl.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch (e) {}
      if (k < 1) {
        musicFade = window.requestAnimationFrame(step);
      } else if (done) {
        done();
      }
    }
    if (!ms) {
      try { musicEl.volume = to; } catch (e) {}
      if (done) done();
      return;
    }
    musicFade = window.requestAnimationFrame(step);
  }

  function retryMusicOnGesture() {
    if (musicGestureBound) return;
    musicGestureBound = true;
    function fire() {
      window.removeEventListener('pointerdown', fire, true);
      window.removeEventListener('touchstart', fire, true);
      window.removeEventListener('keydown', fire, true);
      musicGestureBound = false;
      if (enabled && musicWanted && musicEl && musicEl.paused) {
        try {
          var p = musicEl.play();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {}
        fadeMusic(musicTargetVol, 1200);
      }
    }
    window.addEventListener('pointerdown', fire, true);
    window.addEventListener('touchstart', fire, { capture: true, passive: true });
    window.addEventListener('keydown', fire, true);
  }

  function playMusic() {
    if (!ensureMusic()) return false;
    musicWanted = true;
    try { if (musicEl.ended) musicEl.currentTime = 0; } catch (e) {}
    var p = null;
    try { p = musicEl.play(); } catch (e) {}
    if (p && p.catch) {
      p.catch(function () { retryMusicOnGesture(); });
    }
    fadeMusic(musicTargetVol, 1800);
    return true;
  }

  function pauseMusic() {
    musicWanted = false;
    if (!musicEl) return;
    fadeMusic(0, 500, function () {
      if (!musicWanted && musicEl) {
        try { musicEl.pause(); } catch (e) {}
      }
    });
  }

  function rememberSound(on) {
    try {
      if (on) window.sessionStorage.setItem(SOUND_KEY, '1');
      else window.sessionStorage.removeItem(SOUND_KEY);
    } catch (e) {}
  }

  function enable() {
    if (!ensureContext()) return false;
    window.clearTimeout(suspendTimer);
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    enabled = true;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
    master.gain.exponentialRampToValueAtTime(0.6, now + 1.3);

    var hasMusic = !!ensureMusic();
    var withPad = !hasMusic || !!(musicCfg && musicCfg.ambientPad);
    window.clearInterval(padTimer);
    if (withPad) {
      chordIndex = 0;
      playChord();
      padTimer = window.setInterval(function () {
        if (enabled && !document.hidden) playChord();
      }, 8200);
    }
    if (hasMusic) playMusic();

    scheduleChime();
    window.setTimeout(function () { if (enabled) playChime(SCALE[2], 0.04); }, 450);
    rememberSound(true);
    return true;
  }

  function disable() {
    enabled = false;
    window.clearInterval(padTimer);
    window.clearTimeout(chimeTimer);
    pauseMusic();
    rememberSound(false);
    if (ctx && master) {
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      window.clearTimeout(suspendTimer);
      suspendTimer = window.setTimeout(function () {
        if (!enabled && ctx && ctx.state === 'running') {
          ctx.suspend().catch(function () {});
        }
      }, 700);
    }
  }

  function toggle() {
    if (enabled) {
      disable();
      return false;
    }
    return enable();
  }

  document.addEventListener('visibilitychange', function () {
    if (musicEl) {
      if (document.hidden) {
        try { musicEl.pause(); } catch (e) {}
      } else if (enabled && musicWanted) {
        try {
          var p = musicEl.play();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {}
      }
    }
    if (!ctx || !enabled) return;
    if (document.hidden) {
      window.clearInterval(padTimer);
    } else if (!musicEl || !!(musicCfg && musicCfg.ambientPad)) {
      window.clearInterval(padTimer);
      padTimer = window.setInterval(function () {
        if (enabled && !document.hidden) playChord();
      }, 8200);
    }
  });

  /* If sound was on before a reload (same tab), bring it back on the first gesture. */
  (function restoreSound() {
    var on = false, unlocked = false;
    try {
      on = window.sessionStorage.getItem(SOUND_KEY) === '1';
      unlocked = window.sessionStorage.getItem(GATE_KEY) === '1';
    } catch (e) {}
    if (!on || !unlocked) return;
    var fired = false;
    function fire() {
      if (fired) return;
      fired = true;
      window.removeEventListener('pointerdown', fire, true);
      window.removeEventListener('touchstart', fire, true);
      window.removeEventListener('keydown', fire, true);
      if (enable()) {
        try {
          window.dispatchEvent(new CustomEvent('firstlight:soundchange', { detail: { on: true } }));
        } catch (e) {}
      }
    }
    window.addEventListener('pointerdown', fire, true);
    window.addEventListener('touchstart', fire, { capture: true, passive: true });
    window.addEventListener('keydown', fire, true);
  })();

  // Start loading the audio file right away so it is ready when the gate opens.
  ensureMusic();

  window.FirstLightAudio = {
    supported: true,
    toggle: toggle,
    enable: enable,
    disable: disable,
    isEnabled: function () { return enabled; },
    playBurst: playBurst,
    playChime: playChime
  };
})();
