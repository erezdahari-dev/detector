import asyncio
from common import *
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300)
    m=await pg.inner_text('#updBox')
    ok('במסך "עוד" מוצגת הגרסה הנוכחית', await pg.evaluate("APP_VER") in m, m)
    ok('יש כפתור "בדוק עדכונים"', await pg.locator('#updChk').count()==1)
    await pg.click('#updChk'); await pg.wait_for_timeout(300)
    ok('בדיקה בלי Service Worker מציגה את הגרסה', await pg.evaluate("APP_VER") in await pg.inner_text('#toast'))
    await pg.evaluate("window.__sw=null; swFound({postMessage(m){window.__sw=m}})"); await pg.wait_for_timeout(200)
    ok('גרסה חדשה: הודעה עם כפתור עדכן', 'גרסה חדשה זמינה' in await pg.inner_text('#toast') and await pg.locator('#toast button').count()==1)
    ok('גרסה חדשה: כרטיס עדכון במסך "עוד"', await pg.locator('#updGo').is_visible())
    await pg.evaluate("window.__rl=0; location.reload=()=>{window.__rl++}")
    await pg.click('#updGo'); await pg.wait_for_timeout(300)
    ok('לחיצה על עדכן מפעילה את הגרסה החדשה', await pg.evaluate("window.__sw")=='skipWaiting' and await pg.evaluate("userUpdate"))
    ok('אין שגיאות', not errs, errs)
    await b.close()
  print('\n'.join(R))
asyncio.run(main())
