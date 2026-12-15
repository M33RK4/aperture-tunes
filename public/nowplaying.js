// now playing: panels you arrange yourself. [ LAYOUT ] in the title bar (or right-clicking a panel) adds, swaps,
// removes and resizes them, and has a few ready-made layouts. the panels: the album art (with the hidden record),
// the oscilloscope, the aperture, the cassette deck, the song's info, the lyrics and what's up next. each one can be
// on the screen once, next to or on top of the others, any size, and they all grow with the window
const NP = { raf: 0, last: 0, disc: 0, reelL: 0, reelR: 0, vuL: 0, vuR: 0, blades: null, cone: 0, shown: null, edit: false, layout: null, has: new Set(), scrubbing: false };

function ago(ms) {
  if (!ms) return 'NEVER';
  const days = Math.floor((Date.now() - ms) / 86400000);
  const sameDay = new Date(ms).toDateString() === new Date().toDateString();
  if (sameDay) return 'TODAY';
  if (days <= 1) return 'YESTERDAY';
  if (days < 30) return `${days} DAYS AGO`;
  return new Date(ms).toLocaleDateString();
}

const npLine = (s) => [s.album || 'Unknown Album', s.year, s.genre].filter(Boolean).join(' // ');
function npInfo(s) {
  const o = order();
  const pos = o.indexOf(P.cur) + 1;
  const pi = playInfo(s.path);
  const quality = [s.bitrate && `${s.bitrate} KBPS`, s.sampleRate && `${+(s.sampleRate / 1000).toFixed(1)} KHZ`].filter(Boolean).join(' // ') || '--';
  return `<div class="k">NOW PLAYING${pos ? ` // TRACK ${pos} OF ${o.length}` : ''}${P.shuffle ? ' // SHUFFLE' : ''}</div>
    <div class="big" title="${esc(songTitle(s))}">${esc(songTitle(s))}</div><div class="mid">${esc(s.artist || 'Unknown Artist')}</div>
    <div class="dim al">${esc(npLine(s))}</div>
    <div class="spec"><div><span>FORMAT</span>${esc(s.ext || '--')}${s.lossless ? ' // LOSSLESS' : ''}</div><div><span>QUALITY</span>${quality}</div>
      <div><span>PLAYED</span>${plural(pi.n, 'TIME').toUpperCase()}</div><div><span>LAST PLAYED</span>${ago(pi.last)}</div></div>`;
}
// as many as could ever fit, the panel cuts off the rest
const UP_ROWS = 40;
function npUpNext(n = UP_ROWS) {
  const next = upNext(n);
  const o = order();
  const at = o.indexOf(P.cur);
  return `<div class="upnext"><div class="k">UP NEXT</div>${next.map((it, i) => {
    const s = libSong(it.path) || fallbackSong(it.path);
    return `<div class="row" data-u="${it.u}" title="Double-click to play"><span class="n">${at + i + 2}</span><span class="t">${esc(songTitle(s))}</span><span class="dim">${fmtTime(s.duration)}</span></div>`;
  }).join('') || `<div class="row dim">${P.repeat === 'all' ? 'Back to the start of the queue.' : 'Nothing after this one.'}</div>`}</div>`;
}

// ---- the layout ----
// a panel is { p: 'art' }, a split is { d: 'row' | 'col', k: [what's in it], s: [how big each one is] }. any panel
// can go on any side of any other one, or along a whole edge of the screen, and every line between two of them can be
// dragged to give one more room and the other less
const NP_KINDS = { art: 'ALBUM ART', scope: 'OSCILLOSCOPE', aperture: 'APERTURE', cassette: 'CASSETTE', info: 'SONG INFO', lyrics: 'LYRICS', next: 'UP NEXT' };
const NP_TEXT = new Set(['info', 'lyrics', 'next']);
const npP = (p) => ({ p });
const npS = (d, k, s) => ({ d, k, s: s || k.map(() => 1) });
// the four displays there always were (with UP NEXT or the lyrics under the song), laid out the way they always
// were. these are always in READY-MADE
const NP_CLASSICS = [['art', 'ALBUM ART'], ['scope', 'OSCILLOSCOPE'], ['aperture', 'APERTURE'], ['cassette', 'CASSETTE']];
const npClassic = (vis, side) => (vis === 'scope' || vis === 'cassette'
  ? npS('col', [npP(vis), npS('row', [npP('info'), npP(side)])], [1, 0.9])
  : npS('row', [npP(vis), npS('col', [npP('info'), npP(side)], [0.55, 1])], [1.25, 1]));
// a few more to start from. these can be thrown away (and brought back)
const NP_PRESETS = [
  ['mix-scope', 'ART + OSCILLOSCOPE + LYRICS', npS('row', [npS('col', [npP('art'), npP('info')], [1, 0.5]), npS('col', [npP('scope'), npP('next')], [1, 0.8]), npP('lyrics')], [1, 1.15, 0.9])],
  ['mix-cassette', 'CASSETTE + ART + LYRICS', npS('col', [npP('cassette'), npS('row', [npP('art'), npP('info'), npP('lyrics')], [0.8, 1, 1])], [0.8, 1])],
];
// what the old NOW PLAYING DISPLAY / UNDER THE SONG options were set to becomes the first layout
function npStartLayout() {
  const side = profile.npUnder === 'lyrics' ? 'lyrics' : 'next';
  const vis = ['scope', 'aperture', 'cassette'].includes(profile.npMode) ? profile.npMode : 'art';
  return npClassic(vis, side);
}
const npClone = (n) => JSON.parse(JSON.stringify(n));
const npPathOf = (s) => (s ? String(s).split('.').map(Number) : []);
function npAt(root, path) { let n = root; for (const i of path) n = n.k[i]; return n; }
function npKinds(n, out = []) { if (n.p) out.push(n.p); else n.k.forEach((k) => npKinds(k, out)); return out; }
function npFind(n, p, path = []) {
  if (n.p) return n.p === p ? path : null;
  for (let i = 0; i < n.k.length; i++) { const r = npFind(n.k[i], p, [...path, i]); if (r) return r; }
  return null;
}
// a saved layout that doesn't make sense (edited by hand, an older version) isn't used
function npValid(n, seen = new Set()) {
  if (!n || typeof n !== 'object') return false;
  if (n.p) { if (!NP_KINDS[n.p] || seen.has(n.p)) return false; seen.add(n.p); return true; }
  return (n.d === 'row' || n.d === 'col') && Array.isArray(n.k) && n.k.length > 1 && Array.isArray(n.s) && n.s.length === n.k.length
    && n.s.every((x) => x > 0) && n.k.every((k) => npValid(k, seen));
}
// a split inside a split going the same way is just more of the same split, and a split of one is just that one.
// the sizes always add up to how many there are: sizes that add up to less than one only fill that much of the room
// (that's what left a gap after a panel was taken out)
function npTidy(n) {
  if (n.p) return n;
  const k = [], s = [];
  n.k.forEach((c, i) => {
    c = npTidy(c);
    if (!c.p && c.d === n.d) {
      const sum = c.s.reduce((a, b) => a + b, 0);
      c.k.forEach((cc, j) => { k.push(cc); s.push((n.s[i] * c.s[j]) / sum); });
    } else { k.push(c); s.push(n.s[i]); }
  });
  if (k.length === 1) return k[0];
  const sum = s.reduce((a, b) => a + b, 0);
  return { d: n.d, k, s: s.map((x) => (x * k.length) / sum) };
}
// the same arrangement, give or take a rounding error in the sizes
function npEq(a, b) {
  if (a.p || b.p) return a.p === b.p;
  return a.d === b.d && a.k.length === b.k.length && a.k.every((c, i) => Math.abs(a.s[i] - b.s[i]) < 1e-3 && npEq(c, b.k[i]));
}
// every change goes through here: the panels slide over to where they end up
function npSave(root) {
  const before = npRects();
  NP.layout = npTidy(root);
  saveProfile({ npLayout: NP.layout });
  renderNp();
  npSlide(before);
}
const npUnused = () => Object.keys(NP_KINDS).filter((k) => !npKinds(NP.layout).includes(k));
// show another kind in this panel. if that one's somewhere else already, the two swap places
function npSetKind(p, kind) {
  const root = npClone(NP.layout), node = npAt(root, npFind(root, p));
  const other = npFind(root, kind);
  if (other) npAt(root, other).p = node.p;
  node.p = kind;
  npSave(root);
}
// take a panel out (the rest close up around the gap). the last panel stays
function npTake(root, p) {
  const at = npFind(root, p);
  if (!at || !at.length) return root;
  const parent = npAt(root, at.slice(0, -1)), i = at.at(-1);
  parent.k.splice(i, 1);
  parent.s.splice(i, 1);
  return npTidy(root);
}
function npRemove(p) {
  if (npKinds(NP.layout).length < 2) return toast('> THE LAST PANEL STAYS.');
  npSave(npTake(npClone(NP.layout), p));
}
// put a panel (one that's already on the screen, or a new one) on a side of another panel, or along a whole edge of
// the screen (target 'all'), or in the middle of another one (they swap, or a new one takes its place)
function npPut(p, target, side) {
  let root = npClone(NP.layout);
  const placed = npFind(root, p);
  if (side === 'center') {
    if (target === p) return;
    if (!placed) return npSetKind(target, p);
    const a = npAt(root, placed), b = npAt(root, npFind(root, target));
    [a.p, b.p] = [b.p, a.p];
    return npSave(root);
  }
  if (placed) {
    if (target === p || npKinds(root).length < 2) return;
    root = npTake(root, p);
  }
  const d = side === 'left' || side === 'right' ? 'row' : 'col', after = side === 'right' || side === 'bottom';
  const pair = (node, share) => npS(d, after ? [node, npP(p)] : [npP(p), node], after ? [1 - share, share] : [share, 1 - share]);
  if (target === 'all') return npSave(pair(root, 0.28));
  const at = npFind(root, target), node = npAt(root, at);
  if (!at.length) return npSave(pair(node, 0.5));
  const parent = npAt(root, at.slice(0, -1)), i = at.at(-1);
  if (parent.d === d) {
    // the panel it went next to gives it half its room
    const half = parent.s[i] / 2;
    parent.s[i] = half;
    parent.k.splice(after ? i + 1 : i, 0, npP(p));
    parent.s.splice(after ? i + 1 : i, 0, half);
  } else parent.k[i] = pair(node, 0.5);
  npSave(root);
}

// ---- drawing it ----
// the lines between the panels: a faint dashed one next to text, nothing between pictures. all of them can be
// dragged to resize (double-click one to share the room evenly)
function npTree(n, path, s) {
  if (n.p) return npPanel(n.p, path, s);
  return `<div class="npsplit ${n.d}">${n.k.map((c, i) => {
    const sub = path === '' ? `${i}` : `${path}.${i}`;
    const line = i && (NP_TEXT.has(c.p) || NP_TEXT.has(n.k[i - 1].p));
    const div = i ? `<div class="npdiv${line ? ' line' : ''}" data-path="${path}" data-i="${i}" title="Drag to resize // double-click to share the room evenly"></div>` : '';
    return `${div}<div class="npcell" style="flex:${n.s[i]} 1 0px">${npTree(c, sub, s)}</div>`;
  }).join('')}</div>`;
}
function npPanel(p, path, s) {
  let inner = '';
  if (p === 'art') {
    // one click on the cover slides the record out, another puts it back. the shine turns with the record, it's
    // what makes the spinning visible. drag the record round to wind through the song
    inner = `<div class="vinylbox ${profile.vinyl ? 'out' : ''}" id="vinyl">
      <div class="disc" title="Turn it to wind through the song"><div class="platter" id="platter" style="transform:rotate(${NP.disc.toFixed(1)}deg)"><div class="shine"></div><div class="label"><div class="logo"></div></div></div></div>
      ${artImg(s, 'cover')}</div>`;
  } else if (p === 'scope') inner = '<canvas id="visCanvas"></canvas>';
  else if (p === 'aperture') inner = bladesSvg();
  else if (p === 'cassette') inner = cassetteSvg(s);
  else if (p === 'info') inner = `<div class="npinfo">${npInfo(s)}</div>`;
  else if (p === 'lyrics') inner = `<div class="npside lyrside">${lyricsHtml()}</div>`;
  else if (p === 'next') inner = npUpNext();
  // LAYOUT: a slim bar on top with its name (a menu, to show something else there) and a ✕. the whole panel can be
  // grabbed and dropped on any side of another one
  const bar = NP.edit ? `<div class="nphead"><span class="npgrip">::</span><button class="npk" data-act="kind" title="Show something else here">${NP_KINDS[p]} &#9662;</button><button class="npx" data-act="del" title="Take this panel away">&#10005;</button></div>` : '';
  return `<div class="npp npp-${p}" data-p="${p}" data-path="${path}">${inner}${bar}</div>`;
}
function renderNp(typed = false) {
  if (!NP.layout) initNowPlaying();
  const s = currentSong();
  const body = $('#npBody');
  npTitle();
  if (!s) {
    body.innerHTML = '<div class="empty big">&gt; Nothing playing. Pick something in the <button class="cmd hot" id="npGoLib">[ LIBRARY ]</button></div>';
    $('#npGoLib').addEventListener('click', () => showView('lib'));
    NP.shown = null;
    NP.has = new Set();
    stopVis();
    return;
  }
  // what the title lines said before, so a new song can type itself in over them
  const before = NP.shown;
  body.innerHTML = `<div class="nplay${NP.edit ? ' editing' : ''}">${npTree(NP.layout, '', s)}${NP.edit ? '<div class="nphint">DRAG A PANEL ONTO ANY SIDE OF ANOTHER, OR ALONG AN EDGE OF THE SCREEN // DROP IT IN THE MIDDLE OF ONE TO SWAP THEM // DRAG THE LINES TO RESIZE</div>' : ''}</div>`;
  NP.has = new Set(npKinds(NP.layout));
  npFitDeck();
  const now = { path: s.path, big: songTitle(s), mid: s.artist || 'Unknown Artist', al: npLine(s) };
  for (const k of ['big', 'mid', 'al']) {
    const el = $(`#npBody .npinfo .${k}`);
    if (!el) continue;
    if (typed && before && before.path !== s.path) {
      el.textContent = before[k];
      el.dataset.txt = before[k];
    } else {
      el.dataset.txt = now[k];
    }
    typeText(el, now[k]);
  }
  NP.shown = now;
  startVis();
}
// the title bar: in LAYOUT, the panels that aren't on the screen sit there to be dragged in (or clicked, then they
// go along the right edge)
function npTitle() {
  $('#npLayout').textContent = NP.edit ? '[ DONE ]' : '[ LAYOUT ]';
  $('#npLayout').classList.toggle('on', NP.edit);
  $('#npPresets').hidden = !NP.edit;
  $('#npTray').innerHTML = NP.edit ? npUnused().map((k) => `<button class="tab nptray" data-add="${k}" title="Drag it onto the screen (or click: it goes along the right edge)">+ ${NP_KINDS[k]}</button>`).join('') : '';
}
function npEdit(on) {
  NP.edit = on;
  if (view !== 'np') showView('np'); else { const b = npRects(); renderNp(); npSlide(b); }
}
// READY-MADE: the four classic displays (click one for UP NEXT under the song, or pick the lyrics from its little
// menu), the extra ones (✕ throws one away), the ones you saved yourself (✕ deletes one), and saving what's on the
// screen now. ● is the one on the screen
const npSaved = () => (Array.isArray(profile.npSaved) ? profile.npSaved : []).filter((m) => m && typeof m.name === 'string' && npValid(m.l));
function npPresetItems() {
  const mark = (l) => (npEq(npTidy(npClone(l)), NP.layout) ? '● ' : '');
  const use = (l) => npSave(npClone(l));
  const hidden = new Set(profile.npHidden || []);
  const extra = NP_PRESETS.filter(([id]) => !hidden.has(id));
  const mine = npSaved();
  return [
    ...NP_CLASSICS.map(([vis, label]) => {
      const next = npClassic(vis, 'next'), lyr = npClassic(vis, 'lyrics');
      return { label: `${mark(next) || mark(lyr)}${label}`, act: () => use(next), sub: () => [
        { label: `${mark(next)}WITH UP NEXT`, act: () => use(next) },
        { label: `${mark(lyr)}WITH THE LYRICS`, act: () => use(lyr) },
      ] };
    }),
    ...(extra.length ? ['-'] : []),
    ...extra.map(([id, label, l]) => ({ label: `${mark(l)}${label}`, act: () => use(l), del: () => npHidePreset(id), keep: true, delTip: 'Throw this one away (BRING BACK THE READY-MADE ONES puts it back)' })),
    ...(mine.length ? ['-'] : []),
    ...mine.map((m) => ({ label: `${mark(m.l)}${m.name}`, act: () => use(m.l), del: () => npDeleteSaved(m.name), delTip: 'Delete this layout' })),
    '-',
    { label: 'SAVE THIS LAYOUT...', act: npSaveAs },
    ...(hidden.size ? [{ label: 'BRING BACK THE READY-MADE ONES', act: () => { saveProfile({ npHidden: [] }); toast('> THE READY-MADE LAYOUTS ARE BACK.'); } }] : []),
  ];
}
function npHidePreset(id) {
  saveProfile({ npHidden: [...new Set([...(profile.npHidden || []), id])] });
}
async function npDeleteSaved(name) {
  if (!(await ask({ title: 'DELETE LAYOUT', text: `Delete the layout "${name}"?`, ok: '[ DELETE ]' }))) return;
  saveProfile({ npSaved: npSaved().filter((m) => m.name !== name) });
  toast(`> DELETED "${name}".`);
}
async function npSaveAs() {
  const mine = npSaved();
  const typed = await ask({ title: 'SAVE THIS LAYOUT', text: 'Give it a name. It goes in READY-MADE (and the right-click menu) with the others.', input: true, value: `MY LAYOUT ${mine.length + 1}`, ok: '[ SAVE ]' });
  if (!typed) return;
  const name = typed.slice(0, 40), i = mine.findIndex((m) => m.name.toLowerCase() === name.toLowerCase());
  if (i >= 0 && !(await ask({ title: 'SAVE THIS LAYOUT', text: `There's already a layout called "${mine[i].name}". Put this one in its place?`, ok: '[ REPLACE ]' }))) return;
  const next = [...mine], item = { name: i >= 0 ? mine[i].name : name, l: npClone(NP.layout) };
  if (i >= 0) next[i] = item; else next.push(item);
  saveProfile({ npSaved: next });
  toast(i >= 0 ? `> "${item.name}" REPLACED.` : `> SAVED AS "${item.name}".`);
}
$('#npLayout').addEventListener('click', () => npEdit(!NP.edit));
$('#npPresets').addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu(r.left, r.bottom + 2, 'READY-MADE LAYOUTS', npPresetItems()); });
$('#npTray').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-add]');
  if (b && e.button === 0) npDrag(e, b.dataset.add, true);
});

