/*
 * Guitar chord voicing engine.
 * Parses a chord name (e.g. "Am7", "F#maj7", "Bb7/D") and finds every playable
 * position on a standard-tuned 6-string guitar.
 * Works in the browser (window.Chords) and in Node (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Chords = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Standard tuning, low E to high E, as MIDI numbers.
  const TUNING = [40, 45, 50, 55, 59, 64];
  const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
  const MAX_FRET = 15;
  const MAX_SPAN = 3; // highest minus lowest fretted note (4 frets inclusive)

  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const DEGREE_SEMIS = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 9: 14, 11: 17, 13: 21 };

  // Each quality: interval tokens, and tokens that may be left out of a voicing.
  const QUALITIES = {
    '':      { name: 'major',              tones: ['1', '3', '5'] },
    'm':     { name: 'minor',              tones: ['1', 'b3', '5'] },
    '5':     { name: 'power chord',        tones: ['1', '5'] },
    '7':     { name: 'dominant 7th',       tones: ['1', '3', '5', 'b7'], omit: ['5'] },
    'maj7':  { name: 'major 7th',          tones: ['1', '3', '5', '7'], omit: ['5'] },
    'm7':    { name: 'minor 7th',          tones: ['1', 'b3', '5', 'b7'], omit: ['5'] },
    'mmaj7': { name: 'minor-major 7th',    tones: ['1', 'b3', '5', '7'], omit: ['5'] },
    'dim':   { name: 'diminished',         tones: ['1', 'b3', 'b5'] },
    'dim7':  { name: 'diminished 7th',     tones: ['1', 'b3', 'b5', 'bb7'] },
    'm7b5':  { name: 'half-diminished',    tones: ['1', 'b3', 'b5', 'b7'] },
    'aug':   { name: 'augmented',          tones: ['1', '3', '#5'] },
    'aug7':  { name: 'augmented 7th',      tones: ['1', '3', '#5', 'b7'] },
    'sus2':  { name: 'suspended 2nd',      tones: ['1', '2', '5'] },
    'sus4':  { name: 'suspended 4th',      tones: ['1', '4', '5'] },
    '7sus4': { name: 'dominant 7th sus4',  tones: ['1', '4', '5', 'b7'], omit: ['5'] },
    '7sus2': { name: 'dominant 7th sus2',  tones: ['1', '2', '5', 'b7'], omit: ['5'] },
    'add9':  { name: 'add 9',              tones: ['1', '3', '5', '9'], omit: ['5'] },
    'madd9': { name: 'minor add 9',        tones: ['1', 'b3', '5', '9'], omit: ['5'] },
    '6':     { name: 'major 6th',          tones: ['1', '3', '5', '6'], omit: ['5'] },
    'm6':    { name: 'minor 6th',          tones: ['1', 'b3', '5', '6'], omit: ['5'] },
    '69':    { name: '6/9',                tones: ['1', '3', '5', '6', '9'], omit: ['5'] },
    '9':     { name: 'dominant 9th',       tones: ['1', '3', '5', 'b7', '9'], omit: ['5'] },
    'maj9':  { name: 'major 9th',          tones: ['1', '3', '5', '7', '9'], omit: ['5'] },
    'm9':    { name: 'minor 9th',          tones: ['1', 'b3', '5', 'b7', '9'], omit: ['5'] },
    '7b9':   { name: '7 flat 9',           tones: ['1', '3', '5', 'b7', 'b9'], omit: ['5'] },
    '7#9':   { name: '7 sharp 9',          tones: ['1', '3', '5', 'b7', '#9'], omit: ['5'] },
    '7b5':   { name: '7 flat 5',           tones: ['1', '3', 'b5', 'b7'] },
    'add11': { name: 'add 11',             tones: ['1', '3', '5', '11'], omit: ['5'] },
    'm11':   { name: 'minor 11th',         tones: ['1', 'b3', '5', 'b7', '9', '11'], omit: ['5', '9'] },
    '11':    { name: 'dominant 11th',      tones: ['1', '5', 'b7', '9', '11'], omit: ['5', '9'] },
    '13':    { name: 'dominant 13th',      tones: ['1', '3', '5', 'b7', '9', '13'], omit: ['5', '9'] },
    'maj13': { name: 'major 13th',         tones: ['1', '3', '5', '7', '9', '13'], omit: ['5', '9'] },
    'm13':   { name: 'minor 13th',         tones: ['1', 'b3', '5', 'b7', '9', '13'], omit: ['5', '9'] },
  };

  // How a quality key is shown in a chord symbol, where it differs from the key.
  const DISPLAY = { 'mmaj7': 'm(maj7)', '69': '6/9', 'aug7': '7#5' };

  // Spelling variants people type, mapped to the keys above.
  const ALIASES = {
    'maj': '', 'major': '', 'M': '',
    'min': 'm', 'minor': 'm', '-': 'm', 'mi': 'm',
    'dom7': '7', 'dom': '7',
    'M7': 'maj7', 'ma7': 'maj7', 'Maj7': 'maj7', 'major7': 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', 'j7': 'maj7',
    'min7': 'm7', '-7': 'm7', 'mi7': 'm7', 'minor7': 'm7',
    'mM7': 'mmaj7', 'mMaj7': 'mmaj7', 'm(maj7)': 'mmaj7', 'minmaj7': 'mmaj7', '-maj7': 'mmaj7', 'mΔ7': 'mmaj7',
    '°': 'dim', 'o': 'dim', 'dim5': 'dim', 'mb5': 'dim',
    '°7': 'dim7', 'o7': 'dim7',
    'ø': 'm7b5', 'ø7': 'm7b5', 'min7b5': 'm7b5', '-7b5': 'm7b5', 'm7(b5)': 'm7b5', 'halfdim': 'm7b5',
    '+': 'aug', 'aug5': 'aug', '#5': 'aug', '(#5)': 'aug',
    '+7': 'aug7', '7#5': 'aug7', '7+': 'aug7', '7(#5)': 'aug7', '7aug': 'aug7',
    'sus': 'sus4', '2': 'sus2', '4': 'sus4',
    '7sus': '7sus4',
    'add2': 'add9', '(add9)': 'add9', 'majadd9': 'add9',
    'madd2': 'madd9', 'm(add9)': 'madd9', 'minadd9': 'madd9',
    'maj6': '6', 'M6': '6', 'add6': '6',
    'min6': 'm6', '-6': 'm6',
    '6/9': '69', '6add9': '69',
    'dom9': '9',
    'M9': 'maj9', 'Maj9': 'maj9', 'Δ9': 'maj9',
    'min9': 'm9', '-9': 'm9',
    '7(b9)': '7b9', '7(#9)': '7#9', '7(b5)': '7b5',
    'add4': 'add11',
    'min11': 'm11', '-11': 'm11',
    'M13': 'maj13', 'Maj13': 'maj13',
    'min13': 'm13', '-13': 'm13',
  };

  function parseToken(tok) {
    const m = /^(bb|b|#)?(\d+)$/.exec(tok);
    const acc = m[1] === 'bb' ? -2 : m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0;
    const degree = parseInt(m[2], 10);
    return { token: tok, degree, semis: DEGREE_SEMIS[degree] + acc };
  }

  function normalizeAccidentals(s) {
    return s.replace(/♯/g, '#').replace(/♭/g, 'b');
  }

  function pcOfNoteName(letter, acc) {
    let pc = LETTER_PC[letter];
    for (const ch of acc) pc += ch === '#' ? 1 : -1;
    return ((pc % 12) + 12) % 12;
  }

  // Spell a note given the root spelling and an interval token.
  function spell(rootLetter, rootPc, tone) {
    const letterIdx = (LETTERS.indexOf(rootLetter) + tone.degree - 1) % 7;
    const letter = LETTERS[letterIdx];
    const pc = (rootPc + tone.semis) % 12;
    let diff = ((pc - LETTER_PC[letter]) % 12 + 12) % 12;
    if (diff > 6) diff -= 12;
    const acc = diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff);
    return letter + acc;
  }

  /** Parse a chord name. Returns null if it can't be understood. */
  function parseChord(input) {
    if (typeof input !== 'string') return null;
    let s = normalizeAccidentals(input.trim()).replace(/\s+/g, '');
    if (!s) return null;
    const rm = /^([A-Ga-g])(#|b)?/.exec(s);
    if (!rm) return null;
    const rootLetter = rm[1].toUpperCase();
    const rootAcc = rm[2] || '';
    let rest = s.slice(rm[0].length);

    let bass = null;
    const slash = /\/([A-Ga-g])(#|b)?$/.exec(rest);
    if (slash) {
      bass = { letter: slash[1].toUpperCase(), acc: slash[2] || '' };
      rest = rest.slice(0, rest.length - slash[0].length);
    }

    let key = null;
    if (Object.prototype.hasOwnProperty.call(QUALITIES, rest)) key = rest;
    else if (Object.prototype.hasOwnProperty.call(ALIASES, rest)) key = ALIASES[rest];
    else {
      const lower = rest.toLowerCase();
      // Case-insensitive fallback, but keep "M7" (major) apart from "m7" (minor).
      if (!/^M/.test(rest)) {
        if (Object.prototype.hasOwnProperty.call(QUALITIES, lower)) key = lower;
        else if (Object.prototype.hasOwnProperty.call(ALIASES, lower)) key = ALIASES[lower];
      }
    }
    if (key === null) return null;

    const q = QUALITIES[key];
    const rootPc = pcOfNoteName(rootLetter, rootAcc);
    const rootName = rootLetter + rootAcc;
    const tones = q.tones.map(parseToken).map(t => ({
      label: t.token === '1' ? 'R' : t.token,
      token: t.token,
      pc: (rootPc + t.semis) % 12,
      note: spell(rootLetter, rootPc, t),
      optional: (q.omit || []).includes(t.token),
    }));

    let bassInfo = null;
    if (bass) {
      const bpc = pcOfNoteName(bass.letter, bass.acc);
      bassInfo = { pc: bpc, note: bass.letter + bass.acc };
      if (!tones.some(t => t.pc === bpc)) {
        tones.push({ label: 'bass', token: 'bass', pc: bpc, note: bassInfo.note, optional: false });
      }
    }

    return {
      input: input.trim(),
      symbol: rootName + (DISPLAY[key] !== undefined ? DISPLAY[key] : key) + (bassInfo ? '/' + bassInfo.note : ''),
      root: rootName,
      rootPc,
      quality: key,
      qualityName: q.name,
      tones,
      bass: bassInfo,
    };
  }

  /*
   * Fingering check. frets: array of 6 (-1 muted, 0 open, n fretted), low E first.
   * Returns { fingers: [6], barres: [{fret, from, to, finger}] } or null when the
   * shape needs more than four fingers.
   */
  function fingering(frets) {
    const fretted = [];
    frets.forEach((f, s) => { if (f > 0) fretted.push({ s, f }); });
    const fingers = frets.map(() => 0);
    if (fretted.length === 0) return { fingers, barres: [] };
    const minF = Math.min(...fretted.map(n => n.f));

    // Possible barres: two or more notes on one fret, on strings next to each
    // other with nothing lower (or open/muted) in between.
    const runs = [];
    const frets_ = Array.from(new Set(fretted.map(n => n.f))).sort((a, b) => a - b);
    for (const f of frets_) {
      let cur = [];
      const flush = () => {
        const at = cur.filter(s => frets[s] === f);
        if (at.length >= 2) runs.push({ fret: f, from: Math.min(...at), to: Math.max(...at), strings: at });
        cur = [];
      };
      for (let s = 0; s < 6; s++) {
        if (frets[s] >= f) cur.push(s); else flush();
      }
      flush();
    }

    // Use as few barres as needed, index finger barre first.
    runs.sort((a, b) => a.fret - b.fret || b.strings.length - a.strings.length);
    const chosen = [];
    const covered = new Set();
    let count = fretted.length;
    // Notes side by side on the lowest fret are played with a flat index finger anyway.
    const lowRun = runs.find(r => r.fret === minF && r.strings.length === r.to - r.from + 1);
    if (lowRun && fretted.length > 3) {
      chosen.push(lowRun); lowRun.strings.forEach(s => covered.add(s)); count -= lowRun.strings.length - 1;
    }
    for (const r of runs) {
      if (count <= 4) break;
      if (chosen.includes(r) || r.strings.some(s => covered.has(s))) continue;
      chosen.push(r); r.strings.forEach(s => covered.add(s)); count -= r.strings.length - 1;
    }
    if (count > 4) return null;

    // Number the fingers from the nut outwards, spreading them by fret distance.
    const items = chosen.map(r => ({ f: r.fret, s: r.from, barre: r }))
      .concat(fretted.filter(n => !covered.has(n.s)).map(n => ({ f: n.f, s: n.s })))
      .sort((a, b) => a.f - b.f || a.s - b.s);
    let prev = 0;
    const barres = [];
    items.forEach((it, i) => {
      const finger = Math.min(4 - (items.length - 1 - i), Math.max(prev + 1, it.f - minF + 1));
      prev = finger;
      if (it.barre) {
        it.barre.strings.forEach(s => { fingers[s] = finger; });
        barres.push({ fret: it.f, from: it.barre.from, to: it.barre.to, finger });
      } else fingers[it.s] = finger;
    });
    return { fingers, barres };
  }

  function fingerCount(v) { return new Set(v.fingers.filter(x => x > 0)).size; }

  function decorate(chord, v) {
    const fretted = v.frets.filter(f => f > 0);
    v.minFret = fretted.length ? Math.min(...fretted) : 0;
    v.maxFret = fretted.length ? Math.max(...fretted) : 0;
    v.open = v.frets.some(f => f === 0) && v.maxFret <= 4;
    v.strings = v.frets.filter(f => f >= 0).length;
    v.notes = v.frets.map((f, s) => {
      if (f < 0) return null;
      const pc = midiOf(s, f) % 12;
      const tone = chord.tones.find(t => t.pc === pc);
      return { midi: midiOf(s, f), note: tone.note, label: tone.label };
    });
    // Lower score = easier/fuller; used to order shapes within one position.
    const sounding = v.frets.map((f, s) => f >= 0 ? s : -1).filter(s => s >= 0);
    const innerMute = (sounding[sounding.length - 1] - sounding[0] + 1) - sounding.length;
    const openHigh = v.frets.some(f => f === 0) && v.maxFret >= 5 ? 1 : 0;
    v.score = (6 - v.strings) * 2 + fingerCount(v) + v.barres.reduce((a, b) => a + (b.to - b.from >= 3 ? 1 : 0), 0)
      + (v.maxFret - v.minFret) + innerMute * 3 + openHigh * 2;
    // "Easy" shapes: no muted string in the middle, no open strings mixed with
    // high frets, and no more than three fingers or a simple full barre.
    v.easy = innerMute === 0 && !openHigh && v.strings >= 4 && v.score <= 9;
    return v;
  }

  function midiOf(stringIdx, fret) { return TUNING[stringIdx] + fret; }

  /**
   * Find voicings for a parsed chord.
   * options.minStrings: least number of sounding strings (default 4, 3 for 2-3 note chords).
   */
  function findVoicings(chord, options) {
    options = options || {};
    const toneCount = new Set(chord.tones.map(t => t.pc)).size;
    const minStrings = options.minStrings || (toneCount <= 2 ? 2 : 4);
    const pcs = new Set(chord.tones.map(t => t.pc));
    const required = new Set(chord.tones.filter(t => !t.optional).map(t => t.pc));
    const bassPc = chord.bass ? chord.bass.pc : chord.rootPc;
    const found = new Map();

    for (let start = 1; start <= MAX_FRET - MAX_SPAN; start++) {
      const lo = start, hi = start + MAX_SPAN;
      // Options per string: muted, open (if chord tone), or fretted chord tones in the window.
      const choices = TUNING.map((open, s) => {
        const c = [-1];
        if (pcs.has(open % 12)) c.push(0);
        for (let f = lo; f <= hi && f <= MAX_FRET; f++) if (pcs.has((open + f) % 12)) c.push(f);
        return c;
      });
      const frets = new Array(6);
      (function rec(s) {
        if (s === 6) { consider(frets.slice()); return; }
        for (const f of choices[s]) { frets[s] = f; rec(s + 1); }
      })(0);
    }

    function consider(frets) {
      const sounding = [];
      frets.forEach((f, s) => { if (f >= 0) sounding.push(s); });
      if (sounding.length < minStrings) return;
      // Lowest sounding note must be the root (or the slash bass).
      if (midiOf(sounding[0], frets[sounding[0]]) % 12 !== bassPc) return;
      // Sounding strings: contiguous, allowing at most one muted string in the middle.
      const span = sounding[sounding.length - 1] - sounding[0] + 1;
      if (span - sounding.length > 1) return;
      // Every required tone present.
      const have = new Set(sounding.map(s => midiOf(s, frets[s]) % 12));
      for (const pc of required) if (!have.has(pc)) return;
      // At least 3 distinct notes (or all of them for smaller chords).
      if (have.size < Math.min(3, pcs.size)) return;
      const fretted = frets.filter(f => f > 0);
      if (fretted.length) {
        const minF = Math.min(...fretted), maxF = Math.max(...fretted);
        if (maxF - minF > MAX_SPAN) return;
      }
      const fing = fingering(frets);
      if (!fing) return;
      const key = frets.join(',');
      if (!found.has(key)) found.set(key, { frets, ...fing });
    }

    let list = Array.from(found.values());

    // Drop a voicing if another one is the same shape with more strings sounding,
    // when the extra strings are open or cost no extra finger or stretch.
    const stretch = v => {
      const f = v.frets.filter(x => x > 0);
      return f.length ? Math.max(...f) - Math.min(...f) : 0;
    };
    list = list.filter(v => {
      for (const other of list) {
        if (other === v) continue;
        let superset = true, extra = 0;
        for (let s = 0; s < 6; s++) {
          if (v.frets[s] === -1) { if (other.frets[s] !== -1) extra++; }
          else if (other.frets[s] !== v.frets[s]) { superset = false; break; }
        }
        if (!superset || extra === 0) continue;
        const otherHigh = Math.max(...other.frets);
        if (other.frets.some(f => f === 0) && otherHigh > 4) continue;
        if (fingerCount(other) <= fingerCount(v) && stretch(other) <= stretch(v)) return false;
      }
      return true;
    });

    list.forEach(v => decorate(chord, v));

    list.sort((a, b) => {
      const pa = a.open ? 0 : a.minFret, pb = b.open ? 0 : b.minFret;
      return pa - pb || a.score - b.score || a.frets.join().localeCompare(b.frets.join());
    });
    return list;
  }

  /*
   * The shapes people actually play: one best shape for each place the bass
   * note sits on the E, A or D string, kept apart by whether the hand sits
   * below the bass note (C, G shapes) or above it (A, E, D shapes). That is the
   * CAGED idea: a handful of shapes per chord, from the open position upwards.
   */
  function practicalVoicings(chord, all) {
    // Power chords: the two- and three-string shapes on the E and A strings.
    if (new Set(chord.tones.map(t => t.pc)).size <= 2) {
      const out = [];
      [0, 1].forEach(str => {
        for (let f = 0; f <= 12; f++) {
          if ((TUNING[str] + f) % 12 !== chord.rootPc) continue;
          const frets = [-1, -1, -1, -1, -1, -1];
          frets[str] = f; frets[str + 1] = f + 2; frets[str + 2] = f + 2;
          out.push(decorate(chord, Object.assign({ frets }, fingering(frets))));
        }
      });
      return out.sort((a, b) => a.minFret - b.minFret || a.frets.indexOf(-1) - b.frets.indexOf(-1));
    }
    const ok = all.filter(v => {
      const sounding = v.frets.map((f, s) => (f >= 0 ? s : -1)).filter(s => s >= 0);
      const lowest = sounding[0], highest = sounding[sounding.length - 1];
      const inner = highest - lowest + 1 - sounding.length;
      if (inner > 0) return false;                       // no muted string in the middle
      if (lowest > 2) return false;                      // bass on the E, A or D string
      if (highest < 4) return false;                     // reaches the B or high e string
      if (v.frets.some(f => f === 0) && v.maxFret > 4) return false; // open strings only in open position
      if (v.frets[lowest] > 0 && v.frets[lowest + 1] === 0) return false; // no open string right above a fretted bass
      if (v.minFret > 12) return false;
      return true;
    });
    const best = new Map();
    for (const v of ok) {
      const bassString = v.frets.findIndex(f => f >= 0);
      const bassFret = v.frets[bassString];
      const lowest = Math.min(...v.frets.filter(f => f >= 0));
      const key = bassString + ':' + bassFret + ':' + (lowest < bassFret ? 'below' : 'above');
      const rank = v.score + (v.frets[5] >= 0 ? 0 : 2);
      const cur = best.get(key);
      if (!cur || rank < cur.rank || (rank === cur.rank && v.strings > cur.v.strings)) best.set(key, { v, rank });
    }
    let list = Array.from(best.values()).filter(x => x.rank <= 12).map(x => x.v);
    // The same shape twelve frets higher is the same chord again: keep the lower one.
    const shapeOf = v => {
      const base = Math.min(...v.frets.filter(f => f >= 0));
      return v.frets.map(f => (f < 0 ? 'x' : f - base)).join(',');
    };
    const seen = new Set();
    list.sort((a, b) => (a.open ? 0 : a.minFret) - (b.open ? 0 : b.minFret) || a.score - b.score);
    list = list.filter(v => { const k = shapeOf(v); if (seen.has(k)) return false; seen.add(k); return true; });
    // Up the neck, a few-string shape that is just part of a fuller one adds nothing.
    list = list.filter(v => v.minFret <= 3 || !list.some(o => o !== v && o.strings > v.strings &&
      v.frets.every((f, s) => f < 0 || o.frets[s] === f)));
    return list;
  }

  function voicingsFor(name, options) {
    const chord = parseChord(name);
    if (!chord) return null;
    const all = findVoicings(chord, options);
    return { chord, voicings: practicalVoicings(chord, all), all };
  }

  return {
    TUNING, STRING_NAMES, MAX_FRET, QUALITIES, ALIASES, DISPLAY,
    parseToken, spell, parseChord, findVoicings, practicalVoicings, fingering, voicingsFor,
  };
});
