import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/find.html'); await pg.wait_for_timeout(800)
    txt=await pg.inner_text('main')
    ok('עמוד השירות נפתח בעברית', 'נמצא את זה בשבילכם' in txt and '150 ₪' in txt)
    ok('בלי מספר וואטסאפ: "ייפתח בקרוב" והכפתורים כבויים', 'ייפתח בקרוב' in txt and await pg.evaluate("document.querySelector('a.cta').getAttribute('aria-disabled')")=='true')
    await pg.click('[data-set=en]'); ok('אנגלית', "We'll find it" in await pg.inner_text('main'))
    await pg.click('[data-set=ru]'); ok('רוסית', 'Мы найдём' in await pg.inner_text('main'))
    await pg.route('**/config.js', lambda r: r.fulfill(body="window.APP_CONFIG={rescueWhatsApp:'050-123-4567',rescueName:'ארז · ILDetect'};", content_type='text/javascript'))
    await pg.goto('https://app/find.html?lang=he'); await pg.wait_for_timeout(800)
    href=await pg.evaluate("document.querySelector('section[data-l=he] a.cta').href")
    ok('הכפתור פותח וואטסאפ למספר בפורמט בינלאומי', href.startswith('https://wa.me/972501234567?text='), href)
    ok('השם מופיע בעמוד', 'ארז · ILDetect' in await pg.inner_text('.foot'))
    opened=[]
    await pg.expose_function('__op', lambda u: opened.append(u))
    await pg.evaluate("window.open=(u)=>{__op(u)}")
    msgs=[]; pg.on('dialog', lambda d: (msgs.append(d.message), asyncio.ensure_future(d.accept())))
    f='section[data-l=he] form'
    await pg.click(f+' button'); await pg.wait_for_timeout(300)
    ok('טופס בלי "מה" ו"איפה" לא נשלח', not [u for u in opened if u] and msgs)
    await pg.fill(f+' [name=what]','טבעת זהב'); await pg.fill(f+' [name=where]','חוף הצוק & "מציל"'); await pg.fill(f+' [name=name]','דנה')
    await pg.click(f+' button'); await pg.wait_for_timeout(300)
    opened=[u for u in opened if u]
    from urllib.parse import unquote
    ok('הטופס מכין הודעת וואטסאפ עם הפרטים', opened and 'טבעת זהב' in unquote(opened[0]) and 'חוף הצוק & "מציל"' in unquote(opened[0]) and 'דנה' in unquote(opened[0]), opened)
    ok('בלי שגיאות', not errs, errs)
    await c.close(); print('\n'.join(R)); await b.close()
asyncio.run(main())
