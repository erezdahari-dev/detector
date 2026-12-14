import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
SPY="""window.__vib=[]; navigator.vibrate=(p)=>{window.__vib.push(p);return true};
window.__sys=[]; (()=>{const N=function(t,o){window.__sys.push([t,o&&o.body])}; N.permission='granted'; N.requestPermission=async()=>'granted'; window.Notification=N;})();"""
async def notifSec(pg):
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300)
    await pg.evaluate("(()=>{const d=document.querySelector('details[data-sec=notif]'); if(d) d.open=true})()"); await pg.wait_for_timeout(200)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b); await pg.add_init_script(SPY)
    await pg.goto('https://app/'); await pg.wait_for_timeout(3000)
    await notifSec(pg)
    ok('מסך התראות במסך עוד', await pg.locator('details[data-sec=notif]').count()==1 and await pg.locator('#nOn').is_visible())
    st=await pg.evaluate("[...document.querySelectorAll('#nOn,[data-nk],#nVib,#nSound,#nSys')].map(x=>x.id+':'+x.checked)")
    ok('ברירות מחדל: הכול פועל, צליל והתראות טלפון כבויים', all(x.endswith('true') for x in st if not x.startswith(('nSound','nSys'))) and 'nSound:false' in st and 'nSys:false' in st, st)
    # zone off -> no vibration, banner still shown
    await pg.uncheck('#nk-zone'); await pg.wait_for_timeout(200)
    await pg.evaluate("window.__vib=[]; D.zones.push({id:'zt',name:'אזור בדיקה',lat:pos.lat,lng:pos.lng,radius:60}); checkZones()")
    ok('התראת אזור כבויה: בלי רטט', await pg.evaluate("window.__vib.length")==0)
    ok('הפס האדום עדיין מוצג', await pg.evaluate("document.getElementById('warn').classList.contains('on')"))
    await pg.check('#nk-zone'); await pg.wait_for_timeout(200)
    await pg.evaluate("inZones.clear(); window.__vib=[]; checkZones()")
    ok('התראת אזור פועלת: רטט', await pg.evaluate("window.__vib.length")==1)
    await pg.uncheck('#nVib'); await pg.wait_for_timeout(200)
    await pg.evaluate("inZones.clear(); window.__vib=[]; checkZones()")
    ok('רטט כבוי: בלי רטט', await pg.evaluate("window.__vib.length")==0)
    await pg.check('#nVib')
    # master off
    await pg.uncheck('#nOn'); await pg.wait_for_timeout(200)
    ok('מתג ראשי כבוי נועל את האפשרויות', await pg.evaluate("document.getElementById('nBody').disabled"))
    ok('מתג ראשי כבוי: אין התראות', await pg.evaluate("[notify('zone','x','',[1]),notify('sun','x','',[1]),notify('due','x','',[1]),notify('arrive','x','',[1]),notify('group','x','',[1])].every(v=>v===false)"))
    await pg.check('#nOn'); await pg.uncheck('#nk-due'); await pg.wait_for_timeout(200)
    ok('כיבוי התראת חזרה מציג אזהרה', 'הגיבוי היחיד' in await pg.inner_text('#toast'))
    ok('רק התראת החזרה כבויה', await pg.evaluate("notify('due','x')===false && notify('sun','x')===true"))
    await pg.check('#nk-due')
    # system notifications
    await pg.check('#nSys'); await pg.wait_for_timeout(300)
    ok('התראות טלפון הופעלו', await pg.evaluate("notifCfg().sys===true"))
    await pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'}); window.__sys=[]; notify('sun','🌅 השקיעה מתקרבת','בדיקה',[1])"); await pg.wait_for_timeout(300)
    s=await pg.evaluate("window.__sys")
    ok('ברקע: נשלחת התראת טלפון', len(s)==1 and 'השקיעה' in s[0][0], s)
    await pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'}); window.__sys=[]; notify('sun','x','y',[1])"); await pg.wait_for_timeout(200)
    ok('בחזית: בלי התראת טלפון כפולה', await pg.evaluate("window.__sys.length")==0)
    await pg.click('#nTest'); await pg.wait_for_timeout(300)
    ok('כפתור בדיקה', 'כך נראית התראה' in await pg.inner_text('#toast') and await pg.evaluate("window.__sys.length")==1)
    # group news
    await pg.evaluate("setMeta('notifSeen', new Date(Date.now()-60000).toISOString())")
    await pg.evaluate("window.__T.shared.push({id:'s-new',group_id:'g1',owner:'u-2',kind:'find',created_at:new Date().toISOString(),data:{by:'דני',title:'מטבע מנדט'}}); window.__T.shared.push({id:'s-mine',group_id:'g1',owner:'u-me',kind:'find',created_at:'2026-01-01',data:{}}); window.__T.comments.push({id:'c9',shared_id:'s-mine',user_id:'u-2',display_name:'דני',body:'יפה',created_at:new Date().toISOString()})")
    await pg.evaluate("pollGroupNews()"); await pg.wait_for_timeout(800)
    tt=await pg.inner_text('#toast')
    ok('התראת פעילות בקבוצה', '2 עדכונים חדשים בקבוצה' in tt, tt)
    await pg.evaluate("document.getElementById('toast').textContent=''; pollGroupNews()"); await pg.wait_for_timeout(800)
    ok('אותה פעילות לא מתריעה פעמיים', 'עדכונים' not in await pg.inner_text('#toast'))
    await pg.uncheck('#nk-group'); await pg.wait_for_timeout(200)
    await pg.evaluate("window.__T.shared.push({id:'s-new2',group_id:'g1',owner:'u-2',kind:'lost',created_at:new Date(Date.now()+5000).toISOString(),data:{what:'טבעת'}}); document.getElementById('toast').textContent=''; pollGroupNews()"); await pg.wait_for_timeout(800)
    ok('פעילות בקבוצה כבויה: בלי התראה', 'אבד לי' not in await pg.inner_text('#toast'))
    # persisted
    await pg.reload(); await pg.wait_for_timeout(2500); await notifSec(pg)
    ok('ההגדרות נשמרות', not await pg.locator('#nk-group').is_checked() and await pg.locator('#nk-zone').is_checked())
    ok('בלי שגיאות', not errs, errs); await c.close()
    print('\n'.join(R)); await b.close()
asyncio.run(main())
