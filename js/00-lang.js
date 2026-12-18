// ILDetect · 00-lang
/* ---------- version & local error log ---------- */
const APP_VER = '1.0'; // המספר שהמשתמש רואה. מספר המטמון הטכני (SHELL) נמצא ב-sw.js
const IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const logErr = (msg, src) => { try {
  const clean = x => String(x || '').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]').slice(0, 400);
  const a = JSON.parse(localStorage.getItem('errlog') || '[]');
  a.push({t:Date.now(), m:clean(msg), s:clean(src), v:APP_VER, view:(document.querySelector('.view.on') || {}).id || ''});
  localStorage.setItem('errlog', JSON.stringify(a.slice(-30)));
} catch (e) {} };
addEventListener('error', e => { if (e.message) logErr(e.message, (e.error && e.error.stack) || `${e.filename}:${e.lineno}`); });
addEventListener('unhandledrejection', e => { const r = e.reason; logErr('unhandled: ' + ((r && r.message) || r), r && r.stack); });
/* ---------- languages ---------- */
const LANGS = {he:['עברית','he-IL','rtl'], en:['English','en-GB','ltr'], ru:['Русский','ru-RU','ltr']};
const LANG = (() => { let l = null; try { l = localStorage.getItem('lang'); } catch {} if (!LANGS[l]) { const n = (navigator.language || '').slice(0, 2); l = n === 'ru' ? 'ru' : 'he'; } return l; })();
const LOC = LANGS[LANG][1], SRL = {he:'he-IL', en:'en-US', ru:'ru-RU'}[LANG];
document.documentElement.lang = LANG; document.documentElement.dir = LANGS[LANG][2];
try { history.scrollRestoration = 'manual'; } catch {} window.scrollTo(0, 0); addEventListener('load', () => { window.scrollTo(0, 0); document.querySelectorAll('.view').forEach(v => v.scrollTop = 0); });
const TR = (() => {
  if (LANG === 'he' || !window.I18N_DICT) return null;
  const k = LANG === 'en' ? 0 : 1, H = /[א-ת]/, HG = /[א-ת]/g, NUM = /\d+(?:[.,]\d+)?/g;
  const exact = new Map(Object.entries(window.I18N_DICT).map(([he, t]) => [he, t[k]]));
  const UNITS = ['ס״מ','מ׳','ק״מ','דק׳','מ״ר','מ״מ','ק״ג','שע׳'];
  const keys = [...exact.keys()].filter(he => (he.match(HG) || []).length > 3 || UNITS.includes(he)).sort((a, b) => b.length - a.length);
  const rx = new RegExp('(?<![א-ת])(?:' + keys.map(he => he.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{n\\\}/g, '\\d+(?:[.,]\\d+)?')).join('|') + ')(?![א-ת])', 'g');
  const norm = s => s.replace(NUM, '{n}'), fill = (t, s) => { const nums = s.match(NUM) || []; let i = 0; return t.replace(/\{n\}/g, () => nums[i++] ?? ''); };
  const cache = new Map();
  return s => {
    if (!s || !H.test(s)) return s; if (cache.has(s)) return cache.get(s);
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim(); let out;
    const e = exact.get(norm(core));
    if (e != null) out = lead + fill(e, core) + trail;
    else { const r = core.replace(rx, m => { const t = exact.get(norm(m)); return t == null ? m : fill(t, m); }); const before = (core.match(HG) || []).length, after = (r.match(HG) || []).length; out = after > before * 0.6 ? s : lead + r + trail; }
    if (cache.size > 4000) cache.clear(); cache.set(s, out); return out;
  };
})();
const T = s => TR ? TR(s) : s;
if (TR) {
  const ATTR = ['placeholder', 'aria-label', 'title', 'alt'];
  const trNode = n => {
    if (n.nodeType === 3) { const p = n.parentNode; if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.closest?.('[data-notr]'))) return; const v = n.nodeValue, t = TR(v); if (t !== v) { if (p && p.nodeName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.textContent); n.nodeValue = t; } return; }
    if (n.nodeType !== 1 || n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE' || n.hasAttribute('data-notr')) return;
    for (const a of ATTR) { const v = n.getAttribute(a); if (v) { const t = TR(v); if (t !== v) n.setAttribute(a, t); } }
    for (const c of n.childNodes) trNode(c);
  };
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(trNode); else trNode(m.target); } })
    .observe(document.documentElement, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:ATTR});
  trNode(document.body);
  const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { return ft.call(this, T(String(t)), ...a); };
  const pr = window.prompt.bind(window); window.prompt = (m, d) => pr(T(m), d);
}
const Q = s => document.querySelector(s);
{ const fc = document.getElementById('fontCss'); if (fc) { if (fc.sheet) fc.media = 'all'; else fc.addEventListener('load', () => fc.media = 'all'); } }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const toast = (t, ms = 2600, act) => { const e = Q('#toast'); e.textContent = t; if (act) { const b = document.createElement('button'); b.textContent = act.label; b.onclick = () => { e.classList.remove('on'); act.fn(); }; e.append(b); } e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); };
const fmtDate = ts => new Date(ts).toLocaleString(LOC, {day:'numeric', month:'numeric', year:'2-digit', hour:'2-digit', minute:'2-digit'});
const fmtDur = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' דק׳' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' שע׳'; };
const fmtKm = m => m < 1000 ? Math.round(m) + ' מ׳' : (m / 1000).toFixed(2) + ' ק״מ';
const hav = (a, b) => { const R = 6371000, r = Math.PI / 180; const dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

const CATS = ['מטבע','תכשיט','כפתור / סיכה','כלי / חלק מתכת','תרמיל / קליע','אולי עתיק — לדווח','פסולת','אות שווא','אחר'];
const NOISE = 'אות שווא';
const isJunk = f => f.cat === 'פסולת' || f.cat === NOISE;
const JUNK = 'פסולת', OLD = 'אולי עתיק — לדווח';
const METALS = ['לא ידוע','ברזל','נחושת / ברונזה','אלומיניום','כסף','זהב','סגסוגת'];
const POI_TYPES = ['חנייה','אזור מבטיח','לבדוק שוב','מקום ישיבה / פיקניק','סכנה / מכשול','אחר'];

