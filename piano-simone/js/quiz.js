/* Piano da Simone — mini-jogo "Adivinha a nota". */
(function () {
  'use strict';
  var P = window.Piano = window.Piano || {};
  var WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function Quiz(kb, els, store) {
    this.kb = kb; this.els = els; this.store = store;
    this.streak = 0; this.timer = 0; this.q = null; this.locked = false; this.count = 0;
    var self = this;
    els.opts.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-pc]') : null;
      if (b) self.answerName(+b.getAttribute('data-pc'), b);
    });
  }
  Quiz.prototype.start = function () {
    this.kb.setRange(60, 83);
    this.kb.setLabels(false);
    this.streak = 0; this.count = 0; this.last = -1;
    this.render();
    this.next();
  };
  Quiz.prototype.stop = function () { clearTimeout(this.timer); this.kb.clear(); this.q = null; };
  Quiz.prototype.render = function () {
    this.els.streak.textContent = this.streak;
    this.els.best.textContent = this.store.get('quizBest', 0);
  };
  Quiz.prototype.next = function () {
    clearTimeout(this.timer);
    this.locked = false;
    this.kb.clear();
    this.els.fb.textContent = ''; this.els.fb.className = 'quiz-fb';
    var whites = [];
    for (var m = this.kb.lo; m <= this.kb.hi; m++) if (!P.isBlack(m)) whites.push(m);
    var midi;
    do { midi = whites[Math.floor(Math.random() * whites.length)]; } while (midi === this.last);
    this.last = midi;
    var type = (this.count++ % 2 === 0) ? 'name' : 'key';
    this.q = { type: type, midi: midi, pc: midi % 12 };
    if (type === 'name') {
      this.els.q.innerHTML = 'Que nota é esta? <button class="pill-btn" id="quiz-hear">🔊 Ouvir</button>';
      var pcs = shuffle(WHITE_PCS.filter(function (p) { return p !== midi % 12; })).slice(0, 3);
      pcs.push(midi % 12); shuffle(pcs);
      this.els.opts.innerHTML = pcs.map(function (p) { return '<button class="quiz-opt" data-pc="' + p + '">' + P.NAMES[p] + '</button>'; }).join('');
      var lit = {}; lit[midi] = 'lit-r target'; this.kb.setLit(lit);
      var hear = document.getElementById('quiz-hear');
      if (hear) hear.onclick = function () { P.Audio.unlock(); P.Audio.play(midi, 0, 0.8, 0.8); };
      if (P.Audio.running()) P.Audio.play(midi, 0, 0.8, 0.8);
    } else {
      this.els.q.innerHTML = 'Onde está o <b class="quiz-note">' + P.NAMES[midi % 12] + '</b>? Carrega na tecla!';
      this.els.opts.innerHTML = '';
    }
  };
  Quiz.prototype.result = function (ok) {
    var self = this, q = this.q;
    this.locked = true;
    if (ok) {
      this.streak++;
      if (this.streak > this.store.get('quizBest', 0)) this.store.set('quizBest', this.streak);
      this.els.fb.textContent = ['Boa! 🎉', 'Isso mesmo! ⭐', 'Muito bem! 👏', 'Certo! 🌟'][Math.floor(Math.random() * 4)];
      this.els.fb.className = 'quiz-fb good';
      if (this.streak % 5 === 0) P.Audio.jingle();
    } else {
      this.streak = 0;
      this.els.fb.textContent = 'Era o ' + P.NAMES[q.pc] + '. Tenta a próxima! 💪';
      this.els.fb.className = 'quiz-fb bad';
      var lit = {};
      for (var m = this.kb.lo; m <= this.kb.hi; m++) if (m % 12 === q.pc) lit[m] = 'lit-l target';
      this.kb.setLit(lit);
    }
    this.kb.setLabels(true);
    this.render();
    this.timer = setTimeout(function () { self.kb.setLabels(false); self.next(); }, ok ? 1000 : 2200);
  };
  Quiz.prototype.answerName = function (pc, btn) {
    if (this.locked || !this.q || this.q.type !== 'name') return;
    P.Audio.unlock();
    var ok = pc === this.q.pc;
    btn.classList.add(ok ? 'right' : 'wrong');
    if (!ok) {
      var r = this.els.opts.querySelector('[data-pc="' + this.q.pc + '"]');
      if (r) r.classList.add('right');
    }
    P.Audio.play(this.q.midi, 0, 0.6, 0.7);
    this.result(ok);
  };
  /* tecla tocada no teclado */
  Quiz.prototype.onNote = function (midi) {
    if (this.locked || !this.q || this.q.type !== 'key') return;
    var ok = midi % 12 === this.q.pc;
    this.kb.flash(midi, ok ? 'ok' : 'wrong');
    this.result(ok);
  };
  P.Quiz = Quiz;
})();
