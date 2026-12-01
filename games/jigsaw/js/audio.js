// Lightweight Web Audio SFX manager for Jigsaw Puzzle.
(function (global) {
  'use strict';

  const STORAGE_KEY = 'ilbbang_jigsaw_sound';
  const FILES = {
    snap: 'assets/sfx/snap.wav',
    miss: 'assets/sfx/miss.wav',
    complete: 'assets/sfx/complete.wav',
    split: 'assets/sfx/jigsaw_split.wav',
    button: 'assets/sfx/button.wav'
  };

  let ctx = null;
  let enabled = true;
  const buffers = Object.create(null);
  let loadStarted = false;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === '0' || saved === 'false') enabled = false;
  } catch (_) {}

  function ensureContext() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    if (!loadStarted && ctx) {
      loadStarted = true;
      preloadAll();
    }
    return ctx;
  }

  function preloadAll() {
    Object.keys(FILES).forEach(function (key) {
      fetch(FILES[key])
        .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
        .then(function (ab) {
          if (!ab || !ctx) return null;
          return ctx.decodeAudioData(ab);
        })
        .then(function (buf) {
          if (buf) buffers[key] = buf;
        })
        .catch(function () {});
    });
  }

  function playBuffer(key, volume) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac) return;
    const buf = buffers[key];
    if (!buf) return;
    try {
      const src = ac.createBufferSource();
      const gain = ac.createGain();
      src.buffer = buf;
      gain.gain.value = volume == null ? 1 : volume;
      src.connect(gain);
      gain.connect(ac.destination);
      src.start(0);
    } catch (_) {}
  }

  // Soft wooden countdown tick synthesized with Web Audio.
  function playTick(remaining) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const urgent = remaining <= 5;
      osc.type = urgent ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(urgent ? 720 : 520, now);
      osc.frequency.exponentialRampToValueAtTime(urgent ? 480 : 360, now + 0.06);
      gain.gain.setValueAtTime(urgent ? 0.14 : 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch (_) {}
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(val) {
    enabled = !!val;
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    } catch (_) {}
  }

  function unlock() {
    ensureContext();
  }

  global.JigsawAudio = {
    unlock: unlock,
    isEnabled: isEnabled,
    setEnabled: setEnabled,
    playSnap: function () { playBuffer('snap', 1.0); },
    playMiss: function () { playBuffer('miss', 0.85); },
    playComplete: function () { playBuffer('complete', 0.95); },
    playSplit: function () { playBuffer('split', 0.85); },
    playButton: function () { playBuffer('button', 0.65); },
    playTick: playTick
  };
})(window);
