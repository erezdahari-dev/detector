// ILDetect · 02-map
/* ---------- map ---------- */
const map = L.map('map', {zoomControl:false, attributionControl:true}).setView([32.2879, 34.9275], 16);
/* Map tiles are kept on the phone (Cache Storage) so places you have seen open without reception.
   Works the same on the website and in the Android app (where there is no service worker). */
const TILE_CACHE = 'tiles-v1', TILE_MAX = 6000;
let tilePuts = 0;
async function tileBlob(url, refresh) {
  const c = await caches.open(TILE_CACHE);
  const hit = refresh ? null : await c.match(url);
  if (hit) return hit.blob();
  const r = await fetch(url, {mode:'cors', credentials:'omit'});
  if (!r.ok) throw new Error('tile ' + r.status);
  await c.put(url, r.clone());
  if (++tilePuts % 100 === 0) tileTrim();
  return r.blob();
}
async function tileTrim() {
  try { const c = await caches.open(TILE_CACHE), ks = await c.keys(); if (ks.length > TILE_MAX) for (const k of ks.slice(0, ks.length - TILE_MAX + 300)) await c.delete(k); } catch {}
}
const CachedTiles = L.TileLayer.extend({
  createTile(coords, done) {
    const img = document.createElement('img'), url = this.getTileUrl(coords);
    img.alt = ''; img.setAttribute('role', 'presentation');
    const plain = () => { img.onload = () => done(null, img); img.onerror = e => done(e, img); img.src = url; };
    if (!('caches' in window)) { plain(); return img; }
    tileBlob(url).then(b => { const u = URL.createObjectURL(b); img.onload = () => { URL.revokeObjectURL(u); done(null, img); }; img.onerror = e => { URL.revokeObjectURL(u); done(e, img); }; img.src = u; }).catch(plain);
    return img;
  }
});
const baseOsm = new CachedTiles('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:20, maxNativeZoom:19, attribution:'© OpenStreetMap'});
const baseSat = new CachedTiles('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom:20, maxNativeZoom:19, attribution:'© Esri, Maxar'});
let baseIsSat = false;
function setBase(sat) { baseIsSat = sat; (sat ? baseOsm : baseSat).remove(); (sat ? baseSat : baseOsm).addTo(map); const b = document.getElementById('bSat'); if (b) b.classList.toggle('on', sat); }
baseOsm.addTo(map);
const layers = {pois:L.layerGroup().addTo(map), finds:L.layerGroup().addTo(map), zones:L.layerGroup().addTo(map), track:L.layerGroup().addTo(map), view:L.layerGroup().addTo(map)};
let heat = null, heatOn = false;
const junkLayer = L.layerGroup(), cvs = L.canvas({padding:.3});
const showJunkLayer = () => { const on = map.getZoom() >= 17; if (on && !map.hasLayer(junkLayer)) junkLayer.addTo(map); else if (!on && map.hasLayer(junkLayer)) junkLayer.remove(); };
map.on('zoomend', () => showJunkLayer());
const dot = (color, size = 16, txt = '') => L.divIcon({className:'', iconSize:[size, size], iconAnchor:[size / 2, size / 2], html:`<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px #0006;display:grid;place-items:center;font-size:${size * .55}px;color:#fff">${txt}</div>`});
const POI_ICON = {'חנייה':'P','חנייה':'P','אזור מבטיח':'★','לבדוק שוב':'?','מקום ישיבה / פיקניק':'☘','סכנה / מכשול':'!','אחר':'•'};

function drawMap() {
  layers.pois.clearLayers(); layers.finds.clearLayers(); layers.zones.clearLayers();
  for (const z of D.zones.filter(z => !govCovers(z))) {
    L.circle([z.lat, z.lng], {radius:z.radius, color:'#c0392b', weight:2, dashArray:'6 4', fillOpacity:.15})
      .bindPopup(`<b>⛔ ${esc(z.name)}</b><br>${esc(z.notes || '')}<br><button data-act="delzone" data-id="${esc(z.id)}">מחק אזור</button>`).addTo(layers.zones);
  }
  for (const p of D.pois) {
    if (p.poly) { L.polygon(p.poly, {color:'#2e86de', weight:2, dashArray:'6 4', fillOpacity:.06}).bindPopup(() => areaPopup(p)).addTo(layers.pois); continue; }
    L.marker([p.lat, p.lng], {title:p.name, alt:p.name, icon:dot('#1f4d3a', 26, POI_ICON[p.type] || '•')})
      .bindPopup(`<b>${esc(p.name)}</b><br><span class="muted">${esc(p.type)}</span><br>${esc(p.notes || '')}<br><button data-act="digpoi" data-id="${esc(p.id)}">⛏ חפירה כאן</button> <button data-act="navpoi" data-id="${esc(p.id)}">🧭 נווט</button> <a class="wzBtn" href="${waze(p.lat, p.lng)}" target="_blank" rel="noopener" aria-label="ניווט בווייז">🚗 <span>ווייז</span></a> <button data-act="delpoi" data-id="${esc(p.id)}">מחק</button>`).addTo(layers.pois);
  }
  junkLayer.clearLayers(); const many = D.finds.filter(f => !isJunk(f)).length > 300;
  for (const f of D.finds) {
    if (isJunk(f)) { L.circleMarker([f.lat, f.lng], {renderer:cvs, radius:4, color:'#fff', weight:1, fillColor:f.cat === NOISE ? '#b2bec3' : '#7f8c8d', fillOpacity:.95}).on('click', () => showFind(f.id)).addTo(junkLayer); continue; }
    const c = f.cat === OLD ? '#c0392b' : '#d9822b';
    if (many) { L.circleMarker([f.lat, f.lng], {renderer:cvs, radius:8, color:'#fff', weight:2, fillColor:c, fillOpacity:1}).on('click', () => showFind(f.id)).addTo(layers.finds); continue; }
    L.marker([f.lat, f.lng], {title:f.title || f.cat, alt:f.title || f.cat, icon:dot(c, 26, f.cat === OLD ? '!' : '★')}).on('click', () => showFind(f.id)).addTo(layers.finds);
  }
  showJunkLayer();
  drawHeat();
}
function drawHeat() {
  if (heat) { map.removeLayer(heat); heat = null; }
  if (!heatOn) return; if (!L.heatLayer) { ensureLib('heat').then(drawHeat).catch(() => toast('מפת החום לא נטענה')); return; }
  const pts = D.finds.filter(f => !isJunk(f)).map(f => [f.lat, f.lng, 1]);
  heat = L.heatLayer(pts, {radius:28, blur:20, minOpacity:.35}).addTo(map);
}
map.on('contextmenu', e => { if (pickMode || drawing) return; digSheet({lat:e.latlng.lat, lng:e.latlng.lng}); });
map.on('popupopen', e => {
  const el = e.popup.getElement();
  el.querySelectorAll('button[data-act]').forEach(b => b.onclick = async () => {
    if (b.dataset.act === 'grid') { gridArea = gridArea === b.dataset.id ? null : b.dataset.id; drawGrid(); }
    if (b.dataset.act === 'digpoi') { const p = D.pois.find(x => x.id === b.dataset.id); map.closePopup(); if (p) digSheet({lat:p.lat, lng:p.lng}); }
    if (b.dataset.act === 'navpoi') { const p = D.pois.find(x => x.id === b.dataset.id); if (p) navTo(p); }
    if (b.dataset.act === 'delpoi') await removeItem('pois', b.dataset.id, 'למחוק את הנקודה?');
    if (b.dataset.act === 'delzone') await removeItem('zones', b.dataset.id, 'למחוק את האזור האסור?');
    map.closePopup();
  });
});

/* ---------- sites ---------- */
const REGIONS = ['צפון','מרכז','דרום'];
const regionOf = s => s.region || (s.lat >= 32.45 ? 'צפון' : s.lat >= 31.75 ? 'מרכז' : 'דרום');
function siteOptions(withNew) {
  const cur = D.meta.site && D.sites.some(s => s.id === D.meta.site) ? D.meta.site : '';
  return `<option value="" disabled${cur ? '' : ' selected'}>📍 בחרו מיקום…</option>` + REGIONS.map(r => { const ss = D.sites.filter(s => regionOf(s) === r).sort((a, b) => a.name.localeCompare(b.name, 'he')); return ss.length ? `<optgroup label="${r}">${ss.map(s => `<option value="${esc(s.id)}"${s.id === cur ? ' selected' : ''}>${s.tag === 'מנדט' ? '🎖 ' : ''}${esc(s.name)}</option>`).join('')}</optgroup>` : ''; }).join('') + (withNew ? '<option value="__new">＋ אתר חדש (מרכז המפה)</option>' : '');
}
/* Site picker: instead of one long list, a sheet with North / Center / South that open on tap, plus a search box.
   The <select> stays (for keyboard and screen readers); tapping it opens this sheet. */
function sitePicker(sel) {
  const cur = D.meta.site, curR = (D.sites.find(s => s.id === cur) || {}).lat ? regionOf(D.sites.find(s => s.id === cur)) : '';
  const row = s => `<button class="spItem${s.id === cur ? ' on' : ''}" data-sp="${esc(s.id)}">${s.tag === 'מנדט' ? '🎖 ' : ''}${esc(s.name)}</button>`;
  openSheet(`<h2>📍 בחרו מיקום</h2>
    <input id="spQ" type="search" placeholder="חיפוש לפי שם…" aria-label="חיפוש אתר" style="width:100%;margin-bottom:8px">
    <div id="spList">${REGIONS.map(r => { const ss = D.sites.filter(s => regionOf(s) === r).sort((a, b) => a.name.localeCompare(b.name, 'he'));
      return ss.length ? `<details class="spReg" data-r="${r}"${r === curR ? ' open' : ''}><summary><b>${r}</b> <span class="muted">(${ss.length})</span></summary>${ss.map(row).join('')}</details>` : ''; }).join('')}</div>
    <div id="spHits" hidden></div>
    ${sel.id === 'siteSel' ? '<button id="spNew" style="width:100%;margin-top:10px">＋ אתר חדש (מרכז המפה)</button>' : ''}`);
  const pick = id => { closeSheet(); sel.value = id; sel.dispatchEvent(new Event('change', {bubbles:true})); };
  const bind = box => box.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => pick(b.dataset.sp));
  bind(Q('#spList'));
  Q('#spQ').oninput = e => {
    const q = e.target.value.trim(), hits = Q('#spHits');
    Q('#spList').hidden = !!q; hits.hidden = !q;
    if (!q) return;
    const f = D.sites.filter(s => s.name.includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'he'));
    hits.innerHTML = f.length ? f.map(s => row(s).replace('</button>', ` <span class="muted">· ${regionOf(s)}</span></button>`)).join('') : '<p class="muted">לא נמצא אתר בשם הזה</p>';
    bind(hits);
  };
  if (Q('#spNew')) Q('#spNew').onclick = () => { closeSheet(); newSite(); };
}
for (const ev of ['mousedown', 'click']) document.addEventListener(ev, e => {
  const s = e.target.closest && e.target.closest('#siteSel, #hSite'); if (!s) return;
  e.preventDefault(); e.stopPropagation(); if (ev === 'click') sitePicker(s);
}, true);
document.addEventListener('keydown', e => {
  const s = e.target.closest && e.target.closest('#siteSel, #hSite');
  if (s && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); sitePicker(s); }
}, true);
/* Built-in antiquities circles are rough estimates. Where GovMap answers (website, online, check not failing),
   its exact site boundaries replace them; offline and in the Android app the circles stay as a backup. */
