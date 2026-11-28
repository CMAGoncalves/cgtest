/* Piano da Simone — ecrãs, escolha de músicas, opções, resultados. */
(function () {
  'use strict';
  var P = window.Piano = window.Piano || {};
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- memória (localStorage) ---------- */
  var KEY = 'pianoDaSimone.v1';
  var Store = {
    data: { stars: {} },
    load: function () {
      try { var d = JSON.parse(localStorage.getItem(KEY) || '{}'); if (d && typeof d === 'object') this.data = d; } catch (e) {}
      if (!this.data.stars || typeof this.data.stars !== 'object') this.data.stars = {};
    },
    save: function () { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {} },
    get: function (k, def) { return k in this.data ? this.data[k] : def; },
    set: function (k, v) { this.data[k] = v; this.save(); },
    stars: function (id) { return this.data.stars[id] || 0; },
    setStars: function (id, n) { if (n > this.stars(id)) { this.data.stars[id] = n; this.save(); return true; } return false; },
  };
  Store.load();
  P.Store = Store;

  var LEVELS = {
    1: { name: 'Muito fácil', ico: '🐣' }, 2: { name: 'Fácil', ico: '🐥' }, 3: { name: 'Médio', ico: '🦊' },
    4: { name: 'Difícil', ico: '🦁' }, 5: { name: 'Muito difícil', ico: '🦄' },
  };
  var songs = (window.PianoSongs && PianoSongs.songs) || [];
  var songKb, freeKb, quizKb, game, quiz;
  var current = null, screen = 'home';
  var opts = { hands: 'B', speed: Store.get('speed', 1), labels: Store.get('labels', true) };
  var lastMode = 'learn', optsDirty = false, resumeOnClose = false;

  function starsHtml(n, max) {
    var s = '';
    for (var i = 1; i <= (max || 3); i++) s += '<span class="star' + (i <= n ? ' on' : '') + '">★</span>';
    return s;
  }

  /* ---------- ecrã inicial ---------- */
  function buildHome() {
    var list = $('song-list'), html = '', total = 0;
    if (!songs.length) {
      list.innerHTML = '<p class="empty">Ainda não há músicas… mas podes tocar no <b>Piano livre</b>! 🎹</p>';
      $('home-stars').innerHTML = '';
      return;
    }
    var levels = {};
    songs.forEach(function (s) { var l = s.level || 1; (levels[l] = levels[l] || []).push(s); });
    Object.keys(levels).sort(function (a, b) { return a - b; }).forEach(function (l) {
      var info = LEVELS[l] || { name: 'Nível ' + l, ico: '🎵' };
      html += '<section class="level lvl-' + l + '"><h2><span class="lvl-ico">' + info.ico + '</span> Nível ' + esc(l) + ' <small>' + info.name + '</small></h2><div class="cards">';
      levels[l].forEach(function (s) {
        var st = Store.stars(s.id); total += st;
        html += '<button class="song-card" data-song="' + esc(s.id) + '">' +
          '<span class="sc-title">' + esc(s.title) + '</span>' +
          '<span class="sc-comp">' + esc(s.composer || '') + '</span>' +
          '<span class="sc-foot"><span class="stars">' + starsHtml(st) + '</span>' +
          (s.left ? '<span class="badge" title="Duas mãos">🙌</span>' : '<span class="badge" title="Uma mão">✋</span>') + '</span></button>';
      });
      html += '</div></section>';
    });
    list.innerHTML = html;
    $('home-stars').innerHTML = '<span class="star on">★</span> <b>' + total + '</b> / ' + songs.length * 3;
  }

  function show(name) {
    screen = name;
    ['home', 'song', 'free', 'quiz'].forEach(function (s) { $(s).classList.toggle('active', s === name); });
    document.body.setAttribute('data-screen', name);
  }

  function goHome() {
    if (game) game.stop();
    if (quiz) quiz.stop();
    P.Input.setActive(null, null);
    hideOverlays();
    stopConfetti();
    buildHome();
    show('home');
  }
  function hideOverlays() { $('start-card').classList.remove('show'); $('results').classList.remove('show'); }

  /* ---------- música ---------- */
  function setSeg(id, attr, val) {
    var bs = $(id).querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute(attr) === String(val));
  }
  function applyLabels() {
    songKb.setLabels(opts.labels); freeKb.setLabels(opts.labels);
    if (game) { game.showNames = opts.labels; if (game.song) game.draw(); }
    setSeg('labels-seg', 'data-labels', opts.labels ? 1 : 0);
    $('free-labels').classList.toggle('on', !!opts.labels);
  }

  function openSong(song) {
    current = song;
    hideOverlays(); stopConfetti();
    show('song');
    songKb.layout();
    game.hands = 'B';
    game.load(song);
    opts.hands = game.hasLeft ? (opts.handsPref || 'B') : 'R';
    game.hands = opts.hands; game.speed = opts.speed;
    P.Input.setActive(songKb, function (m) { game.onNote(m); });
    $('song-title').textContent = song.title;
    $('legend-l').style.display = game.hasLeft ? '' : 'none';
    $('score-box').style.display = 'none';
    $('song-progress').style.width = '0%';
    setSeg('mode-seg', 'data-mode', '');
    showStart(true);
  }

  function showStart(first) {
    var s = current;
    $('start-title').textContent = s.title;
    $('start-composer').textContent = s.composer || '';
    $('start-tip').innerHTML = s.tip ? '<span class="tip-ico">💡</span> ' + esc(s.tip) : '';
    $('start-tip').style.display = s.tip ? '' : 'none';
    $('opt-hands').style.display = game.hasLeft ? '' : 'none';
    setSeg('hands-seg', 'data-hands', opts.hands);
    setSeg('speed-seg', 'data-speed', opts.speed);
    setSeg('labels-seg', 'data-labels', opts.labels ? 1 : 0);
    $('start-close').style.display = first ? 'none' : '';
    optsDirty = false;
    resumeOnClose = !first && game.isActive() && !game.paused;
    if (game.isActive()) game.pause();
    $('results').classList.remove('show');
    $('start-card').classList.add('show');
  }
  function closeStart() {
    $('start-card').classList.remove('show');
    if (optsDirty && game.mode) { startMode(game.mode); return; }
    if (resumeOnClose) game.resume();
    updatePauseBtn();
  }

  function startMode(mode) {
    P.Audio.unlock();
    hideOverlays(); stopConfetti();
    lastMode = mode;
    game.hands = opts.hands; game.speed = opts.speed; game.showNames = opts.labels;
    setSeg('mode-seg', 'data-mode', mode);
    game.start(mode);
    updatePauseBtn();
  }
  function updatePauseBtn() { $('song-pause').textContent = game.paused ? '▶' : '⏸'; }
  function togglePause() {
    if (!game.isActive()) return;
    if (game.paused) game.resume(); else game.pause();
    updatePauseBtn();
  }

  function nextSong() {
    var i = songs.indexOf(current);
    return i >= 0 && i < songs.length - 1 ? songs[i + 1] : null;
  }

  function showResults(res) {
    var title, msg, stats = '', nextLabel, nextFn;
    if (res.mode === 'listen') {
      $('res-stars').innerHTML = '<span class="res-emoji">🎧</span>';
      title = 'Agora és tu, Simone!';
      msg = 'Já ouviste a música. Queres aprender a tocá-la?';
      nextLabel = '🐢 Aprender'; nextFn = function () { startMode('learn'); };
    } else {
      var isNew = Store.setStars(current.id, res.stars);
      $('res-stars').innerHTML = starsHtml(res.stars).replace(/class="star on"/g, function () { return 'class="star on pop"'; });
      title = res.stars === 3 ? 'Fantástico, Simone! 🎉' : res.stars === 2 ? 'Muito bem, Simone! 👏' : 'Boa, Simone! 💪';
      if (res.mode === 'learn') {
        msg = res.stars === 3 ? 'Tocaste a música toda quase sem enganos!' :
          res.stars === 2 ? 'Chegaste ao fim! Com mais um bocadinho de treino fica perfeita.' :
            'Chegaste ao fim! Tenta outra vez com calma — cada vez sai melhor.';
        stats = '<span>🎵 ' + res.total + ' notas</span><span>🙈 ' + res.wrong + ' enganos</span>';
        nextLabel = '🎮 Tocar no ritmo'; nextFn = function () { startMode('play'); };
      } else {
        msg = res.stars === 3 ? 'Que ritmo! Tocas como uma verdadeira pianista.' :
          res.stars === 2 ? 'Estás quase lá! Mais uma vez e chegas às 3 estrelas.' :
            'Continua a praticar — experimenta mais devagar ou no modo Aprender.';
        stats = '<span>⭐ ' + res.score + ' pontos</span><span>💎 ' + res.perfect + ' perfeitas</span><span>👍 ' + res.good + ' boas</span><span>💨 ' + res.miss + ' falhadas</span><span>🔥 combo ' + res.maxCombo + '</span>';
        var nx = nextSong();
        if (res.stars >= 2 && nx) { nextLabel = '➡ Próxima música'; nextFn = function () { openSong(nx); }; }
        else { nextLabel = '🐢 Aprender'; nextFn = function () { startMode('learn'); }; }
      }
      if (isNew) msg += ' <b class="new-rec">Novo recorde!</b>';
      P.Audio.jingle(res.stars === 3 ? [72, 76, 79, 84, 88] : res.stars === 2 ? [72, 76, 79, 84] : [72, 76, 79]);
      confetti(res.stars);
    }
    $('res-title').textContent = title;
    $('res-msg').innerHTML = msg;
    $('res-stats').innerHTML = stats;
    $('res-next').textContent = nextLabel;
    $('res-next').onclick = nextFn;
    $('results').classList.add('show');
  }

  /* ---------- confettis ---------- */
  var confRaf = 0;
  function stopConfetti() {
    cancelAnimationFrame(confRaf); confRaf = 0;
    var c = $('confetti'); c.style.display = 'none';
  }
  function confetti(stars) {
    stopConfetti();
    var c = $('confetti'), g = c.getContext('2d');
    var W = c.width = window.innerWidth, H = c.height = window.innerHeight;
    c.style.display = 'block';
    var cols = ['#ff5252', '#ffa726', '#ffee58', '#66bb6a', '#42a5f5', '#ab47bc', '#ff80ab'];
    var parts = [], n = 40 + stars * 40, i;
    for (i = 0; i < n; i++) parts.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 220,
      s: 6 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 10, c: cols[i % cols.length],
    });
    var t0 = performance.now(), last = t0;
    (function loop(t) {
      var dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      g.clearRect(0, 0, W, H);
      var alive = false;
      parts.forEach(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.vx += Math.sin(p.r) * 40 * dt;
        if (p.y < H + 20) alive = true;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
        g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
      });
      if (alive && t - t0 < 7000) confRaf = requestAnimationFrame(loop); else stopConfetti();
    })(t0);
  }

  /* ---------- piano livre / mini-jogo ---------- */
  function openFree() {
    show('free');
    freeKb.setRange(48, 84);
    freeKb.layout();
    freeKb.scrollToMidi(60, 72, false);
    P.Input.setActive(freeKb, null);
  }
  function openQuiz() {
    show('quiz');
    quizKb.layout();
    P.Input.setActive(quizKb, function (m) { quiz.onNote(m); });
    quiz.start();
    quizKb.layout();
  }

  /* ---------- arranque ---------- */
  function init() {
    songKb = new P.Keyboard($('song-kb'));
    freeKb = new P.Keyboard($('free-kb'));
    quizKb = new P.Keyboard($('quiz-kb'));
    freeKb.top.innerHTML = '<div class="scroll-strip">◀ arrasta aqui para ver mais teclas ▶</div>';
    game = new P.Game(songKb, {
      countdown: $('countdown'), feedback: $('feedback'), score: $('score-box'),
      waitHint: $('wait-hint'), progress: $('song-progress'), paused: $('paused-badge'),
    });
    game.onFinish = showResults;
    quiz = new P.Quiz(quizKb, { q: $('quiz-q'), opts: $('quiz-opts'), fb: $('quiz-fb'), streak: $('quiz-streak'), best: $('quiz-best') }, Store);
    P.app = { game: game, quiz: quiz, store: Store, openSong: openSong, startMode: startMode, songKb: songKb };
    applyLabels();
    buildHome();

    $('song-list').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.song-card') : null;
      if (!b) return;
      P.Audio.unlock();
      var id = b.getAttribute('data-song');
      for (var i = 0; i < songs.length; i++) if (songs[i].id === id) { openSong(songs[i]); break; }
    });
    $('btn-free').onclick = function () { P.Audio.unlock(); openFree(); };
    $('btn-quiz').onclick = function () { P.Audio.unlock(); openQuiz(); };
    $('song-back').onclick = $('free-back').onclick = $('quiz-back').onclick = $('res-menu').onclick = goHome;
    $('song-restart').onclick = function () { startMode(game.mode || lastMode); };
    $('res-again').onclick = function () { startMode(game.mode || lastMode); };
    $('song-pause').onclick = togglePause;
    $('song-options').onclick = function () { showStart(false); };
    $('start-close').onclick = closeStart;
    $('mode-seg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-mode]') : null;
      if (b) startMode(b.getAttribute('data-mode'));
    });
    $('start-card').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      if (b.hasAttribute('data-mode')) startMode(b.getAttribute('data-mode'));
      else if (b.hasAttribute('data-hands')) { opts.hands = opts.handsPref = b.getAttribute('data-hands'); optsDirty = true; setSeg('hands-seg', 'data-hands', opts.hands); }
      else if (b.hasAttribute('data-speed')) { opts.speed = +b.getAttribute('data-speed'); Store.set('speed', opts.speed); optsDirty = true; setSeg('speed-seg', 'data-speed', opts.speed); }
      else if (b.hasAttribute('data-labels')) { opts.labels = b.getAttribute('data-labels') === '1'; Store.set('labels', opts.labels); applyLabels(); }
    });
    $('free-labels').onclick = function () { opts.labels = !opts.labels; Store.set('labels', opts.labels); applyLabels(); };
    $('rotate-close').onclick = function () { $('rotate-hint').classList.add('hidden'); };

    // MIDI (opcional)
    function midiCb(ok, n) {
      $('btn-midi').hidden = !!ok;
      $('midi-status').textContent = ok ? '🎛️ Teclado MIDI ligado' + (n ? ' (' + n + ')' : ' — liga o teu teclado') : '';
    }
    if (P.Midi.supported) { $('btn-midi').hidden = false; P.Midi.auto(midiCb); }
    $('btn-midi').onclick = function () { P.Midi.connect(midiCb); };

    // desbloquear o áudio ao primeiro gesto (iOS Safari) e sempre que for suspenso
    ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'keydown', 'click'].forEach(function (ev) {
      document.addEventListener(ev, function () { P.Audio.unlock(); }, true);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        P.Input.releaseAll();
        if (screen === 'song' && game.isActive() && !game.paused) { game.pause(); updatePauseBtn(); }
      }
    });
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Escape') {
        if ($('start-card').classList.contains('show') && $('start-close').style.display !== 'none') closeStart();
        else if (screen !== 'home') goHome();
      } else if (e.code === 'Space' && screen === 'song' && !$('start-card').classList.contains('show') && !$('results').classList.contains('show')) {
        e.preventDefault(); togglePause();
      }
    });
    // iOS: sem zoom por gesto
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    setTimeout(function () { $('rotate-hint').classList.add('hidden'); }, 9000);
    show('home');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
