// Discord status: "Listening to" with the song, the artist and a time bar, while the Discord app is open on
// this PC. it talks to Discord through the local pipe Discord opens for this (no internet, no login, no token).
// it needs the Application ID of the "Aperture Tunes" app made at discord.com/developers. the name of that app
// is what Discord shows, and an art asset called "logo" there becomes the picture
import net from 'node:net';
import crypto from 'node:crypto';

export const DISCORD_APP_ID = '';

let sock = null, ready = false, wanted = false, retry = null, last = null, pending = null, sentAt = 0, timer = null;

function frame(op, data) {
  const body = Buffer.from(JSON.stringify(data), 'utf8');
  const head = Buffer.alloc(8);
  head.writeInt32LE(op, 0);
  head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

function connect(n = 0) {
  if (!wanted || sock || !DISCORD_APP_ID) return;
  if (n > 9) return later();
  const path = process.platform === 'win32' ? `\\\\?\\pipe\\discord-ipc-${n}` : `${process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || '/tmp'}/discord-ipc-${n}`;
  const s = net.createConnection(path);
  let buf = Buffer.alloc(0);
  s.once('connect', () => {
    sock = s;
    s.write(frame(0, { v: 1, client_id: DISCORD_APP_ID }));
  });
  s.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 8) {
      const op = buf.readInt32LE(0), len = buf.readInt32LE(4);
      if (buf.length < 8 + len) break;
      let msg = null;
      try { msg = JSON.parse(buf.subarray(8, 8 + len).toString('utf8')); } catch {}
      buf = buf.subarray(8 + len);
      if (op === 1 && msg?.evt === 'READY') { ready = true; flush(true); }
      if (op === 3) s.write(frame(4, msg)); // ping -> pong
      if (op === 2) s.destroy(); // discord closed it (wrong app id, etc.)
    }
  });
  s.on('error', () => {
    if (sock === s) return;
    s.destroy();
    connect(n + 1); // try the next pipe number
  });
  s.on('close', () => {
    if (sock !== s) return;
    sock = null;
    ready = false;
    later();
  });
}
// Discord might not be running yet, keep checking every 20 seconds
function later() {
  clearTimeout(retry);
  if (wanted) retry = setTimeout(() => connect(0), 20000);
}

function send(activity) {
  if (!sock || !ready) return;
  sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity }, nonce: crypto.randomUUID() }));
  sentAt = Date.now();
}
// discord allows 5 updates every 20 seconds, so changes wait their turn
function flush(force = false) {
  clearTimeout(timer);
  if (!pending && !force) return;
  const wait = force ? 0 : Math.max(0, sentAt + 4100 - Date.now());
  timer = setTimeout(() => {
    const a = pending ?? last?.activity ?? null;
    pending = null;
    send(a);
  }, wait);
}

function activityFor(s) {
  if (!s || !s.title || !s.playing) return null;
  const start = Date.now() - (s.cur || 0) * 1000;
  const cut = (t) => (t.length > 120 ? t.slice(0, 119) + '…' : t.length < 2 ? t + '  ' : t);
  return {
    type: 2, // "Listening to"
    status_display_type: 2, // the member list shows the song, not the app's name
    details: cut(s.title),
    state: cut(s.artist ? `by ${s.artist}` : 'Unknown artist'),
    timestamps: s.dur ? { start: Math.round(start), end: Math.round(start + s.dur * 1000) } : { start: Math.round(start) },
    assets: { large_image: 'logo', large_text: cut(s.album || 'Aperture Tunes') },
    instance: false,
  };
}

// called with every state the player sends (about once a second while playing)
export function discordUpdate(state) {
  if (!wanted) return;
  const key = state && state.playing ? `${state.title}|${state.artist}|${state.dur}` : 'off';
  const expect = last && last.key === key && last.playing ? last.cur + (Date.now() - last.at) / 1000 : null;
  const jumped = expect !== null && Math.abs(expect - (state.cur || 0)) > 3;
  if (last && last.key === key && !jumped) return;
  const activity = activityFor(state);
  last = { key, playing: !!state?.playing, cur: state?.cur || 0, at: Date.now(), activity };
  pending = activity;
  flush();
}

export function discordEnable(on) {
  on = !!on && !!DISCORD_APP_ID;
  if (on === wanted) return;
  wanted = on;
  if (on) connect(0);
  else {
    clearTimeout(retry);
    clearTimeout(timer);
    if (sock) { try { if (ready) sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: null }, nonce: crypto.randomUUID() })); } catch {} sock.destroy(); }
    sock = null;
    ready = false;
    last = null;
  }
}
export const discordAvailable = () => !!DISCORD_APP_ID;
