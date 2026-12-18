// ILDetect · 04-more
/* ---------- stats, signal log, badges ---------- */
const BADGES = [
  {id:'first', i:'🥇', t:'ממצא ראשון', d:'שמרתם את הממצא הראשון', ok:() => D.finds.length >= 1},
  {id:'coin', i:'🪙', t:'מטבע ראשון', d:'מצאתם מטבע', ok:() => D.finds.some(f => f.cat === 'מטבע')},
  {id:'ten', i:'🔟', t:'עשירייה', d:'10 ממצאים שאינם פסולת', ok:() => D.finds.filter(f => f.cat !== JUNK).length >= 10},
  {id:'jewel', i:'💍', t:'תכשיטן', d:'מצאתם תכשיט', ok:() => D.finds.some(f => f.cat === 'תכשיט')},
  {id:'silver', i:'🥈', t:'כסף אמיתי', d:'ממצא מכסף או מזהב', ok:() => D.finds.some(f => f.metal === 'כסף' || f.metal === 'זהב')},
  {id:'deep', i:'⛏', t:'צולל עומק', d:'ממצא בעומק 20 ס״מ ומעלה', ok:() => D.finds.some(f => (f.depth || 0) >= 20)},
  {id:'clean', i:'♻', t:'שומר היער', d:'אספתם 25 פריטי פסולת', ok:() => D.finds.filter(f => f.cat === JUNK).length >= 25},
  {id:'eco100', i:'🌳', t:'שומר טבע', d:'הוצאתם 100 פריטי פסולת מתכת מהשטח', ok:() => D.finds.filter(f => f.cat === JUNK).length >= 100},
  {id:'voice', i:'🗣', t:'בלי ידיים', d:'רשמתם אות בקול', ok:() => D.finds.some(f => (f.notes || '').startsWith('🗣'))},
  {id:'walk5', i:'👣', t:'5 קילומטר', d:'5 ק״מ של סריקה מצטברת', ok:() => D.tracks.reduce((a, t) => a + t.distance, 0) >= 5000},
  {id:'sites3', i:'🧭', t:'חוקר', d:'ממצאים ב־3 אתרים שונים', ok:() => new Set(D.finds.map(f => f.siteId)).size >= 3},
  {id:'honest', i:'🏛', t:'אזרח טוב', d:'סימנתם פריט לדיווח לרשות העתיקות', ok:() => D.finds.some(f => f.cat === OLD)},
];
async function undoDig(o) { await del('finds', o.id); try { await rawDel('audio', o.id); } catch {} D.finds = D.finds.filter(x => x.id !== o.id); drawMap(); renderAll(); updHud(); toast('↩ בוטל'); }
function outingSummary(t, safe, saved) {
  Q('#toast').classList.remove('on');
  const fs = D.finds.filter(f => f.ts >= t.start && f.ts <= t.end), good = fs.filter(f => !isJunk(f)), junk = fs.filter(f => f.cat === JUNK).length, noise = fs.filter(f => f.cat === NOISE).length;
  const best = good.slice().sort((a, b) => (b.value || 0) - (a.value || 0) || (b.photo ? 1 : 0) - (a.photo ? 1 : 0) || b.ts - a.ts)[0];
  const site = D.sites.find(s => s.id === t.siteId);
  const pts = (t.points || []).map(p => [p[0], p[1]]).concat(fs.map(f => [f.lat, f.lng]));
  let svg = '';
  if (pts.length > 1) {
    const la = pts.map(p => p[0]), ln = pts.map(p => p[1]), kx = Math.cos(la[0] * Math.PI / 180);
    const x0 = Math.min(...ln), x1 = Math.max(...ln), y0 = Math.min(...la), y1 = Math.max(...la), W = 300, H = 160, pad = 12;
    const sc = Math.min((W - 2 * pad) / Math.max(1e-6, (x1 - x0) * kx), (H - 2 * pad) / Math.max(1e-6, y1 - y0));
    const P = ([a, b]) => [(pad + ((b - x0) * kx) * sc + (W - 2 * pad - (x1 - x0) * kx * sc) / 2).toFixed(1), (H - pad - (a - y0) * sc - (H - 2 * pad - (y1 - y0) * sc) / 2).toFixed(1)];
    const line = (t.points || []).map(p => P(p).join(',')).join(' ');
    svg = `<svg class="sumMap" viewBox="0 0 ${W} ${H}" role="img" aria-label="מפת המסלול">${line ? `<polyline points="${line}" fill="none" stroke="#d9822b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` : ''}${fs.map(f => { const [x, y] = P([f.lat, f.lng]); return `<circle cx="${x}" cy="${y}" r="${isJunk(f) ? 3 : 6}" fill="${isJunk(f) ? '#7f8c8d' : f.cat === OLD ? '#c0392b' : '#1f4d3a'}" stroke="#fff" stroke-width="1.5"/>`; }).join('')}${t.points?.[0] ? (() => { const [x, y] = P(t.points[0]); return `<text x="${x}" y="${y}" font-size="16" text-anchor="middle" dominant-baseline="middle">🚗</text>`; })() : ''}</svg>`;
  }
  openSheet(`<h2>🏁 סיכום יציאה${site ? ' · ' + esc(site.name) : ''}</h2>
    ${svg}
    ${t.cond ? `<p class="muted" style="margin:8px 0 0">${esc(condLine(t.cond))}</p>` : ''}
    <div class="sumGrid"><div><b>${fmtDur(t.end - t.start)}</b>זמן</div><div><b>${fmtKm(t.distance)}</b>מרחק</div>${t.steps > 0 ? `<div><b>${t.steps.toLocaleString()}</b>צעדים</div>` : ''}<div><b>${fs.length}</b>חפירות</div><div><b>${good.length}</b>ממצאים</div><div><b>${junk}</b>פסולת</div><div><b>${noise}</b>שווא</div></div>
    ${best ? `<div class="card" role="button" id="osBest" style="display:flex;gap:10px;align-items:center">${best.photo ? `<img src="${photoUrl(best)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px">` : `<div class="gph" style="width:64px;height:64px;border-radius:10px;font-size:30px;display:grid;place-items:center;background:var(--bg)">${CAT_IC[best.cat] || '🪙'}</div>`}<div><div class="muted" style="font-size:13px">הממצא של היום</div><b>${esc(best.title || best.cat)}</b>${best.vdi != null ? `<div class="muted">VDI ${esc(best.vdi)}${best.depth != null ? ' · ' + esc(best.depth) + ' ס״מ' : ''}</div>` : ''}</div></div>` : '<p class="muted">היום בלי ממצאים, וזה חלק מהתחביב. הנתונים נשמרו ויעזרו בפעם הבאה.</p>'}
    ${t.badges?.length ? `<p>🏆 הישגים חדשים: ${t.badges.map(esc).join(', ')}</p>` : ''}
    ${saved ? '' : '<p class="muted">המסלול היה קצר מדי ולא נשמר, אבל החפירות נשמרו ביומן.</p>'}
    <div class="row">${saved ? '<button class="acc" id="osSh">📲 שתף</button>' : ''}${safe ? '<button class="pri" id="osSafe">✅ שלח "חזרתי"</button>' : ''}<button id="osLog">ליומן</button><button id="osX">סגור</button></div>`);
  if (Q('#osSh')) Q('#osSh').onclick = () => shareTrack(t);
  if (Q('#osSafe')) Q('#osSafe').onclick = async () => { const m = 'סיימתי לחפש וחזרתי בשלום ✅'; if (!(await shareData({text:m}))) copy(m); Q('#osSafe').disabled = true; Q('#osSafe').textContent = '✔ נשלח'; };
  if (Q('#osBest')) Q('#osBest').onclick = () => showFind(best.id);
  Q('#osLog').onclick = () => { closeSheet(); show('finds'); };
  Q('#osX').onclick = closeSheet;
}
function checkBadges() {
  const got = new Set(D.meta.badges || []); const nw = BADGES.filter(b => !got.has(b.id) && b.ok());
  if (!nw.length) return; nw.forEach(b => got.add(b.id)); setMeta('badges', [...got]);
  if (rec) { rec.badges = (rec.badges || []).concat(nw.map(b => b.i + ' ' + b.t)); renderStats(); return; }
  setTimeout(() => toast(`🏆 הישג חדש: ${nw.map(b => b.t).join(', ')}`, 3500), 900); renderStats();
}
function renderStats() {
  const good = D.finds.filter(f => !isJunk(f)), digs = D.finds.length, noise = D.finds.filter(f => f.cat === NOISE).length, dist = D.tracks.reduce((a, t) => a + t.distance, 0), time = D.tracks.reduce((a, t) => a + (t.end - t.start), 0);
  const perHour = time > 0 ? (good.length / (time / 3600000)).toFixed(1) : '—';
  const got = new Set(D.meta.badges || []);
  const sig = CATS.map(c => { const fs = D.finds.filter(f => f.cat === c && f.vdi != null); if (!fs.length) return null;
    const v = fs.map(f => f.vdi), d = D.finds.filter(f => f.cat === c && f.depth != null).map(f => f.depth);
    return {c, n:fs.length, min:Math.min(...v), max:Math.max(...v), avgD:d.length ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : null}; }).filter(Boolean);
  const lo = sig.length ? Math.min(...sig.map(s => s.min), 0) : 0, hi = sig.length ? Math.max(...sig.map(s => s.max), 99) : 99;
  const gotStats = 1; Q('#v-stats').innerHTML = logTabs('stats') + `<h2 class="sec">סטטיסטיקות</h2>
    <div class="grid2">
      <div class="card"><div class="big">${good.length}</div><div class="muted">ממצאים (בלי פסולת)</div></div>
      <div class="card"><div class="big">${D.finds.filter(f => f.cat === JUNK).length}</div><div class="muted">פסולת שנאספה</div></div>
      <div class="card"><div class="big">${digs}</div><div class="muted">חפירות</div></div>
      <div class="card"><div class="big">${digs ? Math.round(good.length / digs * 100) : 0}%</div><div class="muted">חפירות עם ממצא${noise ? ` · ${noise} אותות שווא` : ''}</div></div>
      <div class="card"><div class="big">${fmtKm(dist)}</div><div class="muted">נסרקו</div></div>
      <div class="card"><div class="big">${perHour}</div><div class="muted">ממצאים לשעה</div></div>
    </div>
    ${junkHtml()}
    <div class="card">${insightsHtml(null)}</div>
    <h2 class="sec">יומן אותות</h2>
    <div class="card">${sig.length ? `<p class="muted" style="margin-top:0">טווח ה־VDI שקיבלתם לכל סוג ממצא. ככה לומדים מתי לחפור.</p>` + sig.map(s => `<div style="margin-bottom:10px"><div class="row" style="justify-content:space-between"><b>${esc(s.c)}</b><span class="muted">VDI ${s.min}–${s.max}${s.avgD != null ? ' · עומק ממוצע ' + s.avgD + ' ס״מ' : ''} · ${s.n}</span></div>
      <div class="bar"><span style="inset-inline-start:${(s.min - lo) / (hi - lo || 1) * 100}%;width:${Math.max(2, (s.max - s.min) / (hi - lo || 1) * 100)}%;${s.c === JUNK ? 'background:#7f8c8d' : ''}"></span></div></div>`).join('') : '<p class="muted" style="margin:0">רשמו VDI ועומק בכל ממצא, ופה יופיע הטווח לכל סוג.</p>'}</div>
    <div class="card"><b>שטח שנסרק:</b> ${Math.round(D.tracks.reduce((a, t) => a + t.distance * (profById(t.profileId)?.sweep || 1.2), 0)).toLocaleString(LOC)} מ״ר <span class="muted">(מרחק × רוחב סריקה)</span></div>
    <h2 class="sec">הישגים (${BADGES.filter(b => got.has(b.id)).length}/${BADGES.length})</h2>
    <div class="card">${BADGES.map(b => `<div class="badge${got.has(b.id) ? ' got' : ''}" style="margin-bottom:10px"><i>${b.i}</i><div><b>${esc(b.t)}</b><div class="muted">${esc(b.d)}</div></div></div>`).join('')}</div>`;
  Q('#v-stats').insertAdjacentHTML('beforeend', '<button class="acc" id="seasonBtn" style="width:100%;margin:6px 0 16px">📸 סיכום עונה לשיתוף</button>'); Q('#seasonBtn').onclick = seasonSheet;
  bindLogTabs(Q('#v-stats'));
}

