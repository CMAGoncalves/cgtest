#!/usr/bin/env node
/* Junta index.html + CSS + todo o JS (incluindo todos os js/songs/*.js existentes)
 * num único ficheiro autónomo: dist/piano-simone.html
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
const missing = [];

html = html.replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>\s*/gi, (tag, src) => {
  if (src.indexOf('js/songs/') === 0) {
    if (songsInserted) return '';
    songsInserted = true;
    return songFiles.map((f) => { done.add(f); return inlineJs(f); }).join('\n') + '\n';
  }
  if (!exists(src)) { missing.push(src); return ''; }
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
console.log('    ' + done.size + ' scripts embutidos, ' + songFiles.length + ' ficheiros de músicas: ' + songFiles.map((f) => path.basename(f)).join(', '));
