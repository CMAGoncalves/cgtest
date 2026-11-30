#!/usr/bin/env python3
"""Gera as partituras (SVG) de todas as músicas da aplicação a partir dos dados em js/songs/*.js.

Uso:  python3 tools/make_scores.py [--only <id> ...] [--keys] [--keep <dir>] [--jobs N]

  - converte cada música para LilyPond (ficheiros .ly num directório temporário),
  - compila para scores/<id>.svg (uma única página alta por música),
  - compila também para MIDI e compara nota a nota com PianoSongs.parseTrack (verificação),
  - gera também scores/<id>-notas.svg: a mesma partitura com os nomes das notas (Dó, Ré, Mi…) por baixo,
  - escreve js/scores.js  (window.PianoScores = { id: {w, h, nh}, ... }) só com as que passaram
    (nh = altura da variante com nomes; omitido se essa variante falhou).

Requisitos: node, lilypond >= 2.24.   --keys mostra apenas a tabela de tonalidades inferidas.
"""
import argparse, json, os, re, shutil, struct, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction as F
from functools import lru_cache

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCORES_DIR = os.path.join(ROOT, 'scores')
MANIFEST = os.path.join(ROOT, 'js', 'scores.js')
SVG_WIDTH_PX = 1000          # largura nominal escrita no SVG / manifesto

# ----------------------------------------------------------------------------- dados
NODE_DUMP = r"""
const path=require('path'),fs=require('fs');const root=process.argv[1];
const PS=require(path.join(root,'js','songformat.js'));const d=path.join(root,'js','songs');
fs.readdirSync(d).filter(f=>f.endsWith('.js')).sort().forEach(f=>require(path.join(d,f)));
const out=PS.songs.map(s=>{const o={};for(const k of ['id','title','level','bpm','timeSig','pickup','right','left','source','tip'])o[k]=s[k];
o.ev={};for(const h of ['right','left'])if(s[h])o.ev[h]=PS.parseTrack(s[h]).events;return o});
process.stdout.write(JSON.stringify(out));
"""

def load_songs():
    out = subprocess.run(['node', '-e', NODE_DUMP, ROOT], capture_output=True, text=True, check=True).stdout
    return json.loads(out)

SEMI = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
LETTERS = 'CDEFGAB'

def name_to_midi(n):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', n)
    return 12 * (int(m.group(3)) + 1) + SEMI[m.group(1)] + {'#': 1, 'b': -1, '': 0}[m.group(2)]

def parse_dur(s):
    if '/' in s:
        a, b = s.split('/'); return F(int(a), int(b))
    return F(s)

def parse_track(text):
    """Réplica exacta (com fracções) de PianoSongs.parseTrack.  Evento: dict(start, dur, notes=[(midi, nome)])."""
    events, t, tied = [], F(0), None
    for tok in (text or '').split():
        if tok == '|':
            continue
        tie = tok.endswith('~')
        if tie: tok = tok[:-1]
        i = tok.rindex(':')
        dur, head = parse_dur(tok[i + 1:]), tok[:i]
        if head != 'R':
            notes = sorted((name_to_midi(n), n) for n in head.split('+'))
            if tied is not None and [m for m, _ in tied['notes']] == [m for m, _ in notes]:
                tied['dur'] += dur
            else:
                assert tied is None, 'ligadura sem continuação'
                tied = dict(start=t, dur=dur, notes=notes); events.append(tied)
            if not tie: tied = None
        else:
            assert tied is None
        t += dur
    return events, t

# ----------------------------------------------------------------------------- tonalidade
MAJ_TONIC = {-7: 'ces', -6: 'ges', -5: 'des', -4: 'aes', -3: 'ees', -2: 'bes', -1: 'f', 0: 'c', 1: 'g',
             2: 'd', 3: 'a', 4: 'e', 5: 'b', 6: 'fis', 7: 'cis'}
MIN_TONIC = {-7: 'aes', -6: 'ees', -5: 'bes', -4: 'f', -3: 'c', -2: 'g', -1: 'd', 0: 'a', 1: 'e',
             2: 'b', 3: 'fis', 4: 'cis', 5: 'gis', 6: 'dis', 7: 'ais'}
PT = {'c': 'Dó', 'd': 'Ré', 'e': 'Mi', 'f': 'Fá', 'g': 'Sol', 'a': 'Lá', 'b': 'Si'}

# Correcções manuais à inferência automática (excertos que modulam e terminam fora da tónica).
KEY_OVERRIDES = {
    # id: (número de sustenidos (+) / bemóis (-), 'major' | 'minor')
    'sonatina-clementi': (0, 'major'),   # a exposição acaba na dominante (Sol), com mais Fá♯ do que Fá
    'allegretto-7-sinfonia': (0, 'minor'),  # Lá menor (acaba em Lá; o Fá♯/Sol♯ são da escala melódica)
    'greensleeves': (0, 'minor'),        # Lá menor dórico/harmónico (Fá♯ e Sol♯ como alterações)
}

