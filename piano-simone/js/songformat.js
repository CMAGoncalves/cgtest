/* Formato das músicas — partilhado entre a aplicação (browser) e o validador (node).
 *
 * PianoSongs.add({
 *   id: 'ode-alegria',            // único, kebab-case
 *   title: 'Ode à Alegria',
 *   composer: 'L. v. Beethoven',  // ou 'Tradicional'
 *   level: 1,                     // 1 (muito fácil) … 5 (difícil)
 *   bpm: 100,                     // andamento em semínimas por minuto
 *   timeSig: [4, 4],
 *   pickup: 0,                    // tempos da anacruse (compasso inicial incompleto), opcional
 *   tip: 'Dica curta em português para a aluna.',
 *   right: 'E4:1 E4:1 F4:1 G4:1 | ...',   // mão direita (obrigatória)
 *   left:  'C3+G3:4 | ...',               // mão esquerda (opcional)
 * });
 *
 * Token = <notas>:<duração>   notas: C4, F#4, Bb3, acordes com '+', pausa = R
 *                             duração em tempos (semínima = 1): 0.5, 1.5, 1/3, ...
 * Ligadura de prolongação: '~' no fim do token liga-o ao token seguinte (mesmas notas),
 *   p.ex. 'D5:3~ | D5:2' soa como uma única nota de 5 tempos.
 * '|' separa compassos (obrigatório; o validador confere a soma de cada compasso).
 */
(function (root) {
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var songs = [];

  function noteToMidi(name) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!m) throw new Error('nota inválida: "' + name + '"');
    return 12 * (parseInt(m[3], 10) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  function parseDur(s) {
    var v;
    if (/^\d+\/\d+$/.test(s)) { var p = s.split('/'); v = p[0] / p[1]; }
    else if (/^\d*\.?\d+$/.test(s)) v = parseFloat(s);
    if (!(v > 0)) throw new Error('duração inválida: "' + s + '"');
    return v;
  }
  /* Devolve { events:[{start,dur,midi:[..]}], bars:[soma de cada compasso], total } (tempos). */
  function parseTrack(str) {
    var events = [], bars = [], t = 0, barStart = 0, tied = null;
    String(str || '').split(/\s+/).forEach(function (tok) {
      if (!tok) return;
      if (tok === '|') { bars.push(t - barStart); barStart = t; return; }
      var i = tok.lastIndexOf(':');
      if (i < 1) throw new Error('token inválido: "' + tok + '"');
      var tie = tok.charAt(tok.length - 1) === '~';
      if (tie) tok = tok.slice(0, -1);
      var dur = parseDur(tok.slice(i + 1)), head = tok.slice(0, i);
      if (head !== 'R') {
        var midi = head.split('+').map(noteToMidi).sort(function (a, b) { return a - b; });
        if (tied && tied.midi.join() === midi.join()) tied.dur += dur;   // continuação de uma ligadura
        else { if (tied) throw new Error('ligadura sem continuação antes de "' + tok + '"'); tied = { start: t, dur: dur, midi: midi }; events.push(tied); }
        if (!tie) tied = null;
      } else if (tied) throw new Error('ligadura seguida de pausa');
      t += dur;
    });
    if (t - barStart > 1e-9) bars.push(t - barStart);
    return { events: events, bars: bars, total: t };
  }
  function barLength(song) { return song.timeSig[0] * 4 / song.timeSig[1]; }

  var api = {
    songs: songs,
    add: function (song) { songs.push(song); },
    noteToMidi: noteToMidi, parseTrack: parseTrack, barLength: barLength,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PianoSongs = api;
})(typeof window !== 'undefined' ? window : globalThis);
