/* ---------- Android app (Capacitor): background track, steps, sign-in return, back button ---------- */
/* On the website this file does nothing. */
(() => {
  if (!IS_NATIVE) return;
  const Cap = window.Capacitor;
  const Field = Cap.registerPlugin('Field'), AppP = Cap.registerPlugin('App'), Browser = Cap.registerPlugin('Browser');

  /* Track: the phone records GPS points and steps in a service that keeps running with the screen off.
     While the app is open it collects them every few seconds; when it comes back it collects everything missed. */
  let drainT = null, lastTs = 0;
  async function drain() {
    if (!rec) return;
    let r;
    try { r = await Field.drain(); } catch (e) { return logErr('native drain: ' + (e?.message || e)); }
    if (!rec) return;
    for (const [lat, lng, acc, ts] of (r.points || [])) {
      if (ts <= lastTs) continue;
      lastTs = ts;
      onPos({coords:{latitude:lat, longitude:lng, accuracy:acc}, timestamp:ts, nat:true});
    }
    if (typeof r.steps === 'number' && r.steps >= 0) rec.steps = r.steps;
  }
  const webStart = startTrack, webStop = stopTrack;
  startTrack = async function () {
    await webStart();
    lastTs = 0;
    try {
      const r = await Field.start({title:T('ILDetect מקליט מסלול'), text:T('המסלול נשמר גם כשהמסך כבוי'), interval:saverOn() ? 8000 : 2000, minDist:saverOn() ? 5 : 0});
      if (!r.location) toast('בלי הרשאת מיקום המסלול לא יירשם ברקע', 4000);
      if (r.steps && rec) rec.steps = 0;
    } catch (e) { logErr('native start: ' + (e?.message || e)); }
    clearInterval(drainT); drainT = setInterval(drain, 3000);
  };
  stopTrack = async function () {
    clearInterval(drainT); drainT = null;
    await drain();
    try { await Field.stop(); } catch {}
    return webStop();
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') drain(); });

  /* Alerts reach the phone's notifications (and a paired watch): ask once for permission, after the permissions screen. */
  setTimeout(async () => {
    if (!notifCfg().sys || D.meta.notifAsked) return;
    try { await Field.notifyPermission(); } catch {}
    setMeta('notifAsked', 1);
  }, 6000);

  /* Sign-in: Google and the e-mail link come back to the app as app.ildetect://auth?code=… */
  let pending = null;
  async function finishAuth(url) {
    if (!url || !url.startsWith('app.ildetect://auth')) return;
    try { await Browser.close(); } catch {}
    const u = new URL(url.replace('app.ildetect://', 'https://x/'));
    const h = new URLSearchParams(u.hash.slice(1));
    const err = u.searchParams.get('error_description') || h.get('error_description');
    if (err) return toast('ההתחברות נכשלה: ' + err, 5000);
    const code = u.searchParams.get('code');
    if (!code) return;
    if (!sb) { pending = code; return; }
    const {error} = await sb.auth.exchangeCodeForSession(code);
    toast(error ? 'ההתחברות נכשלה: ' + error.message : 'התחברתם בהצלחה', 4000);
  }
  AppP.addListener('appUrlOpen', e => finishAuth(e.url));
  AppP.getLaunchUrl().then(r => finishAuth(r?.url)).catch(() => {});
  // The server connection starts after the permissions screen; finish a sign-in that arrived before it.
  const waitSb = setInterval(async () => {
    if (!sb || !pending) return;
    clearInterval(waitSb);
    const code = pending; pending = null;
    const {error} = await sb.auth.exchangeCodeForSession(code);
    toast(error ? 'ההתחברות נכשלה: ' + error.message : 'התחברתם בהצלחה', 4000);
  }, 500);
  setTimeout(() => { if (!pending) clearInterval(waitSb); }, 120000);

  /* Back button: close the open sheet, then go to Home, then leave the app in the background. */
  AppP.addListener('backButton', () => {
    if (Q('#sheet').classList.contains('on')) return closeSheet();
    if (!Q('#v-home').classList.contains('on')) return show('home');
    AppP.minimizeApp();
  });
})();
