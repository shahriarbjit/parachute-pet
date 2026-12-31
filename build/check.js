// Looks inside the packed app: everything it loads must be there, and nothing private may be
const asar = require('@electron/asar'), path = require('path'), fs = require('fs');
module.exports = (file) => {
  const list = asar.listPackage(file).map((x) => x.replace(/\\/g, '/')).filter((x) => /\.\w+$/.test(x)), have = new Set(list), seen = new Set(), missing = [];
  const read = (f) => asar.extractFile(file, f.slice(1).split('/').join(path.sep)).toString();
  const todo = ['/main.js', '/index.html', '/sign.html', '/summary.html', '/preload.js', '/sign-preload.js', '/summary-preload.js', '/summary-page.js', '/sign3d.js', '/teams-watch.ps1', '/activity-watch.ps1'];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    if (!have.has(f)) { missing.push(f); continue; }
    if (!/\.(js|html)$/.test(f)) continue;
    for (const m of read(f).matchAll(/(?:from|import|require\(|src=)\s*['"]([^'"]+)['"]/g)) {
      let i = m[1];
      if (i === 'three') i = '/node_modules/three/build/three.module.js'; else if (i.startsWith('three/addons/')) i = `/node_modules/three/examples/jsm/${i.slice(13)}`;
      else if (i.startsWith('.')) i = path.posix.join(path.posix.dirname(f), i); else continue;
      todo.push(path.posix.extname(i) ? i : `${i}.js`);
    }
  }
  const secret = list.filter((x) => /^\/activity\/|log\.txt|settings\.json|summary\.txt|\.test\./.test(x));
  if (missing.length || secret.length) throw new Error(`missing: ${missing.join(', ') || 'none'}; private: ${secret.join(', ') || 'none'}`);
  return `${list.length} files, ${Math.round(fs.statSync(file).size / 1024)} kB, nothing missing, nothing private`;
};
if (require.main === module) console.log(module.exports(process.argv[2]));