const isAntiZone = z => !z.user && /עתיקות|^תל /.test(z.name || '');
const govOn = () => !!(typeof CFG !== 'undefined' && CFG.govmapToken) && !IS_NATIVE && navigator.onLine && !(typeof gmFail !== 'undefined' && gmFail >= 2);
const govCovers = z => isAntiZone(z) && govOn();
addEventListener('online', () => drawMap()); addEventListener('offline', () => drawMap());
function renderSites() { Q('#siteSel').innerHTML = siteOptions(true); }
async function setSite(id) { await setMeta('site', id); renderSites(); goSite(); conds = null; renderHome(); drawCoverage(); }
Q('#siteSel').onchange = async e => {
  if (e.target.value === '__new') { renderSites(); return newSite(); }
  await setMeta('site', e.target.value); goSite(); conds = null; renderHome(); drawCoverage();
};
function goSite() { const s = D.sites.find(x => x.id === D.meta.site); if (s) map.setView([s.lat, s.lng], s.zoom || 16); else map.setView([31.8, 35.0], 8); }
function newSite() {
  const c = map.getCenter();
  openSheet(`<h2>אתר חיפוש חדש</h2><p class="muted">האתר יישמר במרכז המפה הנוכחי. הזיזו את המפה קודם אם צריך.</p>
    <label for="sN">שם האתר</label><input id="sN" placeholder="למשל: חוף פולג">
    <label for="sR">אזור</label><select id="sR">${REGIONS.map(r => `<option${r === regionOf({lat:c.lat}) ? ' selected' : ''}>${r}</option>`).join('')}</select>
    <label for="sNo">הערות</label><textarea id="sNo" rows="2"></textarea>
    <p class="muted">⚠ ודאו שהאתר אינו אתר עתיקות מוכרז או שמורת טבע.</p>
    <div class="row"><button class="pri" id="sOk">שמור</button><button id="sX">ביטול</button></div>`);
  Q('#sX').onclick = closeSheet;
  Q('#sOk').onclick = async () => {
    const name = Q('#sN').value.trim(); if (!name) return toast('צריך שם לאתר');
    const s = {id:uid(), name, lat:c.lat, lng:c.lng, zoom:map.getZoom(), region:Q('#sR').value, notes:Q('#sNo').value.trim()};
    await put('sites', s); D.sites.push(s); await setMeta('site', s.id); renderSites(); closeSheet(); toast('האתר נשמר');
  };
}

