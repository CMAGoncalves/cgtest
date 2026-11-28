#!/usr/bin/env node
/* Junta index.html + CSS + todo o JS (incluindo todos os js/songs/*.js existentes)
 * num único ficheiro autónomo: dist/piano-simone.html (+ dist/index.html igual).
 * As partituras (scores/*.svg) são copiadas para dist/scores/ — dist/ fica uma pasta pronta a publicar.
 * Uso: node tools/build.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));
const inlineJs = (rel) => '<script>/* ' + rel + ' */\n' + read(rel).replace(/<\/script/gi, '<\\/script') + '\n</script>';

let html = read('index.html');

// CSS
html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, (tag) => {
  const m = /href=["']([^"']+)["']/i.exec(tag);
  if (!m) throw new Error('link sem href: ' + tag);
  return '<style>\n' + read(m[1]) + '\n</style>';
});

// músicas: todas as que existirem em js/songs, por ordem alfabética
const songDir = path.join(root, 'js', 'songs');
const songFiles = fs.existsSync(songDir)
  ? fs.readdirSync(songDir).filter((f) => f.endsWith('.js')).sort().map((f) => 'js/songs/' + f)
  : [];
const done = new Set();
let songsInserted = false;
const missing = [], skipped = [];

html = html.replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>\s*/gi, (tag, src) => {
  if (src.indexOf('js/songs/') === 0) {
    if (songsInserted) return '';
    songsInserted = true;
    return songFiles.map((f) => { done.add(f); return inlineJs(f); }).join('\n') + '\n';
  }
  if (!exists(src)) {
    // ficheiro opcional (tem onerror, p. ex. js/scores.js): se não existir, fica de fora
    if (/\bonerror=/i.test(tag)) { skipped.push(src); return ''; }
    missing.push(src); return '';
  }
  done.add(src);
  return inlineJs(src) + '\n';
});
if (!songsInserted && songFiles.length) throw new Error('index.html não refere js/songs/*.js');
if (missing.length) throw new Error('ficheiros em falta: ' + missing.join(', '));

// ícones: embutidos como data: URI
const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png' };
html = html.replace(/\b(href|src)=["'](icons\/[^"']+)["']/gi, (m, attr, rel) =>
  attr + '="data:' + MIME[path.extname(rel)] + ';base64,' + fs.readFileSync(path.join(root, rel)).toString('base64') + '"');

// verificação: nada externo
const leftovers = html.match(/<(?:script|link|img|iframe|audio|video|source)\b[^>]*\b(?:src|href)=["'](?!data:)[^"'#][^"']*["']/gi) || [];
const urls = (html.match(/url\(\s*["']?(?!data:)[^)]+\)/gi) || []).concat(html.match(/@import[^;]+;/gi) || []);
if (leftovers.length || urls.length) throw new Error('referências externas por resolver:\n' + leftovers.concat(urls).join('\n'));

const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'piano-simone.html');
fs.writeFileSync(out, html);
console.log('OK  ' + path.relative(root, out) + '  (' + (html.length / 1024).toFixed(1) + ' kB)');
// pasta dist/ pronta a publicar: index.html (cópia), ícone para iOS e as partituras (SVG, não embutidas)
fs.writeFileSync(path.join(outDir, 'index.html'), html);
const touchIcon = path.join(root, 'icons', 'apple-touch-icon.png');
if (fs.existsSync(touchIcon)) fs.copyFileSync(touchIcon, path.join(outDir, 'apple-touch-icon.png'));
const scoreSrc = path.join(root, 'scores'), scoreDst = path.join(outDir, 'scores');
let nScores = 0;
if (fs.existsSync(scoreDst)) for (const f of fs.readdirSync(scoreDst)) if (f.endsWith('.svg')) fs.unlinkSync(path.join(scoreDst, f));
if (fs.existsSync(scoreSrc)) {
  fs.mkdirSync(scoreDst, { recursive: true });
  for (const f of fs.readdirSync(scoreSrc)) if (f.endsWith('.svg')) { fs.copyFileSync(path.join(scoreSrc, f), path.join(scoreDst, f)); nScores++; }
}
console.log('    dist/index.html (cópia), ' + nScores + ' partituras em dist/scores/' + (skipped.length ? ', opcionais em falta: ' + skipped.join(', ') : ''));
console.log('    ' + done.size + ' scripts embutidos, ' + songFiles.length + ' ficheiros de músicas: ' + songFiles.map((f) => path.basename(f)).join(', '));
