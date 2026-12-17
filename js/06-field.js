// ILDetect · 06-field
/* ========== v2: profiles, gear, coverage, dig, navigation, conditions, catalog, IAA, UXO, home, group ========== */
let helpOnly = false, showJunk = false, covOn = false, conds = null, condsFor = null, feedCache = {}, activeGroup = null;
const DEF_GEAR = ['גלאי טעון + סוללה רזרבית','פינפוינטר','כף/מעדר חפירה','כפפות','שקית לפסולת','שקית/קופסה לממצאים','מים','טלפון טעון'];
const profiles = () => D.meta.profiles || [];
const profById = id => profiles().find(p => p.id === id);
const activeProfile = () => profById(D.meta.activeProfile);
function logTabs(a) { return `<div class="seg">${[['finds','ממצאים'],['coll','אוסף'],['tracks','מסלולים'],['stats','סטטיסטיקה']].map(([k, t]) => `<button data-lt="${k}" class="${k === a ? 'on' : ''}">${t}</button>`).join('')}</div>`; }
function bindLogTabs(v) { v.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => show(b.dataset.lt)); }

/* detector profiles */
function profilesHtml() {
  const ps = profiles(), act = D.meta.activeProfile;
  return `<h2 class="sec">הגלאים שלי</h2><div class="card">${ps.map(p => `<div class="row" style="justify-content:space-between;margin-bottom:8px"><div><b>${act === p.id ? '✅ ' : ''}${esc(p.name)}</b><div class="muted">${esc([p.model, p.program, p.coil ? 'סליל ' + (/[″"]/.test(p.coil) ? p.coil : p.coil + '″') : '', p.sens ? 'רגישות ' + p.sens : '', p.disc ? 'הפרדה ' + p.disc.split(' (')[0] : ''].filter(Boolean).join(' · '))}</div></div><div class="row"><button data-pa="${esc(p.id)}">פעיל</button><button data-pe="${esc(p.id)}">ערוך</button></div></div>`).join('') || '<p class="muted" style="margin-top:0">הוסיפו את הגלאי וההגדרות שלכם. כל חפירה ומסלול יירשמו עם הפרופיל הפעיל, ויומן האותות יופרד לפיו.</p>'}<button class="pri" id="pAdd">＋ פרופיל גלאי</button></div>`;
}
const DETECTORS = {
  'Minelab':['Equinox 600','Equinox 700','Equinox 800','Equinox 900','Vanquish 340','Vanquish 440','Vanquish 540','X-Terra Pro','X-Terra Elite','Manticore','CTX 3030','GPX 6000','Go-Find'],
  'Nokta':['Simplex+','Simplex Ultra','Legend','Double Score','Anfibio','Score'],
  'XP':['Deus','Deus II','ORX'],
  'Garrett':['ACE 300','ACE 400','AT Pro','AT Max','Apex','Vortex'],
  'Fisher':['F22','F44','F75'],
  'Quest':['Q20','Q35','X10 Pro'],
  'Teknetics':['T2','Eurotek'],
  'Makro':['Racer 2','Kruzer']
};
const PROGRAMS = ['כל המתכות (All Metal)','מטבעות / פארק','שדה (Field)','חוף (Beach)','מים / צלילה','תכשיטים','שרידים (Relic)','זהב (Gold)','מותאם אישית'];
const SENS = ['נמוכה','בינונית','גבוהה','מקסימלית','אוטומטית'];
const DISC = ['ללא — כל המתכות','נמוכה (מסנן ברזל קל)','בינונית','גבוהה (מטבעות בלבד)'];
const COILS = ['6″','8″','9×5″','10″','10×5.5″','11″','11×7″','12×10″','13″','15″'];
const SWEEPS = [0.6,0.8,1.0,1.2,1.5,1.8,2.0];
const selHtml = (id, opts, val, other) => { const has = !val || opts.includes(val); return `<select id="${id}">${opts.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}${other ? `<option value="__o"${!has ? ' selected' : ''}>אחר…</option>` : ''}</select>${other ? `<input id="${id}O" placeholder="הקלידו" value="${!has ? esc(val) : ''}" style="margin-top:6px"${has ? ' hidden' : ''}>` : ''}`; };
const selVal = id => { const s = Q('#' + id); return s.value === '__o' ? (Q('#' + id + 'O').value.trim()) : s.value; };
function profileForm(p) {
  p = p || {};
  const allModels = Object.entries(DETECTORS).flatMap(([b, ms]) => ms.map(m => b + ' ' + m));
  const known = !p.model || allModels.includes(p.model);
  openSheet(`<h2>${p.id ? 'עריכת פרופיל' : 'פרופיל גלאי חדש'}</h2>
    <label for="prM">דגם</label><select id="prM"><option value="">בחרו דגם…</option>${Object.entries(DETECTORS).map(([b, ms]) => `<optgroup label="${esc(b)}">${ms.map(m => { const v = b + ' ' + m; return `<option${v === p.model ? ' selected' : ''}>${esc(v)}</option>`; }).join('')}</optgroup>`).join('')}<option value="__o"${!known ? ' selected' : ''}>אחר…</option></select>
    <input id="prMO" placeholder="דגם הגלאי" value="${!known ? esc(p.model) : ''}" style="margin-top:6px"${known ? ' hidden' : ''}>
    <label for="prP">תוכנית / מצב</label>${selHtml('prP', PROGRAMS, p.program || PROGRAMS[1], true)}
    <div class="grid2"><div><label for="prS">רגישות</label>${selHtml('prS', SENS, p.sens || 'גבוהה', true)}</div><div><label for="prD">הפרדה</label>${selHtml('prD', DISC, p.disc || DISC[1], true)}</div></div>
    <div class="grid2"><div><label for="prC">סליל</label>${selHtml('prC', COILS, p.coil || '11″', true)}</div><div><label for="prW">רוחב סריקה</label><select id="prW">${SWEEPS.map(w => `<option value="${w}"${w === (+p.sweep || 1.2) ? ' selected' : ''}>${w} מ׳</option>`).join('')}</select></div></div>
    <p class="muted">רוחב סריקה = כמה רחב כל מעבר בהנפת הגלאי. קובע את מפת הכיסוי.</p>
    <label for="prN">שם לפרופיל (לא חובה)</label><input id="prN" value="${esc(p.name || '')}" placeholder="למשל: חוף — רגישות גבוהה">
    <div class="row" style="margin-top:12px"><button class="pri" id="prOk">שמור</button>${p.id ? '<button class="dng" id="prDel">מחק</button>' : ''}<button id="prX">ביטול</button></div>`);
  ['prM','prP','prS','prD','prC'].forEach(id => { const s = Q('#' + id), o = Q('#' + id + 'O'); if (o) s.onchange = () => { o.hidden = s.value !== '__o'; if (!o.hidden) o.focus(); }; });
  Q('#prX').onclick = closeSheet;
  if (Q('#prDel')) Q('#prDel').onclick = async () => { await setMeta('profiles', profiles().filter(x => x.id !== p.id)); if (D.meta.activeProfile === p.id) await setMeta('activeProfile', null); closeSheet(); renderMore(); };
  Q('#prOk').onclick = async () => {
    const model = selVal('prM'), program = selVal('prP');
    if (!model) return toast('בחרו דגם');
    const o = {id:p.id || uid(), model, program, sens:selVal('prS'), disc:selVal('prD'), coil:selVal('prC'), sweep:+Q('#prW').value || 1.2};
    o.name = Q('#prN').value.trim() || `${model.split(' ').slice(1).join(' ') || model} · ${program.split(' (')[0]}`;
    await setMeta('profiles', profiles().filter(x => x.id !== o.id).concat(o)); if (!D.meta.activeProfile) await setMeta('activeProfile', o.id);
    closeSheet(); renderMore(); renderHome(); toast('הפרופיל נשמר');
  };
}
function bindProfiles() {
  const v = Q('#v-more'); if (!v.querySelector('#pAdd')) return;
  v.querySelector('#pAdd').onclick = () => profileForm();
  v.querySelectorAll('[data-pe]').forEach(b => b.onclick = () => profileForm(profById(b.dataset.pe)));
  v.querySelectorAll('[data-pa]').forEach(b => b.onclick = async () => { await setMeta('activeProfile', b.dataset.pa); renderMore(); renderHome(); });
}

/* gear checklist */
const gear = () => D.meta.gear || DEF_GEAR;
function gearHtml() { return `<h2 class="sec">רשימת ציוד</h2><div class="card">${gear().map((g, i) => `<div class="row" style="justify-content:space-between;margin-bottom:4px"><span>${esc(g)}</span><button data-gd="${i}" style="min-height:34px">✕</button></div>`).join('')}<div class="row" style="margin-top:6px"><input id="gNew" placeholder="פריט נוסף" style="flex:1"><button id="gAdd">הוסף</button></div></div>`; }
function bindGear() {
  const v = Q('#v-more'); if (!v.querySelector('#gAdd')) return;
  v.querySelector('#gAdd').onclick = async () => { const t = v.querySelector('#gNew').value.trim(); if (!t) return; await setMeta('gear', gear().concat(t)); renderMore(); };
  v.querySelectorAll('[data-gd]').forEach(b => b.onclick = async () => { const g = gear().slice(); g.splice(+b.dataset.gd, 1); await setMeta('gear', g); renderMore(); });
}

/* start-session sheet */
function startSession() {
  if (rec) { show('map'); return; }
  const ps = profiles(), site = D.sites.find(s => s.id === D.meta.site);
  openSheet(`<h2>יציאה · ${esc(site?.name || 'שטח')}</h2>
    <label for="ssP">גלאי</label>${ps.length ? `<select id="ssP">${ps.map(p => `<option value="${esc(p.id)}"${p.id === D.meta.activeProfile ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : '<p class="muted" style="margin:4px 0">בחרו את הגלאי שלכם (אפשר לדייק את ההגדרות אחר כך במסך "עוד"):</p>'}
    ${ps.length ? '' : `<select id="ssQ" aria-label="דגם הגלאי"><option value="">בחרו דגם…</option>${Object.entries(DETECTORS).map(([b, ms]) => `<optgroup label="${esc(b)}">${ms.map(m => `<option>${esc(b + ' ' + m)}</option>`).join('')}</optgroup>`).join('')}</select>`}
    <div class="row" style="justify-content:space-between;margin:14px 0 6px"><h3 style="margin:0">ציוד</h3><button id="ssAll" style="min-height:36px">✔ סמן הכול</button></div>${gear().map((g, i) => `<label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:6px 0"><input type="checkbox" data-gc="${i}" style="width:24px;min-height:24px"${(D.meta.gearChecked || []).includes(g) ? ' checked' : ''}> ${esc(g)}</label>`).join('')}
    ${permitWarn(site)}
    <h3 style="margin:14px 0 6px">בטיחות</h3>
    <label for="ssDue">אחזור עד</label><input id="ssDue" type="time" value="${dueDefault()}">
    ${sb && me && access.allowed ? `<label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:8px 0"><input type="checkbox" id="ssLive" style="width:24px;min-height:24px" checked> לשתף מיקום חי בזמן היציאה (קישור לאיש קשר + חברי הקבוצה)</label>` : '<p class="muted">להתחברות ושיתוף מיקום חי — מסך "עוד".</p>'}
    ${sb && me && access.allowed && myGroups.length ? `<label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:8px 0"><input type="checkbox" id="ssCov" style="width:24px;min-height:24px"${D.meta.shareCov !== false ? ' checked' : ''}> לשתף את המסלול עם הקבוצה (כיסוי משותף, כדי שחברים לא יסרקו שוב אותו שטח)</label>` : ''}
    <p class="muted">⚠ לפני שמתחילים: לבדוק ב־🏛 שהאזור אינו אתר עתיקות מוכרז.</p>
    <button class="go" id="ssGo">▶ יוצאים לדרך</button><button id="ssX" style="width:100%;margin-top:8px">ביטול</button>`);
  Q('#ssX').onclick = closeSheet;
  Q('#ssAll').onclick = () => document.querySelectorAll('[data-gc]').forEach(c => c.checked = true);
  Q('#ssGo').onclick = async () => {
    const left = [...document.querySelectorAll('[data-gc]')].filter(c => !c.checked).length;
    if (left && !(await ask(`${left} פריטים ברשימה לא סומנו. לצאת בכל זאת?`, 'יוצאים', 'pri'))) return startSession();
    if (Q('#ssCov')) await setMeta('shareCov', Q('#ssCov').checked);
    await setMeta('gearChecked', [...document.querySelectorAll('[data-gc]')].filter(c => c.checked).map(c => gear()[+c.dataset.gc]));
    if (Q('#ssQ') && Q('#ssQ').value) { const model = Q('#ssQ').value, o = {id:uid(), model, program:PROGRAMS[1], sens:'גבוהה', disc:DISC[1], coil:'11″', sweep:1.2, name:model.split(' ').slice(1).join(' ') || model}; await setMeta('profiles', profiles().concat(o)); await setMeta('activeProfile', o.id); }
    if (Q('#ssP')) await setMeta('activeProfile', Q('#ssP').value);
    const due = dueFromInput(Q('#ssDue').value), live = Q('#ssLive')?.checked;
    await setMeta('safety', {due, live, site:site?.name || ''});
    closeSheet(); show('map'); await startTrack(); if (site) snapCond(site).then(c => { if (rec && c) rec.cond = c; }).catch(() => {}); if (rec) rec.shareCov = !!(sb && me && access.allowed && myGroups.length && D.meta.shareCov !== false); if (live) startLive(due, site?.name || '');
  };
}

/* coverage map */
const cov = L.layerGroup().addTo(map);
const mpp = () => 156543.03392 * Math.cos(map.getCenter().lat * Math.PI / 180) / 2 ** map.getZoom();
function drawCoverage() {
  cov.clearLayers(); if (!covOn) return;
  const ts = D.tracks.filter(t => t.siteId === D.meta.site).concat(rec ? [rec] : []);
  for (const t of ts) {
    if (!t.points || t.points.length < 2) continue;
    const w = Math.max(3, (profById(t.profileId)?.sweep || 1.2) / mpp());
    L.polyline(t.points.map(p => [p[0], p[1]]), {color:t === rec ? '#2ecc71' : '#27ae60', weight:w, opacity:.35, lineCap:'round', lineJoin:'round', interactive:false}).addTo(cov);
  }
}
map.on('zoomend', drawCoverage);
Q('#bCov').onclick = () => { covOn = !covOn; Q('#bCov').classList.toggle('on', covOn); drawCoverage(); if (covOn && !D.tracks.some(t => t.siteId === D.meta.site) && !rec) toast('עוד אין מסלולים באתר הזה. הכיסוי יצטייר בזמן מעקב.'); };

/* quick dig logger */
function vdiHint(v, pid) {
  if (v === '' || isNaN(v)) return '';
  const near = D.finds.filter(f => f.vdi != null && Math.abs(f.vdi - v) <= 2 && (!pid || !f.profileId || f.profileId === pid));
  if (!near.length) return 'אין עדיין חפירות קודמות עם VDI כזה ביומן שלכם.';
  const by = {}; near.forEach(f => by[f.cat] = (by[f.cat] || 0) + 1);
  return 'לפי היומן שלך (±2): ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ×${n}`).join(' · ');
}
function digSheet(at) {
  if (!at || typeof at.lat !== 'number') at = null;
  const pr = activeProfile(); let depth = null, note = '';
  const here = at || (pos && pos.acc < 50 ? {lat:pos.lat, lng:pos.lng} : null);
  const rep = here ? D.finds.filter(f => Date.now() - f.ts < 7 * 86400000 && hav([f.lat, f.lng], [here.lat, here.lng]) <= 3).sort((a, b) => b.ts - a.ts)[0] : null;
  openSheet(`<div class="digHead"><h2>${ic('pickaxe')} חפירה ${pr ? `<span class="muted" style="font-size:14px">· ${esc(pr.name)}</span>` : ''}</h2><button id="dX" class="icb" aria-label="סגור">${ic('x')}</button></div>
    <div class="digBox"><output id="dVo" aria-live="polite" aria-label="VDI">—</output><span class="muted">VDI</span></div>
    <input id="dV" type="hidden" value="">
    ${at ? '<p class="muted" style="margin:2px 0;font-size:13px">📍 בנקודה שנבחרה במפה</p>' : ''}${rep ? `<p style="margin:2px 0;font-size:13px;color:var(--accB)">↺ כבר חפרתם כאן: ${rep.vdi != null ? 'VDI ' + esc(rep.vdi) + ' · ' : ''}${esc(rep.title || rep.cat)} · ${fmtDur(Date.now() - rep.ts)}</p>` : ''}
    <p class="muted" id="dHint" style="min-height:20px;margin:2px 0 6px;font-size:13px"></p>
    <div class="pad" id="dPad" role="group" aria-label="מקלדת VDI">${['1','2','3','4','5','6','7','8','9','±','0','⌫'].map(k => `<button data-k="${k}" aria-label="${k === '⌫' ? 'מחק' : k === '±' ? 'פלוס מינוס' : k}">${k === '⌫' ? ic('delete') : k}</button>`).join('')}</div>
    <div class="digDep chips" id="dDep"><span>עומק ס״מ</span>${[5,10,15,20,30,40].map(d => `<button data-d="${d}">${d}</button>`).join('')}</div>
    <div class="digTools"><button id="dVoice">🗣 אמור הכול</button><button id="dMic">${ic('mic')} הערה</button><button id="dTone">🔊 הקלט צליל</button></div>
    <span class="muted" id="dNote" style="font-size:13px"></span>
    <div class="big3"><button id="dJ">🗑 פסולת</button><button id="dN">∅ שווא</button><button class="acc" id="dF">💰 ממצא</button></div>`);
  const vEl = Q('#dV'), setV = x => { vEl.value = x; Q('#dVo').textContent = x === '' || x === '-' ? (x || '—') : x; Q('#dHint').textContent = vdiHint(x === '' || x === '-' ? '' : +x, pr?.id); };
  Q('#dPad').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; let x = vEl.value;
    if (k === '⌫') x = x.slice(0, -1); else if (k === '±') x = x.startsWith('-') ? x.slice(1) : '-' + x; else if (x.replace('-', '').length < 3) x = (x === '0' ? '' : x === '-0' ? '-' : x) + k;
    setV(x); try { navigator.vibrate?.(8); } catch {} };
  Q('#dDep').onclick = e => { const b = e.target.closest('button'); if (!b) return; depth = +b.dataset.d; Q('#dDep').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) Q('#dMic').hidden = true; else Q('#dMic').onclick = () => { try { const r = new SR(); r.lang = SRL; r.onresult = e => { note = e.results[0][0].transcript; Q('#dNote').textContent = '“' + note + '”'; }; r.onerror = () => toast('ההקלטה נכשלה'); r.start(); Q('#dNote').textContent = 'מקשיב…'; } catch { toast('אין גישה למיקרופון'); } };
  Q('#dX').onclick = closeSheet;
  let tone = null;
  Q('#dVoice').onclick = () => voiceLog(v => { if (v.vdi == null && vEl.value !== '' && vEl.value !== '-') v.vdi = +vEl.value; if (v.depth == null && depth != null) v.depth = depth; saveVoice(v, tone); });
  Q('#dTone').onclick = async () => { const b = Q('#dTone'); b.disabled = true; b.textContent = '🔴 מקליט… קרבו את הטלפון לרמקול'; try { tone = await recordTone(4); b.textContent = '✔ הצליל הוקלט'; } catch (e) { toast(e.name === 'NotAllowedError' ? 'צריך לאשר גישה למיקרופון' : e.message); b.textContent = '🔊 הקלט צליל'; } b.disabled = false; };
  const quick = async cat => {
    const c = map.getCenter(), ll = here || {lat:c.lat, lng:c.lng};
    const o = {id:uid(), ts:Date.now(), siteId:D.meta.site, lat:ll.lat, lng:ll.lng, title:'', cat, metal:'לא ידוע', notes:note, vdi:vEl.value === '' || vEl.value === '-' ? null : +vEl.value, depth, profileId:pr?.id || null, profileName:pr?.name || ''};
    await put('finds', o); D.finds.push(o); if (tone) await rawPut('audio', {id:o.id, blob:tone}); closeSheet(); drawMap(); renderAll(); updHud(); toast(cat === JUNK ? '🗑 נרשם. לזרוק לשקית!' : '∅ נרשם', 6000, {label:'בטל', fn:() => undoDig(o)}); checkBadges();
  };
  Q('#dJ').onclick = () => quick(JUNK); Q('#dN').onclick = () => quick(NOISE);
  Q('#dF').onclick = () => { const pre = {vdi:vEl.value === '' || vEl.value === '-' ? null : +vEl.value, depth, notes:note, cat:'מטבע', audio:tone, at:at || null}; closeSheet(); findForm(null, pre); };
}
Q('#bDig').onclick = digSheet;

/* navigate to a point */
let navT = null, heading = null, navBuzz = false;
const bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r), x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r); return (Math.atan2(y, x) / r + 360) % 360; };
function onOrient(e) { if (e.webkitCompassHeading != null) heading = e.webkitCompassHeading; else if (e.absolute && e.alpha != null) heading = (360 - e.alpha) % 360; updNav(); }
async function navTo(t) {
  navT = t; navBuzz = false; show('map'); Q('#navOv').classList.add('on'); Q('#navName').textContent = '🧭 ' + (t.name || 'נקודה');
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {}
  window.addEventListener('deviceorientationabsolute', onOrient); window.addEventListener('deviceorientation', onOrient);
  updNav();
}
function updNav() {
  if (!navT) return;
  if (!pos) { Q('#navDist').textContent = '…'; Q('#navHint').textContent = 'מחכה ל־GPS'; return; }
  const d = hav([pos.lat, pos.lng], [navT.lat, navT.lng]), br = bearing([pos.lat, pos.lng], [navT.lat, navT.lng]);
  Q('#navDist').textContent = d < 1000 ? Math.round(d) + ' מ׳' : (d / 1000).toFixed(2) + ' ק״מ';
  Q('#navArrow').style.transform = `rotate(${heading == null ? br : br - heading}deg)`;
  Q('#navHint').textContent = (heading == null ? 'החץ מכוון ביחס לצפון (אין מצפן). ' : '') + `דיוק GPS ±${Math.round(pos.acc)} מ׳`;
  if (d < Math.max(4, pos.acc) && !navBuzz) { navBuzz = true; if (notify('arrive', '🎯 הגעתם!', '', [200, 100, 200, 100, 400])) toast('🎯 הגעתם!'); }
}
Q('#navClose').onclick = () => { navT = null; Q('#navOv').classList.remove('on'); window.removeEventListener('deviceorientationabsolute', onOrient); window.removeEventListener('deviceorientation', onOrient); };
function pickNavTarget() {
  const here = pos ? [pos.lat, pos.lng] : [map.getCenter().lat, map.getCenter().lng];
  const car = rec?.car || D.meta.lastCar;
  const items = [...(car ? [{name:'🚗 הרכב', lat:car[0], lng:car[1], sub:'נקודת ההתחלה', d:0}] : []), ...D.pois.map(p => ({name:p.name, lat:p.lat, lng:p.lng, sub:p.type})), ...D.finds.filter(f => !isJunk(f)).map(f => ({name:f.title || f.cat, lat:f.lat, lng:f.lng, sub:'ממצא · ' + fmtDate(f.ts)}))]
    .map(x => ({...x, d:hav(here, [x.lat, x.lng]), car:x.name === '🚗 הרכב'})).sort((a, b) => b.car - a.car || a.d - b.d).slice(0, 15);
  openSheet(`<h2>🧭 לאן לנווט?</h2>${items.map((x, i) => `<button data-ni="${i}" style="width:100%;margin-bottom:6px;text-align:start;display:flex;justify-content:space-between"><span>${esc(x.name)} <span class="muted">${esc(x.sub)}</span></span><span>${fmtKm(x.d)}</span></button>`).join('') || '<p class="muted">אין עדיין נקודות.</p>'}<button id="niX" style="width:100%">סגור</button>`);
  Q('#niX').onclick = closeSheet;
  document.querySelectorAll('[data-ni]').forEach(b => b.onclick = () => { closeSheet(); navTo(items[+b.dataset.ni]); });
}

/* weather + soil + marine conditions (Open-Meteo, no key) */
const WX = c => c == null ? '' : c === 0 ? '☀️' : c <= 2 ? '🌤' : c === 3 ? '☁️' : c <= 48 ? '🌫' : c <= 67 ? '🌧' : c <= 77 ? '🌨' : c <= 82 ? '🌦' : '⛈';
const isBeach = s => s && (s.type === 'beach' || /חוף/.test(s.name));
async function loadConds(s) {
  const key = s.id + ':' + Math.floor(Date.now() / 1800000);
  if (condsFor === key && conds) return conds;
  const base = `latitude=${s.lat.toFixed(4)}&longitude=${s.lng.toFixed(4)}&timezone=auto`;
  const wx = await fetch(`https://api.open-meteo.com/v1/forecast?${base}&current=temperature_2m,weather_code,wind_speed_10m,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&hourly=soil_moisture_0_to_1cm&past_days=7&forecast_days=3`).then(r => r.json());
  let sea = null;
  if (isBeach(s)) { try { sea = await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${s.lat.toFixed(4)}&longitude=${(s.lng - 0.02).toFixed(4)}&timezone=auto&hourly=wave_height,sea_level_height_msl&daily=wave_height_max&past_days=4&forecast_days=2`).then(r => r.json()); } catch {} }
  conds = {wx, sea}; condsFor = key; return conds;
}
function condsHtml(c) {
  const w = c.wx, d = w.daily, t = 7, now = Date.now();
  const rain7 = d.precipitation_sum.slice(0, t).reduce((a, b) => a + (b || 0), 0);
  const hi = w.hourly.time.findIndex(x => new Date(x).getTime() > now) - 1;
  const soil = w.hourly.soil_moisture_0_to_1cm[Math.max(0, hi)];
  const soilTxt = soil == null ? '—' : soil < 0.12 ? 'יבשה' : soil < 0.25 ? 'לחה' : 'רטובה';
  const days = [0, 1, 2].map(i => ({wd:new Date(d.time[t + i]).toLocaleDateString(LOC, {weekday:'short'}), c:d.weather_code[t + i], hi:Math.round(d.temperature_2m_max[t + i]), lo:Math.round(d.temperature_2m_min[t + i]), p:d.precipitation_probability_max?.[t + i]}));
  let tips = [];
  if (soil != null) tips.push(soil < 0.12 ? '🟤 קרקע יבשה: אותות עמוקים חלשים יותר, כדאי לסרוק לאט.' : '💧 קרקע לחה: מוליכות טובה, הגלאי חודר עמוק יותר. יום טוב לשדות ויערות.');
  if (rain7 > 20) tips.push(`🌧 ירדו ${Math.round(rain7)} מ״מ בשבוע האחרון — גשם חושף ממצאים בשבילים ובשיפועים.`);
  let seaHtml = '';
  if (c.sea && c.sea.daily && Array.isArray(c.sea.daily.wave_height_max) && c.sea.hourly) {
    const wm = c.sea.daily.wave_height_max, past = wm.slice(0, 4).filter(x => x != null), mx = past.length ? Math.max(...past) : null, today = wm[4];
    const sl = c.sea.hourly.sea_level_height_msl || [], st = c.sea.hourly.time, i0 = st.findIndex(x => new Date(x).getTime() > now);
    let low = null; for (let i = Math.max(1, i0); i < Math.min(sl.length - 1, i0 + 24); i++) if (sl[i] != null && sl[i] <= sl[i - 1] && sl[i] <= sl[i + 1]) { low = st[i]; break; }
    seaHtml = `<div class="wx"><div>גלים היום<b>${today != null ? today.toFixed(1) + ' מ׳' : '—'}</b></div><div>שיא 4 ימים<b>${mx != null ? mx.toFixed(1) + ' מ׳' : '—'}</b></div><div>שפל הבא<b>${low ? new Date(low).toLocaleTimeString(LOC, {hour:'2-digit', minute:'2-digit'}) : '—'}</b></div></div>`;
    if (mx != null && mx >= 2) tips.unshift('🌊 אחרי סערה! הים חשף שכבות. חפשו בקו המים, בשקעים ובאזורי חלוקים — בשפל.');
    else if (today != null && today < 0.6) tips.push('🏖 ים שקט: חפשו ליד המצילות ובאזורי הישיבה בחול היבש.');
  }
  return `<div class="wx"><div>עכשיו<b>${WX(w.current.weather_code)} ${Math.round(w.current.temperature_2m)}°</b></div><div>גשם 7 ימים<b>${Math.round(rain7)} מ״מ</b></div><div>קרקע<b>${soilTxt}</b></div></div>
    <div class="wx">${days.map(x => `<div>${x.wd}<b>${WX(x.c)} ${x.hi}°/${x.lo}°</b>${x.p != null ? `☔ ${x.p}%` : ''}</div>`).join('')}</div>${seaHtml}
    ${tips.map(x => `<div class="tip">${x}</div>`).join('')}<div class="muted" style="font-size:12px;margin-top:6px">נתוני מזג אוויר: Open-Meteo</div>`;
}

/* home */
let homeBusy = false, homeOpen = false;
function sumHtml(c, site) {
  const w = c.wx, now = Date.now(), hi = w.hourly.time.findIndex(x => new Date(x).getTime() > now) - 1, soil = w.hourly.soil_moisture_0_to_1cm[Math.max(0, hi)];
  const soilTxt = soil == null ? '' : soil < 0.12 ? 'קרקע יבשה' : soil < 0.25 ? 'קרקע לחה' : 'קרקע רטובה';
  const sc = scoreData?.find(x => x && x.site.id === site.id)?.days?.[0];
  const wm = c.sea?.daily?.wave_height_max, storm = Array.isArray(wm) && Math.max(...wm.slice(0, 4).filter(x => x != null), 0) >= 2;
  return `<b>${WX(w.current.weather_code)} ${Math.round(w.current.temperature_2m)}°</b>${soilTxt ? `<span>${soilTxt}</span>` : ''}${sc ? `<span>ציון היום <span class="score" style="background:${scoreColor(sc.score)}">${sc.score}</span></span>` : ''}<span>🌅 ${hhmm(SUN(site.lat, site.lng).sunset)}</span>${storm ? '<span>🌊 אחרי סערה!</span>' : ''}`;
}
async function renderHome() {
  const v = Q('#v-home'); if (!v) return;
  const site = D.sites.find(s => s.id === D.meta.site), pr = activeProfile();
  const good = D.finds.filter(f => !isJunk(f)).sort((a, b) => b.ts - a.ts);
  const sess = rec ? (() => { const fs = D.finds.filter(f => f.ts >= rec.start); return `<div class="card" style="border-color:var(--acc)"><b>🔴 יציאה פעילה</b><div class="muted">⏱ ${fmtDur(Date.now() - rec.start)} · 👣 ${fmtKm(rec.distance)} · ⛏ ${fs.length} · 💰 ${fs.filter(f => !isJunk(f)).length}</div><div class="row" style="margin-top:8px"><button class="pri" id="hMap">למפה</button><button id="hDig">⛏ חפירה</button></div></div>`; })() : '';
  v.innerHTML = `<div class="hero"><div class="muted">היעד שלי</div>
      <select id="hSite" aria-label="אתר">${siteOptions(false)}</select>
      <div id="hSum" class="sum">${site ? '<span class="muted">טוען תנאים…</span>' : '<span>👆 בחרו מיקום כדי לראות תנאים וציון יום.</span>'}</div>
      <button class="go" id="hGo">${ic(rec ? 'square' : 'play')} ${rec ? 'המשך יציאה' : 'התחל יציאה'}</button>
      ${site ? `<div class="hrow"><button id="hAna">${ic('chart-column')}ניתוח האתר</button><button id="hPr">${ic('settings')}${pr ? esc(pr.name) : 'הגדר גלאי'}</button></div>
      <details id="hMore"${homeOpen ? ' open' : ''}><summary>תחזית מלאה ותנאים</summary>${site.notes ? `<div class="muted" style="font-size:14px;margin:6px 0">${esc(site.notes)}</div>` : ''}<div id="hCond"><div class="tip">טוען…</div></div></details>` : ''}</div>
    ${sess}
    <div class="qa"><button id="qDig"><i><svg class="ic" aria-hidden="true"><use href="#i-pickaxe"/></svg></i>חפירה</button><button id="qNav"><i><svg class="ic" aria-hidden="true"><use href="#i-compass"/></svg></i>נווט לנקודה</button><button id="qCat"><i><svg class="ic" aria-hidden="true"><use href="#i-coins"/></svg></i>קטלוג מטבעות</button><button class="sos" id="qSos"><i><svg class="ic" aria-hidden="true"><use href="#i-triangle-alert"/></svg></i>תחמושת</button></div>
    <button class="guideBtn" id="hGuides">📚 מדריכים ועזרה</button>
    <div class="row" style="justify-content:space-between"><h2 class="sec">ממצאים אחרונים</h2><button id="hAll" style="min-height:34px">ליומן</button></div>
    ${good.length ? `<div class="strip">${good.slice(0, 10).map(f => `<div data-f="${esc(f.id)}" role="button">${f.photo ? `<img src="${photoUrl(f)}" alt="">` : '<div class="ph" style="display:grid;place-items:center;font-size:30px;background:var(--line)">🪙</div>'}<span>${esc(f.title || f.cat)}</span></div>`).join('')}</div>` : '<div class="card muted">עוד אין ממצאים. ⛏ חפירה רושמת כל אות בשנייה.</div>'}
    <div id="hScore"></div>
    <div id="hGroup"></div>
    <div class="grid2" style="margin-top:12px"><div class="card"><div class="big">${good.length}</div><div class="muted">ממצאים</div></div><div class="card"><div class="big">${fmtKm(D.tracks.reduce((a, t) => a + t.distance, 0))}</div><div class="muted">נסרקו</div></div></div>`;
  Q('#hSite').onchange = e => setSite(e.target.value); if (Q('#hMore')) Q('#hMore').ontoggle = e => { homeOpen = e.target.open; }; if (Q('#hPr')) Q('#hPr').onclick = () => { moreOpen.add('gear'); show('more'); }; if (Q('#hAna')) Q('#hAna').onclick = () => siteAnalysis(site);
  Q('#hGo').onclick = () => { if (!D.meta.site || !D.sites.some(s => s.id === D.meta.site)) { toast('קודם בחרו מיקום'); sitePicker(Q('#hSite')); return; } startSession(); }; Q('#qDig').onclick = () => { show('map'); digSheet(); }; Q('#qNav').onclick = pickNavTarget; Q('#qCat').onclick = () => coinCatalog(); Q('#qSos').onclick = uxoSheet; Q('#hGuides').onclick = () => guidesSheet(); Q('#hAll').onclick = () => show('finds');
  if (Q('#hMap')) { Q('#hMap').onclick = () => show('map'); Q('#hDig').onclick = () => { show('map'); digSheet(); }; }
  v.querySelectorAll('[data-f]').forEach(el => el.onclick = () => showFind(el.dataset.f));
  if (site) loadConds(site).then(async c => { if (Q('#hCond') && D.meta.site === site.id) Q('#hCond').innerHTML = condsHtml(c); if (Q('#hSum') && D.meta.site === site.id) Q('#hSum').innerHTML = sumHtml(c, site); try { await loadScores(); if (Q('#hSum') && D.meta.site === site.id) Q('#hSum').innerHTML = sumHtml(c, site); } catch {} }).catch(e => { console.warn('conditions', e); if (Q('#hCond')) Q('#hCond').innerHTML = '<div class="tip">אין חיבור — מזג האוויר לא נטען.</div>'; if (Q('#hSum')) Q('#hSum').innerHTML = `<span>אין חיבור · 🌅 ${hhmm(SUN(site.lat, site.lng).sunset)}</span>`; });
  fillScores();
  const gf = activeGroup && feedCache[activeGroup];
  if (gf && gf.items.length && Q('#hGroup')) { const top = gf.items[0], d = top.data || {}; Q('#hGroup').innerHTML = `<div class="card" role="button" id="hGrp"><b>👥 חדש בקבוצה</b><div>${esc(d.by || '')}: ${esc(d.title || d.cat)}${d.site ? ' · ' + esc(d.site) : ''}</div><div class="muted">${gf.items.length} ממצאים משותפים · לחצו למעבר לקבוצה</div></div>`; Q('#hGrp').onclick = () => show('group'); }
}

/* coin & item catalog (general reference) */
const CATALOG = [
  {p:'מנדט בריטי (פלשתינה-א״י)', name:'1 מיל', years:'1927–1947', metal:'ברונזה', cat:'מטבע'},
  {p:'מנדט בריטי (פלשתינה-א״י)', name:'2 מיל', years:'1927–1947', metal:'ברונזה', cat:'מטבע'},
  {p:'מנדט בריטי (פלשתינה-א״י)', name:'5 מיל', years:'1927–1947', metal:'נחושת-ניקל עם חור; בשנות המלחמה גם ברונזה', cat:'מטבע'},
  {p:'מנדט בריטי (פלשתינה-א״י)', name:'10 מיל', years:'1927–1947', metal:'נחושת-ניקל עם חור; בשנות המלחמה גם ברונזה', cat:'מטבע'},
  {p:'מנדט בריטי (פלשתינה-א״י)', name:'20 מיל', years:'1927–1944', metal:'נחושת-ניקל עם חור; בשנות המלחמה גם ברונזה', cat:'מטבע'},
  {p:'מנדט בריטי (פלשתינה-א״י)', name:'50 מיל', years:'1927–1942', metal:'כסף', cat:'מטבע'},
  {p:'מנדט בריטי (פלשתינה-א״י)', name:'100 מיל', years:'1927–1942', metal:'כסף', cat:'מטבע'},
  {p:'פרוטה (1949–1960)', name:'1 פרוטה', years:'1949', metal:'אלומיניום', cat:'מטבע'},
  {p:'פרוטה (1949–1960)', name:'5 פרוטות', years:'1949', metal:'ברונזה', cat:'מטבע'},
  {p:'פרוטה (1949–1960)', name:'10 פרוטות', years:'1949–1957', metal:'ברונזה; בהמשך אלומיניום', cat:'מטבע'},
  {p:'פרוטה (1949–1960)', name:'25 פרוטות', years:'1949–1954', metal:'נחושת-ניקל', cat:'מטבע'},
  {p:'פרוטה (1949–1960)', name:'50 / 100 פרוטות', years:'1949–1955', metal:'נחושת-ניקל; בהמשך פלדה מצופה ניקל', cat:'מטבע'},
  {p:'פרוטה (1949–1960)', name:'250 פרוטות', years:'1949', metal:'נחושת-ניקל (וגם כסף)', cat:'מטבע'},
  {p:'לירה ואגורה (1960–1980)', name:'1 אגורה', years:'1960–1980', metal:'אלומיניום', cat:'מטבע'},
  {p:'לירה ואגורה (1960–1980)', name:'5 אגורות', years:'1960–1980', metal:'ארד-אלומיניום; בהמשך אלומיניום', cat:'מטבע'},
  {p:'לירה ואגורה (1960–1980)', name:'10 אגורות', years:'1960–1980', metal:'ארד-אלומיניום; בהמשך אלומיניום', cat:'מטבע'},
  {p:'לירה ואגורה (1960–1980)', name:'25 אגורות', years:'1960–1979', metal:'ארד-אלומיניום', cat:'מטבע'},
  {p:'לירה ואגורה (1960–1980)', name:'½ לירה / 1 לירה', years:'1963–1980', metal:'נחושת-ניקל', cat:'מטבע'},
  {p:'לירה ואגורה (1960–1980)', name:'5 לירות', years:'1978–1979', metal:'נחושת-ניקל', cat:'מטבע'},
  {p:'שקל ישן (1980–1985)', name:'1 / 5 אגורות (חדשות)', years:'1980–1982', metal:'אלומיניום', cat:'מטבע'},
  {p:'שקל ישן (1980–1985)', name:'10 אגורות', years:'1980–1984', metal:'ברונזה', cat:'מטבע'},
  {p:'שקל ישן (1980–1985)', name:'½ / 1 / 5 / 10 שקלים', years:'1980–1985', metal:'נחושת-ניקל', cat:'מטבע'},
  {p:'שקל ישן (1980–1985)', name:'50 / 100 שקלים', years:'1984–1985', metal:'נחושת-ניקל / ארד-אלומיניום', cat:'מטבע'},
  {p:'שקל חדש (1985–)', name:'1 אגורה', years:'1985–1991', metal:'ארד-אלומיניום · יצאה ממחזור', cat:'מטבע'},
  {p:'שקל חדש (1985–)', name:'5 אגורות', years:'1985–2008', metal:'ארד-אלומיניום · יצאה ממחזור', cat:'מטבע'},
  {p:'שקל חדש (1985–)', name:'10 אגורות', years:'1985–', metal:'ארד-אלומיניום / פליז', cat:'מטבע'},
  {p:'שקל חדש (1985–)', name:'½ שקל', years:'1985–', metal:'ארד-אלומיניום / פליז', cat:'מטבע'},
  {p:'שקל חדש (1985–)', name:'1 / 2 / 5 שקלים', years:'1985–', metal:'נחושת-ניקל / פלדה מצופה', cat:'מטבע'},
  {p:'שקל חדש (1985–)', name:'10 שקלים', years:'1995–', metal:'דו-מתכתי', cat:'מטבע'},
  {p:'עות׳מאני (מאות 19–20)', name:'פארה / קורוש (גרוש)', years:'עד 1917', metal:'נחושת, ניקל או כסף', cat:'מטבע', note:'מטבע מאחרי 1700 אינו נחשב עתיקה לפי החוק, אבל הוא ממצא מרגש. אם מצאתם אותו באתר מוכרז, השאירו אותו במקום.'},
  {p:'⚠ עתיק', name:'מטבע עתיק (לפני 1700)', years:'רומי, ביזנטי, ממלוכי…', metal:'נחושת/ברונזה, כסף', cat:'אולי עתיק — לדווח', note:'השאירו במקום, צלמו ודווחו לרשות העתיקות.'},
  {p:'פסולת נפוצה', name:'לשונית פחית', years:'', metal:'אלומיניום', cat:'פסולת'},
  {p:'פסולת נפוצה', name:'פקק בקבוק', years:'', metal:'פלדה / אלומיניום', cat:'פסולת'},
  {p:'פסולת נפוצה', name:'נייר כסף', years:'', metal:'אלומיניום', cat:'פסולת'},
  {p:'פסולת נפוצה', name:'מסמר / בורג', years:'', metal:'ברזל', cat:'פסולת'},
  {p:'⚠ תחמושת', name:'תרמיל, קליע, רסס או פגז', years:'', metal:'פליז / פלדה', cat:'תרמיל / קליע', note:'לא נוגעים בשום דבר שנראה כמו תחמושת. ⚠ תחמושת במסך הבית.'}
];
function coinCatalog(onPick) {
  const saved = onPick && Q('#sheet').classList.contains('on') ? [...Q('#sheetBody').childNodes] : null;
  const back = () => { if (saved) { Q('#sheetBody').replaceChildren(...saved); Q('#sheet').classList.add('on'); } else closeSheet(); };
  const draw = q => {
    const rows = CATALOG.filter(c => !q || (c.name + c.p + c.metal + c.years).includes(q));
    let last = ''; return rows.map(c => { const hd = c.p !== last ? `<h3 style="margin:12px 0 6px">${esc(c.p)}</h3>` : ''; last = c.p; const i = CATALOG.indexOf(c); return hd + `<div class="card" ${onPick ? `data-ci="${i}" role="button"` : ''} style="padding:10px"><b>${esc(c.name)}</b>${c.years ? ` <span class="muted">${esc(c.years)}</span>` : ''}<div class="muted">${esc(c.metal)}</div>${c.note ? `<div style="font-size:14px">${esc(c.note)}</div>` : ''}</div>`; }).join('') || '<p class="muted">לא נמצא.</p>';
  };
  openSheet(`<h2>📖 קטלוג מטבעות ופריטים</h2><input id="ccQ" placeholder="חיפוש: מיל, אגורה, כסף…"><div id="ccL">${draw('')}</div><p class="muted" style="font-size:12px">מידע כללי לזיהוי ראשוני בלבד — שנים וסגסוגות יכולות להשתנות בין הנפקות. לאימות מול קטלוג מקצועי.</p><button id="ccX" style="width:100%">סגור</button>`);
  const bind = () => document.querySelectorAll('[data-ci]').forEach(el => el.onclick = () => { const c = CATALOG[+el.dataset.ci]; back(); onPick(c); });
  Q('#ccQ').oninput = e => { Q('#ccL').innerHTML = draw(e.target.value.trim()); bind(); }; bind();
  Q('#ccX').onclick = back;
}

/* antiquities report */
async function iaaReport(f) {
  await ensureLib('proj').catch(() => {});
  const s = D.sites.find(x => x.id === f.siteId); let itm = '';
  try { const c = toItm(f.lat, f.lng); itm = `רשת ישראל החדשה: ${Math.round(c.x)}, ${Math.round(c.y)}`; } catch {}
  const text = `דיווח על ממצא אפשרי של עתיקה\nתאריך ושעה: ${new Date(f.ts).toLocaleString(LOC)}\nמיקום (WGS84): ${f.lat.toFixed(6)}, ${f.lng.toFixed(6)}\n${itm}\nקישור למפה: https://maps.google.com/?q=${f.lat.toFixed(6)},${f.lng.toFixed(6)}\nאזור: ${s?.name || '—'}\nתיאור: ${f.title || f.cat}${f.notes ? ' — ' + f.notes : ''}\nעומק משוער: ${f.depth != null ? f.depth + ' ס״מ' : '—'}\nהממצא: הושאר במקום / נאסף (למחוק את המיותר)\nשם ומספר טלפון ליצירת קשר: `;
  openSheet(`<h2>🏛 דיווח לרשות העתיקות</h2><p>הדיווח מוכן עם המיקום המדויק והתמונה. שלחו אותו לרשות העתיקות בערוץ הרשמי שמופיע באתר שלהם.</p><textarea id="iaT" rows="10">${esc(text)}</textarea><div class="row" style="margin-top:8px"><button class="pri" id="iaS">שתף עם תמונה</button><button id="iaC">העתק</button><a href="https://www.antiquities.org.il" target="_blank" rel="noopener"><button>אתר רשות העתיקות</button></a></div><p class="muted">מצאתם פריט שנראה עתיק? השאירו אותו במקום וצלמו אותו.</p><button id="iaX" style="width:100%">סגור</button>`);
  Q('#iaX').onclick = closeSheet; Q('#iaC').onclick = () => copy(Q('#iaT').value);
  Q('#iaS').onclick = async () => { const t = Q('#iaT').value, files = f.photo ? [new File([f.photo], 'find.jpg', {type:'image/jpeg'})] : undefined; if (files && await shareData({text:t, files})) return; if (await shareData({text:t})) return; copy(t); };
}

/* unexploded ordnance */
function uxoSheet() {
  const here = pos ? {lat:pos.lat, lng:pos.lng} : null;
  openSheet(`<h2 style="color:#c0392b">⚠ חשד לתחמושת או חפץ חשוד</h2>
    <ol class="uxo"><li><b>לא לגעת, לא להזיז ולא לחפור סביב.</b> גם לא לצלם מקרוב.</li><li><b>להתרחק</b> מהמקום ולהרחיק אנשים, ילדים וכלבים.</li><li><b>לסמן את המקום מרחוק</b> — שמירת המיקום כאן עוזרת לכוחות למצוא אותו.</li><li><b>להתקשר למשטרה: 100</b> ולתאר מה ראיתם ואיפה.</li></ol>
    <div class="row"><a href="tel:100" style="flex:1"><button class="dng" style="width:100%;font-size:18px">📞 חיוג 100</button></a></div>
    <p class="muted">אם החיוג לא נפתח מכאן — חייגו 100 ידנית.</p>
    <div class="row"><button id="uxSave" ${here ? '' : 'disabled'}>📍 שמור מיקום</button><button id="uxShare" ${here ? '' : 'disabled'}>שתף מיקום</button></div>
    ${here ? `<p class="muted">המיקום שלי: ${here.lat.toFixed(6)}, ${here.lng.toFixed(6)} (±${Math.round(pos.acc)} מ׳)</p>` : '<p class="muted">אין GPS כרגע.</p>'}
    <button id="uxX" style="width:100%">סגור</button>`);
  Q('#uxX').onclick = closeSheet;
  if (!here) return;
  Q('#uxSave').onclick = async () => {
    const p = {id:uid(), siteId:D.meta.site, name:'⚠ חשד לתחמושת', type:'סכנה / מכשול', lat:here.lat, lng:here.lng, notes:new Date().toLocaleString(LOC) + ' — לא לגשת', ts:Date.now()};
    const z = {id:uid(), name:'⚠ חשד לתחמושת', lat:here.lat, lng:here.lng, radius:50, notes:'לא לגשת. דווח למשטרה.'};
    await put('pois', p); D.pois.push(p); await put('zones', z); D.zones.push(z); drawMap(); toast('המיקום נשמר וסומן כאזור אסור');
  };
  Q('#uxShare').onclick = async () => { const t = `⚠ חשד לתחמושת — לא להתקרב\nמיקום: ${here.lat.toFixed(6)}, ${here.lng.toFixed(6)}\nhttps://maps.google.com/?q=${here.lat.toFixed(6)},${here.lng.toFixed(6)}`; if (!(await shareData({text:t}))) copy(t); };
}
Q('#bSos').onclick = uxoSheet;

/* group tab */
async function loadFeed(gid, force) {
  if (!force && feedCache[gid] && Date.now() - feedCache[gid].at < 60000) return feedCache[gid];
  const {data:items, error} = await sb.from('shared').select('*').eq('group_id', gid).eq('kind', 'find').order('created_at', {ascending:false}).limit(60);
  if (error) throw error;
  const ids = items.map(i => i.id);
  const [{data:rx}, {data:cm}, {data:mem}] = await Promise.all([
    ids.length ? sb.from('reactions').select('shared_id,user_id').in('shared_id', ids) : {data:[]},
    ids.length ? sb.from('comments').select('*').in('shared_id', ids).order('created_at') : {data:[]},
    sb.from('group_members').select('user_id,display_name,joined_at').eq('group_id', gid)]);
  const signed = {}, paths = items.filter(i => i.photo_path).map(i => i.photo_path);
  if (paths.length) { const {data} = await sb.storage.from('photos').createSignedUrls(paths, 3600); (data || []).forEach(s => { if (s.signedUrl) signed[s.path] = s.signedUrl; }); }
  feedCache[gid] = {at:Date.now(), items, rx:rx || [], cm:cm || [], mem:mem || [], signed}; return feedCache[gid];
}
/* ---------- group challenges ----------
   The group owner sets challenges with a start and an end; scores come from what members shared in the group in that time.
   Without challenges set by the owner, a monthly automatic challenge runs. */
const CH_KINDS = {
  km:{i:'🥾', t:'מרתון הסריקה', d:'הכי הרבה ק״מ סריקה, לפי מסלולים ששותפו בקבוצה', unit:'ק״מ'},
  coins:{i:'🪙', t:'ציד מטבעות', d:'הכי הרבה מטבעות ששותפו בקבוצה', unit:'מטבעות'},
  sites:{i:'🧭', t:'חוקרי שטח', d:'ממצאים משותפים בהכי הרבה אתרים שונים', unit:'אתרים'},
  early:{i:'🌅', t:'ציפורי בוקר', d:'הכי הרבה יציאות שהתחילו לפני 8:00 בבוקר', unit:'יציאות'},
  finds:{i:'💎', t:'אלופי הממצאים', d:'הכי הרבה ממצאים ששותפו בקבוצה, בלי פסולת ואותות שווא', unit:'ממצאים'},
  outings:{i:'🚶', t:'הכי הרבה יציאות', d:'הכי הרבה יציאות ששותפו בקבוצה', unit:'יציאות'},
  hours:{i:'⏱️', t:'שעות בשטח', d:'הכי הרבה שעות חיפוש, לפי מסלולים ששותפו בקבוצה', unit:'שעות'},
  cat:{i:'🎯', t:'ציד לפי סוג', d:'הכי הרבה ממצאים מהסוג שנבחר', unit:'ממצאים'},
  liked:{i:'❤️', t:'הממצא האהוב', d:'הממצא שקיבל הכי הרבה לבבות מחברי הקבוצה', unit:'לבבות'}};
const AUTO_KINDS = ['km', 'coins', 'sites', 'early'];
const chInfo = c => ({...CH_KINDS[c.kind], t:c.title || CH_KINDS[c.kind].t, d:c.kind === 'cat' && c.cat ? T('הכי הרבה ממצאים מסוג') + ' ' + T(c.cat) : CH_KINDS[c.kind].d});
function fmtLeft(ms) { const h = Math.ceil(ms / 3600000); return h <= 48 ? `${h} שעות` : `${Math.ceil(h / 24)} ימים`; }
const fmtWhen = t => new Date(t).toLocaleString([], {day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'});
async function chScores(g, c) {
  const st = new Date(c.starts_at).getTime(), en = Math.min(new Date(c.ends_at).getTime(), Date.now());
  const inRange = t => t >= st && t <= en;
  const sc = {}; const add = (u, v) => sc[u] = (sc[u] || 0) + v;
  const trackKinds = ['km', 'early', 'outings', 'hours'];
  const kind = trackKinds.includes(c.kind) ? 'track' : 'find';
  const {data, error} = await sb.from('shared').select('id,owner,created_at,data->distance,data->start,data->end,data->cat,data->site,data->ts').eq('group_id', g.id).eq('kind', kind)
    .gte('created_at', new Date(st).toISOString()).lte('created_at', new Date(new Date(c.ends_at).getTime() + 86400000).toISOString()).limit(2000);
  if (error) throw error;
  // a JSON field arrives at the top level of the row (data->x); read it from data too
  const rows = (data || []).map(r => { const o = {...r}; for (const k of ['distance', 'start', 'end', 'cat', 'site', 'ts']) if (o[k] == null && r.data) o[k] = r.data[k]; return o; }).filter(r => inRange(+(kind === 'track' ? r.start : r.ts) || new Date(r.created_at).getTime()));
  if (kind === 'track') rows.forEach(r => {
    if (c.kind === 'km') add(r.owner, (+r.distance || 0) / 1000);
    if (c.kind === 'outings') add(r.owner, 1);
    if (c.kind === 'hours' && r.start && r.end) add(r.owner, Math.max(0, r.end - r.start) / 3600000);
    if (c.kind === 'early' && r.start && new Date(+r.start).getHours() < 8) add(r.owner, 1);
  });
  const real = rows.filter(r => r.cat !== 'פסולת' && r.cat !== NOISE);
  if (c.kind === 'coins') real.filter(r => r.cat === 'מטבע').forEach(r => add(r.owner, 1));
  if (c.kind === 'finds') real.forEach(r => add(r.owner, 1));
  if (c.kind === 'cat') real.filter(r => r.cat === c.cat).forEach(r => add(r.owner, 1));
  if (c.kind === 'sites') { const s = {}; real.forEach(r => { if (r.site) (s[r.owner] ||= new Set()).add(r.site); }); Object.entries(s).forEach(([u, set]) => add(u, set.size)); }
  if (c.kind === 'liked' && real.length) {
    const {data:rx} = await sb.from('reactions').select('shared_id,user_id').in('shared_id', real.slice(0, 500).map(r => r.id));
    const per = {}; (rx || []).forEach(x => per[x.shared_id] = (per[x.shared_id] || 0) + 1);
    real.forEach(r => { if (per[r.id] && per[r.id] > (sc[r.owner] || 0)) sc[r.owner] = per[r.id]; });
  }
  return Object.entries(sc).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
}
async function loadChallenges(g) {
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  const {data, error} = await sb.from('group_challenges').select('*').eq('group_id', g.id).gte('ends_at', since).order('starts_at');
  if (error) throw error;
  return data || [];
}
function autoChallenge() {
  const now = new Date(), kind = AUTO_KINDS[(now.getFullYear() * 12 + now.getMonth()) % AUTO_KINDS.length];
  return {id:'auto', kind, title:'', starts_at:new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), ends_at:new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString(), auto:true};
}
async function challengeHtml(g, F, nameOf) {
  const owner = g.owner === me.id, now = Date.now();
  let list = [], failed = false;
  try { list = await loadChallenges(g); } catch (e) { failed = true; }
  const live = list.filter(c => new Date(c.starts_at) <= now && new Date(c.ends_at) > now);
  const soon = list.filter(c => new Date(c.starts_at) > now);
  const done = list.filter(c => new Date(c.ends_at) <= now).reverse();
  const autoOn = g.auto_challenge !== false;
  if (!live.length && !soon.length && autoOn) live.push(autoChallenge());
  const fmt = (c, v) => ['km', 'hours'].includes(c.kind) ? v.toFixed(1) : String(Math.round(v));
  const ctl = c => !owner ? '' : c.auto ? `<div class="row" style="margin-top:6px"><button class="like" data-chauto="off">🗑️ הסר את האתגר האוטומטי</button></div>` : `<div class="row" style="margin-top:6px"><button class="like" data-che="${esc(c.id)}">✏️ ערוך</button><button class="like" data-chd="${esc(c.id)}">🗑️ מחק</button></div>`;
  const cards = [];
  for (const c of live) {
    const inf = chInfo(c); let top = [];
    try { top = (await chScores(g, c)).slice(0, 5); } catch {}
    cards.push(`<div class="card" style="border-color:var(--accB)"><div class="row" style="justify-content:space-between"><b>${inf.i} ${c.auto ? 'אתגר החודש' : 'אתגר'}: ${esc(inf.t)}</b><span class="muted">עוד ${fmtLeft(new Date(c.ends_at) - now)}</span></div>
      <div class="muted">${esc(inf.d)}</div>${c.note ? `<div style="margin-top:4px">${esc(c.note)}</div>` : ''}<div class="muted" style="font-size:.85em">${fmtWhen(c.starts_at)} ← ${fmtWhen(c.ends_at)}</div>
      ${top.length ? top.map(([u, v], k) => `<div class="row" style="justify-content:space-between;margin-top:4px"><span>${['🥇','🥈','🥉'][k] || '·'} ${esc(nameOf(u))}${u === me.id ? ' (אני)' : ''}</span><b>${fmt(c, v)} ${esc(inf.unit)}</b></div>`).join('') : '<p class="muted" style="margin:6px 0 0">עוד אין משתתפים. הראשון שמשתף מוביל.</p>'}${ctl(c)}</div>`);
  }
  for (const c of soon) { const inf = chInfo(c); cards.push(`<div class="card"><b>${inf.i} אתגר קרוב: ${esc(inf.t)}</b><div class="muted">${esc(inf.d)}</div>${c.note ? `<div>${esc(c.note)}</div>` : ''}<div class="muted">מתחיל בעוד ${fmtLeft(new Date(c.starts_at) - now)} · ${fmtWhen(c.starts_at)} ← ${fmtWhen(c.ends_at)}</div>${ctl(c)}</div>`); }
  for (const c of done.slice(0, 3)) {
    const inf = chInfo(c); let top = [];
    try { top = await chScores(g, c); } catch {}
    cards.push(`<div class="card"><b>🏁 הסתיים: ${inf.i} ${esc(inf.t)}</b><div>${top.length ? `🏆 <b>${esc(nameOf(top[0][0]))}</b> · ${fmt(c, top[0][1])} ${esc(inf.unit)}` : '<span class="muted">לא היו משתתפים</span>'}</div>${ctl(c)}</div>`);
  }
  if (owner && !failed) cards.push(`<button id="chNew" style="width:100%;margin-bottom:10px">➕ אתגר חדש לקבוצה</button>`);
  if (owner && !autoOn) cards.push(`<button class="like" data-chauto="on" style="margin-bottom:10px">↺ החזר את האתגר החודשי האוטומטי</button>`);
  return cards.join('');
}
function bindChallenges(v, g) {
  if (v.querySelector('#chNew')) v.querySelector('#chNew').onclick = () => challengeSheet(g);
  v.querySelectorAll('[data-che]').forEach(b => b.onclick = async () => { const {data} = await sb.from('group_challenges').select('*').eq('id', b.dataset.che).single(); if (data) challengeSheet(g, data); });
  v.querySelectorAll('[data-chauto]').forEach(b => b.onclick = async () => {
    const on = b.dataset.chauto === 'on';
    if (!on && !confirm(T('להסיר את האתגר החודשי האוטומטי מהקבוצה? אפשר להחזיר אותו בכל זמן.'))) return;
    const {error} = await sb.from('groups').update({auto_challenge:on}).eq('id', g.id);
    if (error) return toast('השמירה נכשלה: ' + error.message, 5000);
    g.auto_challenge = on; toast(on ? 'האתגר האוטומטי חזר' : 'האתגר האוטומטי הוסר'); renderGroup(true);
  });
  v.querySelectorAll('[data-chd]').forEach(b => b.onclick = async () => {
    if (!confirm(T('למחוק את האתגר?'))) return;
    const {error} = await sb.from('group_challenges').delete().eq('id', b.dataset.chd);
    if (error) return toast(error.message); toast('האתגר נמחק'); renderGroup(true);
  });
}
/* Group members: names, who manages, when they joined, how much they shared this month.
   The manager can remove a member and replace the join code so an old invite link stops working. */
function membersSheet(g, F) {
  const owner = g.owner === me.id, month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const shared = u => F.items.filter(i => i.owner === u && new Date(i.created_at) >= month).length;
  const mem = F.mem.slice().sort((a, b) => (b.user_id === g.owner) - (a.user_id === g.owner) || String(a.display_name || '').localeCompare(String(b.display_name || '')));
  openSheet(`<h3>👥 <span>חברי הקבוצה</span> · ${esc(g.name)} (${mem.length})</h3>
    ${mem.map(m => `<div class="row" style="justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">
      <div><b>${esc(m.display_name || 'חבר')}</b>${m.user_id === g.owner ? ' 👑 <span class="muted">מנהל</span>' : ''}${m.user_id === me.id ? ' <span class="muted">(אני)</span>' : ''}
        <div class="muted" style="font-size:.85em">${m.joined_at ? `<span>הצטרפות:</span> ${new Date(m.joined_at).toLocaleDateString()} · ` : ''}<span>${shared(m.user_id)} שיתופים החודש</span></div></div>
      ${owner && m.user_id !== me.id ? `<button class="like" data-mrm="${esc(m.user_id)}" data-mname="${esc(m.display_name || '')}">הסר</button>` : ''}</div>`).join('')}
    ${owner ? `<p class="muted" style="margin:10px 0 4px">מי שהוסר יכול להצטרף שוב עם קישור ההזמנה הישן. כדי לחסום אותו, החליפו את קוד ההצטרפות ושלחו לשאר קישור חדש.</p><button id="mCode">🔄 החלף קוד הצטרפות</button>` : ''}
    <div class="row" style="margin-top:10px"><button id="mX">סגור</button></div>`);
  Q('#mX').onclick = closeSheet;
  Q('#sheet').querySelectorAll('[data-mrm]').forEach(b => b.onclick = async () => {
    if (!confirm(T('להסיר את החבר מהקבוצה?') + (b.dataset.mname ? ' ' + b.dataset.mname : ''))) return;
    const {error} = await sb.from('group_members').delete().eq('group_id', g.id).eq('user_id', b.dataset.mrm);
    if (error) return toast('ההסרה נכשלה: ' + error.message, 5000);
    F.mem = F.mem.filter(m => m.user_id !== b.dataset.mrm); toast('החבר הוסר מהקבוצה'); membersSheet(g, F); renderGroup(true);
  });
  if (Q('#mCode')) Q('#mCode').onclick = async () => {
    if (!confirm(T('להחליף את קוד ההצטרפות? קישורי הזמנה ישנים יפסיקו לעבוד.'))) return;
    const a = new Uint8Array(5); crypto.getRandomValues(a); const code = [...a].map(x => x.toString(16).padStart(2, '0')).join('');
    const {error} = await sb.from('groups').update({join_code:code}).eq('id', g.id);
    if (error) return toast('השמירה נכשלה: ' + error.message, 5000);
    g.join_code = code; toast('קוד ההצטרפות הוחלף. שלחו לחברים קישור הזמנה חדש', 5000); closeSheet(); renderGroup(true);
  };
}
const toLocalInput = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
function challengeSheet(g, c) {
  const now = new Date(); now.setMinutes(0, 0, 0); now.setHours(now.getHours() + 1);
  const st = c ? new Date(c.starts_at) : now, en = c ? new Date(c.ends_at) : new Date(st.getTime() + 7 * 86400000);
  const kind = c?.kind || 'finds';
  openSheet(`<h3>${c ? '✏️ עריכת אתגר' : '➕ אתגר חדש'}</h3>
    <label for="chK">סוג האתגר</label><select id="chK">${Object.entries(CH_KINDS).map(([k, x]) => `<option value="${k}"${k === kind ? ' selected' : ''}>${x.i} ${esc(x.t)}</option>`).join('')}</select>
    <p class="muted" id="chD" style="margin:4px 0"></p>
    <div id="chCatBox"><label for="chCat">סוג הממצא</label><select id="chCat">${CATS.filter(x => x !== 'פסולת' && x !== NOISE).map(x => `<option${x === c?.cat ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
    <label for="chT">שם האתגר</label><input id="chT" maxlength="60" value="${esc(c?.title || CH_KINDS[kind].t)}">
    <label for="chN">הערה לחברי הקבוצה (לא חובה)</label><input id="chN" maxlength="300" value="${esc(c?.note || '')}" placeholder="למשל: הפרס: ארוחת בוקר על חשבון המפסיד">
    <label for="chS">התחלה</label><input id="chS" type="datetime-local" value="${toLocalInput(st)}">
    <label for="chE">סיום</label><input id="chE" type="datetime-local" value="${toLocalInput(en)}">
    <div class="row" style="margin-top:6px"><button class="like" data-chq="2">סוף שבוע</button><button class="like" data-chq="7">שבוע</button><button class="like" data-chq="30">חודש</button></div>
    <p class="muted" style="margin:6px 0">נספר רק מה שחברי הקבוצה שיתפו בקבוצה בין ההתחלה לסיום.</p>
    <div class="row"><button class="pri" id="chOk">${c ? 'שמור' : 'צור אתגר'}</button><button id="chX">ביטול</button></div>`);
  const k = Q('#chK'), t = Q('#chT');
  let lastAuto = c ? null : t.value;
  const upd = () => { Q('#chD').textContent = T(CH_KINDS[k.value].d); Q('#chCatBox').hidden = k.value !== 'cat'; if (lastAuto !== null && t.value === lastAuto) { t.value = T(CH_KINDS[k.value].t); lastAuto = t.value; } };
  k.onchange = upd; upd();
  Q('#sheet').querySelectorAll('[data-chq]').forEach(b => b.onclick = () => { const s = new Date(Q('#chS').value || Date.now()); Q('#chE').value = toLocalInput(new Date(s.getTime() + +b.dataset.chq * 86400000)); });
  Q('#chX').onclick = closeSheet;
  Q('#chOk').onclick = async () => {
    const s = new Date(Q('#chS').value), e = new Date(Q('#chE').value), title = t.value.trim();
    if (!title) return toast('צריך שם לאתגר');
    if (isNaN(s) || isNaN(e)) return toast('צריך לבחור תאריך התחלה וסיום');
    if (e <= s) return toast('הסיום צריך להיות אחרי ההתחלה');
    if (e - s > 366 * 86400000) return toast('אתגר יכול להימשך עד שנה');
    if (!c && e <= Date.now()) return toast('הסיום כבר עבר');
    const row = {kind:k.value, cat:k.value === 'cat' ? Q('#chCat').value : null, title, note:Q('#chN').value.trim() || null, starts_at:s.toISOString(), ends_at:e.toISOString()};
    Q('#chOk').disabled = true;
    const {error} = c ? await sb.from('group_challenges').update(row).eq('id', c.id) : await sb.from('group_challenges').insert({...row, group_id:g.id});
    Q('#chOk').disabled = false;
    if (error) return toast('השמירה נכשלה: ' + error.message, 5000);
    closeSheet(); toast(c ? 'האתגר עודכן' : 'האתגר נוצר. חברי הקבוצה יראו אותו במסך הקבוצה'); renderGroup(true);
  };
}
async function renderGroup(fetchNow) {
  const v = Q('#v-group'); if (!v) return;
  if (!sb) { v.innerHTML = '<h2 class="sec">קבוצה</h2><div class="card muted">השיתוף בקבוצות לא מוגדר.</div>'; return; }
  if (me && !access.allowed && myGroupReqs.length) { v.innerHTML = `<h2 class="sec">קבוצה</h2>${pendingCards()}`; bindPending(v); return; }
  if (!me || !access.allowed) { v.innerHTML = `<h2 class="sec">קבוצה</h2><div class="card"><p style="margin-top:0">${!me ? 'התחברו במסך "עוד" כדי לשתף ממצאים עם חברים.' : 'החשבון שלכם ממתין לאישור. אפשר לשלוח בקשת הצטרפות במסך "עוד".'}</p><button class="pri" id="grMore">למסך "עוד"</button></div>`; Q('#grMore').onclick = () => show('more'); return; }
  if (!activeGroup || !myGroups.some(g => g.id === activeGroup)) activeGroup = D.meta.activeGroup && myGroups.some(g => g.id === D.meta.activeGroup) ? D.meta.activeGroup : myGroups[0]?.id || null;
  const g = myGroups.find(x => x.id === activeGroup);
  const manage = `<details class="card"${myGroups.length ? '' : ' open'}><summary><b>ניהול קבוצות</b></summary>
      <label for="ngName">קבוצה חדשה</label><div class="row"><input id="ngName" placeholder="למשל: חברים מהשרון" style="flex:1"><button class="pri" id="ngOk">צור</button></div>
      <label for="jgCode">הצטרפות עם קוד</label><div class="row"><input id="jgCode" placeholder="קוד מהחבר" style="flex:1" autocapitalize="off"><button id="jgOk">הצטרף</button></div>
      ${g ? `<div class="row" style="margin-top:10px">${g.owner === me.id ? `<button id="gInv">🔗 שלח הזמנה</button>` : ''}<button id="gShP">שתף את האתרים שלי</button><button id="gImp">ייבא אתרים</button><button id="gLeave">${g.owner === me.id ? 'מחק קבוצה' : 'עזוב'}</button></div>${g.owner === me.id ? `<p class="muted">קוד הצטרפות: <b>${esc(g.join_code)}</b></p>` : ''}` : ''}</details>`;
  v.innerHTML = `<h2 class="sec">קבוצה</h2>${myGroups.length > 1 ? `<div class="chips" style="margin-bottom:10px">${myGroups.map(x => `<button data-gs="${esc(x.id)}" class="${x.id === activeGroup ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div>` : ''}${g ? `<div class="seg" id="grTabs">${[['finds','ממצאים'],['events','יציאות'],['lost','אבדות']].map(([k, t]) => `<button data-gt="${k}" class="${grTab === k ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}<div id="grExtra"${grTab === 'finds' ? ' hidden' : ''}></div><div id="grFeed"${grTab !== 'finds' ? ' hidden' : ''}>${g ? '<p class="muted">טוען…</p>' : ''}</div>${manage}`;
  { const mine = ownerReqs.filter(r => myGroups.some(x => x.id === r.group_id && x.owner === me.id));
    const box = document.createElement('div');
    box.innerHTML = pendingCards() + (mine.length ? `<div class="card" id="grReqs" style="border-color:var(--acc)"><b>🔔 <span>בקשות הצטרפות לאישור</span> (${mine.length})</b>${mine.map((r, k) => `<div class="row" style="justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)"><div><b>${esc(r.display_name || 'חבר')}</b><div class="muted" style="font-size:.85em">${esc(r.email || '')}${myGroups.length > 1 ? ' · ' + esc(r.group_name || '') : ''}</div></div><div class="row"><button class="pri" data-rqa="${k}">אשר</button><button data-rqr="${k}">דחה</button></div></div>`).join('')}</div>` : '');
    v.querySelector('h2.sec').after(...box.childNodes); bindPending(v);
    v.querySelectorAll('[data-rqa]').forEach(b => b.onclick = () => approveGroupReq(mine[+b.dataset.rqa]));
    v.querySelectorAll('[data-rqr]').forEach(b => b.onclick = () => rejectGroupReq(mine[+b.dataset.rqr])); }
  adminPanel(v).catch(e => console.warn('admin', e));
  v.querySelectorAll('[data-gs]').forEach(b => b.onclick = async () => { activeGroup = b.dataset.gs; await setMeta('activeGroup', activeGroup); renderGroup(true); });
  bindGroupManage(v, g);
  if (!g) return;
  v.querySelectorAll('[data-gt]').forEach(b => b.onclick = () => { grTab = b.dataset.gt; v.querySelectorAll('[data-gt]').forEach(x => x.classList.toggle('on', x === b)); Q('#grExtra').hidden = grTab === 'finds'; Q('#grFeed').hidden = grTab !== 'finds'; renderExtras(g); });
  renderExtras(g);
  let F; try { F = await loadFeed(g.id, fetchNow === true); } catch (e) { Q('#grFeed').innerHTML = `<div class="card">הטעינה נכשלה: ${esc(e.message || e)}</div>`; return; }
  if (activeGroup !== g.id || !Q('#grFeed')) return;
  const nameOf = uidv => F.mem.find(m => m.user_id === uidv)?.display_name || 'חבר';
  const likes = id => F.rx.filter(r => r.shared_id === id), month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const thisMonth = F.items.filter(i => new Date(i.created_at) >= month);
  const fom = thisMonth.slice().sort((a, b) => likes(b.id).length - likes(a.id).length)[0];
  const board = {}; thisMonth.forEach(i => board[i.owner] = (board[i.owner] || 0) + 1);
  const boardHtml = Object.entries(board).sort((a, b) => b[1] - a[1]).map(([u, n], k) => `<div class="row" style="justify-content:space-between"><span>${['🥇','🥈','🥉'][k] || '·'} ${esc(nameOf(u))}</span><b>${n}</b></div>`).join('');
  const card = i => { const d = i.data || {}, help = d.help && !d.solved, u = i.photo_path && F.signed[i.photo_path], lk = likes(i.id), mine = lk.some(r => r.user_id === me.id), cms = F.cm.filter(c => c.shared_id === i.id);
    return `<div class="card">${u ? `<img src="${esc(u)}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:10px">` : ''}${help ? '<div class="chip old" style="margin-top:8px">❓ עזרה בזיהוי</div>' : d.solved ? `<div class="chip" style="margin-top:8px">✅ זוהה${d.solvedBy ? ' ע״י ' + esc(d.solvedBy) : ''}</div>` : ''}<h3 style="margin-top:8px">${esc(d.title || d.cat)}</h3><div class="muted">${esc(d.by || nameOf(i.owner))}${d.site ? ' · ' + esc(d.site) : ''} · ${fmtDate(new Date(i.created_at).getTime())}${d.vdi != null ? ' · VDI ' + esc(d.vdi) : ''}</div>
      <div class="row" style="margin-top:8px"><button class="like${mine ? ' on' : ''}" data-lk="${esc(i.id)}">${mine ? '❤️' : '🤍'} ${lk.length}</button><button class="like" data-cm="${esc(i.id)}">💬 ${cms.length}</button>${i.owner === me.id ? `<button class="like" data-rm="${esc(i.id)}">הסר</button>` : ''}</div>
      <div data-cbox="${esc(i.id)}" hidden>${cms.map(c => `<div style="margin-top:6px"><b>${esc(c.display_name || nameOf(c.user_id))}:</b> ${esc(c.body)}${c.user_id === me.id ? ` <button class="like" data-cd="${esc(c.id)}" style="min-height:28px">✕</button>` : ''}${help && i.owner === me.id && c.user_id !== me.id ? ` <button class="like" data-acc="${esc(i.id)}" data-ans="${esc(c.id)}" style="min-height:28px">✔ זה הזיהוי</button>` : ''}</div>`).join('')}<div class="row" style="margin-top:6px"><input data-ci="${esc(i.id)}" maxlength="300" placeholder="${help ? 'מה לדעתכם זה?' : 'תגובה…'}" style="flex:1"><button data-cs="${esc(i.id)}">שלח</button></div></div></div>`; };
  const chal = await challengeHtml(g, F, nameOf);
  if (activeGroup !== g.id || !Q('#grFeed')) return;
  Q('#grFeed').innerHTML = `${chal}${fom ? `<div class="card" style="border-color:var(--acc)"><b>🏆 ממצא החודש</b> <span class="muted">(הכי הרבה לבבות)</span><div>${esc(fom.data?.title || fom.data?.cat)} — ${esc(fom.data?.by || nameOf(fom.owner))} · ❤️ ${likes(fom.id).length}</div></div>` : ''}
    ${boardHtml ? `<div class="card"><b>📊 טבלת החודש</b> <span class="muted">(ממצאים משותפים)</span>${boardHtml}</div>` : ''}
    <div class="row" style="justify-content:space-between"><button id="grMem" class="like" style="min-height:34px">👥 ${F.mem.length} חברים</button><div class="row">${F.items.some(i => i.data?.help && !i.data?.solved) ? `<button id="grHelp" class="${helpOnly ? 'acc' : ''}" style="min-height:34px">❓ מחכים לזיהוי (${F.items.filter(i => i.data?.help && !i.data?.solved).length})</button>` : ''}<button id="grRef" style="min-height:34px">↻ רענן</button></div></div>
    ${F.items.filter(i => !helpOnly || (i.data?.help && !i.data?.solved)).map(card).join('') || '<div class="card muted">עוד אין ממצאים משותפים. בכל ממצא יש כפתור "שתף בקבוצה".</div>'}`;
  Q('#grRef').onclick = () => renderGroup(true);
  bindChallenges(Q('#grFeed'), g);
  if (Q('#grMem')) Q('#grMem').onclick = () => membersSheet(g, F);
  if (Q('#grHelp')) Q('#grHelp').onclick = () => { helpOnly = !helpOnly; renderGroup(); };
  const v2 = Q('#grFeed');
  v2.querySelectorAll('[data-lk]').forEach(b => b.onclick = async () => { const id = b.dataset.lk, mine = F.rx.some(r => r.shared_id === id && r.user_id === me.id); const {error} = mine ? await sb.from('reactions').delete().eq('shared_id', id).eq('user_id', me.id) : await sb.from('reactions').insert({shared_id:id}); if (error) return toast(error.message); renderGroup(true); });
  v2.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { const box = v2.querySelector(`[data-cbox="${b.dataset.cm}"]`); box.hidden = !box.hidden; });
  v2.querySelectorAll('[data-cs]').forEach(b => b.onclick = async () => { const inp = v2.querySelector(`[data-ci="${b.dataset.cs}"]`), body = inp.value.trim(); if (!body) return; const {error} = await sb.from('comments').insert({shared_id:b.dataset.cs, body:body.slice(0, 300), display_name:myName().slice(0, 100)}); if (error) return toast(error.message); await renderGroup(true); const box = Q('#grFeed')?.querySelector(`[data-cbox="${b.dataset.cs}"]`); if (box) box.hidden = false; });
  v2.querySelectorAll('[data-cd]').forEach(b => b.onclick = async () => { await sb.from('comments').delete().eq('id', b.dataset.cd); renderGroup(true); });
  v2.querySelectorAll('[data-acc]').forEach(b => b.onclick = async () => {
    const it = F.items.find(x => x.id === b.dataset.acc), cm = F.cm.find(x => x.id === b.dataset.ans); if (!it || !cm) return;
    const data = {...it.data, help:false, solved:true, title:cm.body.slice(0, 80), solvedBy:cm.display_name || nameOf(cm.user_id)};
    const {error} = await sb.from('shared').update({data}).eq('id', it.id); if (error) return toast(error.message);
    const loc = D.finds.find(x => x.id === it.data?.findId); if (loc) { const o = {...loc, title:cm.body.slice(0, 80), notes:[loc.notes, `זוהה ע״י ${data.solvedBy} בקבוצה`].filter(Boolean).join('\n')}; await put('finds', o); D.finds = D.finds.filter(x => x.id !== o.id).concat(o); renderAll(); }
    toast('✅ סומן כמזוהה ועודכן בממצא שלכם'); renderGroup(true);
  });
  v2.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { if (!(await ask('להסיר את הממצא מהקבוצה?', 'הסר'))) return; const it = F.items.find(x => x.id === b.dataset.rm); await sb.from('shared').delete().eq('id', b.dataset.rm); if (it?.photo_path) { try { await sb.storage.from('photos').remove([it.photo_path]); } catch {} } renderGroup(true); });
}
function bindGroupManage(v, g) {
  const q = s => v.querySelector(s);
  q('#ngOk').onclick = async () => { const name = q('#ngName').value.trim(); if (!name) return toast('צריך שם לקבוצה'); const {data, error} = await sb.from('groups').insert({name}).select().single(); if (error) return toast(error.message); await loadGroups(); activeGroup = data.id; await setMeta('activeGroup', data.id); renderGroup(true); toast('הקבוצה נוצרה'); };
  q('#jgOk').onclick = async () => { const code = q('#jgCode').value.trim(); if (!code) return toast('צריך קוד'); const {data, error} = await sb.rpc('join_group', {code}); if (error) return toast(error.message.includes('invalid') ? 'הקוד לא נמצא' : error.message); await loadGroupReqs(); await loadGroups(); if (myGroupReqs.some(r => r.group_id === data.id)) { renderGroup(true); return toast('⏳ הבקשה נשלחה למנהל הקבוצה. אחרי האישור תראו את הקבוצה.', 5000); } activeGroup = data.id; await setMeta('activeGroup', data.id); renderGroup(true); toast('👥 אתם כבר בקבוצה'); };
  if (!g) return;
  if (q('#gInv')) q('#gInv').onclick = () => shareInvite(g); if (false) copy(`הצטרפו לקבוצת "${g.name}" ב־ILDetect 🔎\n${APP_URL}\nהתחברו במסך "עוד", ואז בלשונית "קבוצה" → הצטרפות עם קוד: ${g.join_code}`);
  q('#gShP').onclick = async () => { const rows = [...D.sites.map(o => ({kind:'site', o})), ...D.pois.map(o => ({kind:'poi', o})), ...D.zones.map(o => ({kind:'zone', o}))].map(({kind, o}) => ({group_id:g.id, kind, data:{...plain(o), by:myName()}})); const {error} = await sb.from('shared').insert(rows); toast(error ? 'השיתוף נכשל: ' + error.message : `שותפו ${rows.length} פריטים`); };
  q('#gImp').onclick = () => importPlaces(g.id);
  q('#gLeave').onclick = async () => { const own = g.owner === me.id; if (!(await ask(own ? 'למחוק את הקבוצה ואת כל מה ששותף בה?' : 'לעזוב את הקבוצה?', own ? 'מחק' : 'עזוב'))) return; const {error} = own ? await sb.from('groups').delete().eq('id', g.id) : await sb.from('group_members').delete().eq('group_id', g.id).eq('user_id', me.id); if (error) return toast(error.message); await loadGroups(); activeGroup = null; renderGroup(true); };
}


