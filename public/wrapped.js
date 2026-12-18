// ===== APERTURE TUNES WRAPPED: a month or a year of listening, played back as a short animated show =====
// STATISTICS > WRAPPED lists every month and year there's listening in. a show is a row of slides that go on by
// themselves: click (or →) for the next one, the left side of the screen (or ←) goes back, hold the mouse down to
// stop the clock, Esc closes. everything comes from the statistics that are already kept: minutes per day per song,
// and each song's last 200 play times
const WR = { show: null };
const WR_DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
// each slide gets its own colour, the background follows it. one per screen colour where they differ
const WR_COLS = [
  { amber: '#ffc93c', blue: '#9ad4ff', pink: '#ff8cc0', purple: '#f590ff' }, { amber: '#40a0ff', blue: '#ffa020', pink: '#40a0ff', purple: '#40a0ff' },
  '#ff8fb8', '#6be675', '#d78cff', '#3fe0d0', '#ff5a3c', { amber: '#e9dcc0', blue: '#d6e8f7', pink: '#f7dce8', purple: '#f0dcf7' },
];
const wrCol = (i) => { const c = WR_COLS[i % WR_COLS.length]; return typeof c === 'object' ? c[themeOf()] : c; };

// ---- the numbers ----
function wrRange(kind, key) {
  if (kind === 'year') return { start: new Date(+key, 0, 1).getTime(), end: new Date(+key + 1, 0, 1).getTime(), label: String(key) };
  const [y, m] = key.split('-').map(Number);
  return { start: new Date(y, m - 1, 1).getTime(), end: new Date(y, m, 1).getTime(), label: monthName(key) };
}
// listening time between two moments, from the days
function wrSecs(start, end) {
  let sec = 0;
  for (const [k, r] of Object.entries(ST.data.days)) {
    const [y, m, d] = k.split('-').map(Number), t = new Date(y, m - 1, d).getTime();
    if (t >= start && t < end) sec += r.sec;
  }
  return sec;
}
function wrData(kind, key) {
  const { start, end, label } = wrRange(kind, key), now = Date.now();
  let sec = 0, plays = 0, streak = 0, run = 0, active = 0;
  const perSong = new Map(), perDay = [], perMonth = Array(12).fill(0), perWeekday = Array(7).fill(0);
  for (let d = new Date(start); d.getTime() < end && d.getTime() <= now; d.setDate(d.getDate() + 1)) {
    const r = ST.data.days[dayKey(d.getTime())], s = r?.sec || 0;
    perDay.push({ t: d.getTime(), sec: s });
    if (s > 0) { active++; streak = Math.max(streak, ++run); } else run = 0;
    if (!r) continue;
    sec += r.sec;
    plays += r.n;
    perMonth[d.getMonth()] += r.sec;
    perWeekday[d.getDay()] += r.sec;
    for (const [k, v] of Object.entries(r.songs)) perSong.set(k, (perSong.get(k) || 0) + v);
  }
  // plays and the hour they happened in, from each song's play times. new finds: played for the very first time
  const playsOf = new Map(), hours = Array(24).fill(0);
  let finds = 0;
  for (const [k, r] of Object.entries(ST.data.songs)) {
    let n = 0;
    for (const t of r.log || []) if (t >= start && t < end) { n++; hours[new Date(t).getHours()]++; }
    if (n) playsOf.set(k, n);
    if (r.first >= start && r.first < end) finds++;
  }
  const songs = [...new Set([...perSong.keys(), ...playsOf.keys()])]
    .map((k) => ({ s: LIB.byPath.get(k), n: playsOf.get(k) || 0, sec: perSong.get(k) || 0 }))
    .filter((x) => x.s).sort((a, b) => b.n - a.n || b.sec - a.sec);
  const group = (keyOf, labelOf) => {
    const g = new Map();
    for (const x of songs) {
      const id = keyOf(x.s), e = g.get(id) || { label: labelOf(x.s), sec: 0, n: 0, songs: 0, s: x.s };
      e.sec += x.sec;
      e.n += x.n;
      e.songs++;
      if (!e.s.cover && x.s.cover) e.s = x.s;
      g.set(id, e);
    }
    return [...g.values()].sort((a, b) => b.sec - a.sec || b.n - a.n);
  };
  const artists = group((s) => artistOf(s).toLowerCase(), artistOf);
  const albums = group(albumKey, (s) => s.album || 'Unknown Album');
  const genres = group((s) => (s.genre || '').toLowerCase(), (s) => s.genre || '').filter((g) => g.label);
  const bigDay = perDay.reduce((a, b) => (b.sec > a.sec ? b : a), { t: 0, sec: 0 });
  // the same stretch of time just before, to compare with (only once this one is over)
  const prev = kind === 'year' ? wrRange('year', +key - 1) : wrRange('month', monthKey(start - 86400000));
  const prevSec = now >= end ? wrSecs(prev.start, prev.end) : 0;
  return { kind, key, label, start, end, soFar: now < end, sec, plays, finds, streak, active, days: perDay.length,
    perDay, perMonth, perWeekday, hours, songs, artists, albums, genres, bigDay, prevSec, prevLabel: prev.label };
}