/* ---------- GPS ---------- */
let pos = null, meMarker = null, accCircle = null, follow = false, watchId = null;
const inZones = new Set();
function startGps() {
  if (!('geolocation' in navigator)) return toast('המכשיר לא תומך ב־GPS');
  let gpsWarned = 0; watchId = navigator.geolocation.watchPosition(onPos, err => { if (err.code === 1) return toast('צריך לאשר לאפליקציה גישה למיקום בהגדרות הדפדפן', 4000); if (pos && Date.now() - pos.ts < 90000) return; if (Date.now() - gpsWarned > 120000) { gpsWarned = Date.now(); toast('אין קליטת GPS כרגע', 4000); } }, {enableHighAccuracy:true, maximumAge:2000, timeout:20000});
}
function onPos(p) {
  pos = {lat:p.coords.latitude, lng:p.coords.longitude, acc:p.coords.accuracy, ts:p.timestamp};
  const ll = [pos.lat, pos.lng];
  if (!meMarker) { meMarker = L.marker(ll, {title:'המיקום שלי', alt:'המיקום שלי', keyboard:false, icon:dot('#2e86de', 18), zIndexOffset:1000}).addTo(map); accCircle = L.circle(ll, {radius:pos.acc, color:'#2e86de', weight:1, fillOpacity:.08}).addTo(map); }
  else { meMarker.setLatLng(ll); accCircle.setLatLng(ll).setRadius(pos.acc); }
  if (follow) map.panTo(ll);
  checkZones(); checkAntiquities(); if (rec && (!IS_NATIVE || p.nat)) addTrackPoint(); if (navT) updNav();
}
function checkZones() {
  const here = [pos.lat, pos.lng]; const hits = [];
  for (const z of D.zones.filter(z => !govCovers(z))) {
    const d = hav(here, [z.lat, z.lng]);
    if (d <= z.radius) { hits.push(z.name); if (!inZones.has(z.id)) { inZones.add(z.id); notify('zone', '⛔ אתם בתוך אזור אסור לחיפוש', z.name, [300, 150, 300]); } }
    else if (d > z.radius + 15) inZones.delete(z.id);
  }
  if (typeof antiHit !== 'undefined' && antiHit) { const gn = typeof antiName === 'string' && antiName ? T('אתר עתיקות מוכרז:') + ' ' + antiName : 'אתר עתיקות מוכרז (GovMap)'; hits.push(gn); if (!inZones.has('_gov')) { inZones.add('_gov'); notify('zone', '⛔ אתם בתוך אזור אסור לחיפוש', gn, [300, 150, 300]); } } else inZones.delete('_gov');
  const w = Q('#warn');
  if (hits.length) { w.textContent = '⛔ אתם בתוך אזור אסור לחיפוש: ' + hits.join(', ') + '. כבו את הגלאי וצאו מהאזור.'; w.classList.add('on'); }
  else w.classList.remove('on');
}
Q('#bLoc').onclick = () => { follow = !follow; Q('#bLoc').classList.toggle('on', follow); if (pos) map.setView([pos.lat, pos.lng], Math.max(map.getZoom(), 17)); else toast('מחפש GPS…'); };
map.on('dragstart', () => { follow = false; Q('#bLoc').classList.remove('on'); });
Q('#bHeat').onclick = () => { heatOn = !heatOn; Q('#bHeat').classList.toggle('on', heatOn); drawHeat(); if (heatOn && !D.finds.some(f => f.cat !== JUNK)) toast('עדיין אין ממצאים למפת החום'); };

