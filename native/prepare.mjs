// Copies the web app into www/ for the native build, with the map and server libraries bundled
// so the app starts without a network connection. Run from native/: node prepare.mjs
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve('..'), WWW = path.resolve('www');
const SKIP = new Set(['native', 'tests', 'android', '.github', 'supabase', 'tools', 'store', '.git', '.well-known', 'node_modules', 'README.md', 'CNAME', '.nojekyll', '.gitignore', 'sw.js', 'moved.json', 'watch.html']);
fs.rmSync(WWW, {recursive: true, force: true});
fs.mkdirSync(WWW);
for (const f of fs.readdirSync(ROOT)) if (!SKIP.has(f)) fs.cpSync(path.join(ROOT, f), path.join(WWW, f), {recursive: true});
const V = path.join(WWW, 'vendor');
fs.cpSync('node_modules/leaflet/dist', path.join(V, 'leaflet'), {recursive: true});
fs.copyFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js', path.join(V, 'supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
const rep = (a, b) => { if (!html.includes(a)) throw new Error('missing in index.html: ' + a); html = html.replace(a, b); };
rep('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'vendor/leaflet/leaflet.css');
rep('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'vendor/leaflet/leaflet.js');
rep('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js', 'vendor/supabase.js');
// Capacitor adds its bridge as an inline script, so the native copy allows inline scripts (all files are local).
rep("script-src 'self' ", "script-src 'self' 'unsafe-inline' ");
fs.writeFileSync(path.join(WWW, 'index.html'), html);
console.log('www ready:', fs.readdirSync(WWW).join(' '));
