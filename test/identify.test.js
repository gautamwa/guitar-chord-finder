/* Run with: node test/identify.test.js */
const assert = require('assert');
const C = require('../chords.js');
const I = require('../identify.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
}
const pick = s => I.identify([...s].map(c => (c === 'x' ? -1 : parseInt(c, 16))));

// 1. Shapes every guitarist knows, low E string first.
const chords = {
  'x32010': 'C', '332010': 'C/G', '032010': 'C/E', 'x02210': 'Am', '022100': 'E', '022000': 'Em', '320003': 'G',
  'xx0232': 'D', 'x00232': 'D/A', '200232': 'D/F#', '133211': 'F', 'x13331': 'Bb', '244222': 'F#m', 'x46654': 'C#m',
  'x46664': 'Db', '466444': 'G#m', '466544': 'Ab', 'x02010': 'Am7', 'x32000': 'Cmaj7', '020100': 'E7', 'x32310': 'C7',
  'x32333': 'C9', 'x32030': 'Cadd9', 'xx0233': 'Dsus4', 'x02200': 'Asus2', '022xxx': 'E5', 'x20003': 'G/B',
  'xx0010': 'C/D', '000000': 'Em11', 'xx0211': 'Dm7', 'x2323x': 'Bm7b5', 'x3424x': 'Cdim7', 'x32110': 'Caug',
  '1x0211': 'F6', '3x0211': 'G11', '3x3211': 'F/G', '076780': 'E7#9', 'x32002': 'Cmaj7#11',
};
for (const [shape, name] of Object.entries(chords)) {
  test(shape + ' is ' + name, () => {
    const r = pick(shape);
    assert.strictEqual(r.kind, 'chord');
    assert.strictEqual(r.chord.symbol, name);
  });
}

// 2. Notes that are no chord.
for (const shape of ['xx0123', '123456', '012345', 'x34010', 'xx4553', 'x3x00x', '01xx01', 'x344xx']) {
  test(shape + ' is no chord', () => assert.strictEqual(pick(shape).kind, 'none'));
}
test('too few notes', () => {
  assert.strictEqual(pick('xxxxxx').kind, 'empty');
  assert.strictEqual(pick('3xxxxx').kind, 'single');
  assert.strictEqual(pick('3xxxx3').kind, 'single');
  const r = pick('x32xxx');
  assert.strictEqual(r.kind, 'interval');
  assert.strictEqual(r.interval, 'major 3rd');
});

// 3. What it suggests really does make that chord.
test('suggestions', () => {
  assert.strictEqual(pick('x34010').near.chord.symbol, 'C');
  assert.strictEqual(pick('x34010').near.drop, 2);
  assert.strictEqual(pick('x32xxx').near.chord.symbol, 'C');
  assert.strictEqual(pick('x32xxx').near.add, 'G');
});

// 4. The same notes under another name.
test('other names', () => {
  assert.deepStrictEqual(pick('x02010').others.map(c => c.symbol), ['C6/A']);
  assert.deepStrictEqual(pick('xx0233').others.map(c => c.symbol), ['Gsus2/D']);
});

// 5. Every shape the app itself draws gets named, and its own chord is among the names.
test('every shape in the app is recognised', () => {
  for (const r of ['C', 'E', 'F#', 'Ab', 'Bb']) for (const q of Object.keys(C.QUALITIES)) {
    const { chord, voicings } = C.voicingsFor(r + q);
    for (const v of voicings) {
      const found = I.identify(v.frets);
      assert.strictEqual(found.kind, 'chord', r + q + ' ' + v.frets);
      assert.ok(found.names.some(n => n.quality === q && C.parseChord(n.root).rootPc === chord.rootPc), r + q + ' ' + v.frets);
    }
  }
});

console.log(passed + ' tests passed' + (process.exitCode ? ', some failed' : ''));
