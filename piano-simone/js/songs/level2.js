/* Nível 2 — Fácil: só mão direita, mais teclas, colcheias, ritmos pontuados, anacruses.
 * Cada melodia foi conferida nota a nota com a partitura indicada em `source`. */
PianoSongs.add({
  id: 'frei-joao', title: 'Frei João (Frère Jacques)', composer: 'Tradicional (França)', level: 2, bpm: 104, timeSig: [4, 4],
  tip: 'Cada bocadinho toca-se duas vezes. No «toca o sino» os dedos correm mais depressa.',
  source: 'https://github.com/KDE/gcompris/blob/master/src/activities/piano_composition/melodies.js («Frère Jacques»; transposto de Fá para Sol)',
  right: 'G4:1 A4:1 B4:1 G4:1 | G4:1 A4:1 B4:1 G4:1 | B4:1 C5:1 D5:2 | B4:1 C5:1 D5:2 | D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:1 G4:1 | D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:1 G4:1 | G4:1 D4:1 G4:2 | G4:1 D4:1 G4:2',
});
PianoSongs.add({
  id: 'quinta-tio-manel', title: 'Na Quinta do Tio Manel', composer: 'Tradicional (EUA)', level: 2, bpm: 108, timeSig: [4, 4],
  tip: 'O «ia-ia-ô» é Si–Si–Lá–Lá–Sol. Repara no salto de Sol para o Ré grave.',
  source: 'https://github.com/KDE/gcompris/blob/master/src/activities/piano_composition/melodies.js («Old MacDonald Had a Farm»; uma oitava acima)',
  right: 'G4:1 G4:1 G4:1 D4:1 | E4:1 E4:1 D4:2 | B4:1 B4:1 A4:1 A4:1 | G4:2 D4:2 | G4:1 G4:1 G4:1 D4:1 | E4:1 E4:1 D4:2 | B4:1 B4:1 A4:1 A4:1 | G4:4',
});
PianoSongs.add({
  id: 'alouette', title: 'Alouette', composer: 'Tradicional (França / Canadá)', level: 2, bpm: 104, timeSig: [4, 4],
  tip: 'Tem uma tecla preta, o Si bemol. A meio há saltos divertidos entre o Dó agudo e o Dó grave.',
  source: 'https://github.com/00sapo/OpenEWLD/blob/master/dataset/%5BTraditional%5D/Alouette/Alouette.mxl',
  right: 'F4:1.5 G4:0.5 A4:1 A4:1 | G4:0.5 F4:0.5 G4:0.5 A4:0.5 F4:1 C4:1 | F4:1.5 G4:0.5 A4:1 A4:1 | G4:0.5 F4:0.5 G4:0.5 A4:0.5 F4:2 | F4:0.5 G4:0.5 A4:0.5 Bb4:0.5 C5:0.5 C5:0.5 C5:1 | C5:0.5 D5:0.5 C5:0.5 Bb4:0.5 A4:0.5 G4:0.5 F4:0.5 R:0.5 | C5:0.5 C5:0.5 C5:1 C4:0.5 C4:0.5 C4:1 | C5:0.5 C5:0.5 C5:1 C4:0.5 C4:0.5 C4:1 | C5:4 | F4:1.5 G4:0.5 A4:1 A4:1 | G4:0.5 F4:0.5 G4:0.5 A4:0.5 F4:1 C4:1 | F4:1.5 G4:0.5 A4:1 A4:1 | G4:0.5 F4:0.5 G4:0.5 A4:0.5 F4:2',
});
PianoSongs.add({
  id: 'yankee-doodle', title: 'Yankee Doodle', composer: 'Tradicional (EUA)', level: 2, bpm: 80, timeSig: [2, 4],
  tip: 'Tem uma tecla preta: o Fá sustenido (a preta logo à direita do Fá). Na segunda parte a mão desce até ao Si grave.',
  source: 'https://github.com/adactio/TheSession-data/blob/main/json/tunes.json (thesession.org, tune 10574, setting 10574)',
  right: 'G4:0.5 G4:0.5 A4:0.5 B4:0.5 | G4:0.5 B4:0.5 A4:0.5 D4:0.5 | G4:0.5 G4:0.5 A4:0.5 B4:0.5 | G4:1 F#4:1 | G4:0.5 G4:0.5 A4:0.5 B4:0.5 | C5:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4:0.5 D4:0.5 E4:0.5 F#4:0.5 | G4:1 G4:1 | E4:0.75 F#4:0.25 E4:0.5 D4:0.5 | E4:0.5 F#4:0.5 G4:1 | D4:0.75 E4:0.25 D4:0.5 C4:0.5 | B3:1 D4:1 | E4:0.75 F#4:0.25 E4:0.5 D4:0.5 | E4:0.5 F#4:0.5 G4:0.5 E4:0.5 | D4:0.5 G4:0.5 F#4:0.5 A4:0.5 | G4:1 G4:1',
});
PianoSongs.add({
  id: 'o-susana', title: 'Ó Susana', composer: 'S. Foster', level: 2, bpm: 116, timeSig: [4, 4], pickup: 1,
  tip: 'A música começa antes do primeiro tempo, com duas notas rapidinhas a subir. No refrão, segura bem os dois Fás.',
  source: 'https://github.com/humdrum-tools/foster-songs/blob/main/kern/fostr20.krn (transposto de Sol para Dó; valores duplicados)',
  right: 'C4:0.5 D4:0.5 | E4:1 G4:1 G4:1 A4:1 | G4:1 E4:1 C4:1.5 D4:0.5 | E4:1 E4:1 D4:1 C4:1 | D4:3 C4:0.5 D4:0.5 | E4:1 G4:1 G4:1.5 A4:0.5 | G4:1 E4:1 C4:1.5 D4:0.5 | E4:1 E4:1 D4:1 D4:1 | C4:3 C4:0.5 D4:0.5 | E4:1 G4:1 G4:1 A4:1 | G4:1 E4:1 C4:1.5 D4:0.5 | E4:1 E4:1 D4:1 C4:1 | D4:3 C4:0.5 D4:0.5 | E4:1 G4:1 G4:1 A4:1 | G4:1 E4:1 C4:1.5 D4:0.5 | E4:1 E4:1 D4:1 D4:1 | C4:2 R:2 | F4:2 F4:2 | A4:1 A4:2 A4:1 | G4:1 G4:1 E4:1 C4:1 | D4:3 C4:0.5 D4:0.5 | E4:1 G4:1 G4:1 A4:1 | G4:1 E4:1 C4:1.5 D4:0.5 | E4:1 E4:1 D4:1 D4:1 | C4:2 R:2',
});
PianoSongs.add({
  id: 'feliz-natal', title: 'Desejamos-te um Feliz Natal', composer: 'Tradicional (Inglaterra)', level: 2, bpm: 120, timeSig: [3, 4], pickup: 1,
  tip: 'Conta em três, como uma valsa. Cada frase começa um degrau mais acima do que a anterior. Atenção ao Fá sustenido!',
  source: 'https://github.com/00sapo/OpenEWLD/blob/master/dataset/%5BTraditional%5D/We_Wish_You_a_Merry_Christmas/We_Wish_You_a_Merry_Christmas.mxl (transposto de Dó para Sol)',
  right: 'D4:1 | G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 | E4:1 E4:1 E4:1 | A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4:1 D4:1 D4:1 | B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 | G4:1 E4:1 D4:0.5 D4:0.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1 | G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | B4:1 A4:1 G4:1 | D5:1 D4:1 D4:0.5 D4:0.5 | E4:1 A4:1 F#4:1 | G4:2',
});
PianoSongs.add({
  id: 'o-pinheirinho', title: 'Ó Pinheirinho de Natal (O Tannenbaum)', composer: 'Tradicional (Alemanha)', level: 2, bpm: 96, timeSig: [3, 4], pickup: 1,
  tip: 'Conta em três. Tem uma tecla preta, o Si bemol. A parte do meio sobe até ao Ré agudo e depois a primeira frase volta.',
  source: 'https://github.com/00sapo/OpenEWLD/blob/master/dataset/%5BTraditional%5D/O_Christmas_Tree/O_Christmas_Tree.mxl',
  right: 'C4:1 | F4:0.5 F4:0.5 F4:1 G4:1 | A4:0.5 A4:0.5 A4:1.5 A4:0.5 | G4:0.5 A4:0.5 Bb4:1 E4:1 | G4:1 F4:1 C4:1 | F4:0.5 F4:0.5 F4:1 G4:1 | A4:0.5 A4:0.5 A4:1.5 A4:0.5 | G4:0.5 A4:0.5 Bb4:1 E4:1 | G4:1 F4:1.5 C5:0.5 | C5:0.5 A4:0.5 D5:1.5 C5:0.5 | C5:0.5 Bb4:0.5 Bb4:1.5 Bb4:0.5 | Bb4:0.5 G4:0.5 C5:1.5 Bb4:0.5 | Bb4:0.5 A4:0.5 A4:1 C4:1 | F4:0.5 F4:0.5 F4:1 G4:1 | A4:0.5 A4:0.5 A4:1.5 A4:0.5 | G4:0.5 A4:0.5 Bb4:1 E4:1 | G4:1 F4:1',
});
PianoSongs.add({
  id: 'cancao-de-embalar', title: 'Canção de Embalar', composer: 'J. Brahms', level: 2, bpm: 84, timeSig: [3, 4], pickup: 1,
  tip: 'Toca suave e ligado, como quem embala um bebé. Na segunda parte há saltos de Dó grave a Dó agudo.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/BrahmsJ/O49/Wiegenlied/Wiegenlied-lys/Wiegenlied.ly (voz; transposto de Mi bemol para Dó; sem apogiaturas)',
  right: 'E4:0.5 E4:0.5 | G4:1.5 E4:0.5 E4:1 | G4:1 R:1 E4:0.5 G4:0.5 | C5:1 B4:1.5 A4:0.5 | A4:1 G4:1 D4:0.5 E4:0.5 | F4:1 D4:1 D4:0.5 E4:0.5 | F4:1 R:1 D4:0.5 F4:0.5 | B4:0.5 A4:0.5 G4:1 B4:1 | C5:1 R:1 C4:0.5 C4:0.5 | C5:2 A4:0.5 F4:0.5 | G4:2 E4:0.5 C4:0.5 | F4:1 G4:1 A4:1 | G4:2 C4:0.5 C4:0.5 | C5:2 A4:0.5 F4:0.5 | G4:2 E4:0.5 C4:0.5 | F4:1 E4:1 D4:1 | C4:2',
});
PianoSongs.add({
  id: 'noite-feliz', title: 'Noite Feliz', composer: 'F. X. Gruber', level: 2, bpm: 88, timeSig: [3, 4],
  tip: 'Toca calmamente. É a música deste nível que vai mais longe no teclado: do Dó do meio até ao Fá agudo.',
  source: 'https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/GruberFX/stille_nacht/stille_nacht.ly (soprano; 6/8 escrito em 3/4, transposto de Si bemol para Dó)',
  right: 'G4:1.5 A4:0.5 G4:1 | E4:3 | G4:1.5 A4:0.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 | A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 | D5:2 D5:1 | F5:1.5 D5:0.5 B4:1 | C5:3 | E5:3 | C5:1.5 G4:0.5 E4:1 | G4:1.5 F4:0.5 D4:1 | C4:3~ | C4:3',
});
