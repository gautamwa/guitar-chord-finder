(function () {
  'use strict';
  const C = window.Chords, S = window.Scales, I = window.Identify;
  const $ = s => document.querySelector(s);
  const form = $('#form'), input = $('#chord'), results = $('#results');
  const summary = $('#summary'), controls = $('#controls'), errorEl = $('#error');
  const scalesEl = $('#scales'), tabsEl = $('#tabs'), positionsEl = $('#positions'), tempo = $('#tempo');

  const EXAMPLES = ['Am7', 'Amaj7', 'C', 'G7', 'Dm', 'E', 'F#m7b5', 'Bb', 'Cadd9', 'Dsus4', 'E7#9', 'C/E'];
  const state = { data: null, showAll: false, labels: 'notes', list: [], idx: 0, tour: null };
  const neck = $('#neck'), neckScroll = $('#neckScroll');
  const nowPos = $('#nowPos'), nowCount = $('#nowCount'), tourBtn = $('#tour');
  const prevBtn = $('#prev'), nextBtn = $('#next');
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
  controls.querySelectorAll('.jump').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    document.getElementById(a.dataset.to).scrollIntoView({ block: 'start' });
  }));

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
      neck.hidden = true; stopTour();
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
    stopTour();
    state.list = state.showAll ? all.slice().sort((a, b) => (a.open ? 0 : a.minFret) - (b.open ? 0 : b.minFret)) : voicings;
    neck.hidden = false;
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
    select(0, false);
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
    const lab = el('span', 'where');
    lab.append(el('b', '', position(v)));
    meta.appendChild(lab);
    const play = el('button', 'play', '▶');
    play.type = 'button';
    play.setAttribute('aria-label', 'Play ' + chord.symbol + ', ' + position(v));
    play.addEventListener('click', e => { e.stopPropagation(); strum(v); });
    meta.appendChild(play);
    c.appendChild(meta);
    c.setAttribute('aria-label', `${chord.symbol}, ${position(v)}`);
    c.tabIndex = 0;
    c.voicing = v;
    const pick = () => {
      stopTour();
      select(state.list.indexOf(v), true);
      // On a phone the neck may be off screen; bring it back so the move shows.
      const r = neck.getBoundingClientRect();
      if ((r.top < 0 || r.bottom > window.innerHeight) && neck.scrollIntoView) neck.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    c.addEventListener('click', pick);
    c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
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

    const tab = tabDrawing(seq, scale.name, scale);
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

  // ---- Fretboards ----
  // 16 columns: column 0 is the space left of the nut (open and muted strings),
  // columns 1 to 15 are the frets. High e on top, low E at the bottom.
  const COLS = 16;
  const colPct = f => (f + 0.5) / COLS * 100;
  const rowPct = s => ((5 - s) + 0.5) / 6 * 100;

  function makeNeck(small) {
    const board = el('div', 'board' + (small ? ' small' : ''));
    const fb = el('div', 'fb');
    fb.appendChild(el('div', 'wood'));
    const put = (node, f, s) => { node.style.left = colPct(f) + '%'; if (s !== undefined) node.style.top = rowPct(s) + '%'; return node; };
    for (const f of [3, 5, 7, 9, 15]) { const d = put(el('div', 'inlay'), f); d.style.top = '50%'; fb.appendChild(d); }
    for (const t of ['25%', '75%']) { const d = put(el('div', 'inlay'), 12); d.style.top = t; fb.appendChild(d); }
    for (let k = 1; k <= 15; k++) {
      const w = el('div', 'fw' + (k === 1 ? ' nut' : ''));
      w.style.left = (k / COLS * 100) + '%';
      fb.appendChild(w);
    }
    C.STRING_NAMES.forEach((n, s) => {
      const line = el('div', 'st'); line.style.top = rowPct(s) + '%'; line.style.height = (1 + (5 - s) * 0.35) + 'px';
      fb.appendChild(line);
      const name = el('div', 'sn', n); name.style.top = rowPct(s) + '%'; fb.appendChild(name);
    });
    for (const f of [3, 5, 7, 9, 12, 15]) fb.appendChild(put(el('div', 'fm', String(f)), f));
    board.appendChild(fb);
    return { board, fb, put };
  }

  // Scroll a neck so frets lo..hi are in view on a narrow screen.
  function showFrets(scroller, board, lo, hi) {
    if (!(scroller.scrollWidth > scroller.clientWidth) || !scroller.scrollTo) return;
    const mid = (lo + hi) / 2;
    const px = 34 + (mid + 0.5) / COLS * (board.clientWidth - 38);
    scroller.scrollTo({ left: Math.max(0, px - scroller.clientWidth / 2), behavior: 'smooth' });
  }

  // The chord neck: one dot per string, which slides when the shape changes.
  const chordNeck = makeNeck(false);
  const fdots = [], bars = [];
  const hand = el('div', 'hand');
  chordNeck.fb.appendChild(hand);
  for (let i = 0; i < 2; i++) { const b = el('div', 'bar'); b.style.opacity = 0; chordNeck.fb.appendChild(b); bars.push(b); }
  for (let s = 0; s < 6; s++) {
    const d = chordNeck.put(el('div', 'fd muted'), 0, s);
    d.appendChild(el('span', 'nn', '×'));
    chordNeck.fb.appendChild(d); fdots.push(d);
  }
  neckScroll.appendChild(chordNeck.board);

  function drawNeck(v) {
    v.frets.forEach((f, s) => {
      const d = fdots[s], note = v.notes[s], label = d.firstChild;
      const inBar = f > 0 && v.barres.some(b => b.fret === f && s >= b.from && s <= b.to);
      const barEnd = inBar && v.barres.some(b => b.fret === f && s === b.from);
      const hide = inBar && !barEnd && note.label !== 'R';
      d.className = 'fd' + (f < 0 ? ' muted' : f === 0 ? ' open' : '') + (note && note.label === 'R' ? ' root' : '');
      d.style.left = colPct(Math.max(f, 0)) + '%';
      label.textContent = f < 0 ? '×' : f === 0 || hide ? '' : String(v.fingers[s]);
      d.style.opacity = hide ? 0 : 1;
      d.title = f < 0 ? C.STRING_NAMES[s] + ' string: not played' : C.STRING_NAMES[s] + ' string: ' + note.note + (f === 0 ? ' (open)' : '');
    });
    bars.forEach((b, i) => {
      const bar = v.barres[i];
      if (!bar) { b.style.opacity = 0; return; }
      const top = rowPct(bar.to), bot = rowPct(bar.from);
      b.style.left = colPct(bar.fret) + '%';
      b.style.top = `calc(${top}% - 13px)`;
      b.style.height = `calc(${bot - top}% + 26px)`;
      b.style.opacity = 1;
    });
    const fretted = v.frets.filter(f => f > 0);
    if (fretted.length) {
      const lo = Math.min(...fretted), hi = Math.max(lo + 3, Math.max(...fretted));
      hand.style.left = (lo / COLS * 100) + '%';
      hand.style.width = ((hi - lo + 1) / COLS * 100) + '%';
      hand.style.opacity = '';
      showFrets(neckScroll, chordNeck.board, lo, hi);
    } else {
      hand.style.opacity = 0;
      showFrets(neckScroll, chordNeck.board, 0, 3);
    }
  }

  function select(i, sound) {
    if (!state.list.length || i < 0) return;
    state.idx = Math.min(i, state.list.length - 1);
    const v = state.list[state.idx];
    drawNeck(v);
    nowPos.textContent = position(v);
    nowCount.textContent = `shape ${state.idx + 1} of ${state.list.length}`;
    prevBtn.disabled = state.idx === 0;
    nextBtn.disabled = state.idx === state.list.length - 1;
    results.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.voicing === v));
    if (sound) strum(v);
  }

  function stopTour() {
    if (state.tour) { clearInterval(state.tour); state.tour = null; }
    tourBtn.textContent = '▶ Move up the neck';
  }
  tourBtn.addEventListener('click', () => {
    if (state.tour) { stopTour(); return; }
    select(0, true);
    tourBtn.textContent = '■ Stop';
    state.tour = setInterval(() => {
      if (state.idx >= state.list.length - 1) { stopTour(); return; }
      select(state.idx + 1, true);
    }, 1800);
  });
  prevBtn.addEventListener('click', () => { stopTour(); select(state.idx - 1, true); });
  nextBtn.addEventListener('click', () => { stopTour(); select(state.idx + 1, true); });

  // A scale on the whole neck: a dot for every note of the run, and a moving
  // dot that slides from note to note while it plays.
  function tabDrawing(seq, name, scale) {
    const added = new Set(scale.tones.filter(t => !t.inChord).map(t => t.label));
    const n = makeNeck(true);
    const scroller = el('div', 'neck-scroll');
    scroller.appendChild(n.board);
    scroller.setAttribute('role', 'img');
    scroller.setAttribute('aria-label', name + ' on the fretboard: ' + seq.map(x => x.note).join(' '));
    const spots = new Map();
    seq.forEach(x => {
      const key = x.string + ':' + x.fret;
      if (spots.has(key)) return;
      const d = n.put(el('div', 'sd' + (x.label === 'R' ? ' root' : added.has(x.label) ? ' added' : '')), x.fret, x.string);
      d.textContent = x.note;
      n.fb.appendChild(d);
      spots.set(key, d);
    });
    const marks = seq.map(x => spots.get(x.string + ':' + x.fret));
    const mover = el('div', 'mover');
    n.fb.appendChild(mover);
    const frets = seq.map(x => x.fret);
    const lo = Math.min(...frets), hi = Math.max(...frets);
    requestAnimationFrame(() => showFrets(scroller, n.board, lo, hi));

    let lit = null;
    const light = g => {
      if (g === lit) return;
      if (lit) lit.classList.remove('on');
      if (g) g.classList.add('on');
      lit = g;
    };
    return {
      svg: scroller,
      // Put the moving dot on note i, part of the way (0 to 1) to the next one.
      moveCursor(i, part) {
        const a = seq[i], b = seq[Math.min(i + 1, seq.length - 1)];
        const ease = part < 0.6 ? 0 : (part - 0.6) / 0.4; // rest on the note, then slide
        mover.style.display = 'block';
        mover.style.left = (colPct(a.fret) + (colPct(b.fret) - colPct(a.fret)) * ease) + '%';
        mover.style.top = (rowPct(a.string) + (rowPct(b.string) - rowPct(a.string)) * ease) + '%';
        light(marks[i]);
      },
      hideCursor() { mover.style.display = 'none'; light(null); },
    };
  }

  // ---- Name the notes picked on the neck ----

  const picked = [-1, -1, -1, -1, -1, -1]; // low E first, -1 not played, 0 open
  const pickNeck = makeNeck(false), verdict = $('#verdict');
  const pickPlay = $('#pickPlay'), pickClear = $('#pickClear');
  const cells = C.STRING_NAMES.map(() => []);
  const plainNote = (s, f) => I.PLAIN[(C.TUNING[s] + f) % 12];

  pickNeck.board.classList.add('pick');
  pickNeck.board.setAttribute('role', 'group');
  pickNeck.board.setAttribute('aria-label', 'Fretboard, pick up to one note on each string. Arrow keys move, Enter picks.');
  for (let s = 5; s >= 0; s--) {
    for (let f = 0; f < COLS; f++) {
      const b = pickNeck.put(el('button', 'cell' + (f === 0 ? ' open' : '')), f, s);
      b.type = 'button';
      b.tabIndex = s === 5 && f === 0 ? 0 : -1;
      b.dataset.s = s; b.dataset.f = f;
      b.appendChild(el('span', 'pd'));
      cells[s][f] = b;
      pickNeck.fb.appendChild(b);
    }
  }
  $('#pickScroll').appendChild(pickNeck.board);

  function focusCell(b, move) {
    pickNeck.fb.querySelectorAll('.cell[tabindex="0"]').forEach(x => { x.tabIndex = -1; });
    b.tabIndex = 0;
    if (move) b.focus();
  }
  pickNeck.board.addEventListener('click', e => {
    const b = e.target.closest('.cell');
    if (!b) return;
    const s = Number(b.dataset.s), f = Number(b.dataset.f);
    picked[s] = picked[s] === f ? -1 : f;
    focusCell(b, false);
    drawPicked();
  });
  pickNeck.board.addEventListener('keydown', e => {
    const b = e.target.closest('.cell');
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
    if (!b || !step) return;
    e.preventDefault();
    const s = Number(b.dataset.s) + step[0], f = Number(b.dataset.f) + step[1];
    if (cells[s] && cells[s][f]) focusCell(cells[s][f], true);
  });
  pickClear.addEventListener('click', () => { picked.fill(-1); drawPicked(); });
  pickPlay.addEventListener('click', () => {
    strum({ notes: picked.map((f, s) => (f < 0 ? null : { midi: C.TUNING[s] + f })) });
  });

  const stringName = s => (s === 0 ? 'low E' : s === 5 ? 'high e' : C.STRING_NAMES[s]) + ' string';

  function drawPicked() {
    const r = I.identify(picked);
    const spelled = new Map(r.chord ? r.chord.tones.map(t => [t.pc, t]) : []);
    cells.forEach((row, s) => row.forEach((b, f) => {
      const on = picked[s] === f, tone = on && spelled.get((C.TUNING[s] + f) % 12);
      const note = tone ? tone.note : plainNote(s, f);
      b.classList.toggle('on', on);
      b.classList.toggle('root', !!tone && tone.label === 'R');
      b.classList.toggle('off', f === 0 && picked[s] < 0);
      b.firstChild.textContent = note;
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', `${stringName(s)}, ${f === 0 ? 'open' : 'fret ' + f}, ${note}`);
    }));
    pickPlay.disabled = pickClear.disabled = r.count === 0;
    showVerdict(r);
  }

  function showVerdict(r) {
    const list = r.notes.map(n => n.note);
    const chips = tones => {
      const box = el('div', 'tones');
      tones.forEach(t => {
        const span = el('span', 'tone' + (t.label === 'R' ? ' root' : ''), t.note);
        if (t.label) span.appendChild(el('small', '', t.label));
        box.appendChild(span);
      });
      return box;
    };
    // One small change that would make a chord of it.
    const hint = near => {
      if (!near) return null;
      return el('p', 'also', near.add
        ? `Add ${near.add} and it becomes ${near.chord.symbol}.`
        : `Leave out the ${stringName(near.drop)} and it becomes ${near.chord.symbol}.`);
    };
    const parts = [];
    if (r.kind === 'empty') {
      parts.push(el('p', 'say', 'No notes picked yet.'));
    } else if (r.kind === 'single') {
      parts.push(el('p', 'say', r.count > 1 ? `That is only ${list[0]}, in more than one place. A chord needs other notes with it.`
        : `That is one note, ${list[0]}. Pick a few more.`));
    } else if (r.kind === 'interval') {
      parts.push(el('p', 'say', `Not a full chord yet. ${list[0]} and ${list[1]} are a ${r.interval} apart.`), hint(r.near));
    } else if (r.kind === 'none') {
      parts.push(el('p', 'say no', 'No, these notes don\'t make a chord with a common name.'), chips(r.notes), hint(r.near));
    } else {
      const c = r.chord;
      const head = el('div', 'found');
      head.append(el('span', 'yes', 'Yes, this is '), el('b', 'name', c.symbol),
        el('span', 'quality', cap(c.root + ' ' + c.qualityName) + (c.bass ? ', ' + c.bass + ' in the bass' : '')));
      parts.push(head, chips(c.tones));
      const gone = c.missing.map(t => `the ${t.label}th (${t.note})`);
      if (gone.length) parts.push(el('p', 'also', `Without ${gone.join(' and ')}, which players often leave out.`));
      if (r.others.length) parts.push(el('p', 'also', 'The same notes can also be called ' + r.others.map(o => o.symbol).join(' or ') + '.'));
    }
    verdict.replaceChildren(...parts.filter(Boolean));
  }

  drawPicked();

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