// the right-click menu on a panel: the same things, without going into LAYOUT
const NP_SIDES = [['left', 'TO THE LEFT'], ['right', 'TO THE RIGHT'], ['top', 'ABOVE'], ['bottom', 'BELOW']];
function npKindItems(p) {
  return Object.entries(NP_KINDS).map(([k, label]) => ({ label: `${k === p ? '● ' : ''}${label}`, hint: k !== p && NP.has.has(k) ? 'SWAP' : '', act: () => k !== p && npSetKind(p, k) }));
}
function npPanelMenu(el) {
  const { p } = el.dataset;
  const u = npUnused();
  return {
    title: `NOW PLAYING // ${NP_KINDS[p]}`,
    items: [
      { label: 'SHOW HERE INSTEAD', sub: () => npKindItems(p) },
      { label: 'ADD A PANEL', sub: () => (u.length ? u.map((k) => ({ label: NP_KINDS[k], sub: () => NP_SIDES.map(([side, l]) => ({ label: l, act: () => npPut(k, p, side) })) })) : [{ label: 'EVERYTHING IS ON THE SCREEN' }]) },
      { label: 'MOVE IT', sub: () => [
        ...NP_SIDES.map(([side]) => ({ label: `ALONG THE ${{ left: 'LEFT', right: 'RIGHT', top: 'TOP', bottom: 'BOTTOM' }[side]} EDGE`, act: () => npPut(p, 'all', side) })),
      ] },
      ...(NP.has.size > 1 ? [{ label: 'REMOVE THIS PANEL', act: () => npRemove(p) }] : []),
      '-',
      { label: 'READY-MADE LAYOUTS', sub: npPresetItems },
      { label: NP.edit ? 'DONE ARRANGING' : 'ARRANGE THE PANELS...', act: () => npEdit(!NP.edit) },
    ],
  };
}

