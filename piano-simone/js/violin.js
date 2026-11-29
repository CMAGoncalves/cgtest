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
  var BOW_NUT = 12, BOW_CELL = 88 / 7;              // modo arco: pestana a 12 %, 7 células iguais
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
    // zona do arco (mão direita): 4 faixas horizontais, Sol em cima … Mi em baixo.
    // Dedo a andar para a DIREITA = arco para baixo ⊓ (do talão para a ponta); para a ESQUERDA = arco para cima V.
    html += '<div class="bow-zone"><div class="bow-strip"></div><div class="bow-lanes"><i class="bow-bridge"></i><span class="bow-f bow-f1">ƒ</span><span class="bow-f bow-f2">ƒ</span>';
    for (s = 0; s < 4; s++) html += '<div class="bow-lane" data-bow-string="' + s + '" data-s="' + s + '"><i class="bow-line"></i><b class="bow-name">' + STR_NAMES[s] + '</b><span class="bow-arrow"></span></div>';
    html += '<div class="bow-stick"><i class="bow-wood"></i><i class="bow-hair"></i><i class="bow-tip"></i><i class="bow-frog"></i></div><div class="bow-live"></div></div>' +
      '<div class="bow-foot"><span><i>talão</i> ← <b>V</b> arco para cima</span><span>arco para baixo <b>⊓</b> → <i>ponta</i></span></div></div>';
    root.innerHTML = html;
    this.left = root.querySelector('.vn-left'); this.right = root.querySelector('.vn-right');
    this.col = root.querySelector('.vn-col'); this.top = root.querySelector('.vn-top');
    this.board = root.querySelector('.vn-board');
    this.spots = {}; this.litNow = {}; this.flashT = {};
    var els = this.board.querySelectorAll('.vn-spot');
    for (var i = 0; i < els.length; i++) this.spots[els[i].getAttribute('data-s') * 10 + (+els[i].getAttribute('data-semi'))] = els[i];
    this.width = 0; this.onLayout = null; this.handler = null; this.sp = null;
    this.bow = false; this.held = {}; this.onBow = null; this.onBowStop = null; this.bp = null;
    this.bowZone = root.querySelector('.bow-zone'); this.bowLanes = root.querySelector('.bow-lanes');
    this.bowStrip = root.querySelector('.bow-strip');
    this.bowStick = root.querySelector('.bow-stick'); this.bowLive = root.querySelector('.bow-live');
    this.lanes = this.bowLanes.querySelectorAll('.bow-lane');
    this.initBow();
    this.setSpelling(null);
    this.place();

    var ptrs = {};
    function spotAt(x, y) {
      var el = document.elementFromPoint(x, y);
      var k = el && el.closest ? el.closest('.vn-spot') : null;
      return (k && self.board.contains(k)) ? k : null;
    }
    function on(id, k) {
      var midi = +k.getAttribute('data-midi');
      k.classList.add('down');
      if (self.bow) { self.held[id] = k; self.fingerChanged(); return; }   // com arco: o dedo só "pisa" a corda, sem som
      P.Audio.unlock();
      P.Audio.violinOn('p' + id, midi, 0.85);
      if (self.handler) self.handler(midi, { s: +k.getAttribute('data-s'), semi: +k.getAttribute('data-semi') });
    }
    function off(id, k) {
      k.classList.remove('down');
      if (id in self.held) { delete self.held[id]; self.fingerChanged(); }
      P.Audio.violinOff('p' + id);
    }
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
    this.root.style.setProperty('--u', Math.max(2, Math.min(h / 100, w / 4 / 14.5)).toFixed(2) + 'px');
    // com arco: sítios grandes (≥ 64 px quando cabe), limitados pela célula e pela largura da corda
    this.root.style.setProperty('--dot', Math.max(30, Math.min(h * BOW_CELL / 100 * 0.95, w / 4 * 0.66, 92)).toFixed(1) + 'px');
    var bl = this.bowLanes.clientWidth;
    if (bl) this.root.style.setProperty('--bowlen', bl + 'px');         // o arco tem o comprimento da faixa
    if (this.onLayout) this.onLayout();
  };
  /* posições dos sítios: sem arco, distâncias proporcionais às reais; com arco, células iguais e grandes
   * (cada meio-tom continua a ter o seu sítio; a célula inteira é zona de toque) */
  Fingerboard.prototype.place = function () {
    var bow = this.bow, k, el, n, y, h, i;
    for (k in this.spots) {
      el = this.spots[k]; n = +el.getAttribute('data-semi');
      if (bow) { h = n === 0 ? BOW_NUT : BOW_CELL; y = n === 0 ? BOW_NUT / 2 : BOW_NUT + (n - 0.5) * BOW_CELL; }
      else {
        y = yOf(n);
        h = n === 0 ? NUT : n === 7 ? yOf(7) - yOf(6) : n === 1 ? yOf(2) - yOf(1) : (yOf(n + 1) - yOf(n - 1)) / 2;
      }
      el.style.top = (y - h / 2).toFixed(2) + '%'; el.style.height = h.toFixed(2) + '%';
    }
    var tapes = this.board.querySelectorAll('.vn-tape'), T = [2, 4, 5, 7];
    for (i = 0; i < tapes.length; i++) tapes[i].style.top = (bow ? BOW_NUT + (T[i] - 0.5) * BOW_CELL : yOf(T[i])).toFixed(2) + '%';
    this.board.querySelector('.vn-nut').style.top = (bow ? BOW_NUT : NUT) + '%';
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
  /* ---------- arco ---------- */
  var DIR_TXT = { '1': '⊓ arco para baixo', '-1': 'V arco para cima' };
  Fingerboard.prototype.setBow = function (on) {
    on = !!on;
    if (this.releaseAll) this.releaseAll();
    this.stopStroke(); this.bp = null; this.held = {};
    this.bow = on;
    this.root.classList.toggle('bow-on', on);
    this.place();
    this.bowStick.classList.remove('show');
    this.setBowTarget(-1, 0);
    this.layout();
    if (on) {                                          // arco pousado, sempre à vista, até ao primeiro golpe
      var self = this;
      requestAnimationFrame(function () {
        var r = self.bowLanes.getBoundingClientRect();
        if (r.width) self.bowStick.style.transform = 'translate(' + (r.width * 0.82).toFixed(1) + 'px,' + (1.5 * r.height / 4).toFixed(1) + 'px)';
      });
    }
  };
  /* nota que soa numa corda: o dedo pisado mais alto, ou a corda solta */
  Fingerboard.prototype.semiOn = function (s) {
    var best = 0;
    for (var id in this.held) {
      var k = this.held[id];
      if (+k.getAttribute('data-s') === s) best = Math.max(best, +k.getAttribute('data-semi'));
    }
    return best;
  };
  Fingerboard.prototype.bowState = function () {
    var b = this.bp;
    return b && b.sounding ? { sounding: true, s: b.s, midi: b.midi, dir: b.dir } : { sounding: false };
  };
  Fingerboard.prototype.emitBow = function (kind) {
    var b = this.bp;
    this.bowLive.textContent = DIR_TXT[b.dir] || '';
    this.bowLive.className = 'bow-live show ' + (b.dir > 0 ? 'down' : 'up');
    this.bowLive.setAttribute('data-dir', b.dir > 0 ? 'down' : 'up');
    for (var i = 0; i < 4; i++) this.lanes[i].classList.toggle('bowing', i === b.s);
    if (this.onBow) this.onBow({ kind: kind, s: b.s, semi: b.midi - OPEN[b.s], midi: b.midi, dir: b.dir });
  };
  Fingerboard.prototype.fingerChanged = function () {
    var b = this.bp;
    if (!b || !b.sounding) return;
    var m = OPEN[b.s] + this.semiOn(b.s);
    if (m === b.midi) return;
    b.midi = m;
    P.Audio.violinPitch('bow', m);                     // ligado: muda a nota sem novo ataque
    this.emitBow('finger');
  };
  Fingerboard.prototype.stopStroke = function () {
    var b = this.bp;
    clearTimeout(this.bowTimer);
    if (!b || !b.sounding) return;
    b.sounding = false; b.moved = 0; b.rev = 0; b.try = 0;
    clearInterval(this.bowTick);
    P.Audio.violinOff('bow', 0.035);                   // desvanece em ~100 ms
    this.bowLive.classList.remove('show');
    for (var i = 0; i < 4; i++) this.lanes[i].classList.remove('bowing');
    if (this.onBowStop) this.onBowStop();
  };
  /* volume do arco: segue a velocidade suavizada; com o dedo parado na faixa o som vai baixando (~350 ms)
   * até um mínimo e só se cala ao levantar o dedo ou após ~600 ms sem movimento */
  Fingerboard.prototype.bowLevel = function () {
    var b = this.bp;
    if (!b || !b.sounding) { clearInterval(this.bowTick); return; }
    var idle = performance.now() - b.last;
    if (idle > 600) { this.stopStroke(); return; }
    var lv = Math.max(0.6, Math.min(1.15, 0.6 + b.speed / 1500 * 0.55));
    if (idle > 70) { lv = 0.16 + (lv - 0.16) * Math.max(0, 1 - (idle - 70) / 350); b.speed *= 0.9; }
    P.Audio.violinLevel('bow', lv);
  };
  Fingerboard.prototype.flashLane = function (s, cls) {
    var el = this.lanes[s]; if (!el) return;
    el.classList.remove('ok', 'wrong');
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(el._ft);
    el._ft = setTimeout(function () { el.classList.remove(cls); }, 420);
  };
  /* seta na faixa da corda da nota atual: dir 1 = ⊓ (para a direita), -1 = V (para a esquerda) */
  Fingerboard.prototype.setBowTarget = function (s, dir, dim) {
    for (var i = 0; i < 4; i++) {
      var el = this.lanes[i], on = i === s;
      el.classList.toggle('target', on && !dim);
      el.classList.toggle('prep', on && !!dim);
      el.querySelector('.bow-arrow').textContent = on ? (dir > 0 ? '⊓ →' : dir < 0 ? '← V' : '') : '';
      if (on) el.setAttribute('data-bow-dir', dir > 0 ? 'down' : 'up'); else el.removeAttribute('data-bow-dir');
    }
  };
  Fingerboard.prototype.initBow = function () {
    var self = this, el = this.bowLanes;
    function laneAt(e) {
      var r = el.getBoundingClientRect();
      if (r.height > 0 && e.clientY >= r.top && e.clientY <= r.bottom && (e.clientX || e.clientY)) {
        return Math.max(0, Math.min(3, Math.floor((e.clientY - r.top) / (r.height / 4))));
      }
      var k = e.target && e.target.closest ? e.target.closest('.bow-lane') : null;    // eventos sintéticos sem coordenadas
      if (k) return +k.getAttribute('data-bow-string');
      if (r.height > 0 && self.bp) return e.clientY < r.top ? 0 : 3;
      return self.bp ? self.bp.s : 0;
    }
    function stick(e, s) {
      var r = el.getBoundingClientRect(), st = self.bowStick;
      st.classList.add('show');
      st.style.transform = 'translate(' + (e.clientX - r.left).toFixed(1) + 'px,' + ((s + 0.5) * r.height / 4).toFixed(1) + 'px)';
    }
    el.addEventListener('pointerdown', function (e) {
      if (!self.bow || self.bp) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      P.Audio.unlock();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      var s = laneAt(e);
      self.bp = { id: e.pointerId, x: e.clientX, t: performance.now(), s: s, dir: 0, moved: 0, rev: 0, speed: 0, sounding: false, midi: 0, try: 0, last: performance.now() };
      stick(e, s);
    });
    el.addEventListener('pointermove', function (e) {
      var b = self.bp;
      if (!b || b.id !== e.pointerId) return;
      var s = laneAt(e), dx = e.clientX - b.x, t = performance.now();
      stick(e, s);
      if (Math.abs(dx) < 1) return;                               // tremor: ignora (não conta como movimento)
      var d = dx > 0 ? 1 : -1, v = Math.abs(dx) / Math.max(4, t - b.t) * 1000;
      b.speed = b.speed * 0.72 + v * 0.28;                         // velocidade do arco, suavizada
      b.last = t;
      b.x = e.clientX; b.t = t;
      if (!b.sounding) {
        if (d !== b.try) { b.try = d; b.moved = 0; }
        b.moved += Math.abs(dx);
        if (b.moved >= 5) {                                       // início da arcada
          b.sounding = true; b.s = s; b.dir = d; b.rev = 0;
          b.midi = OPEN[s] + self.semiOn(s);
          P.Audio.violinOn('bow', b.midi, 0.85);
          self.emitBow('start');
          clearInterval(self.bowTick);
          self.bowTick = setInterval(function () { self.bowLevel(); }, 40);
        }
      } else if (s !== b.s) {                                     // mudança de corda
        b.s = s; b.dir = d; b.rev = 0;
        b.midi = OPEN[s] + self.semiOn(s);
        P.Audio.violinOn('bow', b.midi, 0.85);
        self.emitBow('cross');
      } else if (d !== b.dir) {                                   // mudança de direção: rearticula
        b.rev += Math.abs(dx);
        if (b.rev >= 6) { b.dir = d; b.rev = 0; P.Audio.violinDip('bow'); self.emitBow('dir'); }
      } else b.rev = 0;
    });
    function end(e) {
      var b = self.bp;
      if (!b || b.id !== e.pointerId) return;
      self.stopStroke();
      self.bp = null;
      self.bowStick.classList.remove('show');
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
  };

  Fingerboard.prototype.clear = function () {
    this.stopStroke();
    this.setLit({});
    for (var k in this.spots) this.spots[k].classList.remove('down', 'ok', 'wrong');
    if (this.releaseAll) this.releaseAll();
  };
  P.Fingerboard = Fingerboard;
})();
