import asyncio
from common import *
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # 1. invited, signed in, not approved yet -> the request goes out by itself with the group code
    c,pg,errs,t=await mk(b)
    await pg.add_init_script("window.__allowed=false")
    await pg.goto('https://app/?join=abc123'); await pg.wait_for_timeout(3000)
    r=await pg.evaluate("window.__rpc||[]")
    ok('מוזמן שעוד לא אושר: בקשה לקבוצה נשלחת לבד', ['join_group',{'code':'abc123'}] in r, r)
    ok('בלי בקשת גישה כללית', len(await pg.evaluate("__T.access_requests"))==0)
    ok('הכתובת נוקתה מהקוד', 'join=' not in pg.url)
    await pg.evaluate("localStorage.setItem('pendingJoin','abc123')")
    # 2. the sign-in links carry the code
    await pg.evaluate("signIn()")
    ok('קישור ההתחברות עם גוגל נושא את קוד ההזמנה', 'join=abc123' in (await pg.evaluate("window.__oauth.options.redirectTo")))
    await pg.evaluate("Q('#v-more').insertAdjacentHTML('beforeend','<input id=\"cMail\" value=\"dori@test.com\"><button id=\"cMailOk\">x</button>')")
    await pg.evaluate("emailSignIn()"); await pg.wait_for_timeout(300)
    ok('קישור המייל נושא את קוד ההזמנה', 'join=abc123' in (await pg.evaluate("window.__otp.options.emailRedirectTo")))
    ok('אחרי שליחת המייל: הסבר על הקישור', 'קישור כניסה' in await pg.inner_text('#sheetBody'))
    await pg.click('#mX')
    ok('אין שגיאות', not errs, errs)
    await c.close()
    # 4. approved user with invite joins directly, no request
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/?join=abc123'); await pg.wait_for_timeout(3000)
    ok('מאושר: נשלחת בקשה לקבוצה (join_group)', ['join_group',{'code':'abc123'}] in (await pg.evaluate("window.__rpc")) and len(await pg.evaluate("__T.access_requests"))==0)
    # 5. opened inside WhatsApp -> offer Chrome, invite code kept
    c,pg,errs,t=await mk(b)
    await pg.add_init_script("Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 WhatsApp/2.24'})")
    await pg.goto('https://app/?join=abc123'); await pg.wait_for_timeout(3500)
    h=await pg.inner_text('#sheetBody') if await pg.evaluate("Q('#sheet').classList.contains('on')") else ''
    ok('נפתח בוואטסאפ: מציע לפתוח בכרום', 'פתחו בכרום' in h, h[:120])
    href=await pg.evaluate("[...document.querySelectorAll('#sheetBody a')].map(a=>a.getAttribute('href')).join(' ')")
    ok('הקישור לכרום שומר את קוד ההזמנה', 'package=com.android.chrome' in href and 'join=abc123' in href, href)
    await b.close()
  print('\n'.join(R))
asyncio.run(main())