$('#npBody').addEventListener('click', (e) => {
  const b = e.target.closest('.nphead [data-act]');
  if (b) {
    const { p } = b.closest('.npp').dataset, r = b.getBoundingClientRect();
    if (b.dataset.act === 'kind') openMenu(r.left, r.bottom + 2, 'SHOW HERE', npKindItems(p));
    else npRemove(p);
    return;
  }
  if (!NP.edit && e.target.closest('#vinyl .art')) {
    saveProfile({ vinyl: !profile.vinyl });
    $('#vinyl').classList.toggle('out', !!profile.vinyl);
  }
});
$('#npBody').addEventListener('dblclick', (e) => {
  const div = e.target.closest('.npdiv');
  if (div) return npEven(div);
  const row = e.target.closest('.upnext .row[data-u]');
  if (row) jumpTo(+row.dataset.u);
});

// ---- arranging ----
$('#npBody').addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const div = e.target.closest('.npdiv');
  if (div) return npResize(e, div);
  if (NP.edit) {
    // in LAYOUT the whole panel is a handle (its bar's buttons aside)
    const panel = e.target.closest('.npp');
    if (panel && !e.target.closest('button')) npDrag(e, panel.dataset.p, false);
    return;
  }
  const reel = e.target.closest('.reelhit');
  if (reel) return npScrubReel(e, reel.dataset.side);
  const disc = e.target.closest('#vinyl.out .disc');
  if (disc) return npScrubDisc(e, disc);
});
// where everything is now, to slide from after a change
const npRects = () => new Map($$('#npBody .npp').map((el) => [el.dataset.p, el.getBoundingClientRect()]));
function npSlide(before) {
  if (!before.size || !moves('slide')) return;
  for (const el of $$('#npBody .npp')) {
    const a = before.get(el.dataset.p), b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    if (!a) {
      el.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,.7,.3,1)' });
      continue;
    }
    // it slides from where its middle was (no stretching, so the cover and the writing never get squashed)
    const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    const resized = Math.abs(a.width - b.width) > 2 || Math.abs(a.height - b.height) > 2;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && !resized) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)`, opacity: resized ? 0.5 : 1 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.3,.7,.3,1)' });
  }
}
// a line between two panels: one gets bigger, the other one smaller, as far as you like (each keeps a little room)
const NP_MIN = 56;
function npResize(e, div) {
  e.preventDefault();
  const split = div.parentElement, row = split.classList.contains('row');
  const i = +div.dataset.i, node = npAt(NP.layout, npPathOf(div.dataset.path));
  const a = div.previousElementSibling, b = div.nextElementSibling;
  const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  const pa = row ? ra.width : ra.height, pb = row ? rb.width : rb.height;
  const total = node.s[i - 1] + node.s[i], start = row ? e.clientX : e.clientY;
  let want = null, raf = 0;
  div.classList.add('drag');
  document.body.classList.add(row ? 'npsize-x' : 'npsize-y');
  // one update per frame, however fast the mouse goes
  const apply = () => {
    raf = 0;
    const na = clamp(pa + want, NP_MIN, pa + pb - NP_MIN);
    node.s[i - 1] = (total * na) / (pa + pb);
    node.s[i] = total - node.s[i - 1];
    a.style.flex = `${node.s[i - 1]} 1 0px`;
    b.style.flex = `${node.s[i]} 1 0px`;
    npFitDeck();
  };
  const move = (ev) => { want = (row ? ev.clientX : ev.clientY) - start; if (!raf) raf = requestAnimationFrame(apply); };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    if (raf) { cancelAnimationFrame(raf); apply(); }
    div.classList.remove('drag');
    document.body.classList.remove('npsize-x', 'npsize-y');
    saveProfile({ npLayout: NP.layout });
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}
// double-click a line: the two on either side share their room evenly
function npEven(div) {
  const root = npClone(NP.layout), node = npAt(root, npPathOf(div.dataset.path)), i = +div.dataset.i;
  const half = (node.s[i - 1] + node.s[i]) / 2;
  node.s[i - 1] = node.s[i] = half;
  npSave(root);
}
// dragging a panel (or a new one from the title bar): a box shows where it would go. near a side of another panel it
// goes on that side, in the middle of one they swap (a new one takes its place), and along the very edge of the whole
// screen it goes all the way along that edge
function npDrag(e, p, isNew) {
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY, box = $('#npBody .nplay');
  if (!box) return;
  let ghost = null, prev = null, drop = null;
  const from = isNew ? null : $(`#npBody .npp[data-p="${p}"]`);
  const move = (ev) => {
    if (!ghost) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      ghost = document.createElement('div');
      ghost.className = 'npghost';
      ghost.textContent = NP_KINDS[p];
      document.body.appendChild(ghost);
      prev = document.createElement('div');
      prev.className = 'npdrop';
      prev.hidden = true;
      box.appendChild(prev);
      from?.classList.add('moving');
      document.body.classList.add('npmoving');
    }
    ghost.style.left = `${ev.clientX + 14}px`;
    ghost.style.top = `${ev.clientY + 12}px`;
    drop = npDropAt(ev.clientX, ev.clientY, p, isNew);
    prev.hidden = !drop;
    if (!drop) return;
    const b = box.getBoundingClientRect();
    Object.assign(prev.style, { left: `${drop.r.left - b.left}px`, top: `${drop.r.top - b.top}px`, width: `${drop.r.width}px`, height: `${drop.r.height}px` });
    prev.classList.toggle('swap', drop.side === 'center');
    prev.textContent = drop.label;
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    ghost?.remove();
    prev?.remove();
    from?.classList.remove('moving');
    document.body.classList.remove('npmoving');
    if (!ghost) { if (isNew) npPut(p, 'all', 'right'); return; }
    if (drop) npPut(p, drop.target, drop.side);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}
