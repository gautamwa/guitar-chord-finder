/*
 * Names the chord made by a set of notes picked on the neck.
 * Works in the browser (window.Identify) and in Node (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chords.js'));
  else root.Identify = factory(root.Chords);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  // Rarer chords that have a real name but no page of shapes in this app.
  const EXTRA = {
    'maj7#11':  { name: 'major 7th sharp 11', tones: ['1', '3', '5', '7', '9', '#11'], omit: ['5', '9'] },
    '7#11':     { name: '7 sharp 11',         tones: ['1', '3', '5', 'b7', '#11'] },
    '9#11':     { name: '9 sharp 11',         tones: ['1', '3', '5', 'b7', '9', '#11'], omit: ['5'] },
    'maj7#5':   { name: 'major 7 sharp 5',    tones: ['1', '3', '#5', '7'] },
    'mmaj9':    { name: 'minor-major 9th',    tones: ['1', 'b3', '5', '7', '9'], omit: ['5'] },
    'm69':      { name: 'minor 6/9',          tones: ['1', 'b3', '5', '6', '9'], omit: ['5'] },
    'madd11':   { name: 'minor add 11',       tones: ['1', 'b3', '5', '11'] },
    '7#5#9':    { name: '7 sharp 5 sharp 9',  tones: ['1', '3', '#5', 'b7', '#9'] },
    '7#5b9':    { name: '7 sharp 5 flat 9',   tones: ['1', '3', '#5', 'b7', 'b9'] },
    '9#5':      { name: '9 sharp 5',          tones: ['1', '3', '#5', 'b7', '9'] },
    '13b9':     { name: '13 flat 9',          tones: ['1', '3', '5', 'b7', 'b9', '13'], omit: ['5'] },
    '13sus4':   { name: '13 sus4',            tones: ['1', '4', '5', 'b7', '9', '13'], omit: ['5', '9'] },
    '7sus4b9':  { name: '7 sus4 flat 9',      tones: ['1', '4', '5', 'b7', 'b9'], omit: ['5'] },
  };
  const DISPLAY = Object.assign({}, C.DISPLAY, { 'mmaj9': 'm(maj9)', 'm69': 'm6/9', 'madd11': 'm(add11)' });

  // How far down the list a kind of chord goes when several names fit the same notes.
  const RANK = {
    '': 0, 'm': 0, '5': 0.1, '7': 0.4, 'm7': 0.4, 'maj7': 0.5, 'sus4': 0.5, 'dim': 0.5, 'sus2': 0.6, 'aug': 0.6,
    'dim7': 0.8, 'm7b5': 0.9, 'add9': 0.9, '6': 1, 'madd9': 1, '7sus4': 1, '9': 1, 'maj9': 1, 'm9': 1, 'm6': 1.2,
  };
  const rankOf = key => (key in RANK ? RANK[key] : key in EXTRA ? 2.5 : 1.8);
  const INVERTED = 2;                    // the root is not the lowest note
  const LEFT_OUT = { '5': 2.5, '9': 0.5 }; // an optional note is missing
  const OVER_BASS = 3.5;                 // a chord over a bass note that isn't in it, like C/D

  // With only three notes, no 5th and the root not lowest, only these still sound like themselves.
  const SHELLS = ['7', 'm7', 'maj7', '6', 'm6'];

  // Those bass notes, in semitones above the chord's root. Others just clash.
  const BASSES = { '': [2, 5, 8], 'm': [2, 5], '7': [2, 5], 'm7': [2, 5], 'maj7': [2, 5] };

  const ROOTS = ['C', 'C# Db', 'D', 'Eb D#', 'E', 'F', 'F# Gb', 'G', 'Ab G#', 'A', 'Bb A#', 'B'].map(s => s.split(' '));
  const PLAIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const INTERVALS = ['', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone',
    'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th'];

  const mod = n => ((n % 12) + 12) % 12;
  const chordTypes = [C.QUALITIES, EXTRA].reduce((list, set) => list.concat(Object.keys(set).map(key => ({
    key, name: set[key].name, omit: set[key].omit || [], tones: set[key].tones.map(C.parseToken),
  }))), []);

  // Pick the root name that reads best: C#m but Db, G#m but Ab.
  function spellFrom(rootPc, tones) {
    const clumsy = n => (n.length - 1) + (/^(E#|B#|Cb|Fb)$/.test(n) ? 1 : 0) + (n.length > 2 ? 3 : 0);
    let best = null;
    for (const rootName of ROOTS[rootPc]) {
      const notes = tones.map(t => C.spell(rootName[0], rootPc, t));
      const cost = notes.reduce((sum, n) => sum + clumsy(n), 0);
      if (!best || cost < best.cost) best = { rootName, notes, cost };
    }
    return best;
  }

  function build(type, rootPc, pcs, bassPc, score) {
    const { rootName, notes } = spellFrom(rootPc, type.tones);
    const tones = type.tones.map((t, i) => ({
      label: t.token === '1' ? 'R' : t.token, note: notes[i], pc: mod(rootPc + t.semis),
    }));
    const missing = tones.filter(t => !pcs.has(t.pc));
    const have = tones.filter(t => pcs.has(t.pc));
    let bass = null;
    if (bassPc !== rootPc) {
      const inChord = have.find(t => t.pc === bassPc);
      bass = inChord ? inChord.note : /b/.test(rootName) ? ROOTS[bassPc].find(n => /b/.test(n)) || ROOTS[bassPc][0] : PLAIN[bassPc];
      if (!inChord) have.push({ label: 'bass', note: bass, pc: bassPc });
      if (/^(E#|B#|Cb|Fb)$/.test(bass)) bass = PLAIN[bassPc]; // Eaug/C, not Eaug/B#
    }
    const suffix = DISPLAY[type.key] !== undefined ? DISPLAY[type.key] : type.key;
    return { symbol: rootName + suffix + (bass ? '/' + bass : ''), root: rootName, quality: type.key,
      qualityName: type.name, bass, tones: have, missing, score };
  }

  /** Every name that fits the notes, best first. pcs: Set of 0-11, bassPc: the lowest note. */
  function namesFor(pcs, bassPc) {
    const found = [];
    const each = (set, fn) => {
      for (let rootPc = 0; rootPc < 12; rootPc++) {
        if (!set.has(rootPc)) continue;
        for (const type of chordTypes) {
          const wanted = new Set(type.tones.map(t => mod(rootPc + t.semis)));
          if ([...set].some(pc => !wanted.has(pc))) continue;
          const gone = type.tones.filter(t => !set.has(mod(rootPc + t.semis)));
          if (gone.some(t => !type.omit.includes(t.token))) continue;
          if (set.size === 3 && gone.length && rootPc !== bassPc && !SHELLS.includes(type.key)) continue;
          // An added note that is the lowest one reads better as C/D than as Cadd9/D.
          if (/add/.test(type.key) && mod(rootPc + type.tones[3].semis) === bassPc) continue;
          fn(type, rootPc, gone);
        }
      }
    };
    each(pcs, (type, rootPc, gone) => {
      const score = rankOf(type.key) + (rootPc === bassPc ? 0 : INVERTED) + gone.reduce((s, t) => s + LEFT_OUT[t.token], 0);
      found.push(build(type, rootPc, pcs, bassPc, score));
    });
    if (!found.some(c => !c.missing.length && !(c.quality in EXTRA))) {
      const upper = new Set([...pcs].filter(pc => pc !== bassPc));
      each(upper, (type, rootPc, gone) => {
        if (gone.length || !(BASSES[type.key] || []).includes(mod(bassPc - rootPc))) return;
        found.push(build(type, rootPc, pcs, bassPc, OVER_BASS + rankOf(type.key)));
      });
    }
    return found.sort((a, b) => a.score - b.score);
  }

  function read(frets) {
    const midis = frets.map((f, s) => (f < 0 ? null : C.TUNING[s] + f)).filter(m => m !== null);
    const pcs = new Set(midis.map(mod));
    return { pcs, bassPc: midis.length ? mod(Math.min(...midis)) : null, count: midis.length };
  }

  // When the notes are no chord: one string to leave out, or one note to add, that makes one.
  function nearest(frets) {
    const { pcs, bassPc } = read(frets);
    let best = null;
    const offer = (o, chord) => {
      if (chord && (!best || chord.score < best.chord.score)) best = Object.assign(o, { chord });
    };
    if (pcs.size >= 4) {
      frets.forEach((f, s) => {
        if (f < 0) return;
        const less = read(frets.map((x, i) => (i === s ? -1 : x)));
        if (less.pcs.size >= 3) {
          const chord = namesFor(less.pcs, less.bassPc)[0];
          if (chord && !chord.missing.length) offer({ drop: s }, chord);
        }
      });
    }
    if (!best && pcs.size >= 2) {
      for (let pc = 0; pc < 12; pc++) {
        if (pcs.has(pc)) continue;
        const chord = namesFor(new Set([...pcs, pc]), bassPc)[0];
        if (chord && !(chord.quality in EXTRA)) offer({ add: (chord.tones.find(t => t.pc === pc) || {}).note }, chord);
      }
    }
    return best;
  }

  /**
   * frets: six numbers, low E first (-1 not played, 0 open).
   * kind: 'empty' | 'single' | 'interval' | 'chord' | 'none'
   */
  function identify(frets) {
    const { pcs, bassPc, count } = read(frets);
    const order = [...pcs].sort((a, b) => mod(a - bassPc) - mod(b - bassPc));
    const base = { count, notes: order.map(pc => ({ pc, note: PLAIN[pc] })) };
    if (!count) return Object.assign(base, { kind: 'empty' });
    if (pcs.size === 1) return Object.assign(base, { kind: 'single' });
    const names = namesFor(pcs, bassPc);
    if (names.length) {
      const chord = names[0];
      const others = names.slice(1)
        .filter(c => c.score <= chord.score + 3.2 && c.missing.length <= chord.missing.length).slice(0, 3);
      return Object.assign(base, { kind: 'chord', chord, others, names });
    }
    const near = nearest(frets);
    if (pcs.size === 2) return Object.assign(base, { kind: 'interval', interval: INTERVALS[mod(order[1] - order[0])], near });
    return Object.assign(base, { kind: 'none', near });
  }

  return { identify, namesFor, PLAIN };
});
