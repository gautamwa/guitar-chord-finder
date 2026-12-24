(function () {
  'use strict';
  const C = window.Chords;
  const $ = s => document.querySelector(s);
  const form = $('#form'), input = $('#chord'), results = $('#results');
  const summary = $('#summary'), controls = $('#controls'), errorEl = $('#error');

  const EXAMPLES = ['Am7', 'Amaj7', 'C', 'G7', 'Dm', 'E', 'F#m7b5', 'Bb', 'Cadd9', 'Dsus4', 'E7#9', 'C/E'];
  const state = { data: null, showAll: false, labels: 'notes' };
  const NS = 'http://www.w3.org/2000/svg';

  EXAMPLES.forEach(name => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = name;
    b.addEventListener('click', () => { input.value = name; show(name, true); });
    $('#examples').appendChild(b);
  });

  form.addEventListener('submit', e => { e.preventDefault(); show(input.value, true); input.blur(); });

  controls.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.labels) state.labels = b.dataset.labels;
    controls.querySelectorAll('button').forEach(x => {
      x.setAttribute('aria-pressed', String(x.dataset.labels === state.labels));
    });
    render();
  });

  window.addEventListener('hashchange', () => {
    const name = decodeURIComponent(location.hash.slice(1));
    if (name && (!state.data || name !== state.data.chord.input)) { input.value = name; show(name, false); }
  });

  function show(name, updateHash) {
    name = (name || '').trim();
    if (!name) return;
    const data = C.voicingsFor(name);
    if (!data) {
      state.data = null;
      summary.hidden = true; controls.hidden = true; results.innerHTML = '';
      errorEl.hidden = false;
      errorEl.textContent = `I don't know the chord "${name}". Try something like Am7, Cmaj7, F#m, Bb7 or Dsus4.`;
      return;
    }
    errorEl.hidden = true;
    state.data = data;
    state.showAll = false;
    if (updateHash) history.replaceState(null, '', '#' + encodeURIComponent(name));
    document.title = data.chord.symbol + ' · Guitar Chord Finder';
    render();
  }

  function render() {
    const { chord, voicings, all } = state.data;

    summary.hidden = false; controls.hidden = false;
    summary.innerHTML = '';
    const name = el('div', 'name', chord.symbol);
    const quality = el('div', 'quality', cap(chord.root + ' ' + chord.qualityName) + (chord.bass ? ', ' + chord.bass.note + ' in the bass' : ''));
    const tones = el('div', 'tones');
    chord.tones.forEach(t => {
      const span = el('span', 'tone' + (t.label === 'R' ? ' root' : '') + (t.optional ? ' opt' : ''));
      span.append(t.note, el('small', '', t.label));
      tones.appendChild(span);
    });
    const count = el('div', 'count', state.showAll
      ? `All ${all.length} possible shapes, grouped by fret.`
      : `The ${voicings.length} shapes people usually play, from the open position up the neck.`);
    summary.append(name, quality, tones, count);

    results.innerHTML = '';
    if (!state.showAll) {
      const grid = el('div', 'grid');
      voicings.forEach(v => grid.appendChild(card(chord, v)));
      results.appendChild(grid);
    } else {
      const groups = [
        { title: 'Open position', test: v => v.open },
        { title: 'Frets 1 to 4', test: v => !v.open && v.minFret <= 4 },
        { title: 'Frets 5 to 8', test: v => !v.open && v.minFret >= 5 && v.minFret <= 8 },
        { title: 'Frets 9 to 12', test: v => !v.open && v.minFret >= 9 && v.minFret <= 12 },
        { title: 'Frets 13 and up', test: v => !v.open && v.minFret >= 13 },
      ];
      groups.forEach(g => {
        const items = all.filter(g.test);
        if (!items.length) return;
        const sec = el('section', 'group');
        sec.appendChild(el('h2', '', `${g.title} · ${items.length}`));
        const grid = el('div', 'grid');
        items.forEach(v => grid.appendChild(card(chord, v)));
        sec.appendChild(grid);
        results.appendChild(sec);
      });
    }
    const more = el('button', 'more', state.showAll
      ? 'Back to the usual shapes'
      : `Show every possible shape (${all.length})`);
    more.type = 'button';
    more.addEventListener('click', () => { state.showAll = !state.showAll; render(); if (summary.scrollIntoView) summary.scrollIntoView({ block: 'start' }); });
    results.appendChild(more);
  }

  function position(v) {
    if (v.open) return 'Open';
    const n = v.minFret, suf = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
    return n + suf + ' fret';
  }

  function card(chord, v) {
    const c = el('div', 'card');
    c.appendChild(diagram(v));
    const meta = el('div', 'meta');
    const tab = v.frets.map(f => (f < 0 ? 'x' : String(f))).join(v.frets.some(f => f > 9) ? '-' : '');
    const lab = el('span', 'where');
    lab.append(el('b', '', position(v)), el('span', '', tab));
    meta.appendChild(lab);
    const play = el('button', 'play', '▶');
    play.type = 'button';
    play.setAttribute('aria-label', 'Play ' + chord.symbol + ' ' + tab);
    play.addEventListener('click', () => strum(v));
    meta.appendChild(play);
    c.appendChild(meta);
    c.setAttribute('aria-label', `${chord.symbol}, strings low to high: ${tab}`);
    return c;
  }

  // Chord diagram: strings run top to bottom, low E on the left.
  function diagram(v) {
    const ROWS = Math.max(4, v.maxFret - v.minFret + 1);
    const startFret = v.maxFret <= 4 ? 1 : v.minFret;
    const left = 36, top = 30, sx = 20, sy = 24;
    const W = left + sx * 5 + 16, H = top + sy * ROWS + 24;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' });
    const x = s => left + s * sx;
    const y = f => top + (f - startFret) * sy + sy / 2;

    svg.appendChild(svgEl('rect', { class: 'wood', x: left, y: top, width: sx * 5, height: sy * ROWS, rx: 2 }));
    for (let r = 0; r <= ROWS; r++) {
      svg.appendChild(svgEl('line', { class: r === 0 && startFret === 1 ? 'nut' : 'fret', x1: left, x2: left + sx * 5, y1: top + r * sy, y2: top + r * sy }));
    }
    for (let s = 0; s < 6; s++) {
      svg.appendChild(svgEl('line', { class: 'str', x1: x(s), x2: x(s), y1: top, y2: top + sy * ROWS, 'stroke-width': 1 + (5 - s) * 0.25 }));
    }
    if (startFret > 1) {
      const t = svgEl('text', { class: 'pos', x: left - 12, y: top + sy / 2 });
      t.textContent = startFret + 'fr';
      svg.appendChild(t);
    }
    v.barres.forEach(b => {
      svg.appendChild(svgEl('rect', { class: 'barre', x: x(b.from) - 8, y: y(b.fret) - 8, width: x(b.to) - x(b.from) + 16, height: 16, rx: 8 }));
    });
    v.frets.forEach((f, s) => {
      const note = v.notes[s];
      if (f === -1) {
        const d = 4.5, cx = x(s), cy = top - 12;
        svg.appendChild(svgEl('path', { class: 'mark', d: `M${cx - d} ${cy - d}L${cx + d} ${cy + d}M${cx + d} ${cy - d}L${cx - d} ${cy + d}` }));
      } else if (f === 0) {
        svg.appendChild(svgEl('circle', { class: 'mark open' + (note.label === 'R' ? ' root' : ''), cx: x(s), cy: top - 12, r: 5 }));
      } else {
        const inBarre = v.barres.some(b => b.fret === f && s >= b.from && s <= b.to);
        const isEnd = v.barres.some(b => b.fret === f && (s === b.from));
        if (!inBarre || note.label === 'R') {
          svg.appendChild(svgEl('circle', { class: 'dot' + (note.label === 'R' ? ' root' : ''), cx: x(s), cy: y(f), r: 8 }));
        }
        if (!inBarre || isEnd) {
          const t = svgEl('text', { class: 'finger', x: x(s), y: y(f) + 0.5 });
          t.textContent = v.fingers[s];
          svg.appendChild(t);
        }
      }
      if (note) {
        const t = svgEl('text', { class: 'lbl' + (note.label === 'R' ? ' root' : ''), x: x(s), y: H - 8 });
        t.textContent = state.labels === 'notes' ? note.note : note.label;
        svg.appendChild(t);
      }
    });
    return svg;
  }

  // A short plucked strum with the Web Audio API.
  let ctx = null;
  function strum(v) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { return; }
    const now = ctx.currentTime + 0.02;
    const master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    v.notes.forEach((n, i) => {
      if (!n) return;
      const t = now + i * 0.045;
      const freq = 440 * Math.pow(2, (n.midi - 69) / 12);
      const osc = ctx.createOscillator(), osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter(), g = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = freq;
      osc2.type = 'sawtooth'; osc2.frequency.value = freq * 1.002;
      const g2 = ctx.createGain(); g2.gain.value = 0.25;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 8, t);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.8);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      osc.connect(filter); osc2.connect(g2); g2.connect(filter);
      filter.connect(g); g.connect(master);
      osc.start(t); osc2.start(t); osc.stop(t + 2.3); osc2.stop(t + 2.3);
    });
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svgEl(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  const start = decodeURIComponent(location.hash.slice(1)) || 'Am7';
  input.value = start;
  show(start, false);
})();