/* ---------- track recording ---------- */
let rec = null, recLine = null, recTimer = null, wakeLock = null;
Q('#bTrack').onclick = () => rec ? stopTrack() : startTrack();
async function startTrack() {
  rec = {id:uid(), siteId:D.meta.site, start:Date.now(), points:[], distance:0, profileId:D.meta.activeProfile || null, car:carFor(D.sites.find(s => s.id === D.meta.site))};
  covOn = true; Q('#bCov').classList.add('on');
  layers.track.clearLayers(); layers.view.clearLayers();
  recLine = L.polyline([], {color:'#d9822b', weight:5}).addTo(layers.track);
  Q('#bTrack').innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-square"/></svg>עצור מעקב'; Q('#bTrack').className = 'dng';
  Q('#hud').classList.add('on'); follow = true; Q('#bLoc').classList.add('on');
  recTimer = setInterval(updHud, saverOn() ? 10000 : 1000); updHud(); setTimeout(batWatch, 1500);
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
  if (pos) addTrackPoint();
  toast(IS_NATIVE ? 'המעקב התחיל. אפשר לכבות את המסך, המסלול ממשיך להירשם.' : 'המעקב התחיל. השאירו את המסך דלוק לדיוק מרבי.');
}
function addTrackPoint() {
  if (!pos || pos.acc > 35) return;
  const p = [pos.lat, pos.lng], last = rec.points[rec.points.length - 1];
  if (last) { const d = hav([last[0], last[1]], p); if (d < 3) return; rec.distance += d; }
  rec.points.push([pos.lat, pos.lng, pos.ts]); recLine.addLatLng(p); drawCoverage(); pushLive();
}
Q('#hud').onclick = () => { if (rec?.car) navTo({name:'🚗 הרכב', lat:rec.car[0], lng:rec.car[1]}); };
const saverOn = () => D.meta.power === 'saver';
/* Battery: shown in the bar while recording, with one warning at 20%. */
let batt = null, battWarned = false;
async function batWatch() {
  battWarned = false;
  try { if (!batt && navigator.getBattery) { batt = await navigator.getBattery(); batt.addEventListener('levelchange', batCheck); } } catch {}
  batCheck(); updHud();
}
function batCheck() {
  if (!rec || !batt || batt.charging) return;
  if (batt.level <= 0.2 && !battWarned) { battWarned = true; notify('due', 'סוללה חלשה', saverOn() ? 'נשארו ' + Math.round(batt.level * 100) + '% סוללה. כדאי לתכנן את החזרה.' : 'נשארו ' + Math.round(batt.level * 100) + '% סוללה. אפשר לעבור למצב חיסכון במסך עוד ← תצוגה בשטח.', [300, 150, 300]); toast(saverOn() ? 'סוללה חלשה. כדאי לתכנן את החזרה.' : 'סוללה חלשה. אפשר לעבור למצב חיסכון במסך עוד ← תצוגה בשטח.', 6000); }
}
function updHud() { if (!rec) return; Q('#hud').classList.toggle('car', !!rec.car); Q('#hud').setAttribute('role', 'button'); Q('#hud').setAttribute('aria-label', 'נווט לרכב'); const fs = D.finds.filter(f => f.ts >= rec.start), n = fs.filter(f => !isJunk(f)).length; Q('#hud').textContent = `⏱ ${fmtDur(Date.now() - rec.start)} · 👣 ${fmtKm(rec.distance)}${rec.steps > 0 ? ` · 🚶 ${rec.steps.toLocaleString()}` : ''}${batt && !batt.charging ? ` · 🔋${Math.round(batt.level * 100)}%` : ''} · ⛏ ${fs.length} · 💰 ${n}` + hudArea() + sunHud(); if (Q('#v-home').classList.contains('on')) renderHome(); }
async function stopTrack() {
  clearInterval(recTimer); rec.end = Date.now();
  try { await wakeLock?.release(); } catch {} wakeLock = null;
  const t = rec; rec = null; await setMeta('lastCar', t.car || (t.points[0] ? [t.points[0][0], t.points[0][1]] : null)); const safe = await endLive(true);
  Q('#bTrack').innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-play"/></svg>התחל מעקב'; Q('#bTrack').className = 'pri'; Q('#hud').classList.remove('on');
  if (t.points.length < 2) { toast('המסלול קצר מדי ולא נשמר'); layers.track.clearLayers(); drawCoverage(); renderHome(); outingSummary(t, safe, false); return; }
  await put('tracks', t); D.tracks.push(t); drawCoverage(); renderAll(); checkBadges(); outingSummary(t, safe, true);
  if (t.shareCov) shareTrackCov(t).catch(e => console.warn('cov', e));
}
document.addEventListener('visibilitychange', async () => { if (rec && document.visibilityState === 'visible' && !wakeLock) { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} } });

