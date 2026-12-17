// ===== WHAT'S NEW: once after every update, a window with what changed =====
// it shows up by itself the first time the app opens on a new version, and never again until the next one.
// options (WINDOW > WHAT'S NEW) brings it back any time. profile.newsSeen is the version it was last shown for.
// someone who's only just installed the app doesn't get it: there's nothing new to them yet
// this list gets written again for every update
const NEWS = {
  items: [
    ['PINK AND PURPLE', 'Two new screen colours next to amber and blue. Try them right here, or later in ⚙ OPTIONS > LOOK > SCREEN COLOUR.', 'colours'],
    ['NEON AT THE TOP', 'The logo and the clock at the top now glow white, like neon tubes. Liked them the way they were? ⚙ OPTIONS > LOOK > TOP OF THE SCREEN.'],
    ['COVERS IN THEIR REAL COLOURS', 'Album covers now show their real colours. Liked them tinted to match the screen? ⚙ OPTIONS > LOOK > COVER ART COLOURS brings the tint back.'],
    ['SPOTIFY, INSIDE THE APP', "An optional SPOTIFY tab: log in once and listen to Spotify right here, next to your own music. It's off until you switch it on, here's how:", 'spotify'],
    ['THIS WINDOW', "It shows up once after every update, with what's new. Want to see it again? ⚙ OPTIONS > WINDOW > WHAT'S NEW."],
  ],
  spotify: [
    'Open <b>⚙ OPTIONS</b> at the bottom of the side menu and go to <b>MUSIC</b>.',
    'At <b>SPOTIFY TAB</b>, click <b>[ SHOW IT ]</b>.',
    '<b>SPOTIFY</b> shows up in the side menu, right above NOW PLAYING. Click it and log in with your Spotify account. It gets the whole window, <b>[ ☰ MENU ]</b> at the top brings the side menu back.',
  ],
};
const newsVersion = () => APP_VERSION.split('.').slice(0, 2).join('.');

function newsShow() {
  $('.dlg.pop')?.remove();
  const item = ([title, text, extra]) => `<div class="nwitem"><div class="nwh">&gt; ${esc(title)}</div><div class="nwt">${esc(text)}</div>${
    extra === 'colours' ? `<div class="nwcol">${Object.keys(THEMES).map((k) => `<button class="cmd nwsw" data-theme="${k}" style="--sw:${THEMES[k].main}"><i></i>${k.toUpperCase()}</button>`).join('')}</div>` : ''}${
    extra === 'spotify' ? `<ol class="nwsteps">${NEWS.spotify.map((s) => `<li>${s}</li>`).join('')}</ol>
      <div class="nwnote">The first time, the app fetches Widevine, the copy protection Spotify's music uses. That takes a few seconds and needs the internet.</div>` : ''}</div>`;
  screen.insertAdjacentHTML('beforeend', `<div class="dlg pop newsdlg" id="newsDlg"><div class="dlgbox xwide"><div class="t">APERTURE TUNES ${esc(newsVersion())} // WHAT'S NEW<button class="cmd" id="newsX">[ X ]</button></div>
    <div class="b">${NEWS.items.map(item).join('')}
      <div class="act"><button class="cmd" id="newsGo">[ TAKE ME TO THE SPOTIFY OPTION ]</button><button class="cmd hot" id="newsOk">[ GOT IT ]</button></div></div></div></div>`);
  const dlg = $('#newsDlg');
  dlg.querySelector('.nwcol').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    saveProfile({ theme: b.dataset.theme });
    applyLayout();
    sendMini();
  });
  $('#newsOk').addEventListener('click', () => dlg.remove());
  $('#newsX').addEventListener('click', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.remove(); });
  $('#newsGo').addEventListener('click', () => {
    dlg.remove();
    showView('opts');
    optsOpen('music');
    const row = $('#optSpotify').closest('.opt');
    row.scrollIntoView({ block: 'center' });
    row.classList.add('flash');
    setTimeout(() => row.classList.remove('flash'), 2400);
  });
  applyTheme(); // the colour buttons show which one is on
}
// at start-up, after the boot screen
function newsCheck() {
  if (!APP_VERSION || profile.newsSeen === APP_VERSION) return;
  const fresh = !profile.username && !profile.newsSeen; // a first install
  saveProfile({ newsSeen: APP_VERSION });
  if (!fresh) newsShow();
}
$('#optNews').addEventListener('click', newsShow);
