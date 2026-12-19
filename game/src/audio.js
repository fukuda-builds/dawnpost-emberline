/* Dawnpost Emberline — all sound is synthesized with WebAudio.
   Engine hum tracks throttle, wind tracks airspeed; chimes, splashes,
   thuds and a small fanfare are one-shot oscillators and filtered noise.
   Nothing loads, nothing phones home. M mutes. */
(function () {
  'use strict';
  var DE = window.DE;
  var ctx = null, master = null, engineOsc = null, engineGain = null;
  var windSrc = null, windGain = null, windFilter = null;
  var muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);

    /* Engine: two detuned saws through a lowpass, pitch follows throttle. */
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    var engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 31;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp); engineOsc2.connect(lp);
    lp.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); engineOsc2.start();
    engineOsc._sub = engineOsc2;

    /* Wind: looped noise through a bandpass, loudness follows airspeed. */
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf; windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSrc.start();
    return true;
  }

  /* Called every frame while flying. */
  function update(throttle, speed, flying) {
    if (!ctx) return;
    var t = ctx.currentTime;
    var eg = flying ? 0.035 + throttle * 0.075 : 0;
    engineGain.gain.setTargetAtTime(eg, t, 0.12);
    engineOsc.frequency.setTargetAtTime(48 + throttle * 74 + speed * 0.22, t, 0.1);
    engineOsc._sub.frequency.setTargetAtTime(24 + throttle * 37, t, 0.1);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.14, speed / 900) : 0, t, 0.2);
    windFilter.frequency.setTargetAtTime(420 + speed * 11, t, 0.2);
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, freq, vol, delay) {
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    var g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  DE.audio = {
    ensure: ensure,
    update: update,
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.85;
      return muted;
    },
    isMuted: function () { return muted; },
    ring: function (combo) {           // chime climbs with the combo
      var base = 660 * Math.pow(1.059, Math.min(8, combo));
      tone(base, 0.34, 'sine', 0.2);
      tone(base * 1.5, 0.42, 'sine', 0.14, null, 0.07);
    },
    drop: function () { tone(520, 0.5, 'sine', 0.12, 180); },
    letter: function () { tone(1318, 0.16, 'sine', 0.14); tone(1760, 0.24, 'sine', 0.12, null, 0.09); },
    splash: function (good) {
      noiseBurst(0.4, 900, 0.22);
      if (good) { tone(880, 0.3, 'triangle', 0.18); tone(1320, 0.4, 'triangle', 0.14, null, 0.09); }
    },
    thud: function () { noiseBurst(0.28, 240, 0.4); tone(72, 0.3, 'sine', 0.3, 40); },
    bird: function () { tone(1900, 0.16, 'square', 0.05, 1200); noiseBurst(0.18, 1600, 0.16); },
    stall: function () { tone(440, 0.18, 'square', 0.05); },
    click: function () { tone(980, 0.07, 'triangle', 0.1); },
    crash: function () { noiseBurst(0.9, 500, 0.5); tone(90, 0.8, 'sawtooth', 0.22, 34); },
    fanfare: function () {
      var notes = [523, 659, 784, 1047, 784, 1047];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], 0.42, 'triangle', 0.2, null, i * 0.16);
        tone(notes[i] / 2, 0.42, 'sine', 0.1, null, i * 0.16);
      }
    }
  };
})();
