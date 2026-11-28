/* Piano da Simone — motor das músicas: notas a cair + modos Ouvir / Aprender / Tocar.
 * O relógio é performance.now(); o áudio automático é agendado em tempo do AudioContext.
 */
(function () {
  'use strict';
  var P = window.Piano = window.Piano || {};
  var COL = {
    R: { fill: '#ffa726', dark: '#f57c00', glow: 'rgba(255,167,38,.55)' },
    L: { fill: '#42a5f5', dark: '#1e78d6', glow: 'rgba(66,165,245,.55)' },
  };
  var PERFECT = 0.10, GOOD = 0.25;      // janelas de tempo (segundos)
  var VISIBLE_SEC = 3.2;                // quanto tempo de música se vê no ecrã (a 100%)

  function nowSec() { return performance.now() / 1000; }

  function Game(kb, els) {
    var self = this;
    this.kb = kb; this.els = els;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fall';
    kb.top.appendChild(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.hands = 'B'; this.speed = 1; this.mode = null;
    this.song = null; this.notes = []; this.steps = [];
    this.paused = false; this.raf = 0; this.done = true; this.pos = -2; this.total = 0; this.barLen = 4; this.pickup = 0;
    this.onFinish = null; this.showNames = true;
    this._frame = function () { self.frame(); };
    kb.onLayout = function () { self.resize(); };
    this.resize();
  }

  Game.prototype.resize = function () {
    var w = this.kb.width, h = this.kb.top.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w * dpr > 8000) dpr = 1;
    this.W = w; this.H = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    if (this.song) this.draw();
  };

  Game.prototype.load = function (song) {
    this.stop();
    this.song = song;
    var notes = [], total = 0, min = 127, max = 0;
    function add(str, hand) {
      var tr = PianoSongs.parseTrack(str);
      total = Math.max(total, tr.total);
      tr.events.forEach(function (ev) {
        ev.midi.forEach(function (m) {
          notes.push({ midi: m, start: ev.start, dur: ev.dur, hand: hand });
          if (m < min) min = m; if (m > max) max = m;
        });
      });
    }
    add(song.right, 'R');
    this.hasLeft = !!(song.left && String(song.left).trim());
    if (this.hasLeft) add(song.left, 'L');
    notes.sort(function (a, b) { return a.start - b.start || a.midi - b.midi; });
    this.notes = notes; this.total = total;
    if (!notes.length) { min = 60; max = 72; }
    this.barLen = PianoSongs.barLength(song) || 4;
    this.pickup = song.pickup || 0;
    this.pos = -2; this.mode = null; this.done = true;
    if (!this.hasLeft) this.hands = 'R';
    var r = P.rangeFor(min, max);
    this.kb.setRange(r.lo, r.hi);
    this.kb.scrollToMidi(min, max, false);
    this.draw();
  };

  Game.prototype.start = function (mode) {
    var self = this, song = this.song;
    if (!song) return;
    this.stop();
    this.mode = mode;
    this.rate = song.bpm / 60 * this.speed;                 // tempos por segundo
    var hands = this.hasLeft ? this.hands : 'R';
    this.notes.forEach(function (n) {
      n.user = mode !== 'listen' && (hands === 'B' || hands === n.hand);
      n.state = 0; n.sched = false;
    });
    // passos (modo Aprender): notas do utilizador agrupadas por instante
    var steps = [];
    this.notes.forEach(function (n) {
      if (!n.user) return;
      var s = steps[steps.length - 1];
      if (!s || Math.abs(s.start - n.start) > 1e-6) { s = { start: n.start, notes: [], got: {} }; steps.push(s); }
      s.notes.push(n);
    });
    this.steps = steps; this.stepIdx = 0;
    this.userTotal = this.notes.filter(function (n) { return n.user; }).length;

    // entrada / contagem
    var lead = 2; this.clicks = [];
    if (mode === 'play') {
      var ts = song.timeSig, unit = (ts[1] === 8 && ts[0] % 3 === 0) ? 1.5 : 4 / ts[1];
      lead = this.barLen + (this.pickup > 0 ? Math.max(0, this.barLen - this.pickup) : 0);
      while (lead / this.rate < 1.6) lead += this.barLen;
      var perBar = Math.max(1, Math.round(this.barLen / unit));
      for (var i = 0, p = -lead; p < -1e-6; p += unit, i++) this.clicks.push({ pos: p, n: (i % perBar) + 1, done: false });
    }
    this.pos = -lead; this.base = this.pos; this.anchor = nowSec();
    this.waiting = false; this.paused = false; this.done = false;
    this.score = 0; this.combo = 0; this.maxCombo = 0;
    this.nPerfect = 0; this.nGood = 0; this.nMiss = 0; this.nWrong = 0; this.nDone = 0;
    this.lastScroll = 0;
    this.els.countdown.textContent = '';
    this.els.waitHint.classList.toggle('show', false);
    this.updateHud();
    this.els.paused.classList.remove('show');
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this._frame);
  };

  Game.prototype.stop = function () {
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.done = true;
    if (P.Audio) P.Audio.stopAll();
    this.kb.clear();
    if (this.els) {
      this.els.countdown.textContent = '';
      this.els.waitHint.classList.remove('show');
      this.els.paused.classList.remove('show');
    }
  };

  Game.prototype.pause = function () {
    if (this.done || this.paused) return;
    this.paused = true;
    P.Audio.stopAll();
    this.els.paused.classList.add('show');
  };
  Game.prototype.resume = function () {
    if (this.done || !this.paused) return;
    this.paused = false;
    this.base = this.pos; this.anchor = nowSec();
    this.els.paused.classList.remove('show');
  };
  Game.prototype.isActive = function () { return !this.done; };

  /* teclas que o modo Aprender está à espera (para testes e ajuda) */
  Game.prototype.expected = function () {
    var s = this.steps[this.stepIdx];
    if (this.mode !== 'learn' || !s) return [];
    return s.notes.filter(function (n) { return !s.got[n.midi]; }).map(function (n) { return n.midi; });
  };

  /* ---------- entrada do utilizador ---------- */
  Game.prototype.onNote = function (midi) {
    if (this.done || this.paused) return;
    if (this.mode === 'learn') {
      var s = this.steps[this.stepIdx];
      if (!s) return;
      var hit = null;
      for (var i = 0; i < s.notes.length; i++) if (s.notes[i].midi === midi) hit = s.notes[i];
      if (hit) {
        if (s.got[midi]) return;
        s.got[midi] = true; hit.state = 1; this.nDone++;
        this.kb.flash(midi, 'ok');
        var all = s.notes.every(function (n) { return s.got[n.midi]; });
        if (all) {
          this.pos = Math.max(this.pos, s.start);
          // notas automáticas saltadas por um avanço rápido não tocam todas de uma vez
          var lim = this.pos - 0.5;
          this.notes.forEach(function (n) { if (!n.user && !n.sched && n.start < lim) n.sched = true; });
          this.base = this.pos; this.anchor = nowSec();
          this.waiting = false; this.stepIdx++;
        }
        this.updateHud();
      } else {
        this.nWrong++;
        this.kb.flash(midi, 'wrong');
      }
    } else if (this.mode === 'play') {
      var best = null, bestD = 1e9;
      for (var j = 0; j < this.notes.length; j++) {
        var n = this.notes[j];
        if (!n.user || n.state || n.midi !== midi) continue;
        var d = Math.abs(n.start - this.pos) / this.rate;
        if (d < bestD) { bestD = d; best = n; }
      }
      if (best && bestD <= GOOD) {
        best.state = 1; this.combo++; this.nDone++;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        var perfect = bestD <= PERFECT;
        if (perfect) this.nPerfect++; else this.nGood++;
        this.score += (perfect ? 100 : 60) + Math.min(50, this.combo * 2);
        this.kb.flash(midi, 'ok');
        this.feedback(perfect ? 'Perfeito!' : 'Bom!', perfect ? 'fb-perfect' : 'fb-good');
        this.updateHud();
      }
    }
  };

  Game.prototype.feedback = function (txt, cls) {
    var el = this.els.feedback;
    el.className = 'feedback';
    el.textContent = txt;
    void el.offsetWidth;
    el.className = 'feedback show ' + cls;
  };

  Game.prototype.updateHud = function () {
    var sb = this.els.score;
    if (this.mode === 'play') {
      sb.innerHTML = '⭐ <b>' + this.score + '</b>' + (this.combo > 1 ? ' <span class="combo">Combo ×' + this.combo + '</span>' : '');
      sb.style.display = '';
    } else if (this.mode === 'learn') {
      sb.innerHTML = '🎵 <b>' + this.nDone + '</b> / ' + this.userTotal;
      sb.style.display = '';
    } else sb.style.display = 'none';
  };

  /* ---------- ciclo principal ---------- */
  Game.prototype.frame = function () {
    if (this.done) return;
    this.raf = requestAnimationFrame(this._frame);
    var t = nowSec(), i, n;
    if (!this.paused) {
      if (!this.waiting) this.pos = this.base + (t - this.anchor) * this.rate;
      var step = this.mode === 'learn' ? this.steps[this.stepIdx] : null;
      if (step && this.pos >= step.start) { this.pos = step.start; this.waiting = true; }
      this.els.waitHint.classList.toggle('show', !!this.waiting);

      var pos = this.pos, rate = this.rate;
      // contagem inicial
      for (i = 0; i < this.clicks.length; i++) {
        var c = this.clicks[i];
        if (!c.done && c.pos <= pos + 0.12 * rate) {
          c.done = true;
          P.Audio.click(P.Audio.now() + Math.max(0, (c.pos - pos) / rate), c.n === 1);
          this.els.countdown.textContent = c.n;
          this.els.countdown.classList.remove('pop'); void this.els.countdown.offsetWidth; this.els.countdown.classList.add('pop');
        }
      }
      if (this.clicks.length && pos >= -0.05 && this.els.countdown.textContent) this.els.countdown.textContent = '';

      // notas tocadas pela aplicação
      var ahead = this.mode === 'learn' ? 0 : 0.12 * rate;
      for (i = 0; i < this.notes.length; i++) {
        n = this.notes[i];
        if (n.start > pos + ahead) break;
        if (n.user || n.sched) continue;
        if (this.mode === 'learn') {
          if (!(n.start < pos || !this.waiting)) continue;
          n.sched = true;
          P.Audio.play(n.midi, 0, n.dur / rate * 0.92, 0.6);
        } else {
          n.sched = true;
          P.Audio.play(n.midi, P.Audio.now() + Math.max(0, (n.start - pos) / rate), n.dur / rate * 0.92, this.mode === 'listen' ? 0.75 : 0.55);
        }
      }
      // notas falhadas (modo Tocar)
      if (this.mode === 'play') {
        var lim = pos - GOOD * rate, missed = false;
        for (i = 0; i < this.notes.length; i++) {
          n = this.notes[i];
          if (n.start > lim) break;
          if (n.user && !n.state) { n.state = 2; this.nMiss++; missed = true; }
        }
        if (missed) { this.combo = 0; this.feedback('Falhou', 'fb-miss'); this.updateHud(); }
      }
      this.lightKeys();
      this.autoScroll(t);
      this.els.progress.style.width = Math.max(0, Math.min(100, pos / this.total * 100)).toFixed(1) + '%';

      if (pos >= this.total + (this.mode === 'learn' ? 0.25 : 1) && (this.mode !== 'learn' || this.stepIdx >= this.steps.length)) {
        this.draw();
        this.finish();
        return;
      }
    }
    this.draw();
  };

  Game.prototype.lightKeys = function () {
    var map = {}, pos = this.pos, i, n;
    for (i = 0; i < this.notes.length; i++) {
      n = this.notes[i];
      if (n.start > pos) break;
      if (this.mode === 'learn' && n.user) continue;
      var gap = Math.min(0.12, n.dur * 0.25);
      if (pos < n.start + n.dur - gap) map[n.midi] = n.hand === 'L' ? 'lit-l' : 'lit-r';
    }
    if (this.mode === 'learn') {
      var s = this.steps[this.stepIdx];
      if (s) s.notes.forEach(function (x) { if (!s.got[x.midi]) map[x.midi] = (x.hand === 'L' ? 'lit-l' : 'lit-r') + ' target'; });
    }
    this.kb.setLit(map);
  };

  Game.prototype.autoScroll = function (t) {
    var kb = this.kb, sc = kb.scroll;
    if (kb.width <= sc.clientWidth + 1 || t - this.lastScroll < 0.5) return;
    var lo = 999, hi = -1, pos = this.pos, i, n, any = false;
    function take(n) { if (n.midi < lo) lo = n.midi; if (n.midi > hi) hi = n.midi; any = true; }
    var s = this.mode === 'learn' ? this.steps[this.stepIdx] : null;
    if (s) s.notes.forEach(take);
    else {
      var onlyUser = this.mode === 'play';
      for (i = 0; i < this.notes.length; i++) {
        n = this.notes[i];
        if (n.start > pos + 2.5) break;
        if (n.start + n.dur < pos || (onlyUser && !n.user)) continue;
        take(n);
      }
    }
    if (!any) return;
    var a = kb.rects[lo], b = kb.rects[hi]; if (!a || !b) return;
    var x0 = a.x, x1 = b.x + b.w, sl = sc.scrollLeft, cw = sc.clientWidth;
    if (x0 < sl + 8 || x1 > sl + cw - 8) { this.lastScroll = t; kb.scrollToMidi(lo, hi, true); }
  };

  Game.prototype.finish = function () {
    this.done = true;
    cancelAnimationFrame(this.raf);
    this.kb.setLit({});
    this.els.waitHint.classList.remove('show');
    this.els.progress.style.width = '100%';
    var res = { mode: this.mode, total: this.userTotal, stars: 0 };
    if (this.mode === 'play') {
      var acc = this.userTotal ? (this.nPerfect + 0.6 * this.nGood) / this.userTotal : 1;
      res.stars = acc >= 0.8 ? 3 : acc >= 0.5 ? 2 : 1;
      res.score = this.score; res.perfect = this.nPerfect; res.good = this.nGood;
      res.miss = this.userTotal - this.nPerfect - this.nGood; res.maxCombo = this.maxCombo;
    } else if (this.mode === 'learn') {
      var ratio = this.userTotal ? this.nWrong / this.userTotal : 0;
      res.stars = ratio <= 0.1 ? 3 : ratio <= 0.35 ? 2 : 1;
      res.wrong = this.nWrong;
    }
    if (this.onFinish) this.onFinish(res);
  };

  /* ---------- desenho ---------- */
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r);
    g.closePath();
  }

  Game.prototype.draw = function () {
    var g = this.g, W = this.W, H = this.H, kb = this.kb;
    if (!W || !H || !this.song) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var pos = this.pos, m, r, i, n;
    var bps = this.song.bpm / 60;
    var ppb = H / (VISIBLE_SEC * bps);           // píxeis por tempo
    var visBeats = H / ppb;

    // faixas: sombrear teclas pretas e linhas nos Dó / Fá
    for (m = kb.lo; m <= kb.hi; m++) {
      r = kb.rects[m]; if (!r) continue;
      if (r.black) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(r.x, 0, r.w, H); }
      else if (m % 12 === 0 || m % 12 === 5) {
        g.fillStyle = m % 12 === 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)';
        g.fillRect(Math.round(r.x) - 0.5, 0, 1, H);
      }
    }
    // linhas de compasso
    var b0 = Math.ceil((pos - this.pickup) / this.barLen), y;
    g.fillStyle = 'rgba(255,255,255,.13)';
    for (i = b0; i < b0 + 64; i++) {
      var bt = this.pickup + i * this.barLen;
      if (bt > pos + visBeats || bt > this.total + 1e-6) break;
      if (bt < -1e-6) continue;
      y = H - (bt - pos) * ppb;
      g.fillRect(0, Math.round(y) - 1, W, 2);
    }

    // notas
    var names = this.showNames;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (i = 0; i < this.notes.length; i++) {
      n = this.notes[i];
      if (n.start > pos + visBeats) break;
      if (n.start + n.dur < pos) continue;
      r = kb.rects[n.midi]; if (!r) continue;
      var c = COL[n.hand];
      var yb = H - (n.start - pos) * ppb, h = Math.max(12, n.dur * ppb - 4);
      var yt = yb - h;
      var pad = r.black ? 0.5 : Math.min(4, r.w * 0.09);
      var x = r.x + pad, w = r.w - pad * 2;
      var alpha = 1;
      if (n.state === 1 && this.mode === 'play') alpha = 0.35;
      if (n.state === 2) alpha = 0.3;
      if (this.mode !== 'listen' && !n.user) alpha = Math.min(alpha, 0.5);
      g.globalAlpha = alpha;
      var sounding = n.start <= pos && n.state !== 2;
      if (sounding) { g.shadowColor = c.glow; g.shadowBlur = 14; }
      g.fillStyle = n.state === 2 ? '#8a8fa8' : (r.black ? c.dark : c.fill);
      rr(g, x, yt, w, h, 7); g.fill();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,255,255,.28)';
      rr(g, x + 2, yt + 2, Math.max(2, w * 0.22), Math.max(2, h - 4), 4); g.fill();
      if (names && w >= 21 && h >= 17 && yb > 4) {
        var fs = Math.max(10, Math.min(15, w * 0.36));
        g.font = '800 ' + fs + 'px ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
        g.fillStyle = 'rgba(40,24,0,.82)';
        var ty = Math.min(yb, H) - 5;
        if (ty - fs > yt - 2) g.fillText(P.noteName(n.midi), x + w / 2, ty);
      }
      g.globalAlpha = 1;
    }
    // linha de toque
    var grad = g.createLinearGradient(0, H - 10, 0, H);
    grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(255,255,255,.45)');
    g.fillStyle = grad; g.fillRect(0, H - 10, W, 10);
  };

  P.Game = Game;
  P.COLORS = COL;
})();
