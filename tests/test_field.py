import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    c,pg,errs,t=await mk(b, fake=False)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2000); await pg.select_option('#hSite','kadima'); await pg.wait_for_timeout(800)
    await pg.click('#hGo'); await pg.wait_for_timeout(300)
    ok('בחירת גלאי מהירה במסך היציאה', await pg.locator('#ssQ').count()==1)
    await pg.select_option('#ssQ','Minelab Equinox 800'); await pg.click('#ssAll')
    ok('סמן הכל', await pg.evaluate("[...document.querySelectorAll('[data-gc]')].every(c=>c.checked)"))
    await pg.click('#ssGo'); await pg.wait_for_timeout(1500)
    for k in range(1,5): await c.set_geolocation({'latitude':32.2879+k*0.0001,'longitude':34.9275,'accuracy':5}); await pg.wait_for_timeout(500)
    # junk + undo
    await pg.click('#bDig'); await pg.click('[data-k="1"]'); await pg.click('#dJ'); await pg.wait_for_timeout(300)
    print('TOAST:', await pg.inner_html('#toast'), errs)
    n1=len(await idb(pg,'finds')); await pg.click('#toast button'); await pg.wait_for_timeout(500); n2=len(await idb(pg,'finds'))
    ok('ביטול חפירה אחרונה', n1==1 and n2==0, (n1,n2))
    # repeat hint
    await pg.click('#bDig'); await pg.click('[data-k="5"]'); await pg.click('#dN'); await pg.wait_for_timeout(300)
    await pg.click('#bDig'); await pg.wait_for_timeout(200); h=await pg.inner_text('#sheetBody'); ok('התראת "כבר חפרת כאן"', 'כבר חפרתם כאן' in h); await pg.click('#dX')
    # long press dig
    await pg.click('#map', button='right', position={'x':120,'y':300}); await pg.wait_for_timeout(300)
    ok('חפירה בלחיצה ארוכה על המפה', 'בנקודה שנבחרה במפה' in await pg.inner_text('#sheetBody')); await pg.click('[data-k="7"]'); await pg.click('#dJ'); await pg.wait_for_timeout(300)
    # car nav via HUD
    await pg.click('#hud'); await pg.wait_for_timeout(300)
    ok('ניווט לרכב מה־HUD', 'הרכב' in await pg.inner_text('#navName')); await pg.click('#navClose')
    # badge deferred
    await pg.click('#bDig'); await pg.click('[data-k="8"]'); await pg.click('#dF'); await pg.fill('#fT','מטבע'); await pg.click('#fOk'); await pg.wait_for_timeout(1500)
    tt=await pg.inner_text('#toast'); ok('הישגים לא קופצים באמצע יציאה', 'הישג' not in tt, tt)
    await pg.click('#bTrack'); await pg.wait_for_timeout(1000)
    sm=await pg.inner_text('#sheetBody'); ok('הישגים בסיכום', 'הישגים חדשים' in sm); ok('ממצא היום בסיכום', 'הממצא של היום' in sm)
    await pg.screenshot(path='/tmp/ildetect-shot.png'); await pg.click('#osX')
    await pg.click('nav [data-v=home]'); await pg.wait_for_timeout(300); await pg.click('#hGo'); await pg.wait_for_timeout(300)
    ok('הציוד נזכר מהיציאה הקודמת', await pg.evaluate("[...document.querySelectorAll('[data-gc]')].every(c=>c.checked)"))
    ok('פרופיל נוצר מהבחירה המהירה', await pg.locator('#ssP').count()==1)
    await pg.click('#ssX'); await pg.click('#qNav'); await pg.wait_for_timeout(300)
    ok('הרכב ברשימת הניווט', 'הרכב' in await pg.inner_text('#sheetBody'))
    ok('אין שגיאות', not errs, errs)
    print('\n'.join(R)); await b.close()
asyncio.run(main())