function npDropAt(x, y, p, isNew) {
  const b = $('#npBody .nplay').getBoundingClientRect();
  if (x < b.left || x > b.right || y < b.top || y > b.bottom) return null;
  // the outside edge of the whole screen: a strip all the way along it
  const E = 20, all = { left: x - b.left, right: b.right - x, top: y - b.top, bottom: b.bottom - y };
  const edge = Object.keys(all).reduce((m, k) => (all[k] < all[m] ? k : m));
  const name = NP_KINDS[p];
  if (all[edge] < E) {
    const f = 0.28, r = { left: b.left, top: b.top, width: b.width, height: b.height };
    if (edge === 'left') r.width = b.width * f;
    if (edge === 'right') { r.left = b.right - b.width * f; r.width = b.width * f; }
    if (edge === 'top') r.height = b.height * f;
    if (edge === 'bottom') { r.top = b.bottom - b.height * f; r.height = b.height * f; }
    return { target: 'all', side: edge, r, label: `${name} ALONG THE ${edge.toUpperCase()}` };
  }
  const t = document.elementFromPoint(x, y)?.closest('#npBody .npp');
  if (!t || (!isNew && t.dataset.p === p)) return null;
  const r0 = t.getBoundingClientRect(), fx = (x - r0.left) / r0.width, fy = (y - r0.top) / r0.height;
  const near = { left: fx, right: 1 - fx, top: fy, bottom: 1 - fy };
  let side = Object.keys(near).reduce((m, k) => (near[k] < near[m] ? k : m));
  if (near[side] > 0.3) side = 'center';
  const r = { left: r0.left, top: r0.top, width: r0.width, height: r0.height };
  if (side === 'left' || side === 'right') { r.width = r0.width / 2; if (side === 'right') r.left += r0.width / 2; }
  if (side === 'top' || side === 'bottom') { r.height = r0.height / 2; if (side === 'bottom') r.top += r0.height / 2; }
  const there = NP_KINDS[t.dataset.p];
  const label = side === 'center' ? (isNew ? `${name} INSTEAD OF ${there}` : `SWAP WITH ${there}`)
    : `${name} ${{ left: 'LEFT OF', right: 'RIGHT OF', top: 'ABOVE', bottom: 'BELOW' }[side]} ${there}`;
  return { target: t.dataset.p, side, r, label };
}
// the deck is wide: in a narrow panel only the cassette itself shows
function npFitDeck() {
  const box = $('#npBody .npp-cassette'), svg = box?.querySelector('svg.deck');
  if (!svg) return;
  const r = box.getBoundingClientRect();
  const vb = r.height && r.width / r.height < 2.3 ? '236 0 408 250' : '0 0 880 250';
  if (svg.getAttribute('viewBox') !== vb) svg.setAttribute('viewBox', vb);
}
new ResizeObserver(() => {
  if (view !== 'np') return;
  npFitDeck();
  if (NP.tick && NP.has.has('scope')) NP.shot = drawScope() > 0.05;
}).observe($('#npBody'));

