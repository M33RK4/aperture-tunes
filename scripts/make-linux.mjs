// makes the Linux versions, from Windows too: `npm run dist:linux`
//   dist/Aperture Tunes Setup.deb         for Ubuntu, Mint, Debian: installs like any other app
//   dist/Aperture Tunes Portable.tar.gz   for everything else: unpack it anywhere and start it
// electron-builder puts the app together, but the tools it makes the packages with don't run on Windows, so that last
// step happens here. a .deb is an "ar" file with two tar files in it: what to install, and what to do around that
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const NAME = pkg.productName, EXE = pkg.build.linux.executableName, OPT = `/opt/${EXE}`;
const dist = path.join(root, 'dist'), app = path.join(dist, 'linux-unpacked');
const now = Math.floor(Date.now() / 1000);

// ---- 1. the app itself ----
fs.rmSync(app, { recursive: true, force: true });
const built = spawnSync(process.execPath, [path.join(root, 'node_modules', 'electron-builder', 'cli.js'), '--linux', 'dir', '--x64'], { cwd: root, stdio: 'inherit' });
if (built.status || !fs.existsSync(path.join(app, EXE))) throw new Error("electron-builder didn't make the Linux app");

// ---- tar, with the permissions Linux needs (Windows has none to copy) ----
class Tar {
  constructor() { this.parts = []; this.dirs = new Set(); }
  head(name, { mode, size = 0, type, link = '' }) {
    // a name that's too long for the header goes in front of it, the GNU way
    if (Buffer.byteLength(name) > 100) {
      const long = Buffer.from(`${name}\0`);
      this.head('././@LongLink', { mode: 0, size: long.length, type: 'L' });
      this.body(long);
    }
    const b = Buffer.alloc(512);
    const oct = (v, at, len) => b.write(v.toString(8).padStart(len - 1, '0'), at, 'ascii');
    Buffer.from(name).copy(b, 0, 0, 100);
    oct(mode, 100, 8);
    oct(0, 108, 8);
    oct(0, 116, 8);
    oct(size, 124, 12);
    oct(now, 136, 12);
    b.fill(' ', 148, 156);
    b.write(type, 156);
    b.write(link, 157);
    b.write('ustar  \0', 257, 'latin1');
    b.write('root', 265);
    b.write('root', 297);
    b.write(`${b.reduce((a, x) => a + x, 0).toString(8).padStart(6, '0')}\0 `, 148, 'latin1');
    this.parts.push(b);
  }
  body(buf) {
    this.parts.push(buf);
    if (buf.length % 512) this.parts.push(Buffer.alloc(512 - (buf.length % 512)));
  }
  dir(name) {
    const up = path.posix.dirname(name);
    if (up !== '.' && up !== name) this.dir(up);
    if (this.dirs.has(name)) return;
    this.dirs.add(name);
    this.head(`${name}/`, { mode: 0o755, type: '5' });
  }
  file(name, buf, mode = 0o644) {
    this.dir(path.posix.dirname(name));
    this.head(name, { mode, size: buf.length, type: '0' });
    this.body(buf);
  }
  link(name, to) {
    this.dir(path.posix.dirname(name));
    this.head(name, { mode: 0o777, type: '2', link: to });
  }
  gz() { return zlib.gzipSync(Buffer.concat([...this.parts, Buffer.alloc(1024)]), { level: 9 }); }
}
const files = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap((d) => (d.isDirectory() ? files(dir, path.posix.join(at, d.name)) : [path.posix.join(at, d.name)]));
// programs and libraries start with the letters ELF, those may be run
const modeOf = (buf) => (buf.length > 4 && buf.readUInt32BE(0) === 0x7f454c46 ? 0o755 : 0o644);

// ---- the icon in the sizes a Linux desktop looks for ----
const icons = path.join(dist, 'linux-icons');
fs.rmSync(icons, { recursive: true, force: true });
fs.mkdirSync(icons, { recursive: true });
fs.writeFileSync(path.join(icons, 'resize.cjs'), `const { app, nativeImage } = require('electron'); const fs = require('fs');
app.whenReady().then(() => { const i = nativeImage.createFromPath(process.argv[2]); for (const s of [512, 256, 128, 64, 48, 32, 16]) fs.writeFileSync(__dirname + '/' + s + '.png', i.resize({ width: s, height: s, quality: 'best' }).toPNG()); app.quit(); });`);
const { default: electron } = await import('electron');
spawnSync(electron, [path.join(icons, 'resize.cjs'), path.join(root, 'build', 'icon.png')], { stdio: 'inherit' });
const sizes = fs.readdirSync(icons).filter((f) => f.endsWith('.png')).map((f) => parseInt(f, 10));
if (sizes.length !== 7) throw new Error("the icons didn't get made");

const desktop = (exec, icon) => `[Desktop Entry]
Type=Application
Name=${NAME}
Comment=A music player with a tagger that fixes tags, cover art and filenames
Exec=${exec}
Icon=${icon}
Terminal=false
Categories=AudioVideo;Audio;Player;
StartupWMClass=${EXE}
`;

