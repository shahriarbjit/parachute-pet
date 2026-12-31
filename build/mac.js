// Makes dist/Parachute-Pet-<version>-Mac-*.zip, also on Windows.
// The files of Electron's official Mac download are copied exactly as they are (links and permissions too);
// only the pet itself, its icon and its name are put in. It is started by windows.js.
const zlib = require('zlib'), fs = require('fs'), path = require('path'), os = require('os');
const asar = require('@electron/asar'), { downloadArtifact } = require('@electron/get'), check = require('./check');
const root = path.join(__dirname, '..'), dist = path.join(root, 'dist'), pack = require('../package.json'), APP = 'Parachute Pet.app';
const version = require('electron/package.json').version, checksums = require('electron/checksums.json');

function readZip(b) { // the list of files, with their packed bytes
  let end = b.length - 22; while (b.readUInt32LE(end) !== 0x06054b50) end--;
  const n = b.readUInt16LE(end + 10); let at = b.readUInt32LE(end + 16); const list = [];
  for (let i = 0; i < n; i++) {
    if (b.readUInt32LE(at) !== 0x02014b50) throw new Error('not a normal zip file');
    const len = b.readUInt16LE(at + 28), local = b.readUInt32LE(at + 42), size = b.readUInt32LE(at + 20), start = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
    list.push({ name: b.toString('utf8', at + 46, at + 46 + len), method: b.readUInt16LE(at + 10), crc: b.readUInt32LE(at + 16), full: b.readUInt32LE(at + 24), attr: b.readUInt32LE(at + 38), data: b.subarray(start, start + size) });
    at += 46 + len + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return list;
}
const content = (e) => (e.method ? zlib.inflateRawSync(e.data) : e.data);
const entry = (name, body, mode = 0o100644) => { body = Buffer.from(body); return { name, method: 8, crc: zlib.crc32(body), full: body.length, attr: (mode << 16) >>> 0, data: zlib.deflateRawSync(body, { level: 9 }) }; };
function writeZip(file, list) {
  const out = fs.openSync(file, 'w'), dir = []; let at = 0;
  const put = (b) => { fs.writeSync(out, b); at += b.length; };
  for (const e of list) {
    const name = Buffer.from(e.name), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(e.method, 8); h.writeUInt16LE(0x5c21, 12);
    h.writeUInt32LE(e.crc, 14); h.writeUInt32LE(e.data.length, 18); h.writeUInt32LE(e.full, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE((3 << 8) | 20, 4); h.copy(c, 6, 4, 28); // made on "Unix", so links and permissions count
    c.writeUInt16LE(name.length, 28); c.writeUInt32LE(e.attr, 38); c.writeUInt32LE(at, 42);
    dir.push(c, name); put(h); put(name); put(e.data);
  }
  const start = at, d = Buffer.concat(dir), end = Buffer.alloc(22); put(d);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length, 8); end.writeUInt16LE(list.length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(start, 16); put(end); fs.closeSync(out);
}
const icns = () => {
  const parts = [['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024]].map(([type, s]) => { const png = fs.readFileSync(path.join(__dirname, s === 1024 ? 'icon.png' : `icon-${s}.png`)), h = Buffer.alloc(8); h.write(type, 0, 'latin1'); h.writeUInt32BE(png.length + 8, 4); return Buffer.concat([h, png]); });
  const all = Buffer.concat(parts), h = Buffer.alloc(8); h.write('icns', 0, 'latin1'); h.writeUInt32BE(all.length + 8, 4); return Buffer.concat([h, all]);
};
function plist(text) {
  const set = (key, value) => { const at = new RegExp(`(<key>${key}</key>\\s*)(<string>[^<]*</string>|<true/>|<false/>)`); text = at.test(text) ? text.replace(at, (_m, k) => k + value) : text.replace(/<\/dict>\s*<\/plist>\s*$/, `<key>${key}</key>\n${value}\n</dict>\n</plist>\n`); };
  for (const k of ['CFBundleName', 'CFBundleDisplayName']) set(k, '<string>Parachute Pet</string>');
  set('CFBundleIdentifier', `<string>${pack.build.appId}</string>`); set('CFBundleIconFile', '<string>pet.icns</string>'); set('LSUIElement', '<true/>'); // no icon in the Dock
  for (const k of ['CFBundleVersion', 'CFBundleShortVersionString']) set(k, `<string>${pack.version}</string>`);
  return text.replace(/\s*<key>(ElectronAsarIntegrity|CFBundleIconName)<\/key>\s*(<dict>[\s\S]*?<\/dict>\s*<\/dict>|<string>[^<]*<\/string>)/g, '');
}
module.exports = { readZip, content };

if (require.main === module) (async () => {
  const packed = process.argv[2]; console.log('Packed app:', check(packed));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-mac-')), mine = path.join(dir, 'app.asar');
  asar.extractAll(packed, path.join(dir, 'app')); for (const f of ['teams-watch.ps1', 'activity-watch.ps1']) fs.rmSync(path.join(dir, 'app', f)); // only for Windows
  await asar.createPackage(path.join(dir, 'app'), mine);
  const body = fs.readFileSync(mine), icon = icns(), readme = fs.readFileSync(path.join(__dirname, 'mac-readme.txt'));
  for (const [arch, label] of [['arm64', 'Apple-Silicon'], ['x64', 'Intel']]) {
    const zip = await downloadArtifact({ version, platform: 'darwin', arch, artifactName: 'electron', checksums }), res = `${APP}/Contents/Resources/`;
    const list = readZip(fs.readFileSync(zip)).filter((e) => /^(Electron\.app\/|LICENSE)/.test(e.name) && !/^Electron\.app\/Contents\/(_CodeSignature\/|Resources\/(default_app\.asar|electron\.icns)$)/.test(e.name))
      .map((e) => (e.name === 'Electron.app/Contents/Info.plist' ? { ...entry(e.name, plist(content(e).toString())), attr: e.attr } : e)).map((e) => ({ ...e, name: e.name.startsWith('LICENSE') ? `${res}${e.name === 'LICENSE' ? 'LICENSE.electron.txt' : e.name}` : APP + e.name.slice('Electron.app'.length) }));
    list.push(entry(`${res}app.asar`, body), entry(`${res}pet.icns`, icon), entry('READ ME FIRST.txt', readme));
    const out = path.join(dist, `Parachute-Pet-${pack.version}-Mac-${label}.zip`); writeZip(out, list); console.log('Made', out, `${(fs.statSync(out).size / 1048576).toFixed(0)} MB`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
})();
