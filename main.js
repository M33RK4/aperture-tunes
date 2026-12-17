import { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, screen, session, components } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer, OUTPUT, KEY, KEY_COOKIE } from './server.js';
import { statsMerge } from './public/statsmerge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICON = path.join(__dirname, 'build', 'icon.png');

if (!app.requestSingleInstanceLock()) app.quit();

let win, mini, tray, port;
let quitting = false;
let lastState = null; // what's playing, so the mini player and tray can show it

// your username, settings, playlists and queue get saved in %APPDATA%\Aperture Tunes\profile.json
const profileFile = () => path.join(app.getPath('userData'), 'profile.json');
let profile = null;
function readProfile() {
  if (!profile) {
    try {
      profile = JSON.parse(fs.readFileSync(profileFile(), 'utf8'));
    } catch {
      profile = {};
    }
  }
  return profile;
}
function writeProfile(patch) {
  profile = { ...readProfile(), ...patch };
  fs.mkdirSync(path.dirname(profileFile()), { recursive: true });
  fs.writeFileSync(profileFile(), JSON.stringify(profile));
  return profile;
}

// listening statistics live in their own file next to it, it gets big over time
const statsFile = () => path.join(app.getPath('userData'), 'stats.json');
function readStats() {
  try {
    return JSON.parse(fs.readFileSync(statsFile(), 'utf8'));
  } catch {
    return null;
  }
}
function writeStats(data) {
  fs.mkdirSync(path.dirname(statsFile()), { recursive: true });
  // written to a temp file first so a crash mid-write can't wipe the history (with its own name: another copy of the
  // app may be saving at the same moment)
  const tmp = `${statsFile()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, statsFile());
}
// another copy of Aperture Tunes may have saved to the same file since this one last read it: what's in the file now,
// plus what was listened to here since then (public/statsmerge.js). gives back what the file holds afterwards
function saveStats(base, mine) {
  const out = statsMerge(base, mine, readStats());
  writeStats(out);
  return out;
}

const keepInside = (b) => (b && screen.getAllDisplays().some((d) => b.x >= d.bounds.x - 50 && b.y >= d.bounds.y - 50 && b.x < d.bounds.x + d.bounds.width && b.y < d.bounds.y + d.bounds.height) ? b : null);

async function createWindow() {
  process.env.APERTURE_DATA = app.getPath('userData');
  process.env.APERTURE_MUSIC = app.getPath('music');
  port = await startServer(0);
  // the server's key (see server.js), for this run only. the app's windows send it along by themselves, nothing
  // else on the pc has it
  await session.defaultSession.cookies.set({ url: `http://127.0.0.1:${port}`, name: KEY_COOKIE, value: KEY, httpOnly: true, sameSite: 'strict' });
  win = new BrowserWindow({
    width: 1200,
    height: 740,
    minWidth: 960,
    minHeight: 600,
    frame: false,
    backgroundColor: '#140f06',
    title: 'Aperture Tunes',
    icon: ICON,
    show: false,
    // keeps the music and crossfades going when the window is hidden in the tray. webviewTag is for the SPOTIFY tab
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false, webviewTag: true },
  });
  win.once('ready-to-show', () => win.show());
  // keep everything in this window, any web links open in your normal browser. only web links: anything else
  // (file:, or another app's link type) could start a program
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // closing can mean quit, hide to the tray, or swap to the mini player (set in options)
  win.on('close', (e) => {
    if (quitting) return;
    const mode = readProfile().closeMode || 'quit';
    if (mode === 'quit') return;
    e.preventDefault();
    win.hide();
    if (mode === 'mini') openMini();
    else showTray();
  });
  // in the tray, minimised or behind the mini player nobody sees this window, but it isn't slowed down there (see
  // backgroundThrottling), so the page gets told: it stops drawing until it's back. the music doesn't notice
  for (const e of ['show', 'hide', 'minimize', 'restore']) win.on(e, () => { if (!win.isDestroyed()) win.webContents.send('awake', win.isVisible() && !win.isMinimized()); });
  win.loadURL(`http://127.0.0.1:${port}/`);
}

