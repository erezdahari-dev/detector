// ILDetect · 08-extras
/* ---------- nav ---------- */
/* ========== v4 ========== */
/* sunset & return-to-car */
const SUN = (() => { const rad = Math.PI / 180, J1970 = 2440588, J2000 = 2451545, day = 86400000, e = rad * 23.4397;
  const fromJ = j => new Date((j + 0.5 - J1970) * day);
  return (lat, lng, date = new Date()) => {
    const lw = rad * -lng, phi = rad * lat, d = date.valueOf() / day - 0.5 + J1970 - J2000;
    const n = Math.round(d - 0.0009 - lw / (2 * Math.PI)), ds = 0.0009 + lw / (2 * Math.PI) + n;
    const M = rad * (357.5291 + 0.98560028 * ds), C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const Lm = M + C + rad * 102.9372 + Math.PI, dec = Math.asin(Math.sin(e) * Math.sin(Lm));
    const Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * Lm);
    const w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
    const Jset = J2000 + 0.0009 + (w + lw) / (2 * Math.PI) + n + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * Lm);
    return {sunrise:fromJ(Jnoon - (Jset - Jnoon)), sunset:fromJ(Jset)}; }; })();
const hhmm = d => d.toLocaleTimeString(LOC, {hour:'2-digit', minute:'2-digit'});
function carFor(site) {
  if (site) { const p = D.pois.filter(x => x.type === 'חנייה' && !x.poly).map(x => ({x, d:hav([x.lat, x.lng], [site.lat, site.lng])})).sort((a, b) => a.d - b.d)[0]; if (p && p.d < 3000) return [p.x.lat, p.x.lng]; }
  return pos ? [pos.lat, pos.lng] : null;
}
/* Where to drive for a site: its own parking point, else the nearest parking within 3 km, else the site itself. */
function driveTo(site) {
  const ps = D.pois.filter(x => x.type === 'חנייה' && !x.poly).map(x => ({x, d:hav([x.lat, x.lng], [site.lat, site.lng])})).sort((a, b) => a.d - b.d);
  const p = ps.find(q => q.x.siteId === site.id) || ps.find(q => q.d < 3000);
  return p ? p.x : site;
}
const walkMin = m => Math.round(m * 1.4 / 75); // ~4.5 קמ״ש, פי 1.4 על קו אווירי
function sunHud() {
  if (!rec) return '';
  const here = pos ? [pos.lat, pos.lng] : rec.points.length ? rec.points[rec.points.length - 1] : null; if (!here) return '';
  const car = rec.car || (rec.points[0] && [rec.points[0][0], rec.points[0][1]]); if (!car) return '';
  const left = Math.round((SUN(here[0], here[1]).sunset - Date.now()) / 60000), walk = walkMin(hav(here, car));
  if (left < -60 || left > 600) return '';
  if (left - walk <= 20 && !rec.sunWarned) { rec.sunWarned = true; const m = `🌅 השקיעה בעוד ${Math.max(0, left)} דק׳ וההליכה לרכב כ־${walk} דק׳. הגיע הזמן לחזור.`; if (notify('sun', '🌅 השקיעה מתקרבת', m, [200, 100, 200, 100, 200])) toast(m, 7000); }
  return ` · 🌅 ${left > 0 ? left + ' דק׳' : 'שקעה'} · 🚗 ${walk} דק׳`;
}

/* field display: night & gloves */
function applyDisplay() { document.body.classList.toggle('night', !!D.meta.night); document.body.classList.toggle('glove', !!D.meta.glove); }
function displayHtml() { return `<h2 class="sec">תצוגה בשטח</h2><div class="card">
  <label for="dsLang" data-notr>🌐 שפה · Language · Язык</label><select id="dsLang" data-notr>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === LANG ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>
  <label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:4px 0"><input type="checkbox" id="dsNight" style="width:24px;min-height:24px"${D.meta.night ? ' checked' : ''}> 🌙 מצב לילה (מסך אדום כהה, שומר על ראיית לילה)</label>
  <label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:4px 0"><input type="checkbox" id="dsGlove" style="width:24px;min-height:24px"${D.meta.glove ? ' checked' : ''}> 🧤 מצב כפפות (כפתורים גדולים)</label>
  <label for="dsPower">🔋 הקלטת מסלול</label><select id="dsPower"><option value="accurate"${D.meta.power !== 'saver' ? ' selected' : ''}>דיוק מרבי (נקודה כל 2 שניות)</option><option value="saver"${D.meta.power === 'saver' ? ' selected' : ''}>חיסכון בסוללה (נקודה כל 8 שניות)</option></select>
  <p class="muted" style="margin:4px 0 0">${IS_NATIVE ? 'במצב חיסכון ה-GPS נדגם לעיתים רחוקות יותר והמסך מתעדכן פחות. המסלול קצת פחות מדויק, והסוללה מחזיקה הרבה יותר.' : 'באתר המסך צריך להישאר דלוק בזמן הקלטה. במצב חיסכון המסך מתעדכן פחות. באפליקציית האנדרואיד החיסכון גדול יותר.'}</p></div>`; }
function bindDisplay() { const n = Q('#dsNight'), g = Q('#dsGlove'); if (!n) return; Q('#dsLang').onchange = e => { try { localStorage.setItem('lang', e.target.value); } catch {} e.target.blur(); window.scrollTo(0, 0); location.reload(); }; n.onchange = async () => { await setMeta('night', n.checked); applyDisplay(); }; g.onchange = async () => { await setMeta('glove', g.checked); applyDisplay(); }; Q('#dsPower').onchange = async e => { await setMeta('power', e.target.value); toast(e.target.value === 'saver' ? 'מצב חיסכון יופעל ביציאה הבאה' : 'דיוק מרבי יופעל ביציאה הבאה'); }; }

