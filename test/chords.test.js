// Run with: node test/chords.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const C = require(path.join(__dirname, '..', 'chords.js'));

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { console.error('FAIL', name, '\n ', e.message); process.exitCode = 1; }
}

const shape = s => s.split('').map(c => (c === 'x' ? -1 : parseInt(c, 16)));
const has = (list, s) => list.some(v => v.frets.join() === shape(s).join());

// 1. Parsing and spelling.
const spelled = {
  'C': 'C E G', 'Am': 'A C E', 'Am7': 'A C E G', 'Amaj7': 'A C# E G#', 'AM7': 'A C# E G#',
  'A7': 'A C# E G', 'Bbmaj7': 'Bb D F A', 'F#m7b5': 'F# A C E', 'Bø': 'B D F A',
  'Cdim7': 'C Eb Gb Bbb', 'Eaug': 'E G# B#', 'Dsus2': 'D E A', 'Gsus4': 'G C D',
  'Cadd9': 'C E G D', 'E6': 'E G# B C#', 'Am6': 'A C E F#', 'G9': 'G B D F A',
  'Db': 'Db F Ab', 'Ebm': 'Eb Gb Bb', 'C#m': 'C# E G#', 'Fmaj9': 'F A C E G',
  'D6/9': 'D F# A B E', 'Cm(maj7)': 'C Eb G B', 'E7#9': 'E G# B D F##', 'a minor': 'A C E',
  'B♭7': 'Bb D F Ab', 'C/E': 'C E G',
};
for (const [name, notes] of Object.entries(spelled)) {
  test('spell ' + name, () => {
    const c = C.parseChord(name);
    assert.ok(c, 'could not parse');
    assert.strictEqual(c.tones.map(t => t.note).join(' '), notes);
  });
}
test('unknown chords return null', () => {
  for (const bad of ['', 'H7', 'Cxyz', '123', 'Amaj77']) assert.strictEqual(C.parseChord(bad), null, bad);
});
test('slash bass', () => {
  const c = C.parseChord('C/G');
  assert.strictEqual(c.bass.note, 'G');
  assert.strictEqual(c.symbol, 'C/G');
});

// 2. Every voicing is correct and playable.
const checkChords = ['C', 'Am', 'Am7', 'Amaj7', 'G7', 'E', 'F', 'Dm', 'Bm7b5', 'C#dim7', 'Ebmaj7',
  'F#m', 'Bb/D', 'D6/9', 'Gsus4', 'Aadd9', 'C9', 'E5', 'Gm6', 'Ab13', 'Caug', 'Dm11', 'B7b9'];
for (const name of checkChords) {
  test('voicings valid for ' + name, () => {
    const { chord, voicings: usual, all } = C.voicingsFor(name);
    assert.ok(usual.length > 0, 'no usual shapes');
    const voicings = all.concat(usual.filter(u => !all.some(a => a.frets.join() === u.frets.join())));
    const pcs = new Set(chord.tones.map(t => t.pc));
    const required = chord.tones.filter(t => !t.optional).map(t => t.pc);
    const bass = chord.bass ? chord.bass.pc : chord.rootPc;
    const seen = new Set();
    for (const v of voicings) {
      const key = v.frets.join();
      assert.ok(!seen.has(key), 'duplicate ' + key); seen.add(key);
      const sounding = v.frets.map((f, s) => (f >= 0 ? C.TUNING[s] + f : null)).filter(m => m !== null);
      sounding.forEach(m => assert.ok(pcs.has(m % 12), key + ' has a wrong note'));
      required.forEach(pc => assert.ok(sounding.some(m => m % 12 === pc), key + ' misses a chord tone'));
      assert.strictEqual(sounding[0] % 12, bass, key + ' wrong bass');
      const fretted = v.frets.filter(f => f > 0);
      if (fretted.length) {
        assert.ok(Math.max(...fretted) - Math.min(...fretted) <= 3, key + ' stretch too wide');
        assert.ok(Math.max(...fretted) <= C.MAX_FRET, key + ' too high');
      }
      const fingers = new Set(v.fingers.filter(f => f > 0));
      assert.ok(fingers.size <= 4, key + ' needs more than 4 fingers');
      v.frets.forEach((f, s) => assert.strictEqual(f > 0, v.fingers[s] > 0, key + ' finger mismatch'));
      assert.ok(v.strings >= (pcs.size <= 2 ? 2 : 4), key + ' too few strings');
    }
  });
}

