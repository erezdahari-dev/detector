// ILDetect · 07-tools
/* ========== v3 ========== */
/* satellite + offline */
Q('#bSat').onclick = () => { setBase(!baseIsSat); setMeta('sat', baseIsSat); };
function offlineHtml() { return `<h2 class="sec">מפות לשטח בלי קליטה</h2><div class="card">
  <p style="margin-top:0">כל אזור שראיתם במפה נשמר בטלפון ונפתח גם בלי קליטה. לפני יציאה לאזור בלי קליטה, הכינו אותו מהבית:</p>
  <ol style="margin:0 0 8px;padding-inline-start:20px"><li>פתחו את המפה על אזור החיפוש, בזום של רחוב או קרוב יותר.</li><li>בחרו מפה רגילה או תצלום אוויר (אפשר להכין את שתיהן).</li><li>לחצו "הכן את האזור שעל המסך" והשאירו את המסך פתוח כדקה.</li></ol>
  <div class="row"><button class="pri" id="prepOff">🗺️ הכן את האזור שעל המסך</button><button id="clrTiles">נקה מפות שמורות</button></div>
  <p id="tileCount" class="muted" style="margin:6px 0 0">…</p><div id="offAreas"></div>
  <p class="muted" style="margin:6px 0 0">המפות הן של OpenStreetMap ו-Esri. התנאים שלהם לא מאפשרים הורדה אוטומטית של אזורים גדולים, ולכן ההכנה עוברת על האזור כמו שהייתם גוללים בו בעצמכם, ומוגבלת לאזור של כמה קילומטרים.</p></div>`; }
const offAreas = () => D.meta.offAreas || [];
let prepRunning = false;
async function bindOffline() {
  const tc = document.querySelector('#v-more #tileCount'); if (!tc) return;
  try {
    const c = await caches.open(TILE_CACHE), n = (await c.keys()).length;
    const est = await navigator.storage?.estimate?.().catch(() => null);
    tc.innerHTML = `<span>${n} אריחי מפה שמורים</span>` + (est?.usage ? ` · <span>כ-${Math.round(est.usage / 1048576)} MB בטלפון</span>` : '');
  } catch { tc.textContent = 'שמירת מפות לא זמינה בדפדפן הזה'; }
  const box = document.querySelector('#v-more #offAreas');
  box.innerHTML = offAreas().length ? `<p style="margin:8px 0 4px"><b>אזורים שהוכנו</b></p>` + offAreas().slice().reverse().map((a, i) => `<div class="row" style="align-items:center"><span>${a.sat ? '🛰️' : '🗺️'} ${esc(a.name || 'אזור')} · ${new Date(a.ts).toLocaleDateString()}</span><button data-offshow="${offAreas().length - 1 - i}">הצג</button></div>`).join('') : '';
  box.querySelectorAll('[data-offshow]').forEach(b => b.onclick = () => { const a = offAreas()[+b.dataset.offshow]; show('map'); setBase(!!a.sat); map.fitBounds(a.b); });
  document.querySelector('#v-more #clrTiles').onclick = async () => { if (!confirm(T('למחוק את כל המפות השמורות? בלי קליטה המפה תופיע ריקה.'))) return; try { await caches.delete(TILE_CACHE); } catch {} await setMeta('offAreas', []); bindOffline(); toast('המפות השמורות נמחקו'); };
  document.querySelector('#v-more #prepOff').onclick = () => prepArea();
}
/* Goes over the area on screen at the next two zoom levels, view by view, like a person scrolling it. */
async function prepArea() {
  if (prepRunning) { prepRunning = false; return; }
  show('map'); await new Promise(r => setTimeout(r, 300));
  const z0 = Math.round(map.getZoom());
  if (z0 < 14) return toast('קרבו את המפה לאזור החיפוש (זום של רחוב), ואז נסו שוב', 5000);
  if (!navigator.onLine) return toast('צריך חיבור לאינטרנט כדי להכין מפה', 4000);
  try { await navigator.storage?.persist?.(); } catch {}
  const b = map.getBounds(), c0 = map.getCenter(), zs = [z0, z0 + 1, z0 + 2].filter(z => z <= 18);
  const views = [];
  for (const z of zs) { const k = 2 ** (z - z0); for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) views.push([z, b.getSouth() + (j + .5) * (b.getNorth() - b.getSouth()) / k, b.getWest() + (i + .5) * (b.getEast() - b.getWest()) / k]); }
  prepRunning = true; follow = false; Q('#bLoc')?.classList.remove('on');
  const layer = baseIsSat ? baseSat : baseOsm;
  for (let n = 0; n < views.length && prepRunning; n++) {
    const [z, la, ln] = views[n];
    toast(`מכין מפה לשטח… ${n + 1}/${views.length}`, 3000);
    const loaded = new Promise(r => { layer.once('load', r); setTimeout(r, 4000); });
    map.setView([la, ln], z, {animate:false});
    await loaded;
  }
  const done = prepRunning; prepRunning = false;
  map.setView(c0, z0, {animate:false});
  if (!done) return toast('ההכנה נעצרה');
  const site = D.sites.find(s => s.id === D.meta.site);
  const area = {b:[[b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]], z:zs, sat:baseIsSat, ts:Date.now(), name:site && map.getBounds().pad(.5).contains([site.lat, site.lng]) ? site.name : ''};
  await setMeta('offAreas', offAreas().concat([area]).slice(-20));
  toast(`האזור מוכן לשטח (${views.length} תצוגות, ${baseIsSat ? 'תצלום אוויר' : 'מפה רגילה'})`, 5000);
}

