import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
# A stand-in for the Android app's native layer (Capacitor), so the app code can be tested in a browser.
CAP="""window.__cap={calls:[],pts:[],steps:-1,ls:{}};
window.Capacitor={isNativePlatform:()=>true, registerPlugin:n=>({
  start:async o=>{__cap.calls.push(['start',o.title,o.interval]); return {location:true, steps:true}},
  stop:async()=>{__cap.calls.push(['stop'])},
  drain:async()=>{const p=__cap.pts; __cap.pts=[]; return {points:p, steps:__cap.steps, running:true}},
  open:async o=>{__cap.calls.push(['open',o.url])}, close:async()=>{__cap.calls.push(['close'])},
  addListener:async(ev,cb)=>{__cap.ls[ev]=cb; return {remove(){}}},
  getLaunchUrl:async()=>({}), notify:async o=>{__cap.calls.push(['notify',o.title,o.tag]); return {shown:true}}, notifyPermission:async()=>{__cap.calls.push(['perm']); return {granted:true}}, minimizeApp:()=>{__cap.calls.push(['min'])}})};"""
B=(32.2879,34.9275)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b); await pg.add_init_script(CAP)
    await pg.goto('https://app/'); await pg.wait_for_timeout(3000)
    ok('האפליקציה מזהה שהיא רצה כאפליקציית אנדרואיד', await pg.evaluate("IS_NATIVE===true"))
    await pg.evaluate("startTrack()"); await pg.wait_for_timeout(600)
    ok('התחלת מעקב מפעילה הקלטה ברקע', await pg.evaluate("__cap.calls.some(x=>x[0]==='start')"))
    ok('מצב רגיל: נקודה כל 2 שניות', await pg.evaluate("__cap.calls.find(x=>x[0]==='start')[2]")==2000)
    ok('ההודעה אומרת שאפשר לכבות את המסך', 'לכבות את המסך' in await pg.inner_text('#toast'))
    n0=await pg.evaluate("rec.points.length")
    now=await pg.evaluate("Date.now()")
    pts=[[B[0]+i*0.0001,B[1],5,now+i*2000] for i in range(1,5)]
    await pg.evaluate("p=>{__cap.pts=p; __cap.steps=42}", pts)
    # the browser's own GPS reading does not draw the track while recording natively
    await c.set_geolocation({'latitude':B[0]+0.01,'longitude':B[1]+0.01,'accuracy':5}); await pg.wait_for_timeout(3600)
    ok('נקודות מהשירות נכנסות למסלול', await pg.evaluate("rec.points.length")==n0+4, await pg.evaluate("rec.points.length"))
    ok('ה-GPS של הדפדפן לא מצייר את המסלול בזמן הקלטה', await pg.evaluate("rec.points.every(p=>Math.abs(p[1]-34.9275)<0.001)"))
    ok('הצעדים נקלטים', await pg.evaluate("rec.steps")==42)
    await pg.evaluate("updHud()")
    ok('הצעדים מוצגים בפס העליון', '🚶 42' in await pg.inner_text('#hud'), await pg.inner_text('#hud'))
    await pg.evaluate("p=>{__cap.pts=p}", [[B[0]+0.0009,B[1],5,now+1000]])
    await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(500)
    ok('נקודה ישנה (לפי הזמן) לא נכנסת', await pg.evaluate("rec.points.length")==n0+4)
    await pg.evaluate("__cap.steps=57"); await pg.evaluate("stopTrack()"); await pg.wait_for_timeout(1200)
    ok('עצירה מפסיקה את ההקלטה ברקע', await pg.evaluate("__cap.calls.some(x=>x[0]==='stop')"))
    sm=await pg.inner_text('#sheet')
    ok('סיכום היציאה מציג צעדים', '57' in sm and 'צעדים' in sm, sm[:200])
    ok('הצעדים נשמרים עם המסלול', await pg.evaluate("D.tracks[D.tracks.length-1].steps")==57)
    await pg.evaluate("closeSheet()")
    # sign-in goes through a browser tab and comes back to the app
    await pg.evaluate("signIn()"); await pg.wait_for_timeout(300)
    o=await pg.evaluate("window.__oauth")
    ok('התחברות Google חוזרת לאפליקציה', o and o['options']['redirectTo']=='app.ildetect://auth' and o['options'].get('skipBrowserRedirect') is True, o)
    ok('ההתחברות נפתחת בלשונית דפדפן', await pg.evaluate("__cap.calls.some(x=>x[0]==='open'&&x[1]==='https://accounts.example/o')"))
    await pg.evaluate("__cap.ls.appUrlOpen({url:'app.ildetect://auth?code=abc123'})"); await pg.wait_for_timeout(400)
    ok('קוד ההתחברות מומר לחיבור', await pg.evaluate("window.__code")=='abc123')
    ok('לשונית הדפדפן נסגרת', await pg.evaluate("__cap.calls.some(x=>x[0]==='close')"))
    ok('הודעת הצלחה', 'התחברתם' in await pg.inner_text('#toast'))
    await pg.evaluate("__cap.ls.appUrlOpen({url:'app.ildetect://auth#error=access_denied&error_description=denied'})"); await pg.wait_for_timeout(300)
    ok('שגיאת התחברות מוצגת', 'נכשלה' in await pg.inner_text('#toast'))
    await pg.evaluate("__code=null; __cap.ls.appUrlOpen({url:'https://evil.example/?code=zzz'})"); await pg.wait_for_timeout(300)
    ok('קישור זר לא מחבר', await pg.evaluate("window.__code")!='zzz')
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('#v-more #cMail') && (document.querySelector('#v-more #cMail').value='a@b.co')")
    if await pg.locator('#v-more #cMailOk').count():
        await pg.evaluate("emailSignIn()"); await pg.wait_for_timeout(300)
        ok('קישור המייל חוזר לאפליקציה', await pg.evaluate("window.__otp && window.__otp.options.emailRedirectTo")=='app.ildetect://auth')
    else: ok('קישור המייל חוזר לאפליקציה', await pg.evaluate("AUTH_BACK")=='app.ildetect://auth')
    await pg.evaluate("closeSheet()")
    # alerts go to the phone's notifications (and from there to a paired watch)
    await pg.wait_for_timeout(3500)
    ok('האפליקציה מבקשת הרשאת התראות פעם אחת', await pg.evaluate("__cap.calls.filter(x=>x[0]==='perm').length")==1)
    await pg.evaluate("notify('zone','⛔ אזור אסור','בדיקה',[100])"); await pg.wait_for_timeout(300)
    ok('התראה נשלחת להתראות הטלפון גם כשהאפליקציה פתוחה', await pg.evaluate("__cap.calls.some(x=>x[0]==='notify'&&x[2]==='zone')"))
    await pg.evaluate("setMeta('notif',{...notifCfg(),sys:false})"); await pg.evaluate("__cap.calls=[]; notify('sun','🌅 שקיעה','')"); await pg.wait_for_timeout(300)
    ok('כשההתראות בטלפון כבויות לא נשלחת התראה', not await pg.evaluate("__cap.calls.some(x=>x[0]==='notify')"))
    await pg.evaluate("setMeta('notif',{...notifCfg(),sys:true})")
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('details[data-sec=notif]').open=true"); await pg.wait_for_timeout(500)
    ok('בהגדרות: "התראה בטלפון ובשעון"', 'בטלפון ובשעון' in await pg.inner_text('details[data-sec=notif]'))
    await pg.evaluate("__cap.calls=[]"); await pg.click('#nTest'); await pg.wait_for_timeout(300)
    ok('"נסו התראה" שולח התראה לטלפון ולשעון', await pg.evaluate("__cap.calls.some(x=>x[0]==='notify'&&x[2]==='test')"))
    # Android back button
    await pg.evaluate("guidesSheet()"); await pg.wait_for_timeout(300)
    await pg.evaluate("__cap.ls.backButton()"); await pg.wait_for_timeout(200)
    ok('כפתור חזור סוגר חלון פתוח', not await pg.evaluate("Q('#sheet').classList.contains('on')"))
    await pg.evaluate("show('map')"); await pg.evaluate("__cap.ls.backButton()"); await pg.wait_for_timeout(200)
    ok('כפתור חזור מחזיר למסך הבית', await pg.evaluate("Q('#v-home').classList.contains('on')"))
    await pg.evaluate("__cap.ls.backButton()")
    ok('במסך הבית כפתור חזור ממזער את האפליקציה', await pg.evaluate("__cap.calls.some(x=>x[0]==='min')"))
    ok('בלי שגיאות', not errs, errs); await c.close()
    # the website is unchanged
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    await pg.evaluate("startTrack()"); await pg.wait_for_timeout(400)
    ok('באתר: אין מצב אפליקציה וההודעה הרגילה נשארת', await pg.evaluate("IS_NATIVE===false") and 'דלוק' in await pg.inner_text('#toast'))
    await pg.evaluate("stopTrack()"); await c.close()
    print('\n'.join(R)); await b.close()
asyncio.run(main())