def key_letters(fifths):
    """letra -> alteração (-1, 0, +1) dada a armação de clave."""
    alt = {l: 0 for l in LETTERS}
    for l in 'FCGDAEB'[:max(fifths, 0)]: alt[l] = 1
    for l in 'BEADGCF'[:max(-fifths, 0)]: alt[l] = -1
    return alt

def infer_key(song, tracks):
    """Devolve (fifths, mode, info).  Escolhe a armação que minimiza as alterações; desempata (e escolhe
    maior/menor) pelas notas do baixo/melodia no início e no fim e pela presença da sensível."""
    cnt = [0] * 12
    for evs in tracks.values():
        for e in evs:
            for m, _ in e['notes']: cnt[m % 12] += 1
    total = sum(cnt)
    bass = tracks.get('left') or tracks['right']
    mel = tracks['right']
    fb, lb = bass[0]['notes'][0][0] % 12, bass[-1]['notes'][0][0] % 12
    fm, lm = mel[0]['notes'][-1][0] % 12, mel[-1]['notes'][-1][0] % 12
    cands = []
    for f in range(-6, 7):
        kl = key_letters(f)
        dia = {(SEMI[l] + a) % 12 for l, a in kl.items()}
        outside = sum(c for pc, c in enumerate(cnt) if pc not in dia)
        maj = (f * 7) % 12; mi = (maj + 9) % 12
        if 'left' in tracks:
            smaj = 2 * (lb == maj) + 2 * (fb == maj) + (lm == maj) + (fm == maj)
            smin = 2 * (lb == mi) + 2 * (fb == mi) + (lm == mi) + (fm == mi)
        else:                                   # só melodia: a nota final pesa mais do que a inicial
            smaj = 3 * (lm == maj) + (fm == maj)
            smin = 3 * (lm == mi) + (fm == mi)
        lead, nat7 = cnt[(mi - 1) % 12], cnt[(mi - 2) % 12]
        if lead > 0 and lead >= 0.3 * nat7: smin += 1
        mode = 'minor' if smin > smaj else 'major'
        cands.append((outside, f, mode, max(smaj, smin)))
    best = min(c[0] for c in cands)
    margin = best + max(1, round(0.03 * total)) if best else 0
    pool = [c for c in cands if c[0] <= margin]
    pool.sort(key=lambda c: (-c[3], c[0], abs(c[1])))
    outside, f, mode, _ = pool[0]
    auto = (f, mode)
    if song['id'] in KEY_OVERRIDES:
        f, mode = KEY_OVERRIDES[song['id']]
    return f, mode, dict(auto=auto, outside=outside, total=total)

def key_name(f, mode):
    t = (MAJ_TONIC if mode == 'major' else MIN_TONIC)[f]
    return PT[t[0]] + {'is': '♯', 'es': '♭', 's': '♭', '': ''}[t[1:]] + (' maior' if mode == 'major' else ' menor')

class Speller:
    """Escolhe a grafia (letra + alteração) de cada nota segundo a tonalidade.
    Notas diatónicas: grafia da armação.  Notas cromáticas: grafia dos dados (que vem da fonte), excepto
      - sensível de tonalidade menor que seria Si♯/Mi♯ (p.ex. Si♯ em Dó♯ menor), quando o compasso tem
        a dominante e não tem a nota natural uma quinta acima (acorde de dominante e não empréstimo);
      - 3.º e 6.º graus abaixados em tonalidades maiores com 3+ bemóis (Dó♭/Fá♭ em Lá♭ maior), quando o
        compasso não contém o grau natural correspondente (mistura modal e não nota de passagem)."""
    def __init__(self, fifths, mode):
        self.f, self.mode = fifths, mode
        self.kl = key_letters(fifths)
        self.dia = {(SEMI[l] + a) % 12: (l, a) for l, a in self.kl.items()}
        self.maj = (fifths * 7) % 12
        self.min = (self.maj + 9) % 12

    def spell(self, midi, name, barpcs):
        pc = midi % 12
        if pc in self.dia:
            return self.dia[pc]
        letter, alt = name[0], {'#': 1, 'b': -1}.get(name[1:2], 0)
        if self.mode == 'minor' and pc == (self.min - 1) % 12:
            l7, a7 = self.dia[(self.min - 2) % 12]
            if a7 + 1 <= 1:
                if alt != 0:
                    return (l7, a7 + 1)
                if (self.min + 7) % 12 in barpcs and (pc + 7) % 12 not in barpcs:
                    return (l7, a7 + 1)
        if self.mode == 'major' and self.f <= -3 and alt == 0:
            for deg in (4, 9):                     # 3.º e 6.º graus
                if pc == (self.maj + deg - 1) % 12 and (self.maj + deg) % 12 not in barpcs:
                    l, a = self.dia[(self.maj + deg) % 12]
                    if a - 1 >= -1: return (l, a - 1)
        return (letter, alt)

