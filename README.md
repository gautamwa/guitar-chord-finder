# Guitar Chord Finder

Type a chord name, such as `Am7`, `Amaj7`, `F#m7b5` or `C/E`, and see the shapes guitarists
actually play for it on a standard-tuned 6-string guitar: the open chord where there is one and
the usual barre (CAGED style) shapes up the neck, usually four to six per chord.

Live page: https://gautamwa.github.io/guitar-chord-finder/

## What it does

- Understands major, minor, 5, 6, m6, 6/9, 7, maj7, m7, m(maj7), dim, dim7, m7b5, aug, 7#5, 7b5,
  sus2, sus4, 7sus4, 7sus2, add9, madd9, add11, 9, maj9, m9, 7b9, 7#9, 11, m11, 13, maj13 and m13,
  with sharps, flats and slash bass notes.
- Works out every shape on the neck, then keeps one best shape for each place the root sits on the
  E, A or D string, with no muted strings in the middle. Every possible shape is still one tap away.
  For every shape the lowest note is the root (or the slash bass), every
  needed chord tone is there, the stretch is at most 4 frets, and no shape needs more than four fingers
  (barres included).
- Shows the chord on a full fretboard (nut to fret 15). "Move up the neck" slides the finger dots
  from one shape to the next and strums each one.
- Draws each shape as a chord diagram with finger numbers, barres, open (○) and muted (×) strings,
  and the note or interval under each string. Tap ▶ to hear it.
- Shows two scales to play over the chord, a pentatonic (or an arpeggio for the odder chords) and a
  full scale. For `Am7` that is A minor pentatonic and A natural minor. Each is drawn on the full
  fretboard in a hand position where the chord's own shapes sit, and plays with a dot that moves from
  note to note and a speed slider.
- Names a chord from its notes: pick up to one note per string on a clickable fretboard at the bottom
  of the page and it says whether they make a chord, which one, what else the same notes are called,
  and when they don't, the one note to add or leave out that would make one.
- Plain HTML, CSS and JavaScript. No build step and no backend.

## Run the tests

```
node test/chords.test.js
node test/scales.test.js
node test/identify.test.js
```