/* ---------- more ---------- */
function renderMore() {
  Q('#v-more').innerHTML = `<div id="updBox"></div><h2 class="sec">מדריכים ועזרה</h2><div class="card"><div class="row"><button class="pri" id="mGuides">📚 כל המדריכים</button><button id="mTour">▶ סיור היכרות</button><button id="mBug">🐞 דיווח על תקלה</button>${(window.APP_CONFIG || {}).rescueWhatsApp ? '<button id="mRescue">💍 איבדתם משהו? שירות איתור</button>' : ''}</div><div class="row" style="margin-top:8px"><button id="mPerm">🔐 הרשאות ופרטיות</button><a href="terms.html" target="_blank" rel="noopener"><button>📄 תקנון</button></a><a href="privacy.html" target="_blank" rel="noopener"><button>🔒 מדיניות פרטיות</button></a></div></div>` + cloudHtml() + profilesHtml() + gearHtml() + permitsHtml() + notifHtml() + displayHtml() + offlineHtml() + exportHtml() + `<h2 class="sec">אתרים</h2>
    ${D.sites.map(s => `<div class="card"><h3>${esc(s.name)}</h3><p class="muted">${esc(s.notes || '')}</p><div class="row">
      <button data-a="go" data-id="${esc(s.id)}">פתח במפה</button><a href="${waze(s.lat, s.lng)}" target="_blank" rel="noopener"><button class="acc">ניווט בווייז</button></a><button data-a="del" data-id="${esc(s.id)}">מחק</button></div></div>`).join('')}
    <h2 class="sec">שיתוף עם חברים</h2>
    <div class="card"><p style="margin-top:0">שלחו לחברים קובץ, והם יוכלו לייבא אותו לאפליקציה שלהם.</p><div class="row">
      <button class="acc" id="xSites">שתף אתרים ונקודות</button><button id="xAll">גיבוי מלא (כולל ממצאים)</button><button id="xImp">ייבוא קובץ</button></div></div>
    <h2 class="sec">אזורים אסורים</h2>
    <div class="card">${D.zones.map(z => `<div class="row" style="justify-content:space-between;margin-bottom:6px"><span>⛔ ${esc(z.name)} · ${z.radius} מ׳</span><button data-a="dz" data-id="${esc(z.id)}">מחק</button></div>`).join('') || '<span class="muted">אין</span>'}
      <p class="muted">הוספה: כפתור ⛔ במפה. השתמשו במפת אתרי העתיקות של רשות העתיקות כדי לבדוק אתרים חדשים.</p></div>
    <h2 class="sec">כללי ברזל</h2>
    <div class="card"><ul style="margin:0;padding-inline-start:18px">
      <li>אסור להשתמש בגלאי מתכות באתר עתיקות בלי רישיון מרשות העתיקות.</li>
      <li>לא מחפשים בשמורות טבע, בגנים לאומיים ובבתי עלמין.</li>
      <li>בשדות ובשטחים חקלאיים מחפשים רק באישור החקלאי או בעל הקרקע.</li>
      <li>פריט שנראה עתיק — השאירו אותו במקום, צלמו אותו ודווחו עליו.</li>
      <li>כל בור ממלאים בחזרה, ואת הפסולת לוקחים איתכם.</li></ul></div>
    <p class="muted">הנתונים נשמרים רק בטלפון הזה. כדאי לשמור גיבוי מלא מדי פעם.</p>`;
  const v = Q('#v-more'); groupMore(v);
  v.querySelectorAll('button[data-a]').forEach(b => b.onclick = async () => {
    const id = b.dataset.id;
    if (b.dataset.a === 'go') { await setMeta('site', id); renderSites(); show('map'); goSite(); }
    if (b.dataset.a === 'del') { if (D.sites.length < 2) return toast('צריך להשאיר לפחות אתר אחד'); await removeItem('sites', id, 'למחוק את האתר? (הממצאים נשארים)'); renderSites(); }
    if (b.dataset.a === 'dz') removeItem('zones', id, 'למחוק את האזור האסור?');
  });
  Q('#xSites').onclick = () => exportAll(true);
  Q('#xAll').onclick = () => exportAll(false);
  Q('#xImp').onclick = () => Q('#importFile').click();
  bindCloud(); bindProfiles(); bindGear(); bindPermits(); bindOffline(); bindDisplay(); bindNotif(); bindExport();
  if (typeof updUi === 'function') updUi();
  Q('#mGuides').onclick = () => guidesSheet(); Q('#mTour').onclick = () => tour(0); if (Q('#mRescue')) Q('#mRescue').onclick = () => window.open('find.html', '_blank', 'noopener'); Q('#mBug').onclick = bugReport; Q('#mPerm').onclick = () => consentScreen(true);
}