def ly_pitch(midi, letter, alt):
    octave = (midi - alt - SEMI[letter]) // 12 - 1
    assert 12 * (octave + 1) + SEMI[letter] + alt == midi
    n = letter.lower() + {0: '', 1: 'is', -1: 'es'}[alt]
    k = octave - 3
    return n + ("'" * k if k > 0 else ',' * -k)

# ----------------------------------------------------------------------------- ritmo
def meter_units(num, den):
    """Hierarquia métrica (em semínimas), do compasso para baixo."""
    bar = F(num * 4, den)
    if den == 8 and num % 3 == 0:                       # composto
        u = [bar] + ([F(3)] if num == 12 else []) + [F(3, 2), F(1, 2)]
        compound = num > 3
    elif num == 4 or (num == 2 and den == 2):
        u = [bar, bar / 2, bar / 4]; compound = False
    else:
        u = [bar, F(4, den)]; compound = False
    u = list(dict.fromkeys(u))
    while u[-1] > F(1, 16): u.append(u[-1] / 2)
    return tuple(u), compound

def is_pow2(x):
    return x > 0 and x.numerator == 1 and (x.denominator & (x.denominator - 1)) == 0 or x in (2, 4)

def dur_token(d):
    """duração (semínimas) -> sufixo LilyPond, ou None se não for valor simples/pontuado."""
    if is_pow2(d): return str(int(4 / d))
    b = d / F(3, 2)
    if is_pow2(b) and b <= 2: return str(int(4 / b)) + '.'
    return None

class Splitter:
    def __init__(self, units, compound=False):
        self.units, self.compound, self.span = units, compound, units[0]
        self.split = lru_cache(maxsize=None)(self._split)

    def level(self, p):
        for i, u in enumerate(self.units):
            if p % u == 0: return i
        return len(self.units)

    def interior(self, s, e):
        """(nível mais forte estritamente dentro de ]s,e[, pontos desse nível)"""
        for i, u in enumerate(self.units):
            k = s // u + 1
            pts = []
            while k * u < e:
                pts.append(k * u); k += 1
            if pts: return i, pts
        return len(self.units) + 1, []

    def ok(self, s, e, rest):
        d = e - s
        tok = dur_token(d)
        if tok is None: return False
        mi, _ = self.interior(s, e)
        ls, le = self.level(s), self.level(e)
        dotted = tok.endswith('.')
        if rest:
            if dotted:
                return self.compound and d == F(3, 2) and s % d == 0
            return s % d == 0 and mi >= ls
        if self.compound and mi <= 1 and len(self.units) > 2 and self.units[1] == F(3, 2) and (ls > 1 or le > 1):
            return False
        if mi >= ls or mi >= le: return True
        if not dotted and ls == le and mi == ls - 1 and ls < len(self.units) and d == 2 * self.units[ls]:
            return True                                  # síncopa simétrica (colcheia-semínima-colcheia, …)
        return False

    def _split(self, s, e, rest):
        if self.ok(s, e, rest): return ((s, e),)
        _, pts = self.interior(s, e)
        if not pts: raise ValueError('ritmo não representável: %s..%s' % (s, e))
        best = None
        for p in pts:
            c = self.split(s, p, rest) + self.split(p, e, rest)
            if best is None or len(c) < len(best): best = c
        return best

TUPLET_UNITS = (F(3, 2), F(1, 2), F(1, 4), F(1, 8), F(1, 16))

def dyadic(x):
    return (x.denominator & (x.denominator - 1)) == 0

