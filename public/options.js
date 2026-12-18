// ===== OPTIONS: the sections, the search and the list of what LIGHT keeps moving =====
// what each setting does lives where it's used (app.js), this only finds and shows them

// ---- sections: one at a time, or everything that fits the search ----
const OPT = { sec: 'music', find: '' };
function optsDraw() {
  const words = OPT.find.toLowerCase().split(/\s+/).filter(Boolean);
  let hits = 0;
  for (const s of $$('#optList section')) {
    let n = 0;
    for (const o of $$('.opt', s)) {
      const text = `${s.querySelector('h3').textContent} ${o.dataset.find || ''} ${o.textContent}`.toLowerCase();
      const ok = words.every((w) => text.includes(w));
      o.hidden = !ok;
      if (ok) n++;
    }
    s.hidden = words.length ? !n : s.dataset.sec !== OPT.sec;
    $(`#optNav [data-sec="${s.dataset.sec}"]`).classList.toggle('on', !s.hidden);
    hits += n;
  }
  $('#optNone').hidden = hits > 0;
  if (!hits) $('#optNone').textContent = `> NOTHING IN THE OPTIONS FITS "${OPT.find.trim()}".`;
  fxDraw();
}
function optsOpen(sec) {
  OPT.sec = sec;
  OPT.find = $('#optFind').value = '';
  saveProfile({ optSec: sec });
  optsDraw();
  $('#optList').scrollTop = 0;
}
$('.view[data-view="opts"]').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-sec]');
  if (b) optsOpen(b.dataset.sec);
});
$('#optFind').addEventListener('input', (e) => { OPT.find = e.target.value; optsDraw(); $('#optList').scrollTop = 0; });
// Esc empties the search before it leaves the page
$('#optFind').addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !e.target.value) return;
  e.preventDefault();
  e.stopPropagation();
  OPT.find = e.target.value = '';
  optsDraw();
});
document.addEventListener('view', (e) => {
  if (e.detail !== 'opts') return;
  if ($(`#optList section[data-sec="${profile.optSec}"]`)) OPT.sec = profile.optSec;
  OPT.find = $('#optFind').value = '';
  optsDraw();
});

// ---- OPTIMIZATION: what's cut and what stays. what's ticked moves. everything ticked is the same as before LIGHT
// existed (profile.lightFx off: nothing gets stopped at all), anything unticked switches LIGHT on with the ticks as
// what it keeps (profile.fxKeep, see still() in app.js) ----
// work: how much the PC does for it, measured on its own with music playing (graphics card + one processor core): 3 is
// over 50%, 2 over 10%, 1 less, on the screen where it's the most. 0: only for the moment you see it
const FX = [
  ['scope', 'OSCILLOSCOPE', 'The wave on NOW PLAYING. Cut, it holds one picture per song.', 3],
  ['glow', 'ROLLING GLOW', 'The band of light that rolls down the screen, and the faint flicker.', 3],
  ['dots', 'MOVING DOTS', 'The little display of dots in the top right corner.', 3],
  ['deck', 'RECORD, CASSETTE AND APERTURE', 'They turn and move with the music on NOW PLAYING.', 3],
  ['logo', 'TURNING LOGO', 'The logo in the top right corner.', 2],
  ['blink', 'BLINKING', 'Cursors, songs being scanned in the tagger, and the lamps on the cassette.', 2],
  ['slide', 'SLIDING AND FADING', 'Lyrics that glide, panels that slide into place, covers and buttons that fade.', 1],
  ['type', 'TYPED TITLES', "A new song's name gets typed in letter by letter.", 1],
  ['boot', 'START-UP ANIMATION', 'The terminal and the rolling logo when the app opens.', 0],
  ['wrap', 'WRAPPED', 'The animations in the Wrapped show.', 0],
];
const FX_WORK = ["Only works while it's on the screen", 'Little work', 'Some work, all the time', 'A lot of work, all the time'];
const fxKept = () => (profile.lightFx ? profile.fxKeep || {} : Object.fromEntries(FX.map(([k]) => [k, true])));
function fxDraw() {
  const keep = fxKept(), n = FX.filter(([k]) => keep[k]).length;
  const box = $('#optKeep');
  if (!box.firstChild) {
    box.innerHTML = FX.map(([k, name, what, work]) => `<label class="keep"><input type="checkbox" data-keep="${k}"><span class="kb"></span><span class="nm">${name}<small>${what}</small></span>`
      + `<span class="work" title="${FX_WORK[work]}">${'<i class="on"></i>'.repeat(work)}${'<i></i>'.repeat(3 - work)}</span><b class="st"></b></label>`).join('');
  }
  for (const i of $$('[data-keep]', box)) {
    i.checked = !!keep[i.dataset.keep];
    i.parentElement.classList.toggle('on', i.checked);
    i.parentElement.querySelector('.st').textContent = i.checked ? 'KEPT' : 'CUT';
  }
  $('#optKeepSay').textContent = n === FX.length ? '> EVERYTHING MOVES' : n ? `> ${n} OF ${FX.length} KEPT` : '> EVERYTHING IS CUT';
  // altogether: every block of the small bars, filled for each one that's cut
  const all = FX.reduce((a, f) => a + f[3], 0), off = FX.reduce((a, [k, , , w]) => a + (keep[k] ? 0 : w), 0), pct = Math.round((off / all) * 100);
  $('#optFxSum').innerHTML = `<span class="lb">STRESS TAKEN OFF YOUR PC</span><span class="work" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Stress taken off your PC">${'<i class="on"></i>'.repeat(off)}${'<i></i>'.repeat(all - off)}</span><b>${pct}%</b>`;
  $('#optFxSum').title = `${off} of the ${all} blocks of work in the list are cut`;
}
function fxKeep(keep) {
  saveProfile({ lightFx: !FX.every(([k]) => keep[k]), fxKeep: keep });
  fxDraw();
  movesDraw();
  sendMini(); // the mini player follows
}
$('#optKeep').addEventListener('change', (e) => {
  const k = e.target.dataset.keep;
  if (k) fxKeep({ ...fxKept(), [k]: e.target.checked });
});
$$('[data-keepall]').forEach((b) => b.addEventListener('click', () => fxKeep(b.dataset.keepall === '1' ? Object.fromEntries(FX.map(([k]) => [k, true])) : {})));