// ---- turning the reels or the record by hand winds through the song ----
// angle: how far round the pointer has gone around a centre since last time, in degrees
function npTurn(e, centre, onTurn) {
  e.preventDefault();
  const el = decks[A];
  if (!el.duration) return;
  const at = (ev) => { const c = centre(); return Math.atan2(ev.clientY - c.y, ev.clientX - c.x); };
  let last = at(e), t = el.currentTime, lastSeek = 0;
  NP.scrubbing = true;
  document.body.classList.add('npturning');
  const move = (ev) => {
    const a = at(ev);
    let d = ((a - last) * 180) / Math.PI;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    last = a;
    t = clamp(t + onTurn(d), 0, Math.max(0, el.duration - 0.3));
    if (NP.tick && NP.has.has('cassette')) npStillDeck(); // LIGHT: no loop that would draw the reel
    // the song follows along, a few times a second
    const now = performance.now();
    if (now - lastSeek > 70) { lastSeek = now; seekTo(t / el.duration); }
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    seekTo(t / el.duration);
    NP.scrubbing = false;
    document.body.classList.remove('npturning');
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}
const centreOf = (el) => () => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
// a reel moves the tape like it does when playing, only faster: a whole song is about ten turns
function npScrubReel(e, side) {
  const hit = e.target.closest('.reelhit');
  npTurn(e, centreOf(hit), (d) => {
    const dur = decks[A].duration || 0;
    const rMe = +($(`#pack${side}`)?.getAttribute('r') || 27), rOther = +($(`#pack${side === 'L' ? 'R' : 'L'}`)?.getAttribute('r') || 27);
    const tape = d * rMe; // how much tape went by
    if (d) CAS.hand = 0.25 * Math.sign(d); // REW / F.FWD light up while the hand turns it
    NP[`reel${side}`] += d;
    NP[`reel${side === 'L' ? 'R' : 'L'}`] += tape / rOther;
    return (tape * Math.max(1, dur / 60)) / 1600;
  });
}
// the record: one turn is about a tenth of the song
function npScrubDisc(e, disc) {
  npTurn(e, centreOf(disc), (d) => {
    NP.disc += d;
    $('#platter') && ($('#platter').style.transform = `rotate(${NP.disc}deg)`);
    return (d / 360) * clamp((decks[A].duration || 0) / 10, 6, 40);
  });
}

// ---- one animation loop for whatever is on the screen ----
// everything turns by the time that passed while playing, so pausing freezes it where it is
function stopVis() {
  cancelAnimationFrame(NP.raf);
  clearInterval(NP.tick);
  NP.raf = NP.tick = 0;
}
function startVis() {
  stopVis();
  if (view !== 'np' || !currentSong() || !awake) return;
  // with LIGHT on, only what its list keeps gets drawn on every frame. the rest stands still
  const scope = NP.has.has('scope') && !still('scope'), deck = !still('deck');
  const blades = deck && NP.has.has('aperture'), tape = deck && NP.has.has('cassette'), disc = deck && NP.has.has('art');
  if (still()) npStill();
  if (still() && !(scope || blades || tape || disc)) return;
  NP.last = performance.now();
  const frame = (now) => {
    NP.raf = requestAnimationFrame(frame);
    const real = (now - NP.last) / 1000, dt = Math.min(0.1, real);
    NP.last = now;
    if (scope) drawScope();
    if (blades) drawBlades(dt);
    if (tape) drawCassette(dt, real);
    if (disc) drawDisc(dt);
    if (!still() && NP.has.has('lyrics')) drawLyrics();
  };
  NP.raf = requestAnimationFrame(frame);
}

// SCREEN EFFECTS: LIGHT. the same panels standing still: the record, the reels, the needles and the blades at rest.
// the lyrics keep up with the song, the deck's counter, tape and lamps move on once a second, and the oscilloscope
// holds one picture per song, like a real one on HOLD
function npStill() {
  if (still('deck')) {
    NP.cone = NP.vuL = NP.vuR = NP.peakL = NP.peakR = 0;
    NP.blades?.forEach((b) => { b.push = 0; });
    NP.sec = '';
    if (NP.has.has('aperture')) drawBlades(0);
    if (NP.has.has('art')) drawDisc(0);
  }
  NP.shot = false;
  if (NP.has.has('scope')) drawScope();
  npStep();
  NP.tick = setInterval(npStep, 100);
}
function npStep() {
  if (NP.has.has('lyrics')) drawLyrics();
  if (NP.has.has('cassette') && still('deck')) {
    const now = [P.cur, P.playing, NP.scrubbing, Math.floor(decks[A].currentTime || 0), decks[A].duration].join();
    if (now !== NP.sec) { NP.sec = now; npStillDeck(); }
  }
  // a song starts with a bit of silence: the picture gets taken as soon as there's something to see
  if (NP.has.has('scope') && still('scope') && !NP.shot && P.playing) NP.shot = drawScope() > 0.05;
}
// the deck without the tape winding over to wherever the song jumped
function npStillDeck() {
  Object.assign(CAS, { lastU: P.cur, lastT: decks[A].currentTime || 0, wind: null });
  drawCassette(0);
}

// the record: about 25 turns a minute, a bit faster than a real 33 so it reads as spinning
function drawDisc(dt) {
  if (P.playing && !NP.scrubbing) NP.disc = (NP.disc + dt * 150) % 360;
  const p = $('#platter');
  if (p) p.style.transform = `rotate(${NP.disc}deg)`;
}

// ---- oscilloscope ----
let visBuf = null, scopeGain = 1, scopeGlow = null;
// the line, as one thin column per pixel that reaches from the lowest to the highest the sound gets in there. drawing
// it as one long jagged line looks the same, but kept a whole processor core busy and still managed only about 20
// pictures a second
function scopeLine(ctx, w, h, thick) {
  const n = visBuf ? visBuf.length : 0, per = (n - 1) / w;
  const y = (v) => h / 2 - clamp(v * scopeGain, -1, 1) * h * 0.45;
  if (!n) return ctx.fillRect(0, h / 2 - thick / 2, w, thick);
  let from = y(visBuf[0]);
  for (let c = 0; c < w; c++) {
    const end = Math.min((c + 1) * per, n - 1), i = Math.min(end | 0, n - 2);
    const to = y(visBuf[i] + (visBuf[i + 1] - visBuf[i]) * (end - i));
    let top = Math.min(from, to), low = Math.max(from, to);
    for (let j = Math.ceil(c * per); j < end; j++) { const p = y(visBuf[j]); if (p < top) top = p; if (p > low) low = p; }
    ctx.fillRect(c + 0.5 - thick / 2, top - thick / 2, thick, low - top + thick);
    from = to;
  }
}
// gives back how loud the loudest bit of the picture is
function drawScope() {
  const cv = $('#visCanvas');
  if (!cv) return 0;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (!w || !h) return 0;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const an = getAnalyser();
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const step = 40 * dpr;
  x.lineWidth = 1;
  x.strokeStyle = rgba('rgb', 0.10);
  x.beginPath();
  for (let gx = step; gx < W; gx += step) { x.moveTo(gx, 0); x.lineTo(gx, H); }
  for (let gy = H / 2 % step; gy < H; gy += step) { x.moveTo(0, gy); x.lineTo(W, gy); }
  x.stroke();
  x.strokeStyle = rgba('rgb', 0.32);
  x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();

  if (an) {
    if (!visBuf || visBuf.length !== an.fftSize) visBuf = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(visBuf);
  }
  // auto-scale like a real scope, so quiet songs still fill the screen (silence stays flat)
  let peak = 0;
  if (visBuf) for (let i = 0; i < visBuf.length; i++) peak = Math.max(peak, Math.abs(visBuf[i]));
  const want = peak > 0.01 ? 0.85 / Math.max(peak, 0.12) : 1;
  scopeGain += (want - scopeGain) * (still('scope') ? 1 : 0.08);
  // the glow is the same line on a tiny canvas, stretched back up, which leaves it soft
  const k = 1 / (5 * dpr), gw = Math.ceil(W * k), gh = Math.ceil(H * k);
  scopeGlow ||= document.createElement('canvas');
  if (scopeGlow.width !== gw || scopeGlow.height !== gh) { scopeGlow.width = gw; scopeGlow.height = gh; }
  const g = scopeGlow.getContext('2d');
  g.clearRect(0, 0, gw, gh);
  g.fillStyle = rgba('lamp', 0.9);
  scopeLine(g, gw, gh, 1);
  x.globalAlpha = 0.32;
  x.drawImage(scopeGlow, 0, 0, gw / k, gh / k);
  x.globalAlpha = 1;
  x.fillStyle = C.hi;
  scopeLine(x, W, H, 2 * dpr);
  x.fillStyle = rgba('rgb', 0.55);
  x.font = `${12 * dpr}px Consolas, monospace`;
  x.fillText('CH1  0.5V/DIV', 10 * dpr, 18 * dpr);
  const rate = ac ? `${(ac.sampleRate / 1000).toFixed(1)}kHz` : '';
  x.fillText(rate, W - x.measureText(rate).width - 10 * dpr, H - 10 * dpr);
  x.fillText(P.playing && !still('scope') ? 'RUN' : 'HOLD', W - 44 * dpr, 18 * dpr);
  return peak;
}

// ---- aperture: the 8 blades push out with the music, like a speaker cone, and the whole thing turns ----
// the blades come straight from aperture-science.svg, they're only moved, never redrawn
const LOGO_SIZE = 1272.877;
async function loadBlades() {
  if (NP.blades) return;
  const txt = await (await fetch('aperture-science.svg')).text();
  const d = txt.match(/ d="([^"]+)"/)[1];
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  probe.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden';
  document.body.appendChild(probe);
  NP.blades = d.split(/(?=M)/).filter(Boolean).map((p) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', p);
    probe.appendChild(el);
    const b = el.getBBox();
    const dx = b.x + b.width / 2 - LOGO_SIZE / 2, dy = b.y + b.height / 2 - LOGO_SIZE / 2;
    const len = Math.hypot(dx, dy) || 1;
    return { d: p, ux: dx / len, uy: dy / len, push: 0 };
  });
  probe.remove();
  if (NP.has.has('aperture') && view === 'np') renderNp();
}
// the logo is drawn at about 70% of the panel, so the blades have room to push out without leaving it
const BLADE_PAD = 280, BLADE_PUSH = LOGO_SIZE * 0.15;
function bladesSvg() {
  if (!NP.blades) { loadBlades(); return ''; }
  const pad = BLADE_PAD, c = LOGO_SIZE / 2;
  return `<svg class="bladesvg" viewBox="${-pad} ${-pad} ${LOGO_SIZE + pad * 2} ${LOGO_SIZE + pad * 2}">
    <defs><radialGradient id="bladeGrad" gradientUnits="userSpaceOnUse" cx="${c}" cy="${c}" r="${c}">
      <stop offset="0.2" stop-color="${C.hi}"/><stop offset="0.75" stop-color="${C.main}"/></radialGradient></defs>
    <circle id="bladeRing1" cx="${c}" cy="${c}" r="${LOGO_SIZE * 0.55}" fill="none" stroke="${rgba('rgb', 0.14)}" stroke-width="5"/>
    <circle id="bladeRing2" cx="${c}" cy="${c}" r="${LOGO_SIZE * 0.7}" fill="none" stroke="${rgba('rgb', 0.1)}" stroke-width="5"/>
    <g id="bladeGroup" fill="url(#bladeGrad)">${NP.blades.map((b, i) => `<path id="blade${i}" d="${b.d}"/>`).join('')}</g></svg>`;
}
// how loud each part of the sound is, in dB. the byte version of this tops out at -30 dB, so on a loud song the bass
// sat at the top the whole time and the blades barely moved: in dB nothing tops out, however loud it gets.
// band 0 is the kick and bass (the cone), 1 to 8 one each for the blades, low to high
const BLADE_EDGES = [35, 160, 260, 420, 680, 1100, 1800, 2900, 4700, 9000];
let bladeFreq = null;
const bandAvg = new Float32Array(9), bandPeak = new Float32Array(9).fill(0.01), bandNow = new Float32Array(9);
NP.spin = 0;
function drawBlades(dt = 0.016) {
  if (!NP.blades) return;
  const an = getAnalyser();
  const lv = new Float32Array(9);
  if (an && P.playing) {
    if (!bladeFreq || bladeFreq.length !== an.frequencyBinCount) bladeFreq = new Float32Array(an.frequencyBinCount);
    an.getFloatFrequencyData(bladeFreq);
    const hz = ac.sampleRate / an.fftSize;
    // the loudest bit of the band, as plain loudness (not dB, so a kick stands out well above the hum)
    const band = (lo, hi) => {
      let m = -160;
      for (let k = Math.max(1, Math.floor(lo / hz)); k <= Math.min(bladeFreq.length - 1, Math.ceil(hi / hz)); k++) m = Math.max(m, bladeFreq[k]);
      return 10 ** (m / 20);
    };
    lv[0] = band(BLADE_EDGES[0], BLADE_EDGES[1]);
    for (let i = 1; i <= 8; i++) lv[i] = band(BLADE_EDGES[i], BLADE_EDGES[i + 1]);
  }
  // each band against its own recent level and loudest, so a steady hum barely moves anything and every hit shows,
  // loud song or quiet song. all in seconds, so it moves the same on any screen's frame rate
  const ease = (sec) => 1 - Math.exp(-dt / sec);
  for (let i = 0; i < 9; i++) {
    bandAvg[i] += (lv[i] - bandAvg[i]) * ease(0.4);
    bandPeak[i] = Math.max(lv[i], bandPeak[i] * (1 - ease(2.2)), bandAvg[i] * 1.5, 1e-5);
    bandNow[i] = P.playing ? clamp((lv[i] - bandAvg[i]) / (bandPeak[i] - bandAvg[i] || 1), 0, 1) : 0;
  }
  // a speaker pushes out fast and springs back nearly as fast
  const kick = bandNow[0] ** 1.1;
  NP.cone += (kick - NP.cone) * ease(kick > NP.cone ? 0.015 : 0.06);
  let energy = 0;
  NP.blades.forEach((b, i) => {
    const want = Math.min(1, NP.cone * 0.7 + bandNow[i + 1] * 0.6);
    b.push += (want - b.push) * ease(want > b.push ? 0.02 : 0.08);
    energy += b.push / 8;
    const el = document.getElementById('blade' + i);
    if (el) el.setAttribute('transform', `translate(${(b.ux * b.push * BLADE_PUSH).toFixed(1)} ${(b.uy * b.push * BLADE_PUSH).toFixed(1)})`);
  });
  // the whole aperture turns slowly, a little faster when the music's busy
  if (P.playing) NP.spin = (NP.spin + dt * (3 + energy * 24)) % 360;
  const g = $('#bladeGroup');
  if (g) {
    const c = LOGO_SIZE / 2, k = 1 + NP.cone * 0.05;
    g.setAttribute('transform', `translate(${c} ${c}) rotate(${NP.spin.toFixed(2)}) scale(${k.toFixed(3)}) translate(${-c} ${-c})`);
    g.style.filter = `drop-shadow(0 0 ${(6 + energy * 34).toFixed(0)}px ${rgba('glow', (0.45 + energy * 0.5).toFixed(2))})`;
  }
  // the rings breathe with the treble
  const hi = (bandNow[7] + bandNow[8]) / 2;
  $('#bladeRing1')?.setAttribute('stroke', rgba('rgb', (0.14 + NP.cone * 0.3).toFixed(3)));
  $('#bladeRing2')?.setAttribute('stroke', rgba('rgb', (0.1 + hi * 0.3).toFixed(3)));
}