def voice_to_ly(events, total, num, den, pickup, speller, barpcs_by_bar, stats):
    """Converte uma mão em música LilyPond (lista de compassos em texto)."""
    units, compound = meter_units(num, den)
    barlen = units[0]
    sp, tsp = Splitter(units, compound), Splitter(TUPLET_UNITS)
    # segmentos contíguos (notas e pausas) que cobrem [0, total[
    segs, t = [], F(0)
    for e in events:
        if e['start'] > t: segs.append((t, e['start'], None))
        segs.append((e['start'], e['start'] + e['dur'], e)); t = e['start'] + e['dur']
    if t < total: segs.append((t, total, None))
    bounds = sorted({s for s, _, _ in segs} | {total})
    # compassos
    bars, t0, first = [], F(0), True
    while t0 < total:
        blen = pickup if (first and pickup) else barlen
        bars.append((t0, min(t0 + blen, total), barlen - blen if (first and pickup) else F(0)))
        t0 += blen; first = False
    out = []
    for bi, (b0, b1, off) in enumerate(bars):
        barpcs = barpcs_by_bar.get(bi, set())
        rel = lambda x: x - b0 + off
        # tempos com quiálteras: tempo (semínima) com fronteiras não diádicas no interior
        tup = set()
        if not compound:
            for x in bounds:
                if b0 < x < b1 and not dyadic(rel(x)):
                    tup.add(rel(x) // 1)
        cuts = {rel(b0), rel(b1)}
        for k in tup: cuts |= {max(k, rel(b0)), min(k + 1, rel(b1))}
        cuts = sorted(cuts)
        toks = []
        for s, e, ev in segs:
            if e <= b0 or s >= b1: continue
            s2, e2 = rel(max(s, b0)), rel(min(e, b1))
            # corta nas fronteiras dos tempos de quiáltera
            pts = [s2] + [c for c in cuts if s2 < c < e2] + [e2]
            for a, b in zip(pts, pts[1:]):
                last_piece = (b == e2 and e <= b1)
                k = a // 1
                if k in tup and not (a == k and b == k + 1 and ev is None and False):
                    base = F(k)
                    pieces = [(base, x, y) for x, y in tsp.split((a - base) * F(3, 2), (b - base) * F(3, 2), ev is None)]
                    kind = ('T', k)
                elif ev is None and a == 0 and b == barlen:
                    toks.append((None, 'R1*%d/%d' % (num, den))); stats['rests'] += 1
                    continue
                else:
                    pieces = [(None, x, y) for x, y in sp.split(a, b, ev is None)]
                    kind = None
                for i, (base, x, y) in enumerate(pieces):
                    d = dur_token(y - x)
                    if ev is None:
                        toks.append((kind, 'r' + d))
                    else:
                        sp_ = [speller.spell(m, n, barpcs) for m, n in ev['notes']]
                        ps = [ly_pitch(m, *la) for (m, n), la in zip(ev['notes'], sp_)]
                        if s >= b0 and a == s2 and i == 0:       # início da nota: um nome por ataque
                            stats['names'].append(sp_)
                        body = ps[0] if len(ps) == 1 else '<' + ' '.join(ps) + '>'
                        tie = '' if (last_piece and i == len(pieces) - 1) else '~'
                        toks.append((kind, body + d + tie))
        # agrupa quiálteras
        txt, i = [], 0
        while i < len(toks):
            kind = toks[i][0]
            if kind is None:
                txt.append(toks[i][1]); i += 1
            else:
                j = i
                while j < len(toks) and toks[j][0] == kind: j += 1
                regular = (j - i == 3 and all(re.search(r'[^\d.]8~?$', t) for _, t in toks[i:j]))
                txt.append(('' if regular else '\\tupletOn ') + '\\tuplet 3/2 { ' + ' '.join(t for _, t in toks[i:j]) + ' }')
                stats['tuplets'] += 1
                i = j
        out.append(' '.join(txt))
    return out, bars

# ----------------------------------------------------------------------------- LilyPond
STAFF_SIZE = {1: 26, 2: 25, 3: 22, 4: 20, 5: 19}
PAPER_W_MM = 170

def choose_clef(events, default):
    ms = [m for e in events for m, _ in e['notes']]
    lo, hi, mean = min(ms), max(ms), sum(ms) / len(ms)
    if default == 'treble':
        return 'bass' if (hi <= 62 and mean < 55) else 'treble'
    return 'treble' if (lo >= 55 and mean >= 60) else 'bass'

def bar_clefs(events, start, bar_index, nbars):
    """Clave por compasso: muda só quando um compasso inteiro fica longe da pauta (evita linhas suplementares)."""
    per = {}
    for e in events:
        per.setdefault(bar_index(e['start']), []).extend(m for m, _ in e['notes'])
    def want(cur, ms):
        lo, hi, mean = min(ms), max(ms), sum(ms) / len(ms)
        if cur == 'bass':
            return 'treble' if (lo >= 57 and mean >= 63) else 'bass'
        return 'bass' if (lo < 52 or (hi <= 62 and mean < 56)) else 'treble'
    out, cur = [], start
    for b in range(nbars):
        if b in per:
            w = want(cur, per[b])
            if w != cur and b > 0:
                nxt = next((per[k] for k in range(b + 1, nbars) if k in per), None)
                mean = sum(per[b]) / len(per[b])
                # não muda por um único compasso, a não ser que seja mesmo extremo
                if nxt is not None and want(cur, nxt) == cur and 55 < mean < 69: w = cur
            cur = w
        out.append(cur)
    return out

SOLFEGE = {'C': 'Dó', 'D': 'Ré', 'E': 'Mi', 'F': 'Fá', 'G': 'Sol', 'A': 'Lá', 'B': 'Si'}
LYRIC_SIZE = {1: 0, 2: 0, 3: -1, 4: -2, 5: -3}

def name_markup(letter, alt):
    """Nome da nota em solfejo; o sustenido/bemol é desenhado com o glifo musical (fica como path no SVG)."""
    if not alt: return '"%s"' % SOLFEGE[letter]
    return '\\concat { "%s" \\hspace #0.1 \\raise #0.55 \\fontsize #-3 \\%s }' % (SOLFEGE[letter], 'sharp' if alt > 0 else 'flat')

def lyric_syllable(spelled, hand, stack):
    """spelled: [(letra, alteração)] do grave para o agudo.  Acordes: empilhados (agudo em cima) ou só a
    nota de cima (direita) / de baixo (esquerda)."""
    if len(spelled) == 1 or not stack:
        la = spelled[0] if (len(spelled) == 1 or hand == 'left') else spelled[-1]
        m = name_markup(*la)
        return m if m.startswith('"') else '\\markup ' + m
    return '\\markup \\override #\'(baseline-skip . 2.1) \\center-column { %s }' % ' '.join(
        '\\line { %s }' % name_markup(*la) for la in reversed(spelled))

def build_ly(song, midi=True, names=False):
    num, den = song['timeSig']
    pickup = parse_dur(str(song.get('pickup') or 0)) if not isinstance(song.get('pickup'), float) else F(song['pickup']).limit_denominator(64)
    tracks, total = {}, F(0)
    for h in ('right', 'left'):
        if song.get(h):
            tracks[h], tt = parse_track(song[h]); total = max(total, tt)
    fifths, mode, kinfo = infer_key(song, tracks)
    speller = Speller(fifths, mode)
    units, _ = meter_units(num, den)
    barlen = units[0]
    # classes de altura por compasso (as duas mãos), para as regras de grafia
    def bar_index(t):
        if pickup: return 0 if t < pickup else int((t - pickup) // barlen) + 1
        return int(t // barlen)
    barpcs = {}
    for evs in tracks.values():
        for e in evs:
            b = bar_index(e['start'])
            barpcs.setdefault(b, set()).update(m % 12 for m, _ in e['notes'])
    stats = dict(tuplets=0, rests=0, clefchanges=0, names=[])
    voices, clefs, lyrics = {}, {}, {}
    stack = song['level'] <= 3                 # níveis 4–5: só a nota de cima (dir.) / de baixo (esq.)
    for h, evs in tracks.items():
        stats['names'] = []
        voices[h], bars = voice_to_ly(evs, total, num, den, pickup, speller, barpcs, stats)
        assert len(stats['names']) == len(evs), 'nomes: %d para %d notas' % (len(stats['names']), len(evs))
        lyrics[h] = ' '.join(lyric_syllable(sp_, h, stack) for sp_ in stats['names'])
        clefs[h] = choose_clef(evs, 'treble' if h == 'right' else 'bass')
        seq = bar_clefs(evs, clefs[h], bar_index, len(bars))
        clefs[h] = seq[0]
        for i in range(1, len(seq)):
            if seq[i] != seq[i - 1]:
                voices[h][i] = '\\clef %s ' % seq[i] + voices[h][i]; stats['clefchanges'] += 1
    tonic = (MAJ_TONIC if mode == 'major' else MIN_TONIC)[fifths]
    many_tuplets = stats['tuplets'] > 24
    def staff(h):
        pre = '\\clef %s \\key %s \\%s \\time %d/%d' % (clefs[h], tonic, mode, num, den)
        if (num, den) == (4, 4): pre = '\\numericTimeSignature ' + pre
        if pickup: pre += ' \\partial 64*%d' % int(pickup * 16)
        if many_tuplets:                        # tercinas contínuas: barras de ligação tempo a tempo
            pre += ' \\set Timing.beamExceptions = #\'() \\set Timing.baseMoment = #(ly:make-moment 1/4) \\set Timing.beatStructure = %s' % ','.join(['1'] * int(barlen))
        body = voices[h][:]
        if many_tuplets and len(body) > 1:      # tercinas contínuas: numera só o primeiro compasso
            k = 1 if pickup else 0
            if k + 1 < len(body):
                body[k + 1] = '\\omit TupletNumber ' + body[k + 1]
        st = '\\new Staff { \\new Voice = "%s" { %s\n  %s \\bar "|." } }' % (h, pre, ' |\n  '.join(body))
        if names:
            st += '\n\\new Lyrics \\lyricsto "%s" { \\lyricmode { %s } }' % (h, lyrics[h])
        return st
    if 'left' in tracks:
        music = '\\new PianoStaff <<\n%s\n%s\n>>' % (staff('right'), staff('left'))
    elif names:
        music = '<<\n%s\n>>' % staff('right')
    else:
        music = staff('right')
    size = STAFF_SIZE.get(song['level'], 20)
    ly = '''\\version "2.24.0"
#(set-global-staff-size %(size)d)
tupletOn = \\once \\override TupletNumber.stencil = #ly:tuplet-number::print
\\header { tagline = ##f }
\\paper {
  #(set-paper-size '(cons (* %(w)d mm) (* 100 mm)))
  page-breaking = #ly:one-page-breaking
  indent = 0
  left-margin = 3\\mm  right-margin = 3\\mm  top-margin = 3\\mm  bottom-margin = 3\\mm
  print-page-number = ##f
  oddHeaderMarkup = ##f  evenHeaderMarkup = ##f  oddFooterMarkup = ##f  evenFooterMarkup = ##f
  ragged-last = ##f
  system-system-spacing = #'((basic-distance . %(sysdist)d) (minimum-distance . 8) (padding . 2.5) (stretchability . 0))
  top-system-spacing = #'((basic-distance . 4) (minimum-distance . 2) (padding . 1) (stretchability . 0))
  last-bottom-spacing = #'((basic-distance . 4) (minimum-distance . 2) (padding . 1) (stretchability . 0))
}
\\score {
%(music)s
  \\layout {
    \\context { \\Score \\override BarNumber.font-size = #0 \\override BarNumber.self-alignment-X = #LEFT \\override SpacingSpanner.common-shortest-duration = #(ly:make-moment 1/%(csd)d) }
    \\context { \\Lyrics \\override LyricText.font-size = #%(lsize)d \\override LyricSpace.minimum-distance = #0.7
      \\override VerticalAxisGroup.nonstaff-relatedstaff-spacing.padding = #0.8 }
  }
%(midi)s
}
''' % dict(size=size, w=PAPER_W_MM, music=music, sysdist=13 if 'left' in tracks else 11, lsize=LYRIC_SIZE.get(song['level'], -2),
           csd=8 if song['level'] <= 3 else 16,
           midi='  \\midi { \\tempo 4 = %d }' % int(song['bpm']) if midi else '')
    info = dict(fifths=fifths, mode=mode, key=key_name(fifths, mode), auto=kinfo['auto'], outside=kinfo['outside'],
                clefs=clefs, clefchanges=stats['clefchanges'], tuplets=stats['tuplets'], total=total, tracks=tracks, pickup=pickup)
    return ly, info

# ----------------------------------------------------------------------------- MIDI (verificação)
def read_midi_notes(path):
    """Lê um ficheiro MIDI; devolve (ticks por semínima, [por pista com notas: [(inicio, fim, altura)]])."""
    data = open(path, 'rb').read()
    assert data[:4] == b'MThd'
    _, ntr, div = struct.unpack('>HHH', data[8:14])
    pos, tracks = 14, []
    for _ in range(ntr):
        assert data[pos:pos + 4] == b'MTrk'
        ln = struct.unpack('>I', data[pos + 4:pos + 8])[0]
        p, end = pos + 8, pos + 8 + ln
        t, status, on, notes = 0, 0, {}, []
        while p < end:
            v = 0
            while True:
                b = data[p]; p += 1; v = (v << 7) | (b & 0x7f)
                if not b & 0x80: break
            t += v
            b = data[p]
            if b & 0x80: status = b; p += 1
            if status == 0xff:
                p += 1; l = 0
                while True:
                    b = data[p]; p += 1; l = (l << 7) | (b & 0x7f)
                    if not b & 0x80: break
                p += l
            elif status in (0xf0, 0xf7):
                l = 0
                while True:
                    b = data[p]; p += 1; l = (l << 7) | (b & 0x7f)
                    if not b & 0x80: break
                p += l
            else:
                hi = status & 0xf0
                if hi in (0xc0, 0xd0): p += 1
                else:
                    a, c = data[p], data[p + 1]; p += 2
                    if hi == 0x90 and c > 0:
                        on.setdefault(a, []).append(t)
                    elif hi == 0x80 or (hi == 0x90 and c == 0):
                        if on.get(a): notes.append((on[a].pop(0), t, a))
        if notes: tracks.append(sorted(notes))
        pos = end
    return div, tracks

def check_midi(path, info):
    div, mtracks = read_midi_notes(path)
    hands = [h for h in ('right', 'left') if h in info['tracks']]
    if len(mtracks) != len(hands):
        return ['MIDI com %d pistas, esperadas %d' % (len(mtracks), len(hands))]
    errs = []
    for h, mt in zip(hands, mtracks):
        want = sorted((e['start'], e['start'] + e['dur'], m) for e in info['tracks'][h] for m, _ in e['notes'])
        got = sorted((F(a, div), F(b, div), m) for a, b, m in mt)
        if want and got and got[0][0] != want[0][0]:     # desloca se o MIDI não começar em 0
            sh = got[0][0] - want[0][0]
            got = [(a - sh, b - sh, m) for a, b, m in got]
        if got != want:
            diff = [x for x in want if x not in got][:3], [x for x in got if x not in want][:3]
            errs.append('%s: %d notas esperadas, %d no MIDI; ex. em falta %s, a mais %s' % (
                h, len(want), len(got), [(float(a), float(b), m) for a, b, m in diff[0]], [(float(a), float(b), m) for a, b, m in diff[1]]))
    return errs

# ----------------------------------------------------------------------------- SVG
def postprocess_svg(src, dst):
    s = open(src, encoding='utf-8').read()
    m = re.search(r'viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"', s)
    if not m: raise RuntimeError('SVG sem viewBox')
    vw, vh = float(m.group(3)), float(m.group(4))
    w, h = SVG_WIDTH_PX, round(SVG_WIDTH_PX * vh / vw)
    head_end = s.index('>', s.index('<svg'))
    head = s[s.index('<svg'):head_end]
    head = re.sub(r'\s(width|height)="[^"]*"', '', head)
    head = head.replace('<svg', '<svg width="%d" height="%d"' % (w, h), 1)
    s = s[:s.index('<svg')] + head + s[head_end:]
    s = re.sub(r'<!--.*?-->\s*', '', s, flags=re.S)
    s = re.sub(r'>\s+<', '><', s)
    s = s.replace('currentColor', '#000')
    s = re.sub(r'(\d+\.\d{3})\d+', lambda m: m.group(1).rstrip('0').rstrip('.'), s)     # 3 casas decimais chegam
    s = re.sub(r'-0(?![.\d])', '0', s)
    # glifos repetidos -> <defs> + <use>
    paths = re.findall(r'<path [^>]*/>', s)
    count = {}
    for p in paths: count[p] = count.get(p, 0) + 1
    defs = []
    for p, c in count.items():
        if c > 1 and len(p) > 60:
            gid = 'g%d' % len(defs)
            defs.append(p.replace('<path ', '<path id="%s" ' % gid, 1))
            s = s.replace(p, '<use xlink:href="#%s"/>' % gid)
    if defs:
        i = s.index('>', s.index('<svg')) + 1
        s = s[:i] + '<defs>' + ''.join(defs) + '</defs>' + s[i:]
    open(dst, 'w', encoding='utf-8').write(s)
    return w, h

def compile_song(song, tmp):
    sid = song['id']
    try:
        ly, info = build_ly(song)
    except Exception as ex:
        return sid, None, None, ['conversão: %r' % ex]
    d = os.path.join(tmp, sid); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'score.ly'), 'w', encoding='utf-8').write(ly)
    r = subprocess.run(['lilypond', '--svg', '-dno-point-and-click', '-o', 'score', 'score.ly'],
                       cwd=d, capture_output=True, text=True)
    log = r.stderr
    errs = []
    if r.returncode != 0:
        errs.append('lilypond falhou: ' + log[-400:])
    warns = [l for l in log.splitlines() if re.search(r'warning|aviso|error|erro', l) and 'unsupported formats' not in l]
    if warns: errs.append('avisos do lilypond: ' + ' / '.join(warns[:3]))
    svg, mid = os.path.join(d, 'score.svg'), os.path.join(d, 'score.midi')
    if not os.path.exists(svg): errs.append('SVG não produzido')
    if not os.path.exists(mid): errs.append('MIDI não produzido')
    if not errs: errs += check_midi(mid, info)
    size = None
    if not errs:
        size = postprocess_svg(svg, os.path.join(SCORES_DIR, sid + '.svg'))
    # variante com os nomes das notas (solfejo) por baixo
    nh, nerrs = None, []
    npath = os.path.join(SCORES_DIR, sid + '-notas.svg')
    if not errs:
        try:
            nly, _ = build_ly(song, midi=False, names=True)
            open(os.path.join(d, 'notas.ly'), 'w', encoding='utf-8').write(nly)
            r = subprocess.run(['lilypond', '--svg', '-dno-point-and-click', '-o', 'notas', 'notas.ly'],
                               cwd=d, capture_output=True, text=True)
            if r.returncode != 0: nerrs.append('lilypond falhou: ' + r.stderr[-300:])
            warns = [l for l in r.stderr.splitlines() if re.search(r'warning|aviso|error|erro', l) and 'unsupported formats' not in l]
            if warns: nerrs.append('avisos: ' + ' / '.join(warns[:3]))
            if not nerrs: nh = postprocess_svg(os.path.join(d, 'notas.svg'), npath)[1]
        except Exception as ex:
            nerrs.append('%r' % ex)
    if nh is None and os.path.exists(npath): os.remove(npath)
    if info is not None: info['nh'], info['nerrs'] = nh, nerrs
    return sid, size, info, errs

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--only', nargs='+', metavar='ID', help='gera só estas músicas (o manifesto mantém as restantes)')
    ap.add_argument('--keys', action='store_true', help='mostra só a tabela de tonalidades')
    ap.add_argument('--keep', metavar='DIR', help='guarda os ficheiros intermédios (.ly, .midi) neste directório')
    ap.add_argument('--jobs', type=int, default=os.cpu_count() or 2)
    a = ap.parse_args()
    songs = load_songs()
    if a.keys:
        for s in songs:
            _, info = build_ly(s)
            au = '' if info['auto'] == (info['fifths'], info['mode']) else '  (auto: %s — corrigido à mão)' % key_name(*info['auto'])
            print('%-28s %-12s %+d  claves: %s%s' % (s['id'], info['key'], info['fifths'], '/'.join(info['clefs'].values()) + (' (+%d mudanças)' % info['clefchanges'] if info['clefchanges'] else ''), au))
        return 0
    sel = [s for s in songs if not a.only or s['id'] in a.only]
    if a.only and len(sel) != len(set(a.only)):
        print('id desconhecido em --only', file=sys.stderr); return 2
    os.makedirs(SCORES_DIR, exist_ok=True)
    tmp = a.keep or tempfile.mkdtemp(prefix='piano-scores-')
    os.makedirs(tmp, exist_ok=True)
    manifest = {}
    if a.only and os.path.exists(MANIFEST):
        m = re.search(r'=\s*(\{.*\})\s*;', open(MANIFEST, encoding='utf-8').read(), re.S)
        if m: manifest = json.loads(m.group(1))
    failed, nonames = [], []
    with ThreadPoolExecutor(a.jobs) as ex:
        for sid, size, info, errs in ex.map(lambda s: compile_song(s, tmp), sel):
            if errs:
                failed.append(sid); manifest.pop(sid, None)
                for p in (os.path.join(SCORES_DIR, sid + '.svg'), os.path.join(SCORES_DIR, sid + '-notas.svg')):
                    if os.path.exists(p): os.remove(p)
                print('FALHOU %-28s %s' % (sid, ' | '.join(errs)))
            else:
                manifest[sid] = {'w': size[0], 'h': size[1]}
                if info['nh']: manifest[sid]['nh'] = info['nh']
                else: nonames.append(sid)
                print('ok     %-28s %-12s %4dx%-5d %6.0f kB  MIDI confere  notas: %s' % (
                    sid, info['key'], size[0], size[1], os.path.getsize(os.path.join(SCORES_DIR, sid + '.svg')) / 1024,
                    ('h=%d %.0f kB' % (info['nh'], os.path.getsize(os.path.join(SCORES_DIR, sid + '-notas.svg')) / 1024)) if info['nh'] else 'FALHOU ' + ' | '.join(info['nerrs'])))
    order = [s['id'] for s in songs]
    manifest = {k: manifest[k] for k in order if k in manifest}
    with open(MANIFEST, 'w', encoding='utf-8') as fh:
        fh.write('/* Gerado por tools/make_scores.py — não editar à mão. */\nwindow.PianoScores = ' +
                 json.dumps(manifest, indent=0, ensure_ascii=False).replace('\n', ' ').replace('}, ', '},\n  ').replace('{ "', '{\n  "', 1)[:-2] + '\n};\n')
    if not a.only:                              # limpa partituras de músicas que já não existem
        keep = {k + '.svg' for k in manifest} | {k + '-notas.svg' for k, v in manifest.items() if 'nh' in v}
        for f in os.listdir(SCORES_DIR):
            if f.endswith('.svg') and f not in keep: os.remove(os.path.join(SCORES_DIR, f))
    if not a.keep: shutil.rmtree(tmp, ignore_errors=True)
    if nonames: print('sem variante com nomes: ' + ', '.join(nonames))
    tot = sum(os.path.getsize(os.path.join(SCORES_DIR, f)) for f in os.listdir(SCORES_DIR) if f.endswith('.svg'))
    print('\n%d partituras no manifesto, %d falharam%s; scores/ = %.1f MB' % (
        len(manifest), len(failed), (' (' + ', '.join(failed) + ')') if failed else '', tot / 1e6))
    return 1 if failed else 0

if __name__ == '__main__':
    sys.exit(main())
