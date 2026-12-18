// ===== the SPOTIFY tab: Spotify's web player inside the app =====
// off until you switch it on (options: MUSIC > SPOTIFY TAB). it's open.spotify.com in its own little browser with its
// own storage (main.js), so you log in once and it remembers you. it keeps playing when you go to another screen.
// Spotify's music is copy-protected with Widevine: the first time, the app has to fetch Google's Widevine module
// before anything plays. when Spotify starts playing, the music player here pauses, and the other way round
const SP = { wv: null, loaded: false, playing: false, opening: false };
const SP_HOME = 'https://open.spotify.com/';

function spStatus(txt, retry = false) {
  const s = $('#spStatus');
  s.hidden = !txt;
  s.innerHTML = txt ? `<div>${esc(txt)}<span class="cursor">_</span></div>${retry ? '<button class="cmd bx" id="spRetry">[ TRY AGAIN ]</button>' : ''}` : '';
  $('#spRetry')?.addEventListener('click', () => {
    spClose();
    spOpen();
  });
}
// the side menu entry and the option follow the setting. switched on, the music player here steps aside (style.css:
// sponly): under PLAYER there's only SPOTIFY, the play bar goes, and your own music stops. switched off, everything comes
// back and Spotify is closed completely (and stops)
// (app.js sends these screens to Spotify while it's on)
const SP_PLAYER = ['np', 'lib', 'album', 'queue', 'eq', 'stats', 'pl'];
function spDraw() {
  const on = !!profile.spotify;
  $('#navSpotify').hidden = !on;
  $('#optSpForget').hidden = !desktop;
  document.documentElement.classList.toggle('sponly', on);
  if (!on) {
    spClose();
    if (view === 'spotify') showView('lib');
  }
}
// switched on just now: your own music stops, and a screen of the player that's open gives way to Spotify
function spSwitchedOn() {
  if (P.playing) togglePlay();
  if (SP_PLAYER.includes(view)) showView('spotify');
}
function spClose() {
  SP.wv?.remove();
  Object.assign(SP, { wv: null, loaded: false, playing: false });
}
async function spOpen() {
  if (!desktop) {
    spStatus('');
    $('#spBody').innerHTML = `<div class="spmsg">&gt; SPOTIFY ONLY WORKS IN THE DESKTOP APP.<br><br>Spotify doesn't let itself be shown inside a web page. Open Aperture Tunes itself and it's right there.</div>`;
    return;
  }
  if (SP.wv || SP.opening) return;
  SP.opening = true;
  spStatus("> LOADING WIDEVINE, THE COPY PROTECTION SPOTIFY'S MUSIC USES");
  const r = await window.aperture.spotifyReady();
  SP.opening = false;
  if (!profile.spotify || SP.wv) return;
  if (!r.ok) return spStatus(`> WIDEVINE DIDN'T LOAD${r.why ? ` (${r.why.toUpperCase()})` : ''}. SPOTIFY CAN'T PLAY WITHOUT IT. CHECK THE INTERNET.`, true);
  const wv = document.createElement('webview');
  wv.className = 'spwv';
  wv.setAttribute('partition', 'persist:spotify');
  wv.setAttribute('allowpopups', '');
  wv.setAttribute('src', SP_HOME);
  wv.addEventListener('did-start-loading', () => { if (!SP.loaded) spStatus('> ESTABLISHING UPLINK TO SPOTIFY'); });
  wv.addEventListener('did-stop-loading', () => {
    if (!SP.failed) spStatus('');
    SP.loaded = true;
    SP.failed = false;
  });
  wv.addEventListener('did-fail-load', (e) => {
    // -3 is a load that got replaced by another one, not a real failure
    if (e.errorCode === -3 || !e.isMainFrame) return;
    SP.failed = true;
    spStatus(`> UPLINK FAILED (${e.errorDescription || e.errorCode}). CHECK THE INTERNET.`, true);
  });
  // one music at a time: Spotify starting pauses the player here
  wv.addEventListener('media-started-playing', () => {
    SP.playing = true;
    if (P.playing) togglePlay();
  });
  wv.addEventListener('media-paused', () => { SP.playing = false; });
  // a click into Spotify's page doesn't reach this one, but it does move the focus there
  wv.addEventListener('focus', () => spMenu(false));
  $('#spBody').appendChild(wv);
  SP.wv = wv;
}
// ---- the whole screen for Spotify, like the compiler: no side menu, no logo and dials, and no player bar (Spotify has
// its own). ☰ MENU brings the side menu back on top, a click anywhere else puts it away again ----
function spMenu(on) {
  const r = document.documentElement.classList;
  if (r.contains('spmenu') === on) return false;
  r.toggle('spmenu', on);
  $('#spMenu').classList.toggle('on', on);
  return true;
}
$('#spMenu').addEventListener('click', (e) => {
  e.stopPropagation();
  spMenu(!document.documentElement.classList.contains('spmenu'));
});
document.addEventListener('mousedown', (e) => { if (!e.target.closest('#side, #spMenu, .ctx, .dlg')) spMenu(false); });
// ...and the player here starting pauses Spotify: its own pause button if it can find it, otherwise its sound
document.addEventListener('player', () => {
  if (!P.playing || !SP.playing || !SP.wv) return;
  SP.wv.executeJavaScript(`(() => {
    const b = document.querySelector('[data-testid="control-button-playpause"]');
    if (b && /pause/i.test(b.getAttribute('aria-label') || '')) return b.click();
    document.querySelectorAll('video, audio').forEach((m) => m.pause());
  })()`).catch(() => {});
});
const spCur = () => SP.wv;
$('#spBack').addEventListener('click', () => { if (spCur()?.canGoBack()) spCur().goBack(); });
$('#spHome').addEventListener('click', () => spCur()?.loadURL(SP_HOME));
$('#spReload').addEventListener('click', () => spCur()?.reload());
// logging out: everything Spotify saved on this PC goes (the login, its settings, what it had cached)
$('#optSpForget').addEventListener('click', async () => {
  spClose();
  await window.aperture?.spotifyForget();
  toast('> LOGGED OUT OF SPOTIFY. NOTHING OF IT IS LEFT ON THIS PC.');
});
// Spotify's own page doesn't need the scanlines over it, they only make its small text harder to read
document.addEventListener('view', (e) => {
  document.documentElement.classList.toggle('spfull', e.detail === 'spotify');
  spMenu(false);
  document.documentElement.classList.toggle('noscan', e.detail === 'spotify');
  if (e.detail === 'spotify') {
    spOpen();
    setTimeout(() => SP.wv?.focus(), 50);
  }
});