/* notifications: the user chooses whether and which alerts */
const NOTIF_KINDS = [
  ['zone', '⛔ כניסה לאזור אסור או לאתר עתיקות', 'רטט והודעה כשאתם נכנסים לאזור שסימנתם כאסור, או לאתר עתיקות מוכרז.'],
  ['sun', '🌅 השקיעה מתקרבת', 'כשנשארות כ־20 דקות עד השקיעה, כולל זמן ההליכה חזרה לרכב.'],
  ['due', '⏰ עבר זמן החזרה', 'כשעבר הזמן שקבעתם לחזרה מהיציאה. מומלץ להשאיר פועל.'],
  ['arrive', '🎯 הגעתם ליעד', 'בזמן ניווט לנקודה, כשאתם מגיעים אליה.'],
  ['group', '👥 פעילות בקבוצה', 'ממצאים, יציאות ובקשות "אבד לי" חדשים, ותגובות על ממצאים ששיתפתם. דורש חשבון מחובר.'],
];
const NOTIF_DEF = {on:true, zone:true, sun:true, due:true, arrive:true, group:true, vib:true, sound:false, sys:IS_NATIVE};
const notifCfg = () => ({...NOTIF_DEF, ...(D.meta.notif || {})});
let audioCtx = null;
function beep(n) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) { const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime + i * 0.3; o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 0.18); }
  } catch {}
}
async function sysNotify(title, body, tag) {
  if (IS_NATIVE) {
    try { return !!(await window.Capacitor.registerPlugin('Field').notify({title, body, tag})).shown; } catch { return false; }
  }
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const opt = {body, tag, icon:'icon-192.png', badge:'icon-192.png', lang:LANG, dir:LANGS[LANG][2] === 'rtl' ? 'rtl' : 'ltr'};
    const r = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
    if (r) await r.showNotification(title, opt); else new Notification(title, opt);
    return true;
  } catch { return false; }
}
/* returns true when the alert is enabled, so the caller shows its in-app message */
function notify(kind, title, body, vib) {
  const c = notifCfg(); if (!c.on || !c[kind]) return false;
  if (c.vib && vib) { try { navigator.vibrate?.(vib); } catch {} }
  if (c.sound) beep(kind === 'due' || kind === 'zone' ? 3 : 2);
  // In the Android app the phone notification is sent every time, so a paired watch vibrates even with the phone in a pocket.
  // On the website it is sent when the app is in the background, and also during an outing (the screen stays on then), so a paired watch vibrates.
  if (c.sys && (IS_NATIVE || rec || document.visibilityState === 'hidden')) sysNotify(T(title), body ? T(body) : '', kind);
  return true;
}
function notifHtml() {
  const c = notifCfg(), tg = (id, on, title, desc, attr = '') => `<label class="tg"><input type="checkbox" ${attr}id="${id}"${on ? ' checked' : ''}><span><b>${title}</b>${desc ? `<br><span class="muted">${desc}</span>` : ''}</span></label>`;
  return `<h2 class="sec">התראות</h2><div class="card">
    ${tg('nOn', c.on, '🔔 להפעיל התראות', 'כשכבוי, האפליקציה לא תרטוט, לא תשמיע צליל ולא תציג הודעות התראה. הפס האדום באזור אסור עדיין יוצג במפה.')}
    <fieldset id="nBody" style="border:0;padding:0;margin:0"${c.on ? '' : ' disabled'}>
      <p class="nH"><b>אילו התראות לקבל</b></p>
      ${NOTIF_KINDS.map(([k, t, d]) => tg('nk-' + k, c[k], t, d, `data-nk="${k}" `)).join('')}
      <p class="nH"><b>איך להתריע</b></p>
      ${tg('nVib', c.vib, '📳 רטט', '')}
      ${tg('nSound', c.sound, '🔊 צליל', 'שימושי עם אוזניות, כשהטלפון בכיס.')}
      ${IS_NATIVE ? tg('nSys', c.sys, '⌚ התראה בטלפון ובשעון', 'כל התראה מופיעה גם בהתראות הטלפון ורוטטת. אם יש שעון מחובר (Galaxy Watch או שעון Wear OS אחר), היא מגיעה גם אליו.') : tg('nSys', c.sys && 'Notification' in window && Notification.permission === 'granted', '📲 התראה בטלפון ובשעון', 'בזמן יציאה וכשהאפליקציה ברקע ההתראה מופיעה גם בהתראות הטלפון, ומגיעה לשעון מחובר. הדפדפן יבקש הרשאה. כשהמסך כבוי לאורך זמן הדפדפן עוצר את האפליקציה, ואז לא יהיו התראות.')}
      ${tg('nPush', !!D.meta.pushOn, '📡 התראות דחיפה, גם כשהאפליקציה סגורה', 'פעילות בקבוצה, ועבר זמן החזרה כשמיקום חי פעיל. דורש חשבון מחובר. ההתראות עוברות מוצפנות דרך שירות ההתראות של הדפדפן.')}
      <div class="row" style="margin-top:8px"><button id="nTest">🔔 נסו התראה</button><button id="nPushTest"${D.meta.pushOn ? '' : ' hidden'}>📡 בדיקה מהשרת</button></div>
    </fieldset></div>`;
}
function bindNotif() {
  if (!Q('#nOn')) return;
  const save = async patch => { await setMeta('notif', {...notifCfg(), ...patch}); pushSync(); };
  Q('#nOn').onchange = async e => { await save({on:e.target.checked}); Q('#nBody').disabled = !e.target.checked; };
  document.querySelectorAll('[data-nk]').forEach(b => b.onchange = async () => {
    await save({[b.dataset.nk]:b.checked});
    if (b.dataset.nk === 'due' && !b.checked) toast('⚠ בלי התראה על זמן החזרה, איש הקשר שלכם הוא הגיבוי היחיד.', 5000);
    if (b.dataset.nk === 'group' && b.checked && !D.meta.notifSeen) await setMeta('notifSeen', new Date().toISOString());
  });
  Q('#nVib').onchange = e => save({vib:e.target.checked});
  Q('#nSound').onchange = e => { save({sound:e.target.checked}); if (e.target.checked) beep(1); };
  Q('#nSys').onchange = async e => {
    const b = e.target;
    if (!b.checked) return save({sys:false});
    if (IS_NATIVE) {
      let g = false; try { g = (await window.Capacitor.registerPlugin('Field').notifyPermission()).granted; } catch {}
      if (!g) { b.checked = false; await save({sys:false}); return toast('לא ניתנה הרשאה להתראות. אפשר לאשר אותה בהגדרות הטלפון ← אפליקציות ← ILDetect ← התראות.', 6000); }
      await save({sys:true}); return toast('✔ התראות בטלפון ובשעון הופעלו');
    }
    if (!('Notification' in window)) { b.checked = false; return toast('הדפדפן הזה לא תומך בהתראות. ב־iPhone צריך קודם להוסיף את האפליקציה למסך הבית.', 6000); }
    let perm = Notification.permission;
    if (perm === 'default') { try { perm = await Notification.requestPermission(); } catch { perm = 'denied'; } }
    if (perm !== 'granted') { b.checked = false; await save({sys:false}); return toast('לא ניתנה הרשאה להתראות. אפשר לאשר אותה בהגדרות הדפדפן.', 5000); }
    await save({sys:true}); toast('✔ התראות בטלפון הופעלו');
  };
  Q('#nPush').onchange = async e => {
    const b = e.target; b.disabled = true;
    try {
      if (b.checked) { await pushEnable(); toast('📡 התראות דחיפה הופעלו'); }
      else { await pushDisable(); toast('התראות הדחיפה כובו'); }
      Q('#nPushTest').hidden = !D.meta.pushOn;
    } catch (err) { b.checked = !!D.meta.pushOn; toast(String(err.message || err), 6000); }
    b.disabled = false;
  };
  Q('#nPushTest').onclick = async () => {
    await pushSync();
    const {error} = await sb.rpc('push_test');
    if (!error) return toast('📡 נשלחה התראה מהשרת. כדי לבדוק שהיא מגיעה גם כשהאפליקציה סגורה, סגרו אותה עכשיו.', 7000);
    const m = String(error.message || error);
    toast(m.includes('too_soon') ? 'אפשר לשלוח בדיקה פעם בדקה.' : m.includes('no_subscription') ? 'ההרשמה להתראות לא נמצאה בשרת. כבו והפעילו את התראות הדחיפה מחדש.' : 'השליחה נכשלה: ' + m, 6000);
  };
  Q('#nTest').onclick = async () => {
    const c = notifCfg();
    if (c.vib) { try { navigator.vibrate?.([200, 100, 200]); } catch {} }
    if (c.sound) beep(2);
    if (c.sys) await sysNotify('ILDetect', T('🔔 כך נראית התראה'), 'test');
    toast('🔔 כך נראית התראה');
  };
}
/* web push: alerts from the server, also when the app is closed */
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, ch => ch.charCodeAt(0)); };
const pushPrefs = () => { const c = notifCfg(); return {on:c.on, group:c.group, due:c.due}; };
async function pushReg() { return navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null; }
async function pushEnable() {
  if (!pushSupported()) throw new Error(T('הדפדפן הזה לא תומך בהתראות דחיפה. ב־iPhone צריך קודם להוסיף את האפליקציה למסך הבית.'));
  if (!sb || !me || !access.allowed) throw new Error(T('צריך להתחבר עם חשבון מאושר (מסך "עוד" ← "חשבון ושיתוף").'));
  let perm = Notification.permission;
  if (perm === 'default') { try { perm = await Notification.requestPermission(); } catch { perm = 'denied'; } }
  if (perm !== 'granted') throw new Error(T('לא ניתנה הרשאה להתראות. אפשר לאשר אותה בהגדרות הדפדפן.'));
  const {data:key, error} = await sb.rpc('push_public_key');
  if (error || !key) throw new Error(T('השרת עוד לא מוכן להתראות דחיפה. נסו שוב מאוחר יותר.'));
  const reg = await pushReg(); if (!reg) throw new Error(T('האפליקציה עוד לא הותקנה במלואה. רעננו את הדף ונסו שוב.'));
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64u(key)});
  const j = sub.toJSON();
  const {error:e2} = await sb.rpc('push_subscribe', {p_endpoint:j.endpoint, p_p256dh:j.keys.p256dh, p_auth:j.keys.auth, p_prefs:pushPrefs(), p_lang:LANG});
  if (e2) throw e2;
  await setMeta('pushOn', true);
}
async function pushDisable() {
  try {
    const sub = await (await pushReg())?.pushManager?.getSubscription();
    if (sub) { const ep = sub.endpoint; await sub.unsubscribe(); if (sb && me) await sb.from('push_subscriptions').delete().eq('endpoint', ep); }
  } catch {}
  await setMeta('pushOn', false);
}
/* keep the server copy up to date: prefs, language, rotated subscriptions */
async function pushSync() {
  if (!D.meta.pushOn || !sb || !me || !access.allowed || !pushSupported()) return;
  try {
    const sub = await (await pushReg())?.pushManager?.getSubscription();
    if (!sub || Notification.permission !== 'granted') { await setMeta('pushOn', false); return; }
    const j = sub.toJSON();
    await sb.rpc('push_subscribe', {p_endpoint:j.endpoint, p_p256dh:j.keys.p256dh, p_auth:j.keys.auth, p_prefs:pushPrefs(), p_lang:LANG});
  } catch (e) { console.warn('push sync', e); }
}