// ---- cassette: a tape deck with a VU meter on each side, a tape counter and the transport lamps ----
// it's all one drawing, so it always fits the panel. turn a reel by hand to wind the tape, click the transport
// lamps to play, pause, rewind or fast-forward
const CAS_ESC = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
// the meters work like real VU meters: 0 VU is a normal loud song (9 dB under the loudest a file can go),
// the scale is bunched up at the quiet end and wide at the top, and red runs from 0 to +3
const VU_REF = -9, PEAK_VU = 4;
const vuPos = (vu) => Math.min(1, Math.pow(10, (vu - 3) / 20));
const REEL_X = [170, 290], REEL_Y = 139, HUB = 16, PACK_MIN = 17, PACK_ADD = 19;
function vuMeter(side, x) {
  const A = C.main, D = C.dim, RED = C.red;
  const cx = 75, cy = 92, R = 62, a0 = -140, a1 = -40;
  const ang = (db) => a0 + (a1 - a0) * vuPos(db);
  const pt = (deg, r) => [cx + Math.cos((deg * Math.PI) / 180) * r, cy + Math.sin((deg * Math.PI) / 180) * r];
  let ticks = '';
  for (const [db, major] of [[-20, 1], [-10, 1], [-7, 0], [-5, 1], [-3, 0], [-2, 0], [-1, 0], [0, 1], [1, 0], [2, 0], [3, 1]]) {
    const [x1, y1] = pt(ang(db), R), [x2, y2] = pt(ang(db), R - (major ? 10 : 6));
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${db >= 0 ? RED : A}" stroke-width="1.5"/>`;
  }
  const nums = [-20, -10, -5, 0, 3].map((db) => {
    const [nx, ny] = pt(ang(db), R + 13);
    return `<text x="${nx}" y="${ny + 3}" text-anchor="middle" font-family="Consolas, monospace" font-size="8" fill="${db >= 0 ? RED : D}">${db > 0 ? '+' : ''}${db}</text>`;
  }).join('');
  const [s1x, s1y] = pt(ang(-20), R + 4), [s2x, s2y] = pt(ang(0), R + 4), [r2x, r2y] = pt(a1, R + 4);
  // the needle is drawn pointing straight up and turned between -50 and +50 degrees
  return `<g transform="translate(${x} 6) scale(1.36)">
    <rect x="1" y="1" width="148" height="108" rx="6" fill="${C.panel}" stroke="${D}"/>
    <path d="M${s1x} ${s1y} A${R + 4} ${R + 4} 0 0 1 ${s2x} ${s2y}" fill="none" stroke="${A}" stroke-width="2"/>
    <path d="M${s2x} ${s2y} A${R + 4} ${R + 4} 0 0 1 ${r2x} ${r2y}" fill="none" stroke="${RED}" stroke-width="2"/>
    ${ticks}${nums}
    <text x="${cx}" y="74" text-anchor="middle" font-family="Consolas, monospace" font-size="11" letter-spacing="2" fill="${D}">VU</text>
    <text x="10" y="101" font-family="Consolas, monospace" font-size="11" fill="${A}">${side === 'L' ? 'LEFT' : 'RIGHT'}</text>
    <circle id="peak${side}" class="peak" cx="134" cy="97" r="4"/><text x="126" y="100.5" text-anchor="end" font-family="Consolas, monospace" font-size="7.5" fill="${D}" letter-spacing="1">PEAK</text>
    <line id="needle${side}" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - R + 4}" stroke="${C.hi}" stroke-width="2" transform="rotate(${(-50 + NP['vu' + side] * 100).toFixed(1)} ${cx} ${cy})" style="filter: drop-shadow(0 0 3px ${rgba('hi2', 0.9)})"/>
    <circle cx="${cx}" cy="${cy}" r="5" fill="${C.mid}" stroke="${A}"/></g>`;
}
function cassetteSvg(s) {
  const A = C.main, D = C.dim, W = C.word;
  const screw = (x, y) => `<g transform="translate(${x} ${y})"><circle r="5.5" fill="${C.mid}" stroke="${D}"/><path d="M-3 0H3M0 -3V3" stroke="${D}" stroke-width="1.2" transform="rotate(25)"/></g>`;
  const reel = (side, cx) => `<g transform="translate(${cx} ${REEL_Y})"><circle id="pack${side}" r="${PACK_MIN + PACK_ADD / 2}" fill="${C.tape}" stroke="${rgba('rgb', 0.45)}" stroke-width="1"/>
    ${[0.62, 0.8].map((f) => `<circle r="${((PACK_MIN + PACK_ADD) * f).toFixed(1)}" fill="none" stroke="rgba(0,0,0,.3)"/>`).join('')}
    <g id="reel${side}" transform="rotate(${(side === 'L' ? NP.reelL : NP.reelR).toFixed(1)})"><circle r="${HUB}" fill="${C.dark2}" stroke="${A}" stroke-width="1.7"/>
      ${[0, 60, 120, 180, 240, 300].map((a) => `<rect x="-2.2" y="${-HUB + 1.4}" width="4.4" height="6" fill="${A}" transform="rotate(${a})"/>`).join('')}
      <circle r="5.5" fill="${C.deeper}" stroke="${D}"/></g></g>`;
  // the reels can be grabbed: an invisible circle over each one
  const hit = (side, cx) => `<circle class="reelhit" data-side="${side}" cx="${cx}" cy="${REEL_Y}" r="${PACK_MIN + PACK_ADD + 2}" fill="transparent"><title>Turn it to wind the tape</title></circle>`;
  const box = (x, inner) => `<g transform="translate(${x} 166)"><rect x="1" y="1" width="202" height="82" rx="6" fill="${C.panel}" stroke="${D}"/>${inner}</g>`;
  const counter = box(0, `<text x="14" y="20" font-family="Consolas, monospace" font-size="10" letter-spacing="1.5" fill="${D}">TAPE COUNTER</text>
    ${[0, 1, 2, 3].map((i) => `<rect x="${30 + i * 37}" y="30" width="31" height="40" rx="3" fill="${C.deeper}" stroke="${D}"/><text id="cnt${i}" x="${45.5 + i * 37}" y="60" text-anchor="middle" font-family="Consolas, monospace" font-size="27" fill="${C.hi}" style="filter: drop-shadow(0 0 3px ${rgba('lamp', 0.7)})">0</text>`).join('')}`);
  // four lamps, each one a button too: PLAY, PAUSE, and REW / F.FWD that light while the tape winds (a skip, a jump
  // in the song, the reels turned by hand) and wind 10 seconds when clicked
  const lamp = (id, act, x, y, label, tip) => `<g class="caslamp" data-cas="${act}"><title>${tip}</title><rect x="${x - 12}" y="${y - 12}" width="86" height="24" fill="transparent"/>
    <circle id="${id}" class="lamp" cx="${x}" cy="${y}" r="6.5"/><text x="${x + 13}" y="${y + 5}" font-family="Consolas, monospace" font-size="13.5" letter-spacing="1" fill="${A}">${label}</text></g>`;
  const lamps = box(676, `<text x="14" y="20" font-family="Consolas, monospace" font-size="10" letter-spacing="1.5" fill="${D}">TRANSPORT</text>
    ${lamp('lampPlay', 'play', 26, 41, 'PLAY', 'Play')}${lamp('lampPause', 'pause', 110, 41, 'PAUSE', 'Pause')}
    ${lamp('lampRew', 'rew', 26, 65, 'REW', 'Rewind 10 seconds')}${lamp('lampFf', 'ff', 110, 65, 'F.FWD', 'Fast-forward 10 seconds')}`);
  // the song's own cover goes on the label, with the same tint as everywhere else
  const cover = s.cover
    ? `<image class="casart" href="/api/cover/${s.cover}" x="38" y="50" width="46" height="46" preserveAspectRatio="xMidYMid slice"/><rect x="38" y="50" width="46" height="46" fill="none" stroke="${D}"/>`
    : `<rect x="38" y="50" width="46" height="46" fill="${C.dark4}" stroke="${D}"/><text x="61" y="81" text-anchor="middle" font-family="Archivo, sans-serif" font-style="italic" font-weight="800" font-size="24" fill="${W}">A</text>`;
  // a C-60 holds 30 minutes a side, longer songs get a longer tape
  const tapeLen = Math.max(60, Math.ceil(((s.duration || 0) * 2) / 60 / 30) * 30);
  // the capstan and the pinch roller down at the bottom turn while it plays
  const spokes = (id, cx) => `<g transform="translate(${cx} 258)"><circle r="7" fill="${C.deepest}" stroke="${D}"/><g id="${id}"><path d="M-4.5 0H4.5M0 -4.5V4.5" stroke="${D}" stroke-width="1.4"/></g></g>`;
  const cassette = `<g transform="translate(241 0) scale(0.862)">
    <rect x="2" y="2" width="456" height="286" rx="13" fill="${C.panel}" stroke="${A}" stroke-width="2"/>
    <rect x="11" y="11" width="438" height="268" rx="8" fill="none" stroke="${rgba('rgb', 0.2)}"/>
    ${screw(21, 21)}${screw(439, 21)}${screw(21, 269)}${screw(439, 269)}${screw(230, 262)}
    <rect x="28" y="20" width="404" height="168" rx="6" fill="${C.mid}" stroke="${D}"/>
    <path d="M28 26 a6 6 0 0 1 6 -6 h392 a6 6 0 0 1 6 6 v16 h-404 z" fill="${A}"/>
    <text x="40" y="36" font-family="Consolas, monospace" font-size="11.5" letter-spacing="2" fill="${C.on}">APERTURE TUNES</text>
    <text x="420" y="36" text-anchor="end" font-family="Consolas, monospace" font-size="11.5" letter-spacing="1" fill="${C.on}">SIDE A // C-${tapeLen}</text>
    ${cover}
    <text x="94" y="66" font-family="Archivo, sans-serif" font-style="italic" font-weight="800" font-size="19" fill="${W}">${CAS_ESC(cut(songTitle(s), 27))}</text>
    <text x="94" y="82" font-family="Consolas, monospace" font-size="10.5" fill="${A}">${CAS_ESC(cut(s.artist || 'Unknown Artist', 46))}</text>
    <text x="94" y="95" font-family="Consolas, monospace" font-size="10.5" fill="${D}">${CAS_ESC(cut([s.album, s.year].filter(Boolean).join(' // '), 46))}</text>
    <text x="40" y="184" font-family="Consolas, monospace" font-size="8.5" fill="${D}" letter-spacing="1">TYPE I // NORMAL POSITION</text>
    <text id="casTime" x="420" y="184" text-anchor="end" font-family="Consolas, monospace" font-size="8.5" fill="${D}" letter-spacing="1"></text>
    <rect x="100" y="102" width="260" height="74" rx="10" fill="${C.deepest}" stroke="${D}" stroke-width="1.5"/>
    <clipPath id="deckWin"><rect x="101.5" y="103.5" width="257" height="71" rx="9"/></clipPath>
    <g clip-path="url(#deckWin)">${reel('L', REEL_X[0])}${reel('R', REEL_X[1])}
      <path id="tapeL" d="" stroke="${C.tape}" stroke-width="2.4"/><path id="tapeR" d="" stroke="${C.tape}" stroke-width="2.4"/></g>
    ${[0, 1, 2, 3, 4].map((i) => `<path d="M${214 + i * 8} 104 v${i === 2 ? 8 : 5}" stroke="${rgba('rgb', 0.45)}"/>`).join('')}
    <rect x="100" y="102" width="260" height="74" rx="10" fill="none" stroke="${A}" stroke-width="1" opacity=".55"/>
    ${hit('L', REEL_X[0])}${hit('R', REEL_X[1])}
    <path d="M102 288 L122 222 H338 L358 288" fill="${C.dark3}" stroke="${D}" stroke-width="1.5"/>
    <path d="M132 233 H328" stroke="${C.tape}" stroke-width="3.5"/>
    <rect x="208" y="238" width="44" height="12" rx="2" fill="${C.deepest}" stroke="${D}"/>
    ${spokes('capL', 156)}${spokes('capR', 304)}
    <rect x="181" y="260" width="10" height="10" fill="${C.deepest}" stroke="${D}"/><rect x="269" y="260" width="10" height="10" fill="${C.deepest}" stroke="${D}"/>
  </g>`;
  return `<svg class="deck" viewBox="0 0 880 250" preserveAspectRatio="xMidYMid meet">${vuMeter('L', 0)}${counter}${cassette}${vuMeter('R', 676)}${lamps}</svg>`;
}
// the transport lamps are buttons
$('#npBody').addEventListener('click', (e) => {
  const b = e.target.closest('.caslamp[data-cas]');
  if (!b || NP.edit) return;
  const el = decks[A], act = b.dataset.cas;
  if (act === 'play' && !P.playing) togglePlay();
  else if (act === 'pause' && P.playing) togglePlay();
  else if ((act === 'rew' || act === 'ff') && el.duration) seekTo(clamp(el.currentTime + (act === 'ff' ? 10 : -10), 0, el.duration - 0.3) / el.duration);
});
// how loud one channel is right now, in VU (0 = normal loud) and as a needle position (0..1)
let vuBuf = null;
const SILENT = { lvl: 0, vu: -99 };
function channelLevel(an) {
  if (!an) return SILENT;
  if (!vuBuf || vuBuf.length !== an.fftSize) vuBuf = new Float32Array(an.fftSize);
  an.getFloatTimeDomainData(vuBuf);
  let sum = 0;
  for (let i = 0; i < vuBuf.length; i++) sum += vuBuf[i] * vuBuf[i];
  const vu = 20 * Math.log10(Math.sqrt(sum / vuBuf.length) + 1e-6) - VU_REF;
  return { lvl: vuPos(vu), vu };
}
// the deck's own idea of where the tape is (shown), where the song was last time, and any winding going on:
// wind = { from (where the tape was), left, len (seconds) }. hand: a reel being turned by hand, and which way
NP.peakL = 0; NP.peakR = 0; NP.cap = 0;
const CAS = { lastU: null, lastT: 0, shown: 0, wind: null, dir: 1, hand: 0 };
// real: the real time since the last frame (dt stops at 0.1 s so a hiccup doesn't throw the reels round)
function drawCassette(dt, real = dt) {
  const el = decks[A], dur = el.duration || 0, t = el.currentTime || 0;
  const prog = dur ? clamp(t / dur, 0, 1) : 0;
  if (CAS.wind && (CAS.wind.left -= Math.min(real, 0.5)) <= 0) CAS.wind = null;
  if (CAS.lastU !== P.cur) {
    // another song: the reels whizz on to it, forward for a later one in the queue and back for an earlier one
    if (CAS.lastU !== null) {
      const o = order();
      CAS.dir = o.indexOf(P.cur) >= o.indexOf(CAS.lastU) ? 1 : -1;
      CAS.wind = { from: prog, left: 0.6, len: 0.6 };
    }
    CAS.lastU = P.cur;
  } else if (Math.abs(t - (CAS.lastT + (P.playing ? real : 0))) > 1.5) {
    // a jump inside the song (the seek bar, a lyric line, REW / F.FWD): the tape winds over to it
    CAS.dir = t > CAS.lastT ? 1 : -1;
    const len = clamp(0.45 + Math.abs(prog - CAS.shown) * 2, 0.45, 1.1);
    CAS.wind = { from: CAS.shown, left: len, len };
  }
  CAS.lastT = t;
  const k = CAS.wind ? 1 - CAS.wind.left / CAS.wind.len : 1;
  CAS.shown = CAS.wind ? CAS.wind.from + (prog - CAS.wind.from) * (k * k * (3 - 2 * k)) : prog;
  CAS.hand = Math.max(0, Math.abs(CAS.hand) - dt) * Math.sign(CAS.hand);
  const winding = !!CAS.wind || (NP.scrubbing && CAS.hand !== 0);
  if (NP.scrubbing && CAS.hand) CAS.dir = Math.sign(CAS.hand);
  // the tape winds from the left reel onto the right one as the song plays
  const rL = PACK_MIN + (1 - CAS.shown) * PACK_ADD, rR = PACK_MIN + CAS.shown * PACK_ADD;
  $('#packL')?.setAttribute('r', rL.toFixed(1));
  $('#packR')?.setAttribute('r', rR.toFixed(1));
  $('#tapeL')?.setAttribute('d', `M${(REEL_X[0] - rL * 0.35).toFixed(1)} ${(REEL_Y + rL * 0.94).toFixed(1)} L104 182`);
  $('#tapeR')?.setAttribute('d', `M${(REEL_X[1] + rR * 0.35).toFixed(1)} ${(REEL_Y + rR * 0.94).toFixed(1)} L356 182`);
  // tape moves at a steady speed, so the reel with less tape on it turns faster. winding spins them fast the way the
  // tape is going, and a hand on a reel turns them itself
  if (!NP.scrubbing) {
    const speed = winding ? 9 * CAS.dir : P.playing ? 1 : 0;
    NP.reelL = (NP.reelL + (dt * 1600 * speed) / rL) % 360;
    NP.reelR = (NP.reelR + (dt * 1600 * speed) / rR) % 360;
  }
  $('#reelL')?.setAttribute('transform', `rotate(${NP.reelL.toFixed(1)})`);
  $('#reelR')?.setAttribute('transform', `rotate(${NP.reelR.toFixed(1)})`);
  if (P.playing && !winding) NP.cap = (NP.cap + dt * 900) % 360;
  $('#capL')?.setAttribute('transform', `rotate(${NP.cap.toFixed(1)})`);
  $('#capR')?.setAttribute('transform', `rotate(${(-NP.cap).toFixed(1)})`);
  const [anL, anR] = getChannelAnalysers();
  const live = P.playing && !still('deck');
  const L = live ? channelLevel(anL) : SILENT, R = live ? channelLevel(anR) : SILENT;
  // needles swing up quickly and settle back a little slower, at the same speed whatever the frame rate
  const swing = (n, to) => n + (to - n) * (1 - Math.exp(-Math.min(dt, 0.1) / (to > n ? 0.06 : 0.12)));
  NP.vuL = swing(NP.vuL, L.lvl);
  NP.vuR = swing(NP.vuR, R.lvl);
  $('#needleL')?.setAttribute('transform', `rotate(${(-50 + NP.vuL * 100).toFixed(1)} 75 92)`);
  $('#needleR')?.setAttribute('transform', `rotate(${(-50 + NP.vuR * 100).toFixed(1)} 75 92)`);
  // the peak light flashes on hits that go well into the red, quicker than the needle can show them
  NP.peakL = L.vu >= PEAK_VU ? 0.25 : Math.max(0, NP.peakL - dt);
  NP.peakR = R.vu >= PEAK_VU ? 0.25 : Math.max(0, NP.peakR - dt);
  $('#peakL')?.classList.toggle('on', NP.peakL > 0);
  $('#peakR')?.classList.toggle('on', NP.peakR > 0);
  // the counter runs with the tape, so it rolls along while it winds
  const shownT = winding ? CAS.shown * dur : t;
  const n = String(Math.floor(shownT) % 10000).padStart(4, '0');
  for (let i = 0; i < 4; i++) { const d = document.getElementById('cnt' + i); if (d && d.textContent !== n[i]) d.textContent = n[i]; }
  const ct = $('#casTime');
  const tt = `${fmtTime(shownT)} / ${fmtTime(dur)}`;
  if (ct && ct.textContent !== tt) ct.textContent = tt;
  $('#lampPlay')?.classList.toggle('on', P.playing && !winding);
  $('#lampPause')?.classList.toggle('on', !P.playing);
  $('#lampRew')?.classList.toggle('on', winding && CAS.dir < 0);
  $('#lampFf')?.classList.toggle('on', winding && CAS.dir > 0);
}

