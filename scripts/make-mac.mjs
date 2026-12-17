// makes the Mac versions, from Windows too: `npm run dist:mac`
//   dist/Aperture Tunes Mac (Apple Silicon).zip   for a Mac with an M1 or newer
//   dist/Aperture Tunes Mac (Intel).zip           for an older one
// electron-builder refuses to make Mac apps on anything but a Mac. but the app itself is the same on every system, and a
// Mac app is only a folder: this takes Electron's own Mac version, gives it the name and the icon, and puts the app in.
// it goes from zip to zip without unpacking: a Mac app has links and "may be run" marks in it that Windows can't keep.
//
// what can't be done here is signing it, that takes a Mac and a paid Apple account. so macOS has to be told once that
// the app is fine, HOW TO OPEN.txt in the zip says how. and Electron's switches (electronFuses in package.json) stay as
// they come, because changing one would break the signature Electron's own files need to run on an Apple chip
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const NAME = pkg.productName, ID = pkg.build.appId;
const dist = path.join(root, 'dist'), tmp = path.join(dist, 'mac-work');
const need = createRequire(path.join(root, 'package.json'));
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

// ---- 1. the app's own files, packed the way electron-builder does it (the Linux one will do, they're all the same) ----
const built = spawnSync(process.execPath, [path.join(root, 'node_modules', 'electron-builder', 'cli.js'), '--linux', 'dir', '--x64', `-c.directories.output=${tmp}`], { cwd: root, stdio: 'inherit' });
const res = path.join(tmp, 'linux-unpacked', 'resources');
if (built.status || !fs.existsSync(path.join(res, 'app.asar'))) throw new Error("electron-builder didn't pack the app");
if (fs.existsSync(path.join(res, 'app.asar.unpacked'))) throw new Error('some files are outside app.asar, this script would leave them out');
const asar = fs.readFileSync(path.join(res, 'app.asar'));

// ---- 2. the icon: an .icns is a list of PNGs, each with four letters that say its size ----
fs.writeFileSync(path.join(tmp, 'resize.cjs'), `const { app, nativeImage } = require('electron'); const fs = require('fs');
app.whenReady().then(() => { const i = nativeImage.createFromPath(process.argv[2]); for (const s of [512, 256, 128, 64, 32, 16]) fs.writeFileSync(__dirname + '/' + s + '.png', i.resize({ width: s, height: s, quality: 'best' }).toPNG()); app.quit(); });`);
const { default: electron } = await import('electron');
spawnSync(electron, [path.join(tmp, 'resize.cjs'), path.join(root, 'build', 'icon.png')], { stdio: 'inherit' });
const icns = [['icp4', 16], ['icp5', 32], ['ic11', 32], ['ic12', 64], ['ic07', 128], ['ic13', 256], ['ic08', 256], ['ic14', 512], ['ic09', 512]].map(([kind, size]) => {
  const png = fs.readFileSync(path.join(tmp, `${size}.png`)), head = Buffer.alloc(8);
  head.write(kind, 0, 'latin1');
  head.writeUInt32BE(png.length + 8, 4);
  return Buffer.concat([head, png]);
});
const icnsHead = Buffer.alloc(8);
icnsHead.write('icns', 0, 'latin1');
icnsHead.writeUInt32BE(8 + icns.reduce((a, b) => a + b.length, 0), 4);
const icon = Buffer.concat([icnsHead, ...icns]);

// ---- zip files ----
function zipRead(file) {
  const b = fs.readFileSync(file);
  let end = b.length - 22;
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error(`${file} isn't a zip`);
  const out = [];
  let p = b.readUInt32LE(end + 16);
  for (let n = b.readUInt16LE(end + 10); n > 0; n--) {
    const name = b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28)), at = b.readUInt32LE(p + 42), size = b.readUInt32LE(p + 20);
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    out.push({ name, method: b.readUInt16LE(p + 10), crc: b.readUInt32LE(p + 16), full: b.readUInt32LE(p + 24), mode: b.readUInt32LE(p + 38) >>> 16, raw: b.subarray(from, from + size) });
    p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
const text = (e) => (e.method ? zlib.inflateRawSync(e.raw) : e.raw).toString('utf8');
const entry = (name, data, mode = 0o100644) => {
  const buf = Buffer.from(data), packed = zlib.deflateRawSync(buf, { level: 9 });
  return { name, method: 8, crc: zlib.crc32(buf), full: buf.length, mode, raw: packed };
};
function zipWrite(file, entries) {
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const parts = [], list = [];
  let at = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name), same = Buffer.alloc(26);
    same.writeUInt16LE(20, 0);
    same.writeUInt16LE(0x800, 2); // names are UTF-8
    same.writeUInt16LE(e.method, 4);
    same.writeUInt16LE(time, 6);
    same.writeUInt16LE(day, 8);
    same.writeUInt32LE(e.crc, 10);
    same.writeUInt32LE(e.raw.length, 14);
    same.writeUInt32LE(e.full, 18);
    same.writeUInt16LE(name.length, 22);
    const head = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), same, name]);
    parts.push(head, e.raw);
    const more = Buffer.alloc(14);
    more.writeUInt32LE((e.mode << 16) >>> 0, 6);
    more.writeUInt32LE(at, 10);
    // 0x031e: made on a Unix system, that's what makes the modes (and links) count
    list.push(Buffer.from('PK\x01\x02\x1e\x03', 'latin1'), same, more, name);
    at += head.length + e.raw.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(at, 16);
  fs.writeFileSync(file, Buffer.concat([...parts, dir, end]));
}

