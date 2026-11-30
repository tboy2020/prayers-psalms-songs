// Build www/ (Capacitor's webDir) by staging this repo's web app into a fresh www/.
// The web files live at the repo root alongside the Capacitor wrapper, so we copy ONLY
// the web assets into www/ — never node_modules / ios / android / wrapper config.
//
// Run: npm run build:web   (then `npx cap sync`, or `npx cap add ios` / `npx cap add android`)
const fs = require('fs');
const path = require('path');

const root = path.basename(__dirname) === 'scripts' ? path.join(__dirname, '..') : __dirname;
const OUT = path.join(root, 'www');

// Everything that is NOT a shippable web asset (wrapper, native projects, tooling, docs).
const SKIP = new Set([
  '.git', '.gitignore', 'node_modules', 'www', 'ios', 'android', 'scripts', 'store-assets',
  'package.json', 'package-lock.json', 'capacitor.config.json', 'codemagic.yaml',
  'privacy.html', 'README.md', 'make_icons.js', '.DS_Store',
]);

function rmrf(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); }
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

if (!fs.existsSync(path.join(root, 'index.html'))) {
  throw new Error('Cannot find index.html at repo root ' + root);
}

rmrf(OUT);
fs.mkdirSync(OUT, { recursive: true });
for (const name of fs.readdirSync(root)) {
  if (SKIP.has(name)) continue;
  const s = path.join(root, name);
  const d = path.join(OUT, name);
  if (fs.statSync(s).isDirectory()) copyDir(s, d);
  else fs.copyFileSync(s, d);
}

// Guards: the app and its self-hosted fonts must ship so it runs fully offline.
if (!fs.existsSync(path.join(OUT, 'index.html'))) {
  throw new Error('Build failed: www/index.html is missing after staging.');
}
if (!fs.existsSync(path.join(OUT, 'fonts.css'))) {
  throw new Error('Build failed: www/fonts.css is missing — self-hosted fonts did not ship.');
}
const fontsDir = path.join(OUT, 'fonts');
if (!fs.existsSync(fontsDir) || fs.readdirSync(fontsDir).filter(f => f.endsWith('.woff2')).length === 0) {
  throw new Error('Build failed: www/fonts/ is missing or has no .woff2 files.');
}

const entries = fs.readdirSync(OUT);
console.log('Staged www/ — ' + entries.length + ' entries: ' + entries.join(', '));
console.log('webDir "www" is ready for Capacitor.');
