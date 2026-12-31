// npm run dist: makes the Windows installer dist/Parachute-Pet-Setup-<version>.exe, and the two Mac files
const { execFileSync: run } = require('child_process'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), work = path.join(root, 'dist', 'work'), dist = path.join(root, 'dist'), { version } = require('../package.json');
if (!process.argv.includes('--packed')) run(process.execPath, [path.join(root, 'node_modules/electron-builder/cli.js'), '--win', 'dir', '--x64', '--publish', 'never', `-c.directories.output=${work}`], { cwd: root, stdio: 'inherit' });
const app = path.join(work, 'win-unpacked'); console.log('Packed app:', require('./check')(path.join(app, 'resources', 'app.asar')));
const find = (dir, name) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) { const r = find(f, name); if (r) return r; } else if (e.name.toLowerCase() === name) return f; } return null; };
const cache = path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache'), nsis = path.join(cache, fs.readdirSync(cache).find((d) => d.startsWith('nsis-3'))), out = path.join(dist, `Parachute-Pet-Setup-${version}.exe`);
run(find(nsis, 'makensis.exe'), ['/V2', ...(process.argv.includes('--quick') ? ['/DQUICK'] : []), `/DAPP=${app}`, `/DOUT=${out}`, `/DVERSION=${version}`, `/DICON=${path.join(work, '.icon-ico', 'icon.ico')}`, path.join(__dirname, 'installer.nsi')], { stdio: 'inherit' });
run(process.execPath, [path.join(__dirname, 'mac.js'), path.join(app, 'resources', 'app.asar')], { stdio: 'inherit' });
fs.rmSync(work, { recursive: true, force: true }); console.log('Made', out, `${(fs.statSync(out).size / 1048576).toFixed(0)} MB`);