/* geometry helpers (local metres) */
const toXY = (lat0, lng0) => ([la, ln]) => [(ln - lng0) * 111320 * Math.cos(lat0 * Math.PI / 180), (la - lat0) * 110540];
const polyArea = pts => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const inPoly = (x, y, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
function coverageOf(area) {
  const lat0 = area.poly[0][0], lng0 = area.poly[0][1], f = toXY(lat0, lng0), P = area.poly.map(f), A = polyArea(P);
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cell = Math.max(0.5, Math.sqrt(A / 30000)), nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell);
  const inside = new Uint8Array(nx * ny), hit = new Uint8Array(nx * ny); let total = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (inPoly(x0 + (i + .5) * cell, y0 + (j + .5) * cell, P)) { inside[j * nx + i] = 1; total++; }
  for (const t of D.tracks.concat(rec ? [rec] : [])) {
    const r = (profById(t.profileId)?.sweep || 1.2) / 2, pts = (t.points || []).map(q => f([q[0], q[1]]));
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx) + r - x0) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(ay, by) - r - y0) / cell)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by) + r - y0) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const id = j * nx + i; if (inside[id] && !hit[id] && segDist(x0 + (i + .5) * cell, y0 + (j + .5) * cell, ax, ay, bx, by) <= r) hit[id] = 1; }
    }
  }
  let h = 0; for (let k = 0; k < hit.length; k++) h += hit[k];
  return {area:A, pct:total ? Math.round(h / total * 100) : 0};
}
function areaPopup(p) {
  const c = coverageOf(p);
  return `<b>⬠ ${esc(p.name)}</b><br>${Math.round(c.area).toLocaleString(LOC)} מ״ר · <b>כוסו ${c.pct}%</b><br>${esc(p.notes || '')}<br><button data-act="grid" data-id="${esc(p.id)}">${gridArea === p.id ? 'הסתר גריד' : '▤ גריד'}</button> <button data-act="navpoi" data-id="${esc(p.id)}">🧭 נווט</button> <button data-act="delpoi" data-id="${esc(p.id)}">מחק</button>`;
}

/* drawing a search area */
let drawPts = [], drawLine = null, drawing = false;
Q('#bArea').onclick = () => { drawing = true; drawPts = []; drawLine = L.polygon([], {color:'#2e86de', weight:2}).addTo(map); Q('#drawBar').style.display = 'block'; Q('#drawMsg').textContent = 'לחצו על המפה כדי לסמן פינות של אזור החיפוש (לפחות 3)'; };
map.on('click', e => { if (!drawing) return; drawPts.push([e.latlng.lat, e.latlng.lng]); drawLine.setLatLngs(drawPts); Q('#drawMsg').textContent = `${drawPts.length} נקודות`; });
const endDraw = () => { drawing = false; if (drawLine) drawLine.remove(); drawLine = null; Q('#drawBar').style.display = 'none'; };
Q('#drawX').onclick = endDraw;
Q('#drawUndo').onclick = () => { drawPts.pop(); drawLine.setLatLngs(drawPts); Q('#drawMsg').textContent = `${drawPts.length} נקודות`; };
Q('#drawOk').onclick = () => {
  if (drawPts.length < 3) return toast('צריך לפחות 3 נקודות');
  const pts = drawPts.slice(); endDraw();
  openSheet(`<h2>⬠ אזור חיפוש</h2><label for="arN">שם</label><input id="arN" placeholder="למשל: שדה מזרחי"><label for="arNo">הערות</label><textarea id="arNo" rows="2" placeholder="למשל: באישור החקלאי עד מרץ"></textarea><div class="row" style="margin-top:12px"><button class="pri" id="arOk">שמור</button><button id="arX">ביטול</button></div>`);
  Q('#arX').onclick = closeSheet;
  Q('#arOk').onclick = async () => { const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); const o = {id:uid(), siteId:D.meta.site, name:Q('#arN').value.trim() || 'אזור חיפוש', type:'אזור חיפוש', poly:pts, lat:c[0], lng:c[1], notes:Q('#arNo').value.trim(), ts:Date.now()}; await put('pois', o); D.pois.push(o); closeSheet(); drawMap(); toast('האזור נשמר. לחצו עליו כדי לראות כיסוי וגריד.'); };
};

/* grid lanes */
let gridToastFor = null; map.on('zoomend', () => { if (gridArea) drawGrid(); });
let gridArea = null; const gridLayer = L.layerGroup().addTo(map); let gridLanes = [];
function drawGrid() {
  gridLayer.clearLayers(); gridLanes = []; const a = D.pois.find(p => p.id === gridArea); if (!a) return;
  const lat0 = a.poly[0][0], lng0 = a.poly[0][1], f = toXY(lat0, lng0), P = a.poly.map(f);
  const back = ([x, y]) => [lat0 + y / 110540, lng0 + x / (111320 * Math.cos(lat0 * Math.PI / 180))];
  let best = 0, ang = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > best) { best = d; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux, w = activeProfile()?.sweep || 1.2;
  const proj = P.map(([x, y]) => x * vx + y * vy), lo = Math.min(...proj), hi = Math.max(...proj);
  let n = 0;
  const showLines = map.getZoom() >= 18;
  for (let off = lo + w / 2; off < hi && n < 400; off += w, n++) {
    const xs = [];
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], dp = p[0] * vx + p[1] * vy - off, dq = q[0] * vx + q[1] * vy - off; if ((dp <= 0) !== (dq <= 0)) { const t = dp / (dp - dq); xs.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } });
    xs.sort((m, k) => (m[0] * ux + m[1] * uy) - (k[0] * ux + k[1] * uy));
    for (let k = 0; k + 1 < xs.length; k += 2) { const seg = [back(xs[k]), back(xs[k + 1])]; gridLanes.push({n:n + 1, seg}); if (showLines) L.polyline(seg, {color:n % 2 ? '#8e44ad' : '#d35400', weight:1.5, opacity:.8, interactive:false}).addTo(gridLayer); }
  }
  if (!showLines) L.polygon(a.poly, {color:'#d35400', weight:2, fill:false, interactive:false}).addTo(gridLayer);
  if (gridToastFor === gridArea) return; gridToastFor = gridArea;
  toast(`${n} פסים ברוחב ${w} מ׳${showLines ? '' : ' — הגדילו זום כדי לראות אותם'}. דיוק ה־GPS בטלפון הוא 3–5 מ׳ — הפסים הם מדריך, לא סרגל. כדאי לסמן את תחילת הפס בשטח.`, 6000);
}
function laneNow() {
  if (!gridLanes.length || !pos) return '';
  let best = null; for (const l of gridLanes) { const a = toXY(pos.lat, pos.lng); const [p, q] = l.seg.map(a); const d = segDist(0, 0, p[0], p[1], q[0], q[1]); if (!best || d < best.d) best = {n:l.n, d}; }
  return best ? ` · פס ${best.n}` : '';
}
let hudCache = {t:0, s:''};
function hudArea() {
  if (!pos) return '';
  if (Date.now() - hudCache.t < 15000) return hudCache.s + laneNow();
  const a = D.pois.find(p => p.poly && inPoly(...toXY(p.poly[0][0], p.poly[0][1])([pos.lat, pos.lng]), p.poly.map(toXY(p.poly[0][0], p.poly[0][1]))));
  hudCache = {t:Date.now(), s:a ? ` · ⬠ ${a.name}: ${coverageOf(a).pct}%` : ''}; return hudCache.s + laneNow();
}

