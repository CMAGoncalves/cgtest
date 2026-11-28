/* Piano da Simone — teclado virtual + entradas (toque, rato, teclado do computador, MIDI).
 * Piano.Keyboard(root)  — componente visual; cada tecla tem data-midi.
 * Piano.Input           — ponto único por onde passam todas as notas tocadas.
 * Piano.Keys            — mapeamento do teclado do computador.
 */
(function () {
  'use strict';
  var P = window.Piano = window.Piano || {};
  P.NAMES = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
  var BLACK = { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 };
  var BLACK_SHIFT = { 1: -0.08, 3: 0.08, 6: -0.1, 8: 0, 10: 0.1 };
  P.noteName = function (m) { return P.NAMES[((m % 12) + 12) % 12]; };
  P.isBlack = function (m) { return !!BLACK[((m % 12) + 12) % 12]; };

  /* Intervalo visível: min..max alargado a oitavas inteiras, mínimo 2 oitavas. */
  P.rangeFor = function (min, max) {
    var lo = Math.floor(min / 12) * 12;
    var hi = (max % 12 === 0 && max > lo) ? max : Math.floor(max / 12) * 12 + 11;
    if (hi - lo + 1 < 24) hi = lo + 23;
    return { lo: lo, hi: hi };
  };

  var coarse = false;
  try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch (e) {}

  function Keyboard(root) {
    var self = this;
    this.root = root;
    root.classList.add('kb');
    root.innerHTML = '<div class="kb-scroll"><div class="kb-inner"><div class="kb-top"></div><div class="kb-keys"></div></div></div>';
    this.scroll = root.querySelector('.kb-scroll');
    this.inner = root.querySelector('.kb-inner');
    this.top = root.querySelector('.kb-top');
    this.keysEl = root.querySelector('.kb-keys');
    this.lo = 48; this.hi = 84;
    this.keys = {}; this.rects = {}; this.litNow = {}; this.flashT = {};
    this.minKeyW = coarse ? 32 : 24;   // largura mínima quando há deslize
    this.fitKeyW = coarse ? 26 : 20;   // até aqui, encolhe para caber sem deslize
    this.width = 0;
    this.onLayout = null;
    this.labels = true;

    var ptrs = {};
    function keyAt(x, y) {
      var el = document.elementFromPoint(x, y);
      var k = el && el.closest ? el.closest('.key') : null;
      return (k && self.keysEl.contains(k)) ? +k.getAttribute('data-midi') : null;
    }
    this.keysEl.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      var m = keyAt(e.clientX, e.clientY);
      ptrs[e.pointerId] = m;
      try { self.keysEl.setPointerCapture(e.pointerId); } catch (err) {}
      if (m != null) P.Input.down(m);
    });
    this.keysEl.addEventListener('pointermove', function (e) {
      if (!(e.pointerId in ptrs)) return;
      var cur = ptrs[e.pointerId], m = keyAt(e.clientX, e.clientY);
      if (m === cur) return;
      if (cur != null) P.Input.up(cur);
      ptrs[e.pointerId] = m;
      if (m != null) P.Input.down(m);       // glissando
    });
    function end(e) {
      if (!(e.pointerId in ptrs)) return;
      var cur = ptrs[e.pointerId];
      delete ptrs[e.pointerId];
      if (cur != null) P.Input.up(cur);
    }
    this.keysEl.addEventListener('pointerup', end);
    this.keysEl.addEventListener('pointercancel', end);
    this.keysEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // iOS: impedir zoom por toque duplo / gestos em cima das teclas
    this.keysEl.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    this.keysEl.addEventListener('dblclick', function (e) { e.preventDefault(); });

    var pending = 0;
    function relayout() { if (pending) return; pending = requestAnimationFrame(function () { pending = 0; self.layout(); }); }
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(this.scroll);
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', function () { setTimeout(relayout, 250); });
    this.setRange(this.lo, this.hi);
  }

  Keyboard.prototype.setRange = function (lo, hi) {
    this.lo = lo; this.hi = hi;
    this.keys = {}; this.litNow = {};
    var html = '';
    for (var m = lo; m <= hi; m++) {
      var b = P.isBlack(m), pc = m % 12;
      html += '<div class="key ' + (b ? 'black' : 'white') + (m === 60 ? ' middle' : '') + '" data-midi="' + m + '" data-pc="' + pc + '">' +
        '<span class="hint"></span>' +
        (b ? '' : '<span class="lbl">' + P.NAMES[pc] + '</span>') + '</div>';
    }
    this.keysEl.innerHTML = html;
    var els = this.keysEl.children;
    for (var i = 0; i < els.length; i++) this.keys[+els[i].getAttribute('data-midi')] = els[i];
    this.layout();
    if (P.Keys && P.Input.kb === this) P.Keys.setRange(lo, hi);
  };

  Keyboard.prototype.layout = function () {
    var avail = this.scroll.clientWidth;
    if (!avail) return;
    var nWhite = 0, m;
    for (m = this.lo; m <= this.hi; m++) if (!P.isBlack(m)) nWhite++;
    var W = avail / nWhite >= this.fitKeyW ? avail : Math.ceil(nWhite * this.minKeyW);
    var ww = W / nWhite, bw = ww * 0.6, i = 0;
    this.inner.style.width = W + 'px';
    this.width = W; this.whiteW = ww;
    this.rects = {};
    for (m = this.lo; m <= this.hi; m++) {
      var el = this.keys[m], x, w, black = P.isBlack(m);
      if (black) { w = bw; x = i * ww - bw / 2 + BLACK_SHIFT[m % 12] * ww; }
      else { w = ww; x = i * ww; i++; }
      el.style.left = x.toFixed(2) + 'px';
      el.style.width = w.toFixed(2) + 'px';
      this.rects[m] = { x: x, w: w, black: black };
    }
    this.root.classList.toggle('narrow', ww < 34);
    this.root.classList.toggle('tiny', ww < 28);
    this.root.classList.toggle('scrollable', W > avail + 1);
    if (this.onLayout) this.onLayout();
  };

  Keyboard.prototype.rect = function (m) { return this.rects[m]; };
  Keyboard.prototype.setLabels = function (on) { this.labels = !!on; this.root.classList.toggle('no-labels', !on); };
  Keyboard.prototype.press = function (m, on) { var el = this.keys[m]; if (el) el.classList.toggle('down', !!on); };
  Keyboard.prototype.flash = function (m, cls) {
    var el = this.keys[m], self = this; if (!el) return;
    el.classList.remove('ok', 'wrong');
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(this.flashT[m]);
    this.flashT[m] = setTimeout(function () { el.classList.remove(cls); }, 380);
  };
  /* map: midi -> classes ("lit-r", "lit-l", "lit-r target", …) */
  Keyboard.prototype.setLit = function (map) {
    var m, el, old = this.litNow;
    for (m in old) if (old[m] !== map[m]) { el = this.keys[m]; if (el) el.classList.remove('lit-r', 'lit-l', 'target'); }
    for (m in map) if (old[m] !== map[m]) { el = this.keys[m]; if (el) el.className += ' ' + map[m]; }
    this.litNow = map;
  };
  Keyboard.prototype.clear = function () {
    this.setLit({});
    for (var m in this.keys) this.keys[m].classList.remove('down', 'ok', 'wrong');
  };
  Keyboard.prototype.scrollToMidi = function (a, b, smooth) {
    var ra = this.rects[a], rb = this.rects[b == null ? a : b];
    if (!ra || !rb) return;
    var cw = this.scroll.clientWidth, c = (ra.x + rb.x + rb.w) / 2;
    var left = Math.max(0, Math.min(this.width - cw, c - cw / 2));
    try { this.scroll.scrollTo({ left: left, behavior: smooth ? 'smooth' : 'auto' }); }
    catch (e) { this.scroll.scrollLeft = left; }
  };
  Keyboard.prototype.setHints = function (map) {
    for (var m in this.keys) {
      var h = this.keys[m].firstChild;
      var t = map[m] || '';
      if (h.textContent !== t) h.textContent = t;
    }
  };
  P.Keyboard = Keyboard;

  /* ---------- ponto único de entrada das notas ---------- */
  P.Input = {
    kb: null, handler: null, counts: {},
    setActive: function (kb, handler) {
      this.releaseAll();
      this.kb = kb; this.handler = handler || null;
      if (kb) { P.Keys.setRange(kb.lo, kb.hi); }
    },
    down: function (m, vel) {
      P.Audio.unlock();
      this.counts[m] = (this.counts[m] || 0) + 1;
      P.Audio.noteOn(m, vel);
      if (this.kb) this.kb.press(m, true);
      if (this.handler) this.handler(m);
    },
    up: function (m) {
      if (!this.counts[m]) return;
      if (--this.counts[m] > 0) return;
      delete this.counts[m];
      P.Audio.noteOff(m);
      if (this.kb) this.kb.press(m, false);
    },
    releaseAll: function () {
      for (var m in this.counts) { P.Audio.noteOff(+m); if (this.kb) this.kb.press(+m, false); }
      this.counts = {};
    },
  };

  /* ---------- teclado do computador ----------
   * Fila de baixo (Z S X D C V G B H N J M , L .) = oitava base
   * Fila de cima  (Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0 P) = oitava seguinte
   * Setas ← → mudam a oitava base.
   */
  var CODES = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11,
    Comma: 12, KeyL: 13, Period: 14,
    KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21,
    Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28,
  };
  var HINT_ORDER = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM',
    'KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];
  var heldCodes = {};
  P.Keys = {
    base: 48, lo: 48, hi: 84, used: false,
    setRange: function (lo, hi) {
      this.lo = lo; this.hi = hi;
      this.base = Math.max(lo, Math.min(48, hi - 28));
      this.refreshHints();
    },
    shift: function (d) {
      var b = this.base + d * 12;
      if (b < this.lo || b > this.hi - 11) return;
      this.base = b; this.refreshHints();
    },
    refreshHints: function () {
      var kb = P.Input.kb; if (!kb || !this.used) return;
      var map = {}, base = this.base;
      HINT_ORDER.forEach(function (c) { map[base + CODES[c]] = c.replace('Key', '').replace('Digit', ''); });
      kb.setHints(map);
    },
  };
  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!P.Input.kb) return;
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { P.Keys.shift(e.code === 'ArrowLeft' ? -1 : 1); e.preventDefault(); return; }
    if (!(e.code in CODES)) return;
    e.preventDefault();
    if (e.repeat || heldCodes[e.code] != null) return;
    if (!P.Keys.used) { P.Keys.used = true; document.body.classList.add('show-hints'); P.Keys.refreshHints(); }
    var m = P.Keys.base + CODES[e.code];
    if (m < P.Input.kb.lo || m > P.Input.kb.hi) return;
    heldCodes[e.code] = m;
    P.Input.down(m);
  });
  window.addEventListener('keyup', function (e) {
    var m = heldCodes[e.code];
    if (m == null) return;
    delete heldCodes[e.code];
    P.Input.up(m);
  });
  window.addEventListener('blur', function () { heldCodes = {}; P.Input.releaseAll(); });

  /* ---------- Web MIDI (opcional, falha em silêncio) ---------- */
  P.Midi = {
    supported: !!navigator.requestMIDIAccess,
    connected: false,
    connect: function (cb) {
      if (!navigator.requestMIDIAccess) { if (cb) cb(false); return; }
      try {
        navigator.requestMIDIAccess().then(function (acc) {
          function hook() {
            var n = 0;
            acc.inputs.forEach(function (inp) { n++; inp.onmidimessage = onMsg; });
            if (cb) cb(true, n);
          }
          acc.onstatechange = hook; hook();
          P.Midi.connected = true;
        }, function () { if (cb) cb(false); });
      } catch (e) { if (cb) cb(false); }
    },
    /* liga sozinho se a permissão já tiver sido dada */
    auto: function (cb) {
      try {
        if (!navigator.permissions || !navigator.requestMIDIAccess) return;
        navigator.permissions.query({ name: 'midi' }).then(function (st) {
          if (st.state === 'granted') P.Midi.connect(cb);
        }, function () {});
      } catch (e) {}
    },
  };
  function onMsg(ev) {
    var d = ev.data; if (!d || d.length < 3) return;
    var cmd = d[0] & 0xf0, m = d[1], v = d[2];
    if (cmd === 0x90 && v > 0) P.Input.down(m, 0.35 + 0.65 * v / 127);
    else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) P.Input.up(m);
  }
})();
