const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aperture', {
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  openOutput: () => ipcRenderer.invoke('open-output'),
  getProfile: () => ipcRenderer.invoke('profile-get'),
  setProfile: (patch) => ipcRenderer.invoke('profile-set', patch),
  getStats: () => ipcRenderer.invoke('stats-get'),
  saveStats: (base, data) => ipcRenderer.invoke('stats-save', base, data),
  setStats: (base, data) => ipcRenderer.send('stats-set', base, data),
  win: (action) => ipcRenderer.send('win', action),
  onAwake: (fn) => ipcRenderer.on('awake', (e, on) => fn(on)), // can anyone see the window right now
  // the SPOTIFY tab: Widevine ready (fetched the first time), and logging out
  spotifyReady: () => ipcRenderer.invoke('spotify-ready'),
  spotifyForget: () => ipcRenderer.invoke('spotify-forget'),
  // player <-> mini player / tray
  sendState: (state) => ipcRenderer.send('np-state', state),
  onState: (fn) => ipcRenderer.on('np-state', (e, s) => fn(s)),
  media: (cmd) => ipcRenderer.send('media', cmd),
  onMedia: (fn) => ipcRenderer.on('media', (e, cmd) => fn(cmd)),
  mini: (action) => ipcRenderer.invoke('mini', action),
});