function showMain() {
  if (!win) return;
  win.show();
  if (win.isMinimized()) win.restore();
  win.focus();
  if (mini) mini.close();
  if (tray) {
    tray.destroy();
    tray = null;
  }
}

function quit() {
  quitting = true;
  app.quit();
}

const media = (cmd) => win?.webContents.send('media', cmd);

function trayMenu() {
  const playing = lastState?.playing;
  return Menu.buildFromTemplate([
    { label: lastState?.title ? `${lastState.title} - ${lastState.artist || ''}` : 'Nothing playing', enabled: false },
    { type: 'separator' },
    { label: playing ? 'Pause' : 'Play', click: () => media('toggle') },
    { label: 'Next', click: () => media('next') },
    { label: 'Previous', click: () => media('prev') },
    { type: 'separator' },
    { label: 'Open Aperture Tunes', click: showMain },
    { label: 'Mini player', click: () => { win.hide(); openMini(); } },
    { label: 'Quit', click: quit },
  ]);
}

// a Mac's menu bar wants it a bit bigger, and sharp on its finer screens too
function trayIcon() {
  const src = nativeImage.createFromPath(ICON);
  if (process.platform !== 'darwin') return src.resize({ width: 16, height: 16 });
  const i = nativeImage.createEmpty();
  for (const n of [1, 2]) i.addRepresentation({ scaleFactor: n, width: 18 * n, height: 18 * n, buffer: src.resize({ width: 18 * n, height: 18 * n, quality: 'best' }).toPNG() });
  return i;
}
function showTray() {
  if (tray) return;
  tray = new Tray(trayIcon());
  tray.setToolTip('Aperture Tunes');
  tray.setContextMenu(trayMenu());
  tray.on('click', showMain);
}

function openMini() {
  if (mini) return mini.show();
  if (tray) {
    tray.destroy();
    tray = null;
  }
  const p = readProfile();
  const pos = keepInside(p.miniPos);
  const area = screen.getPrimaryDisplay().workArea;
  mini = new BrowserWindow({
    width: 360,
    height: 96,
    x: pos ? pos.x : area.x + area.width - 380,
    y: pos ? pos.y : area.y + area.height - 116,
    frame: false,
    resizable: false,
    maximizable: false,
    skipTaskbar: false,
    alwaysOnTop: p.miniPin !== false,
    backgroundColor: '#140f06',
    title: 'Aperture Tunes',
    icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
  });
  mini.webContents.on('will-navigate', (e) => e.preventDefault());
  mini.loadURL(`http://127.0.0.1:${port}/mini.html`);
  mini.webContents.on('did-finish-load', () => lastState && mini?.webContents.send('np-state', lastState));
  mini.on('moved', () => {
    const [x, y] = mini.getPosition();
    writeProfile({ miniPos: { x, y } });
  });
  mini.on('closed', () => {
    mini = null;
    // closing the mini player while the big window is hidden would leave nothing on screen
    if (!quitting && win && !win.isVisible()) quit();
  });
}

ipcMain.handle('profile-get', () => readProfile());
ipcMain.handle('profile-set', (e, patch) => writeProfile(patch));
ipcMain.handle('stats-get', () => readStats());
ipcMain.handle('stats-save', (e, base, mine) => saveStats(base, mine));
// the window is closing, nobody waits for the answer
ipcMain.on('stats-set', (e, base, mine) => {
  try { saveStats(base, mine); } catch {}
});