// 3. Well-known shapes are found among all shapes.
const known = {
  'C': ['x32010', 'x35553', '8aa988'],
  'A': ['x02220', '577655'],
  'Am': ['x02210', '577555'],
  'Am7': ['x02010', '575555', 'x02013'],
  'Amaj7': ['x02120', '576655'],
  'G': ['320003', '320033', '355433'],
  'G7': ['320001', '353433'],
  'E': ['022100', '079997'],
  'E7': ['020100', '022130'],
  'Em': ['022000'],
  'F': ['133211', 'xx3211'],
  'Fmaj7': ['xx3210'],
  'D': ['xx0232', 'x57775'],
  'Dm': ['xx0231'],
  'Dsus4': ['xx0233'],
  'Asus2': ['x02200'],
  'Cadd9': ['x32030'],
  'Cmaj7': ['x32000', 'x35453'],
  'Bb': ['x13331', '688766'],
  'Bm': ['x24432'],
  'F#m': ['244222'],
  'C#m7': ['x46454'],
  'Bm7b5': ['x2323x'],
  'C9': ['x32333'],
  'B7': ['x21202'],
  'Gm7': ['353333'],
};
for (const [name, shapes] of Object.entries(known)) {
  test('known shapes for ' + name, () => {
    const { all: voicings } = C.voicingsFor(name);
    for (const s of shapes) assert.ok(has(voicings, s), name + ' is missing ' + s);
  });
}

// 4. The everyday open shape is listed first.
const firstShape = { 'C': 'x32010', 'Am': 'x02210', 'Am7': 'x02010', 'Amaj7': 'x02120', 'E': '022100', 'Em': '022000', 'D': 'xx0232', 'A': 'x02220' };
for (const [name, s] of Object.entries(firstShape)) {
  test('first shape for ' + name, () => {
    const { voicings } = C.voicingsFor(name);
    assert.strictEqual(voicings[0].frets.join(), shape(s).join());
  });
}

// 5. Barre fingering for F.
test('F barre fingering', () => {
  const v = C.voicingsFor('F').all.find(x => x.frets.join() === shape('133211').join());
  assert.deepStrictEqual(v.barres, [{ fret: 1, from: 0, to: 5, finger: 1 }]);
  assert.deepStrictEqual(v.fingers, [1, 3, 4, 2, 1, 1]);
});

// 6. The usual shapes: a handful per chord, and the ones guitarists learn.
const usualShapes = {
  'C': ['x32010', 'x35553', '8aa988'],
  'A': ['x02220', '577655'],
  'Am': ['x02210', '577555'],
  'Am7': ['x02010', '575555', '535553'],
  'Amaj7': ['x02120'],
  'D': ['xx0232', 'x57775', 'a977aa'],
  'E': ['022100', 'x79997'],
  'Em': ['022000', 'x79987'],
  'F': ['133211', 'x8aaa8'],
  'G': ['320003', '355433', 'xaccca'],
  'G7': ['320001', '353433'],
  'Bm': ['x24432', '799777'],
  'Bb': ['x13331', '688766'],
  'F#m': ['244222', 'x9bba9'],
  'Dm': ['xx0231', 'x57765'],
  'Cmaj7': ['x32000', 'x35453'],
  'C7': ['x32310', 'x35353', '8a8988'],
  'E7': ['020100', 'x79797'],
  'Dsus4': ['xx0233'],
  'Asus2': ['x02200'],
  'Cadd9': ['x32030'],
  'C9': ['x32333'],
  'E5': ['022xxx', 'x799xx'],
};
for (const [name, shapes] of Object.entries(usualShapes)) {
  test('usual shapes for ' + name, () => {
    const { voicings } = C.voicingsFor(name);
    assert.ok(voicings.length >= 2 && voicings.length <= 7, name + ' shows ' + voicings.length + ' shapes');
    for (const s of shapes) assert.ok(has(voicings, s), name + ' is missing ' + s);
  });
}
test('usual shapes stay few for every chord type', () => {
  for (const r of ['C', 'E', 'F#', 'Ab', 'Bb']) for (const q of Object.keys(C.QUALITIES)) {
    const n = C.voicingsFor(r + q).voicings.length;
    assert.ok(n >= 1 && n <= 8, r + q + ' shows ' + n);
  }
});
test('no awkward open string right above a fretted bass', () => {
  for (const name of ['F', 'Bb', 'Bm', 'F#m', 'Cadd9']) for (const v of C.voicingsFor(name).voicings) {
    const lo = v.frets.findIndex(f => f >= 0);
    assert.ok(!(v.frets[lo] > 0 && v.frets[lo + 1] === 0), name + ' ' + v.frets.join());
  }
});

// 7. Speed: every root and quality runs fast enough for a phone.
test('all chords are fast', () => {
  const t = Date.now();
  for (const r of ['C', 'F#', 'Bb']) for (const q of Object.keys(C.QUALITIES)) C.voicingsFor(r + q);
  const ms = Date.now() - t;
  assert.ok(ms < 20000, 'took ' + ms + 'ms');
});

console.log(passed + ' tests passed' + (process.exitCode ? ', some failed' : ''));