const moreOpen = new Set();
const MORE_SEC = [['guides','book-open','מדריכים ועזרה',['מדריכים']],['acc','user','חשבון וקבוצות',['חשבון']],['gear','settings','הגלאים והציוד שלי',['הגלאים','רשימת ציוד']],['permits','file-badge','אישורי בעלים',['אישורי']],['places','map-pin','אתרים ואזורים אסורים',['אתרים','אזורים']],['maps','map','מפות לשטח בלי קליטה',['מפות לשטח']],['data','download','ייצוא, גיבוי ושיתוף',['ייצוא','שיתוף']],['notif','bell','התראות',['התראות']],['display','eye','תצוגה בשטח',['תצוגה']],['rules','triangle-alert','כללי ברזל',['כללי']]];
function groupMore(v) {
  const box = {}, order = [];
  let cur = null;
  for (const el of [...v.children]) {
    if (el.matches('h2.sec')) { const t = el.textContent; const sec = MORE_SEC.find(x => x[3].some(k => t.includes(k))) || ['other','list','עוד',[]]; cur = sec[0]; if (!box[cur]) { box[cur] = {sec, els:[]}; order.push(cur); } if (sec[3].length < 2 && box[cur].els.length === 0) { box[cur].els.push(el); el.remove(); continue; } }
    if (cur) { box[cur].els.push(el); el.remove(); }
  }
  const sorted = MORE_SEC.map(x => x[0]).filter(k => box[k]).concat(order.filter(k => !MORE_SEC.some(x => x[0] === k)));
  for (const k of sorted) {
    const {sec, els} = box[k]; const d = document.createElement('details'); d.className = 'set'; d.dataset.sec = k; if (moreOpen.has(k)) d.open = true;
    const hint = k === 'acc' ? (me ? esc(myName()) : 'לא מחובר') : k === 'gear' ? `${profiles().length} גלאים` : k === 'permits' ? `${D.permits.length}` : k === 'places' ? `${D.sites.length} אתרים · ${D.zones.length} אסורים` : '';
    d.innerHTML = `<summary>${ic(sec[1])}<span>${esc(sec[2])}</span>${hint ? `<span class="muted">· ${hint}</span>` : ''}</summary><div></div>`;
    const inner = d.lastElementChild; els.forEach(e => { if (e.matches('h2.sec') && sec[3].length < 2) return; inner.append(e); });
    d.ontoggle = () => d.open ? moreOpen.add(k) : moreOpen.delete(k);
    v.append(d);
  }
}


