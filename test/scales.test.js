/* Run with: node test/scales.test.js */
const assert = require('assert');
const C = require('../chords.js');
const S = require('../scales.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
}
const notes = (name, i) => S.scalesFor(C.parseChord(name))[i].tones.map(t => t.note).join(' ');
const boxText = (name, i, fret) => {
  const rows = ['', '', '', '', '', ''];
  S.box(S.scalesFor(C.parseChord(name))[i], fret).forEach(n => { rows[n.string] += (rows[n.string] ? ' ' : '') + n.fret; });
  return rows.join(' | ');
};

// 1. The right notes, spelled the right way.
const expected = {
  'Am7':   ['A C D E G', 'A B C D E F G'],
  'C':     ['C D E G A', 'C D E F G A B'],
  'Amaj7': ['A B C# E F#', 'A B C# D E F# G#'],
  'G7':    ['G A B D E', 'G A B C D E F'],
  'F#m':   ['F# A B C# E', 'F# G# A B C# D E'],
  'Bb':    ['Bb C D F G', 'Bb C D Eb F G A'],
  'Bm7b5': ['B D E F A', 'B C D E F G A'],
  'Am6':   ['A C D E F#', 'A B C D E F# G'],
  'Dsus4': ['D E G A C', 'D E F# G A B C'],
};
for (const [name, [small, full]] of Object.entries(expected)) {
  test('scales for ' + name, () => {
    assert.strictEqual(notes(name, 0), small);
    assert.strictEqual(notes(name, 1), full);
  });
}

// 2. Every chord type has two scales, and the full one holds every chord tone.
test('every quality is covered', () => {
  for (const q of Object.keys(C.QUALITIES)) {
    const chord = C.parseChord('C' + q);
    const [small, full] = S.scalesFor(chord);
    assert.ok(small.tones.length < full.tones.length, q);
    for (const t of chord.tones) assert.ok(full.tones.some(x => x.pc === t.pc), q + ' scale lacks ' + t.note);
  }
});

// 3. The boxes guitarists learn.
test('A minor pentatonic, 5th fret', () => assert.strictEqual(boxText('Am7', 0, 5), '5 8 | 5 7 | 5 7 | 5 7 | 5 8 | 5 8'));
test('A minor pentatonic, open', () => assert.strictEqual(boxText('Am7', 0, 0), '0 3 | 0 3 | 0 2 | 0 2 | 1 3 | 0 3'));
test('A natural minor, 5th fret', () => assert.strictEqual(boxText('Am7', 1, 5), '5 7 8 | 5 7 8 | 5 7 | 4 5 7 | 5 6 8 | 5 7 8'));
test('G major, 3rd fret', () => assert.strictEqual(boxText('G', 1, 3), '3 5 | 2 3 5 | 2 4 5 | 2 4 5 | 3 5 | 2 3 5'));
test('A major pentatonic, 5th fret', () => assert.strictEqual(boxText('A', 0, 5), '5 7 | 4 7 | 4 7 | 4 6 | 5 7 | 5 7'));

// 4. Am7 starts in the 5th fret box.
test('main position for Am7', () => {
  const { chord, voicings } = C.voicingsFor('Am7');
  assert.strictEqual(S.positionsFor(chord, voicings).find(p => p.main).fret, 5);
});

// 5. Every run, in every position offered, is playable and complete.
test('runs are playable for every chord', () => {
  for (const r of ['C', 'E', 'F#', 'Ab', 'Bb']) for (const q of Object.keys(C.QUALITIES)) {
    const { chord, voicings } = C.voicingsFor(r + q);
    const positions = S.positionsFor(chord, voicings);
    assert.strictEqual(positions.filter(p => p.main).length, 1, r + q);
    for (const p of positions) for (const scale of S.scalesFor(chord)) {
      const what = `${scale.name} at ${p.fret}`;
      const b = S.box(scale, p.fret), seq = S.run(scale, p.fret);
      for (const n of b) {
        assert.ok(n.fret >= Math.max(0, p.fret - 1) && n.fret <= Math.max(4, p.fret + 3), what + ' fret ' + n.fret);
        assert.strictEqual(C.TUNING[n.string] + n.fret, n.midi, what);
      }
      assert.strictEqual(new Set(b.map(n => n.midi % 12)).size, scale.tones.length, what + ' misses a note');
      assert.strictEqual(new Set(seq.map(n => n.midi)).size, b.length, what + ' run misses a note');
      assert.ok(seq[0].label === 'R' && seq[seq.length - 1].midi === seq[0].midi, what + ' starts and ends on the root');
      for (let i = 1; i < seq.length; i++) {
        assert.ok(seq[i].midi !== seq[i - 1].midi, what + ' repeats a note');
        assert.ok(Math.abs(seq[i].string - seq[i - 1].string) <= 1, what + ' skips a string');
      }
    }
  }
});

console.log(passed + ' tests passed' + (process.exitCode ? ', some failed' : ''));
