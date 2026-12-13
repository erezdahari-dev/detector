const SHELL = 'shell-v19', TILES = 'tiles-v1';
const ASSETS = ['./', './index.html', './i18n.js', './guides.js', './terms.html', './privacy.html', './legal.css', './legal.js', './manifest.json', './icon.svg', './icon-192.png', './apple-touch-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname.endsWith('tile.openstreetmap.org') || (url.hostname === 'server.arcgisonline.com' && url.pathname.includes('/tile/')) || (url.hostname === 'palopenmaps.org' && url.pathname.startsWith('/tiles/'))) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  const same = url.origin === location.origin;
  e.respondWith((same ? fetch(url.href, {cache:'no-cache'}) : fetch(e.request)).then(r => {
    if (r.ok && (url.origin === location.origin || url.hostname === 'unpkg.com')) caches.open(SHELL).then(c => c.put(e.request, r.clone()));
    return r;
  }).catch(() => caches.match(e.request)));
});
