import asyncio
from common import *
U = """[
 {email:'me@test',name:'ארז',signed_up:true,allowed:true,is_admin:true,requested:false,req_message:null,group_ids:['g1'],group_names:['חברים']},
 {email:'zarfatis@gmail.com',name:'צרפתי',signed_up:true,allowed:true,is_admin:false,requested:false,req_message:null,group_ids:[],group_names:[]},
 {email:'eyal@test.com',name:null,signed_up:true,allowed:false,is_admin:false,requested:false,req_message:null,group_ids:[],group_names:[]},
 {email:'req@test.com',name:'מבקש',signed_up:true,allowed:false,is_admin:false,requested:true,req_message:'חבר של ארז',group_ids:[],group_names:[]}]"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b)
    await pg.add_init_script("window.__rpcVal={is_admin:true, admin_users:"+U+", add_member_by_email:'ok'}")
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    await pg.click('nav [data-v=group]'); await pg.wait_for_timeout(1500)
    ok('בלשונית קבוצה: כפתור למסך ניהול משתמשים', await pg.locator('#grUsers').count()==1 and await pg.locator('#admUsers').count()==0)
    await pg.click('#grUsers'); await pg.wait_for_timeout(1200)
    ok('מסך נפרד לניהול משתמשים', await pg.evaluate("Q('#v-users').classList.contains('on')") and await pg.locator('#v-users #admUsers').count()==1)
    txt=await pg.inner_text('#admUsers')
    ok('יש ממתינים: מופיעים בראש המסך', 'ממתינים לאישור' in txt)
    ok('ממתינים: מי שנרשם בלי בקשה ומי שביקש', 'eyal@test.com' in txt and 'מבקש' in txt and 'חבר של ארז' in txt)
    ok('מאושר שלא בקבוצה: כפתור "צרף לקבוצה"', await pg.locator('#admUsers [data-adj="zarfatis@gmail.com"]').count()==1)
    ok('אני כבר בקבוצה: בלי כפתור צירוף ובלי הסרה', await pg.locator('#admUsers [data-adj="me@test"]').count()==0 and await pg.locator('#admUsers [data-adr="me@test"]').count()==0)
    await pg.click('#admUsers [data-adj="zarfatis@gmail.com"]'); await pg.wait_for_timeout(500)
    r=[x for x in await pg.evaluate("window.__rpc") if x[0]=='add_member_by_email']
    ok('צירוף שולח את הקבוצה והמייל', r and r[-1][1]=={'gid':'g1','mail':'zarfatis@gmail.com'}, r)
    ok('הודעת הצלחה', 'צורף' in await pg.inner_text('#toast'))
    await pg.wait_for_timeout(800)
    await pg.fill('#admMail','new@x.com'); await pg.evaluate("window.__rpcVal.add_member_by_email='no_user'"); await pg.click('#admAdd'); await pg.wait_for_timeout(500)
    ok('הוספה של מי שעוד לא התחבר: נכנס לרשימת המאושרים', any(a.get('email')=='new@x.com' for a in await pg.evaluate("__T.allowed_users")))
    await pg.click('nav [data-v=more]'); await pg.wait_for_timeout(300)
    m=await pg.evaluate("Q('#v-more').textContent")
    ok('מסך עוד: כפתור לניהול משתמשים, בלי הרשימה הישנה', 'ניהול משתמשים' in m and 'משתמשים מורשים' not in m)
    await pg.evaluate("Q('#admGo').click()"); await pg.wait_for_timeout(800)
    ok('הכפתור פותח את מסך ניהול המשתמשים', await pg.evaluate("Q('#v-users').classList.contains('on')"))
    await pg.click('#scrBack'); await pg.wait_for_timeout(500)
    ok('חזרה מחזירה ללשונית קבוצה', await pg.evaluate("Q('#v-group').classList.contains('on')"))
    await pg.click('#grAll'); await pg.wait_for_timeout(1200)
    gs=await pg.inner_text('#v-groups')
    ok('מסך הקבוצות: שם הקבוצה, המנהל בראש והחברים', 'חברים' in gs and 'מנהל הקבוצה' in gs and 'ארז' in gs and 'דני' in gs, gs[:200])
    first_owner = await pg.evaluate("(()=>{const c=Q('[data-gcard]'); const o=c.querySelector('.gOwn'); const m=[...c.querySelectorAll('b')].find(b=>b.textContent.includes('דני')); return !!o && !!m && (o.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING)>0})()")
    ok('המנהל מופיע לפני שאר החברים', first_owner)
    ok('אין שגיאות', not errs, errs)
    await c.close()
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    await pg.click('nav [data-v=group]'); await pg.wait_for_timeout(1200)
    ok('משתמש רגיל: אין כפתור ניהול משתמשים', await pg.locator('#grUsers').count()==0)
    await b.close()
  print('\n'.join(R))
asyncio.run(main())