ipcMain.on('win', (e, action) => {
  if (action === 'min') win.minimize();
  else if (action === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
  else if (action === 'close') win.close();
});

// the player window tells us what's playing, we pass it on to the mini player and tray
ipcMain.on('np-state', (e, state) => {
  lastState = state;
  mini?.webContents.send('np-state', state);
  if (tray) {
    tray.setToolTip(state.title ? `${state.title} - ${state.artist || ''}` : 'Aperture Tunes');
    tray.setContextMenu(trayMenu());
  }
});
ipcMain.on('media', (e, cmd) => media(cmd));
ipcMain.handle('mini', (e, action) => {
  if (action === 'open') showMain();
  else if (action === 'close') quit();
  else if (action === 'pin' && mini) {
    const on = !mini.isAlwaysOnTop();
    mini.setAlwaysOnTop(on);
    writeProfile({ miniPin: on });
    return on;
  } else if (action === 'pinned') return readProfile().miniPin !== false;
  return null;
});

// only ever a folder (the OPEN FOLDER buttons). opening a file would run it if it's a program
ipcMain.handle('open-path', (e, p) => {
  try {
    if (typeof p === 'string' && fs.statSync(p).isDirectory()) return shell.openPath(p);
  } catch {}
  return 'Not found';
});

ipcMain.handle('open-output', () => (fs.existsSync(OUTPUT) ? shell.openPath(OUTPUT) : 'Nothing processed yet'));

// ---- the SPOTIFY tab (public/spotify.js) ----
// open.spotify.com in a <webview> with its own storage, so the login is remembered and it can't reach anything of the
// app. Spotify's music is copy-protected with Widevine: this Electron is castLabs' version of it that can play that,
// and it fetches Google's Widevine module the first time it's needed (components.whenReady)
const SPOTIFY = 'persist:spotify';
const httpsHost = (u, ok) => {
  try {
    const { protocol, hostname } = new URL(u);
    return protocol === 'https:' && ok(hostname);
  } catch {
    return false;
  }
};
const spotifyHost = (h) => h === 'spotify.com' || h.endsWith('.spotify.com');
// logging in to Spotify with Google, Facebook or Apple goes through their pages
const SIGN_IN = ['accounts.google.com', 'facebook.com', 'www.facebook.com', 'm.facebook.com', 'appleid.apple.com', 'idmsa.apple.com'];
const spotifyOk = (u) => httpsHost(u, (h) => spotifyHost(h) || SIGN_IN.includes(h));
let widevine = null;
ipcMain.handle('spotify-ready', async () => {
  if (!components) return { ok: false, why: 'this Electron has no Widevine' };
  try {
    await (widevine ||= components.whenReady());
    return { ok: true };
  } catch (e) {
    widevine = null;
    return { ok: false, why: String(e?.message || e).slice(0, 80) };
  }
});
// logging out: everything Spotify saved goes
ipcMain.handle('spotify-forget', async () => {
  await session.fromPartition(SPOTIFY).clearStorageData();
  return true;
});
app.on('web-contents-created', (e, wc) => {
  // the only <webview> there is: Spotify, in its own storage, without the app's preload
  wc.on('will-attach-webview', (ev, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false;
    prefs.contextIsolation = true;
    prefs.sandbox = true;
    if (params.partition !== SPOTIFY || !httpsHost(params.src || '', spotifyHost)) ev.preventDefault();
  });
  if (wc.session !== session.fromPartition(SPOTIFY)) return;
  // Spotify and logging in stay inside, any other link opens in your normal browser
  wc.on('will-navigate', (ev, url) => {
    if (spotifyOk(url)) return;
    ev.preventDefault();
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (spotifyOk(url)) {
      return { action: 'allow', overrideBrowserWindowOptions: { parent: win, width: 520, height: 720, autoHideMenuBar: true, backgroundColor: '#121212', icon: ICON, webPreferences: { partition: SPOTIFY, sandbox: true } } };
    }
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
});
function spotifySession() {
  const s = session.fromPartition(SPOTIFY);
  // a normal Chrome user agent: Spotify and some sign-in pages turn away anything that says Electron
  s.setUserAgent(s.getUserAgent().replace(/\s(Electron|[\w-]*aperture[\w-]*)\/\S+/gi, ''));
  // what it may use: the copy protection (for the music), copying to the clipboard and full screen. no microphone,
  // camera, location or notifications
  const ok = new Set(['mediaKeySystem', 'clipboard-sanitized-write', 'fullscreen']);
  s.setPermissionRequestHandler((w, perm, cb) => cb(ok.has(perm)));
  s.setPermissionCheckHandler((w, perm) => ok.has(perm));
}

app.on('second-instance', showMain);
// a Mac: clicking the app in the dock brings the window back from the tray or the mini player
app.on('activate', () => { if (tray || mini) showMain(); });
app.on('before-quit', () => { quitting = true; });
app.whenReady().then(() => {
  spotifySession();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
