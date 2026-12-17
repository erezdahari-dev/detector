// ILDetect · 05-cloud
/* ---------- cloud sync & groups (Supabase) ---------- */
let sb = null, me = null, myGroups = [], syncing = false, flushTimer = null, access = {allowed:false, admin:false, checked:false}, allowList = [], requests = [], myRequest = null, myGroupReqs = [], ownerReqs = [];
const sbCfg = () => window.APP_CONFIG || {};
function queueSync(store, id) {
  if (!sb) return;
  const ob = D.meta.outbox || [];
  if (!ob.some(x => x.s === store && x.id === id)) ob.push({s:store, id});
  setMeta('outbox', ob);
  clearTimeout(flushTimer); flushTimer = setTimeout(flush, 1500);
}
const plain = o => { const c = {...o}; delete c.photo; return c; };
async function flush() {
  if (!sb || !me || !access.allowed || syncing || !navigator.onLine) return;
  syncing = true;
  try {
    let ob = [...(D.meta.outbox || [])];
    for (const e of ob) {
      const o = D[e.s].find(x => x.id === e.id);
      let row;
      if (!o) { row = {store:e.s, id:e.id, data:{}, deleted:true, updated:Date.now()}; if (e.s === 'finds' || e.s === 'permits') { try { await sb.storage.from('photos').remove([e.s === 'finds' ? `${me.id}/${e.id}.jpg` : `${me.id}/permit-${e.id}.jpg`]); } catch {} } }
      else {
        if ((e.s === 'finds' || e.s === 'permits') && o.photo && !o.photo_path) {
          const path = e.s === 'finds' ? `${me.id}/${o.id}.jpg` : `${me.id}/permit-${o.id}.jpg`;
          const {error} = await sb.storage.from('photos').upload(path, o.photo, {upsert:true, contentType:'image/jpeg'});
          if (error) throw error;
          o.photo_path = path; await rawPut(e.s, o);
        }
        row = {store:e.s, id:o.id, data:plain(o), photo_path:o.photo_path || null, deleted:false, updated:o.updated || Date.now()};
      }
      const {error} = await sb.from('items').upsert(row);
      if (error) throw error;
      ob = (D.meta.outbox || []).filter(x => !(x.s === e.s && x.id === e.id));
      await setMeta('outbox', ob);
    }
    await setMeta('lastSync', Date.now());
  } catch (err) { console.warn('sync', err); }
  finally { syncing = false; }
}
const sameSpot = (a, b) => a.name === b.name && Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lng - b.lng) < 1e-5;
async function pull() {
  let from = 0, rows = [];
  for (;;) { const {data, error} = await sb.from('items').select('*').range(from, from + 499); if (error) throw error; rows = rows.concat(data); if (data.length < 500) break; from += 500; }
  const seen = new Set(rows.map(r => r.store + ':' + r.id));
  for (const r of rows) {
    const list = D[r.store], local = list.find(x => x.id === r.id);
    if (r.deleted) { if (local && (local.updated || 0) <= r.updated) { await rawDel(r.store, r.id); D[r.store] = list.filter(x => x.id !== r.id); } continue; }
    if (local && (local.updated || 0) >= r.updated) continue;
    if (!local && r.store !== 'finds' && r.store !== 'tracks' && list.some(x => sameSpot(x, r.data))) continue;
    const o = {...r.data, photo_path:r.photo_path || undefined, updated:r.updated};
    if (r.store === 'finds' || r.store === 'permits') { if (local?.photo) o.photo = local.photo; else if (r.photo_path) { const {data} = await sb.storage.from('photos').download(r.photo_path); if (data) o.photo = data; } urls.delete(o.id); }
    await rawPut(r.store, o); D[r.store] = list.filter(x => x.id !== o.id).concat(o);
  }
  for (const s of SYNCED) for (const o of D[s]) if (!seen.has(s + ':' + o.id)) queueSync(s, o.id);
}
async function checkAccess() {
  if (!sb || !me) { access = {allowed:false, admin:false, checked:false}; return; }
  const [a, b] = await Promise.all([sb.rpc('is_allowed'), sb.rpc('is_admin')]);
  if (a.error) throw a.error;
  access = {allowed:!!a.data, admin:!!b.data, checked:true};
  if (access.admin) {
    const [{data:al}, {data:rq}] = await Promise.all([sb.from('allowed_users').select('email,is_admin,added_at').order('added_at'), sb.from('access_requests').select('*').order('created_at')]);
    allowList = al || []; const before = requests.length; requests = rq || [];
    if (requests.length && requests.length !== before) toast(`🔔 ${requests.length} בקשות הצטרפות ממתינות (לשונית "קבוצה")`, 3500);
  }
  if (!access.allowed) { const {data} = await sb.from('access_requests').select('*').eq('user_id', me.id).maybeSingle(); myRequest = data || null; }
  await loadGroupReqs();
  tryPendingJoin();
}
/* invite links: ?join=CODE */
const APP_URL = new URL('./', location.href).href;
const pendingJoin = () => { try { return localStorage.getItem('pendingJoin'); } catch { return null; } };
const inviteText = g => `הצטרפו לקבוצת "${g.name}" ב־ILDetect 🔎\n${APP_URL}?join=${encodeURIComponent(g.join_code)}\nאם עוד אין לכם גישה, הקישור ישלח בקשה למנהל.`;
async function shareInvite(g) { const t = inviteText(g); if (!(await shareData({text:t}))) copy(t); }
let joinBusy = false;
async function loadGroupReqs() {
  if (!sb || !me) { myGroupReqs = []; ownerReqs = []; return; }
  const {data} = await sb.from('group_requests').select('*').order('created_at');
  const rows = data || [], before = ownerReqs.length;
  myGroupReqs = rows.filter(r => r.user_id === me.id);
  ownerReqs = rows.filter(r => r.user_id !== me.id);
  if (ownerReqs.length > before) toast(`🔔 ${ownerReqs.length} בקשות הצטרפות לקבוצה ממתינות לאישורך (קבוצה ← הקבוצות שלי)`, 5000);
}
async function tryPendingJoin() {
  const code = pendingJoin(); if (!code || joinBusy || !sb || !me) return;
  joinBusy = true;
  try {
    const {data:g, error} = await sb.rpc('join_group', {code});
    try { localStorage.removeItem('pendingJoin'); } catch {}
    if (error) { toast(error.message.includes('invalid') ? 'קוד ההזמנה לא נמצא. בקשו מהחבר קישור חדש.' : 'ההצטרפות לקבוצה לא הצליחה: ' + error.message, 5000); return; }
    await loadGroupReqs().catch(() => {});
    if (myGroupReqs.some(r => r.group_id === g?.id)) toast(`⏳ הבקשה להצטרף ל"${g?.name || 'קבוצה'}" נשלחה למנהל הקבוצה. אחרי האישור תראו את הקבוצה.`, 6000);
    else toast('👥 אתם כבר בקבוצה', 3000);
    await loadGroups().catch(() => {}); renderGroup(true); renderMore();
  } finally { joinBusy = false; }
}
async function approveGroupReq(r) {
  const {error} = await sb.rpc('approve_group_request', {gid:r.group_id, uid:r.user_id});
  if (error) return toast('האישור נכשל: ' + error.message, 5000);
  toast(`✅ ${r.display_name || r.email || 'החבר'} צורף לקבוצה`); await loadGroupReqs(); renderGroup(true);
}
async function rejectGroupReq(r) {
  if (!(await ask(`לדחות את הבקשה של ${r.display_name || r.email || 'החבר'}?`, 'דחה'))) return;
  const {error} = await sb.from('group_requests').delete().eq('group_id', r.group_id).eq('user_id', r.user_id);
  if (error) return toast(error.message);
  await loadGroupReqs(); renderGroup(true);
}
async function cancelMyGroupReq(gid) { await sb.from('group_requests').delete().eq('group_id', gid).eq('user_id', me.id); await loadGroupReqs(); renderGroup(true); renderMore(); }
const pendingCards = () => myGroupReqs.map(r => `<div class="card" style="border-color:var(--acc)"><b>⏳ <span>ממתין לאישור מנהל הקבוצה</span></b><p style="margin:6px 0">${esc(r.group_name || 'קבוצה')}</p><p class="muted" style="margin:0 0 8px">אחרי שהמנהל יאשר, הקבוצה וחבריה יופיעו כאן.</p><div class="row"><button data-grchk="1">בדוק שוב</button><button data-grcancel="${esc(r.group_id)}">בטל בקשה</button></div></div>`).join('');
function bindPending(root) {
  root.querySelectorAll('[data-grchk]').forEach(b => b.onclick = async () => { await fullSync(); await loadGroupReqs(); renderGroup(true); renderMore(); if (!myGroupReqs.length) toast('✅ אושרתם! הקבוצה מוצגת עכשיו'); else toast('עדיין ממתין לאישור'); });
  root.querySelectorAll('[data-grcancel]').forEach(b => b.onclick = () => cancelMyGroupReq(b.dataset.grcancel));
}
async function fullSync(manual) {
  if (!sb || !me) return;
  try { await checkAccess(); } catch (e) { if (manual) toast('בדיקת ההרשאה נכשלה: ' + (e.message || e), 4000); return; }
  if (!access.allowed) { renderMore(); return; }
  try { await flush(); await pull(); await flush(); await loadGroups(); feedCache = {}; renderSites(); drawMap(); renderAll(); if (manual) toast('הסנכרון הושלם'); }
  catch (e) { if (manual) toast('הסנכרון נכשל: ' + (e.message || e), 4000); console.warn(e); }
}
async function loadGroups() { if (!sb || !me) return; const {data} = await sb.from('groups').select('*').order('created_at'); myGroups = data || []; }
async function initSb() {
  const c = sbCfg(); if (!c.supabaseUrl || !c.supabaseAnonKey || !window.supabase) return;
  sb = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {auth:{persistSession:true, detectSessionInUrl:true, flowType:IS_NATIVE ? 'pkce' : 'implicit'}}); // web: the email link signs in whichever browser opens it
  const {data} = await sb.auth.getSession(); me = data.session?.user || null;
  sb.auth.onAuthStateChange((_e, s) => { const was = me?.id; me = s?.user || null; if (!me) access = {allowed:false, admin:false, checked:false}; if (me && me.id !== was) fullSync(); renderMore(); });
  window.addEventListener('online', () => flush());
  if (me) fullSync(); renderMore();
}
const AUTH_BACK = IS_NATIVE ? 'app.ildetect://auth' : location.origin + location.pathname;
/* the invite code rides along in the sign-in link, so it survives a different browser or mail app */
const authBack = () => { const c = pendingJoin(); return !IS_NATIVE && c ? AUTH_BACK + '?join=' + encodeURIComponent(c) : AUTH_BACK; };
async function signIn() {
  if (!IS_NATIVE) return sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:authBack()}});
  // Google does not allow sign-in inside an app's web view: open it in a browser tab that returns to the app.
  const {data, error} = await sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:AUTH_BACK, skipBrowserRedirect:true}});
  if (error || !data?.url) return toast('ההתחברות נכשלה: ' + (error?.message || ''), 4000);
  await window.Capacitor.registerPlugin('Browser').open({url:data.url});
}
async function emailSignIn() {
  const inp = document.querySelector('#v-more #cMail'), email = inp.value.trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('כתובת המייל לא תקינה');
  const b = document.querySelector('#v-more #cMailOk'); b.disabled = true;
  const {error} = await sb.auth.signInWithOtp({email, options:{emailRedirectTo:authBack()}});
  b.disabled = false;
  if (error) return toast('השליחה נכשלה: ' + error.message, 4000);
  openSheet(`<h2>בדקו את המייל 📬</h2><p>שלחנו קישור כניסה אל <b>${esc(email)}</b>. לחצו עליו מהטלפון, והאפליקציה תיפתח מחוברת.</p><p class="muted">לא הגיע? בדקו בתיקיית הספאם. אם הקישור נפתח בדפדפן אחר, פתחו משם את האפליקציה.</p><button id="mX">הבנתי</button>`);
  Q('#mX').onclick = closeSheet;
}
async function signOut() { if (!(await ask('להתנתק? הנתונים יישארו בטלפון.', 'התנתק', 'pri'))) return; if (D.meta.pushOn) await pushDisable(); await sb.auth.signOut(); me = null; myGroups = []; renderMore(); }
const myName = () => me?.user_metadata?.full_name || me?.email || 'חבר';
function pickGroup(title, withHelp) {
  return new Promise(r => {
    if (!myGroups.length) { toast('אין עדיין קבוצות. יוצרים קבוצה במסך "עוד".'); return r(null); }
    openSheet(`<h2>${esc(title)}</h2><label for="gSel">קבוצה</label><select id="gSel">${myGroups.map(g => `<option value="${esc(g.id)}"${g.id === activeGroup ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select>${withHelp ? `<label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:12px 0"><input type="checkbox" id="gHelp" style="width:24px;min-height:24px"${withHelp === 'on' ? ' checked' : ''}> ❓ מבקש עזרה בזיהוי</label>` : ''}<div class="row" style="margin-top:12px"><button class="pri" id="gOk">שתף</button><button id="gNo">ביטול</button></div>`);
    Q('#gOk').onclick = () => { const v = Q('#gSel').value, help = !!Q('#gHelp')?.checked; closeSheet(); r(withHelp ? {gid:v, help} : v); }; Q('#gNo').onclick = () => { closeSheet(); r(null); };
  });
}
async function shareFindToGroup(f, helpDefault) {
  const pick = await pickGroup(helpDefault ? 'בקשת עזרה בזיהוי מהקבוצה' : 'שיתוף הממצא בקבוצה', helpDefault ? 'on' : 'off'); if (!pick) return; const gid = pick.gid;
  try {
    let photo_path = null;
    if (f.photo) { photo_path = `groups/${gid}/${f.id}.jpg`; const {error} = await sb.storage.from('photos').upload(photo_path, f.photo, {upsert:true, contentType:'image/jpeg'}); if (error) throw error; }
    const site = D.sites.find(s => s.id === f.siteId);
    const data = {title:f.title, cat:f.cat, metal:f.metal, vdi:f.vdi, depth:f.depth, ts:f.ts, site:site?.name || '', by:myName(), findId:f.id, help:pick.help, lat:Math.round(f.lat * 1000) / 1000, lng:Math.round(f.lng * 1000) / 1000};
    const {error} = await sb.from('shared').insert({group_id:gid, kind:'find', data, photo_path}); if (error) throw error;
    feedCache = {}; toast(pick.help ? '❓ נשלח לקבוצה. התשובות יופיעו בתגובות.' : 'שותף בקבוצה. המיקום עוגל לכ־100 מטר.');
  } catch (e) { toast('השיתוף נכשל: ' + (e.message || e), 4000); }
}
async function sharePlaces() {
  const gid = await pickGroup('שיתוף האתרים, הנקודות והאזורים האסורים'); if (!gid) return;
  const rows = [...D.sites.map(o => ({kind:'site', o})), ...D.pois.map(o => ({kind:'poi', o})), ...D.zones.map(o => ({kind:'zone', o}))]
    .map(({kind, o}) => ({group_id:gid, kind, data:{...plain(o), by:myName()}}));
  const {error} = await sb.from('shared').insert(rows);
  toast(error ? 'השיתוף נכשל: ' + error.message : `שותפו ${rows.length} פריטים`);
}
async function importPlaces(gid) {
  const {data, error} = await sb.from('shared').select('kind,data').eq('group_id', gid).in('kind', ['site','poi','zone']);
  if (error) return toast('הייבוא נכשל: ' + error.message);
  let n = 0; const map = {site:'sites', poi:'pois', zone:'zones'};
  for (const r of data) { const s = map[r.kind], o = {...r.data}; delete o.by; delete o.updated; if (D[s].some(x => x.id === o.id || sameSpot(x, o))) continue; await put(s, o); D[s].push(o); n++; }
  renderSites(); drawMap(); renderAll(); toast(`יובאו ${n} פריטים חדשים`);
}
async function showGroupFeed(g) {
  openSheet(`<h2>${esc(g.name)}</h2><p class="muted">טוען…</p>`);
  const [{data:items}, {data:members}] = await Promise.all([
    sb.from('shared').select('*').eq('group_id', g.id).eq('kind', 'find').order('created_at', {ascending:false}).limit(100),
    sb.from('group_members').select('display_name').eq('group_id', g.id)]);
  const paths = (items || []).filter(i => i.photo_path).map(i => i.photo_path);
  const signed = {};
  if (paths.length) { const {data} = await sb.storage.from('photos').createSignedUrls(paths, 3600); (data || []).forEach(s => { if (s.signedUrl) signed[s.path] = s.signedUrl; }); }
  const isOwner = g.owner === me.id;
  Q('#sheetBody').innerHTML = `<h2>${esc(g.name)}</h2>
    <p class="muted">חברים: ${(members || []).map(m => esc(m.display_name || 'חבר')).join(', ')}</p>
    ${isOwner ? `<div class="card"><b>קוד הצטרפות:</b> <span id="jc">${esc(g.join_code)}</span><div class="row" style="margin-top:8px"><button id="jcCopy">🔗 שלח הזמנה</button></div><p class="muted">רק מי שיש לו את הקוד יכול להצטרף.</p></div>` : ''}
    <div class="row" style="margin-bottom:10px"><button id="gImp">ייבא אתרים ונקודות</button><button id="gLeave">${isOwner ? 'מחק קבוצה' : 'עזוב קבוצה'}</button><button id="gCl">סגור</button></div>
    ${(items || []).length ? items.map(i => { const d = i.data || {}; const u = i.photo_path && signed[i.photo_path];
      return `<div class="card find">${u ? `<img src="${esc(u)}" alt="">` : '<div class="ph">🪙</div>'}<div><h3>${esc(d.title || d.cat)}</h3><div><span class="chip">${esc(d.cat)}</span>${d.vdi != null ? `<span class="chip">VDI ${esc(d.vdi)}</span>` : ''}</div><div class="muted">${esc(d.by)} · ${d.site ? esc(d.site) + ' · ' : ''}${fmtDate(d.ts)}</div></div></div>`; }).join('') : '<p class="muted">עדיין אין ממצאים משותפים.</p>'}`;
  Q('#gCl').onclick = closeSheet;
  Q('#gImp').onclick = () => importPlaces(g.id);
  if (isOwner) Q('#jcCopy').onclick = () => shareInvite(g);
  Q('#gLeave').onclick = async () => {
    if (!(await ask(isOwner ? 'למחוק את הקבוצה ואת כל מה ששותף בה?' : 'לעזוב את הקבוצה?', isOwner ? 'מחק' : 'עזוב'))) return;
    const {error} = isOwner ? await sb.from('groups').delete().eq('id', g.id) : await sb.from('group_members').delete().eq('group_id', g.id).eq('user_id', me.id);
    if (error) return toast(error.message); await loadGroups(); renderMore();
  };
}
function cloudHtml() {
  if (!sb) return '';
  if (!me) return `<h2 class="sec">חשבון ושיתוף</h2><div class="card"><p style="margin-top:0">התחברו כדי לגבות את הנתונים לענן, לסנכרן בין מכשירים ולשתף ממצאים עם קבוצת חברים.</p><label style="display:flex;gap:10px;align-items:flex-start;color:var(--ink);margin:6px 0 10px"><input type="checkbox" id="cAgree" style="width:24px;min-height:24px;flex:none"${D.meta.consent ? ' checked' : ''}><span>קראתי ואני מסכים/ה ל<a href="terms.html" target="_blank" rel="noopener">תקנון</a> ול<a href="privacy.html" target="_blank" rel="noopener">מדיניות הפרטיות</a>, כולל שמירת המידע שלי בשרת בגרמניה.</span></label><label for="cMail">כניסה עם מייל (בלי סיסמה)</label><div class="row"><input id="cMail" type="email" inputmode="email" autocomplete="email" placeholder="name@gmail.com" style="flex:1"><button class="pri" id="cMailOk">שלח לי מייל</button></div>${sbCfg().googleLogin ? '<button id="cIn" style="margin-top:8px">התחברות עם Google</button>' : ''}<p class="muted">הנתונים נשמרים בשרת באירופה. כל משתמש רואה רק את הנתונים שלו ואת מה שחברים שיתפו בקבוצה משותפת.</p></div>`;
  if (access.checked && !access.allowed && myGroupReqs.length) return `<h2 class="sec">חשבון ושיתוף</h2><div class="card"><b>${esc(me.email || myName())}</b></div>${pendingCards()}<div class="row"><button id="cOut">התנתק</button></div>`;
  if (access.checked && !access.allowed) return `<h2 class="sec">חשבון ושיתוף</h2><div class="card"><b>${esc(me.email || myName())}</b><p>החשבון הזה עוד לא מאושר לגיבוי ולשיתוף.</p>${myRequest ? `<p>✅ בקשת ההצטרפות נשלחה ב־${fmtDate(new Date(myRequest.created_at).getTime())} וממתינה לאישור המנהל.</p><div class="row"><button id="cRe">בדוק שוב</button><button id="rqCancel">בטל בקשה</button><button id="cOut">התנתק</button></div>` : `<label for="rqMsg">בקשת הצטרפות (מי אתם, מי הזמין אתכם)</label><textarea id="rqMsg" rows="2" maxlength="300" placeholder="למשל: אני יוסי, חבר של ערז מהשרון">${pendingJoin() ? esc(`הגעתי מקישור הזמנה לקבוצה (קוד ${pendingJoin()})`) : ''}</textarea><div class="row" style="margin-top:8px"><button class="pri" id="rqSend">בקש להצטרף</button><button id="cRe">בדוק שוב</button><button id="cOut">התנתק</button></div>`}<p class="muted">בינתיים האפליקציה עובדת כרגיל, והנתונים נשמרים בטלפון.</p></div>`;
  const pend = (D.meta.outbox || []).length;
  const adminHtml = access.admin ? `<div class="card"${requests.length ? ' style="border-color:var(--acc)"' : ''}><b>🛠 <span>ניהול משתמשים וקבוצות</span></b>${requests.length ? ` <span class="chip old">${requests.length} <span>ממתינים</span></span>` : ''}<p class="muted" style="margin:6px 0">אישור חברים, צירוף לקבוצה והסרה.</p><button class="pri" id="admGo">🛠 ניהול משתמשים</button></div>` : '';
  return `<h2 class="sec">חשבון ושיתוף</h2><div class="card"><b>${esc(myName())}</b><div class="muted">${D.meta.lastSync ? 'סונכרן לאחרונה: ' + fmtDate(D.meta.lastSync) : 'עוד לא סונכרן'}${pend ? ` · ${pend} ממתינים לשליחה` : ''}</div>
    <div class="row" style="margin-top:8px"><button id="cSync">סנכרן עכשיו</button><button id="cOut">התנתק</button></div><details style="margin-top:10px"><summary class="muted">מחיקת החשבון</summary><p class="muted">מוחק מהשרת את החשבון, הגיבוי, התמונות ומה ששיתפתם בקבוצות. קבוצה שפתחתם עוברת לחבר אחר בקבוצה.</p><button id="cDel" style="color:var(--red);border-color:var(--red)">🗑 מחק את החשבון שלי</button></details></div>
    <p class="muted">קבוצות, ממצאים משותפים ותגובות — בלשונית "קבוצה".</p>` + adminHtml;
}
function bindCloud() {
  if (!sb) return;
  const q = s => document.querySelector('#v-more ' + s);
  if (!me) { const agreed = async () => { if (!q('#cAgree').checked) { toast('צריך לאשר את התקנון ואת מדיניות הפרטיות', 3500); return false; } await setMeta('consent', {v:1, ts:Date.now()}); return true; };
    if (q('#cIn')) q('#cIn').onclick = async () => { if (await agreed()) signIn(); }; q('#cMailOk').onclick = async () => { if (await agreed()) emailSignIn(); }; return; }
  if (access.checked && !access.allowed) {
    q('#cOut').onclick = signOut; bindPending(Q('#v-more'));
    if (!q('#cRe')) return;
    q('#cRe').onclick = () => fullSync(true);
    if (q('#rqSend')) q('#rqSend').onclick = async () => { const {error} = await sb.from('access_requests').insert({email:(me.email || '').toLowerCase(), display_name:myName().slice(0, 100), message:q('#rqMsg').value.trim().slice(0, 300) || null}); if (error) return toast(error.code === '23505' ? 'כבר נשלחה בקשה מהמייל הזה' : 'השליחה נכשלה: ' + error.message, 4000); await checkAccess(); renderMore(); toast('הבקשה נשלחה למנהל'); };
    if (q('#rqCancel')) q('#rqCancel').onclick = async () => { await sb.from('access_requests').delete().eq('user_id', me.id); await checkAccess(); renderMore(); };
    return;
  }
  document.querySelectorAll('#v-more button[data-ok]').forEach(b => b.onclick = async () => { const email = b.dataset.ok; const {error} = await sb.from('allowed_users').insert({email}); if (error && error.code !== '23505') return toast(error.message); await sb.from('access_requests').delete().eq('email', email); await checkAccess(); renderMore(); toast(`${email} אושר`); });
  document.querySelectorAll('#v-more button[data-no]').forEach(b => b.onclick = async () => { if (!(await ask(`לדחות את הבקשה של ${b.dataset.no}?`, 'דחה'))) return; await sb.from('access_requests').delete().eq('email', b.dataset.no); await checkAccess(); renderMore(); });
  const al = q('#alOk');
  if (al) {
    al.onclick = async () => { const email = q('#alMail').value.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('כתובת המייל לא תקינה'); const {error} = await sb.from('allowed_users').insert({email}); if (error) return toast(error.code === '23505' ? 'המייל כבר ברשימה' : error.message); await checkAccess(); renderMore(); toast('נוסף. עכשיו אפשר לשלוח לו הזמנה לקבוצה.'); };
    document.querySelectorAll('#v-more button[data-rm]').forEach(b => b.onclick = async () => { if (!(await ask(`להסיר את ${b.dataset.rm}?`, 'הסר'))) return; const {error} = await sb.from('allowed_users').delete().eq('email', b.dataset.rm); if (error) return toast(error.message); await checkAccess(); renderMore(); });
  }
  if (q('#admGo')) q('#admGo').onclick = () => openScreen('users');
  q('#cSync').onclick = () => fullSync(true);
  q('#cOut').onclick = signOut;
  if (q('#cDel')) q('#cDel').onclick = deleteAccount;
  if (q('#ngOk')) q('#ngOk').onclick = async () => { const name = q('#ngName').value.trim(); if (!name) return toast('צריך שם לקבוצה'); const {error} = await sb.from('groups').insert({name}); if (error) return toast(error.message); await loadGroups(); renderMore(); toast('הקבוצה נוצרה. פתחו אותה כדי לקבל קוד הזמנה.'); };
  if (q('#jgOk')) q('#jgOk').onclick = async () => { const code = q('#jgCode').value.trim(); if (!code) return toast('צריך קוד'); const {data, error} = await sb.rpc('join_group', {code}); if (error) return toast(error.message.includes('invalid') ? 'הקוד לא נמצא' : error.message); await loadGroupReqs(); await loadGroups(); renderMore(); renderGroup(true); toast(myGroupReqs.some(r => r.group_id === data?.id) ? '⏳ הבקשה נשלחה למנהל הקבוצה. אחרי האישור תראו את הקבוצה.' : '👥 אתם כבר בקבוצה', 5000); };
  const sp = q('#shPl'); if (sp) sp.onclick = sharePlaces;
}

/* ---------- GovMap antiquities ---------- */
const CFG = window.APP_CONFIG || {};
const ITM = '+proj=tmerc +lat_0=31.7343936111111 +lon_0=35.2045169444444 +k=1.0000067 +x_0=219529.584 +y_0=626907.39 +ellps=GRS80 +towgs84=-24.0024,-17.1032,-17.8444,-0.33077,-1.85269,1.66969,5.4248 +units=m +no_defs';
const toItm = (lat, lng) => { const [x, y] = proj4('EPSG:4326', ITM, [lng, lat]); return {x, y}; };
const govLink = () => 'https://www.govmap.gov.il/?lay=' + encodeURIComponent(CFG.antiquitiesLayer || '246737');
let gmState = 'none', gmLoading = null, antiHit = false, antiName = '', gmFail = 0;
const LIBS = {proj:['https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.9.0/proj4.js', () => window.proj4], heat:['https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js', () => window.L && L.heatLayer], guides:['guides.js', () => window.GUIDES]}, libP = {};
const ensureLib = k => LIBS[k][1]() ? Promise.resolve() : (libP[k] ||= loadScript(LIBS[k][0]).catch(e => { delete libP[k]; throw e; }));
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('טעינה נכשלה: ' + src)); document.head.append(s); });
function loadGov() {
  if (!CFG.govmapToken) return Promise.reject(new Error('אין עדיין מפתח GovMap'));
  if (gmLoading) return gmLoading;
  gmLoading = (async () => {
    if (!window.jQuery) await loadScript('https://code.jquery.com/jquery-3.7.1.min.js');
    await loadScript('https://www.govmap.gov.il/govmap/api/govmap.api.js'); await ensureLib('proj');
    const c = pos ? toItm(pos.lat, pos.lng) : toItm(map.getCenter().lat, map.getCenter().lng);
    const L1 = String(CFG.antiquitiesLayer);
    // visibleLayers: the antiquities layer is shown as soon as the map opens (without it the layer is listed but off)
    govmap.createMap('gm', {token:CFG.govmapToken, layers:[L1], visibleLayers:[L1], showXY:false, identifyOnClick:true, isEmbeddedToggle:false, background:'1', layersMode:1, zoomButtons:true, center:c, level:9});
    setTimeout(() => { try { govmap.setVisibleLayers([L1], []); } catch {} }, 2500);
    gmState = 'ready';
  })().catch(e => { gmLoading = null; gmState = 'error'; throw e; });
  return gmLoading;
}
Q('#bGov').onclick = async () => {
  if (!CFG.govmapToken) {
    openSheet(`<h2>אתרי עתיקות</h2><p>החיבור ל־GovMap יופעל אחרי שתוסיפו מפתח לקובץ <b>config.js</b> במאגר.</p><p class="muted">בינתיים אפשר לפתוח את שכבת העתיקות ישירות ב־GovMap ולבדוק את האזור.</p><div class="row"><a href="${govLink()}" target="_blank" rel="noopener"><button class="acc">פתח ב־GovMap</button></a><button id="gX">סגור</button></div>`);
    Q('#gX').onclick = closeSheet; return;
  }
  Q('#gmWrap').classList.remove('bg'); Q('#gmWrap').classList.add('on'); Q('#gmMsg').textContent = 'טוען את GovMap…';
  try { await loadGov(); Q('#gmMsg').textContent = 'אתרי עתיקות מוכרזים (GovMap)'; { const ctr = map.getCenter(), c = toItm(ctr.lat, ctr.lng); try { govmap.zoomToXY({x:c.x, y:c.y, level:Math.max(4, Math.min(10, map.getZoom() - 6)), marker:false}); } catch {} } }
  catch (e) { Q('#gmMsg').textContent = 'GovMap לא נטען: ' + e.message; }
};
Q('#gmClose').onclick = () => { Q('#gmWrap').classList.remove('on'); if (gmState === 'ready') Q('#gmWrap').classList.add('bg'); };
/* Diagnostics for the antiquities check: ?gmtest=lat,lng shows GovMap's raw answer for that point. */
async function gmTest(lat, lng, r) {
  try {
    if (!Q('#gmWrap').classList.contains('on')) Q('#gmWrap').classList.add('bg'); await loadGov(); await new Promise(r => setTimeout(r, 4000)); const c = toItm(lat, lng);
    const out = {};
    const tmo = p => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout 15s')), 15000))]);
    for (const [k, f] of [['getLayerData', () => govmap.getLayerData({LayerName:String(CFG.antiquitiesLayer), Point:{x:c.x, y:c.y}, Radius:r || 15})]]) {
      try { out[k] = await tmo(f()); } catch (e) { out[k] = 'ERR ' + (e && e.message || e); }
    }
    openSheet(`<h2>GovMap test</h2><p>${lat}, ${lng} → ${Math.round(c.x)}, ${Math.round(c.y)}</p><pre id="gmOut" style="white-space:pre-wrap;font-size:11px;direction:ltr;text-align:left;max-height:60vh;overflow:auto" data-notr></pre>`);
    Q('#gmOut').textContent = JSON.stringify(out, null, 1).slice(0, 20000);
  } catch (e) { toast('gmtest: ' + e.message, 6000); }
}
const gmTimeout = p => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('GovMap timeout')), 15000))]);
const gmField = (f, name) => { const x = (f && f.Fields || []).find(y => y.FieldName === name); return x ? String(x.Value ?? '') : ''; };
let lastAntiCheck = 0;
async function checkAntiquities() {
  if (!CFG.govmapToken || !pos || pos.acc > 60 || Date.now() - lastAntiCheck < 30000) return;
  lastAntiCheck = Date.now();
  try {
    if (!Q('#gmWrap').classList.contains('on')) Q('#gmWrap').classList.add('bg');
    await loadGov();
    const c = toItm(pos.lat, pos.lng);
    const r = await gmTimeout(govmap.getLayerData({LayerName:String(CFG.antiquitiesLayer), Point:{x:c.x, y:c.y}, Radius:15}));
    // GovMap answers {data:null, message:'אין תוצאות'} outside a site, and {data:[{Fields:[…]}]} inside one
    const list = r && Array.isArray(r.data) ? r.data : [];
    antiHit = list.length > 0;
    antiName = antiHit ? gmField(list[0], 'שם אתר') : '';
    if (gmFail >= 2) { gmFail = 0; drawMap(); } gmFail = 0;
    checkZones();
  } catch (e) { console.warn('antiquities check', e); if (++gmFail === 2) { drawMap(); checkZones(); } }
}



/* delete account (right to erasure) */
async function deleteAccount() {
  openSheet(`<h2>🗑 מחיקת החשבון</h2>
    <p>יימחקו מהשרת: החשבון, כל הנתונים המגובים, התמונות, ומה ששיתפתם בקבוצות (ממצאים, מסלולים, תגובות, אישורי הגעה). קבוצה שפתחתם תעבור לחבר אחר בקבוצה. <b>אי אפשר לבטל.</b></p>
    <label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:8px 0"><input type="checkbox" id="dlLocal" style="width:24px;min-height:24px;flex:none"> למחוק גם את הנתונים ששמורים בטלפון הזה</label>
    <label for="dlConf">כדי לאשר, כתבו: מחק</label><input id="dlConf" autocomplete="off">
    <div class="row" style="margin-top:12px"><button id="dlGo" style="background:var(--red);color:#fff;border-color:var(--red)" disabled>מחק לצמיתות</button><button id="dlX">ביטול</button></div>`);
  Q('#dlConf').oninput = e => { Q('#dlGo').disabled = !['מחק', 'delete', 'удалить'].includes(e.target.value.trim().toLowerCase()); };
  Q('#dlX').onclick = closeSheet;
  Q('#dlGo').onclick = async () => {
    Q('#dlGo').disabled = true; Q('#dlGo').textContent = 'מוחק…';
    const wipe = Q('#dlLocal').checked;
    try {
      const st = sb.storage.from('photos'), paths = [];
      for (let off = 0; ; off += 100) { const {data} = await st.list(me.id, {limit:100, offset:off}); if (!data || !data.length) break; data.forEach(f => paths.push(`${me.id}/${f.name}`)); if (data.length < 100) break; }
      const {data:sh} = await sb.from('shared').select('photo_path').eq('owner', me.id).not('photo_path', 'is', null);
      (sh || []).forEach(r => r.photo_path && paths.push(r.photo_path));
      for (let i = 0; i < paths.length; i += 100) await st.remove(paths.slice(i, i + 100));
      if (D.meta.pushOn) await pushDisable();
      const {error} = await sb.rpc('delete_my_account');
      if (error) throw error;
      try { await sb.auth.signOut(); } catch {}
      me = null; access = {allowed:false, admin:false, checked:false};
      if (wipe) { try { indexedDB.deleteDatabase('detector-log'); const keep = localStorage.getItem('lang'); localStorage.clear(); if (keep) localStorage.setItem('lang', keep); } catch {} }
      closeSheet(); toast('החשבון נמחק.', 4000); setTimeout(() => location.reload(), 1200);
    } catch (e) {
      const m = String(e.message || e);
      toast(m.includes('last_admin') ? 'אין מנהל נוסף. הוסיפו מנהל, ואחר כך תוכלו למחוק את החשבון.' : 'המחיקה נכשלה: ' + m, 6000);
      Q('#dlGo').disabled = false; Q('#dlGo').textContent = 'מחק לצמיתות';
    }
  };
}

/* ---------- user management (app admin) in the Group tab ---------- */
async function adminPanel(host) {
  if (!access.admin || !sb) return;
  const {data, error} = await sb.rpc('admin_users'); if (error) { host.innerHTML = `<div class="card">הטעינה נכשלה: ${esc(error.message)}</div>`; return; }
  const U = data || [], waiting = U.filter(u => !u.allowed && (u.requested || u.signed_up)), ok = U.filter(u => u.allowed);
  const row = (u, btns) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="row" style="justify-content:space-between;align-items:center"><div style="min-width:0"><b>${esc(u.name || u.email)}</b>${u.is_admin ? ' · <span class="muted">מנהל</span>' : ''}<div class="muted" style="font-size:.85em;overflow-wrap:anywhere">${esc(u.email)}${u.group_names?.length ? ' · 👥 ' + u.group_names.map(esc).join(', ') : ''}${!u.signed_up ? ' · <span>עוד לא התחבר</span>' : ''}</div>${u.req_message ? `<div style="font-size:.9em">${esc(u.req_message)}</div>` : ''}</div><div class="row" style="flex:none">${btns}</div></div></div>`;
  const box = document.createElement('div'); box.id = 'admUsers';
  box.innerHTML = `${waiting.length ? `<div class="card" style="border-color:var(--acc)"><h3 style="margin:0 0 4px">⏳ <span>ממתינים לאישור</span> (${waiting.length})</h3>${waiting.map(u => row(u, `<button class="pri" data-ado="${esc(u.email)}">אשר</button><button data-adn="${esc(u.email)}">דחה</button>`)).join('')}</div>` : ''}
    <div class="card"><h3 style="margin:0 0 4px">✅ <span>משתמשים מאושרים</span> (${ok.length})</h3>${ok.map(u => row(u, u.email === (me.email || '').toLowerCase() ? '' : `<button data-adr="${esc(u.email)}">הסר</button>`)).join('')}</div>
    <div class="card"><label for="admMail" style="margin-top:0">אישור חבר לפי מייל</label><div class="row"><input id="admMail" type="email" inputmode="email" placeholder="friend@gmail.com" style="flex:1" autocapitalize="off"><button class="pri" id="admAdd">אשר</button></div>
    <p class="muted">כאן מאשרים מי יכול להשתמש בגיבוי ובשיתוף. "הסר" חוסם את הגישה מיד, בלי למחוק את מה שהמשתמש כבר שמר. צירוף לקבוצה והוצאה ממנה — במסך "הקבוצות שלי".</p></div>`;
  host.replaceChildren(box);
  const allow = async mail => { const {error:e} = await sb.from('allowed_users').insert({email:mail}); if (e && e.code !== '23505') return toast(e.message, 5000); await sb.from('access_requests').delete().eq('email', mail); toast(`✅ ${mail} אושר`); await checkAccess().catch(() => {}); renderUsersScreen(); };
  box.querySelectorAll('[data-ado]').forEach(b => b.onclick = () => allow(b.dataset.ado));
  box.querySelectorAll('[data-adn]').forEach(b => b.onclick = async () => { if (!(await ask(`לדחות את ${b.dataset.adn}?`, 'דחה'))) return; await sb.from('access_requests').delete().eq('email', b.dataset.adn); await checkAccess().catch(() => {}); renderUsersScreen(); });
  box.querySelectorAll('[data-adr]').forEach(b => b.onclick = async () => { if (!(await ask(`להסיר את הגישה של ${b.dataset.adr}?`, 'הסר'))) return; const {error:e} = await sb.from('allowed_users').delete().eq('email', b.dataset.adr); if (e) return toast(e.message); await checkAccess().catch(() => {}); renderUsersScreen(); });
  box.querySelector('#admAdd').onclick = () => { const m = box.querySelector('#admMail').value.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) return toast('כתובת המייל לא תקינה'); allow(m); };
}

/* ---------- separate screens: my groups / user management ---------- */
function openScreen(name) { show(name); document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === 'group')); (name === 'users' ? renderUsersScreen : renderGroupsScreen)(); Q('#v-' + name).scrollTop = 0; }
const scrHead = t => `<div class="scrHead"><button id="scrBack" class="scrBack">› <span>חזרה</span></button><h2>${t}</h2></div>`;
async function renderUsersScreen() {
  const v = Q('#v-users'); if (!v) return;
  v.innerHTML = scrHead('🛠 ניהול משתמשים') + '<div id="usrBody"><div class="card muted">טוען…</div></div>';
  v.querySelector('#scrBack').onclick = () => { show('group'); renderGroup(true); };
  if (!access.admin) { Q('#usrBody').innerHTML = '<div class="card muted">רק מנהל האפליקציה רואה את המסך הזה.</div>'; return; }
  await adminPanel(Q('#usrBody')).catch(e => { Q('#usrBody').innerHTML = `<div class="card">${esc(e.message || e)}</div>`; });
}
async function renderGroupsScreen() {
  const v = Q('#v-groups'); if (!v) return;
  v.innerHTML = scrHead('👥 הקבוצות שלי') + '<div id="grsBody"><div class="card muted">טוען…</div></div>';
  v.querySelector('#scrBack').onclick = () => { show('group'); renderGroup(true); };
  await loadGroups().catch(() => {}); await loadGroupReqs().catch(() => {});
  const ids = myGroups.map(g => g.id);
  const {data:mem} = ids.length ? await sb.from('group_members').select('group_id,user_id,display_name,joined_at').in('group_id', ids) : {data:[]};
  const M = mem || [], body = Q('#grsBody'); if (!body) return;
  let cand = []; if (access.admin) { const {data:au} = await sb.rpc('admin_users'); cand = (au || []).filter(u => u.allowed && u.signed_up); }
  const card = g => {
    const ms = M.filter(m => m.group_id === g.id), own = ms.find(m => m.user_id === g.owner), rest = ms.filter(m => m.user_id !== g.owner).sort((a, b) => String(a.display_name || '').localeCompare(String(b.display_name || '')));
    const amOwner = g.owner === me.id, reqs = ownerReqs.filter(r => r.group_id === g.id);
    return `<div class="card" data-gcard="${esc(g.id)}"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${esc(g.name)}</h3><span class="muted">${ms.length} <span>חברים</span></span></div>
      <div class="gOwn">👑 <span><span>מנהל הקבוצה:</span> <b>${esc(own?.display_name || (amOwner ? myName() : 'מנהל'))}</b>${amOwner ? ' <span class="muted">(אני)</span>' : ''}</span></div>
      ${reqs.length ? `<div style="margin:8px 0;padding:8px;border:1px solid var(--acc);border-radius:10px"><b>🔔 <span>ממתינים לאישור</span> (${reqs.length})</b>${reqs.map((r, k) => `<div class="row" style="justify-content:space-between;align-items:center;padding:6px 0"><div><b>${esc(r.display_name || 'חבר')}</b><div class="muted" style="font-size:.85em">${esc(r.email || '')}</div></div><div class="row"><button class="pri" data-ga="${esc(g.id)}:${k}">אשר</button><button data-gr="${esc(g.id)}:${k}">דחה</button></div></div>`).join('')}</div>` : ''}
      ${rest.map(m => `<div class="row" style="justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--line)"><div><b>${esc(m.display_name || 'חבר')}</b>${m.user_id === me.id ? ' <span class="muted">(אני)</span>' : ''}<div class="muted" style="font-size:.85em">${m.joined_at ? `<span>הצטרפות:</span> ${new Date(m.joined_at).toLocaleDateString(LOC)}` : ''}</div></div>${amOwner ? `<button class="like" data-gm="${esc(g.id)}" data-gu="${esc(m.user_id)}" data-gn="${esc(m.display_name || '')}">הסר</button>` : ''}</div>`).join('') || '<p class="muted" style="margin:6px 0">עוד אין חברים מלבד המנהל.</p>'}
      ${amOwner ? `<div class="row" style="margin-top:10px">${cand.length ? `<select data-gsel="${esc(g.id)}" style="flex:1;min-height:40px"><option value="">➕ הוספת חבר…</option>${cand.filter(u => !(u.group_ids || []).includes(g.id)).map(u => `<option value="${esc(u.email)}">${esc(u.name || u.email)}</option>`).join('')}</select>` : `<input data-gmail="${esc(g.id)}" type="email" inputmode="email" placeholder="מייל של חבר" style="flex:1" autocapitalize="off">`}<button class="pri" data-gadd="${esc(g.id)}">הוסף</button></div>` : ''}
      <div class="row" style="margin-top:10px"><button data-gopen="${esc(g.id)}">לפיד הקבוצה</button>${amOwner ? `<button data-ginv="${esc(g.id)}">🔗 שלח הזמנה</button>` : ''}</div></div>`;
  };
  const sorted = myGroups.slice().sort((a, b) => (b.owner === me.id) - (a.owner === me.id) || String(a.name).localeCompare(String(b.name)));
  body.innerHTML = pendingCards() + (sorted.map(card).join('') || '<div class="card muted">עוד אין קבוצות. יוצרים קבוצה או מצטרפים עם קוד בלשונית "קבוצה".</div>');
  bindPending(body);
  const R = id => ownerReqs.filter(r => r.group_id === id);
  body.querySelectorAll('[data-ga]').forEach(b => b.onclick = async () => { const [gid, k] = b.dataset.ga.split(':'); await approveGroupReq(R(gid)[+k]); renderGroupsScreen(); });
  body.querySelectorAll('[data-gr]').forEach(b => b.onclick = async () => { const [gid, k] = b.dataset.gr.split(':'); await rejectGroupReq(R(gid)[+k]); renderGroupsScreen(); });
  body.querySelectorAll('[data-gm]').forEach(b => b.onclick = async () => {
    if (!(await ask(`להסיר את ${b.dataset.gn || 'החבר'} מהקבוצה?`, 'הסר'))) return;
    const {error} = await sb.from('group_members').delete().eq('group_id', b.dataset.gm).eq('user_id', b.dataset.gu);
    if (error) return toast('ההסרה נכשלה: ' + error.message, 5000); toast('החבר הוסר מהקבוצה'); feedCache = {}; renderGroupsScreen(); });
  body.querySelectorAll('[data-gopen]').forEach(b => b.onclick = async () => { activeGroup = b.dataset.gopen; await setMeta('activeGroup', activeGroup); show('group'); renderGroup(true); });
  body.querySelectorAll('[data-gadd]').forEach(b => b.onclick = async () => {
    const gid = b.dataset.gadd, el = body.querySelector(`[data-gsel="${gid}"]`) || body.querySelector(`[data-gmail="${gid}"]`), mail = (el?.value || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return toast(el?.tagName === 'SELECT' ? 'בחרו חבר מהרשימה' : 'כתובת המייל לא תקינה');
    const {data:r, error} = await sb.rpc('add_member_by_email', {gid, mail});
    if (error) return toast('ההוספה נכשלה: ' + error.message, 5000);
    if (r === 'no_user') return toast('החבר עוד לא התחבר לאפליקציה. שלחו לו קישור הזמנה.', 5000);
    toast('✅ נוסף לקבוצה'); feedCache = {}; renderGroupsScreen(); });
  body.querySelectorAll('[data-ginv]').forEach(b => b.onclick = () => shareInvite(myGroups.find(x => x.id === b.dataset.ginv)));
}
