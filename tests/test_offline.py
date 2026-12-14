import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
NET={'on':True,'n':0}
async def tile(r):
    if not NET['on']: return await r.abort()
    NET['n']+=1
    await r.fulfill(path=FX+'photo.png', headers={'Access-Control-Allow-Origin':'*','Content-Type':'image/png'})
BAT="""navigator.getBattery=async()=>({level:0.15,charging:false,addEventListener(){}});"""
async def tilesShown(pg):
    return await pg.evaluate("[...document.querySelectorAll('#map img.leaflet-tile')].filter(i=>i.src.startsWith('blob:')||i.complete&&i.naturalWidth>0).length")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b); await pg.add_init_script(BAT)
    await pg.route('**/*.tile.openstreetmap.org/**', tile); await pg.route('**/server.arcgisonline.com/**', tile)
    await pg.goto('https://app/'); await pg.wait_for_timeout(1500); await pg.evaluate("show('map')"); await pg.wait_for_timeout(2500)
    n=await pg.evaluate("caches.open('tiles-v1').then(c=>c.keys()).then(k=>k.length)")
    ok('אריחים שנצפו נשמרים בטלפון', n>0, n)
    ok('המפה מוצגת מהאריחים', await tilesShown(pg)>0)
    NET['on']=False; await pg.reload(); await pg.wait_for_timeout(1500); await pg.evaluate("show('map')"); await pg.wait_for_timeout(2500)
    ok('בלי קליטה: המפה נפתחת מהאריחים השמורים', await pg.evaluate("[...document.querySelectorAll('#map img.leaflet-tile')].filter(i=>i.src.startsWith('blob:')&&i.naturalWidth>0).length")>0)
    NET['on']=True
    # prepare an area
    await pg.evaluate("map.setView([32.29,34.93],12,{animate:false})"); await pg.wait_for_timeout(500)
    await pg.evaluate("prepArea()"); await pg.wait_for_timeout(600)
    ok('בזום רחוק מבקשים לקרב את המפה', 'קרבו' in await pg.inner_text('#toast'))
    await pg.evaluate("map.setView([32.29,34.93],16,{animate:false})"); await pg.wait_for_timeout(1500)
    n0=NET['n']
    await pg.evaluate("window.__prep=prepArea()")
    await pg.wait_for_function("D.meta.offAreas&&D.meta.offAreas.length===1", timeout=120000)
    ok('הכנת אזור עוברת על 3 רמות זום', NET['n']-n0>40, NET['n']-n0)
    ok('הודעה שהאזור מוכן', 'מוכן' in await pg.inner_text('#toast'))
    ok('המפה חוזרת למקום ולזום המקורי', await pg.evaluate("map.getZoom()")==16)
    a=await pg.evaluate("D.meta.offAreas[0]")
    ok('האזור נרשם עם הגבולות והזום', a['z']==[16,17,18] and len(a['b'])==2, a)
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('details[data-sec=maps]').open=true"); await pg.wait_for_timeout(1200)
    txt=await pg.inner_text('details[data-sec=maps]')
    ok('מסך עוד מציג כמה אריחים שמורים', 'אריחי מפה שמורים' in txt, txt[:300])
    ok('רשימת האזורים שהוכנו', 'אזורים שהוכנו' in txt and await pg.locator('[data-offshow]').count()==1)
    await pg.click('[data-offshow]'); await pg.wait_for_timeout(500)
    ok('"הצג" פותח את האזור במפה', await pg.evaluate("Q('#v-map').classList.contains('on') && map.getBounds().contains([32.29,34.93])"))
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('details[data-sec=maps]').open=true"); await pg.wait_for_timeout(500)
    pg.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.click('#v-more #clrTiles'); await pg.wait_for_timeout(1000)
    ok('ניקוי מוחק את המפות והאזורים', await pg.evaluate("caches.open('tiles-v1').then(c=>c.keys()).then(k=>k.length)")==0 and await pg.evaluate("D.meta.offAreas.length")==0)
    # battery mode
    await pg.evaluate("document.querySelector('details[data-sec=display]').open=true"); await pg.wait_for_timeout(300)
    await pg.select_option('#dsPower','saver'); await pg.wait_for_timeout(300)
    ok('אפשר לבחור מצב חיסכון בסוללה', await pg.evaluate("D.meta.power")=='saver')
    await pg.evaluate("startTrack()"); await pg.wait_for_timeout(2200)
    ok('הסוללה מוצגת בפס העליון', '🔋15%' in await pg.inner_text('#hud'), await pg.inner_text('#hud'))
    ok('אזהרת סוללה חלשה', 'סוללה חלשה' in await pg.inner_text('#toast'))
    await pg.evaluate("stopTrack()"); await pg.wait_for_timeout(500)
    ok('בלי שגיאות', not errs, errs)
    await c.close()
    print('\n'.join(R)); await b.close()
asyncio.run(main())
