#!/usr/bin/env node
/* Valida todas as músicas em js/songs/*.js.  Uso: node tools/validate.js */
const fs = require('fs'), path = require('path');
const PS = require('../js/songformat.js');
const dir = path.join(__dirname, '..', 'js', 'songs');
fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().forEach(f => require(path.join(dir, f)));
const LO = PS.noteToMidi('C2'), HI = PS.noteToMidi('C7'), EPS = 1e-6;
let errors = 0; const ids = new Set();
const err = (s, m) => { errors++; console.log(`  ERRO [${s.id}] ${m}`); };
for (const s of PS.songs) {
  for (const k of ['id', 'title', 'composer', 'level', 'bpm', 'timeSig', 'tip', 'right'])
    if (s[k] == null || s[k] === '') err(s, `falta o campo "${k}"`);
  if (ids.has(s.id)) err(s, 'id duplicado'); ids.add(s.id);
  if (!(s.level >= 1 && s.level <= 5)) err(s, 'level tem de ser 1..5');
  const bar = PS.barLength(s), pickup = s.pickup || 0, totals = {};
  for (const hand of ['right', 'left']) {
    if (!s[hand]) continue;
    let tr; try { tr = PS.parseTrack(s[hand]); } catch (e) { err(s, `${hand}: ${e.message}`); continue; }
    totals[hand] = tr.total;
    tr.bars.forEach((b, i) => {
      const first = i === 0 && pickup > 0, last = i === tr.bars.length - 1;
      const want = first ? pickup : bar;
      if (Math.abs(b - want) > EPS && !(last && b < want)) err(s, `${hand}: compasso ${i + 1} tem ${+b.toFixed(4)} tempos (esperado ${want})`);
    });
    for (const e of tr.events) for (const m of e.midi) if (m < LO || m > HI) err(s, `${hand}: nota fora de C2..C7 (midi ${m}) no tempo ${e.start}`);
  }
  if (totals.left != null && Math.abs(totals.left - totals.right) > EPS) err(s, `mãos com durações diferentes: direita ${totals.right}, esquerda ${totals.left}`);
  console.log(`nível ${s.level}  ${String(s.id).padEnd(28)} ${String(totals.right).padStart(6)} tempos  ${s.left ? '2 mãos' : '1 mão'}`);
}
console.log(`\n${PS.songs.length} músicas, ${errors} erro(s)`);
process.exit(errors ? 1 : 0);
