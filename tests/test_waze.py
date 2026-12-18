import asyncio
from common import *
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); c,pg,errs,t=await mk(b)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    ok('בלי אתר נבחר אין כפתור ווייז בבית', await pg.locator('#hWaze').count()==0)
    await pg.evaluate("async()=>{await put('pois',{id:'tp',siteId:'hadera',name:'חנייה לבדיקה',type:'חנייה',lat:32.436858,lng:34.897788,notes:'',ts:1});await loadAll();await setSite('hadera');show('home');await renderHome()}"); await pg.wait_for_timeout(400)
    ok('ווייז בבית מוביל לחניית האתר', '32.436858,34.897788' in (await pg.get_attribute('#hWaze','href') or ''), await pg.get_attribute('#hWaze','href'))
    a=await pg.locator('#hGo').bounding_box(); w=await pg.locator('#hWaze').bounding_box()
    ok('ווייז באותה שורה עם התחל יציאה', abs(a['y']-w['y'])<3 and w['height']>=44, (a,w))
    await pg.screenshot(path='/tmp/home.png')
    ok('אתר בלי חנייה קרובה: ווייז לאתר עצמו', await pg.evaluate("(()=>{const d=driveTo({id:'x',lat:30,lng:35});return d.lat===30&&d.lng===35})()"))
    await pg.evaluate("()=>{show('map');map.setView([32.436858,34.897788],16);drawMap();layers.pois.eachLayer(l=>{if(l.getLatLng&&Math.abs(l.getLatLng().lat-32.436858)<1e-7)l.openPopup()})}"); await pg.wait_for_timeout(700)
    ok('ווייז בחלון הנקודה במפה', '32.436858,34.897788' in (await pg.get_attribute('.leaflet-popup .wzBtn','href') or ''))
    await pg.screenshot(path='/tmp/poi.png')
    await pg.evaluate("()=>{show('more');renderMore()}"); await pg.wait_for_timeout(300)
    m=await pg.inner_text('#updBox'); ok('הגרסה מוצגת בלי v50', '1.0' in m and '50' not in m, m)
    ok('אין שגיאות', not errs, errs); await b.close()
  print('\n'.join(R))
asyncio.run(main())
