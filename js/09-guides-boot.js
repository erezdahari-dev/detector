/* ---------- app updates: a new version waits for the user's tap ---------- */
let swReg = null, swNew = null, userUpdate = false;
function swFound(w) { swNew = w; updUi(); if (!rec) toast('🔄 גרסה חדשה זמינה', 8000, {label:'עדכן', fn:applyUpdate}); }
function applyUpdate() {
  if (rec && !confirm(T('יש יציאה פעילה. העדכון ייטען מחדש את האפליקציה (המסלול שמור). לעדכן עכשיו?'))) return;
  userUpdate = true; toast('🔄 מעדכן…', 4000);
  if (swNew) swNew.postMessage('skipWaiting');
  setTimeout(() => location.reload(), 4000);
}
async function checkUpdate() {
  if (!swReg) return toast(`גרסה ${APP_VER}`);
  toast('בודק עדכונים…', 2000);
  try { await swReg.update(); } catch {}
  setTimeout(() => { if (swReg.waiting) swFound(swReg.waiting); else if (!swNew && !swReg.installing) toast(`✅ יש לכם את הגרסה האחרונה (${APP_VER})`, 3500); }, 2500);
}
function updUi() {
  const b = Q('#updBox'); if (!b) return;
  b.innerHTML = swNew
    ? `<div class="card" style="border-color:var(--acc);display:flex;align-items:center;justify-content:space-between;gap:10px"><div><b>🔄 גרסה חדשה זמינה</b><div class="muted" style="font-size:.85em"><span>הגרסה שלכם:</span> ${APP_VER}</div></div><button class="pri" id="updGo">עדכן עכשיו</button></div>`
    : `<div class="row muted" style="justify-content:space-between;align-items:center;margin:0 0 8px"><span><span>גרסה</span> ${APP_VER}</span>${IS_NATIVE ? '' : '<button id="updChk" style="min-height:36px">בדוק עדכונים</button>'}</div>`;
  if (Q('#updGo')) Q('#updGo').onclick = applyUpdate; if (Q('#updChk')) Q('#updChk').onclick = checkUpdate;
}
// ILDetect · 09-guides-boot
/* guides & tour */
const L3 = o => (o && (o[LANG] || o.he)) || '';
const MIN = {he:'דק׳ קריאה', en:'min read', ru:'мин чтения'};
async function guidesSheet() {
  try { await ensureLib('guides'); } catch { return toast('המדריכים לא נטענו. בדקו חיבור.'); }
  const G = window.GUIDES || [], C = window.GUIDE_CATS || {};
  openSheet(`<div class="digHead"><h2>📚 מדריכים ועזרה</h2><button class="icb" id="gX" aria-label="סגור">${ic('x')}</button></div>
    <button class="acc" id="gTour" style="width:100%;margin:6px 0 4px">▶ סיור היכרות</button>
    <a class="btn gPdf" id="gPdf" href="ILDetect-guide.pdf" download="ILDetect - מדריך למשתמש.pdf"><span aria-hidden="true">📄</span><span>המדריך המלא להורדה (PDF)</span></a>
    <div class="gList" data-notr>${Object.keys(C).map(c => `<h3 style="margin:14px 0 8px">${esc(L3(C[c]))}</h3>${G.filter(g => g.cat === c).map(g => `<button data-g="${esc(g.id)}"><i aria-hidden="true">${g.icon}</i><span>${esc(L3(g.t))}</span><span class="muted">${g.min} ${MIN[LANG] || MIN.he}</span></button>`).join('')}`).join('')}</div>`);
  Q('#gX').onclick = closeSheet; Q('#gTour').onclick = () => tour(0);
  if (IS_NATIVE) Q('#gPdf').onclick = e => { e.preventDefault(); try { window.Capacitor.registerPlugin('Browser').open({url:'https://ildetect.app/ILDetect-guide.pdf'}); } catch { toast('לא ניתן לפתוח את הקובץ'); } };
  document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => showGuide(b.dataset.g));
}
async function showGuide(id) {
  await ensureLib('guides').catch(() => {});
  const G = window.GUIDES || [], g = G.find(x => x.id === id); if (!g) return;
  const same = G.filter(x => x.cat === g.cat), nx = same[same.indexOf(g) + 1];
  openSheet(`<div class="digHead"><button id="gBack" style="min-height:40px">› כל המדריכים</button><button class="icb" id="gX" aria-label="סגור">${ic('x')}</button></div>
    <div data-notr><div style="font-size:40px;margin-top:8px">${g.icon}</div><h2>${esc(L3(g.t))}</h2><div class="muted" style="font-size:13px">${esc(L3((window.GUIDE_CATS || {})[g.cat]))} · ${g.min} ${MIN[LANG] || MIN.he}</div>
    <div class="guide">${L3(g.b)}</div>${nx ? `<button class="pri" id="gNext" style="width:100%;margin-top:10px">${esc(L3(nx.t))} ${LANG === 'he' ? '‹' : '›'}</button>` : ''}</div>`);
  Q('#gBack').onclick = guidesSheet; Q('#gX').onclick = closeSheet; if (Q('#gNext')) Q('#gNext').onclick = () => showGuide(nx.id);
  Q('#sheet > div').scrollTop = 0;
}
async function tour(i) {
  try { await ensureLib('guides'); } catch { return; }
  const T0 = window.TOUR || [], st = T0[i]; if (!st) return closeSheet();
  const [h, p] = st[LANG] || st.he, last = i === T0.length - 1;
  openSheet(`<div class="tour" data-notr><div class="ti" aria-hidden="true">${st.i}</div><h2>${esc(h)}</h2><p>${esc(p)}</p><div class="dots" aria-label="${i + 1}/${T0.length}">${T0.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="row" style="justify-content:space-between"><button id="tSkip">${last ? '📚 מדריכים' : 'דלג'}</button><button class="acc" id="tNext" style="min-width:140px">${last ? 'יאללה, מתחילים' : 'הבא ‹'}</button></div>`);
  const done = () => { try { localStorage.setItem('toured', '1'); } catch {} };
  Q('#tNext').onclick = () => { if (last) { done(); closeSheet(); } else tour(i + 1); };
  Q('#tSkip').onclick = () => { done(); if (last) guidesSheet(); else closeSheet(); };
}
function show(v) {
  document.querySelectorAll('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v));
  if (dirty.has(v) && RENDER[v] && v !== 'home' && v !== 'group' && v !== 'coll') { dirty.delete(v); RENDER[v](); } else dirty.delete(v);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  if (v === 'map') { setTimeout(() => map.invalidateSize(), 50); pollFriends(); if (sb && me && access.allowed && activeGroup) loadExtras(activeGroup).catch(() => {}); }
  if (v === 'group') renderGroup(true);
  if (v === 'home') renderHome();
  Q('#siteSel').style.visibility = v === 'home' ? 'hidden' : '';
  const logV = ['finds','coll','tracks','stats'].includes(v);
  if (v === 'coll') renderColl();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v || (logV && b.dataset.v === 'finds')));
}
Q('#nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };
const RENDER = {finds:() => renderFinds(), tracks:() => renderTracks(), stats:() => renderStats(), coll:() => renderColl(), more:() => renderMore(), home:() => renderHome(), group:() => renderGroup()};
const dirty = new Set();
function renderAll() { Object.keys(RENDER).forEach(k => dirty.add(k)); const v = document.querySelector('.view.on')?.id.slice(2); if (RENDER[v]) { dirty.delete(v); RENDER[v](); } }

/* moving to a new web address: local data lives per address, so the old address hands it over */
const NEW_ORIGIN = 'https://ildetect.app', OLD_ORIGIN = 'https://erezdahari-dev.github.io';
const LS_KEEP = ['lang', 'consent', 'toured'];
async function checkMoved() {
  if (location.origin !== OLD_ORIGIN || D.meta.movedAt) return;
  try { const r = await fetch(NEW_ORIGIN + '/moved.json', {cache:'no-store'}); if (!r.ok) return; const j = await r.json(); if (!j || j.app !== 'ildetect') return; } catch { return; }
  if (!Q('#sheet').classList.contains('on')) movedSheet();
}
function movedSheet() {
  openSheet(`<h2>🏠 ILDetect עברה לכתובת חדשה</h2>
    <p>הכתובת החדשה: <b data-notr>ildetect.app</b>. הנתונים ששמורים בטלפון יעברו אליה בלחיצה אחת: אתרים, ממצאים, תמונות, מסלולים והגדרות.</p>
    <button class="pri" id="mvGo" style="width:100%">העבר את הנתונים ופתח את הכתובת החדשה</button>
    <p class="muted" id="mvSt" role="status"></p>
    <p class="muted">אחרי המעבר, הוסיפו את הכתובת החדשה למסך הבית ומחקו את הקיצור הישן.</p>
    <button id="mvLater">אחר כך</button>`);
  Q('#mvLater').onclick = closeSheet;
  Q('#mvGo').onclick = migrateOut;
}
async function migrateOut() {
  const st = Q('#mvSt'), go = Q('#mvGo'); go.disabled = true; st.textContent = T('מכין את הנתונים…');
  let data; try { data = await buildBackup(false, true); } catch (e) { st.textContent = T('הכנת הנתונים נכשלה:') + ' ' + e.message; go.disabled = false; return; }
  const ls = {}; LS_KEEP.forEach(k => { try { const v = localStorage.getItem(k); if (v != null) ls[k] = v; } catch {} });
  const w = window.open(NEW_ORIGIN + '/?migrate=1', '_blank');
  if (!w) { st.textContent = T('הדפדפן חסם את פתיחת החלון. אפשרו חלונות קופצים ונסו שוב.'); go.disabled = false; return; }
  let sent = false;
  const onMsg = async e => {
    if (e.origin !== NEW_ORIGIN || e.source !== w || !e.data) return;
    if (e.data.type === 'ildetect-ready' && !sent) { sent = true; st.textContent = T('מעביר את הנתונים…'); w.postMessage({type:'ildetect-data', data, ls}, NEW_ORIGIN); }
    if (e.data.type === 'ildetect-done') {
      removeEventListener('message', onMsg); await setMeta('movedAt', Date.now());
      st.textContent = T(`✅ הועברו ${Number(e.data.n) || 0} פריטים. אפשר להמשיך בכתובת החדשה.`);
    }
  };
  addEventListener('message', onMsg);
}
function migrateIn() {
  return new Promise(resolve => {
    let done = false;
    const onMsg = async e => {
      if (done || e.origin !== OLD_ORIGIN || e.source !== window.opener || !e.data || e.data.type !== 'ildetect-data') return;
      done = true; removeEventListener('message', onMsg);
      try { for (const [k, v] of Object.entries(e.data.ls || {})) if (LS_KEEP.includes(k) && typeof v === 'string' && v.length < 2000 && localStorage.getItem(k) == null) localStorage.setItem(k, v); } catch {}
      let n = 0; try { n = await importBackup(e.data.data); toast(T(`✅ הנתונים הועברו מהכתובת הקודמת (${n} פריטים).`), 6000); } catch (err) { toast(T('העברת הנתונים נכשלה:') + ' ' + err.message, 6000); }
      try { e.source.postMessage({type:'ildetect-done', n}, OLD_ORIGIN); } catch {}
      resolve(n);
    };
    addEventListener('message', onMsg);
    try { window.opener.postMessage({type:'ildetect-ready'}, OLD_ORIGIN); } catch { resolve(-1); }
    setTimeout(() => { if (!done) { removeEventListener('message', onMsg); resolve(-1); } }, 60000);
  });
}

/* first-run notice: permissions and privacy (must be acknowledged) */
const CONSENT_VER = 1;
const consentOk = () => { try { const c = JSON.parse(localStorage.getItem('consent') || 'null'); return !!c && c.v >= CONSENT_VER; } catch { return false; } };
function consentScreen(review) {
  return new Promise(resolve => {
    const old = Q('#consent'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'consent'; el.className = 'consent'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'csT');
    const row = (i, t, d) => `<li><span class="csI" aria-hidden="true">${i}</span><div><b>${t}</b><div class="muted">${d}</div></div></li>`;
    el.innerHTML = `<div class="csBox">
      <div class="csLang" data-notr>${Object.entries(LANGS).map(([k, v]) => `<button data-lg="${k}" class="${k === LANG ? 'pri' : ''}" lang="${k}">${v[0]}</button>`).join('')}</div>
      <h2 id="csT" tabindex="-1">🔐 לפני שמתחילים: הרשאות ופרטיות</h2>
      <p>ILDetect היא אפליקציה פרטית ולא מסחרית. כך היא משתמשת בטלפון ובמידע שלכם:</p>
      <h3>הרשאות בטלפון</h3>
      <ul class="csList">
        ${row('📍', 'מיקום (GPS)', 'כדי להציג את המיקום שלכם במפה, לרשום מסלולים וחפירות ולהתריע כשאתם נכנסים לאזור אסור. הדפדפן יבקש את ההרשאה אחרי שתאשרו את המסך הזה.')}
        ${row('🎤', 'מיקרופון', 'רק כשתלחצו על רישום קולי או על "הקלט צליל". ההקלטות נשמרות בטלפון בלבד.')}
        ${row('📷', 'מצלמה ותמונות', 'רק כשתצרפו תמונה לממצא או לאישור בעלים.')}
        ${row('📳', 'רטט', 'להתראות בשטח, למשל כשנכנסים לאזור אסור או כשמתקרבת השקיעה. לא נדרש אישור.')}
        ${row('🔔', 'התראות', 'אתם בוחרים אילו התראות לקבל ואיך, במסך "עוד" ← "התראות". התראות בטלפון והתראות דחיפה יופעלו רק אם תבקשו, ואז הדפדפן יבקש הרשאה.')}
      </ul>
      <p class="muted">אפשר לסרב לכל הרשאה. האפליקציה תמשיך לעבוד, בלי היכולת שדורשת אותה. אפשר לשנות הרשאות בכל זמן בהגדרות הדפדפן.</p>
      <h3>פרטיות</h3>
      <ul class="csList">
        ${row('💾', 'הנתונים נשמרים בטלפון', 'בלי חשבון, שום דבר לא נשלח לשרת שלנו.')}
        ${row('☁', 'אם תתחברו', 'הנתונים יגובו בשרת בגרמניה. רק אתם רואים אותם, וחברי הקבוצה רואים רק את מה שתבחרו לשתף. מיקום של ממצא משותף מעוגל לכ־100 מטר.')}
        ${row('🌐', 'שירותים חיצוניים', 'שירותי מפות ומזג אוויר מקבלים את מיקום האתר שבחרתם ואת כתובת ה־IP שלכם.')}
        ${row('🚫', 'בלי פרסומות ובלי מעקב', 'אין פרסומות, אין מכירת מידע ואין כלי מעקב או סטטיסטיקה.')}
      </ul>
      <div class="row csLinks"><a href="terms.html" target="_blank" rel="noopener"><button>📄 תקנון</button></a><a href="privacy.html" target="_blank" rel="noopener"><button>🔒 מדיניות הפרטיות</button></a></div>
      ${review ? `<p class="muted">✅ אישרתם את המסך הזה ב־<span data-notr>${esc(fmtDate((JSON.parse(localStorage.getItem('consent') || '{}').t) || Date.now()))}</span></p><button class="pri" id="csGo" style="width:100%">סגור</button>`
      : `<label class="csAgree"><input type="checkbox" id="csOk"> <span>קראתי והבנתי, ואני מסכים/ה לתקנון ולמדיניות הפרטיות. אני בן/בת 18 ומעלה.</span></label>
      <button class="pri" id="csGo" style="width:100%" disabled>המשך</button>`}
    </div>`;
    document.body.appendChild(el); document.body.classList.add('csOpen');
    el.querySelectorAll('[data-lg]').forEach(b => b.onclick = () => { if (b.dataset.lg === LANG) return; try { localStorage.setItem('lang', b.dataset.lg); } catch {} location.reload(); });
    const go = el.querySelector('#csGo'), ok = el.querySelector('#csOk');
    if (ok) ok.onchange = () => { go.disabled = !ok.checked; };
    go.onclick = () => {
      if (ok && !ok.checked) return;
      if (!review) { try { localStorage.setItem('consent', JSON.stringify({v:CONSENT_VER, t:Date.now()})); } catch {} }
      el.remove(); document.body.classList.remove('csOpen'); resolve();
    };
    setTimeout(() => { el.scrollTop = 0; el.querySelector('#csT').focus({preventScroll:true}); }, 50);
  });
}
async function consentGate() { if (!consentOk()) await consentScreen(false); }

(async () => {
  try { dbh = await openDb(); await loadAll(); seeding = true; await seed(); await seed2(); await seed3(); await seed4(); await seed5(); await seed6(); await seed7(); await seed8(); seeding = false; }
  catch (e) { toast('האחסון בטלפון לא זמין: ' + e.message, 5000); return; }
  try { navigator.storage?.persist?.(); } catch {}
  setBase(!!D.meta.sat); applyDisplay();
  if (D.meta.site) { D.meta.lastSite = D.meta.site; } D.meta.site = null;
  renderSites(); goSite(); drawMap(); renderAll();
  show('home');
  if (new URLSearchParams(location.search).get('migrate') && window.opener && location.origin === NEW_ORIGIN) {
    history.replaceState(null, '', location.pathname);
    const before = LANG, n = await migrateIn();
    let after = before; try { after = localStorage.getItem('lang') || before; } catch {}
    if (n >= 0 && after !== before) { location.reload(); return; }
  }
  await consentGate();
  setTimeout(checkMoved, 4000); { const g = new URLSearchParams(location.search).get('gmtest'); if (g) { const [la, ln, rr] = g.split(',').map(Number); setTimeout(() => gmTest(la, ln, rr), 1500); } }
  startGps();
  initSb().catch(e => console.warn('supabase', e));
  setTimeout(() => { pollGroupNews(); pushSync(); }, 8000);
  const qs = new URLSearchParams(location.search), jc = qs.get('join');
  if (jc && /^[\w-]{4,40}$/.test(jc)) { try { localStorage.setItem('pendingJoin', jc); } catch {} { const u = new URL(location.href); u.searchParams.delete('join'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
    if (!me) { moreOpen.add('acc'); show('more'); setTimeout(() => toast('👥 הוזמנתם לקבוצה! התחברו כאן. אחרי שהמנהל יאשר אתכם, תצורפו לקבוצה אוטומטית.', 7000), 400); }
    else if (!access.allowed) { moreOpen.add('acc'); show('more'); setTimeout(() => toast('👥 הוזמנתם לקבוצה! שלחו בקשת גישה, ואחרי האישור תצורפו אוטומטית.', 7000), 400); }
    else tryPendingJoin(); }
  { const ua = navigator.userAgent || '', inApp = /WhatsApp|FBAN|FBAV|Instagram|Line\/|; wv\)|Telegram/i.test(ua) && /Android/i.test(ua);
    if (inApp && !IS_NATIVE) { const url = location.href.replace(/^https?:\/\//, ''), code = pendingJoin();
      const target = `intent://${url.split('?')[0]}${code ? '?join=' + encodeURIComponent(code) : ''}#Intent;scheme=https;package=com.android.chrome;end`;
      setTimeout(() => { openSheet(`<h2>פתחו בכרום 🌐</h2><p>האפליקציה נפתחה בתוך ${/WhatsApp/i.test(ua) ? 'וואטסאפ' : 'אפליקציה אחרת'}. כאן ההתחברות עם Google לא עובדת והנתונים לא נשמרים כמו שצריך.</p>${code ? '<p>ההזמנה לקבוצה תעבור איתכם.</p>' : ''}<a class="gPdf" href="${esc(target)}" style="background:var(--pri,#1f4d3a);color:#fff">פתח בכרום</a><button id="iaX" style="width:100%;margin-top:8px">המשך כאן בכל זאת</button>`); Q('#iaX').onclick = closeSheet; }, 900); } }
  const vw = qs.get('v'); if (vw && ['group', 'map', 'finds', 'more'].includes(vw)) { history.replaceState(null, '', location.pathname); show(vw); }
  const act = qs.get('a');
  if (act) { history.replaceState(null, '', location.pathname);
    if (act === 'dig') { show('map'); setTimeout(() => digSheet(), 300); }
    if (act === 'start') { if (D.meta.lastSite && D.sites.some(x => x.id === D.meta.lastSite)) { await setSite(D.meta.lastSite); setTimeout(() => startSession(), 300); } else toast('קודם בחרו מיקום'); }
    if (act === 'guides') setTimeout(() => guidesSheet(), 300);
  }
  try { if (!act && !localStorage.getItem('toured') && !D.finds.length) setTimeout(() => { if (!Q('#sheet').classList.contains('on')) tour(0); }, 900); } catch {}
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !IS_NATIVE) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => {
      swReg = r; if (r.waiting && navigator.serviceWorker.controller) swFound(r.waiting);
      r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) swFound(w); }); });
      setInterval(() => r.update().catch(() => {}), 3600000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!had && !userUpdate) return;
      try { if (sessionStorage.getItem('swReloaded') && !userUpdate) return; sessionStorage.setItem('swReloaded', '1'); } catch {}
      location.reload();
    });
  }
})();
