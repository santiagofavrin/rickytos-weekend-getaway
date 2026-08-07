(function () {
  'use strict';

  var STORAGE_KEY = 'rickyto-finde-muted';
  var MASTER_GAIN = 0.45;

  var ctx = null;
  var master = null;
  var noiseBuffer = null;

  var muted = false;
  try {
    muted = window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch (e) {
    muted = false;
  }

  function persistMuted() {
    try {
      window.localStorage.setItem(STORAGE_KEY, muted ? 'true' : 'false');
    } catch (e) {
      // localStorage may be unavailable (private mode); ignore.
    }
  }

  function buildNoiseBuffer() {
    // ~1s of white noise, reused across all noise-based sounds.
    var len = Math.floor(ctx.sampleRate * 1.0);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function unlock() {
    try {
      if (!ctx) {
        var Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) {
          return;
        }
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = MASTER_GAIN;
        master.connect(ctx.destination);
        noiseBuffer = buildNoiseBuffer();
      }
      if (ctx.state === 'suspended' && ctx.resume) {
        ctx.resume();
      }
    } catch (e) {
      // If anything fails, audio simply stays silent.
    }
  }

  function ready() {
    return !!ctx && !muted && ctx.state === 'running';
  }

  function now() {
    return ctx.currentTime;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // Create an oscillator with a simple attack/decay gain envelope.
  function tone(opts) {
    var t = opts.start;
    var osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.freqEnd != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), t + opts.dur);
    }

    var g = ctx.createGain();
    var peak = opts.gain != null ? opts.gain : 0.3;
    var attack = opts.attack != null ? opts.attack : 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);

    osc.connect(g);
    g.connect(opts.dest || master);
    osc.start(t);
    osc.stop(t + opts.dur + 0.02);
    return osc;
  }

  // Create a noise source routed through an optional filter, with a gain envelope.
  function noise(opts) {
    var t = opts.start;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    var node = src;
    if (opts.filterType) {
      var filt = ctx.createBiquadFilter();
      filt.type = opts.filterType;
      filt.frequency.setValueAtTime(opts.freq, t);
      if (opts.freqEnd != null) {
        filt.frequency.linearRampToValueAtTime(opts.freqEnd, t + opts.dur);
      }
      if (opts.q != null) {
        filt.Q.value = opts.q;
      }
      node.connect(filt);
      node = filt;
    }

    var g = ctx.createGain();
    var peak = opts.gain != null ? opts.gain : 0.2;
    var attack = opts.attack != null ? opts.attack : 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);

    node.connect(g);
    g.connect(opts.dest || master);
    src.start(t);
    src.stop(t + opts.dur + 0.02);
    return src;
  }

  var sounds = {
    tap: function () {
      var t = now();
      tone({ start: t, type: 'triangle', freq: 660, freqEnd: 440, dur: 0.06, gain: 0.3, attack: 0.004 });
    },

    chomp: function () {
      var t = now();
      var v = rand(0.96, 1.04);
      // Two quick low thumps.
      tone({ start: t, type: 'sine', freq: 150 * v, freqEnd: 70 * v, dur: 0.1, gain: 0.4 });
      tone({ start: t + 0.12, type: 'sine', freq: 140 * v, freqEnd: 65 * v, dur: 0.11, gain: 0.4 });
      // A bit of crunch.
      noise({ start: t, filterType: 'lowpass', freq: 900, dur: 0.09, gain: 0.18 });
      noise({ start: t + 0.12, filterType: 'lowpass', freq: 800, dur: 0.1, gain: 0.18 });
    },

    wrong: function () {
      var t = now();
      tone({ start: t, type: 'triangle', freq: 300, dur: 0.12, gain: 0.25 });
      tone({ start: t + 0.13, type: 'triangle', freq: 220, dur: 0.13, gain: 0.25 });
    },

    walk: function () {
      var t = now();
      var v = rand(0.9, 1.1);
      tone({ start: t, type: 'sine', freq: 220 * v, freqEnd: 120 * v, dur: 0.04, gain: 0.12, attack: 0.003 });
      noise({ start: t, filterType: 'lowpass', freq: 500, dur: 0.03, gain: 0.06 });
    },

    pee: function () {
      var t = now();
      noise({ start: t, filterType: 'bandpass', freq: 2600, freqEnd: 3200, q: 6, dur: 0.7, gain: 0.12, attack: 0.05 });
    },

    poo: function () {
      var t = now();
      var v = rand(0.95, 1.05);
      tone({ start: t, type: 'sine', freq: 400 * v, freqEnd: 70 * v, dur: 0.28, gain: 0.35 });
      noise({ start: t + 0.18, filterType: 'lowpass', freq: 600, dur: 0.08, gain: 0.12 });
    },

    clean: function () {
      var t = now();
      noise({ start: t, filterType: 'bandpass', freq: 700, freqEnd: 4000, q: 4, dur: 0.35, gain: 0.16, attack: 0.03 });
    },

    talk: function () {
      var t = now();
      var count = 3 + Math.floor(Math.random() * 2);
      for (var i = 0; i < count; i++) {
        var f = rand(500, 950);
        tone({
          start: t + i * 0.1,
          type: 'square',
          freq: f,
          dur: 0.07,
          gain: 0.12,
          attack: 0.004
        });
      }
    },

    countdown: function () {
      var t = now();
      tone({ start: t, type: 'square', freq: 520, dur: 0.12, gain: 0.28 });
    },

    go: function () {
      var t = now();
      tone({ start: t, type: 'square', freq: 880, freqEnd: 990, dur: 0.2, gain: 0.32 });
    },

    win: function () {
      var t = now();
      var notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      for (var i = 0; i < notes.length; i++) {
        tone({
          start: t + i * 0.14,
          type: 'triangle',
          freq: notes[i],
          dur: 0.22,
          gain: 0.3,
          attack: 0.006
        });
      }
    },

    record: function () {
      var t = now();
      var notes = [523.25, 659.25, 783.99, 987.77, 1318.51]; // C5 E5 G5 B5 E6
      for (var i = 0; i < notes.length; i++) {
        tone({
          start: t + i * 0.15,
          type: 'triangle',
          freq: notes[i],
          dur: 0.28,
          gain: 0.32,
          attack: 0.006
        });
      }
      // Sparkle on top.
      var sT = t + notes.length * 0.15;
      var sparkle = [1567.98, 2093.0, 2637.02];
      for (var j = 0; j < sparkle.length; j++) {
        tone({
          start: sT + j * 0.07,
          type: 'sine',
          freq: sparkle[j],
          dur: 0.18,
          gain: 0.16,
          attack: 0.004
        });
      }
    }
  };

  function play(name) {
    if (!ready()) {
      return;
    }
    var fn = sounds[name];
    if (!fn) {
      return;
    }
    try {
      fn();
    } catch (e) {
      // Never throw from play().
    }
  }

  function setMuted(value) {
    muted = !!value;
    persistMuted();
  }

  function isMuted() {
    return muted;
  }

  window.GameAudio = {
    unlock: unlock,
    play: play,
    setMuted: setMuted,
    isMuted: isMuted
  };
})();