/* day score (Open-Meteo, multi-location) */
let scoreData = null, scoreAt = 0;
async function loadScores() {
  if (scoreData && Date.now() - scoreAt < 3600000) return scoreData;
  const S = D.sites; if (!S.length) return null;
  const lat = S.map(s => s.lat.toFixed(4)).join(','), lng = S.map(s => s.lng.toFixed(4)).join(',');
  let wx = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&timezone=auto&past_days=3&forecast_days=7&daily=weather_code,temperature_2m_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&hourly=soil_moisture_0_to_1cm`).then(r => r.json());
  if (!Array.isArray(wx)) wx = [wx];
  const B = S.map((s, i) => [s, i]).filter(([s]) => isBeach(s));
  let sea = [];
  if (B.length) { try { let m = await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${B.map(([s]) => s.lat.toFixed(4)).join(',')}&longitude=${B.map(([s]) => (s.lng - 0.02).toFixed(4)).join(',')}&timezone=auto&past_days=3&forecast_days=7&daily=wave_height_max`).then(r => r.json()); sea = Array.isArray(m) ? m : [m]; } catch {} }
  const out = S.map((s, i) => {
    const w = wx[i]; if (!w || !w.daily) return null;
    const d = w.daily, sm = w.hourly?.soil_moisture_0_to_1cm || [];
    const bi = B.findIndex(([, k]) => k === i), wv = bi >= 0 ? sea[bi]?.daily?.wave_height_max : null;
    const days = [];
    for (let k = 3; k < d.time.length; k++) {
      let sc = 6, why = [];
      const rain = d.precipitation_sum[k] || 0, prob = d.precipitation_probability_max[k] || 0, wind = d.wind_speed_10m_max[k] || 0, tmax = d.temperature_2m_max[k];
      const prior = (d.precipitation_sum[k - 1] || 0) + (d.precipitation_sum[k - 2] || 0) + (d.precipitation_sum[k - 3] || 0);
      const soil = sm.slice(k * 24, k * 24 + 24).filter(x => x != null); const soilAvg = soil.length ? soil.reduce((a, b) => a + b, 0) / soil.length : null;
      if (rain > 5) { sc -= 4; why.push('גשם'); } else if (rain > 1) { sc -= 2; why.push('טפטוף'); } else if (prob > 60) sc -= 1;
      if (wind > 40) { sc -= 2; why.push('רוח חזקה'); } else if (wind > 28) sc -= 1;
      if (tmax > 33) { sc -= 2; why.push('חם מאוד'); } else if (tmax > 29) sc -= 1; else if (tmax < 8) sc -= 1;
      if (!isBeach(s)) { if (prior >= 5 && prior <= 40 && rain <= 1) { sc += 1.5; why.push('אחרי גשם'); } if (soilAvg != null && soilAvg >= 0.15 && soilAvg <= 0.35) { sc += 1; why.push('קרקע לחה'); } else if (soilAvg != null && soilAvg < 0.08) { sc -= 1; why.push('קרקע יבשה'); } }
      if (wv) { const today = wv[k], before = Math.max(wv[k - 1] || 0, wv[k - 2] || 0); if (before >= 2 && today != null && today < 1.3) { sc += 3; why.push('אחרי סערה'); } else if (today != null && today > 2) { sc -= 3; why.push('ים סוער'); } else if (today != null && today < 0.6) { sc += 0.5; why.push('ים שקט'); } }
      days.push({date:d.time[k], code:d.weather_code[k], score:Math.max(0, Math.min(10, Math.round(sc))), why});
    }
    return {site:s, days};
  });
  scoreData = out; scoreAt = Date.now(); return out;
}
const scoreColor = s => s >= 8 ? '#27ae60' : s >= 6 ? '#d9822b' : '#c0392b';
async function fillScores() {
  const el = Q('#hScore'); if (!el) return;
  try {
    const all = await loadScores(); if (!all || !Q('#hScore')) return;
    const mine = all.find(x => x && x.site.id === D.meta.site);
    const best = all.filter(Boolean).flatMap(x => x.days.map(d => ({...d, site:x.site}))).sort((a, b) => b.score - a.score).slice(0, 3);
    const wd = t => new Date(t).toLocaleDateString(LOC, {weekday:'short', day:'numeric'});
    Q('#hScore').innerHTML = `${mine ? `<h2 class="sec">ציון יום — ${esc(mine.site.name)}</h2><div class="strip">${mine.days.map(d => `<div style="flex:0 0 84px;text-align:center;padding:8px"><div class="muted">${wd(d.date)}</div><div style="font-size:26px;font-weight:700;color:${scoreColor(d.score)}">${d.score}</div><div style="font-size:12px">${WX(d.code)} ${esc(d.why.slice(0, 2).join(', '))}</div></div>`).join('')}</div>` : ''}
      <h2 class="sec">איפה הכי שווה השבוע</h2>${best.map(b => `<div class="card row" style="justify-content:space-between" role="button" data-bs="${esc(b.site.id)}"><div><b>${esc(b.site.name)}</b><div class="muted">${wd(b.date)} · ${esc(b.why.join(', ') || 'תנאים נוחים')}</div></div><div style="font-size:26px;font-weight:700;color:${scoreColor(b.score)}">${b.score}</div></div>`).join('')}<p class="muted" style="font-size:12px">הציון משקלל גשם, רוח, חום, לחות קרקע וגלים. הוא כלי עזר, לא תחזית מדויקת.</p>`;
    document.querySelectorAll('[data-bs]').forEach(b => b.onclick = () => setSite(b.dataset.bs));
  } catch (e) { console.warn('scores', e); }
}

