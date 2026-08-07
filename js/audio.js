(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // GameAudio — soft, organic, warm audio for Rickyto's Weekend Getaway.
  // No 8-bit, no bitcrush, no harsh square/saw leads: only sine/triangle
  // oscillators and filtered noise with rounded envelopes.
  //
  // Graph:
  //   master (0.9) -> destination
  //     |-- musicBus (0.5) ................... music + ambience, sits under SFX
  //     |     |-- musicLP (lowpass 1800Hz) -> musicBus (dry)
  //     |     |     |-- padLayer / bassLayer / pluckLayer
  //     |     |-- musicLP -> delay(0.28s, fb 0.25) -> wet(0.18) -> musicBus
  //     |     |-- wind: looped noise -> wobbled lowpass -> gain (with LFOs)
  //     |     \-- birds: chirp phrases -> StereoPanner (guarded) -> musicBus
  //     \-- sfxBus (0.5)
  //           \-- all SFX (win/record also send into the music delay)
  //
  // Music: ~76 BPM, endless loop, C major feel.
  //   Cmaj7 -> Am7 -> Fmaj7 -> Gadd9, 2 bars (8 beats) each.
  // ---------------------------------------------------------------------------

  var MUTED_KEY = ['rickyto', 'finde', 'muted'].join('-');

  // iOS routes Web Audio through the "ambient" audio session, which the
  // ringer (silent) switch mutes even though desktop browsers play fine.
  // Looping a silent <audio> element switches the session to "playback",
  // which ignores the switch. Must be kicked off inside a user gesture.
  var SILENT_WAV = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  var silentMedia = null;

  function ensureMediaPlayback() {
    try {
      if (!silentMedia) {
        silentMedia = document.createElement('audio');
        silentMedia.setAttribute('playsinline', '');
        silentMedia.setAttribute('preload', 'auto');
        silentMedia.loop = true;
        silentMedia.src = SILENT_WAV;
      }
      var p = silentMedia.play();
      if (p && p.catch) {
        p.catch(function () {});
      }
    } catch (e) {
      // Silent-switch bypass is best-effort only.
    }
  }

  var MASTER_GAIN = 0.9;
  var MUSIC_BUS_GAIN = 0.5;
  var SFX_BUS_GAIN = 0.5;

  // Music timing.
  var BPM = 76;
  var BEAT = 60 / BPM;          // ~0.789s
  var EIGHTH = BEAT / 2;        // ~0.395s
  var CHORD_SLOTS = 16;         // 2 bars of eighth notes per chord
  var CHORD_DUR = EIGHTH * CHORD_SLOTS;
  var LOOKAHEAD_SEC = 0.6;      // schedule events this far ahead
  var SCHEDULER_MS = 200;       // scheduler tick interval

  // Music colour.
  var MUSIC_LP_FREQ = 1800;
  var DELAY_TIME = 0.28;
  var DELAY_FEEDBACK = 0.25;
  var DELAY_WET = 0.18;

  // Layer levels (before the music bus).
  var PAD_GAIN = 0.06;
  var BASS_GAIN = 0.05;
  var PLUCK_GAIN = 0.06;
  var WIND_GAIN = 0.02;
  var BIRD_GAIN = 0.03;

  // Chord data (MIDI note numbers). Progression repeats every 4 chords.
  var CHORDS = [
    { pad: [60, 64, 67, 71], bass: 48, pluck: [60, 62, 64, 67, 69, 72, 74, 76] }, // Cmaj7
    { pad: [57, 60, 64, 67], bass: 45, pluck: [57, 60, 62, 64, 67, 69, 72] },     // Am7
    { pad: [53, 57, 60, 64], bass: 41, pluck: [53, 55, 57, 60, 62, 65, 67, 69] }, // Fmaj7
    { pad: [55, 59, 62, 69], bass: 43, pluck: [55, 57, 59, 62, 64, 67, 71] }      // Gadd9
  ];

  function mtof(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // --- State -----------------------------------------------------------------

  var ctx = null;
  var master = null;
  var musicBus = null;
  var musicLP = null;
  var delayNode = null;
  var padLayer = null;
  var bassLayer = null;
  var pluckLayer = null;
  var sfxBus = null;
  var sfxDelaySend = null;
  var noiseBuffer = null;

  var muted = false;
  try {
    muted = window.localStorage.getItem(MUTED_KEY) === 'true';
  } catch (e) {
    muted = false;
  }

  var music = {
    playing: false,
    timer: null,
    nextSlot: 0,     // ctx time of the next eighth-note slot
    slotIndex: 0,    // global eighth-note counter since start
    padGains: [],    // active pad gain nodes (faded out on stopMusic)
    wind: null,      // persistent wind nodes while playing
    birdTimer: null
  };

  function persistMuted() {
    try {
      window.localStorage.setItem(MUTED_KEY, muted ? 'true' : 'false');
    } catch (e) {
      // localStorage may be unavailable (private mode); ignore.
    }
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // --- Graph construction ------------------------------------------------------

  function buildNoiseBuffer() {
    // ~1s of white noise, shared by every noise-based sound.
    var len = Math.floor(ctx.sampleRate * 1.0);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function buildGraph() {
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_GAIN;
    master.connect(ctx.destination);

    // Music bus with a shared gentle lowpass and a light feedback delay.
    musicBus = ctx.createGain();
    musicBus.gain.value = MUSIC_BUS_GAIN;
    musicBus.connect(master);

    musicLP = ctx.createBiquadFilter();
    musicLP.type = 'lowpass';
    musicLP.frequency.value = MUSIC_LP_FREQ;
    musicLP.Q.value = 0.5;
    musicLP.connect(musicBus);

    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = DELAY_TIME;
    var fb = ctx.createGain();
    fb.gain.value = DELAY_FEEDBACK;
    var wet = ctx.createGain();
    wet.gain.value = DELAY_WET;
    musicLP.connect(delayNode);
    delayNode.connect(fb);
    fb.connect(delayNode);
    delayNode.connect(wet);
    wet.connect(musicBus);

    padLayer = ctx.createGain();
    padLayer.gain.value = 1;
    padLayer.connect(musicLP);

    bassLayer = ctx.createGain();
    bassLayer.gain.value = 1;
    bassLayer.connect(musicLP);

    pluckLayer = ctx.createGain();
    pluckLayer.gain.value = 1;
    pluckLayer.connect(musicLP);

    // SFX bus, plus a small send into the music delay for win/record sparkle.
    sfxBus = ctx.createGain();
    sfxBus.gain.value = SFX_BUS_GAIN;
    sfxBus.connect(master);

    sfxDelaySend = ctx.createGain();
    sfxDelaySend.gain.value = 0.35;
    sfxDelaySend.connect(delayNode);
  }

  // --- Low-level voices --------------------------------------------------------
  // All voices are short-lived: nodes get stop() scheduled and are left to GC.

  // Oscillator with a rounded attack/decay gain envelope.
  // opts: start, type, freq, freqEnd, glideDur, dur, gain, attack, hold,
  //       detune, filterFreq, q, dest, send
  function tone(opts) {
    var t = opts.start;
    var osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.detune != null) {
      osc.detune.value = opts.detune;
    }
    if (opts.freqEnd != null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(1, opts.freqEnd),
        t + (opts.glideDur != null ? opts.glideDur : opts.dur)
      );
    }

    var head = osc;
    if (opts.filterFreq) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.filterFreq;
      f.Q.value = opts.q != null ? opts.q : 0.7;
      osc.connect(f);
      head = f;
    }

    var g = ctx.createGain();
    var peak = opts.gain != null ? opts.gain : 0.2;
    var attack = opts.attack != null ? opts.attack : 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    if (opts.hold != null) {
      g.gain.setValueAtTime(peak, t + opts.hold);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);

    head.connect(g);
    g.connect(opts.dest || sfxBus);
    if (opts.send) {
      g.connect(opts.send);
    }
    osc.start(t);
    osc.stop(t + opts.dur + 0.05);
    return g;
  }

  // Filtered noise burst with a rounded gain envelope.
  // opts: start, dur, gain, attack, filterType, freq, freqEnd, q, rate, dest, send
  function noise(opts) {
    var t = opts.start;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    if (opts.rate != null) {
      src.playbackRate.value = opts.rate;
    }

    var head = src;
    if (opts.filterType) {
      var f = ctx.createBiquadFilter();
      f.type = opts.filterType;
      f.frequency.setValueAtTime(opts.freq, t);
      if (opts.freqEnd != null) {
        f.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), t + opts.dur);
      }
      if (opts.q != null) {
        f.Q.value = opts.q;
      }
      src.connect(f);
      head = f;
    }

    var g = ctx.createGain();
    var peak = opts.gain != null ? opts.gain : 0.2;
    var attack = opts.attack != null ? opts.attack : 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);

    head.connect(g);
    g.connect(opts.dest || sfxBus);
    if (opts.send) {
      g.connect(opts.send);
    }
    src.start(t);
    src.stop(t + opts.dur + 0.05);
    return g;
  }

  // Kalimba/marimba/xylophone-style pluck: sine fundamental with a touch of
  // detune plus a quiet 4x partial that decays twice as fast.
  // opts: start, freq, dur, gain, type, dest, send
  function pluckTone(opts) {
    var type = opts.type || 'sine';
    var gain = opts.gain * (type === 'triangle' ? 0.75 : 1);
    tone({
      start: opts.start,
      type: type,
      freq: opts.freq,
      dur: opts.dur,
      gain: gain,
      attack: 0.004,
      detune: rand(-6, 6),
      dest: opts.dest,
      send: opts.send
    });
    tone({
      start: opts.start,
      type: 'sine',
      freq: opts.freq * 4,
      dur: opts.dur * 0.5,
      gain: gain * 0.12,
      attack: 0.003,
      dest: opts.dest,
      send: opts.send
    });
  }

  // --- Music: scheduled layers -------------------------------------------------

  function schedulePad(chordIdx, t) {
    var chord = CHORDS[chordIdx];
    var n = chord.pad.length;

    // One gain node per chord so stopMusic() can fade lingering pads.
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(PAD_GAIN, t + 1.2);          // slow attack
    g.gain.setValueAtTime(PAD_GAIN, t + CHORD_DUR - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + CHORD_DUR + 1.2); // slow release
    g.connect(padLayer);
    music.padGains.push(g);

    var voiceGain = 0.5 / n; // 2 detuned oscs per note -> layer peaks at PAD_GAIN
    for (var i = 0; i < n; i++) {
      var freq = mtof(chord.pad[i]);
      for (var d = -1; d <= 1; d += 2) {
        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = d * 4 + rand(-2, 2);
        var og = ctx.createGain();
        og.gain.value = voiceGain;
        osc.connect(og);
        og.connect(g);
        osc.start(t);
        osc.stop(t + CHORD_DUR + 1.3);
      }
    }

    // Prune the pad node once it has fully released.
    setTimeout(function () {
      var idx = music.padGains.indexOf(g);
      if (idx !== -1) {
        music.padGains.splice(idx, 1);
      }
      try {
        g.disconnect();
      } catch (e) {
        // Already disconnected; ignore.
      }
    }, (CHORD_DUR + 1.5) * 1000);
  }

  function scheduleBass(chordIdx, t) {
    // Soft sine on the chord root, one note per bar.
    tone({
      start: t,
      type: 'sine',
      freq: mtof(CHORDS[chordIdx].bass),
      dur: BEAT * 4 * 0.95,
      gain: BASS_GAIN,
      attack: 0.02,
      hold: 0.25,
      dest: bassLayer
    });
  }

  function schedulePluck(chordIdx, t) {
    var pool = CHORDS[chordIdx].pluck;
    var m = pool[Math.floor(Math.random() * pool.length)];
    var vel = rand(0.5, 1.0);
    pluckTone({
      start: t,
      freq: mtof(m) * rand(0.998, 1.002),
      dur: 0.4,
      gain: PLUCK_GAIN * vel,
      dest: pluckLayer
    });
  }

  function scheduleSlot(slotIndex, t) {
    var slotInChord = slotIndex % CHORD_SLOTS;
    var chordIdx = Math.floor(slotIndex / CHORD_SLOTS) % CHORDS.length;

    if (slotInChord === 0) {
      schedulePad(chordIdx, t);
      scheduleBass(chordIdx, t);
    } else if (slotInChord === CHORD_SLOTS / 2) {
      scheduleBass(chordIdx, t); // second bar of the chord
    }

    // Sparse pluck melody: roughly half of the eighth-note slots, humanized.
    if (Math.random() < 0.45) {
      schedulePluck(chordIdx, t + rand(0, 0.02));
    }
  }

  function schedulerTick() {
    if (!music.playing || !ctx) {
      return;
    }
    try {
      var horizon = ctx.currentTime + LOOKAHEAD_SEC;
      while (music.nextSlot < horizon) {
        scheduleSlot(music.slotIndex, music.nextSlot);
        music.slotIndex++;
        music.nextSlot += EIGHTH;
      }
    } catch (e) {
      // A scheduling hiccup must never break the game.
    }
  }

  // --- Ambience: wind + birds --------------------------------------------------

  function startWind() {
    var t = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    var filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 700; // wobbles roughly 500-900Hz
    filt.Q.value = 0.5;

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.setTargetAtTime(WIND_GAIN, t, 2.0); // very slow fade in

    // Very slow LFOs wobbling the filter frequency and the amplitude.
    var lfoF = ctx.createOscillator();
    lfoF.type = 'sine';
    lfoF.frequency.value = rand(0.05, 0.09);
    var lfoFGain = ctx.createGain();
    lfoFGain.gain.value = 200;
    lfoF.connect(lfoFGain);
    lfoFGain.connect(filt.frequency);

    var lfoA = ctx.createOscillator();
    lfoA.type = 'sine';
    lfoA.frequency.value = rand(0.06, 0.11);
    var lfoAGain = ctx.createGain();
    lfoAGain.gain.value = 0.006;
    lfoA.connect(lfoAGain);
    lfoAGain.connect(g.gain);

    src.connect(filt);
    filt.connect(g);
    g.connect(musicBus);

    src.start(t);
    lfoF.start(t);
    lfoA.start(t);

    music.wind = { src: src, lfoF: lfoF, lfoA: lfoA, gain: g };
  }

  function stopWind() {
    if (!music.wind || !ctx) {
      return;
    }
    var w = music.wind;
    music.wind = null;
    try {
      var t = ctx.currentTime;
      w.gain.gain.cancelScheduledValues(t);
      w.gain.gain.setTargetAtTime(0.0001, t, 0.15);
      var stopAt = t + 0.8;
      w.src.stop(stopAt);
      w.lfoF.stop(stopAt);
      w.lfoA.stop(stopAt);
    } catch (e) {
      // Already stopped; ignore.
    }
  }

  function birdPhrase() {
    try {
      var t = ctx.currentTime + 0.05;
      var rate = rand(0.9, 1.15); // pitch variation per phrase
      var count = 2 + Math.floor(Math.random() * 3); // 2-4 chirps

      var dest = musicBus;
      if (ctx.createStereoPanner) {
        var panner = ctx.createStereoPanner();
        panner.pan.value = rand(-0.7, 0.7);
        panner.connect(musicBus);
        dest = panner;
      }

      for (var i = 0; i < count; i++) {
        var dur = rand(0.06, 0.1);
        tone({
          start: t,
          type: 'sine',
          freq: 2200 * rate * rand(0.95, 1.05),
          freqEnd: 3200 * rate * rand(0.95, 1.05),
          glideDur: dur * 0.7,
          dur: dur,
          gain: BIRD_GAIN,
          attack: 0.01,
          dest: dest
        });
        t += dur + rand(0.04, 0.09); // tiny gaps between chirps
      }
    } catch (e) {
      // Birds are decorative; never break anything for them.
    }
  }

  function scheduleNextBird() {
    if (!music.playing) {
      return;
    }
    music.birdTimer = setTimeout(function () {
      if (!music.playing) {
        return;
      }
      birdPhrase();
      scheduleNextBird();
    }, rand(5000, 13000));
  }

  // --- Music transport -----------------------------------------------------------

  function fadePads() {
    if (!ctx) {
      return;
    }
    var t = ctx.currentTime;
    for (var i = 0; i < music.padGains.length; i++) {
      try {
        var g = music.padGains[i];
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0.0001, t, 0.2);
      } catch (e) {
        // Ignore individual pad failures.
      }
    }
    music.padGains.length = 0;
  }

  function startMusic() {
    try {
      if (!ctx || music.playing) {
        return;
      }
      if (ctx.state !== 'running' && ctx.resume) {
        var p = ctx.resume();
        if (p && p.then) {
          p.then(function () {
            startMusic();
          }).catch(function () {
            // Stay silent until the next gesture.
          });
          return;
        }
      }
      if (ctx.state !== 'running') {
        return;
      }
      music.playing = true;
      music.slotIndex = 0;
      music.nextSlot = ctx.currentTime + 0.1;
      music.timer = setInterval(schedulerTick, SCHEDULER_MS);
      schedulerTick();
      startWind();
      scheduleNextBird();
    } catch (e) {
      // Never throw from transport controls.
    }
  }

  function stopMusic() {
    try {
      if (!music.playing) {
        return;
      }
      music.playing = false;
      if (music.timer) {
        clearInterval(music.timer);
        music.timer = null;
      }
      if (music.birdTimer) {
        clearTimeout(music.birdTimer);
        music.birdTimer = null;
      }
      stopWind();
      fadePads();
      // Notes already scheduled are left to ring out naturally.
    } catch (e) {
      // Never throw from transport controls.
    }
  }

  // --- SFX -----------------------------------------------------------------------
  // Organic reworks: sine/triangle only, filtered noise, rounded envelopes,
  // small random pitch variation on the repeated ones.

  var sounds = {
    // Soft woody 'tok'.
    tap: function () {
      var t = ctx.currentTime;
      tone({ start: t, type: 'sine', freq: 600, freqEnd: 380, dur: 0.05, gain: 0.28, attack: 0.003 });
      noise({ start: t, filterType: 'highpass', freq: 1800, dur: 0.015, gain: 0.05, attack: 0.002 });
    },

    // Two muffled crunches: lowpassed noise bursts + low sine thumps.
    chomp: function () {
      var t = ctx.currentTime;
      var v = rand(0.94, 1.06);
      for (var i = 0; i < 2; i++) {
        var st = t + i * 0.13;
        noise({ start: st, filterType: 'lowpass', freq: 700 * v, dur: 0.07, gain: 0.16, attack: 0.004 });
        tone({ start: st, type: 'sine', freq: 150 * v, freqEnd: 70 * v, dur: 0.09, gain: 0.3, attack: 0.005 });
      }
    },

    // Gentle 'mh-mh': two soft low triangle tones descending, lowpassed.
    wrong: function () {
      var t = ctx.currentTime;
      tone({ start: t, type: 'triangle', freq: 330, dur: 0.13, gain: 0.2, attack: 0.012, filterFreq: 900 });
      tone({ start: t + 0.15, type: 'triangle', freq: 262, dur: 0.15, gain: 0.2, attack: 0.012, filterFreq: 900 });
    },

    // Very quiet grass-step: highpassed short noise puff.
    walk: function () {
      var t = ctx.currentTime;
      noise({
        start: t,
        filterType: 'highpass',
        freq: 1100 * rand(0.9, 1.1),
        dur: 0.035,
        gain: 0.05,
        attack: 0.003,
        rate: rand(0.9, 1.1)
      });
    },

    // Soft trickle: bandpassed noise with a fluttering gain LFO.
    pee: function () {
      var t = ctx.currentTime;
      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      src.playbackRate.value = rand(0.95, 1.05);

      var f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = rand(1800, 2200);
      f.Q.value = 1.5;

      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.12);
      g.gain.setValueAtTime(0.05, t + 0.55);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.8);

      var lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = rand(6, 9);
      var lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.018;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);

      src.connect(f);
      f.connect(g);
      g.connect(sfxBus);
      src.start(t);
      lfo.start(t);
      src.stop(t + 0.85);
      lfo.stop(t + 0.85);
    },

    // Comedic soft plop: sine pitch drop with rounded envelope + tiny thud.
    poo: function () {
      var t = ctx.currentTime;
      var v = rand(0.95, 1.05);
      tone({ start: t, type: 'sine', freq: 260 * v, freqEnd: 90 * v, dur: 0.28, gain: 0.3, attack: 0.02 });
      noise({ start: t + 0.2, filterType: 'lowpass', freq: 350, dur: 0.06, gain: 0.12, attack: 0.004 });
    },

    // Soft whoosh: bandpass noise sweep upwards.
    clean: function () {
      var t = ctx.currentTime;
      noise({ start: t, filterType: 'bandpass', freq: 500, freqEnd: 2500, q: 1.5, dur: 0.35, gain: 0.14, attack: 0.04 });
    },

    // Warm marimba blips from a happy pentatonic set.
    talk: function () {
      var t = ctx.currentTime;
      var PENT = [523.25, 587.33, 659.25, 783.99, 880.0]; // C5 D5 E5 G5 A5
      var count = 3 + Math.floor(Math.random() * 2);
      var tt = t;
      for (var i = 0; i < count; i++) {
        pluckTone({
          start: tt,
          freq: PENT[Math.floor(Math.random() * PENT.length)] * rand(0.99, 1.01),
          dur: 0.14,
          gain: 0.14,
          dest: sfxBus
        });
        tt += rand(0.09, 0.12);
      }
    },

    // Single soft xylophone note (C6).
    countdown: function () {
      pluckTone({ start: ctx.currentTime, freq: 1046.5, dur: 0.15, gain: 0.22, dest: sfxBus });
    },

    // Brighter xylophone note a fifth up (G6).
    go: function () {
      pluckTone({ start: ctx.currentTime, freq: 1568.0, dur: 0.25, gain: 0.26, dest: sfxBus });
    },

    // Warm ascending arpeggio C-E-G-C-E through the delay.
    win: function () {
      var t = ctx.currentTime;
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]; // C5 E5 G5 C6 E6
      for (var i = 0; i < notes.length; i++) {
        pluckTone({
          start: t + i * 0.12,
          freq: notes[i],
          dur: 0.35,
          gain: 0.2,
          type: i % 2 === 0 ? 'sine' : 'triangle',
          dest: sfxBus,
          send: sfxDelaySend
        });
      }
    },

    // Bigger fanfare: two-voice arpeggio + soft shaker roll.
    record: function () {
      var t = ctx.currentTime;
      var voiceA = [523.25, 659.25, 783.99, 1046.5, 1318.5]; // C5 E5 G5 C6 E6
      var voiceB = [659.25, 783.99, 1046.5, 1318.5, 1568.0]; // E5 G5 C6 E6 G6
      for (var i = 0; i < voiceA.length; i++) {
        pluckTone({
          start: t + i * 0.14,
          freq: voiceA[i],
          dur: 0.4,
          gain: 0.2,
          type: i % 2 === 0 ? 'sine' : 'triangle',
          dest: sfxBus,
          send: sfxDelaySend
        });
        pluckTone({
          start: t + i * 0.14 + 0.07,
          freq: voiceB[i],
          dur: 0.4,
          gain: 0.14,
          type: i % 2 === 0 ? 'triangle' : 'sine',
          dest: sfxBus,
          send: sfxDelaySend
        });
      }
      // Soft shaker roll: small highpassed noise ticks.
      for (var j = 0; j < 14; j++) {
        noise({
          start: t + 0.1 + j * 0.09,
          filterType: 'highpass',
          freq: 6000,
          dur: 0.03,
          gain: rand(0.025, 0.05),
          attack: 0.003
        });
      }
    }
  };

  // --- Public API ------------------------------------------------------------------

  // Classic WebKit unlock: starting any buffer inside the gesture flips the
  // context into a playable state even when resume() alone is not enough.
  function kickContext() {
    try {
      var src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
    } catch (e) {
      // Best effort.
    }
  }

  function unlock() {
    try {
      if (!ctx) {
        var Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) {
          return;
        }
        ctx = new Ctor();
        buildGraph();
        noiseBuffer = buildNoiseBuffer();
      }
      ensureMediaPlayback();
      kickContext();
      if (ctx.state !== 'running' && ctx.resume) {
        var p = ctx.resume();
        if (p && p.then) {
          p.then(function () {
            startMusic();
          }).catch(function () {
            // Stay silent until the next gesture.
          });
        } else {
          startMusic();
        }
      } else if (ctx.state === 'running') {
        startMusic();
      }
    } catch (e) {
      // If anything fails, audio simply stays silent.
    }
  }

  // iOS suspends (or "interrupts") the context when the tab loses focus or
  // the phone locks; bring everything back when the player returns.
  function autoResume() {
    if (!ctx) {
      return;
    }
    try {
      ensureMediaPlayback();
      if (ctx.state !== 'running' && ctx.resume) {
        var p = ctx.resume();
        if (p && p.then) {
          p.then(function () { startMusic(); }).catch(function () {});
        }
      } else {
        startMusic();
      }
    } catch (e) {
      // Best effort.
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      autoResume();
    }
  });
  window.addEventListener('pageshow', autoResume);

  function ready() {
    return !!ctx && !muted && ctx.state === 'running';
  }

  function isRunning() {
    return !!ctx && ctx.state === 'running';
  }

  function play(name) {
    // A tap that tries to play a sound is also a user gesture: use it to
    // nudge a stuck (suspended/interrupted) context back to life.
    if (ctx && ctx.state !== 'running' && ctx.resume) {
      try {
        var pr = ctx.resume();
        if (pr && pr.catch) {
          pr.catch(function () {});
        }
      } catch (e) {
        // Ignore; the sound is simply skipped below.
      }
    }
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
    // Silence everything (music, ambience, SFX) by ramping the master gain;
    // the graph stays alive so unmuting is instant.
    if (ctx && master) {
      try {
        var t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, t, 0.05);
      } catch (e) {
        // Ignore ramp failures; the flag still gates SFX.
      }
    }
  }

  function isMuted() {
    return muted;
  }

  window.GameAudio = {
    unlock: unlock,
    isRunning: isRunning,
    play: play,
    startMusic: startMusic,
    stopMusic: stopMusic,
    setMuted: setMuted,
    isMuted: isMuted
  };
})();
