import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
AXE=open(NM+'axe-core/axe.min.js').read()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c=await b.new_context(**p.devices['Pixel 7'],service_workers='block',bypass_csp=True,timezone_id='Asia/Jerusalem'); pg=await c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append('CSP '+m.text[:120]) if 'Content Security' in m.text else None)
    async def route(r):
      u=r.request.url
      if u in M: await r.fulfill(path=M[u])
      elif u.startswith('https://app/'): await r.fulfill(path=ROOT+(u[12:].split('?')[0].split('#')[0] or 'index.html'))
      else: await r.abort()
    await pg.route('**/*',route)
    for doc in ['terms','privacy']:
      for L in ['he','en','ru']:
        await pg.goto(f'https://app/{doc}.html?lang={L}'); await pg.wait_for_timeout(500)
        vis=await pg.evaluate("[...document.querySelectorAll('section')].filter(s=>!s.hidden).map(s=>s.dataset.l)")
        mail=await pg.evaluate("[...document.querySelectorAll('.contact')].map(a=>a.textContent)")
        ok(f'{doc} {L}: שפה נכונה וכתובת קשר', vis==[L] and mail and all(m=='erez.dahari@gmail.com' for m in mail), (vis, mail[:1], len(mail)))
        await pg.add_script_tag(content=AXE)
        v=await pg.evaluate("async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+':'+v.nodes.length)")
        ok(f'{doc} {L}: נגישות', not v, v)
      await pg.screenshot(path='/tmp/ildetect-shot.png')
    await pg.click('.lang button[data-set=he]'); ok('החלפת שפה בדף', await pg.evaluate("document.documentElement.dir")=='rtl')
    ok('בלי שגיאות ו־CSP', not [e for e in errs if 'axe' not in e], errs)
    print('\n'.join(R)); await b.close()
asyncio.run(main())
