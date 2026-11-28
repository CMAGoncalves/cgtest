/* Piano da Simone — modo violino: nota → (corda, dedo) na 1.ª posição e o braço do violino no ecrã.
 * Piano.Violin       — mapeamento, nomes, cores
 * Piano.Fingerboard  — braço com 4 cordas (Sol Ré Lá Mi, como a violinista as vê) e sítios dos dedos
 */
(function () {
  'use strict';
  var P = window.Piano = window.Piano || {};
  var OPEN = [55, 62, 69, 76];                       // Sol3 Ré4 Lá4 Mi5
  var STR_NAMES = ['Sol', 'Ré', 'Lá', 'Mi'];
  var STR_COL = ['#ffb300', '#4fc3f7', '#b388ff', '#f06292'];
  var FINGER = [0, 1, 1, 2, 2, 3, 3, 4];             // meios-tons acima da corda solta → dedo
  var QUAL = ['corda solta', '1.º dedo baixo', '1.º dedo', '2.º dedo baixo', '2.º dedo alto', '3.º dedo', '3.º dedo alto', '4.º dedo'];
  var SHORT = ['0', '1 baixo', '1', '2 baixo', '2 alto', '3', '3 alto', '4'];
  var SHARP = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
  var FLAT = ['Dó', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Sol♭', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];
  var DEF_FLAT = { 3: 1, 10: 1 };                    // por omissão: Mi♭ e Si♭; o resto com sustenidos
  var LO = 55, HI = 83;

  /* midi → { s: corda 0..3 (Sol..Mi), semi: meios-tons acima da corda solta, finger: 0..4 } ou null */
  function map(midi, use4) {
    if (midi < LO || midi > HI) return null;
    var s = 3;
    while (s > 0 && OPEN[s] > midi) s--;
    var semi = midi - OPEN[s];
    if (use4 && semi === 0 && s > 0) { s--; semi = 7; }   // 4.º dedo em vez de corda solta
    return { s: s, semi: semi, finger: FINGER[semi], midi: midi };
  }
  /* ortografia (♯/♭) de cada nota, tirada do texto da melodia: { classe de altura: 'b' | '#' } */
  function spelling(track) {
    var sp = {}, re = /([A-G])([#b])-?\d/g, m, SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    while ((m = re.exec(String(track || '')))) {
      var pc = (SEMI[m[1]] + (m[2] === '#' ? 1 : 11)) % 12;
      if (!(pc in sp)) sp[pc] = m[2];
    }
    return sp;
  }
  function name(midi, sp) {
    var pc = ((midi % 12) + 12) % 12, a = sp && sp[pc];
    if (a === 'b' || (!a && DEF_FLAT[pc])) return FLAT[pc];
    return SHARP[pc];
  }
  /* melodia (nota de cima de cada acorde da mão direita) */
  function melody(song) {
    if (song._vnMel) return song._vnMel;
    var tr = PianoSongs.parseTrack(song.right), min = 127, max = 0;
    var ev = tr.events.map(function (e) {
      var m = e.midi[e.midi.length - 1];
      if (m < min) min = m; if (m > max) max = m;
      return { midi: m, start: e.start, dur: e.dur };
    });
    song._vnMel = { events: ev, total: tr.total, min: min, max: max, ok: ev.length > 0 && min >= LO && max <= HI };
    return song._vnMel;
  }
  P.Violin = {
    OPEN: OPEN, STR_NAMES: STR_NAMES, STR_COL: STR_COL, QUAL: QUAL, SHORT: SHORT, LO: LO, HI: HI,
    map: map, spelling: spelling, name: name, melody: melody,
    playable: function (song) { try { return melody(song).ok; } catch (e) { return false; } },
  };

  /* posição vertical (0..100 %) de cada sítio no braço: distâncias proporcionais às reais */
  var NUT = 14, SPAN = 79;
  function yOf(semi) {
    if (semi === 0) return NUT / 2;
    return NUT + (1 - Math.pow(2, -semi / 12)) / (1 - Math.pow(2, -7 / 12)) * SPAN;
  }

  function Fingerboard(root) {
    var self = this, s, n, html;
    this.root = root;
    root.classList.add('vn');
    html = '<div class="vn-side vn-left"></div><div class="vn-col"><div class="vn-top"></div><div class="vn-board">';
    [2, 4, 5, 7].forEach(function (t) { html += '<i class="vn-tape" style="top:' + yOf(t).toFixed(2) + '%"></i>'; });
    html += '<i class="vn-nut" style="top:' + NUT + '%"></i>';
    for (s = 0; s < 4; s++) html += '<i class="vn-string" data-s="' + s + '" style="left:' + (s * 25 + 12.5) + '%"></i>';
    for (s = 0; s < 4; s++) for (n = 0; n <= 7; n++) {
      var h = n === 0 ? NUT : (n === 7 ? yOf(7) - yOf(6) : (yOf(n + 1) - yOf(n - 1)) / 2);
      if (n === 1) h = (yOf(2) - yOf(1));
      html += '<div class="vn-spot" data-string="' + s + '" data-s="' + s + '" data-semi="' + n + '" data-finger="' + FINGER[n] + '" data-midi="' + (OPEN[s] + n) + '"' +
        ' style="left:' + s * 25 + '%;top:' + (yOf(n) - h / 2).toFixed(2) + '%;height:' + h.toFixed(2) + '%">' +
        '<span class="vn-dot"><b>' + FINGER[n] + '</b><small></small></span></div>';
    }
    html += '</div></div><div class="vn-side vn-right"></div>';
    root.innerHTML = html;
    this.left = root.querySelector('.vn-left'); this.right = root.querySelector('.vn-right');
    this.col = root.querySelector('.vn-col'); this.top = root.querySelector('.vn-top');
    this.board = root.querySelector('.vn-board');
    this.spots = {}; this.litNow = {}; this.flashT = {};
    var els = this.board.querySelectorAll('.vn-spot');
    for (var i = 0; i < els.length; i++) this.spots[els[i].getAttribute('data-s') * 10 + (+els[i].getAttribute('data-semi'))] = els[i];
    this.width = 0; this.onLayout = null; this.handler = null; this.sp = null;
    this.setSpelling(null);

    var ptrs = {};
    function spotAt(x, y) {
      var el = document.elementFromPoint(x, y);
      var k = el && el.closest ? el.closest('.vn-spot') : null;
      return (k && self.board.contains(k)) ? k : null;
    }
    function on(id, k) {
      var midi = +k.getAttribute('data-midi');
      k.classList.add('down');
      P.Audio.unlock();
      P.Audio.violinOn('p' + id, midi, 0.85);
      if (self.handler) self.handler(midi, { s: +k.getAttribute('data-s'), semi: +k.getAttribute('data-semi') });
    }
    function off(id, k) { k.classList.remove('down'); P.Audio.violinOff('p' + id); }
    this.board.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      var k = spotAt(e.clientX, e.clientY);
      ptrs[e.pointerId] = k;
      try { self.board.setPointerCapture(e.pointerId); } catch (err) {}
      if (k) on(e.pointerId, k);
    });
    this.board.addEventListener('pointermove', function (e) {
      if (!(e.pointerId in ptrs)) return;
      var cur = ptrs[e.pointerId], k = spotAt(e.clientX, e.clientY);
      if (k === cur) return;
      if (cur) off(e.pointerId, cur);
      ptrs[e.pointerId] = k;
      if (k) on(e.pointerId, k);                      // deslizar o dedo
    });
    function end(e) {
      if (!(e.pointerId in ptrs)) return;
      var cur = ptrs[e.pointerId];
      delete ptrs[e.pointerId];
      if (cur) off(e.pointerId, cur);
    }
    this.board.addEventListener('pointerup', end);
    this.board.addEventListener('pointercancel', end);
    this.board.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    this.board.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    this.releaseAll = function () {
      for (var id in ptrs) { if (ptrs[id]) off(id, ptrs[id]); }
      ptrs = {};
    };

    var pending = 0;
    function relayout() { if (pending) return; pending = requestAnimationFrame(function () { pending = 0; self.layout(); }); }
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(this.col);
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', function () { setTimeout(relayout, 250); });
  }

  Fingerboard.prototype.layout = function () {
    var w = this.col.clientWidth, h = this.board.clientHeight;
    if (!w || !h) return;
    this.width = w;
    // unidade para o tamanho dos sítios: limitada pela altura do braço e pela largura da corda
    this.root.style.setProperty('--u', Math.max(2, Math.min(h / 100, w / 4 / 13.5)).toFixed(2) + 'px');
    if (this.onLayout) this.onLayout();
  };
  Fingerboard.prototype.lane = function (s) { var w = this.width / 4; return { x: s * w, w: w }; };
  Fingerboard.prototype.setSpelling = function (sp) {
    this.sp = sp;
    for (var k in this.spots) {
      var el = this.spots[k], n = +el.getAttribute('data-semi');
      el.querySelector('small').textContent = P.Violin.name(+el.getAttribute('data-midi'), sp);
      if (n === 0) el.querySelector('b').textContent = '0';
    }
  };
  Fingerboard.prototype.setLabels = function (on) { this.root.classList.toggle('no-labels', !on); };
  Fingerboard.prototype.flash = function (s, semi, cls) {
    var key = s * 10 + semi, el = this.spots[key]; if (!el) return;
    el.classList.remove('ok', 'wrong');
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(this.flashT[key]);
    this.flashT[key] = setTimeout(function () { el.classList.remove(cls); }, 420);
  };
  /* map: (corda*10 + meios-tons) -> classes: "lit", "lit target", "next" */
  Fingerboard.prototype.setLit = function (map) {
    var k, el, old = this.litNow;
    for (k in old) if (old[k] !== map[k]) { el = this.spots[k]; if (el) el.classList.remove('lit', 'target', 'next'); }
    for (k in map) if (old[k] !== map[k]) { el = this.spots[k]; if (el) el.className += ' ' + map[k]; }
    this.litNow = map;
  };
  Fingerboard.prototype.clear = function () {
    this.setLit({});
    for (var k in this.spots) this.spots[k].classList.remove('down', 'ok', 'wrong');
    if (this.releaseAll) this.releaseAll();
  };
  P.Fingerboard = Fingerboard;
})();
