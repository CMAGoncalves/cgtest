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
    /* estrelas do piano em data.stars; as do violino ficam à parte, em data.vstars */
    stars: function (id, violin) { var o = this.data[violin ? 'vstars' : 'stars']; return (o && o[id]) || 0; },
    setStars: function (id, n, violin) {
      var k = violin ? 'vstars' : 'stars';
      if (!this.data[k] || typeof this.data[k] !== 'object') this.data[k] = {};
      if (n > (this.data[k][id] || 0)) { this.data[k][id] = n; this.save(); return true; }
      return false;
    },
  };
  Store.load();
  P.Store = Store;

  var LEVELS = {
    1: { name: 'Muito fácil', ico: '🐣' }, 2: { name: 'Fácil', ico: '🐥' }, 3: { name: 'Médio', ico: '🦊' },
    4: { name: 'Difícil', ico: '🦁' }, 5: { name: 'Muito difícil', ico: '🦄' },
  };
  var songs = (window.PianoSongs && PianoSongs.songs) || [];
  var songKb, freeKb, quizKb, game, quiz, songFb, freeFb;
  var current = null, screen = 'home';
  var opts = {
    hands: 'B', speed: Store.get('speed', 1), labels: Store.get('labels', true),
    instrument: Store.get('instrument', 'piano') === 'violin' ? 'violin' : 'piano',   // preferência
    acc: Store.get('vAcc', true), use4: Store.get('v4', false), metro: Store.get('metro', false),
    bow: !!Store.get('vBow', false), bowDir: !!Store.get('vBowDir', false),
  };
  var lastMode = 'learn', curMode = null, optsDirty = false, resumeOnClose = false;
  var V = P.Violin;
  /* instrumento efetivo para a música atual (violino só se a melodia couber na 1.ª posição) */
  function instFor(song) { return opts.instrument === 'violin' && V.playable(song) ? 'violin' : 'piano'; }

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
          '<span class="sc-badges">' + (V.playable(s) ? '<span class="badge-vn" title="Também dá para violino">🎻' + (Store.stars(s.id, true) ? '<small>' + '★★★'.slice(0, Store.stars(s.id, true)) + '</small>' : '') + '</span>' : '') +
          (s.left ? '<span class="badge" title="Duas mãos">🙌</span>' : '<span class="badge" title="Uma mão">✋</span>') + '</span></span></button>';
      });
      html += '</div></section>';
    });
    list.innerHTML = html;
    $('home-stars').innerHTML = '<span class="star on">★</span> <b>' + total + '</b> / ' + songs.length * 3;
  }

  function show(name) {
    screen = name;
    ['home', 'song', 'free', 'vfree', 'quiz'].forEach(function (s) { $(s).classList.toggle('active', s === name); });
    document.body.setAttribute('data-screen', name);
  }

  function goHome() {
    if (game) game.stop();
    if (quiz) quiz.stop();
    stopMetro(); livreMetroOn = false; curMode = null; $('song').classList.remove('livre'); $('pick').classList.remove('show');
    stopTuners();
    if (freeFb) freeFb.clear();
    P.Audio.stopAll();
    P.Input.setActive(null, null);
    hideOverlays();
    $('score-view').classList.remove('show');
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
    songFb.setLabels(opts.labels); freeFb.setLabels(opts.labels);
    $('vfree-labels').classList.toggle('on', !!opts.labels);
    if (game) { game.showNames = opts.labels; if (game.song) game.draw(); }
    setSeg('labels-seg', 'data-labels', opts.labels ? 1 : 0);
    $('free-labels').classList.toggle('on', !!opts.labels);
  }

  /* põe o ecrã da música no instrumento certo e (re)carrega a música */
  function applyInstrument() {
    var inst = instFor(current), violin = inst === 'violin';
    $('song').classList.toggle('violin', violin);
    game.acc = opts.acc; game.use4 = opts.use4; game.metro = opts.metro;
    game.bow = violin && opts.bow; game.bowStrict = opts.bowDir;
    game.setInstrument(inst);
    applyBow(violin);
    if (violin) songFb.layout(); else songKb.layout();
    game.hands = 'B';
    game.load(current);
    opts.hands = game.hasLeft ? (opts.handsPref || 'B') : 'R';
    game.hands = opts.hands; game.speed = opts.speed;
    if (violin) P.Input.setActive(null, null);
    else P.Input.setActive(songKb, function (m) { game.onNote(m); });
    $('legend-l').style.display = game.hasLeft ? '' : 'none';
    $('vn-lg-acc').style.display = violin && game.hasLeft && opts.acc ? '' : 'none';
    $('wait-hint').textContent = !violin ? 'Carrega nas teclas iluminadas 👇' : opts.bow ? 'Pisa a corda com o dedo e passa o arco 👉' : 'Toca no sítio iluminado 👇';
    $('score-box').style.display = 'none';
    $('song-progress').style.width = '0%';
  }
  function openSong(song) {
    current = song; curMode = null;
    stopMetro(); livreMetroOn = false; $('song').classList.remove('livre');
    hideOverlays(); stopConfetti();
    show('song');
    applyInstrument();
    $('song-title').textContent = song.title;
    $('song-score').hidden = $('start-score').hidden = $('seg-free').hidden = $('btn-mode-free').hidden = !scoreInfo(song);
    $('score-view').classList.remove('show');
    setSeg('mode-seg', 'data-mode', '');
    showStart(true);
  }

  /* cartões grandes do violino: nota atual (corda + dedo) e a seguinte */
  /* arco: no modo com arco o braço fica à esquerda (cartões ainda mais à esquerda) e a zona do arco à direita */
  function applyBow(violin) {
    var on = !!(violin && opts.bow);
    songFb.setBow(on);
    $('song').classList.toggle('bow', on);
    songFb.layout();
  }
  function vnCard(n, cap, extra) {
    if (!n) return '';
    return '<div class="vn-cap">' + cap + '</div>' +
      '<div class="vn-str">Corda <b>' + V.STR_NAMES[n.s] + '</b></div>' +
      '<div class="vn-fin">' + n.fin + '</div>' +
      (extra ? '<div class="vn-q">' + V.QUAL[n.semi] + '</div>' : '') +
      '<div class="vn-nm">' + V.name(n.midi, game.spell) + '</div>' +
      (game.bow ? '<div class="vn-bowdir" data-bow="' + (n.bow > 0 ? 'down' : 'up') + '">' + (n.bow > 0 ? '<b>⊓</b> arco para baixo' : '<b>V</b> arco para cima') + '</div>' : '');
  }
  function showViolinNote(cur, nxt, sounding) {
    var a = $('vn-now'), b = $('vn-next');
    a.className = 'vn-card vn-now-card' + (cur ? (sounding ? '' : ' prep') : ' empty');
    a.innerHTML = vnCard(cur, sounding ? 'Agora' : 'Prepara', true);
    if (cur) { a.setAttribute('data-s', cur.s); a.setAttribute('data-finger', cur.fin); a.setAttribute('data-semi', cur.semi); }
    b.className = 'vn-card vn-next-card' + (nxt ? '' : ' empty');
    b.innerHTML = vnCard(nxt, 'A seguir', false);
    if (nxt) b.setAttribute('data-s', nxt.s);
    // modo arco: em vez dos cartões, uma faixa compacta por cima da zona do arco
    function strip(n, cap, cls) {
      if (!n) return '';
      return '<div class="bs ' + cls + '" data-s="' + n.s + '"><span class="bs-cap">' + cap + '</span><b class="bs-pill">' + V.STR_NAMES[n.s] + '</b>' +
        '<b class="bs-fin">' + n.fin + '</b><span class="bs-nm">' + V.name(n.midi, game.spell) + '</span><b class="bs-dir">' + (n.bow > 0 ? '⊓' : 'V') + '</b></div>';
    }
    songFb.bowStrip.innerHTML = strip(cur, sounding ? 'Agora' : 'Prepara', 'bs-now' + (sounding ? '' : ' prep')) + strip(nxt, 'A seguir', 'bs-next');
  }
  function refreshStartOpts() {
    var ok = V.playable(current), violin = instFor(current) === 'violin';
    setSeg('inst-seg', 'data-inst', violin ? 'violin' : 'piano');
    $('inst-seg').querySelector('[data-inst="violin"]').disabled = !ok;
    $('inst-note').classList.toggle('show', !ok);
    $('opt-hands').style.display = game.hasLeft && !violin ? '' : 'none';
    $('tog-acc').classList.toggle('hide', !game.hasLeft);
    $('tog-bowdir').classList.toggle('hide', !opts.bow);
    $('bow-note').classList.toggle('show', violin && opts.bow);
    setSeg('hands-seg', 'data-hands', opts.hands);
    setSeg('speed-seg', 'data-speed', opts.speed);
    setSeg('labels-seg', 'data-labels', opts.labels ? 1 : 0);
    var ts = $('start-card').querySelectorAll('.tog');
    for (var i = 0; i < ts.length; i++) ts[i].classList.toggle('on', !!opts[ts[i].getAttribute('data-tog')]);
  }

  function showStart(first) {
    var s = current;
    $('start-title').textContent = s.title;
    $('start-composer').textContent = s.composer || '';
    $('start-tip').innerHTML = s.tip ? '<span class="tip-ico">💡</span> ' + esc(s.tip) : '';
    $('start-tip').style.display = s.tip ? '' : 'none';
    refreshStartOpts();
    startFirst = !!first;      // no primeiro cartão, ✕ volta à lista de músicas
    optsDirty = false;
    resumeOnClose = !first && game.isActive() && !game.paused;
    if (game.isActive()) game.pause();
    $('results').classList.remove('show'); stopConfetti();
    $('start-card').classList.add('show');
  }
  var startFirst = false;
  function closeStart() {
    if (startFirst) { goHome(); return; }
    $('start-card').classList.remove('show');
    if (optsDirty && curMode) { startMode(curMode); return; }
    if (resumeOnClose) game.resume();
    updatePauseBtn();
  }

  function startMode(mode) {
    P.Audio.unlock();
    optsDirtyFromScore = false;
    hideOverlays(); stopConfetti();
    if (mode === 'free' && !scoreInfo(current)) mode = 'learn';         // Livre precisa de partitura
    lastMode = curMode = mode;
    syncGame();
    setSeg('mode-seg', 'data-mode', mode);
    if (mode === 'free') { enterLivre(); updatePauseBtn(); return; }
    leaveLivre();
    game.start(mode);
    updatePauseBtn();
  }
  function syncGame() {
    game.hands = opts.hands; game.speed = opts.speed; game.showNames = opts.labels;
    game.acc = opts.acc; game.use4 = opts.use4; game.metro = opts.metro;
    game.bow = game.isViolin() && opts.bow; game.bowStrict = opts.bowDir;
    if (game.loadKey !== [current.id, game.instrument, game.acc, game.use4].join('|')) game.load(current);
  }

  /* ---------- modo Livre: a pauta por cima, o instrumento livre por baixo; nada espera, nada é avaliado ---------- */
  var lZoomIdx = 1, livreMetroOn = false, metroTimer = 0, metroNext = 0, metroCount = 0;
  function isLivre() { return curMode === 'free' && $('song').classList.contains('livre'); }
  function scoreNames() { return Store.get('scoreNames', true) !== false; }
  /* imagem da pauta: com nomes das notas (<id>-notas.svg) se existir (nh) e a opção estiver ligada */
  function setScoreImg(img, song) {
    var info = scoreInfo(song); if (!info) return;
    var names = !!(info.nh && scoreNames()), src = 'scores/' + song.id + (names ? '-notas' : '') + '.svg';
    if (img.getAttribute('data-src') === src) return;
    img.setAttribute('data-src', src);
    img.setAttribute('data-names', names ? '1' : '0');
    if (info.w && info.h) { img.setAttribute('width', info.w); img.setAttribute('height', names ? info.nh : info.h); }
    img.src = src;
  }
  function refreshNames() {
    var info = scoreInfo(current), has = !!(info && info.nh), on = scoreNames();
    ['livre-names', 'score-names'].forEach(function (id) { $(id).hidden = !has; $(id).classList.toggle('on', on); });
    if (!info) return;
    if (scoreOpen()) setScoreImg($('score-img'), current);
    if (isLivre()) setScoreImg($('livre-img'), current);
  }
  function livreZoom() {
    var sc = $('livre-scroll'), base = Math.min(sc.clientWidth, 1100, Math.max(640, sc.clientHeight * 3.6));   // painel baixo: pauta mais pequena, para caberem mais compassos
    if (base) $('livre-img').style.width = Math.round(base * ZOOMS[lZoomIdx]) + 'px';
    $('livre-zoom-out').disabled = lZoomIdx === 0; $('livre-zoom-in').disabled = lZoomIdx === ZOOMS.length - 1;
  }
  function relayoutSong() { if (game.isViolin()) songFb.layout(); else songKb.layout(); }
  function clearGuides() {
    if (game.isViolin()) { songFb.setLit({}); songFb.setBowTarget(-1, 0); } else songKb.setLit({});
    $('song-progress').style.width = '0%';
  }
  function updateLivreTools() {
    var playing = game.isActive();
    $('livre-play').textContent = playing ? '⏹ Parar' : '▶ Ouvir';
    $('livre-play').classList.toggle('on', playing);
    $('livre-metro').classList.toggle('on', livreMetroOn);
  }
  function enterLivre() {
    game.stop();
    stopMetro();
    $('song').classList.add('livre');
    setScoreImg($('livre-img'), current);
    refreshNames();
    relayoutSong();
    livreZoom();
    $('livre-scroll').scrollTop = 0; $('livre-scroll').scrollLeft = 0;
    clearGuides();
    if (livreMetroOn) startMetro();
    updateLivreTools();
  }
  function leaveLivre() {
    stopMetro(); livreMetroOn = false;
    if (!$('song').classList.contains('livre')) return;
    $('song').classList.remove('livre');
    relayoutSong();
  }
  /* ▶ Ouvir (opcional): toca a peça uma vez com o som do instrumento; o instrumento continua livre */
  function livrePlay() {
    P.Audio.unlock();
    if (game.isActive()) { game.stop(); livreStopped(); return; }
    syncGame();
    game.metro = livreMetroOn;
    stopMetro();
    game.vnKey = null;
    game.start('listen');
    updateLivreTools(); updatePauseBtn();
  }
  function livreStopped() {
    clearGuides();
    if (livreMetroOn && isLivre()) startMetro();
    updateLivreTools(); updatePauseBtn();
  }
  /* metrónomo sozinho, ao andamento da música × velocidade (agendado em tempo do AudioContext) */
  function startMetro() {
    stopMetro();
    var ts = current.timeSig, unit = (ts[1] === 8 && ts[0] % 3 === 0) ? 1.5 : 4 / ts[1];
    var per = Math.max(1, Math.round(PianoSongs.barLength(current) / unit)), dt = unit / (current.bpm / 60 * opts.speed);
    metroNext = P.Audio.now() + 0.1; metroCount = 0;
    metroTimer = setInterval(function () {
      var now = P.Audio.now();
      if (metroNext < now - 0.3) metroNext = now + 0.05;
      while (metroNext < now + 0.15) { P.Audio.click(metroNext, metroCount % per === 0); metroCount++; metroNext += dt; }
    }, 40);
  }
  function stopMetro() { clearInterval(metroTimer); metroTimer = 0; }
  function toggleLivreMetro() {
    P.Audio.unlock();
    livreMetroOn = !livreMetroOn;
    if (!game.isActive()) { if (livreMetroOn) startMetro(); else stopMetro(); }
    updateLivreTools();
  }
  /* "Escolher música…" nos ecrãs livres: lista só com músicas com pauta (e, no violino, que caibam na 1.ª posição) */
  function openPick(inst) {
    var html = '', levels = {};
    songs.forEach(function (s) {
      if (!scoreInfo(s) || (inst === 'violin' && !V.playable(s))) return;
      (levels[s.level || 1] = levels[s.level || 1] || []).push(s);
    });
    Object.keys(levels).sort(function (a, b) { return a - b; }).forEach(function (l) {
      html += '<div class="pick-level lvl-' + l + '"><h3>Nível ' + esc(l) + ' <small>' + ((LEVELS[l] || {}).name || '') + '</small></h3><div class="pick-songs">';
      levels[l].forEach(function (s) { html += '<button class="pick-song" data-pick="' + esc(s.id) + '"><b>' + esc(s.title) + '</b><small>' + esc(s.composer || '') + '</small></button>'; });
      html += '</div></div>';
    });
    $('pick-list').innerHTML = html || '<p class="empty">Ainda não há músicas com pauta.</p>';
    $('pick-title').textContent = inst === 'violin' ? '🎻 Escolhe uma música para o violino' : '🎹 Escolhe uma música para o piano';
    $('pick').setAttribute('data-inst', inst);
    $('pick').classList.add('show');
  }
  function pickSong(id) {
    var inst = $('pick').getAttribute('data-inst'), song = null;
    for (var i = 0; i < songs.length; i++) if (songs[i].id === id) song = songs[i];
    $('pick').classList.remove('show');
    if (!song) return;
    stopTuners(); if (freeFb) freeFb.clear(); P.Audio.stopAll();
    setInstrumentPref(inst);
    openSong(song);
    startMode('free');
  }
  function updatePauseBtn() { $('song-pause').textContent = game.paused ? '▶' : '⏸'; }
  function togglePause() {
    if (!game.isActive()) return;
    if (game.paused && optsDirtyFromScore && curMode) { startMode(curMode); return; }   // velocidade mudada na partitura
    if (game.paused) game.resume(); else game.pause();
    updatePauseBtn();
  }

  function nextSong() {
    var i = songs.indexOf(current);
    return i >= 0 && i < songs.length - 1 ? songs[i + 1] : null;
  }

  function showResults(res) {
    if (curMode === 'free') { livreStopped(); updateScoreTools(); return; }       // modo Livre: sem cartão, sem estrelas
    if (scoreOpen() && res.mode === 'listen') { updateScoreTools(); return; }   // a seguir a partitura: sem cartão por cima
    var title, msg, stats = '', nextLabel, nextFn, violin = res.instrument === 'violin';
    if (res.mode === 'listen') {
      $('res-stars').innerHTML = '<span class="res-emoji">' + (violin ? '🎻' : '🎧') + '</span>';
      title = violin ? 'Boa, Simone!' : 'Agora és tu, Simone!';
      msg = violin ? 'Tocaste com a música no teu violino? Repete as vezes que quiseres — ou treina os dedos no ecrã.' : 'Já ouviste a música. Queres aprender a tocá-la?';
      nextLabel = '🐢 Aprender'; nextFn = function () { startMode('learn'); };
    } else {
      var isNew = Store.setStars(current.id, res.stars, violin);
      $('res-stars').innerHTML = starsHtml(res.stars).replace(/class="star on"/g, function () { return 'class="star on pop"'; });
      title = res.stars === 3 ? 'Fantástico, Simone! 🎉' : res.stars === 2 ? 'Muito bem, Simone! 👏' : 'Boa, Simone! 💪';
      if (res.mode === 'learn') {
        msg = res.stars === 3 ? 'Tocaste a música toda quase sem enganos!' :
          res.stars === 2 ? 'Chegaste ao fim! Com mais um bocadinho de treino fica perfeita.' :
            'Chegaste ao fim! Tenta outra vez com calma — cada vez sai melhor.';
        stats = '<span>🎵 ' + res.total + ' notas</span><span>🙈 ' + res.wrong + ' enganos</span>';
        nextLabel = '🎮 Tocar no ritmo'; nextFn = function () { startMode('play'); };
      } else {
        msg = res.stars === 3 ? 'Que ritmo! Tocas como uma verdadeira ' + (violin ? 'violinista.' : 'pianista.') :
          res.stars === 2 ? 'Estás quase lá! Mais uma vez e chegas às 3 estrelas.' :
            'Continua a praticar — experimenta mais devagar ou no modo Aprender.';
        stats = '<span>⭐ ' + res.score + ' pontos</span><span>💎 ' + res.perfect + ' perfeitas</span><span>👍 ' + res.good + ' boas</span><span>💨 ' + res.miss + ' falhadas</span><span>🔥 combo ' + res.maxCombo + '</span>';
        var nx = nextSong();
        if (res.stars >= 2 && nx) { nextLabel = '➡ Próxima música'; nextFn = function () { openSong(nx); }; }
        else { nextLabel = '🐢 Aprender'; nextFn = function () { startMode('learn'); }; }
      }
      if (violin) stats = '<span>🎻 violino</span>' + stats;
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

  /* escolha Piano / Violino (guardada); se houver música aberta, muda logo o ecrã */
  function setInstrumentPref(inst) {
    opts.instrument = inst === 'violin' ? 'violin' : 'piano';
    Store.set('instrument', opts.instrument);
    if (current && screen === 'song') { applyInstrument(); refreshStartOpts(); }
  }

  /* ---------- partitura ---------- */
  var ZOOMS = [0.75, 1, 1.5, 2], SPEEDS = [0.5, 0.75, 1], zoomIdx = 1;
  function scoreInfo(song) { var sc = window.PianoScores || {}; return song && sc[song.id] ? sc[song.id] : null; }
  function scoreOpen() { return $('score-view').classList.contains('show'); }
  function applyZoom() {
    var base = Math.min($('score-scroll').clientWidth, 1100);
    $('score-img').style.width = Math.round(base * ZOOMS[zoomIdx]) + 'px';
    $('score-zoom-out').disabled = zoomIdx === 0; $('score-zoom-in').disabled = zoomIdx === ZOOMS.length - 1;
  }
  function updateScoreTools() {
    var playing = game.isActive() && !game.paused && game.mode === 'listen';
    $('score-play').textContent = playing ? '⏸' : '▶';
    $('score-play').classList.toggle('on', playing);
    $('score-speed').textContent = Math.round(opts.speed * 100) + '%';
  }
  /* abrir a partitura põe o jogo em pausa; ao fechar fica como estiver (em pausa, ou a tocar se ela carregou em ▶ aqui) */
  function openScore() {
    var info = scoreInfo(current);
    if (!info) return;
    if (game.isActive() && !game.paused) { game.pause(); updatePauseBtn(); }
    $('score-view').classList.remove('missing');
    $('score-view').classList.add('show');
    setScoreImg($('score-img'), current);
    refreshNames();
    $('score-title').textContent = current.title;
    $('score-composer').textContent = current.composer || '';
    $('score-view').classList.add('show');
    $('score-scroll').scrollTop = 0; $('score-scroll').scrollLeft = 0;
    applyZoom(); updateScoreTools();
  }
  function closeScore() {
    $('score-view').classList.remove('show');
    updatePauseBtn();
  }
  /* ▶ dentro da partitura: ouvir a música enquanto se segue a pauta */
  function scorePlay() {
    P.Audio.unlock();
    if (isLivre()) { livrePlay(); updateScoreTools(); return; }
    if (game.isActive() && game.mode === 'listen' && !optsDirtyFromScore) { if (game.paused) game.resume(); else game.pause(); }
    else startMode('listen');
    updatePauseBtn(); updateScoreTools();
  }
  function scoreSpeed() {
    var i = SPEEDS.indexOf(opts.speed);
    opts.speed = SPEEDS[(i + 1) % SPEEDS.length];
    Store.set('speed', opts.speed);
    if (isLivre()) { if (game.isActive()) { game.stop(); livrePlay(); } else if (livreMetroOn) startMetro(); updateScoreTools(); return; }
    if (game.isActive() && game.mode === 'listen' && !game.paused) startMode('listen');
    else if (game.isActive()) optsDirtyFromScore = true;
    updateScoreTools();
  }
  var optsDirtyFromScore = false;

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
  /* violino livre: o braço sozinho + 4 botões para afinar (corda solta contínua) */
  var tuning = {};
  function stopTuners() {
    for (var s in tuning) P.Audio.violinOff('tune' + s);
    tuning = {};
    var bs = document.querySelectorAll('.tune-btn.on');
    for (var i = 0; i < bs.length; i++) bs[i].classList.remove('on');
  }
  function toggleTuner(s, btn) {
    P.Audio.unlock();
    if (tuning[s]) { delete tuning[s]; P.Audio.violinOff('tune' + s); btn.classList.remove('on'); }
    else { tuning[s] = true; P.Audio.violinOn('tune' + s, V.OPEN[s], 0.75, false); btn.classList.add('on'); }
  }
  function openVFree() {
    show('vfree');
    P.Input.setActive(null, null);
    freeFb.setSpelling(null);
    (opts.bow ? freeFb.bowStrip : freeFb.left).appendChild($('tune-box'));    // com arco, os botões de afinar vão para a faixa de cima
    freeFb.setBow(opts.bow);
    $('vfree-bow').classList.toggle('on', !!opts.bow);
    freeFb.layout();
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
    songFb = new P.Fingerboard($('song-vn'));
    songFb.left.innerHTML = '<div class="vn-card vn-now-card empty" id="vn-now"></div>';
    songFb.right.innerHTML = '<div class="vn-legend" id="vn-legend">' +
      V.STR_NAMES.map(function (n, i) { return '<span data-s="' + i + '"><i></i>' + n + '</span>'; }).join('') +
      '<span class="lg-acc" id="vn-lg-acc"><i></i>piano a acompanhar</span></div>' +
      '<div class="vn-card vn-next-card empty" id="vn-next"></div>';
    songFb.handler = function (m, spot) { game.onNote(m, spot); };
    songFb.onBow = function (ev) { game.onBow(ev); };
    game.fb = songFb;
    game.onViolinNote = showViolinNote;
    freeFb = new P.Fingerboard($('vfree-vn'));
    freeFb.root.classList.add('no-top');
    freeFb.left.innerHTML = '<div class="tune-box" id="tune-box"><div class="tune-title">Afinar</div>' +
      [3, 2, 1, 0].map(function (s) { return '<button class="tune-btn" data-s="' + s + '" data-tune="' + s + '">🔊 ' + V.STR_NAMES[s] + '</button>'; }).join('') + '</div>';
    freeFb.right.innerHTML = '<p class="vfree-tip">Toca nos sítios do braço para ouvir cada nota.<br><b>0</b> = corda solta, <b>1–4</b> = dedos.<br>Os botões <b>Afinar</b> tocam a corda solta sem parar: afina o teu violino até soar igual!</p>';
    $('tune-box').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.tune-btn') : null;
      if (b) toggleTuner(+b.getAttribute('data-tune'), b);
    });
    quiz = new P.Quiz(quizKb, { q: $('quiz-q'), opts: $('quiz-opts'), fb: $('quiz-fb'), streak: $('quiz-streak'), best: $('quiz-best') }, Store);
    P.app = {
      game: game, quiz: quiz, store: Store, openSong: openSong, startMode: startMode, songKb: songKb, songFb: songFb, freeFb: freeFb,
      setInstrument: setInstrumentPref, opts: opts, openPick: openPick,
      livre: { active: isLivre, metro: function () { return !!metroTimer; } },
    };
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
    $('btn-vfree').onclick = function () { P.Audio.unlock(); openVFree(); };
    $('vfree-bow').onclick = function () { opts.bow = !opts.bow; Store.set('vBow', opts.bow); openVFree(); };
    $('vfree-labels').onclick = function () { opts.labels = !opts.labels; Store.set('labels', opts.labels); applyLabels(); };
    $('song-back').onclick = $('vfree-back').onclick = $('free-back').onclick = $('quiz-back').onclick = $('res-menu').onclick = goHome;
    $('song-restart').onclick = function () { startMode(curMode || lastMode); };
    $('res-again').onclick = function () { startMode(curMode || lastMode); };
    $('song-pause').onclick = togglePause;
    $('song-score').onclick = $('start-score').onclick = function (e) { e.stopPropagation(); openScore(); };
    $('score-close').onclick = closeScore;
    $('score-names').onclick = $('livre-names').onclick = function () { Store.set('scoreNames', !scoreNames()); refreshNames(); };
    $('livre-play').onclick = livrePlay;
    $('livre-metro').onclick = toggleLivreMetro;
    $('livre-zoom-in').onclick = function () { if (lZoomIdx < ZOOMS.length - 1) { lZoomIdx++; livreZoom(); } };
    $('livre-zoom-out').onclick = function () { if (lZoomIdx > 0) { lZoomIdx--; livreZoom(); } };
    window.addEventListener('resize', function () { if (isLivre()) setTimeout(livreZoom, 60); });
    $('free-pick').onclick = function () { openPick('piano'); };
    $('vfree-pick').onclick = function () { openPick('violin'); };
    $('pick-close').onclick = function () { $('pick').classList.remove('show'); };
    $('pick-list').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.pick-song') : null;
      if (b) { P.Audio.unlock(); pickSong(b.getAttribute('data-pick')); }
    });
    $('score-play').onclick = scorePlay;
    $('score-speed').onclick = scoreSpeed;
    $('score-zoom-in').onclick = function () { if (zoomIdx < ZOOMS.length - 1) { zoomIdx++; applyZoom(); } };
    $('score-zoom-out').onclick = function () { if (zoomIdx > 0) { zoomIdx--; applyZoom(); } };
    $('score-img').onerror = function () { $('score-view').classList.add('missing'); };
    $('score-img').onload = function () { $('score-view').classList.remove('missing'); };
    window.addEventListener('resize', function () { if (scoreOpen()) applyZoom(); });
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
      else if (b.hasAttribute('data-inst')) { if (!b.disabled) { setInstrumentPref(b.getAttribute('data-inst')); optsDirty = true; resumeOnClose = false; } }
      else if (b.hasAttribute('data-tog')) {
        var k = b.getAttribute('data-tog');
        opts[k] = !opts[k];
        Store.set({ metro: 'metro', acc: 'vAcc', use4: 'v4', bow: 'vBow', bowDir: 'vBowDir' }[k], opts[k]);
        optsDirty = true;
        if (k !== 'metro' && k !== 'bowDir' && game.isViolin()) { applyInstrument(); resumeOnClose = false; }
        refreshStartOpts();
      }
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
        if ($('pick').classList.contains('show')) $('pick').classList.remove('show');
        else if (scoreOpen()) closeScore();
        else if ($('start-card').classList.contains('show')) closeStart();
        else if (screen !== 'home') goHome();
      } else if (e.code === 'Space' && screen === 'song' && !scoreOpen() && !$('start-card').classList.contains('show') && !$('results').classList.contains('show')) {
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
