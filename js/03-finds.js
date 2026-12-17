// ILDetect · 03-finds
/* ---------- finds ---------- */
let pickMode = null;

function findForm(existing, pre) {
  const f = existing || pre || {};
  const where = existing ? 'המיקום השמור' : pre?.at ? 'הנקודה שנבחרה במפה' : pos && pos.acc < 50 ? `המיקום שלי (דיוק ±${Math.round(pos.acc)} מ׳)` : 'מרכז המפה (אין GPS מדויק)';
  openSheet(`<h2>${existing ? 'עריכת ממצא' : 'ממצא חדש'}</h2><p class="muted">ייקלט ב: ${esc(where)}</p>
    <label for="fP">תמונה</label><input type="file" id="fP" accept="image/*" capture="environment">
    <div class="row" style="justify-content:space-between"><label for="fT">מה זה?</label><button id="fCat" style="min-height:34px">📖 מהקטלוג</button></div><input id="fT" value="${esc(f.title || '')}" placeholder="למשל: 10 אגורות 1985">
    <label for="fC">קטגוריה</label><select id="fC">${CATS.map(c => `<option${c === f.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <div class="grid2">
      <div><label for="fV">אות בגלאי (VDI)</label><input id="fV" type="number" inputmode="numeric" value="${esc(f.vdi ?? '')}"></div>
      <div><label for="fD">עומק (ס״מ)</label><input id="fD" type="number" inputmode="numeric" value="${esc(f.depth ?? '')}"></div>
    </div>
    <label for="fM">מתכת</label><select id="fM">${METALS.map(m => `<option${m === f.metal ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>
    <label for="fN">הערות</label><textarea id="fN" rows="2">${esc(f.notes || '')}</textarea>
    <details style="margin-top:8px"><summary>פרטי אוסף</summary>
      <label for="fSt">סטטוס</label><select id="fSt">${STATUSES.map(s => `<option${s === (f.status || STATUSES[1]) ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <div class="grid2"><div><label for="fEra">תקופה</label><select id="fEra">${ERAS.map(s => `<option${s === (f.era || 'לא ידוע') ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div><div><label for="fVal">שווי משוער (₪)</label><input id="fVal" type="number" inputmode="numeric" value="${esc(f.value ?? '')}"></div></div>
      <label for="fSto">איפה שמור</label><input id="fSto" value="${esc(f.storage || '')}" placeholder="למשל: קופסה 2, מגירה עליונה">
    </details>
    <p class="muted" id="fOld" hidden>⚠ אם הפריט עשוי להיות עתיק, השאירו אותו במקום, צלמו אותו ודווחו לרשות העתיקות.</p>
    <div class="row" style="margin-top:12px"><button class="pri" id="fOk">שמור</button><button id="fX">ביטול</button></div>`);
  const updOld = () => Q('#fOld').hidden = Q('#fC').value !== OLD; Q('#fC').onchange = updOld; updOld();
  Q('#fCat').onclick = () => coinCatalog(c => { Q('#fT').value = c.name + (c.years ? ' (' + c.years + ')' : ''); Q('#fC').value = c.cat || 'מטבע'; const er = eraOf(c.p); if (er) Q('#fEra').value = er; const m = METALS.find(x => c.metal && c.metal.includes(x.split(' ')[0])); if (m) Q('#fM').value = m; });
  Q('#fX').onclick = closeSheet;
  Q('#fOk').onclick = async () => {
    Q('#fOk').disabled = true;
    const file = Q('#fP').files[0];
    const c = map.getCenter();
    const o = existing ? {...existing} : pre?.at ? {id:uid(), ts:Date.now(), siteId:D.meta.site, lat:pre.at.lat, lng:pre.at.lng} : {id:uid(), ts:Date.now(), siteId:D.meta.site, lat:pos && pos.acc < 50 ? pos.lat : c.lat, lng:pos && pos.acc < 50 ? pos.lng : c.lng};
    o.status = Q('#fSt').value; o.era = Q('#fEra').value; o.value = Q('#fVal').value === '' ? null : +Q('#fVal').value; o.storage = Q('#fSto').value.trim();
    if (!existing) { const pr = activeProfile(); o.profileId = pr?.id || null; o.profileName = pr?.name || ''; }
    Object.assign(o, {title:Q('#fT').value.trim(), cat:Q('#fC').value, metal:Q('#fM').value, notes:Q('#fN').value.trim(),
      vdi:Q('#fV').value === '' ? null : +Q('#fV').value, depth:Q('#fD').value === '' ? null : +Q('#fD').value});
    if (file) { o.photo = await compress(file); urls.delete(o.id); }
    await put('finds', o); D.finds = D.finds.filter(x => x.id !== o.id).concat(o);
    if (!existing && pre?.audio) await rawPut('audio', {id:o.id, blob:pre.audio});
    closeSheet(); drawMap(); renderAll(); updHud();
    toast(o.cat === OLD ? 'נשמר. זכרו לדווח לרשות העתיקות.' : 'הממצא נשמר 🎉'); checkBadges();
  };
}
function showFind(id) {
  const f = D.finds.find(x => x.id === id); if (!f) return;
  const site = D.sites.find(s => s.id === f.siteId);
  openSheet(`${f.photo ? `<img src="${photoUrl(f)}" alt="" style="width:100%;max-height:50dvh;object-fit:contain;border-radius:12px;background:#0002">` : ''}
    <h2>${esc(f.title || f.cat)}</h2>
    <p><span class="chip${f.cat === OLD ? ' old' : ''}">${esc(f.cat)}</span><span class="chip">${esc(f.metal)}</span></p>
    <p class="muted">${fmtDate(f.ts)}${site ? ' · ' + esc(site.name) : ''}${f.vdi != null ? ' · VDI ' + esc(f.vdi) : ''}${f.depth != null ? ' · ' + esc(f.depth) + ' ס״מ' : ''}</p>
    ${f.size ? `<p class="muted">📏 קוטר משוער: ${esc(f.size)} מ״מ</p>` : ''}
    ${f.notes ? `<p>${esc(f.notes)}</p>` : ''}
    ${f.status || f.storage || f.value != null ? `<p class="muted">${esc([f.status, f.era && f.era !== 'לא ידוע' ? f.era : '', f.storage ? '📦 ' + f.storage : '', f.value != null ? '₪' + f.value : ''].filter(Boolean).join(' · '))}</p>` : ''}
    <div class="row"><button class="acc" id="sh">שתף</button>${sb && me ? '<button id="shg">שתף בקבוצה</button>' : ''}<button id="go">במפה</button><button id="nv">🧭 נווט</button><button id="ed">ערוך</button>${f.cat === OLD ? '<button id="iaa">🏛 דיווח</button>' : ''}<button id="cl">סגור</button></div>
    ${f.photo ? `<div class="row" style="margin-top:8px"><span class="muted" style="align-self:center">מה זה?</span><button id="lens">🔍 Google</button>${sb && me && access.allowed ? '<button id="askg">❓ שאל את הקבוצה</button>' : ''}${CFG.aiIdentify && sb && me && access.allowed ? '<button id="ai">🤖 זיהוי</button>' : ''}</div>` : ''}
    <details style="margin-top:10px"><summary class="muted" style="min-height:40px;display:flex;align-items:center">עוד פעולות</summary><div class="row" style="margin-top:6px">${f.cat !== OLD ? '<button id="iaa">🏛 דיווח לרשות העתיקות</button>' : ''}<button id="cln">🧽 מדריך ניקוי</button>${f.photo ? '<button id="msr">📏 מדידת קוטר</button>' : ''}<button class="dng" id="dl">מחק</button></div></details>`);
  Q('#cl').onclick = closeSheet;
  getAudio(f.id).then(a => { if (a && Q('#cl')) { const b = document.createElement('button'); b.textContent = '🔊 צליל האות'; b.onclick = () => playTone(f.id); Q('#cl').before(b); } }).catch(() => {});
  Q('#go').onclick = () => { closeSheet(); show('map'); map.setView([f.lat, f.lng], 19); };
  Q('#ed').onclick = () => findForm(f);
  Q('#dl').onclick = () => removeItem('finds', f.id, 'למחוק את הממצא?');
  Q('#sh').onclick = () => shareFind(f);
  Q('#nv').onclick = () => { closeSheet(); navTo({name:f.title || f.cat, lat:f.lat, lng:f.lng}); };
  Q('#iaa').onclick = () => iaaReport(f);
  if (Q('#ai')) Q('#ai').onclick = () => aiIdentify(f);
  Q('#cln').onclick = () => cleaningGuide(f.metal);
  if (Q('#msr')) Q('#msr').onclick = () => measureFind(f);
  if (Q('#lens')) Q('#lens').onclick = () => lensSearch(f);
  if (Q('#askg')) Q('#askg').onclick = () => { closeSheet(); shareFindToGroup(f, true); };
  if (Q('#shg')) Q('#shg').onclick = () => shareFindToGroup(f);
}
let findsShown = 60;
const CAT_IC = {'מטבע':'🪙','תכשיט':'💍','כפתור / סיכה':'🔘','כלי / חלק מתכת':'🔧','תרמיל / קליע':'🎯','אולי עתיק — לדווח':'🏺','פסולת':'🗑','אות שווא':'∅','אחר':'❔'};
function renderFinds() {
  const all = [...D.finds].sort((a, b) => b.ts - a.ts), junkN = all.filter(isJunk).length;
  const list = showJunk ? all : all.filter(f => !isJunk(f)), page = list.slice(0, findsShown);
  const v = Q('#v-finds');
  v.innerHTML = logTabs('finds') + `<div class="row" style="justify-content:space-between"><h2 class="sec">הממצאים שלי (${list.length})</h2>${junkN ? `<button id="tJunk" style="min-height:36px">${showJunk ? 'הסתר' : 'הצג'} פסולת (${junkN})</button>` : ''}</div>` + (list.length ? '' : '<div class="card muted">עדיין אין ממצאים. במפה לחצו על "חפירה" כשאתם מוצאים משהו.</div>') +
    `<div class="gal">${page.map(f => `<button class="gcard find${isJunk(f) ? ' junk' : ''}" data-id="${esc(f.id)}">
      ${f.photo ? `<img src="${photoUrl(f)}" alt="" loading="lazy" decoding="async">` : `<div class="gph" aria-hidden="true">${CAT_IC[f.cat] || '🪙'}</div>`}
      <div class="gt"><h3>${esc(f.title || f.cat)}</h3>
      <div>${f.cat === OLD ? '<span class="chip old">לדווח</span>' : ''}${f.vdi != null ? `<span class="chip">VDI ${esc(f.vdi)}</span>` : ''}${f.depth != null ? `<span class="chip">${esc(f.depth)} ס״מ</span>` : ''}</div>
      <div class="muted" style="font-size:12px">${fmtDate(f.ts)}</div></div></button>`).join('')}</div>${list.length > page.length ? `<button id="fMore" style="width:100%;margin:10px 0">הצג עוד (${list.length - page.length})</button>` : ''}`;
  if (Q('#fMore')) Q('#fMore').onclick = () => { findsShown += 60; renderFinds(); };
  v.querySelectorAll('.find').forEach(el => el.onclick = () => showFind(el.dataset.id));
  if (Q('#tJunk')) Q('#tJunk').onclick = () => { showJunk = !showJunk; renderFinds(); };
  bindLogTabs(v);
}

/* ---------- POIs & zones ---------- */
Q('#bPoi').onclick = () => startPick('poi');
Q('#bZone').onclick = () => startPick('zone');
function startPick(kind) {
  pickMode = kind; Q('#bPoi').classList.toggle('on', kind === 'poi'); Q('#bZone').classList.toggle('on', kind === 'zone');
  toast(kind === 'poi' ? 'לחצו על המפה במקום הנקודה (או החזיקו את הכפתור כדי להשתמש במיקום שלי)' : 'לחצו על המפה במרכז האזור האסור', 4000);
}
Q('#bPoi').oncontextmenu = e => { e.preventDefault(); if (pos) { pickMode = null; Q('#bPoi').classList.remove('on'); poiForm(pos.lat, pos.lng); } };
map.on('click', e => {
  if (!pickMode) return;
  const k = pickMode; pickMode = null; Q('#bPoi').classList.remove('on'); Q('#bZone').classList.remove('on');
  k === 'poi' ? poiForm(e.latlng.lat, e.latlng.lng) : zoneForm(e.latlng.lat, e.latlng.lng);
});
function poiForm(lat, lng) {
  openSheet(`<h2>נקודת עניין</h2>
    <label for="pN">שם</label><input id="pN" placeholder="למשל: עץ אקליפטוס גדול">
    <label for="pT">סוג</label><select id="pT">${POI_TYPES.map(t => `<option>${esc(t)}</option>`).join('')}</select>
    <label for="pNo">הערות</label><textarea id="pNo" rows="2"></textarea>
    <div class="row" style="margin-top:12px"><button class="pri" id="pOk">שמור</button><button id="pX">ביטול</button></div>`);
  Q('#pX').onclick = closeSheet;
  Q('#pOk').onclick = async () => {
    const o = {id:uid(), siteId:D.meta.site, name:Q('#pN').value.trim() || Q('#pT').value, type:Q('#pT').value, notes:Q('#pNo').value.trim(), lat, lng, ts:Date.now()};
    await put('pois', o); D.pois.push(o); closeSheet(); drawMap(); renderAll(); toast('הנקודה נשמרה');
  };
}
function zoneForm(lat, lng) {
  openSheet(`<h2>אזור אסור לחיפוש</h2><p class="muted">תקבלו התראה ורטט כשתיכנסו לאזור.</p>
    <label for="zN">שם</label><input id="zN" placeholder="למשל: תל עתיקות">
    <label for="zR">רדיוס (מטר)</label><input id="zR" type="number" inputmode="numeric" value="150">
    <label for="zNo">הערות</label><textarea id="zNo" rows="2"></textarea>
    <div class="row" style="margin-top:12px"><button class="dng" id="zOk">שמור אזור</button><button id="zX">ביטול</button></div>`);
  Q('#zX').onclick = closeSheet;
  Q('#zOk').onclick = async () => {
    const o = {id:uid(), user:true, name:Q('#zN').value.trim() || 'אזור אסור', radius:Math.max(10, +Q('#zR').value || 150), notes:Q('#zNo').value.trim(), lat, lng};
    await put('zones', o); D.zones.push(o); closeSheet(); drawMap(); if (pos) checkZones(); toast('האזור נשמר');
  };
}

/* ---------- tracks list ---------- */
function renderTracks() {
  const list = [...D.tracks].sort((a, b) => b.start - a.start);
  const v = Q('#v-tracks');
  v.innerHTML = logTabs('tracks') + `<h2 class="sec">מסלולים (${list.length})</h2>` + (list.length ? '' : '<div class="card muted">עדיין אין מסלולים. במפה לחצו על "▶ התחל מעקב" כשאתם יוצאים לשטח.</div>') +
    list.map(t => { const s = D.sites.find(x => x.id === t.siteId); const n = D.finds.filter(f => f.ts >= t.start && f.ts <= t.end && !isJunk(f)).length;
      return `<div class="card"><h3>${esc(s ? s.name : 'מסלול')} · ${fmtDate(t.start)}</h3>
      <p class="muted">👣 ${fmtKm(t.distance)} · ⏱ ${fmtDur(t.end - t.start)} · 💰 ${n} ממצאים</p>
      <div class="row"><button data-a="show" data-id="${esc(t.id)}">הצג במפה</button><button data-a="share" data-id="${esc(t.id)}" class="acc">שתף</button><button data-a="gpx" data-id="${esc(t.id)}">GPX</button><button data-a="del" data-id="${esc(t.id)}">מחק</button></div></div>`; }).join('');
  v.querySelectorAll('button[data-a]').forEach(b => b.onclick = () => {
    const t = D.tracks.find(x => x.id === b.dataset.id);
    if (b.dataset.a === 'show') { layers.view.clearLayers(); const l = L.polyline(t.points.map(p => [p[0], p[1]]), {color:'#8e44ad', weight:5}).addTo(layers.view); show('map'); map.fitBounds(l.getBounds(), {padding:[30, 30]}); }
    if (b.dataset.a === 'share') shareTrack(t);
    if (b.dataset.a === 'gpx') shareFile(new Blob([gpx(t)], {type:'application/gpx+xml'}), `track-${new Date(t.start).toISOString().slice(0, 10)}.gpx`);
    if (b.dataset.a === 'del') removeItem('tracks', t.id, 'למחוק את המסלול?');
  });
  bindLogTabs(v);
}
const gpx = t => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="detector-log" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(fmtDate(t.start))}</name><trkseg>` +
  t.points.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('') + '</trkseg></trk>' +
  D.finds.filter(f => f.ts >= t.start && f.ts <= t.end).map(f => `<wpt lat="${f.lat}" lon="${f.lng}"><name>${esc(f.title || f.cat)}</name></wpt>`).join('') + '</gpx>';

/* ---------- sharing ---------- */
const waze = (lat, lng) => `https://waze.com/ul?ll=${(+lat || 0).toFixed(6)},${(+lng || 0).toFixed(6)}&navigate=yes`;
async function shareData(data) {
  if (data.text) data = {...data, text:T(data.text)};
  try { if (navigator.canShare && navigator.canShare(data)) { await navigator.share(data); return true; } if (!data.files && navigator.share) { await navigator.share(data); return true; } } catch (e) { if (e.name === 'AbortError') return true; }
  return false;
}
async function shareFind(f) {
  const s = D.sites.find(x => x.id === f.siteId);
  const text = `מצאתי ${f.title || f.cat}${s ? ' ב' + s.name : ''}! 🪙\n${f.vdi != null ? 'VDI ' + f.vdi + ' · ' : ''}${f.depth != null ? f.depth + ' ס״מ עומק' : ''}`.trim();
  const files = f.photo ? [new File([f.photo], 'find.jpg', {type:'image/jpeg'})] : undefined;
  if (await shareData(files ? {text, files} : {text})) return;
  if (await shareData({text})) return;
  copy(text);
}
async function shareTrack(t) {
  const s = D.sites.find(x => x.id === t.siteId);
  const fs = D.finds.filter(f => f.ts >= t.start && f.ts <= t.end && !isJunk(f));
  const start = t.points[0];
  const text = `יצאתי לחפש${s ? ' ב' + s.name : ''} 🔎\n👣 ${fmtKm(t.distance)} · ⏱ ${fmtDur(t.end - t.start)}\n💰 ${fs.length} ממצאים${fs.length ? ': ' + fs.map(f => f.title || f.cat).join(', ') : ''}\n\nנקודת התחלה בווייז: ${waze(start[0], start[1])}`;
  const files = fs.filter(f => f.photo).slice(0, 6).map((f, i) => new File([f.photo], `find-${i + 1}.jpg`, {type:'image/jpeg'}));
  if (files.length && await shareData({text, files})) return;
  if (await shareData({text})) return;
  copy(text);
}
async function shareFile(blob, name) {
  const file = new File([blob], name, {type:blob.type});
  if (await shareData({files:[file], title:name})) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function copy(text, raw) { if (!raw) text = T(text); try { await navigator.clipboard.writeText(text); toast('הטקסט הועתק — הדביקו בווטסאפ'); } catch { openSheet(`<h2>העתיקו את הטקסט</h2><textarea rows="8" readonly>${esc(text)}</textarea><button id="cX" style="margin-top:8px">סגור</button>`); Q('#cX').onclick = closeSheet; } }

/* ---------- backup / import (share with friends) ---------- */
const b2d = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
/* data: URL -> Blob without fetch() (fetching data: URLs is blocked by the page's CSP) */
const d2b = async d => { const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(String(d)); if (!m) throw new Error('bad image data'); const raw = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); const u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); return new Blob([u], {type:m[1] || 'application/octet-stream'}); };
const META_SKIP = ['pushOn', 'site', 'liveToken', 'safety', 'notifSeen', 'movedAt'];
async function buildBackup(onlySites, everything) {
  const out = {app:'detector-log', v:1, at:Date.now(), sites:D.sites, pois:D.pois, zones:D.zones};
  if (!onlySites) {
    out.tracks = D.tracks;
    out.finds = await Promise.all(D.finds.map(async f => ({...f, photo:f.photo ? await b2d(f.photo) : null})));
    out.permits = await Promise.all(D.permits.map(async f => ({...f, photo:f.photo ? await b2d(f.photo) : null})));
    out.meta = {profiles:D.meta.profiles || [], gear:D.meta.gear || null, badges:D.meta.badges || []};
    if (everything) {
      out.metaAll = Object.fromEntries(Object.entries(D.meta).filter(([k]) => !META_SKIP.includes(k)));
      try { out.audio = await Promise.all((await all('audio')).map(async a => ({id:a.id, blob:a.blob ? await b2d(a.blob) : null}))); } catch { out.audio = []; }
    }
  }
  return out;
}
async function exportAll(onlySites) {
  const out = await buildBackup(onlySites);
  const name = onlySites ? 'אתרים-ונקודות.json' : `גיבוי-ILDetect-${new Date().toISOString().slice(0, 10)}.json`;
  shareFile(new Blob([JSON.stringify(out)], {type:'application/json'}), name);
}
async function importBackup(data) {
  if (!data || data.app !== 'detector-log') throw new Error(T('זה לא קובץ של ILDetect'));
  let n = 0;
  for (const s of ['sites','pois','zones','tracks']) for (const o of data[s] || []) { if (o && o.id && !D[s].some(x => x.id === o.id)) { await put(s, o); D[s].push(o); n++; } }
  for (const f of data.permits || []) { if (!f || !f.id || D.permits.some(x => x.id === f.id)) continue; const o = {...f, photo:f.photo ? await d2b(f.photo) : null}; await put('permits', o); D.permits.push(o); n++; }
  if (data.meta) { const ps = profiles(); for (const pr of data.meta.profiles || []) if (!ps.some(x => x.id === pr.id)) { ps.push(pr); n++; } await setMeta('profiles', ps); if (data.meta.gear && !D.meta.gear) await setMeta('gear', data.meta.gear); }
  for (const f of data.finds || []) { if (!f || !f.id || D.finds.some(x => x.id === f.id)) continue; const o = {...f, photo:f.photo ? await d2b(f.photo) : null}; await put('finds', o); D.finds.push(o); n++; }
  if (data.metaAll && typeof data.metaAll === 'object') for (const [k, v] of Object.entries(data.metaAll)) { if (!META_SKIP.includes(k) && D.meta[k] === undefined) await setMeta(k, v); }
  for (const a of data.audio || []) { try { if (a && a.id && a.blob && !(await getAudio(a.id))) await rawPut('audio', {id:a.id, blob:await d2b(a.blob)}); } catch {} }
  renderSites(); drawMap(); renderAll(); applyDisplay();
  return n;
}
Q('#importFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { const n = await importBackup(JSON.parse(await file.text())); toast(`יובאו ${n} פריטים חדשים`); }
  catch (err) { toast('הייבוא נכשל: ' + err.message, 4000); }
};