/* ---------- sheet ---------- */
function openSheet(html) {
  const B = Q('#sheetBody'); B.innerHTML = html; Q('#sheet').classList.add('on'); B.scrollTop = 0;
  /* long sheets whose close button is below the fold get a sticky back bar on top */
  if (B.querySelector('.digHead, .tour')) return;
  const CLOSE = ['סגור', 'ביטול', 'Close', 'Cancel', 'Закрыть', 'Отмена'];
  const bar = document.createElement('div'); bar.className = 'sTop'; bar.innerHTML = `<button type="button" id="sBack">› <span>חזרה</span></button>`; B.prepend(bar);
  Q('#sBack').onclick = () => { const btns = [...B.querySelectorAll('button')].filter(b => b.id !== 'sBack' && CLOSE.includes(b.textContent.trim())); const c = btns[btns.length - 1]; c ? c.click() : closeSheet(); };
  requestAnimationFrame(() => { const c = [...B.querySelectorAll('button')].filter(b => b.id !== 'sBack' && CLOSE.includes(b.textContent.trim())).pop(); const hidden = B.scrollHeight > B.clientHeight + 4 && (!c || c.getBoundingClientRect().top > B.getBoundingClientRect().bottom); bar.hidden = !hidden; });
}
function closeSheet() { Q('#sheet').classList.remove('on'); Q('#sheetBody').innerHTML = ''; }
Q('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };
function ask(q, yes = 'כן', cls = 'dng') { return new Promise(r => { openSheet(`<h2>${esc(q)}</h2><div class="row" style="margin-top:12px"><button class="${cls}" id="aY">${esc(yes)}</button><button id="aN">ביטול</button></div>`); Q('#aY').onclick = () => { closeSheet(); r(true); }; Q('#aN').onclick = () => { closeSheet(); r(false); }; }); }
async function removeItem(store, id, q) { if (!(await ask(q, 'מחק'))) return; await del(store, id); D[store] = D[store].filter(x => x.id !== id); drawMap(); renderAll(); }

/* ---------- photos ---------- */
async function compress(file) {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const k = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', .82));
}
const urls = new Map();
const photoUrl = f => { if (!f.photo) return ''; if (!urls.has(f.id)) urls.set(f.id, URL.createObjectURL(f.photo)); return urls.get(f.id); };