// what kind of listener the numbers say you are
function wrPersona(D) {
  const tot = D.hours.reduce((a, b) => a + b, 0);
  const part = (a, b) => D.hours.slice(a, b).reduce((x, y) => x + y, 0) / Math.max(1, tot);
  const art = D.artists[0], top = D.songs[0], year = D.kind === 'year';
  if (tot >= 10 && part(0, 5) >= 0.2) return ['THE NIGHT SHIFT', `${Math.round(part(0, 5) * 100)}% of your listening happened between midnight and 5. The facility never sleeps, and apparently neither do you.`];
  if (art && D.sec && art.sec / D.sec >= 0.35) return ['THE LOYAL SUBJECT', `${esc(art.label)} filled ${Math.round((art.sec / D.sec) * 100)}% of your listening. Devotion like that is being studied.`];
  if (top && top.n >= (year ? 40 : 15)) return ['THE REPEAT OFFENDER', `"${esc(songTitle(top.s))}", ${top.n} times. The song has stopped resisting.`];
  if (D.finds >= 10 && D.finds >= D.songs.length * 0.4) return ['THE EXPLORER', `${D.finds} songs heard for the very first time. Curiosity is an excellent quality in a test subject.`];
  if (D.streak >= (year ? 30 : 14)) return ['THE ENDURANCE TEST', `${D.streak} days in a row without a single day of silence. Stamina noted.`];
  if (tot >= 10 && part(5, 12) >= 0.4) return ['THE EARLY SHIFT', `${Math.round(part(5, 12) * 100)}% of your listening happened before noon. Up before the turrets.`];
  if (tot >= 10 && part(18, 24) >= 0.5) return ['THE EVENING PROGRAM', `${Math.round(part(18, 24) * 100)}% of your listening happened after ${dayHour(18)}. The music comes out after dark.`];
  return ['THE CONTROL GROUP', 'No anomalies detected. Statistically, that is the most suspicious result of all.'];
}

// ---- the slides ----
const wrMin = (sec) => Math.round(sec / 60);
const wrLong = (sec) => {
  const m = wrMin(sec), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  if (d) return `${plural(d, 'day')}${h ? ` and ${plural(h, 'hour')}` : ''}`;
  return h ? `${plural(h, 'hour')}${m % 60 ? ` and ${plural(m % 60, 'minute')}` : ''}` : plural(m, 'minute');
};
// a number that counts up when its slide comes in
const wrCount = (n, cls = '') => `<b class="wr-n ${cls}" data-n="${n}">0</b>`;
// a cover, with a note behind it for when there's none (or it doesn't load: wrOpen takes broken ones away)
const wrCover = (s, cls = '') => `<div class="wr-art ${cls}"><span>♪</span>${s?.cover ? `<img src="${coverSrc(s)}" alt="">` : ''}</div>`;
// d: when it comes in (seconds after the slide)
const wa = (d) => `class="wa" style="--d:${d}s"`;

