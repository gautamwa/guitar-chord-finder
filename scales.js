/*
 * Scales to play over a chord, and how to play them on the neck.
 * For each chord it gives a small scale (usually a pentatonic) and a full one,
 * then lays either out as a run in one hand position, ready to draw as tab.
 * Works in the browser (window.Scales) and in Node (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chords.js'));
  else root.Scales = factory(root.Chords);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const SCALES = {
    majorPent:   { name: 'major pentatonic',               tones: '1 2 3 5 6' },
    minorPent:   { name: 'minor pentatonic',               tones: '1 b3 4 5 b7' },
    minor6Pent:  { name: 'minor 6 pentatonic',             tones: '1 b3 4 5 6' },
    minorM7Pent: { name: 'minor pentatonic, major 7th',    tones: '1 b3 4 5 7' },
    flat5Pent:   { name: 'minor pentatonic, flat 5',       tones: '1 b3 4 b5 b7' },
    susPent:     { name: 'suspended pentatonic',           tones: '1 2 4 5 b7' },
    dim7Arp:     { name: 'diminished 7th arpeggio',        tones: '1 b3 b5 bb7' },
    augArp:      { name: 'augmented arpeggio',             tones: '1 3 #5' },
    aug7Arp:     { name: '7#5 arpeggio',                   tones: '1 3 #5 b7' },
    dom7b5Arp:   { name: '7b5 arpeggio',                   tones: '1 3 b5 b7' },
    dom7b9Arp:   { name: '7b9 arpeggio',                   tones: '1 b2 3 5 b7' },

    major:       { name: 'major scale',                    tones: '1 2 3 4 5 6 7' },
    minor:       { name: 'natural minor scale',            tones: '1 2 b3 4 5 b6 b7' },
    dorian:      { name: 'Dorian scale',                   tones: '1 2 b3 4 5 6 b7' },
    mixolydian:  { name: 'Mixolydian scale',               tones: '1 2 3 4 5 6 b7' },
    mixoBlues:   { name: 'Mixolydian with a minor 3rd',    tones: '1 2 b3 3 4 5 6 b7' },
    melodic:     { name: 'melodic minor scale',            tones: '1 2 b3 4 5 6 7' },
    locrian:     { name: 'Locrian scale',                  tones: '1 b2 b3 4 b5 b6 b7' },
    wholeTone:   { name: 'whole tone scale',               tones: '1 2 3 #4 #5 b7' },
    diminished:  { name: 'diminished scale',               tones: '1 2 b3 4 b5 b6 bb7 7' },
    phrygianDom: { name: 'Phrygian dominant scale',        tones: '1 b2 3 4 5 b6 b7' },
  };

  // Chord quality -> [small scale, full scale].
  const FOR_QUALITY = {
    '':      ['majorPent', 'major'],
    'maj7':  ['majorPent', 'major'],
    'maj9':  ['majorPent', 'major'],
    'maj13': ['majorPent', 'major'],
    '6':     ['majorPent', 'major'],
    '69':    ['majorPent', 'major'],
    'add9':  ['majorPent', 'major'],
    'add11': ['majorPent', 'major'],
    'sus2':  ['majorPent', 'major'],
    'm':     ['minorPent', 'minor'],
    'm7':    ['minorPent', 'minor'],
    'm9':    ['minorPent', 'minor'],
    'm11':   ['minorPent', 'minor'],
    'madd9': ['minorPent', 'minor'],
    '5':     ['minorPent', 'minor'],
    'm6':    ['minor6Pent', 'dorian'],
    'm13':   ['minorPent', 'dorian'],
    'mmaj7': ['minorM7Pent', 'melodic'],
    '7':     ['majorPent', 'mixolydian'],
    '9':     ['majorPent', 'mixolydian'],
    '13':    ['majorPent', 'mixolydian'],
    '7#9':   ['minorPent', 'mixoBlues'],
    '7b9':   ['dom7b9Arp', 'phrygianDom'],
    '7b5':   ['dom7b5Arp', 'wholeTone'],
    'sus4':  ['susPent', 'mixolydian'],
    '7sus4': ['susPent', 'mixolydian'],
    '7sus2': ['susPent', 'mixolydian'],
    '11':    ['susPent', 'mixolydian'],
    'dim':   ['flat5Pent', 'locrian'],
    'm7b5':  ['flat5Pent', 'locrian'],
    'dim7':  ['dim7Arp', 'diminished'],
    'aug':   ['augArp', 'wholeTone'],
    'aug7':  ['aug7Arp', 'wholeTone'],
  };

  /** The two scales for a parsed chord, small one first. */
  function scalesFor(chord) {
    return FOR_QUALITY[chord.quality].map(id => {
      const tones = SCALES[id].tones.split(' ').map(tok => {
        const t = C.parseToken(tok);
        const pc = (chord.rootPc + t.semis) % 12;
        // A note that is also in the chord keeps the chord's spelling (#9, not b3).
        const own = chord.tones.find(x => x.pc === pc && x.label !== 'bass');
        return {
          pc,
          label: tok === '1' ? 'R' : tok,
          note: own ? own.note : C.spell(chord.root[0], chord.rootPc, t),
          inChord: !!own,
        };
      });
      return { id, name: chord.root + ' ' + SCALES[id].name, tones };
    });
  }

  /** Hand positions to offer: one for each place the chord's shapes sit on the neck. */
  function positionsFor(chord, voicings) {
    const byFret = new Map();
    voicings.forEach(v => {
      const fret = v.open ? 0 : v.minFret;
      // The best known box starts with the root under the hand on the low E string.
      const home = v.frets[0] === fret && (C.TUNING[0] + fret) % 12 === chord.rootPc;
      byFret.set(fret, byFret.get(fret) || home);
    });
    const list = Array.from(byFret, ([fret, home]) => ({ fret, home })).sort((a, b) => a.fret - b.fret);
    const main = list.find(p => p.home) || list[0];
    return list.map(p => ({ fret: p.fret, main: p === main }));
  }

  /** Every scale note under the hand at a fret, lowest to highest, one place for each pitch. */
  function box(scale, fret) {
    const byPc = new Map(scale.tones.map(t => [t.pc, t]));
    const low = Math.max(0, fret - 1), high = fret + 3;
    const top = fret === 0 ? 4 : high;
    const notes = [];
    let s = 0;
    for (let midi = C.TUNING[0] + fret; ; midi++) {
      const tone = byPc.get(midi % 12);
      if (!tone) continue;
      while (s < 5 && midi - C.TUNING[s] > high && midi - C.TUNING[s + 1] >= low) s++;
      const f = midi - C.TUNING[s];
      if (s === 5 && f > top) return notes;
      notes.push({ string: s, fret: f, midi, note: tone.note, label: tone.label });
    }
  }

  /** The box as a run: from the lowest root up to the top, down to the bottom, back to the root. */
  function run(scale, fret) {
    const up = box(scale, fret);
    const r = up.findIndex(n => n.label === 'R');
    const down = up.slice(0, -1).reverse();
    return up.slice(r).concat(down, up.slice(1, r + 1));
  }

  return { SCALES, FOR_QUALITY, scalesFor, positionsFor, box, run };
});
