/* Nível 3 — Médio: duas mãos. Melodia na direita, acompanhamento simples na esquerda.
 * Cada melodia foi conferida nota a nota com a partitura indicada em `source`;
 * salvo indicação em contrário, a mão esquerda é um acompanhamento nosso. */
PianoSongs.add({
  id: 'brilha-brilha-duas-maos', title: 'Brilha, Brilha, Estrelinha (duas mãos)', composer: 'Tradicional (França)', level: 3, bpm: 92, timeSig: [4, 4],
  tip: 'A mão esquerda toca duas teclas ao mesmo tempo. O dedo 5 fica quase sempre no Dó; só o polegar passeia entre o Sol e o Lá.',
  source: 'https://github.com/KDE/gcompris/blob/master/src/activities/piano_composition/melodies.js («Twinkle Twinkle Little Star»; acompanhamento nosso)',
  right: 'C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2 | G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2 | G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2 | C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2',
  left:  'C3+G3:4 | C3+A3:2 C3+G3:2 | C3+A3:2 C3+G3:2 | D3+G3:2 C3+G3:2 | C3+G3:2 C3+A3:2 | C3+G3:2 D3+G3:2 | C3+G3:2 C3+A3:2 | C3+G3:2 D3+G3:2 | C3+G3:4 | C3+A3:2 C3+G3:2 | C3+A3:2 C3+G3:2 | D3+G3:2 C3+G3:2',
});
PianoSongs.add({
  id: 'ode-alegria-completa', title: 'Ode à Alegria (completa, duas mãos)', composer: 'L. v. Beethoven', level: 3, bpm: 100, timeSig: [4, 4],
  tip: 'Já conheces a melodia! Agora a esquerda acompanha com Dó+Sol e Ré+Sol. No fim da terceira linha o polegar direito desce até ao Sol grave.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/BeethovenLv/ode/ode.ly (soprano; transposto de Sol para Dó; acompanhamento nosso)',
  right: 'E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | E4:1.5 D4:0.5 D4:2 | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:0.5 C4:2 | D4:1 D4:1 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 G3:2 | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:0.5 C4:2',
  left:  'C3+G3:4 | C3+G3:4 | C3+G3:4 | C3+G3:2 D3+G3:2 | C3+G3:4 | C3+G3:4 | C3+G3:4 | D3+G3:2 C3+G3:2 | D3+G3:2 C3+G3:2 | D3+G3:2 C3+G3:2 | D3+G3:2 C3+G3:2 | E3:1 D3:1 D3:2 | C3+G3:4 | C3+G3:4 | C3+G3:4 | D3+G3:2 C3+G3:2',
});
PianoSongs.add({
  id: 'largo-novo-mundo', title: 'Largo da Sinfonia do Novo Mundo', composer: 'A. Dvořák', level: 3, bpm: 69, timeSig: [4, 4],
  tip: 'Muito lento e cantado. A parte do meio é mais triste; no fim a melodia sobe até ao Mi agudo antes de descansar.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/DvorakA/O95/Sym9/Sym9-lys/woods.notesL.ily (corne inglês, compassos 7–18; transposto para Dó, valores duplicados; acompanhamento nosso)',
  right: 'E4:1.5 G4:0.5 G4:2 | E4:1.5 D4:0.5 C4:2 | D4:1.5 E4:0.5 G4:1.5 E4:0.5 | D4:4 | E4:1.5 G4:0.5 G4:2 | E4:1.5 D4:0.5 C4:2 | D4:1 E4:1 D4:1.5 C4:0.5 | C4:4 | A4:1.5 C5:0.5 C5:2 | B4:1 G4:1 A4:2 | A4:1 C5:1 B4:1 G4:1 | A4:4 | A4:1.5 C5:0.5 C5:2 | B4:1 G4:1 A4:2 | A4:1 C5:1 B4:1 G4:1 | A4:4 | E4:1.5 G4:0.5 G4:2 | E4:1 D4:1 C4:2 | D4:1.5 E4:0.5 G4:1.5 E4:0.5 | D4:4 | E4:1.5 G4:0.5 G4:2 | C5:1.5 D5:0.5 E5:2 | D5:1.5 C5:0.5 D5:1 A4:1 | C5:4',
  left:  'C3+G3:4 | C3+G3:4 | D3+G3:2 C3+G3:2 | D3+G3:4 | C3+G3:4 | C3+G3:4 | G3:4 | C3+G3:4 | E3+A3:4 | E3+B3:2 E3+A3:2 | E3+A3:2 E3+B3:2 | E3+A3:4 | E3+A3:4 | E3+B3:2 E3+A3:2 | E3+A3:2 E3+B3:2 | E3+A3:4 | C3+G3:4 | C3+G3:4 | D3+G3:2 C3+G3:2 | D3+G3:4 | C3+G3:4 | C3+G3:4 | C3+A3:4 | C3+G3:4',
});
PianoSongs.add({
  id: 'canone-pachelbel', title: 'Cânone de Pachelbel (início)', composer: 'J. Pachelbel', level: 3, bpm: 76, timeSig: [4, 4],
  tip: 'A esquerda repete sempre as mesmas oito notas: Dó, Sol, Lá, Mi, Fá, Dó, Fá, Sol. Aprende-as primeiro de cor e só depois junta a direita.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/PachelbelJ/Canon_per_3_Violini_e_Basso/Canon_per_3_Violini_e_Basso-lys/violin_common.ily (violino I, compassos 3–8 e 1.ª nota do 9; baixo de violoncello.ily; transposto de Ré para Dó, valores duplicados, baixo uma oitava acima)',
  right: 'E5:2 D5:2 | C5:2 B4:2 | A4:2 G4:2 | A4:2 B4:2 | C5:2 B4:2 | A4:2 G4:2 | F4:2 E4:2 | F4:2 D4:2 | C4:1 E4:1 G4:1 F4:1 | E4:1 C4:1 E4:1 D4:1 | C4:1 A3:1 C4:1 G4:1 | F4:1 A4:1 G4:1 F4:1 | E4:4',
  left:  'C3:2 G3:2 | A3:2 E3:2 | F3:2 C3:2 | F3:2 G3:2 | C3:2 G3:2 | A3:2 E3:2 | F3:2 C3:2 | F3:2 G3:2 | C3:2 G3:2 | A3:2 E3:2 | F3:2 C3:2 | F3:2 G3:2 | C3+G3:4',
});
PianoSongs.add({
  id: 'auld-lang-syne', title: 'Canção da Despedida (Auld Lang Syne)', composer: 'Tradicional (Escócia)', level: 3, bpm: 92, timeSig: [4, 4], pickup: 1,
  tip: 'Está em Fá maior, mas a melodia não usa nenhuma tecla preta — só a esquerda toca o Si bemol. Faz bem o ritmo «longa-curta».',
  source: 'https://github.com/00sapo/OpenEWLD/blob/master/dataset/Robert_Burns-%5BTraditional%5D/Auld_Lang_Syne/Auld_Lang_Syne.mxl (acompanhamento nosso)',
  right: 'C4:1 | F4:1.5 E4:0.5 F4:1 A4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 F4:0.5 A4:1 C5:1 | D5:3 D5:1 | C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 D4:0.5 D4:1 C4:1 | F4:3 D5:1 | C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1 D5:1 | C5:1.5 A4:0.5 A4:1 C5:1 | D5:3 D5:1 | C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 D4:0.5 D4:1 C4:1 | F4:3',
  left:  'R:1 | F3+A3:4 | C3+G3:4 | F3+A3:4 | F3+Bb3:4 | F3+A3:4 | C3+G3:4 | F3+Bb3:3 C3+G3:1 | F3+A3:4 | F3+A3:4 | C3+G3:4 | F3+A3:4 | F3+Bb3:4 | F3+A3:4 | C3+G3:4 | F3+Bb3:3 C3+G3:1 | F3+A3:3',
});
PianoSongs.add({
  id: 'amazing-grace', title: 'Amazing Grace', composer: 'Tradicional', level: 3, bpm: 84, timeSig: [3, 4], pickup: 1,
  tip: 'Conta em três, devagar. A esquerda segura cada acorde o compasso inteiro — carrega e deixa soar.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/Anonymous/new_britain/new_britain.ly (soprano; as duas notas longas ligadas com 5 tempos, como em thesession.org tune 2749 setting 43562; acompanhamento nosso)',
  right: 'D4:1 | G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | G4:2 E4:1 | D4:2 D4:1 | G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | D5:3~ | D5:2 B4:1 | D5:1.5 B4:0.5 D5:0.5 B4:0.5 | G4:2 D4:1 | E4:1.5 G4:0.5 G4:0.5 E4:0.5 | D4:2 D4:1 | G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | G4:3~ | G4:2',
  left:  'R:1 | G3+B3:3 | G3+B3:3 | C3+G3:3 | G3+B3:3 | G3+B3:3 | G3+B3:3 | D3+A3:3 | D3+A3:2 R:1 | G3+B3:3 | G3+B3:3 | C3+G3:3 | G3+B3:3 | G3+B3:3 | G3+B3:2 D3+A3:1 | G3+B3:3 | G3+B3:2',
});
PianoSongs.add({
  id: 'jingle-bells-completo', title: 'Jingle Bells (completo, duas mãos)', composer: 'J. Pierpont', level: 3, bpm: 126, timeSig: [4, 4],
  tip: 'Agora com a estrofe antes do refrão, em Sol maior. Só há um Fá sustenido, na segunda linha. A esquerda usa três posições: Sol+Si, Dó+Sol e Ré+Lá.',
  source: 'https://github.com/00sapo/OpenEWLD/blob/master/dataset/James_Pierpont/Jingle_Bells/Jingle_Bells.mxl (1.ª estrofe e refrão; acompanhamento nosso)',
  right: 'D4:1 B4:1 A4:1 G4:1 | D4:2 R:1 D4:0.5 D4:0.5 | D4:1 B4:1 A4:1 G4:1 | E4:2 R:2 | E4:1 C5:1 B4:1 A4:1 | F#4:2 R:2 | D5:1 D5:1 C5:1 A4:1 | B4:2 R:2 | D4:1 B4:1 A4:1 G4:1 | D4:2 R:2 | D4:1 B4:1 A4:1 G4:1 | E4:2 R:1 E4:1 | E4:1 C5:1 B4:1 A4:1 | D5:1 D5:1 D5:1.5 D5:0.5 | E5:1 D5:1 C5:1 A4:1 | G4:2 D5:2 | B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:0.5 | B4:3 R:1 | C5:1 C5:1 C5:1.5 C5:0.5 | C5:1 B4:1 B4:1 B4:0.5 B4:0.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 | B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:0.5 | B4:4 | C5:1 C5:1 C5:1.5 C5:0.5 | C5:1 B4:1 B4:1 B4:0.5 B4:0.5 | D5:1 D5:1 C5:1 A4:1 | G4:4',
  left:  'G3+B3:4 | G3+B3:4 | G3+B3:4 | C3+G3:4 | C3+G3:4 | D3+A3:4 | D3+A3:4 | G3+B3:4 | G3+B3:4 | G3+B3:4 | G3+B3:4 | C3+G3:4 | C3+G3:4 | G3+B3:4 | D3+A3:4 | G3+B3:4 | G3+B3:4 | G3+B3:4 | G3+B3:4 | G3+B3:4 | C3+G3:4 | G3+B3:4 | D3+A3:4 | D3+A3:4 | G3+B3:4 | G3+B3:4 | G3+B3:4 | G3+B3:4 | C3+G3:4 | G3+B3:4 | D3+A3:4 | G3+B3:4',
});
PianoSongs.add({
  id: 'greensleeves', title: 'Greensleeves', composer: 'Tradicional (Inglaterra)', level: 3, bpm: 126, timeSig: [3, 4], pickup: 1,
  tip: 'Uma melodia antiga em Lá menor. Tem duas teclas pretas: o Sol sustenido e o Fá sustenido. Atenção: na primeira parte o Fá agudo é natural (tecla branca), na segunda é sustenido.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/Traditional/GreensleevesAcc/GreensleevesAcc.ly (melodia; acompanhamento nosso)',
  right: 'A4:1 | C5:2 D5:1 | E5:1.5 F5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 | C5:2 A4:1 | A4:1.5 G#4:0.5 A4:1 | B4:2 G#4:1 | E4:2 A4:1 | C5:2 D5:1 | E5:1.5 F5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 | C5:1.5 B4:0.5 A4:1 | G#4:1.5 F#4:0.5 G#4:1 | A4:3 | A4:3 | G5:3 | G5:1.5 F#5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 | C5:2 A4:1 | A4:1.5 G#4:0.5 A4:1 | B4:2 G#4:1 | E4:3 | G5:3 | G5:1.5 F#5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1 | C5:1.5 B4:0.5 A4:1 | G#4:1.5 F#4:0.5 G#4:1 | A4:3 | A4:3',
  left:  'R:1 | E3+A3:3 | E3+A3:3 | D3+G3:3 | D3+G3:3 | E3+A3:3 | E3+A3:3 | E3+B3:3 | E3+B3:3 | E3+A3:3 | E3+A3:3 | D3+G3:3 | D3+G3:3 | E3+A3:3 | E3+B3:3 | E3+A3:3 | E3+A3:3 | C3+G3:3 | C3+G3:3 | D3+G3:3 | D3+G3:3 | E3+A3:3 | E3+A3:3 | E3+B3:3 | E3+B3:3 | C3+G3:3 | C3+G3:3 | D3+G3:3 | D3+G3:3 | E3+A3:3 | E3+B3:3 | E3+A3:3 | E3+A3:3',
});
PianoSongs.add({
  id: 'minuete-em-sol', title: 'Minuete em Sol', composer: 'C. Petzold (Caderno de Anna Magdalena Bach)', level: 3, bpm: 96, timeSig: [3, 4],
  tip: 'Uma dança elegante em três tempos. Todos os Fás são sustenidos! Aqui a esquerda toca o baixo original, que também canta: estuda primeiro cada mão sozinha, devagar.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/BachJS/BWVAnh114/anna-magdalena-04/anna-magdalena-04.ly (compassos 1–16, as duas mãos como no original, sem ornamentos)',
  right: 'D5:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5 | D5:1 G4:1 G4:1 | E5:1 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 | G5:1 G4:1 G4:1 | C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4:1 G4:0.5 A4:0.5 B4:0.5 G4:0.5 | A4:3 | D5:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5 | D5:1 G4:1 G4:1 | E5:1 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 | G5:1 G4:1 G4:1 | C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | A4:1 B4:0.5 A4:0.5 G4:0.5 F#4:0.5 | G4:3',
  left:  'G3+B3+D4:2 A3:1 | B3:3 | C4:3 | B3:3 | A3:3 | G3:3 | D4:1 B3:1 G3:1 | D4:1 D3:0.5 C4:0.5 B3:0.5 A3:0.5 | B3:2 A3:1 | G3:1 B3:1 G3:1 | C4:3 | B3:1 C4:0.5 B3:0.5 A3:0.5 G3:0.5 | A3:2 F#3:1 | G3:2 B3:1 | C4:1 D4:1 D3:1 | G3:2 G2:1',
});