// ---- 3. Electron's Mac version with our name on it ----
// the helper programs inside keep their file names (Electron looks for exactly those), only what they're called changes
const plist = (src, change) => {
  let s = src;
  for (const [key, value] of Object.entries(change)) {
    const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
    if (!re.test(s)) throw new Error(`no ${key} in Info.plist`);
    s = s.replace(re, (all, a, b) => a + value + b);
  }
  return s;
};
const howTo = `${NAME.toUpperCase()} ${pkg.version} FOR MAC

1. Drag "${NAME}" into your Applications folder.

2. This app isn't signed by Apple (that costs money every year), so the first
   time macOS will say it's damaged or can't be checked. It isn't damaged.
   Open Terminal (Cmd+Space, type Terminal), paste this line and press Enter:

   xattr -cr "/Applications/${NAME}.app"

3. Open the app like any other. You only have to do this once.

If it still doesn't open, paste this line too and try again:

   codesign --force --deep --sign - "/Applications/${NAME}.app"

You need macOS 13 (Ventura) or newer.
`;
const fromElectron = createRequire(need.resolve('electron/package.json'));
const { downloadArtifact } = await import(pathToFileURL(fromElectron.resolve('@electron/get')).href);
for (const [arch, label] of [['arm64', 'Apple Silicon'], ['x64', 'Intel']]) {
  const zip = await downloadArtifact({ version: need('electron/package.json').version, artifactName: 'electron', platform: 'darwin', arch, checksums: need('electron/checksums.json'),
    // castLabs' Electron (the one that can play Spotify's copy-protected music), from where castLabs puts it
    mirrorOptions: { mirror: 'https://github.com/castlabs/electron-releases/releases/download/' } });
  const out = [entry('HOW TO OPEN.txt', howTo)], APP = `${NAME}.app/Contents/`;
  for (const e of zipRead(zip)) {
    if (/^LICENSE/.test(e.name)) { out.push({ ...e, name: `${APP}Resources/${e.name}` }); continue; }
    if (!e.name.startsWith('Electron.app/') || e.name.endsWith('/default_app.asar')) continue;
    const name = e.name.replace('Electron.app/', `${NAME}.app/`);
    if (name === `${APP}Info.plist`) {
      const s = plist(text(e), { CFBundleDisplayName: NAME, CFBundleExecutable: NAME, CFBundleIdentifier: ID, CFBundleName: NAME, CFBundleShortVersionString: pkg.version, CFBundleVersion: pkg.version, LSApplicationCategoryType: 'public.app-category.music' });
      out.push(entry(name, s.replace(/\s*<key>ElectronAsarIntegrity<\/key>\s*<dict>\s*<key>[^<]*<\/key>\s*<dict>[\s\S]*?<\/dict>\s*<\/dict>/, '')));
    } else if (/Electron Helper[^/]*\.app\/Contents\/Info\.plist$/.test(name)) {
      const s = text(e);
      const called = /<key>CFBundleName<\/key>\s*<string>([^<]*)</.exec(s)?.[1].replace('Electron', NAME) || `${NAME} Helper`;
      out.push(entry(name, plist(s, { CFBundleName: called, CFBundleIdentifier: `${ID}.helper` })));
    } else if (name === `${APP}MacOS/Electron`) out.push({ ...e, name: `${APP}MacOS/${NAME}` });
    else if (name === `${APP}Resources/electron.icns`) out.push(entry(name, icon));
    else out.push({ ...e, name });
  }
  out.push(entry(`${APP}Resources/app.asar`, asar));
  for (const want of ['Info.plist', `MacOS/${NAME}`, 'Resources/electron.icns', 'Resources/app.asar', 'Frameworks/Electron Framework.framework/Versions/Current']) {
    if (out.filter((e) => e.name === APP + want).length !== 1) throw new Error(`${want} didn't make it into the ${label} version`);
  }
  const file = path.join(dist, `${NAME} Mac (${label}).zip`);
  zipWrite(file, out);
  console.log(`${path.basename(file)}  ${(fs.statSync(file).size / 1048576).toFixed(0)} MB`);
}
fs.rmSync(tmp, { recursive: true, force: true });
