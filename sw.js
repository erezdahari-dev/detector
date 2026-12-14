const SHELL = 'shell-v26', TILES = 'tiles-v1';
const ASSETS = ['./', './index.html', './config.js', './i18n.js', './guides.js', './js/00-lang.js', './js/01-store.js', './js/02-map.js', './js/03-finds.js', './js/04-more.js', './js/05-cloud.js', './js/06-field.js', './js/07-tools.js', './js/08-extras.js', './js/09-guides-boot.js', './watch.html', './terms.html', './privacy.html', './legal.css', './legal.js', './manifest.json', './icon.svg', './icon-192.png', './apple-touch-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'];
const CDN = ['unpkg.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
// התקנה: כל קבצי האפליקציה יורדים מראש. כל עדכון מעלה את מספר הגרסה (SHELL), והדף נטען מחדש פעם אחת.
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => Promise.all(ASSETS.map(a => fetch(a, {cache:'no-cache'}).then(r => r.ok ? c.put(a, r) : null).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // אריחי מפה: מהמטמון, ומתעדכנים ברקע
  if (url.hostname.endsWith('tile.openstreetmap.org') || (url.hostname === 'server.arcgisonline.com' && url.pathname.includes('/tile/')) || (url.hostname === 'palopenmaps.org' && url.pathname.startsWith('/tiles/'))) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // ספריות עם גרסה קבועה בכתובת: מהמטמון אחרי ההורדה הראשונה
  if (CDN.includes(url.hostname)) {
    e.respondWith(caches.open(SHELL).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', location.href).pathname)) return;
  // קבצי האפליקציה: מיד מהמטמון. אם קובץ חסר — מהרשת, ונשמר.
  const key = url.origin + url.pathname;
  e.respondWith(caches.open(SHELL).then(async c => {
    const hit = await c.match(key);
    if (hit) return hit;
    return fetch(req).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(async () => (await c.match(key)) || (req.mode === 'navigate' ? c.match(new URL('./', location.href).href) : Response.error()));
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