function initNowPlaying() {
  NP.layout = npTidy(npValid(profile.npLayout) ? profile.npLayout : npStartLayout());
  if (NP.layout && npKinds(NP.layout).includes('aperture')) loadBlades();
}
document.addEventListener('view', (e) => {
  if (e.detail === 'np') {
    // whatever happened while this screen was away isn't a jump or a skip to show on the deck
    Object.assign(CAS, { lastU: P.cur, lastT: decks[A].currentTime || 0, wind: null, hand: 0 });
    renderNp();
  } else { stopVis(); if (NP.edit) NP.edit = false; }
});
// LIGHT went on or off, or the window came back from the tray (what played meanwhile isn't a jump either)
document.addEventListener('moves', () => {
  if (view !== 'np') return;
  Object.assign(CAS, { lastU: P.cur, lastT: decks[A].currentTime || 0, wind: null, hand: 0 });
  startVis();
});
// the drawn displays use the theme's colours, so they get drawn again
document.addEventListener('theme', () => { if (view === 'np') renderNp(); });
document.addEventListener('player', (e) => {
  if (view !== 'np') return;
  if (e.detail.track) return renderNp(true);
  // queue/shuffle/pause changes only touch the small bits, so the visualizers keep running
  const s = currentSong();
  if (!s) return renderNp();
  const up = $('#npBody .upnext');
  if (up) up.outerHTML = npUpNext();
  const k = $('#npBody .npinfo .k');
  if (k) k.outerHTML = npInfo(s).split('\n')[0];
});