/* group activity: checked every few minutes while the app is open */
let groupPollBusy = false;
async function pollGroupNews() {
  const c = notifCfg();
  if (groupPollBusy || !c.on || !c.group || !sb || !me || !access.allowed || !myGroups.length) return;
  const seen = D.meta.notifSeen, now = new Date().toISOString();
  if (!seen) { await setMeta('notifSeen', now); return; }
  groupPollBusy = true;
  try {
    const gids = myGroups.map(g => g.id);
    const {data:sh, error} = await sb.from('shared').select('id,kind,data,owner,created_at').in('group_id', gids).neq('owner', me.id).in('kind', ['find', 'event', 'lost']).gt('created_at', seen).order('created_at', {ascending:false}).limit(20);
    if (error) throw error;
    const {data:cm} = await sb.from('comments').select('shared_id,user_id,display_name,created_at').neq('user_id', me.id).gt('created_at', seen).limit(50);
    let mineCm = [];
    if (cm && cm.length) { const ids = [...new Set(cm.map(x => x.shared_id))]; const {data:own} = await sb.from('shared').select('id').in('id', ids).eq('owner', me.id); const set = new Set((own || []).map(x => x.id)); mineCm = cm.filter(x => set.has(x.shared_id)); }
    await setMeta('notifSeen', now);
    const items = [];
    for (const r of sh || []) { const d = r.data || {}; items.push(r.kind === 'find' ? ['👥 ממצא חדש בקבוצה', [d.by, d.title || d.cat].filter(Boolean).join(': ')] : r.kind === 'event' ? ['📅 יציאה קבוצתית חדשה', d.title || d.site || ''] : ['🔎 בקשת "אבד לי" חדשה', d.what || '']); }
    for (const x of mineCm) items.push(['💬 תגובה חדשה על ממצא ששיתפתם', x.display_name || '']);
    if (!items.length) return;
    const [title, body] = items.length === 1 ? items[0] : [T(`👥 ${items.length} עדכונים חדשים בקבוצה`), items.map(i => T(i[0]).replace(/^\S+\s/, '')).slice(0, 3).join(' · ')];
    if (notify('group', title, String(body).slice(0, 140), [120, 80, 120])) toast(`${T(title)}${body ? ' · ' + body : ''}`, 6000);
  } catch (e) { console.warn('group news', e); }
  finally { groupPollBusy = false; }
}
setInterval(() => { if (document.visibilityState === 'visible' || notifCfg().sys) pollGroupNews(); }, 180000);
/* pending group requests: the waiting user and the owner see changes without reopening */
setInterval(async () => { if (document.visibilityState !== 'visible' || !sb || !me) return; const had = myGroupReqs.length, hadO = ownerReqs.length; await loadGroupReqs().catch(() => {}); if (had && myGroupReqs.length < had) { await fullSync(); toast('✅ אושרתם לקבוצה! הקבוצה וחבריה מוצגים עכשיו', 6000); renderGroup(true); } else if (hadO !== ownerReqs.length && Q('#v-group.on')) renderGroup(true); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pollGroupNews(); });

