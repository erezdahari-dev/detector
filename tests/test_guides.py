import asyncio,sys
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for L in ['he','en','ru']:
      c=await b.new_context(**p.devices['Pixel 7'],service_workers='block',bypass_csp=True,timezone_id='Asia/Jerusalem'); pg=await c.new_page(); errs=[]
      pg.on('pageerror',lambda e:errs.append(str(e)))
      async def route(r):
        u=r.request.url
        if u in M: await r.fulfill(path=M[u])
        elif 'open-meteo' in u: await r.fulfill(path=FX+'wx.json',content_type='application/json')
        elif u.startswith('https://app/'): await r.fulfill(path=ROOT+(u[12:].split('?')[0].split('#')[0] or 'index.html'))
        else: await r.abort()
      await pg.route('**/*',route); await pg.add_init_script(f"try{{localStorage.setItem('lang','{L}')}}catch(e){{}}")
      await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
      ok(f'{L}: מסך הרשאות ופרטיות בפתיחה ראשונה', await pg.locator('#consent').is_visible() and await pg.locator('.tour').count()==0)
      ok(f'{L}: אי אפשר להמשיך בלי סימון', await pg.locator('#csGo').is_disabled())
      ct=await pg.inner_text('#consent'); import re as _re
      heb=[l for l in ct.split('\n') if _re.search('[\u05d0-\u05ea]',l) and l.strip()!='עברית']
      ok(f'{L}: מסך ההרשאות מתורגם', L=='he' or not heb, heb[:3])
      await pg.check('#csOk'); await pg.click('#csGo'); await pg.wait_for_timeout(1500)
      ok(f'{L}: האישור נשמר', await pg.evaluate("JSON.parse(localStorage.getItem('consent')).v")>=1 and await pg.locator('#consent').count()==0)
      ok(f'{L}: סיור נפתח בפעם הראשונה', await pg.locator('.tour').count()==1)
      await pg.screenshot(path='/tmp/ildetect-shot.png')
      for k in range(6): await pg.click('#tNext'); await pg.wait_for_timeout(150)
      ok(f'{L}: סיור נסגר', await pg.locator('#sheet.on').count()==0)
      await pg.reload(); await pg.wait_for_timeout(2000); ok(f'{L}: סיור לא חוזר', await pg.locator('.tour').count()==0)
      await pg.click('#hGuides'); await pg.wait_for_timeout(300); n=await pg.locator('[data-g]').count(); ok(f'{L}: 15 מדריכים', n==15, n)
      await pg.click('[data-g=law]'); await pg.wait_for_timeout(300); txt=await pg.inner_text('#sheetBody'); await pg.screenshot(path='/tmp/ildetect-shot.png')
      ok(f'{L}: מדריך החוק נפתח', ('1700' in txt) and ('15' in txt))
      heb=await pg.evaluate("(()=>{const o=[];const w=document.createTreeWalker(document.querySelector('#sheetBody'),NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(/[\\u05D0-\\u05EA]/.test(n.nodeValue))o.push(n.nodeValue.trim());return o})()")
      ok(f'{L}: בלי עברית במדריך', L=='he' or not heb, heb[:3])
      await pg.click('#gNext'); await pg.wait_for_timeout(200); await pg.click('#gBack'); await pg.wait_for_timeout(200)
      ok(f'{L}: ניווט בין מדריכים', await pg.locator('[data-g]').count()==15)
      ok(f'{L}: בלי שגיאות', not errs, errs); await c.close()
    print('\n'.join(R)); await b.close()
asyncio.run(main())
