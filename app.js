(function () {
  'use strict';
  const C = window.Chords, S = window.Scales;
  const $ = s => document.querySelector(s);
  const form = $('#form'), input = $('#chord'), results = $('#results');
  const summary = $('#summary'), controls = $('#controls'), errorEl = $('#error');
  const scalesEl = $('#scales'), tabsEl = $('#tabs'), positionsEl = $('#positions'), tempo = $('#tempo');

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

  // The address after # holds the chord, so jump by scrolling and leave it alone.
  $('#jump').addEventListener('click', e => { e.preventDefault(); scalesEl.scrollIntoView({ block: 'start' }); });

  tempo.addEventListener('input', showTempo);

  positionsEl.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.fret = Number(b.dataset.fret);
    renderScales();
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) stopRun(); });

  window.addEventListener('hashchange', () => {
    const name = decodeURIComponent(location.hash.slice(1));
    if (name && (!state.data || name !== state.data.chord.input)) { input.value = name; show(name, false); }
  });

  function show(name, updateHash) {
    name = (name || '').trim();
    if (!name) return;
    const data = C.voicingsFor(name);
    stopRun();
    if (!data) {
      state.data = null;
      scalesEl.hidden = true;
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
    state.positions = S.positionsFor(data.chord, data.voicings);
    state.fret = state.positions.find(p => p.main).fret;
    render();
    renderScales();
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

  function position(v) { return fretName(v.open ? 0 : v.minFret); }

  function fretName(n) {
    if (n === 0) return 'Open';
    const suf = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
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

  // ---- Scales to play over the chord, as tab ----

  const TAB = { left: 26, right: 12, top: 14, line: 15, width: 360, perRow: 17 };

  function renderScales() {
    stopRun();
    const { chord } = state.data;
    scalesEl.hidden = false;
    $('#scales-title').textContent = 'Scales to play over ' + chord.symbol;

    positionsEl.innerHTML = '';
    state.positions.forEach(p => {
      const b = el('button', '', fretName(p.fret));
      b.type = 'button'; b.dataset.fret = p.fret;
      b.setAttribute('aria-pressed', String(p.fret === state.fret));
      positionsEl.appendChild(b);
    });

    tabsEl.innerHTML = '';
    S.scalesFor(chord).forEach(scale => tabsEl.appendChild(scaleCard(scale)));
  }

  function scaleCard(scale) {
    const seq = S.run(scale, state.fret);
    const card = el('article', 'scale');
    const head = el('div', 'head');
    const play = el('button', 'run');
    play.type = 'button';
    head.append(el('h3', '', cap(scale.name)), play);

    const tones = el('div', 'tones');
    scale.tones.forEach(t => {
      const span = el('span', 'tone' + (t.label === 'R' ? ' root' : t.inChord ? '' : ' added'));
      span.append(t.note, el('small', '', t.label));
      tones.appendChild(span);
    });

    const tab = tabDrawing(seq, scale.name);
    const setPlaying = on => {
      play.textContent = on ? '■ Stop' : '▶ Play';
      play.setAttribute('aria-label', (on ? 'Stop ' : 'Play ') + scale.name);
      card.classList.toggle('playing', on);
      if (!on) tab.hideCursor();
    };
    setPlaying(false);
    play.addEventListener('click', () => {
      const wasPlaying = card.classList.contains('playing');
      stopRun();
      if (!wasPlaying) startRun(seq, tab, setPlaying);
    });

    card.append(head, tones, tab.svg);
    return card;
  }

  // Six lines, high e on top, a fret number for each note, wrapped into even rows.
  function tabDrawing(seq, name) {
    const rows = Math.ceil(seq.length / TAB.perRow), cols = Math.ceil(seq.length / rows);
    const rowH = TAB.line * 5 + 30;
    const step = (TAB.width - TAB.left - TAB.right) / cols;
    const at = i => ({ x: TAB.left + (i % cols + 0.5) * step, row: Math.floor(i / cols) });
    const y = (row, string) => TAB.top + row * rowH + (5 - string) * TAB.line;

    const svg = svgEl('svg', { class: 'tab', viewBox: `0 0 ${TAB.width} ${rows * rowH}`, role: 'img' });
    svg.setAttribute('aria-label', name + ' in tab, string and fret: ' + seq.map(n => C.STRING_NAMES[n.string] + n.fret).join(' '));
    const cursor = svgEl('rect', { class: 'cursor', width: 18, height: TAB.line * 5 + 20, rx: 6, x: -9, y: -10, visibility: 'hidden' });

    for (let r = 0; r < rows; r++) {
      const end = TAB.width - TAB.right;
      for (let s = 0; s < 6; s++) {
        svg.appendChild(svgEl('line', { class: 'str', x1: TAB.left, x2: end, y1: y(r, s), y2: y(r, s) }));
        const t = svgEl('text', { class: 'name', x: 10, y: y(r, s) });
        t.textContent = C.STRING_NAMES[s];
        svg.appendChild(t);
      }
      [TAB.left, end].forEach(x => svg.appendChild(svgEl('line', { class: 'bar', x1: x, x2: x, y1: y(r, 5), y2: y(r, 0) })));
    }
    svg.appendChild(cursor);
    const marks = seq.map((n, i) => {
      const p = at(i), g = svgEl('g', { class: 'note' + (n.label === 'R' ? ' root' : '') });
      const w = n.fret > 9 ? 16 : 11;
      g.appendChild(svgEl('rect', { x: p.x - w / 2, y: y(p.row, n.string) - 7, width: w, height: 14, rx: 3 }));
      const t = svgEl('text', { x: p.x, y: y(p.row, n.string) + 0.5 });
      t.textContent = n.fret;
      g.appendChild(t);
      svg.appendChild(g);
      return g;
    });

    let lit = null;
    const light = g => {
      if (g === lit) return;
      if (lit) lit.classList.remove('on');
      if (g) g.classList.add('on');
      lit = g;
    };
    return {
      svg,
      // Put the cursor on note i, part of the way (0 to 1) to the next one.
      moveCursor(i, part) {
        const p = at(i);
        cursor.setAttribute('visibility', 'visible');
        cursor.setAttribute('transform', `translate(${(p.x + part * step).toFixed(2)} ${y(p.row, 5)})`);
        light(marks[i]);
      },
      hideCursor() { cursor.setAttribute('visibility', 'hidden'); light(null); },
    };
  }

  function showTempo() { $('#bpm').textContent = tempo.value + ' BPM'; }

  // ---- Sound, with the Web Audio API ----

  let ctx = null;
  function audio() {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }

  function output(volume) {
    const g = ctx.createGain();
    g.gain.value = volume;
    g.connect(ctx.destination);
    return g;
  }

  // One plucked string.
  function pluck(midi, t, out) {
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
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
    filter.connect(g); g.connect(out);
    osc.start(t); osc2.start(t); osc.stop(t + 2.3); osc2.stop(t + 2.3);
    return g;
  }

  // A short strum of a whole shape.
  function strum(v) {
    if (!audio()) return;
    stopRun();
    const now = ctx.currentTime + 0.02, out = output(0.22);
    v.notes.forEach((n, i) => { if (n) pluck(n.midi, now + i * 0.045, out); });
  }

  /*
   * Play a run note by note, two notes to a beat. Notes are handed to the audio
   * clock just ahead of time, so the speed slider works while it plays, and the
   * cursor reads that same clock, so it stays with the sound.
   */
  let playing = null;
  function startRun(seq, tab, onChange) {
    if (!audio()) return;
    const me = playing = { onChange, out: output(0.4), times: [], timer: 0, frame: 0 };
    const gap = () => 30 / Number(tempo.value);
    let next = ctx.currentTime + 0.1, last = null, shown = 0;

    const feed = () => {
      while (me.times.length < seq.length && next < ctx.currentTime + 0.12) {
        // Each new note damps the one before it, as on a real string.
        if (last) last.gain.setTargetAtTime(0.0001, next, 0.05);
        last = pluck(seq[me.times.length].midi, next, me.out);
        me.times.push(next);
        next += gap();
      }
    };
    const draw = () => {
      const now = ctx.currentTime;
      while (shown + 1 < me.times.length && me.times[shown + 1] <= now) shown++;
      const from = me.times[shown], to = shown + 1 < me.times.length ? me.times[shown + 1] : from + gap();
      if (shown === seq.length - 1 && now > from + Math.max(gap(), 0.9)) { stopRun(); return; }
      const part = shown === seq.length - 1 ? 0 : Math.min(1, Math.max(0, (now - from) / (to - from)));
      tab.moveCursor(shown, part);
      me.frame = requestAnimationFrame(draw);
    };
    onChange(true);
    feed();
    me.timer = setInterval(feed, 25);
    draw();
  }

  function stopRun() {
    if (!playing) return;
    const p = playing;
    playing = null;
    clearInterval(p.timer);
    cancelAnimationFrame(p.frame);
    p.out.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    setTimeout(() => p.out.disconnect(), 300);
    p.onChange(false);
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

  showTempo();
  const start = decodeURIComponent(location.hash.slice(1)) || 'Am7';
  input.value = start;
  show(start, false);
})();