/* ---------- bug report ---------- */
function errLog() { try { return JSON.parse(localStorage.getItem('errlog') || '[]'); } catch { return []; } }
function bugReport() {
  const errs = errLog();
  openSheet(`<div class="digHead"><h2>🐞 דיווח על תקלה</h2><button class="icb" id="bgX" aria-label="סגור">${ic('x')}</button></div>
    <p class="muted" style="margin:4px 0">מה קרה? מה ניסיתם לעשות, ובאיזה מסך?</p>
    <textarea id="bgT" rows="4" maxlength="800"></textarea>
    <label style="display:flex;gap:10px;align-items:center;color:var(--ink);margin:8px 0"><input type="checkbox" id="bgD" checked style="width:24px;min-height:24px;flex:none"> לצרף פרטים טכניים: גרסה, דפדפן ו־${errs.length} שגיאות אחרונות</label>
    <p class="muted" style="margin:0 0 8px">הפרטים לא כוללים מיקומים, ממצאים או תמונות. כתובות מייל מוסתרות. ההודעה תישלח רק כשתלחצו על "שלח".</p>
    <div class="row"><button class="pri" id="bgS">✉ שלח במייל</button><button id="bgC">📋 העתק</button>${errs.length ? '<button id="bgClr">נקה שגיאות</button>' : ''}</div>`);
  const text = () => {
    let t = `ILDetect v${APP_VER}\n${Q('#bgT').value.trim()}`;
    if (Q('#bgD').checked) t += `\n\n— ${navigator.userAgent}\nlang=${LANG} online=${navigator.onLine} sw=${!!(navigator.serviceWorker && navigator.serviceWorker.controller)} logged=${!!me}\n` + errs.slice(-8).map(e => `[${new Date(e.t).toISOString()}] ${e.v} ${e.view} ${e.m}\n  ${(e.s || '').split('\n').slice(0, 3).join(' | ')}`).join('\n');
    return t;
  };
  Q('#bgX').onclick = closeSheet;
  Q('#bgC').onclick = () => copy(text(), true);
  Q('#bgS').onclick = () => { const mail = CFG.contactEmail || ''; location.href = `mailto:${mail}?subject=${encodeURIComponent('ILDetect — דיווח על תקלה')}&body=${encodeURIComponent(text().slice(0, 1800))}`; };
  if (Q('#bgClr')) Q('#bgClr').onclick = () => { try { localStorage.removeItem('errlog'); } catch {} toast('נוקה'); bugReport(); };
}