/* permits log */
function permitWarn(site) {
  if (!site) return '';
  const ps = D.permits.filter(p => p.siteId === site.id); if (!ps.length) return '';
  const today = new Date().toISOString().slice(0, 10), bad = ps.filter(p => p.expiry && p.expiry < today);
  return bad.length ? `<p style="color:#c0392b">⚠ האישור של ${esc(bad[0].owner || 'בעל הקרקע')} פג ב־${esc(bad[0].expiry)}.</p>` : `<p class="muted">📜 יש אישור בתוקף לאתר הזה.</p>`;
}
function permitsHtml() {
  const today = new Date().toISOString().slice(0, 10);
  return `<h2 class="sec">📜 אישורי בעלים</h2><div class="card">${D.permits.slice().sort((a, b) => (a.expiry || '9').localeCompare(b.expiry || '9')).map(p => { const s = D.sites.find(x => x.id === p.siteId), exp = p.expiry && p.expiry < today; return `<div class="row" style="justify-content:space-between;margin-bottom:8px"><div><b>${esc(p.place || s?.name || '')}</b><div class="muted">${esc(p.owner || '')}${p.phone ? ' · ' + esc(p.phone) : ''}</div><div style="font-size:13px;color:${exp ? '#c0392b' : 'var(--mute)'}">${p.expiry ? (exp ? 'פג ב־' : 'בתוקף עד ') + esc(p.expiry) : 'ללא תאריך תפוגה'}</div></div><button data-pm="${esc(p.id)}">פתח</button></div>`; }).join('') || '<p class="muted" style="margin-top:0">שמרו כאן אישור מחקלאי או מבעל קרקע: תמונה של האישור, פרטי קשר ותוקף.</p>'}<button class="pri" id="pmAdd">＋ אישור</button></div>`;
}
function permitForm(p) {
  p = p || {siteId:D.meta.site};
  openSheet(`<h2>📜 ${p.id ? 'אישור' : 'אישור חדש'}</h2>
    ${p.photo ? `<img src="${URL.createObjectURL(p.photo)}" alt="" style="width:100%;max-height:40dvh;object-fit:contain;border-radius:10px">` : ''}
    <label for="pmS">אתר</label><select id="pmS">${D.sites.map(s => `<option value="${esc(s.id)}"${s.id === p.siteId ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <label for="pmPl">חלקה / שדה</label><input id="pmPl" value="${esc(p.place || '')}" placeholder="למשל: הפרדס שמצפון לכביש">
    <div class="grid2"><div><label for="pmO">בעל הקרקע</label><input id="pmO" value="${esc(p.owner || '')}"></div><div><label for="pmT">טלפון</label><input id="pmT" type="tel" value="${esc(p.phone || '')}"></div></div>
    <div class="grid2"><div><label for="pmG">ניתן ב־</label><input id="pmG" type="date" value="${esc(p.given || '')}"></div><div><label for="pmE">בתוקף עד</label><input id="pmE" type="date" value="${esc(p.expiry || '')}"></div></div>
    <label for="pmPh">צילום האישור</label><input id="pmPh" type="file" accept="image/*" capture="environment">
    <label for="pmN">תנאים / הערות</label><textarea id="pmN" rows="2">${esc(p.notes || '')}</textarea>
    <div class="row" style="margin-top:12px"><button class="pri" id="pmOk">שמור</button>${p.id ? '<button class="dng" id="pmDel">מחק</button>' : ''}<button id="pmX">ביטול</button></div>`);
  Q('#pmX').onclick = closeSheet;
  if (Q('#pmDel')) Q('#pmDel').onclick = async () => { closeSheet(); await removeItem('permits', p.id, 'למחוק את האישור?'); renderMore(); };
  Q('#pmOk').onclick = async () => {
    const o = {...p, id:p.id || uid(), siteId:Q('#pmS').value, place:Q('#pmPl').value.trim(), owner:Q('#pmO').value.trim(), phone:Q('#pmT').value.trim(), given:Q('#pmG').value, expiry:Q('#pmE').value, notes:Q('#pmN').value.trim()};
    const file = Q('#pmPh').files[0]; if (file) { o.photo = await compress(file); delete o.photo_path; }
    await put('permits', o); D.permits = D.permits.filter(x => x.id !== o.id).concat(o); closeSheet(); renderMore(); toast('האישור נשמר');
  };
}
function bindPermits() { const v = Q('#v-more'); if (!v.querySelector('#pmAdd')) return; v.querySelector('#pmAdd').onclick = () => permitForm(); v.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => permitForm(D.permits.find(x => x.id === b.dataset.pm))); }

/* safety check-in + live location */
const dueDefault = () => { const d = new Date(Date.now() + 3 * 3600000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes() < 30 ? '00' : '30'); };
const dueFromInput = v => { if (!v) return null; const [hh, mm] = v.split(':').map(Number), d = new Date(); d.setHours(hh, mm, 0, 0); if (d.getTime() < Date.now() - 600000) d.setDate(d.getDate() + 1); return d.getTime(); };
const randTok = () => { const a = new Uint8Array(18); crypto.getRandomValues(a); return [...a].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 28); };
let liveTimer = null, lastLive = 0, dueWarned = 0;
async function startLive(due, siteName) {
  if (!sb || !me || !access.allowed) return;
  const token = randTok(); await setMeta('liveToken', token);
  const {error: e1} = await sb.from('live_tokens').upsert({user_id:me.id, token, due_at:due ? new Date(due).toISOString() : null});
  const {error: e2} = await sb.from('live_locations').upsert({user_id:me.id, display_name:myName().slice(0, 100), site_name:siteName.slice(0, 100), sharing:true, share_group:true, lat:pos?.lat ?? null, lng:pos?.lng ?? null, acc:pos?.acc ?? null, updated_at:new Date().toISOString()});
  if (e1 || e2) return toast('שיתוף המיקום נכשל: ' + (e1 || e2).message, 4000);
  const link = `${new URL('watch.html', location.href).href}#t=${token}`;
  const msg = `יצאתי לחפש עם הגלאי${siteName ? ' ב' + siteName : ''} 🔎\n${due ? 'אני אמור לחזור עד ' + new Date(due).toLocaleTimeString(LOC, {hour:'2-digit', minute:'2-digit'}) + '.\n' : ''}אם לא חזרתי בזמן, אפשר לראות איפה אני כאן:\n${link}`;
  openSheet(`<h2>🛡 הודעת יציאה</h2><p>שלחו לאיש קשר (בן/בת זוג, חבר) את ההודעה. הקישור מראה את המיקום האחרון שלכם רק כל עוד היציאה פעילה.</p><textarea id="lvT" rows="6">${esc(msg)}</textarea><div class="row" style="margin-top:8px"><button class="pri" id="lvS">שלח</button><button id="lvC">העתק</button><button id="lvX">אחר כך</button></div>`);
  Q('#lvS').onclick = async () => { if (!(await shareData({text:Q('#lvT').value}))) copy(Q('#lvT').value); closeSheet(); };
  Q('#lvC').onclick = () => copy(Q('#lvT').value); Q('#lvX').onclick = closeSheet;
  clearInterval(liveTimer); liveTimer = setInterval(() => { pushLive(true); checkDue(); }, 30000);
}
async function pushLive(force) {
  if (!sb || !me || !D.meta.liveToken || !pos) return;
  if (!force && Date.now() - lastLive < 30000) return; lastLive = Date.now();
  try { await sb.from('live_locations').update({lat:pos.lat, lng:pos.lng, acc:pos.acc, updated_at:new Date().toISOString()}).eq('user_id', me.id); } catch {}
}
function checkDue() {
  const s = D.meta.safety; if (!rec || !s?.due || Date.now() < s.due) return;
  if (Date.now() - dueWarned < 300000) return; dueWarned = Date.now();
  if (!notify('due', '⏰ עבר זמן החזרה', 'עדכנו את איש הקשר.', [400, 200, 400])) return;
  openSheet(`<h2>⏰ עבר זמן החזרה</h2><p>אמרתם שתחזרו עד ${new Date(s.due).toLocaleTimeString(LOC, {hour:'2-digit', minute:'2-digit'})}. עדכנו את איש הקשר.</p><div class="row"><button class="pri" id="dueX1">הארך בשעה</button><button id="dueMsg">שלח עדכון</button><button id="dueOk">סגור</button></div>`);
  Q('#dueX1').onclick = async () => { s.due += 3600000; await setMeta('safety', s); if (sb && me) await sb.from('live_tokens').update({due_at:new Date(s.due).toISOString()}).eq('user_id', me.id); closeSheet(); toast('הוארך בשעה'); };
  Q('#dueMsg').onclick = async () => { const t = 'אני בסדר, ממשיך עוד קצת בחיפוש 👍'; if (!(await shareData({text:t}))) copy(t); };
  Q('#dueOk').onclick = closeSheet;
}
setInterval(checkDue, 60000);
async function endLive(quiet) {
  clearInterval(liveTimer); const had = !!D.meta.liveToken, s = D.meta.safety;
  if (had && sb && me) { try { await sb.from('live_locations').update({sharing:false, share_group:false, lat:null, lng:null, acc:null}).eq('user_id', me.id); await sb.from('live_tokens').delete().eq('user_id', me.id); } catch {} }
  await setMeta('liveToken', null); await setMeta('safety', null);
  if (quiet) return had || !!s?.due;
  if (had || s?.due) setTimeout(() => { openSheet(`<h2>✅ חזרתם?</h2><p>שלחו לאיש הקשר שהכול בסדר. שיתוף המיקום הופסק והקישור כבר לא מציג מיקום.</p><div class="row"><button class="pri" id="bkS">שלח "חזרתי"</button><button id="bkX">סגור</button></div>`); Q('#bkS').onclick = async () => { const t = 'סיימתי לחפש וחזרתי בשלום ✅'; if (!(await shareData({text:t}))) copy(t); closeSheet(); }; Q('#bkX').onclick = closeSheet; }, 1200);
}

/* friends on the map */
const friends = L.layerGroup().addTo(map); let friendsAt = 0;
async function pollFriends() {
  if (!sb || !me || !access.allowed || Date.now() - friendsAt < 25000) return; friendsAt = Date.now();
  const {data} = await sb.from('live_locations').select('user_id,display_name,site_name,lat,lng,acc,updated_at').neq('user_id', me.id);
  friends.clearLayers();
  for (const f of data || []) { if (f.lat == null) continue; const mins = Math.round((Date.now() - new Date(f.updated_at)) / 60000);
    L.marker([f.lat, f.lng], {title:f.display_name || 'חבר', icon:L.divIcon({className:'', iconSize:[30, 30], iconAnchor:[15, 15], html:`<div style="width:30px;height:30px;border-radius:50%;background:#8e44ad;border:3px solid #fff;box-shadow:0 1px 4px #0006;display:grid;place-items:center;color:#fff;font-weight:700">${esc((f.display_name || '?').trim()[0] || '?')}</div>`})})
      .bindPopup(`<b>${esc(f.display_name || 'חבר')}</b><br>${f.site_name ? esc(f.site_name) + '<br>' : ''}עודכן לפני ${mins} דק׳`).addTo(friends); }
}
setInterval(() => { if (Q('#v-map').classList.contains('on')) pollFriends(); }, 30000);

/* collection */
const STATUSES = ['נשאר במקום','נאסף','נוקה','באוסף','נמסר לרשות העתיקות'];
const ERAS = ['לא ידוע','עתיק (לפני 1700)','עות׳מאני','מנדט בריטי','פרוטה','לירה','שקל ישן','שקל חדש','מודרני'];
const eraOf = p => !p ? null : p.includes('מנדט') ? 'מנדט בריטי' : p.includes('פרוטה') ? 'פרוטה' : p.includes('לירה') ? 'לירה' : p.includes('שקל ישן') ? 'שקל ישן' : p.includes('שקל חדש') ? 'שקל חדש' : p.includes('עות') ? 'עות׳מאני' : p.includes('עתיק') ? 'עתיק (לפני 1700)' : null;
function renderColl() {
  const v = Q('#v-coll'); if (!v) return;
  const items = D.finds.filter(f => !isJunk(f));
  const total = items.reduce((a, f) => a + (+f.value || 0), 0);
  const byEra = ERAS.map(e => ({e, list:items.filter(f => (f.era || 'לא ידוע') === e)})).filter(x => x.list.length);
  v.innerHTML = logTabs('coll') + `<h2 class="sec">האוסף שלי</h2><div class="grid2"><div class="card"><div class="big">${items.length}</div><div class="muted">פריטים</div></div><div class="card"><div class="big">₪${total.toLocaleString(LOC)}</div><div class="muted">שווי משוער</div></div></div>
    <div class="card"><b>סטטוס</b><div class="chips" style="margin-top:6px">${STATUSES.map(s => { const n = items.filter(f => (f.status || 'נאסף') === s).length; return n ? `<span class="chip">${esc(s)} · ${n}</span>` : ''; }).join('')}</div></div>
    <h2 class="sec">ציר זמן</h2>${byEra.map(x => `<div class="card"><b>${esc(x.e)}</b> <span class="muted">· ${x.list.length}</span><div class="strip" style="margin-top:8px">${x.list.sort((a, b) => b.ts - a.ts).map(f => `<div data-f="${esc(f.id)}" role="button">${f.photo ? `<img src="${photoUrl(f)}" alt="">` : '<div class="ph" style="display:grid;place-items:center;font-size:30px;background:var(--line);width:112px;height:84px">🪙</div>'}<span>${esc(f.title || f.cat)}</span></div>`).join('')}</div></div>`).join('') || '<div class="card muted">עוד אין פריטים באוסף.</div>'}
    <button id="clnAll" style="width:100%;margin-bottom:16px">🧽 מדריך ניקוי לפי מתכת</button>`;
  v.querySelectorAll('[data-f]').forEach(el => el.onclick = () => showFind(el.dataset.f));
  Q('#clnAll').onclick = () => cleaningGuide(); bindLogTabs(v);
}
const CLEAN = {
  'כללי':'מטבע או פריט שאולי הוא עתיק או נדיר — אל תנקו אותו בכלל. ניקוי מוריד מהערך ופוגע במידע. השאירו את הפטינה (השכבה הכהה/ירקרקה).',
  'נחושת / ברונזה':'שטיפה עדינה במים מזוקקים, מברשת רכה מאוד או קיסם עץ להוצאת אדמה. בלי חומצות, לימון, חומץ או חומרי הברקה — הם מסירים את הפטינה ולפעמים "מבשלים" את המתכת.',
  'כסף':'מים פושרים וטיפת סבון עדין, ייבוש במגבת רכה. בלי משחות ניקוי כסף על מטבעות אספנות. השחרה טבעית היא חלק מהמטבע.',
  'זהב':'מים וסבון עדין, מברשת רכה. זהב לא מחליד, כך שבדרך כלל מספיקה שטיפה.',
  'אלומיניום':'מים וסבון, מברשת שיניים רכה. בלי חומרים בסיסיים (סודה) — הם פוגעים באלומיניום.',
  'ברזל':'לא משרים במים! מנקים אדמה יבשה במברשת, מייבשים מיד ושומרים במקום יבש, רצוי עם שקיק סופח לחות.',
  'סגסוגת':'כמו נחושת/ברונזה: שטיפה עדינה בלבד, בלי חומרים כימיים.'
};
const REFS = [['10 אגורות', 22], ['שקל', 18], ['5 שקלים', 24], ['10 שקלים', 23], ['כרטיס אשראי (רוחב)', 85.6]];
function measureFind(f) {
  openSheet(`<div class="digHead"><h2>📏 מדידת ממצא</h2><button class="icb" id="mX" aria-label="סגור">${ic('x')}</button></div>
    <p class="muted" style="margin:4px 0">צלמו את הממצא ליד חפץ בגודל ידוע, באותו גובה, מלמעלה.</p>
    <label for="mRef">חפץ ייחוס בתמונה</label><select id="mRef">${REFS.map(([n, mm], i) => `<option value="${i}">${esc(n)} · ${mm} מ״מ</option>`).join('')}</select>
    <p id="mStep" style="font-weight:700;margin:8px 0;min-height:3em">1. לחצו על שני הקצוות של חפץ הייחוס</p>
    <canvas id="mC" style="width:100%;border-radius:12px;touch-action:none;background:#000"></canvas>
    <p id="mRes" class="big" style="text-align:center;min-height:36px"></p>
    <div class="row"><button id="mReset">התחל מחדש</button><button class="pri" id="mSave" disabled>שמור בממצא</button></div>`);
  const cv = Q('#mC'), x = cv.getContext('2d'), img = new Image(); let pts = [], mm = null;
  img.onload = () => { const W = Math.min(1200, img.naturalWidth), H = Math.round(W * img.naturalHeight / img.naturalWidth); cv.width = W; cv.height = H; draw(); };
  img.src = photoUrl(f);
  const draw = () => { x.drawImage(img, 0, 0, cv.width, cv.height); const r = Math.max(4, cv.width / 150);
    pts.forEach((p, i) => { x.fillStyle = i < 2 ? '#2e86de' : '#d9822b'; x.beginPath(); x.arc(p[0], p[1], r, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = r / 2; x.stroke(); });
    x.lineWidth = Math.max(2, cv.width / 300); if (pts.length >= 2) { x.strokeStyle = '#2e86de'; x.beginPath(); x.moveTo(...pts[0]); x.lineTo(...pts[1]); x.stroke(); } if (pts.length === 4) { x.strokeStyle = '#d9822b'; x.beginPath(); x.moveTo(...pts[2]); x.lineTo(...pts[3]); x.stroke(); } };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const upd = () => { const st = Q('#mStep'); st.textContent = pts.length < 2 ? '1. לחצו על שני הקצוות של חפץ הייחוס' : pts.length < 4 ? '2. לחצו על שני הקצוות של הממצא (בנקודה הרחבה ביותר)' : '✔ המדידה מוכנה';
    if (pts.length === 4) { const ref = REFS[+Q('#mRef').value][1], d0 = dist(pts[0], pts[1]); mm = d0 > 0 ? Math.round(ref * dist(pts[2], pts[3]) / d0 * 10) / 10 : null; Q('#mRes').textContent = mm ? `≈ ${mm} מ״מ` : ''; Q('#mSave').disabled = !mm; } else { mm = null; Q('#mRes').textContent = ''; Q('#mSave').disabled = true; } draw(); };
  cv.onclick = e => { if (pts.length >= 4) return; const r = cv.getBoundingClientRect(); pts.push([(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]); upd(); };
  Q('#mRef').onchange = upd; Q('#mReset').onclick = () => { pts = []; upd(); }; Q('#mX').onclick = () => showFind(f.id);
  Q('#mSave').onclick = async () => { const o = {...f, size:mm}; await put('finds', o); D.finds = D.finds.filter(y => y.id !== o.id).concat(o); toast(`📏 נשמר: ${mm} מ״מ`); renderAll(); showFind(o.id); };
}
function cleaningGuide(metal) {
  const keys = Object.keys(CLEAN), first = keys.find(k => metal && k.includes((metal || '').split(' ')[0])) || null;
  openSheet(`<h2>🧽 מדריך ניקוי</h2>${(first ? [first, ...keys.filter(k => k !== first)] : keys).map(k => `<div class="card"${k === first ? ' style="border-color:var(--acc)"' : ''}><b>${esc(k)}</b><div>${esc(CLEAN[k])}</div></div>`).join('')}<p class="muted" style="font-size:12px">הנחיות כלליות. לפריט בעל ערך — להתייעץ עם משמר או סוחר מוסמך לפני כל טיפול.</p><button id="clX" style="width:100%">סגור</button>`);
  Q('#clX').onclick = closeSheet;
}

/* AI identification (Supabase edge function) */
async function aiIdentify(f) {
  openSheet(`<h2>🤖 זיהוי מהתמונה</h2><p class="muted">מנתח…</p>`);
  try {
    const b64 = await b2d(f.photo);
    const {data, error} = await sb.functions.invoke('identify', {body:{image:b64, hint:[f.title, f.notes, f.vdi != null ? 'VDI ' + f.vdi : ''].filter(Boolean).join(' · ')}});
    if (error) { let msg = error.message; try { const j = await error.context.json(); msg = j.error === 'quota' ? `הגעתם למכסה היומית (${j.limit} זיהויים).` : j.error === 'not_configured' ? 'הזיהוי עוד לא הופעל: צריך להגדיר מפתח API בשרת.' : j.error === 'not_allowed' ? 'החשבון לא מאושר.' : msg; } catch {} throw new Error(msg); }
    const r = data.result || {};
    Q('#sheetBody').innerHTML = `<h2>🤖 ${esc(r.name || 'לא זוהה')}</h2>${r.possibly_ordnance ? '<p style="color:#c0392b;font-weight:700">⚠ ייתכן שזו תחמושת — לא לגעת (ראו ⚠ תחמושת במסך הבית).</p>' : ''}${r.possibly_antique ? '<p style="color:#c0392b">🏛 ייתכן שזו עתיקה (לפני 1700) — להשאיר ולדווח.</p>' : ''}
      <p>${esc([r.period, r.years, r.metal].filter(Boolean).join(' · '))}</p><p class="muted">ביטחון: ${esc(r.confidence || '—')}</p><p>${esc(r.notes || '')}</p>
      <p class="muted" style="font-size:12px">זיהוי אוטומטי יכול לטעות. ${data.used ? `השתמשתם היום ב־${data.used} זיהויים.` : ''}</p>
      <div class="row"><button class="pri" id="aiUse">עדכן את הממצא</button><button id="aiX">סגור</button></div>`;
    Q('#aiX').onclick = closeSheet;
    Q('#aiUse').onclick = async () => { const o = {...f, title:r.name || f.title, cat:CATS.includes(r.category) ? r.category : f.cat, metal:METALS.includes(r.metal) ? r.metal : f.metal, era:eraOf(r.period) || f.era, notes:[f.notes, r.notes ? '🤖 ' + r.notes : ''].filter(Boolean).join('\n')}; if (r.possibly_antique) o.cat = OLD; await put('finds', o); D.finds = D.finds.filter(x => x.id !== o.id).concat(o); closeSheet(); drawMap(); renderAll(); toast('הממצא עודכן'); };
  } catch (e) { Q('#sheetBody').innerHTML = `<h2>🤖 זיהוי</h2><p>${esc(e.message || e)}</p><button id="aiX">סגור</button>`; Q('#aiX').onclick = closeSheet; }
}

/* Google Lens (free) */
async function lensSearch(f) {
  const file = new File([f.photo], 'find.jpg', {type:'image/jpeg'});
  const shared = navigator.canShare && navigator.canShare({files:[file]}) ? await navigator.share({files:[file]}).then(() => true).catch(e => e.name === 'AbortError' ? 'abort' : false) : false;
  if (shared === 'abort') return;
  openSheet(`<h2>🔍 זיהוי ב־Google</h2>${shared ? '<p>בחלון השיתוף בחרו <b>Google Lens</b> (או "חיפוש תמונה ב־Google").</p>' : `<p>פתחו את Google Lens והעלו את התמונה של הממצא.</p><div class="row"><a href="https://lens.google.com/" target="_blank" rel="noopener"><button class="acc">פתח את Google Lens</button></a></div>`}
    <label for="lnN">מה Lens מצא? (לא חובה)</label><input id="lnN" placeholder="למשל: 10 מיל 1941" value="${esc(f.title || '')}">
    <div class="row" style="margin-top:12px"><button class="pri" id="lnOk">שמור בממצא</button><button id="lnCat">📖 בדוק בקטלוג</button><button id="lnX">סגור</button></div>`);
  Q('#lnX').onclick = closeSheet;
  Q('#lnCat').onclick = () => coinCatalog(c => { lensSave(f, c.name + (c.years ? ' (' + c.years + ')' : ''), c); });
  Q('#lnOk').onclick = () => lensSave(f, Q('#lnN').value.trim());
}
async function lensSave(f, name, c) {
  if (!name) return closeSheet();
  const o = {...f, title:name}; if (c) { o.cat = c.cat || o.cat; o.era = eraOf(c.p) || o.era; }
  await put('finds', o); D.finds = D.finds.filter(x => x.id !== o.id).concat(o); closeSheet(); drawMap(); renderAll(); toast('הממצא עודכן');
}

/* season summary image */
function seasonSheet() {
  openSheet(`<h2>📸 סיכום עונה</h2><div class="chips" id="seP"><button data-p="month" class="on">החודש</button><button data-p="year">השנה</button><button data-p="all">הכול</button></div><canvas id="seC" width="1080" height="1350" style="width:100%;border-radius:12px;margin-top:10px;background:#1f4d3a"></canvas><div class="row" style="margin-top:8px"><button class="pri" id="seS">שתף</button><button id="seX">סגור</button></div>`);
  let per = 'month'; const go = () => drawSeason(per);
  Q('#seP').onclick = e => { const b = e.target.closest('button'); if (!b) return; per = b.dataset.p; Q('#seP').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); go(); };
  Q('#seX').onclick = closeSheet;
  Q('#seS').onclick = () => Q('#seC').toBlob(async b => { const name = 'ILDetect-season.png'; if (!(await shareData({files:[new File([b], name, {type:'image/png'})], text:'סיכום העונה שלי ב־ILDetect 🔎'}))) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); } }, 'image/png');
  go();
}
async function drawSeason(per) {
  const c = Q('#seC'); if (!c) return; const x = c.getContext('2d'), now = new Date();
  const from = per === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1).getTime() : per === 'year' ? new Date(now.getFullYear(), 0, 1).getTime() : 0;
  const label = per === 'month' ? now.toLocaleDateString(LOC, {month:'long', year:'numeric'}) : per === 'year' ? String(now.getFullYear()) : 'כל הזמנים';
  const fs = D.finds.filter(f => f.ts >= from), good = fs.filter(f => !isJunk(f)), ts = D.tracks.filter(t => t.start >= from);
  const km = ts.reduce((a, t) => a + t.distance, 0) / 1000, area = ts.reduce((a, t) => a + t.distance * (profById(t.profileId)?.sweep || 1.2), 0);
  x.fillStyle = '#1f4d3a'; x.fillRect(0, 0, 1080, 1350); x.fillStyle = '#f2ead8'; x.fillRect(0, 1150, 1080, 200);
  x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = '#fff'; x.font = '700 76px Heebo, sans-serif'; x.fillText('סיכום העונה', 1010, 130);
  x.font = '400 44px Heebo, sans-serif'; x.fillStyle = '#cfe3d8'; x.fillText(label, 1010, 195);
  const stats = [[ts.length, 'יציאות'], [km.toFixed(1), 'ק״מ'], [fs.length, 'חפירות'], [good.length, 'ממצאים'], [Math.round(area).toLocaleString(LOC), 'מ״ר נסרקו'], [fs.length ? Math.round(good.length / fs.length * 100) + '%' : '—', 'הצלחה']];
  stats.forEach(([v, l], i) => { const cx = 1010 - (i % 3) * 330, cy = 300 + Math.floor(i / 3) * 170; x.fillStyle = '#ffffff1f'; x.beginPath(); x.roundRect(cx - 300, cy - 20, 300, 150, 24); x.fill(); x.fillStyle = '#f4c542'; x.font = '700 64px Heebo, sans-serif'; x.fillText(String(v), cx - 24, cy + 64); x.fillStyle = '#fff'; x.font = '400 34px Heebo, sans-serif'; x.fillText(l, cx - 24, cy + 112); });
  x.fillStyle = '#fff'; x.font = '700 44px Heebo, sans-serif'; x.fillText('הממצאים הבולטים', 1010, 690);
  const top = good.filter(f => f.photo).sort((a, b) => (+b.value || 0) - (+a.value || 0) || b.ts - a.ts).slice(0, 4);
  for (let i = 0; i < 4; i++) { const bx = 1010 - (i + 1) * 240 + 10, by = 720; x.fillStyle = '#ffffff1f'; x.beginPath(); x.roundRect(bx, by, 220, 220, 20); x.fill(); const f = top[i]; if (!f) continue;
    try { const im = await createImageBitmap(f.photo), s = Math.min(im.width, im.height); x.save(); x.beginPath(); x.roundRect(bx, by, 220, 220, 20); x.clip(); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, bx, by, 220, 220); x.restore(); } catch {}
    x.fillStyle = '#fff'; x.font = '400 28px Heebo, sans-serif'; x.textAlign = 'center'; x.fillText((f.title || f.cat).slice(0, 14), bx + 110, by + 262); x.textAlign = 'right'; }
  const pts = ts.flatMap(t => t.points || []);
  if (pts.length > 1) { const la = pts.map(p => p[0]), ln = pts.map(p => p[1]), a0 = Math.min(...la), a1 = Math.max(...la), b0 = Math.min(...ln), b1 = Math.max(...ln), sc = Math.min(860 / ((b1 - b0) || 1e-6), 150 / ((a1 - a0) || 1e-6));
    x.strokeStyle = '#f4c542'; x.lineWidth = 4; x.globalAlpha = .9; for (const t of ts) { x.beginPath(); (t.points || []).forEach((p, i) => { const px = 110 + (p[1] - b0) * sc, py = 1100 - (p[0] - a0) * sc; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); } x.globalAlpha = 1; }
  x.fillStyle = '#1f4d3a'; x.font = '700 56px Heebo, sans-serif'; x.fillText('ILDetect', 1010, 1265); x.font = '400 30px Heebo, sans-serif'; x.fillStyle = '#5d6a63'; x.fillText('יומן גלאי מתכות', 1010, 1310);
}

