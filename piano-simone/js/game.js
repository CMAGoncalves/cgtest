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
  var VIOLIN_VISIBLE_SEC = 2.6;         // no violino as barras são maiores (números legíveis de longe)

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
    this.view = kb; this.fb = null; this.instrument = 'piano';
    this.acc = true; this.use4 = false; this.metro = false; this.loadKey = '';
    this.bow = false; this.bowStrict = false; this.lastBowMidi = -1;
    this._frame = function () { self.frame(); };
    kb.onLayout = function () { if (self.view === kb) self.resize(); };
    this.resize();
  }

  /* 'piano' ou 'violin' (precisa de this.fb = Piano.Fingerboard) */
  Game.prototype.setInstrument = function (inst) {
    var self = this;
    if (inst === 'violin' && !this.fb) inst = 'piano';
    this.stop();
    this.instrument = inst;
    this.view = inst === 'violin' ? this.fb : this.kb;
    if (this.fb) this.fb.onLayout = function () { if (self.view === self.fb) self.resize(); };
    this.view.top.appendChild(this.canvas);
    this.resize();
  };
  Game.prototype.isViolin = function () { return this.instrument === 'violin'; };

  Game.prototype.resize = function () {
    var w = this.view.width, h = this.view.top.clientHeight;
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
    this.loadKey = [song.id, this.instrument, this.acc, this.use4].join('|');
    if (this.isViolin()) return this.loadViolin(song);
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

  /* violino: só a melodia (nota de cima), cada nota com corda e dedo; a mão esquerda é acompanhamento de piano */
  Game.prototype.loadViolin = function (song) {
    var V = P.Violin, mel = V.melody(song), use4 = this.use4, notes = [], total = mel.total;
    mel.events.forEach(function (e) {
      var pos = V.map(e.midi, use4);
      if (!pos) return;
      notes.push({ midi: e.midi, start: e.start, dur: e.dur, hand: 'R', s: pos.s, semi: pos.semi, fin: pos.finger });
    });
    this.hasLeft = !!(song.left && String(song.left).trim());
    if (this.hasLeft && this.acc) {
      var tr = PianoSongs.parseTrack(song.left);
      total = Math.max(total, tr.total);
      tr.events.forEach(function (ev) {
        ev.midi.forEach(function (m) { notes.push({ midi: m, start: ev.start, dur: ev.dur, hand: 'L', acc: true }); });
      });
    }
    notes.sort(function (a, b) { return a.start - b.start || a.midi - b.midi; });
    this.notes = notes; this.total = total;
    this.melody = notes.filter(function (n) { return !n.acc; });
    // arcadas sugeridas: alternam ⊓ (1) e V (-1); recomeçam em ⊓ no início e depois de uma pausa de 1 tempo ou mais
    var prevEnd = -99, dir = -1;
    this.melody.forEach(function (n) {
      dir = (n.start - prevEnd >= 1 - 1e-6) ? 1 : -dir;
      n.bow = dir; prevEnd = n.start + n.dur;
    });
    this.spell = V.spelling(song.right);
    this.fb.setSpelling(this.spell);
    this.barLen = PianoSongs.barLength(song) || 4;
    this.pickup = song.pickup || 0;
    this.pos = -2; this.mode = null; this.done = true; this.vnKey = null;
    this.lightKeys();
    this.draw();
  };

  Game.prototype.start = function (mode) {
    var self = this, song = this.song;
    if (!song) return;
    this.stop();
    this.mode = mode;
    this.rate = song.bpm / 60 * this.speed;                 // tempos por segundo
    var hands = this.hasLeft ? this.hands : 'R', violin = this.isViolin();
    this.notes.forEach(function (n) {
      n.user = mode !== 'listen' && (violin ? !n.acc : (hands === 'B' || hands === n.hand));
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
    // (no violino também há contagem antes de Ouvir, para preparar o instrumento)
    var lead = 2; this.clicks = []; this.clickIdx = 0;
    var ts = song.timeSig, unit = (ts[1] === 8 && ts[0] % 3 === 0) ? 1.5 : 4 / ts[1];
    var perBar = Math.max(1, Math.round(this.barLen / unit));
    var countIn = mode === 'play' || (violin && mode === 'listen');
    var metro = this.metro && mode !== 'learn';
    this.hasCount = countIn;
    if (countIn) {
      lead = this.barLen + (this.pickup > 0 ? Math.max(0, this.barLen - this.pickup) : 0);
      while (lead / this.rate < 1.6) lead += this.barLen;
    }
    if (countIn || metro) {
      // grelha de tempos alinhada com os compassos (o 1.º tempo completo é em this.pickup)
      var k0 = Math.ceil((-lead - this.pickup) / unit - 1e-6), end = metro ? this.total - 1e-6 : -1e-6;
      for (var k = k0; ; k++) {
        var p = this.pickup + k * unit;
        if (p > end || this.clicks.length > 4000) break;
        if (p < 0 && !countIn) continue;
        this.clicks.push({ pos: p, n: (((k % perBar) + perBar) % perBar) + 1, count: p < -1e-6 });
      }
    }
    this.pos = -lead; this.base = this.pos; this.anchor = nowSec();
    this.waiting = false; this.paused = false; this.done = false;
    this.score = 0; this.combo = 0; this.maxCombo = 0;
    this.nPerfect = 0; this.nGood = 0; this.nMiss = 0; this.nWrong = 0; this.nDone = 0; this.lastBowMidi = -1;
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
    this.view.clear();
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
    if (this.isViolin()) return s.notes.filter(function (n) { return !s.got[n.midi]; }).map(function (n) { return { string: n.s, semi: n.semi, finger: n.fin, midi: n.midi, bow: n.bow > 0 ? 'down' : 'up' }; });
    return s.notes.filter(function (n) { return !s.got[n.midi]; }).map(function (n) { return n.midi; });
  };

  /* ---------- entrada do utilizador ---------- */
  Game.prototype.flashKey = function (midi, cls, spot) {
    if (this.isViolin()) { if (spot) this.fb.flash(spot.s, spot.semi, cls); }
    else this.kb.flash(midi, cls);
  };
  /* arco (violino com "Tocar com arco"): ev = { kind: 'start'|'dir'|'cross'|'finger', s, semi, midi, dir }
   *  start = início de arcada, dir = mudança de direção, cross = mudança de corda, finger = mudança de dedo (ligado) */
  Game.prototype.onBow = function (ev) {
    if (this.done || this.paused || !this.isViolin() || !this.bow) return;
    var spot = { s: ev.s, semi: ev.semi };
    if (this.mode === 'play') {
      this._hit = false; this.onNote(ev.midi, spot);
      if (this._hit) this.fb.flashLane(ev.s, 'ok');
      return;
    }
    if (this.mode !== 'learn') return;
    var st = this.steps[this.stepIdx];
    if (!st) return;
    var E = st.notes[0];
    if (this.bowStrict && ev.kind === 'finger') return;            // com direção exigida não há ligados
    var pitchOk = ev.midi === E.midi, dirOk = !this.bowStrict || ev.dir === E.bow;
    if (pitchOk && dirOk) {
      this.lastBowMidi = ev.midi;
      this.onNote(ev.midi, spot);
      this.fb.flashLane(ev.s, 'ok');
      return;
    }
    if (ev.kind !== 'start' && ev.kind !== 'dir') return;          // passagens (corda/dedo) não contam como engano
    if (!pitchOk && ev.midi === this.lastBowMidi) return;          // ainda a tocar a nota anterior
    this.nWrong++;
    this.fb.flashLane(ev.s, 'wrong');
    this.fb.flash(ev.s, ev.semi, 'wrong');
    if (pitchOk) this.feedback(E.bow > 0 ? 'Arco para baixo ⊓' : 'Arco para cima V', 'fb-miss');
  };

  /* spot = { s, semi } quando a nota vem do braço do violino */
  Game.prototype.onNote = function (midi, spot) {
    if (this.done || this.paused) return;
    if (this.mode === 'learn') {
      var s = this.steps[this.stepIdx];
      if (!s) return;
      var hit = null;
      for (var i = 0; i < s.notes.length; i++) if (s.notes[i].midi === midi) hit = s.notes[i];
      if (hit) {
        if (s.got[midi]) return;
        s.got[midi] = true; hit.state = 1; this.nDone++; this._hit = true;
        this.flashKey(midi, 'ok', spot);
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
        this.flashKey(midi, 'wrong', spot);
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
        best.state = 1; this.combo++; this.nDone++; this._hit = true;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        var perfect = bestD <= PERFECT;
        if (perfect) this.nPerfect++; else this.nGood++;
        this.score += (perfect ? 100 : 60) + Math.min(50, this.combo * 2);
        this.flashKey(midi, 'ok', spot);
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
      while (this.clickIdx < this.clicks.length && this.clicks[this.clickIdx].pos <= pos + 0.12 * rate) {
        var c = this.clicks[this.clickIdx++];
        if (c.pos < pos - 0.5) continue;                       // atrasado (depois de uma pausa longa)
        P.Audio.click(P.Audio.now() + Math.max(0, (c.pos - pos) / rate), c.n === 1);
        if (c.count) {
          this.els.countdown.textContent = c.n;
          this.els.countdown.classList.remove('pop'); void this.els.countdown.offsetWidth; this.els.countdown.classList.add('pop');
        }
      }
      if (this.hasCount && pos >= -0.05 && this.els.countdown.textContent) this.els.countdown.textContent = '';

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
        } else if (this.instrument === 'violin' && !n.acc) {
          n.sched = true;
          P.Audio.playViolin(n.midi, P.Audio.now() + Math.max(0, (n.start - pos) / rate), n.dur / rate * 0.96, 0.85);
        } else {
          n.sched = true;
          P.Audio.play(n.midi, P.Audio.now() + Math.max(0, (n.start - pos) / rate), n.dur / rate * 0.92, n.acc ? 0.5 : this.mode === 'listen' ? 0.75 : 0.55);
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

  /* violino: acende o sítio da nota atual, mostra a seguinte a meia-luz e atualiza os cartões grandes */
  Game.prototype.lightViolin = function () {
    var mel = this.melody || [], pos = this.pos, map = {}, cur = null, nxt = null, i, n, sounding = false;
    if (this.mode === 'learn') {
      var s = this.steps[this.stepIdx];
      if (s) { cur = s.notes[0]; sounding = true; }
      var s2 = this.steps[this.stepIdx + 1];
      if (s2) nxt = s2.notes[0];
    } else {
      for (i = 0; i < mel.length; i++) {
        n = mel[i];
        if (n.start + n.dur - Math.min(0.12, n.dur * 0.25) <= pos) continue;
        cur = n; nxt = mel[i + 1] || null;
        sounding = n.start <= pos;
        break;
      }
    }
    if (cur) map[cur.s * 10 + cur.semi] = sounding ? (this.mode === 'learn' ? 'lit target' : 'lit') : 'next';
    if (nxt && sounding && !(nxt.s === cur.s && nxt.semi === cur.semi)) map[nxt.s * 10 + nxt.semi] = 'next';
    this.fb.setLit(map);
    var key = (cur ? mel.indexOf(cur) : -1) + '|' + (sounding ? 1 : 0) + '|' + this.mode + '|' + this.bow;
    if (key !== this.vnKey) {
      this.vnKey = key;
      this.fb.setBowTarget(cur && this.bow ? cur.s : -1, cur ? cur.bow : 0, !sounding);
      if (this.onViolinNote) this.onViolinNote(cur, nxt, sounding);
    }
  };

  Game.prototype.lightKeys = function () {
    if (this.isViolin()) return this.lightViolin();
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
    if (this.isViolin()) return;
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
    this.view.setLit({});
    this.els.waitHint.classList.remove('show');
    this.els.progress.style.width = '100%';
    var res = { mode: this.mode, total: this.userTotal, stars: 0, instrument: this.instrument };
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

  var FONT = 'ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
  /* violino: 4 faixas = 4 cordas (alinhadas com o braço por baixo); cada barra mostra o número do dedo */
  Game.prototype.drawViolin = function () {
    var g = this.g, W = this.W, H = this.H, V = P.Violin, fb = this.fb, pos = this.pos, i, n, s, ln;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var bps = this.song.bpm / 60, ppb = H / (VIOLIN_VISIBLE_SEC * bps), visBeats = H / ppb;
    for (s = 0; s < 4; s++) {
      ln = fb.lane(s);
      g.globalAlpha = 0.07; g.fillStyle = V.STR_COL[s]; g.fillRect(ln.x + 2, 0, ln.w - 4, H);
      g.globalAlpha = 0.45; g.fillRect(Math.round(ln.x + ln.w / 2) - 1, 0, 2, H);
      g.globalAlpha = 1;
    }
    var b0 = Math.ceil((pos - this.pickup) / this.barLen), y;
    g.fillStyle = 'rgba(255,255,255,.14)';
    for (i = b0; i < b0 + 64; i++) {
      var bt = this.pickup + i * this.barLen;
      if (bt > pos + visBeats || bt > this.total + 1e-6) break;
      if (bt < -1e-6) continue;
      y = H - (bt - pos) * ppb;
      g.fillRect(0, Math.round(y) - 1, W, 2);
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var mel = this.melody || [];
    for (i = 0; i < mel.length; i++) {
      n = mel[i];
      if (n.start > pos + visBeats) break;
      if (n.start + n.dur < pos) continue;
      ln = fb.lane(n.s);
      var w = Math.min(ln.w * 0.66, 120), x = ln.x + (ln.w - w) / 2;
      var yb = H - (n.start - pos) * ppb, h = Math.max(20, n.dur * ppb - 4), yt = yb - h;
      var fs = Math.max(15, Math.min(40, w * 0.5, h - 6));
      var alpha = 1;
      if (n.state === 1 && this.mode === 'play') alpha = 0.35;
      if (n.state === 2) alpha = 0.3;
      g.globalAlpha = alpha;
      if (n.start <= pos && n.state !== 2) { g.shadowColor = V.STR_COL[n.s]; g.shadowBlur = 16; }
      g.fillStyle = n.state === 2 ? '#8a8fa8' : V.STR_COL[n.s];
      rr(g, x, yt, w, h, 10); g.fill();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,255,255,.25)';
      rr(g, x + 3, yt + 3, Math.max(3, w * 0.16), Math.max(3, h - 6), 5); g.fill();
      // número do dedo, junto à base da barra (visível até a barra sair)
      var ty = Math.min(yb, H) - fs * 0.5 - 5;
      if (ty - fs * 0.5 > yt - 1) {
        g.fillStyle = 'rgba(30,16,60,.9)';
        if (this.bow && w >= 48) {                               // dedo + arcada (⊓ / V)
          var f2 = Math.min(fs, w * 0.36);
          g.font = '900 ' + f2 + 'px ' + FONT;
          g.fillText(String(n.fin), x + w * 0.34, ty);
          g.font = '800 ' + (f2 * 0.82) + 'px ' + FONT;
          g.fillText(n.bow > 0 ? '⊓' : 'V', x + w * 0.7, ty);
        } else {
          g.font = '900 ' + fs + 'px ' + FONT;
          g.fillText(String(n.fin), x + w / 2, ty);
        }
      }
      g.globalAlpha = 1;
    }
    var grad = g.createLinearGradient(0, H - 10, 0, H);
    grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(255,255,255,.45)');
    g.fillStyle = grad; g.fillRect(0, H - 10, W, 10);
  };

  Game.prototype.draw = function () {
    var g = this.g, W = this.W, H = this.H, kb = this.kb;
    if (!W || !H || !this.song) return;
    if (this.isViolin()) return this.drawViolin();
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
