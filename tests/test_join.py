import asyncio
from common import *
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # 1. invited, signed in, not approved yet -> the request goes out by itself with the group code
    c,pg,errs,t=await mk(b)
    await pg.add_init_script("window.__allowed=false")
    await pg.goto('https://app/?join=abc123'); await pg.wait_for_timeout(3000)
    r=await pg.evaluate("__T.access_requests")
    ok('מוזמן שעוד לא אושר: בקשה נשלחת לבד', len(r)==1, r)
    ok('הבקשה נושאת את קוד הקבוצה', r and r[0].get('join_code')=='abc123', r)
    ok('הקוד נשמר אחרי שהכתובת נוקתה', await pg.evaluate("localStorage.getItem('pendingJoin')")=='abc123' and 'join=' not in pg.url)
    ok('אין בקשה כפולה ברענון', await pg.evaluate("checkAccess().then(()=>__T.access_requests.length)")==1)
    # 2. the sign-in links carry the code
    await pg.evaluate("signIn()")
    ok('קישור ההתחברות עם גוגל נושא את קוד ההזמנה', 'join=abc123' in (await pg.evaluate("window.__oauth.options.redirectTo")))
    await pg.evaluate("Q('#v-more').insertAdjacentHTML('beforeend','<input id=\"cMail\" value=\"dori@test.com\"><button id=\"cMailOk\">x</button>')")
    await pg.evaluate("emailSignIn()"); await pg.wait_for_timeout(300)
    ok('קישור המייל נושא את קוד ההזמנה', 'join=abc123' in (await pg.evaluate("window.__otp.options.emailRedirectTo")))
    # 3. code typed from the email
    ok('אחרי שליחת המייל יש שדה לקוד', await pg.locator('#mCode').count()==1)
    await pg.fill('#mCode','11'); await pg.click('#mGo'); await pg.wait_for_timeout(200)
    ok('קוד קצר נחסם', 'ספרות' in await pg.inner_text('#toast'))
    await pg.fill('#mCode','999999'); await pg.click('#mGo'); await pg.wait_for_timeout(300)
    ok('קוד שגוי: הודעה ברורה', 'שגוי' in await pg.inner_text('#toast'))
    await pg.fill('#mCode','123 456'); await pg.click('#mGo'); await pg.wait_for_timeout(300)
    v=await pg.evaluate("window.__verify")
    ok('קוד נכון נשלח לאימות עם המייל', v['email']=='dori@test.com' and v['token']=='123456' and v['type']=='email', v)
    ok('הגיליון נסגר אחרי כניסה', not await pg.evaluate("Q('#sheet').classList.contains('on')"))
    ok('אין שגיאות', not errs, errs)
    await c.close()
    # 4. approved user with invite joins directly, no request
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/?join=abc123'); await pg.wait_for_timeout(3000)
    ok('מאושר: מצטרף ישר בלי בקשה', ['join_group',{'code':'abc123'}] in (await pg.evaluate("window.__rpc")) and len(await pg.evaluate("__T.access_requests"))==0)
    await b.close()
  print('\n'.join(R))
asyncio.run(main())
