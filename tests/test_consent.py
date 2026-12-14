import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); c,pg,errs,t=await mk(b, fake=False)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300); await pg.click('details[data-sec=acc] summary')
    ok('תיבת הסכמה בכניסה', await pg.locator('#cAgree').count()==1)
    await pg.fill('#cMail','a@b.com'); await pg.click('#cMailOk'); await pg.wait_for_timeout(300)
    ok('בלי הסכמה — חסום', 'לאשר את התקנון' in await pg.inner_text('#toast'))
    await pg.click('details[data-sec=guides] summary'); ok('קישורי תקנון ופרטיות במסך עוד', await pg.locator('a[href="terms.html"]').count()>=1 and await pg.locator('a[href="privacy.html"]').count()>=1)
    ok('בלי שגיאות', not errs, errs); print('\n'.join(R)); await b.close()
asyncio.run(main())