function wrSlides(D) {
  const S = [];
  const who = esc((profile.username || 'TEST SUBJECT').toUpperCase());
  const top = D.songs[0], art = D.artists[0], alb = D.albums[0], gen = D.genres[0];
  const what = D.kind === 'year' ? 'YEAR' : 'MONTH';
  S.push({ cls: 'intro', html: `
    <div class="wr-logo wa" style="--d:0s"><div class="logo"></div></div>
    <div ${wa(0.5)}><div class="wr-k">APERTURE TUNES</div></div>
    <div class="wr-title wa" style="--d:.8s">WRAPPED</div>
    <div ${wa(1.3)}><div class="wr-big2">${esc(D.label.toUpperCase())}${D.soFar ? ' <small>(SO FAR)</small>' : ''}</div></div>
    <div ${wa(1.8)}><div class="wr-k">SUBJECT: ${who}</div></div>
    <div class="wr-load wa" style="--d:2.2s"><span>&gt; PROCESSING YOUR RESULTS</span><i></i></div>` });

  const comp = D.prevSec > 600 ? Math.round(((D.sec - D.prevSec) / D.prevSec) * 100) : null;
  S.push({ cls: 'time', html: `
    <div ${wa(0.1)}><div class="wr-k">THIS ${what} YOU SPENT</div></div>
    <div class="wa wr-huge" style="--d:.4s">${wrCount(wrMin(D.sec))}</div>
    <div ${wa(0.7)}><div class="wr-k big">MINUTES IN TESTING</div></div>
    <div ${wa(1.6)}><p class="wr-p">That's ${wrLong(D.sec)} of music, over ${plural(D.active, 'day')}${D.days ? ` out of ${D.days}` : ''}.</p></div>
    ${comp !== null ? `<div ${wa(2.2)}><div class="wr-chip ${comp >= 0 ? 'up' : 'down'}">${comp >= 0 ? '▲' : '▼'} ${Math.abs(comp)}% ${comp >= 0 ? 'MORE' : 'LESS'} THAN ${esc(D.prevLabel.toUpperCase())}</div></div>` : D.soFar ? `<div ${wa(2.2)}><div class="wr-chip">AND COUNTING</div></div>` : ''}` });

  S.push({ cls: 'plays', html: `
    <div ${wa(0.1)}><div class="wr-k">THE TEST RESULTS</div></div>
    <div class="wr-trio">
      <div ${wa(0.4)}><div class="wr-cell">${wrCount(D.plays)}<span>SONGS PLAYED</span></div></div>
      <div ${wa(0.9)}><div class="wr-cell">${wrCount(D.songs.length)}<span>DIFFERENT SONGS</span></div></div>
      <div ${wa(1.4)}><div class="wr-cell">${wrCount(D.finds)}<span>NEW FINDS</span></div></div>
    </div>
    <div ${wa(2.2)}><p class="wr-p">${D.finds ? `${plural(D.finds, 'song')} you had never played before. ` : ''}${D.artists.length ? `${plural(D.artists.length, 'artist')} took part.` : ''}</p></div>` });

  if (top) S.push({ cls: 'top1', html: `
    <div ${wa(0.1)}><div class="wr-k">YOUR NUMBER ONE</div></div>
    <div class="wr-pop" style="--d:.5s">${wrCover(top.s, 'xl')}</div>
    <div ${wa(1.2)}><div class="wr-name">${esc(songTitle(top.s))}</div></div>
    <div ${wa(1.5)}><div class="wr-k">${esc((top.s.artist || 'Unknown Artist').toUpperCase())}</div></div>
    <div ${wa(2)}><div class="wr-chip">${top.n ? `${plural(top.n, 'PLAY').toUpperCase()} // ` : ''}${fmtHours(top.sec)}</div></div>
    <div ${wa(2.6)}><button class="cmd wr-btn" data-wplay="${esc(top.s.path)}">[ ▶ PLAY IT ]</button></div>` });

  if (D.songs.length > 1) {
    const list = D.songs.slice(0, 5), max = list[0].n || list[0].sec || 1;
    S.push({ cls: 'top5', html: `
      <div ${wa(0.1)}><div class="wr-k">THE ${what}'S MOST PLAYED</div></div>
      <div class="wr-list">${list.map((x, i) => `<div class="wr-row" style="--d:${0.4 + i * 0.35}s">
        <span class="wr-rk">${i + 1}</span>${wrCover(x.s, 'sm')}<div class="wr-rt"><div class="t">${esc(songTitle(x.s))}</div><div class="a">${esc(x.s.artist || 'Unknown Artist')}</div>
        <div class="wr-bar"><i style="--w:${((x.n || x.sec) / max) * 100}%"></i></div></div><span class="wr-rv">${x.n ? plural(x.n, 'PLAY').toUpperCase() : fmtHours(x.sec)}</span></div>`).join('')}</div>` });
  }

  if (art) {
    const pct = D.sec ? Math.round((art.sec / D.sec) * 100) : 0;
    S.push({ cls: 'artist', html: `
      <div ${wa(0.1)}><div class="wr-k">THE ARTIST YOU COULDN'T LEAVE ALONE</div></div>
      <div class="wr-artrow">
        <div class="wr-pop" style="--d:.4s"><div class="wr-ring" style="--p:${pct}">${wrCover(art.s, 'ring')}<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56"/><circle class="v" cx="60" cy="60" r="56"/></svg></div></div>
        <div class="wr-artinfo">
          <div ${wa(0.9)}><div class="wr-name">${esc(art.label)}</div></div>
          <div ${wa(1.3)}><div class="wr-k">${wrCount(pct, 'inl')}% OF EVERYTHING YOU HEARD</div></div>
          <div ${wa(1.7)}><p class="wr-p">${fmtHours(art.sec)} with ${plural(art.songs, 'song')} of theirs.</p></div>
        </div>
      </div>
      ${D.artists.length > 1 ? `<div class="wr-also wa" style="--d:2.3s"><span>ALSO:</span> ${D.artists.slice(1, 5).map((a) => `<em>${esc(a.label)}</em>`).join(' // ')}</div>` : ''}` });
  }

  if (alb || gen) S.push({ cls: 'albgen', html: `
    <div ${wa(0.1)}><div class="wr-k">ON REPEAT</div></div>
    <div class="wr-duo">
      ${alb ? `<div class="wr-card wa" style="--d:.4s">${wrCover(alb.s, 'lg')}<div class="wr-k">TOP ALBUM</div><div class="wr-name sm">${esc(alb.label)}</div><div class="wr-k">${esc(artistOf(alb.s).toUpperCase())} // ${fmtHours(alb.sec)}</div></div>` : ''}
      ${gen ? `<div class="wr-card wa" style="--d:.9s"><div class="wr-genre">${esc(gen.label.toUpperCase())}</div><div class="wr-k">TOP GENRE</div><div class="wr-k">${fmtHours(gen.sec)}${D.sec ? ` // ${Math.round((gen.sec / D.sec) * 100)}% OF THE ${what}` : ''}</div>
        ${D.genres.length > 1 ? `<div class="wr-gl">${D.genres.slice(1, 4).map((g) => `<span>${esc(g.label.toUpperCase())}</span>`).join('')}</div>` : ''}</div>` : ''}
    </div>` });

  const tot = D.hours.reduce((a, b) => a + b, 0);
  if (tot >= 3) {
    const maxH = Math.max(...D.hours), peak = D.hours.indexOf(maxH);
    const day = D.perWeekday.indexOf(Math.max(...D.perWeekday));
    S.push({ cls: 'hours', html: `
      <div ${wa(0.1)}><div class="wr-k">WHEN YOU TEST</div></div>
      <div class="wr-hours">${D.hours.map((h, i) => `<i class="${i === peak ? 'pk' : ''}" style="--h:${Math.max(h ? 4 : 1, (h / maxH) * 100)}%;--i:${i}"></i>`).join('')}</div>
      <div class="wr-hlab">${dayAxis()}</div>
      <div ${wa(1.8)}><div class="wr-big2">PEAK HOUR: ${dayHour(peak)}</div></div>
      ${D.perWeekday[day] > 0 ? `<div ${wa(2.3)}><p class="wr-p">Your favourite day to listen: ${WR_DAYS[day].toLowerCase()}.</p></div>` : ''}` });
  }

  if (D.kind === 'year') {
    const maxM = Math.max(1, ...D.perMonth), bm = D.perMonth.indexOf(Math.max(...D.perMonth));
    S.push({ cls: 'months', html: `
      <div ${wa(0.1)}><div class="wr-k">THE YEAR, MONTH BY MONTH</div></div>
      <div class="wr-months">${D.perMonth.map((s, i) => `<div class="m ${i === bm && s ? 'pk' : ''}" style="--i:${i}"><i style="--h:${Math.max(s ? 3 : 0, (s / maxM) * 100)}%"></i><span>${MONTH_NAMES[i].slice(0, 3)}</span></div>`).join('')}</div>
      ${D.perMonth[bm] ? `<div ${wa(1.8)}><div class="wr-big2">${MONTH_NAMES[bm]} WAS THE BIGGEST: ${fmtHours(D.perMonth[bm])}</div></div>` : ''}` });
  }

  if (D.bigDay.sec > 0) S.push({ cls: 'days', html: `
    <div class="wr-duo">
      <div class="wr-card wa" style="--d:.2s"><div class="wr-k">LONGEST STREAK</div><div class="wr-huge sm">${wrCount(D.streak)}</div><div class="wr-k">${D.streak === 1 ? 'DAY' : 'DAYS IN A ROW'}</div></div>
      <div class="wr-card wa" style="--d:.8s"><div class="wr-k">BIGGEST DAY</div><div class="wr-huge sm">${wrCount(wrMin(D.bigDay.sec))}</div><div class="wr-k">MINUTES ON ${fmtDay(D.bigDay.t)}</div></div>
    </div>
    <div ${wa(1.6)}><p class="wr-p">${D.streak >= 7 ? 'A whole week and more without a silent day. Remarkable dedication to science.' : D.bigDay.sec >= 4 * 3600 ? 'Please remember to blink.' : 'Steady, measured testing. The facility approves.'}</p></div>` });

  const [pname, ptext] = wrPersona(D);
  S.push({ cls: 'persona', html: `
    <div ${wa(0.1)}><div class="wr-k">TEST SUBJECT CLASSIFICATION</div></div>
    <div class="wr-stamp" style="--d:.7s">${pname}</div>
    <div ${wa(1.8)}><p class="wr-p">${ptext}</p></div>` });

  S.push({ cls: 'sum', stay: true, html: `
    <div class="wr-sum wa" style="--d:.1s">
      <div class="wr-sh"><div class="logo"></div><div><div class="wr-k">APERTURE TUNES WRAPPED</div><div class="wr-name sm">${esc(D.label.toUpperCase())}${D.soFar ? ' (SO FAR)' : ''}</div></div><div class="wr-k">${who}</div></div>
      <div class="wr-sg">
        <div><span>MINUTES</span><b>${wrMin(D.sec).toLocaleString()}</b></div>
        <div><span>SONGS PLAYED</span><b>${D.plays.toLocaleString()}</b></div>
        <div><span>NEW FINDS</span><b>${D.finds}</b></div>
        <div><span>CLASSIFIED AS</span><b class="sm">${pname.replace(/^THE /, '')}</b></div>
      </div>
      <div class="wr-sc">
        <div><div class="wr-k">TOP SONGS</div>${D.songs.slice(0, 5).map((x, i) => `<p><em>${i + 1}</em>${esc(songTitle(x.s))}</p>`).join('') || '<p>--</p>'}</div>
        <div><div class="wr-k">TOP ARTISTS</div>${D.artists.slice(0, 5).map((x, i) => `<p><em>${i + 1}</em>${esc(x.label)}</p>`).join('') || '<p>--</p>'}</div>
      </div>
    </div>
    <div class="wr-acts wa" style="--d:.6s">${D.songs.length ? `<button class="cmd wr-btn" data-wplayall="1">[ ▶ PLAY YOUR TOP ${Math.min(20, D.songs.length)} ]</button>` : ''}<button class="cmd wr-btn" data-wagain="1">[ WATCH AGAIN ]</button><button class="cmd wr-btn" data-wclose="1">[ CLOSE ]</button></div>` });
  return S;
}

// ---- the show ----
function wrOpen(kind, key) {
  if (!ST.data) return;
  const D = wrData(kind, key);
  if (D.sec < 60) return toast('> NOT ENOUGH LISTENING IN THERE FOR A WRAPPED.');
  wrClose();
  const slides = wrSlides(D);
  const el = document.createElement('div');
  el.className = 'wr';
  el.innerHTML = `<div class="wr-bg"><div class="logo"></div>${Array.from({ length: 16 }, (_, i) => `<i style="--x:${(i * 61) % 100}%;--s:${6 + ((i * 7) % 9)}s;--dl:${-((i * 13) % 11)}s;--z:${2 + (i % 4)}px"></i>`).join('')}</div>
    <div class="wr-prog">${slides.map(() => '<b><i></i></b>').join('')}</div>
    <button class="wr-x" title="Close (Esc)">✕</button>
    ${slides.map((s, i) => `<section class="wr-s wrs-${s.cls}" data-i="${i}">${s.html}</section>`).join('')}
    <div class="wr-hint">CLICK FOR THE NEXT // LEFT SIDE GOES BACK // HOLD TO PAUSE // ESC CLOSES</div>`;
  el.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
  screen.appendChild(el);
  WR.show = { el, D, slides, i: -1, held: 0, pressAt: 0 };
  wrGo(0);
  requestAnimationFrame(() => el.classList.add('open'));
}
function wrClose() {
  const s = WR.show;
  if (!s) return;
  WR.show = null;
  s.el.classList.add('closing');
  setTimeout(() => s.el.remove(), 350);
}
function wrGo(i) {
  const s = WR.show;
  if (!s || i < 0 || i >= s.slides.length) return;
  const secs = $$('.wr-s', s.el), bars = $$('.wr-prog b', s.el);
  secs.forEach((x, n) => { x.classList.toggle('on', n === i); x.classList.toggle('gone', n !== i && n === s.i); });
  bars.forEach((b, n) => { b.className = n < i ? 'done' : n === i ? (s.slides[i].stay || still('wrap') ? 'done' : 'run') : ''; });
  s.i = i;
  s.el.style.setProperty('--wc', wrCol(i));
  s.el.classList.remove('paused');
  // a slide that comes back plays its animations from the start again
  const cur = secs[i];
  cur.querySelectorAll('.wa, .wr-pop, .wr-row, .wr-stamp, .wr-hours, .wr-months').forEach((x) => { x.style.animation = 'none'; void x.offsetWidth; x.style.animation = ''; });
  cur.classList.remove('go');
  void cur.offsetWidth;
  cur.classList.add('go');
  // the numbers count up (with WRAPPED cut in OPTIMIZATION they're just there, and the next slide waits for a click)
  for (const n of cur.querySelectorAll('[data-n]')) {
    const to = +n.dataset.n, t0 = performance.now() + 450, dur = Math.min(1800, 600 + to * 3);
    if (still('wrap')) { n.textContent = to.toLocaleString(); continue; }
    n.textContent = '0';
    const step = (t) => {
      if (!n.isConnected || WR.show?.i !== i) return;
      const k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 4);
      n.textContent = Math.round(to * e).toLocaleString();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
const wrNext = () => { const s = WR.show; if (s && s.i < s.slides.length - 1) wrGo(s.i + 1); };
const wrPrev = () => { const s = WR.show; if (s) wrGo(Math.max(0, s.i - 1)); };
// a slide's time runs out: the next one
document.addEventListener('animationend', (e) => {
  if (e.animationName === 'wrRun' && WR.show && e.target.closest('.wr-prog b.run')) wrNext();
});
document.addEventListener('pointerdown', (e) => {
  const s = WR.show;
  if (!s || !s.el.contains(e.target) || e.button !== 0 || e.target.closest('button')) return;
  s.pressAt = performance.now();
  // holding stops the clock
  s.held = setTimeout(() => s.el.classList.add('paused'), 220);
});
document.addEventListener('pointerup', (e) => {
  const s = WR.show;
  if (!s || !s.pressAt) return;
  clearTimeout(s.held);
  const quick = performance.now() - s.pressAt < 220;
  s.pressAt = 0;
  s.el.classList.remove('paused');
  if (!quick || !s.el.contains(e.target) || e.target.closest('button')) return;
  const r = s.el.getBoundingClientRect();
  if (e.clientX < r.left + r.width * 0.3) wrPrev(); else wrNext();
});
document.addEventListener('click', (e) => {
  const s = WR.show;
  if (!s || !s.el.contains(e.target)) return;
  const b = e.target.closest('button');
  if (!b) return;
  if (b.classList.contains('wr-x') || b.dataset.wclose) wrClose();
  else if (b.dataset.wagain) wrGo(0);
  else if (b.dataset.wplay) { playOrQueue(b.dataset.wplay); toast('> PLAYING YOUR NUMBER ONE.'); }
  else if (b.dataset.wplayall) { playPaths(s.D.songs.slice(0, 20).map((x) => x.s.path)); toast('> YOUR TOP SONGS ARE PLAYING.'); }
});
// Esc closes, the arrows go back and forth (before anything else hears those keys)
document.addEventListener('keydown', (e) => {
  if (!WR.show) return;
  if (e.key === 'Escape') wrClose();
  else if (e.key === 'ArrowRight') wrNext();
  else if (e.key === 'ArrowLeft') wrPrev();
  else return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
document.addEventListener('view', () => wrClose());

// ---- STATISTICS > WRAPPED: every month and year there's listening in ----
function wrSummary(start, end) {
  let sec = 0;
  const per = new Map();
  for (const [k, r] of Object.entries(ST.data.days)) {
    const [y, m, d] = k.split('-').map(Number), t = new Date(y, m - 1, d).getTime();
    if (t < start || t >= end) continue;
    sec += r.sec;
    for (const [p, v] of Object.entries(r.songs)) {
      const s = LIB.byPath.get(p);
      if (s) per.set(artistOf(s), (per.get(artistOf(s)) || 0) + v);
    }
  }
  return { sec, artist: [...per].sort((a, b) => b[1] - a[1])[0]?.[0] || '' };
}
function wrCard(kind, key, i, big = false) {
  const r = wrRange(kind, key), sum = wrSummary(r.start, r.end), soFar = Date.now() < r.end;
  return `<button class="wrc ${big ? 'big' : ''}" data-wk="${kind}" data-wv="${key}" style="--wc:${wrCol(i)}">
    <span class="wrc-k">${kind === 'year' ? 'YEARLY' : 'MONTHLY'} WRAPPED${soFar ? ' // SO FAR' : ''}</span>
    <span class="wrc-t">${esc(r.label.toUpperCase())}</span>
    <span class="wrc-s">${fmtHours(sum.sec)}${sum.artist ? ` // ${esc(sum.artist.toUpperCase())}` : ''}</span>
    <span class="wrc-p">▶</span></button>`;
}
function renderWrappedHub() {
  const months = reportMonths();
  if (!months.length) {
    $('#statsBody').innerHTML = '<div class="empty big">&gt; No listening history yet. Your first Wrapped shows up after you\'ve played some music.</div>';
    return;
  }
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const last = lastMonthKey(), lastMonth = months.includes(last) ? last : months[0];
  $('#statsBody').innerHTML = `
    <div class="wrh-head"><div class="glow"><div class="logo"></div></div><div><div class="wrh-t">APERTURE TUNES WRAPPED</div>
      <div class="wrh-s">Your listening, played back to you as a short show. Pick a month or a year.</div></div></div>
    <div class="wrh-feat">${wrCard('year', years[0], 0, true)}${wrCard('month', lastMonth, 1, true)}</div>
    <div class="ch">YEARS</div><div class="wrh-list">${years.map((y, i) => wrCard('year', y, i + 2)).join('')}</div>
    <div class="ch">MONTHS</div><div class="wrh-list">${months.map((m, i) => wrCard('month', m, i + 3)).join('')}</div>`;
}
$('#statsBody').addEventListener('click', (e) => {
  const c = e.target.closest('.wrc[data-wk]');
  if (c) wrOpen(c.dataset.wk, c.dataset.wv);
});

// a new month (and in December, the year): a note that its Wrapped is ready (once)
function wrappedReadyNote() {
  if (!ST.data) return;
  const months = reportMonths(), last = lastMonthKey(), now = new Date();
  const notes = [];
  if (profile.wrappedSeen !== last && months.includes(last)) { notes.push(`> YOUR ${MONTH_NAMES[+last.slice(5) - 1]} WRAPPED IS READY // STATISTICS > WRAPPED`); saveProfile({ wrappedSeen: last }); }
  // the year: from the 1st of December, or the first week of January for the year before
  const y = now.getMonth() === 11 ? now.getFullYear() : now.getMonth() === 0 && now.getDate() <= 7 ? now.getFullYear() - 1 : 0;
  if (y && profile.wrappedYear !== y && months.some((m) => m.startsWith(`${y}-`))) { notes.push(`> YOUR ${y} WRAPPED IS READY // STATISTICS > WRAPPED`); saveProfile({ wrappedYear: y }); }
  // after the monthly report's own note
  notes.forEach((n, i) => setTimeout(() => toast(n), 3600 + i * 2400));
}