/* historic map overlay */
let histLayer = null;
const histList = () => [...(CFG.historicLayers || []), ...(D.meta.histUrl ? [{name:D.meta.histName || 'השכבה שלי', url:D.meta.histUrl}] : [])];
const validXyz = u => /^https:\/\/[^\s"'<>]+$/.test(u) && u.includes('{z}') && u.includes('{x}') && u.includes('{y}');
function histSetup() {
  openSheet(`<h2>📜 מפה היסטורית</h2>
    <p>שכבה של מפה ישנה מעל המפה הרגילה, עם פס שקיפות. ככה רואים איפה היו מחנות, דרכים, בארות וכפרים שכבר נעלמו.</p>
    <p class="muted">מפות שנות ה־40 כבר מובנות באפליקציה. כאן אפשר להוסיף מפה ישנה נוספת: הדביקו כתובת שמכילה {z}, {x} ו־{y}. רוב המשתמשים לא צריכים את זה.</p>
    <label for="hsN">שם</label><input id="hsN" value="${esc(D.meta.histName || 'מפות 1940')}">
    <label for="hsU">כתובת אריחים</label><input id="hsU" dir="ltr" placeholder="https://…/{z}/{x}/{y}.png" value="${esc(D.meta.histUrl || '')}">
    <div class="row" style="margin-top:12px"><button class="pri" id="hsOk">שמור והצג</button>${D.meta.histUrl ? '<button id="hsDel">הסר</button>' : ''}<button id="hsX">ביטול</button></div>`);
  Q('#hsX').onclick = closeSheet;
  if (Q('#hsDel')) Q('#hsDel').onclick = async () => { await setMeta('histUrl', ''); histOff(); closeSheet(); };
  Q('#hsOk').onclick = async () => { const u = Q('#hsU').value.trim(); if (!validXyz(u)) return toast('הכתובת צריכה להתחיל ב־https ולהכיל {z}, {x} ו־{y}', 4000); await setMeta('histUrl', u); await setMeta('histName', Q('#hsN').value.trim() || 'השכבה שלי'); closeSheet(); histOn(histList().length - 1); };
}
function histOn(i) {
  const L0 = histList()[i]; if (!L0) return histSetup();
  histOff(true); histLayer = L.tileLayer(L0.url, {maxZoom:20, maxNativeZoom:L0.maxZoom || 18, opacity:D.meta.histOp ?? .7, attribution:esc(L0.attribution || L0.name)}).addTo(map);
  Q('#bHist').classList.add('on'); const b = Q('#histBar'); b.style.display = 'flex';
  b.innerHTML = `<b style="white-space:nowrap">📜</b>${histList().length > 1 ? `<select id="hbSel" style="min-height:36px;flex:1">${histList().map((h, k) => `<option value="${k}"${k === i ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}</select>` : `<span style="flex:1">${esc(L0.name)}</span>`}<input id="hbOp" type="range" min="0" max="1" step="0.05" value="${D.meta.histOp ?? .7}" aria-label="שקיפות" style="flex:2;min-height:36px"><button id="hbEd" style="min-height:36px">⚙</button>`;
  Q('#hbOp').oninput = e => { histLayer.setOpacity(+e.target.value); }; Q('#hbOp').onchange = e => setMeta('histOp', +e.target.value);
  if (Q('#hbSel')) Q('#hbSel').onchange = e => histOn(+e.target.value); Q('#hbEd').onclick = histSetup;
}
function histOff(keepBar) { if (histLayer) histLayer.remove(); histLayer = null; if (!keepBar) { Q('#bHist').classList.remove('on'); Q('#histBar').style.display = 'none'; } }
Q('#bHist').onclick = () => histLayer ? histOff() : histList().length ? histOn(0) : histSetup();

/* site analysis */
/* ---- conditions per outing ---- */
async function snapCond(site) {
  const c = await loadConds(site), w = c.wx, d = w.daily, now = Date.now();
  const hi = w.hourly.time.findIndex(x => new Date(x).getTime() > now) - 1, soil = w.hourly.soil_moisture_0_to_1cm[Math.max(0, hi)];
  const rain7 = d.precipitation_sum.slice(0, 7).reduce((a, b) => a + (b || 0), 0), wm = c.sea?.daily?.wave_height_max;
  return {temp:Math.round(w.current.temperature_2m), code:w.current.weather_code, soil:soil == null ? null : Math.round(soil * 1000) / 1000, rain7:Math.round(rain7), wave:Array.isArray(wm) && wm[4] != null ? Math.round(wm[4] * 10) / 10 : null, storm:Array.isArray(wm) && Math.max(...wm.slice(0, 4).filter(x => x != null), 0) >= 2};
}
const soilWord = v => v == null ? null : v < 0.12 ? 'קרקע יבשה' : v < 0.25 ? 'קרקע לחה' : 'קרקע רטובה';
const condLine = c => c ? [`${WX(c.code)} ${c.temp}°`, soilWord(c.soil), c.rain7 ? `גשם 7 ימים ${c.rain7} מ״מ` : null, c.wave != null ? `גלים ${c.wave} מ׳` : null, c.storm ? '🌊 אחרי סערה' : null].filter(Boolean).join(' · ') : '';
function condInsights(siteId) {
  const ts = D.tracks.filter(t => t.cond && (!siteId || t.siteId === siteId) && t.end > t.start);
  if (ts.length < 3) return {n:ts.length, rows:[], head:null};
  const rate = list => { const h = list.reduce((a, t) => a + (t.end - t.start), 0) / 3600000; const f = list.reduce((a, t) => a + D.finds.filter(x => x.ts >= t.start && x.ts <= t.end && !isJunk(x)).length, 0); return h > 0 ? f / h : 0; };
  const groups = [['קרקע', t => soilWord(t.cond.soil)], ['גשם בשבוע שלפני', t => t.cond.rain7 >= 10 ? 'אחרי גשם' : 'בלי גשם'], ['טמפרטורה', t => t.cond.temp < 15 ? 'קר (מתחת ל־15°)' : t.cond.temp < 25 ? 'נעים (15°–25°)' : 'חם (25° ומעלה)']];
  if (ts.some(t => t.cond.wave != null)) groups.push(['ים', t => t.cond.wave == null ? null : t.cond.storm ? 'אחרי סערה' : t.cond.wave < 0.6 ? 'ים שקט' : 'גלים']);
  const rows = []; let head = null;
  for (const [g, fn] of groups) {
    const by = {}; ts.forEach(t => { const k = fn(t); if (k) (by[k] ||= []).push(t); });
    const ks = Object.entries(by).filter(([, l]) => l.length >= 2).map(([k, l]) => ({k, n:l.length, r:rate(l)})).sort((a, b) => b.r - a.r);
    if (ks.length >= 2) { rows.push({g, ks}); const best = ks[0], worst = ks[ks.length - 1]; if (worst.r > 0 && best.r / worst.r >= 1.3 && (!head || best.r / worst.r > head.x)) head = {x:best.r / worst.r, best:best.k, worst:worst.k}; }
  }
  return {n:ts.length, rows, head};
}
function insightsHtml(siteId) {
  const I = condInsights(siteId);
  if (I.n < 3) return `<h3 style="margin:10px 0 4px">🌦 תנאים והצלחה</h3><p class="muted">אחרי 3 יציאות לפחות (יש ${I.n}) יופיע כאן באילו תנאים אתם מוצאים הכי הרבה. האפליקציה שומרת את מזג האוויר והקרקע בכל יציאה.</p>`;
  if (!I.rows.length) return `<h3 style="margin:10px 0 4px">🌦 תנאים והצלחה</h3><p class="muted">עוד אין מספיק יציאות בתנאים שונים כדי להשוות.</p>`;
  return `<h3 style="margin:10px 0 4px">🌦 תנאים והצלחה</h3>${I.head ? `<p>🏆 <b>${esc(I.head.best)}</b>: פי ${I.head.x.toFixed(1)} ממצאים לשעה לעומת <b>${esc(I.head.worst)}</b></p>` : ''}${I.rows.map(r => `<div class="muted" style="margin-top:6px">${esc(r.g)}</div>${r.ks.map(k => `<div class="row" style="justify-content:space-between"><span>${esc(k.k)}</span><span class="muted">${k.r.toFixed(1)} ממצאים לשעה · ${k.n} יציאות</span></div>`).join('')}`).join('')}`;
}
function siteAnalysis(site) {
  const fs = D.finds.filter(f => f.siteId === site.id), good = fs.filter(f => !isJunk(f)), junk = fs.filter(f => f.cat === JUNK);
  const ts = D.tracks.filter(t => t.siteId === site.id), time = ts.reduce((a, t) => a + (t.end - t.start), 0);
  const bins = {}; fs.filter(f => f.vdi != null).forEach(f => { const b = Math.floor(f.vdi / 5) * 5; (bins[b] ||= {g:0, j:0}); isJunk(f) ? bins[b].j++ : bins[b].g++; });
  const top = Object.entries(bins).filter(([, v]) => v.g).sort((a, b) => b[1].g - a[1].g || a[1].j - b[1].j).slice(0, 4);
  const deps = good.map(f => f.depth).filter(x => x != null).sort((a, b) => a - b), med = deps.length ? deps[Math.floor(deps.length / 2)] : null;
  const hrs = {}; fs.forEach(f => { const h = new Date(f.ts).getHours(), k = h < 10 ? 'בוקר מוקדם' : h < 13 ? 'בוקר' : h < 16 ? 'צהריים' : 'אחה״צ'; (hrs[k] ||= {g:0, n:0}); hrs[k].n++; if (!isJunk(f)) hrs[k].g++; });
  const areas = D.pois.filter(p => p.poly && hav(p.poly[0], [site.lat, site.lng]) < 2500).map(p => ({p, c:coverageOf(p)}));
  const last = ts.length ? Math.max(...ts.map(t => t.end)) : null;
  openSheet(`<h2>📊 ניתוח: ${esc(site.name)}</h2>
    ${!fs.length && !ts.length ? '<p class="muted">עוד אין נתונים מהאתר הזה. אחרי כמה יציאות יופיעו פה הטווחים והאזורים שכדאי לחזור אליהם.</p>' : ''}
    <div class="grid2"><div class="card"><div class="big">${good.length}</div><div class="muted">ממצאים</div></div><div class="card"><div class="big">${fs.length ? Math.round(good.length / fs.length * 100) : 0}%</div><div class="muted">חפירות עם ממצא</div></div>
    <div class="card"><div class="big">${ts.length}</div><div class="muted">יציאות · ${fmtDur(time)}</div></div><div class="card"><div class="big">${time ? (good.length / (time / 3600000)).toFixed(1) : '—'}</div><div class="muted">ממצאים לשעה</div></div></div>
    ${top.length ? `<h3 style="margin:10px 0 4px">ה־VDI שמשתלם לחפור כאן</h3>${top.map(([b, v]) => `<div class="row" style="justify-content:space-between"><b>${b}–${+b + 4}</b><span class="muted">💰 ${v.g} · 🗑 ${v.j} · ${Math.round(v.g / (v.g + v.j) * 100)}% הצלחה</span></div>`).join('')}` : ''}
    ${med != null ? `<p>עומק טיפוסי של ממצא כאן: <b>${med} ס״מ</b></p>` : ''}
    ${Object.keys(hrs).length ? `<h3 style="margin:10px 0 4px">לפי שעה ביום</h3>${Object.entries(hrs).map(([k, v]) => `<div class="row" style="justify-content:space-between"><span>${k}</span><span class="muted">${v.n} חפירות · ${Math.round(v.g / v.n * 100)}% עם ממצא</span></div>`).join('')}` : ''}
    ${areas.length ? `<h3 style="margin:10px 0 4px">אזורי חיפוש</h3>${areas.sort((a, b) => a.c.pct - b.c.pct).map(a => `<div class="row" style="justify-content:space-between"><span>⬠ ${esc(a.p.name)}</span><span class="muted">כוסו ${a.c.pct}%${a.c.pct < 50 ? ' · <b>כדאי לחזור</b>' : ''}</span></div>`).join('')}` : '<p class="muted">טיפ: סמנו אזור חיפוש עם ⬠ במפה, ופה תראו כמה ממנו כבר סרקתם.</p>'}
    ${insightsHtml(site.id)}
    ${last ? `<p class="muted">ביקור אחרון: ${fmtDate(last)}</p>` : ''}
    <button id="saX" style="width:100%;margin-top:8px">סגור</button>`);
  Q('#saX').onclick = closeSheet;
}

/* voice logging */
const HEB_NUM = {'אחד':1,'אחת':1,'שתיים':2,'שניים':2,'שתים':2,'שלוש':3,'שלושה':3,'ארבע':4,'ארבעה':4,'חמש':5,'חמישה':5,'שש':6,'שישה':6,'שבע':7,'שבעה':7,'שמונה':8,'תשע':9,'תשעה':9,'עשר':10,'עשרה':10,'עשרים':20,'שלושים':30,'ארבעים':40,'חמישים':50,'שישים':60,'שבעים':70,'שמונים':80,'תשעים':90,'מאה':100};
function parseVoice(raw) {
  let w = raw.replace(/[,.!?]/g, ' ').split(/\s+/).filter(Boolean).map(x => { const y = x.replace(/^ו(?=.)/, ''); return HEB_NUM[x] ?? HEB_NUM[y] ?? x; });
  const out = []; for (const x of w) { const last = out[out.length - 1]; if (typeof x === 'number' && typeof last === 'number' && last % 10 === 0 && last >= 20 && x < 10) out[out.length - 1] = last + x; else if (x === 10 && typeof last === 'number' && last < 10) out[out.length - 1] = last + 10; else out.push(x); }
  const t = out.map(x => typeof x === 'number' ? String(x) : x).join(' ').replace(/(\d+)\s+ו?(\d)\b/g, (m, a, b) => +a % 10 === 0 && +a >= 20 ? String(+a + +b) : m);
  const num = re => { const m = t.match(re); return m ? +m[1] : null; };
  let vdi = num(/(?:אות|vdi|VDI|וידי|מספר|signal|number|id|сигнал|номер|ви ди ай)\D{0,4}(-?\d{1,3})/i), depth = num(/(?:עומק|depth|deep|глубина|глубиной)\D{0,4}(\d{1,3})/i);
  const nums = [...t.matchAll(/-?\d{1,3}/g)].map(m => +m[0]);
  if (vdi == null && nums.length) vdi = nums.find(n => n !== depth) ?? null;
  if (depth == null && nums.length > 1) depth = nums.find(n => n !== vdi) ?? null;
  let cat = null, metal = null;
  if (/ברזל|מסמר|פסולת|זבל|פחית|לשונית|נייר כסף|אלומיניום|iron|nail|junk|trash|can|pull ?tab|foil|alumin|желез|гвозд|мусор|банк|фольг|алюмин/i.test(t)) { cat = JUNK; if (/ברזל|מסמר|iron|nail|желез|гвозд/i.test(t)) metal = 'ברזל'; if (/אלומיניום|פחית|לשונית|alumin|can|tab|алюмин|банк/i.test(t)) metal = 'אלומיניום'; }
  else if (/שווא|רעש|כלום|ריק|אין כלום|false|noise|nothing|empty|ghost|ложн|шум|пусто|ничего/i.test(t)) cat = NOISE;
  else if (/מטבע|coin|монет/i.test(t)) cat = 'מטבע';
  else if (/טבעת|תכשיט|שרשרת|עגיל|ring|jewel|chain|earring|кольц|украшен|цепоч|серьг/i.test(t)) cat = 'תכשיט';
  else if (/תרמיל|קליע|כדור|casing|bullet|shell|гильз|пул/i.test(t)) cat = 'תרמיל / קליע';
  else if (/כפתור|סיכה|button|badge|pin|пуговиц|значок/i.test(t)) cat = 'כפתור / סיכה';
  else if (/ממצא|מצאתי|find|found|находк|нашёл|нашел/i.test(t)) cat = 'אחר';
  return {vdi, depth, cat, metal, text:raw};
}
function voiceLog(onDone) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('הדפדפן לא תומך בזיהוי דיבור');
  try {
    const r = new SR(); r.lang = SRL; r.maxAlternatives = 1; toast('🗣 מקשיב… למשל: "אות 45 עומק 15 ברזל"', 5000);
    r.onresult = e => onDone(parseVoice(e.results[0][0].transcript)); r.onerror = ev => toast(ev.error === 'not-allowed' ? 'צריך לאשר גישה למיקרופון' : 'לא שמעתי. נסו שוב'); r.start();
  } catch { toast('אין גישה למיקרופון'); }
}
async function saveVoice(v, tone) {
  if (!v.cat || v.cat === 'אחר' && v.vdi == null) { toast(`שמעתי: "${v.text}". לא הבנתי אם זה ממצא, ברזל או שווא.`, 5000); return; }
  const pr = activeProfile(), c = map.getCenter(), ok = pos && pos.acc < 50;
  if (v.cat === JUNK || v.cat === NOISE) {
    const o = {id:uid(), ts:Date.now(), siteId:D.meta.site, lat:ok ? pos.lat : c.lat, lng:ok ? pos.lng : c.lng, title:'', cat:v.cat, metal:v.metal || 'לא ידוע', notes:'🗣 ' + v.text, vdi:v.vdi, depth:v.depth, profileId:pr?.id || null, profileName:pr?.name || ''};
    await put('finds', o); D.finds.push(o); if (tone) await rawPut('audio', {id:o.id, blob:tone});
    closeSheet(); drawMap(); renderAll(); updHud(); checkBadges();
    toast(`✔ נרשם: ${v.cat}${v.vdi != null ? ' · VDI ' + v.vdi : ''}${v.depth != null ? ' · ' + v.depth + ' ס״מ' : ''}`, 6000, {label:'בטל', fn:() => undoDig(o)}); return;
  }
  closeSheet(); findForm(null, {vdi:v.vdi, depth:v.depth, cat:v.cat === 'אחר' ? 'מטבע' : v.cat, notes:'🗣 ' + v.text, audio:tone || null});
}

/* signal tone recording */
async function recordTone(sec = 4) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('הדפדפן לא תומך בהקלטה');
  const st = await navigator.mediaDevices.getUserMedia({audio:true}), mr = new MediaRecorder(st), ch = [];
  mr.ondataavailable = e => e.data.size && ch.push(e.data);
  const done = new Promise(r => mr.onstop = () => { st.getTracks().forEach(t => t.stop()); r(new Blob(ch, {type:mr.mimeType || 'audio/webm'})); });
  mr.start(); setTimeout(() => mr.state !== 'inactive' && mr.stop(), sec * 1000); return done;
}
const getAudio = id => tx('audio', 'readonly', st => st.get(id));
async function playTone(id) { const a = await getAudio(id); if (!a) return toast('אין הקלטה'); const u = URL.createObjectURL(a.blob), au = new Audio(u); au.onended = () => URL.revokeObjectURL(u); au.play().catch(() => toast('הניגון נכשל')); }

/* exports */
const xmlEsc = s => String(s ?? '').replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
function kml() {
  const pm = (name, desc, style, geom) => `<Placemark><name>${xmlEsc(name)}</name><description>${xmlEsc(desc)}</description><styleUrl>#${style}</styleUrl>${geom}</Placemark>`;
  const pt = (lat, lng) => `<Point><coordinates>${lng},${lat}</coordinates></Point>`;
  const circle = z => { const c = []; for (let k = 0; k <= 36; k++) { const a = k * 10 * Math.PI / 180; c.push(`${z.lng + z.radius * Math.sin(a) / (111320 * Math.cos(z.lat * Math.PI / 180))},${z.lat + z.radius * Math.cos(a) / 110540}`); } return `<Polygon><outerBoundaryIs><LinearRing><coordinates>${c.join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>`; };
  const site = id => D.sites.find(s => s.id === id)?.name || '';
  return T(`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>ILDetect</name>
<Style id="site"><IconStyle><color>ff3a4d1f</color></IconStyle></Style><Style id="poi"><IconStyle><color>ffde862e</color></IconStyle></Style><Style id="find"><IconStyle><color>ff2b82d9</color></IconStyle></Style><Style id="junk"><IconStyle><color>ff8d8c7f</color><scale>0.6</scale></IconStyle></Style>
<Style id="zone"><LineStyle><color>ff2b39c0</color><width>2</width></LineStyle><PolyStyle><color>402b39c0</color></PolyStyle></Style><Style id="area"><LineStyle><color>ffde862e</color><width>2</width></LineStyle><PolyStyle><color>20de862e</color></PolyStyle></Style><Style id="trk"><LineStyle><color>ff2b82d9</color><width>3</width></LineStyle></Style>
<Folder><name>אתרים</name>${D.sites.map(s => pm(s.name, s.notes || '', 'site', pt(s.lat, s.lng))).join('')}</Folder>
<Folder><name>נקודות עניין</name>${D.pois.map(p => p.poly ? pm(p.name, p.notes || '', 'area', `<Polygon><outerBoundaryIs><LinearRing><coordinates>${p.poly.concat([p.poly[0]]).map(q => q[1] + ',' + q[0]).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>`) : pm(p.name, `${p.type}${p.notes ? ' · ' + p.notes : ''}`, 'poi', pt(p.lat, p.lng))).join('')}</Folder>
<Folder><name>ממצאים</name>${D.finds.filter(f => !isJunk(f)).map(f => pm(f.title || f.cat, [f.cat, f.metal, f.vdi != null ? 'VDI ' + f.vdi : '', f.depth != null ? f.depth + ' ס״מ' : '', site(f.siteId), fmtDate(f.ts), f.notes].filter(Boolean).join(' · '), 'find', pt(f.lat, f.lng))).join('')}</Folder>
<Folder><name>פסולת ואותות שווא</name><visibility>0</visibility>${D.finds.filter(isJunk).map(f => pm(f.cat, [f.vdi != null ? 'VDI ' + f.vdi : '', fmtDate(f.ts)].filter(Boolean).join(' · '), 'junk', pt(f.lat, f.lng))).join('')}</Folder>
<Folder><name>אזורים אסורים</name>${D.zones.map(z => pm('⛔ ' + z.name, `${z.radius} מ׳${z.notes ? ' · ' + z.notes : ''}`, 'zone', circle(z))).join('')}</Folder>
<Folder><name>מסלולים</name>${D.tracks.filter(t => t.points?.length > 1).map(t => pm(fmtDate(t.start) + (site(t.siteId) ? ' · ' + site(t.siteId) : ''), `${fmtKm(t.distance)} · ${fmtDur(t.end - t.start)}`, 'trk', `<LineString><tessellate>1</tessellate><coordinates>${t.points.map(q => q[1] + ',' + q[0]).join(' ')}</coordinates></LineString>`)).join('')}</Folder>
</Document></kml>`);
}
function csv() {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && isNaN(+s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['תאריך','שם','קטגוריה','מתכת','VDI','עומק (ס״מ)','אתר','קו רוחב','קו אורך','סטטוס','תקופה','שווי (₪)','מיקום אחסון','גלאי','הערות'];
  const rows = [...D.finds].sort((a, b) => a.ts - b.ts).map(f => [new Date(f.ts).toLocaleString(LOC), f.title, f.cat, f.metal, f.vdi, f.depth, D.sites.find(s => s.id === f.siteId)?.name, f.lat?.toFixed(6), f.lng?.toFixed(6), f.status, f.era, f.value, f.storage, f.profileName, f.notes]);
  return '﻿' + [head.map(T), ...rows].map(r => r.map(q).join(',')).join('\r\n');
}
function allGpx() {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="ILDetect" xmlns="http://www.topografix.com/GPX/1/1">` +
    D.finds.filter(f => !isJunk(f)).map(f => `<wpt lat="${f.lat}" lon="${f.lng}"><time>${new Date(f.ts).toISOString()}</time><name>${xmlEsc(f.title || f.cat)}</name></wpt>`).join('') +
    D.tracks.filter(t => t.points?.length > 1).map(t => `<trk><name>${xmlEsc(fmtDate(t.start))}</name><trkseg>${t.points.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('')}</trkseg></trk>`).join('') + '</gpx>';
}
function exportHtml() { return `<h2 class="sec">ייצוא וגיבוי</h2><div class="card"><p style="margin-top:0">פתיחה ב־Google Earth, באקסל או בכל אפליקציית ניווט.</p><div class="row">
  <button id="xKml">🌍 Google Earth (KML)</button><button id="xGpx">🧭 GPX</button><button id="xCsv">📄 ממצאים לאקסל (CSV)</button><button class="acc" id="xBak">💾 גיבוי מלא</button><button id="xImp2">ייבוא גיבוי</button></div>
  <p class="muted">הגיבוי המלא כולל תמונות, היתרים, פרופילי גלאי ורשימת ציוד. לשמור אותו מחוץ לטלפון (בדרייב או במייל לעצמכם).</p></div>`; }
function bindExport() {
  if (!Q('#xKml')) return; const day = new Date().toISOString().slice(0, 10);
  Q('#xKml').onclick = () => shareFile(new Blob([kml()], {type:'application/vnd.google-earth.kml+xml'}), `ILDetect-${day}.kml`);
  Q('#xGpx').onclick = () => shareFile(new Blob([allGpx()], {type:'application/gpx+xml'}), `ILDetect-${day}.gpx`);
  Q('#xCsv').onclick = () => shareFile(new Blob([csv()], {type:'text/csv'}), `ILDetect-finds-${day}.csv`);
  Q('#xBak').onclick = () => exportAll(false); Q('#xImp2').onclick = () => Q('#importFile').click();
}

/* nature-keeper counter */
const JUNK_G = 20;
function junkHtml() { const n = D.finds.filter(f => f.cat === JUNK).length, kg = n * JUNK_G / 1000;
  return `<div class="card" style="border-color:#27ae60"><b>♻ ניקיתם את הטבע</b><div class="big" style="margin-top:4px">${n} פריטים</div><div class="muted">≈ ${kg < 1 ? Math.round(kg * 1000) + ' גרם' : kg.toFixed(1) + ' ק״ג'} של ברזל, פחיות ופסולת מתכת (הערכה של כ־${JUNK_G} גרם לפריט)</div>${n < 100 ? `<div class="bar"><span style="inset-inline-start:0;width:${n}%;background:#27ae60"></span></div><div class="muted">עוד ${100 - n} לגביע "שומר טבע"</div>` : ''}</div>`; }

/* group outings & lost items */
const lostLayer = L.layerGroup().addTo(map);
let extraCache = {}, grTab = 'finds';
async function loadExtras(gid, force) {
  if (!force && extraCache[gid] && Date.now() - extraCache[gid].at < 60000) return extraCache[gid];
  const {data:items0, error} = await sb.from('shared').select('*').eq('group_id', gid).in('kind', ['event', 'lost']).order('created_at', {ascending:false}).limit(60);
  if (error) throw error; const items = items0 || [];
  const ids = items.filter(i => i.kind === 'event').map(i => i.id);
  const {data:rs} = ids.length ? await sb.from('rsvps').select('*').in('shared_id', ids) : {data:[]};
  const okLL = d => d && Number.isFinite(+d.lat) && Number.isFinite(+d.lng) && Math.abs(+d.lat) <= 90 && Math.abs(+d.lng) <= 180;
  const clean = items.filter(i => okLL(i.data)).map(i => ({...i, data:{...i.data, lat:+i.data.lat, lng:+i.data.lng, radius:Math.min(2000, Math.max(5, parseInt(i.data.radius) || 30)), found:i.data.found === true}}));
  extraCache[gid] = {at:Date.now(), items:clean, rs:rs || []}; drawLost(extraCache[gid]); return extraCache[gid];
}
function drawLost(X) {
  lostLayer.clearLayers();
  for (const i of X.items.filter(i => i.kind === 'lost' && !i.data?.found)) { const d = i.data;
    L.circle([d.lat, d.lng], {radius:d.radius || 30, color:'#8e44ad', weight:2, fillOpacity:.12}).bindPopup(`<b>🔎 אבד: ${esc(d.what)}</b><br>${esc(d.by || '')} · ${esc(d.when || '')}<br>${esc(d.notes || '')}`).addTo(lostLayer); }
}
const evWhen = d => isNaN(new Date(d.when)) ? 'מועד לא ידוע' : new Date(d.when).toLocaleString(LOC, {weekday:'long', day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'});
function evText(d) { return `🔎 יציאה לגלאי: ${d.title}\n📅 ${evWhen(d)}\n📍 ${d.site || ''}${d.meet ? '\n🤝 מפגש: ' + d.meet : ''}${d.notes ? '\n' + d.notes : ''}\n\nניווט בווייז: ${waze(d.lat, d.lng)}\nאשרו הגעה באפליקציה, בלשונית "קבוצה" ב־ILDetect`; }
async function renderExtras(g) {
  const box = Q('#grExtra'); if (!box) return; let X;
  try { X = await loadExtras(g.id); } catch (e) { box.innerHTML = `<div class="card muted">יציאות ואבדות לא נטענו: ${esc(e.message || e)}</div>`; return; }
  if (activeGroup !== g.id || !Q('#grExtra')) return;
  const evs = X.items.filter(i => i.kind === 'event' && new Date(i.data?.when).getTime() > Date.now() - 12 * 3600000).sort((a, b) => new Date(a.data.when) - new Date(b.data.when));
  const lost = X.items.filter(i => i.kind === 'lost');
  const evCard = i => { const d = i.data, rs = X.rs.filter(r => r.shared_id === i.id), mine = rs.find(r => r.user_id === me.id);
    const by = s => rs.filter(r => r.status === s), seats = by('car').reduce((a, r) => a + (r.seats || 0), 0), need = by('ride').length;
    const names = s => by(s).map(r => esc(r.display_name || 'חבר')).join(', ');
    return `<div class="card" style="border-color:var(--green)"><b>📅 ${esc(d.title)}</b><div class="muted">${esc(evWhen(d))} · ${esc(d.site || '')}${d.meet ? ' · מפגש: ' + esc(d.meet) : ''} · ${esc(d.by || '')}</div>${d.notes ? `<div>${esc(d.notes)}</div>` : ''}
      <div class="chips" style="margin-top:8px">${[['yes','✅ מגיע'],['car','🚗 מגיע עם רכב'],['ride','🙋 צריך טרמפ'],['no','❌ לא']].map(([k, t]) => `<button data-rv="${esc(i.id)}" data-st="${k}" class="${mine?.status === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="muted" style="margin-top:6px">מגיעים: ${by('yes').length + by('car').length + by('ride').length}${by('yes').length ? ` (${names('yes')})` : ''}${by('car').length ? ` · 🚗 ${names('car')} · ${seats} מקומות פנויים` : ''}${need ? ` · 🙋 צריכים טרמפ: ${names('ride')}` : ''}${need > seats ? ' · <b style="color:var(--red)">חסרים מקומות</b>' : ''}</div>
      <div class="row" style="margin-top:8px"><a href="${waze(d.lat, d.lng)}" target="_blank" rel="noopener"><button class="acc">ווייז</button></a><button data-evs="${esc(i.id)}">📲 הודעת ווטסאפ</button><button data-evm="${esc(i.id)}">במפה</button>${i.owner === me.id ? `<button data-xdel="${esc(i.id)}">בטל</button>` : ''}</div></div>`; };
  const lostCard = i => { const d = i.data;
    return `<div class="card" style="border-color:#8e44ad${d.found ? ';opacity:.6' : ''}"><b>${d.found ? '✅ נמצא' : '🔎 אבד'}: ${esc(d.what)}</b><div class="muted">${esc(d.by || '')} · ${esc(d.when || '')} · רדיוס ${d.radius || 30} מ׳</div>${d.notes ? `<div>${esc(d.notes)}</div>` : ''}${d.contact && !d.found ? `<div>📞 ${esc(d.contact)}</div>` : ''}
      <div class="row" style="margin-top:8px"><button data-lm="${esc(i.id)}">במפה</button><button data-ln="${esc(i.id)}">🧭 נווט</button><a href="${waze(d.lat, d.lng)}" target="_blank" rel="noopener"><button class="acc">ווייז</button></a>${i.owner === me.id ? `${d.found ? '' : `<button data-lf="${esc(i.id)}">✅ נמצא</button>`}<button data-xdel="${esc(i.id)}">מחק</button>` : ''}</div></div>`; };
  const openLost = lost.filter(i => !i.data?.found), tb = Q('#grTabs');
  if (tb) { tb.querySelector('[data-gt=events]').textContent = `יציאות${evs.length ? ' (' + evs.length + ')' : ''}`; tb.querySelector('[data-gt=lost]').textContent = `אבדות${openLost.length ? ' (' + openLost.length + ')' : ''}`; }
  box.innerHTML = grTab === 'events' ? `<button class="pri" id="evNew" style="width:100%;margin-bottom:10px">📅 יציאה קבוצתית חדשה</button>${evs.map(evCard).join('') || '<div class="card muted">אין יציאות קרובות. פתחו יציאה והחברים יאשרו הגעה.</div>'}`
    : grTab === 'lost' ? `<button class="pri" id="lsNew" style="width:100%;margin-bottom:10px">🔎 אבד לי משהו</button>${openLost.map(lostCard).join('') || '<div class="card muted">אין כרגע בקשות חיפוש פתוחות.</div>'}${lost.some(i => i.data?.found) ? `<details class="card"><summary>נמצאו (${lost.filter(i => i.data?.found).length})</summary>${lost.filter(i => i.data?.found).map(lostCard).join('')}</details>` : ''}`
    : '';
  const find = id => X.items.find(x => x.id === id);
  if (Q('#evNew')) Q('#evNew').onclick = () => eventForm(g); if (Q('#lsNew')) Q('#lsNew').onclick = () => lostForm(g);
  box.querySelectorAll('[data-rv]').forEach(b => b.onclick = async () => {
    const st = b.dataset.st; let seats = null;
    if (st === 'car') { const n = prompt('כמה מקומות פנויים יש ברכב?', '3'); if (n === null) return; seats = Math.max(0, Math.min(8, parseInt(n) || 0)); }
    const {error} = await sb.from('rsvps').upsert({shared_id:b.dataset.rv, status:st, seats, display_name:myName().slice(0, 100), updated_at:new Date().toISOString()}, {onConflict:'shared_id,user_id'});
    if (error) return toast(error.message); await loadExtras(g.id, true); renderExtras(g);
  });
  box.querySelectorAll('[data-evs]').forEach(b => b.onclick = async () => { const t = evText(find(b.dataset.evs).data); if (!(await shareData({text:t}))) copy(t); });
  const toMap = d => { show('map'); map.setView([d.lat, d.lng], 17); };
  box.querySelectorAll('[data-evm],[data-lm]').forEach(b => b.onclick = () => toMap(find(b.dataset.evm || b.dataset.lm).data));
  box.querySelectorAll('[data-ln]').forEach(b => b.onclick = () => { const d = find(b.dataset.ln).data; navTo({name:d.what, lat:d.lat, lng:d.lng}); });
  box.querySelectorAll('[data-lf]').forEach(b => b.onclick = async () => { const it = find(b.dataset.lf); const {error} = await sb.from('shared').update({data:{...it.data, found:true, foundAt:Date.now()}}).eq('id', it.id); if (error) return toast(error.message); toast('🎉 איזה כיף! סומן כנמצא'); await loadExtras(g.id, true); renderExtras(g); });
  box.querySelectorAll('[data-xdel]').forEach(b => b.onclick = async () => { if (!(await ask('למחוק?', 'מחק'))) return; await sb.from('shared').delete().eq('id', b.dataset.xdel); await loadExtras(g.id, true); renderGroup(); });
}
function eventForm(g) {
  const d0 = new Date(Date.now() + 86400000); d0.setHours(7, 30, 0, 0);
  const local = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  openSheet(`<h2>📅 יציאה קבוצתית</h2>
    <label for="evT">כותרת</label><input id="evT" maxlength="80" value="יוצאים לחפש">
    <label for="evW">מתי</label><input id="evW" type="datetime-local" value="${local(d0)}">
    <label for="evS">לאן</label><select id="evS">${siteOptions(false)}</select>
    <label for="evM">נקודת מפגש</label><input id="evM" maxlength="120" placeholder="למשל: החנייה בכניסה ליער">
    <label for="evN">הערות</label><textarea id="evN" rows="2" maxlength="400" placeholder="ציוד, שתייה, מה מחפשים"></textarea>
    <div class="row" style="margin-top:12px"><button class="pri" id="evOk">פרסם בקבוצה</button><button id="evX">ביטול</button></div>`);
  if (D.meta.site) Q('#evS').value = D.meta.site;
  Q('#evX').onclick = closeSheet;
  Q('#evOk').onclick = async () => {
    const s = D.sites.find(x => x.id === Q('#evS').value), w = Q('#evW').value; if (!s) return toast('בחרו מיקום'); if (!w) return toast('בחרו תאריך ושעה');
    const data = {title:Q('#evT').value.trim() || 'יוצאים לחפש', when:new Date(w).toISOString(), site:s.name, lat:s.lat, lng:s.lng, meet:Q('#evM').value.trim(), notes:Q('#evN').value.trim(), by:myName()};
    Q('#evOk').disabled = true; const {data:row, error} = await sb.from('shared').insert({group_id:g.id, kind:'event', data}).select().single(); if (error) { Q('#evOk').disabled = false; return toast(error.message); }
    await sb.from('rsvps').upsert({shared_id:row.id, status:'yes', display_name:myName().slice(0, 100)}, {onConflict:'shared_id,user_id'});
    closeSheet(); toast('📅 היציאה פורסמה'); await loadExtras(g.id, true); renderExtras(g);
    const t = evText(data); if (await ask('לשלוח הזמנה גם בווטסאפ?', 'שלח', 'pri')) { if (!(await shareData({text:t}))) copy(t); }
  };
}
function lostForm(g) {
  const c = map.getCenter(), here = pos && pos.acc < 80;
  openSheet(`<h2>🔎 אבד לי משהו</h2><p class="muted">המודעה תפורסם לחברי הקבוצה, ומי שנמצא באזור יוכל לצאת לחפש עם גלאי.</p>
    <label for="lsW">מה אבד</label><input id="lsW" maxlength="80" placeholder="למשל: טבעת נישואין זהב">
    <label for="lsD">מתי</label><input id="lsD" maxlength="40" placeholder="למשל: אתמול בצהריים">
    <label>איפה</label><div class="chips" id="lsWhere">${here ? '<button data-w="me" class="on">המיקום שלי</button>' : ''}<button data-w="map"${here ? '' : ' class="on"'}>מרכז המפה</button></div>
    <p class="muted">למיקום מדויק: פתחו את המפה, מרכזו אותה על המקום וחזרו לכאן.</p>
    <label for="lsR">רדיוס חיפוש (מ׳)</label><div class="chips" id="lsR">${[10, 30, 100, 300].map(r => `<button data-r="${r}"${r === 30 ? ' class="on"' : ''}>${r}</button>`).join('')}</div>
    <label for="lsC">טלפון ליצירת קשר (לא חובה)</label><input id="lsC" type="tel" maxlength="30"><p class="muted">⚠ המספר יוצג לכל חברי הקבוצה.</p>
    <label for="lsN">פרטים</label><textarea id="lsN" rows="2" maxlength="400" placeholder="חוף, חול רטוב, ליד המציל…"></textarea>
    <div class="row" style="margin-top:12px"><button class="pri" id="lsOk">פרסם</button><button id="lsX">ביטול</button></div>`);
  let where = here ? 'me' : 'map', radius = 30;
  Q('#lsWhere').onclick = e => { const b = e.target.closest('button'); if (!b) return; where = b.dataset.w; Q('#lsWhere').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  Q('#lsR').onclick = e => { const b = e.target.closest('button'); if (!b) return; radius = +b.dataset.r; Q('#lsR').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  Q('#lsX').onclick = closeSheet;
  Q('#lsOk').onclick = async () => {
    const what = Q('#lsW').value.trim(); if (!what) return toast('מה אבד?');
    const ll = where === 'me' && pos ? [pos.lat, pos.lng] : [c.lat, c.lng];
    const data = {what, when:Q('#lsD').value.trim(), lat:ll[0], lng:ll[1], radius, contact:Q('#lsC').value.trim(), notes:Q('#lsN').value.trim(), by:myName(), found:false};
    Q('#lsOk').disabled = true; const {error} = await sb.from('shared').insert({group_id:g.id, kind:'lost', data}); if (error) { Q('#lsOk').disabled = false; return toast(error.message); }
    closeSheet(); toast('🔎 פורסם בקבוצה'); await loadExtras(g.id, true); renderExtras(g);
  };
}

async function shareTrackCov(t) {
  if (!sb || !me || !access.allowed) return; const gid = activeGroup || D.meta.activeGroup || myGroups[0]?.id; if (!gid) return;
  const pts = []; let last = null;
  for (const p of t.points) { if (!last || hav(last, p) >= 4) { pts.push([Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5]); last = p; } }
  const step = Math.ceil(pts.length / 800), thin = pts.filter((_, i) => i % step === 0);
  const site = D.sites.find(s => s.id === t.siteId);
  const {error} = await sb.from('shared').insert({group_id:gid, kind:'track', data:{pts:thin, sweep:profById(t.profileId)?.sweep || 1.2, start:t.start, end:t.end, distance:Math.round(t.distance), site:site?.name || '', by:myName()}});
  if (error) throw error;
}
const fcov = L.layerGroup(); let fcovOn = false, fcovData = null, fcovAt = 0;
async function loadFcov() {
  if (!sb || !me || !access.allowed) { toast('צריך להתחבר ולהיות בקבוצה (מסך "עוד")'); return null; }
  const gid = activeGroup || D.meta.activeGroup || myGroups[0]?.id; if (!gid) { toast('עוד אין לכם קבוצה. צרו קבוצה או הצטרפו לקבוצה במסך "קבוצה".'); return null; }
  if (fcovData && Date.now() - fcovAt < 120000) return fcovData;
  const since = new Date(Date.now() - 90 * 86400000).toISOString();
  const {data, error} = await sb.from('shared').select('owner,created_at,data').eq('group_id', gid).eq('kind', 'track').gte('created_at', since).limit(300);
  if (error) { toast(error.message); return null; }
  fcovData = (data || []).filter(r => r.owner !== me.id && Array.isArray(r.data?.pts)); fcovAt = Date.now(); return fcovData;
}
function drawFcov() {
  fcov.clearLayers(); if (!fcovOn || !fcovData) return;
  for (const r of fcovData) { const pts = r.data.pts.filter(p => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])); if (pts.length < 2) continue;
    const w = Math.max(3, (+r.data.sweep || 1.2) / mpp());
    L.polyline(pts, {color:'#8e44ad', weight:w, opacity:.3, lineCap:'round', lineJoin:'round'}).bindPopup(`<b>${esc(r.data.by || 'חבר')}</b><br>${esc(r.data.site || '')} · ${fmtDate(+r.data.start || Date.parse(r.created_at))}`).addTo(fcov); }
}
map.on('zoomend', () => { if (fcovOn) drawFcov(); });
Q('#bFcov').onclick = async () => {
  if (fcovOn) { fcovOn = false; fcov.remove(); Q('#bFcov').classList.remove('on'); return; }
  const d = await loadFcov(); if (!d) return;
  fcovOn = true; fcov.addTo(map); Q('#bFcov').classList.add('on'); drawFcov();
  toast(d.length ? `🟣 ${d.length} מסלולים של חברים מ־90 הימים האחרונים` : 'עוד אין מסלולים משותפים מחברים', 3500);
};
const lp = Q('#layerPanel');
function updLayersBtn() { Q('#bLayers').classList.toggle('has', !!lp.querySelector('button.on')); }
function closeLp() { lp.hidden = true; Q('#bLayers').classList.remove('on'); Q('#bLayers').setAttribute('aria-expanded', 'false'); updLayersBtn(); }
Q('#bLayers').onclick = () => { if (!lp.hidden) return closeLp(); lp.hidden = false; Q('#bLayers').classList.add('on'); Q('#bLayers').setAttribute('aria-expanded', 'true'); };
lp.addEventListener('click', e => { if (e.target.closest('#bArea,#bGov')) closeLp(); setTimeout(updLayersBtn, 60); });
map.on('click movestart', () => { if (!lp.hidden) closeLp(); });
new MutationObserver(updLayersBtn).observe(lp, {subtree:true, attributes:true, attributeFilter:['class']});
