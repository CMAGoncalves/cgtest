/* Piano da Simone — som sintetizado (Web Audio API), sem ficheiros de áudio.
 * Piano.Audio: unlock(), noteOn(midi, vel), noteOff(midi), play(midi, when, durSec, vel),
 *              click(when, accent), now(), stopAll(), jingle()
 */
(function () {
  'use strict';
  var P = window.Piano = window.Piano || {};
  var ctx = null, master = null, waves = null;
  var live = {};          // midi -> voz (tocada pelo utilizador)
  var active = [];        // todas as vozes a soar
  var MAX_VOICES = 28;

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    /* iPad/iPhone: sem isto o som fica calado quando o aparelho está em modo silencioso. */
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e0) {}
    try { ctx = new AC({ latencyHint: 'interactive' }); }
    catch (e) { try { ctx = new AC(); } catch (e2) { ctx = null; return null; } }
    try {
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5;
      comp.attack.value = 0.004; comp.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(comp); comp.connect(ctx.destination);
      waves = [
        mkWave([1, 0.62, 0.38, 0.24, 0.16, 0.1, 0.07, 0.05, 0.03, 0.02]),
        mkWave([1, 0.45, 0.22, 0.1, 0.06, 0.03, 0.015]),
        mkWave([1, 0.28, 0.09, 0.03]),
      ];
    } catch (e3) { ctx = null; return null; }
    return ctx;
  }
  function mkWave(h) {
    var n = h.length + 1, re = new Float32Array(n), im = new Float32Array(n);
    for (var i = 0; i < h.length; i++) im[i + 1] = h[i];
    return ctx.createPeriodicWave(re, im);
  }
  function unlock() {
    if (!ensure()) return;
    if (ctx.state !== 'running' && ctx.resume) {
      try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
  }
  function now() { return ctx ? ctx.currentTime : 0; }
  function freq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function startVoice(midi, when, vel) {
    if (!ensure()) return null;
    var t = Math.max(when || 0, ctx.currentTime);
    var f = freq(midi);
    var k = Math.max(0, Math.min(1, (midi - 36) / 60));      // 0 grave … 1 agudo
    var peak = (vel == null ? 0.8 : vel) * (0.34 - 0.14 * k);
    var tau = 1.9 - 1.45 * k;                                // decaimento mais curto nos agudos

    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.008);
    g.gain.setTargetAtTime(peak * 0.42, t + 0.008, 0.09);
    g.gain.setTargetAtTime(0.0001, t + 0.28, tau);

    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.4;
    var fTop = Math.min(11000, f * 7 + 1800), fLow = Math.min(9000, f * 2.2 + 300);
    lp.frequency.setValueAtTime(fTop, t);
    lp.frequency.setTargetAtTime(fLow, t + 0.01, 0.35);

    var w = waves[midi < 52 ? 0 : midi < 76 ? 1 : 2];
    var o1 = ctx.createOscillator(); o1.setPeriodicWave(w); o1.frequency.value = f;
    var o2 = ctx.createOscillator(); o2.setPeriodicWave(w); o2.frequency.value = f; o2.detune.value = 5;
    var g2 = ctx.createGain(); g2.gain.value = 0.45;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(master);
    o1.start(t); o2.start(t);

    var v = { midi: midi, g: g, o1: o1, o2: o2, t0: t, released: false };
    o1.onended = function () {
      var i = active.indexOf(v); if (i >= 0) active.splice(i, 1);
      try { g.disconnect(); } catch (e) {}
    };
    active.push(v);
    if (active.length > MAX_VOICES) releaseVoice(active[0], t, 0.02);
    // segurança: nenhuma nota soa mais de 12 s
    var end = t + 12;
    o1.stop(end); o2.stop(end);
    return v;
  }
  function releaseVoice(v, when, tc) {
    if (!v || v.released || !ctx) return;
    v.released = true;
    var t = Math.max(when || 0, ctx.currentTime, v.t0 + 0.03);
    tc = tc || 0.07;
    try {
      v.g.gain.setTargetAtTime(0, t, tc);
      v.o1.stop(t + tc * 8); v.o2.stop(t + tc * 8);
    } catch (e) {}
  }

  P.Audio = {
    unlock: unlock,
    now: now,
    running: function () { return !!ctx && ctx.state === 'running'; },
    noteOn: function (midi, vel) {
      if (!ensure()) return;
      if (live[midi]) releaseVoice(live[midi], 0, 0.03);
      live[midi] = startVoice(midi, 0, vel);
    },
    noteOff: function (midi) {
      if (live[midi]) { releaseVoice(live[midi], 0, 0.09); delete live[midi]; }
    },
    /* nota agendada: when em tempo do AudioContext (0 = já) */
    play: function (midi, when, durSec, vel) {
      var v = startVoice(midi, when, vel == null ? 0.7 : vel);
      if (v) releaseVoice(v, v.t0 + Math.max(0.06, durSec), 0.08);
    },
    click: function (when, accent) {
      if (!ensure()) return;
      var t = Math.max(when || 0, ctx.currentTime);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = accent ? 1568 : 1046;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.12);
    },
    jingle: function (notes) {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.05;
      (notes || [72, 76, 79, 84]).forEach(function (m, i) { P.Audio.play(m, t + i * 0.11, 0.5, 0.6); });
    },
    stopAll: function () {
      if (!ctx) return;
      active.slice().forEach(function (v) { v.released = false; releaseVoice(v, 0, 0.03); });
      live = {};
    },
  };
})();