// ---- 2. the .deb ----
const data = new Tar(), sums = [];
let total = 0;
const put = (name, buf, mode) => {
  data.file(`.${name}`, buf, mode);
  sums.push(`${crypto.createHash('md5').update(buf).digest('hex')}  ${name.slice(1)}`);
  total += buf.length;
};
for (const f of files(app)) {
  const buf = fs.readFileSync(path.join(app, f));
  put(`${OPT}/${f}`, buf, modeOf(buf));
}
// Ubuntu 24.04 and newer only let an app use its own sandbox when a profile says so. postinst puts it in place where
// the system knows about that
put(`${OPT}/resources/apparmor-profile`, Buffer.from(`abi <abi/4.0>,
include <tunables/global>

profile "${EXE}" "${OPT}/${EXE}" flags=(unconfined) {
  userns,

  include if exists <local/${EXE}>
}
`));
put(`/usr/share/applications/${EXE}.desktop`, Buffer.from(desktop(`${OPT}/${EXE}`, EXE)));
for (const s of sizes) put(`/usr/share/icons/hicolor/${s}x${s}/apps/${EXE}.png`, fs.readFileSync(path.join(icons, `${s}.png`)));
data.link(`./usr/bin/${EXE}`, `${OPT}/${EXE}`);

const control = new Tar();
control.file('./control', Buffer.from(`Package: ${EXE}
Version: ${pkg.version}
Architecture: amd64
Maintainer: ${pkg.author}
Installed-Size: ${Math.ceil(total / 1024)}
Depends: libgtk-3-0t64 | libgtk-3-0, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0t64 | libatspi2.0-0, libuuid1, libsecret-1-0, libgbm1, libasound2t64 | libasound2
Recommends: libappindicator3-1 | libayatana-appindicator3-1
Section: sound
Priority: optional
Description: ${NAME}
 A Portal-themed music player with a built-in tagger that fixes tags, cover
 art and filenames. Lyrics, an equalizer, crossfade, listening statistics and
 a mini player.
`));
control.file('./md5sums', Buffer.from(`${sums.join('\n')}\n`));
// the same as electron-builder's own install script does
control.file('./postinst', Buffer.from(`#!/bin/sh
set -e
[ "$1" = configure ] || exit 0

# the sandbox helper is only needed where programs can't make their own (no user namespaces)
if [ -L /proc/self/ns/user ] && unshare --user true 2>/dev/null; then
  chmod 0755 '${OPT}/chrome-sandbox' || true
else
  chmod 4755 '${OPT}/chrome-sandbox' || true
fi

# Ubuntu 24.04+: the profile that lets the app use its sandbox. older systems don't understand it and don't need it
profile='${OPT}/resources/apparmor-profile'
target='/etc/apparmor.d/${EXE}'
if command -v apparmor_status >/dev/null 2>&1 && apparmor_status --enabled >/dev/null 2>&1 && apparmor_parser --skip-kernel-load --debug "$profile" >/dev/null 2>&1; then
  cp -f "$profile" "$target"
  if ! { [ -x /usr/bin/ischroot ] && /usr/bin/ischroot; }; then
    apparmor_parser --replace --write-cache --skip-read-cache "$target" || true
  fi
fi

command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database /usr/share/applications || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -q -f /usr/share/icons/hicolor || true
exit 0
`), 0o755);
control.file('./postrm', Buffer.from(`#!/bin/sh
set -e
case "$1" in remove|purge) ;; *) exit 0 ;; esac
target='/etc/apparmor.d/${EXE}'
if [ -f "$target" ]; then
  command -v apparmor_parser >/dev/null 2>&1 && apparmor_parser --remove "$target" >/dev/null 2>&1 || true
  rm -f "$target"
fi
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database /usr/share/applications || true
exit 0
`), 0o755);

const ar = (entries) => Buffer.concat([Buffer.from('!<arch>\n'), ...entries.flatMap(([name, buf]) => [
  Buffer.from(`${name.padEnd(16)}${String(now).padEnd(12)}${'0'.padEnd(6)}${'0'.padEnd(6)}${'100644'.padEnd(8)}${String(buf.length).padEnd(10)}\`\n`),
  buf, Buffer.alloc(buf.length % 2, '\n')])]);
const deb = path.join(dist, `${NAME} Setup.deb`);
fs.writeFileSync(deb, ar([['debian-binary', Buffer.from('2.0\n')], ['control.tar.gz', control.gz()], ['data.tar.gz', data.gz()]]));

// ---- 3. the one without installing ----
const port = new Tar();
for (const f of files(app)) {
  const buf = fs.readFileSync(path.join(app, f));
  port.file(`${EXE}/${f}`, buf, modeOf(buf));
}
port.file(`${EXE}/icon.png`, fs.readFileSync(path.join(root, 'build', 'icon.png')));
// puts it in the app menu of whoever runs it, wherever the folder is. nothing else gets touched
port.file(`${EXE}/add-to-menu.sh`, Buffer.from(`#!/bin/sh
# adds ${NAME} to your app menu (run it again if you move this folder)
here="$(cd "$(dirname "$0")" && pwd)"
menu="\${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$menu"
cat > "$menu/${EXE}.desktop" <<END
${desktop(`"$here/${EXE}"`, `$here/icon.png`)}END
echo "Done. It's in your app menu now."
`), 0o755);
const tgz = path.join(dist, `${NAME} Portable.tar.gz`);
fs.writeFileSync(tgz, port.gz());

fs.rmSync(icons, { recursive: true, force: true });
fs.rmSync(app, { recursive: true, force: true });
for (const f of [deb, tgz]) console.log(`${path.basename(f)}  ${(fs.statSync(f).size / 1048576).toFixed(0)} MB`);
