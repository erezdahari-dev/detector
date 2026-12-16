import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
async def grp(pg):
    await pg.evaluate("renderGroup(true)"); await pg.wait_for_timeout(1200); return await pg.inner_text('#v-group')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    await pg.click('nav [data-v=group]'); await pg.wait_for_timeout(1500)
    g=await pg.inner_text('#v-group')
    ok('בלי אתגרים מהמנהל: אתגר חודשי אוטומטי', 'אתגר החודש' in g)
    ok('מנהל הקבוצה רואה "אתגר חדש"', await pg.locator('#chNew').count()==1)
    await pg.click('#chNew'); await pg.wait_for_timeout(300)
    await pg.select_option('#chK','finds'); await pg.wait_for_timeout(100)
    ok('שם האתגר מתעדכן לפי הסוג', await pg.input_value('#chT')=='אלופי הממצאים')
    ok('בחירת סוג ממצא מוסתרת כשלא צריך', await pg.evaluate("Q('#chCatBox').hidden"))
    await pg.select_option('#chK','cat'); await pg.wait_for_timeout(100)
    ok('בחירת סוג ממצא מופיעה באתגר לפי סוג', not await pg.evaluate("Q('#chCatBox').hidden") and await pg.input_value('#chT')=='ציד לפי סוג')
    await pg.select_option('#chK','finds')
    await pg.fill('#chS','2026-12-20T10:00'); await pg.fill('#chE','2026-12-19T10:00'); await pg.click('#chOk'); await pg.wait_for_timeout(200)
    ok('סיום לפני התחלה נחסם', 'אחרי ההתחלה' in await pg.inner_text('#toast'))
    await pg.evaluate("Q('#chS').value=toLocalInput(Date.now()-3600000)"); await pg.click('[data-chq="7"]')
    ok('כפתור "שבוע" קובע סיום שבוע אחרי ההתחלה', await pg.evaluate("Math.round((new Date(Q('#chE').value)-new Date(Q('#chS').value))/86400000)")==7)
    await pg.fill('#chN','הפרס: קפה'); await pg.click('#chOk'); await pg.wait_for_timeout(1500)
    r=await pg.evaluate("__T.group_challenges")
    ok('האתגר נשמר עם קבוצה, סוג, התחלה וסיום', len(r)==1 and r[0]['group_id']=='g1' and r[0]['kind']=='finds' and r[0]['note']=='הפרס: קפה' and r[0]['ends_at']>r[0]['starts_at'], r)
    # shared finds during the challenge
    await pg.evaluate("""(()=>{const n=Date.now(), iso=new Date().toISOString();
      __T.shared.push({id:'f1',group_id:'g1',owner:'u-2',kind:'find',created_at:iso,data:{title:'a',cat:'מטבע',ts:n-60000,site:'א'}},
        {id:'f2',group_id:'g1',owner:'u-2',kind:'find',created_at:iso,data:{title:'b',cat:'מטבע',ts:n-50000,site:'ב'}},
        {id:'f3',group_id:'g1',owner:'u-2',kind:'find',created_at:iso,data:{title:'c',cat:'פסולת',ts:n-40000,site:'ב'}},
        {id:'f4',group_id:'g1',owner:'u-me',kind:'find',created_at:iso,data:{title:'d',cat:'תכשיט',ts:n-30000,site:'א'}},
        {id:'f0',group_id:'g1',owner:'u-me',kind:'find',created_at:iso,data:{title:'old',cat:'מטבע',ts:n-30*86400000}});})()""")
    g=await grp(pg)
    ok('האתגר מוצג עם השם וההערה', 'אלופי הממצאים' in g and 'הפרס: קפה' in g)
    ok('האתגר האוטומטי לא מוצג כשיש אתגר של המנהל', 'אתגר החודש' not in g)
    ok('טבלה: פסולת וממצאים מלפני ההתחלה לא נספרים', '🥇 דני' in g and '2 ממצאים' in g and '1 ממצאים' in g, g[:400])
    # edit to "coins"
    await pg.click('[data-che]'); await pg.wait_for_timeout(500)
    ok('עריכה פותחת את הערכים הקיימים', await pg.input_value('#chN')=='הפרס: קפה')
    await pg.select_option('#chK','cat'); await pg.select_option('#chCat','תכשיט'); await pg.fill('#chT','מי ימצא תכשיט'); await pg.click('#chOk'); await pg.wait_for_timeout(1500)
    g=await pg.inner_text('#v-group')
    ok('אתגר לפי סוג סופר רק את הסוג שנבחר', 'מי ימצא תכשיט' in g and '🥇 ארז (אני)' in g and 'דני' not in g.split('מי ימצא תכשיט')[1].split('ערוך')[0], g[:400])
    # upcoming, ended, liked, km
    await pg.evaluate("""(()=>{const d=86400000,n=Date.now();
      __T.group_challenges.push({id:'up',group_id:'g1',kind:'outings',title:'יציאות החורף',starts_at:new Date(n+2*d).toISOString(),ends_at:new Date(n+9*d).toISOString()},
        {id:'old',group_id:'g1',kind:'coins',title:'מטבעות',starts_at:new Date(n-3*d).toISOString(),ends_at:new Date(n-30000).toISOString()},
        {id:'lk',group_id:'g1',kind:'liked',title:'הכי אהוב',starts_at:new Date(n-d).toISOString(),ends_at:new Date(n+d).toISOString()},
        {id:'km',group_id:'g1',kind:'km',title:'קילומטרים',starts_at:new Date(n-2*3600000).toISOString(),ends_at:new Date(n+d).toISOString()});
      __T.reactions.push({shared_id:'f4',user_id:'u-2'},{shared_id:'f4',user_id:'u-3'},{shared_id:'f1',user_id:'u-me'});})()""")
    g=await grp(pg)
    ok('אתגר עתידי מוצג כ"אתגר קרוב" עם זמן התחלה', 'אתגר קרוב: 🚶' not in g and 'אתגר קרוב' in g and 'יציאות החורף' in g and 'מתחיל בעוד' in g)
    ok('אתגר שהסתיים מציג את הזוכה', 'הסתיים' in g and '🏆 דני' in g, g)
    seg=g.split('הכי אהוב')[1][:200]
    ok('הממצא האהוב: לפי מספר הלבבות', '🥇 ארז (אני)' in seg and '2 לבבות' in seg, seg)
    seg=g.split('קילומטרים')[1][:200]
    ok('קילומטרים לפי מסלולים משותפים', '4.2 ק״מ' in seg, seg)
    ok('זמן שנותר מוצג', 'עוד ' in g)
    # delete
    pg.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.click('[data-chd="up"]'); await pg.wait_for_timeout(1500)
    ok('מחיקת אתגר', await pg.evaluate("!__T.group_challenges.some(x=>x.id==='up')") and 'יציאות החורף' not in await pg.inner_text('#v-group'))
    # the automatic challenge: the manager can remove it and bring it back
    await pg.evaluate("__T.group_challenges=[]; myGroups[0].auto_challenge=true"); g=await grp(pg)
    ok('המנהל יכול להסיר את האתגר האוטומטי', await pg.locator('[data-chauto=off]').count()==1)
    pg.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.click('[data-chauto=off]'); await pg.wait_for_timeout(1500)
    g=await pg.inner_text('#v-group')
    ok('אחרי הסרה: אין אתגר אוטומטי, יש כפתור להחזרה', 'אתגר החודש:' not in g and await pg.locator('[data-chauto=on]').count()==1 and await pg.evaluate("__T.groups[0].auto_challenge")==False)
    await pg.click('[data-chauto=on]'); await pg.wait_for_timeout(1500)
    ok('החזרת האתגר האוטומטי', 'אתגר החודש' in await pg.inner_text('#v-group'))
    # members list
    await pg.evaluate("__T.group_members.forEach(m=>m.joined_at='2026-12-01T10:00:00Z'); __T.group_members.push({group_id:'g1',user_id:'u-3',display_name:'<b>יוסי</b>',joined_at:'2026-12-10T10:00:00Z'})")
    await grp(pg); await pg.click('#grMem'); await pg.wait_for_timeout(400)
    sh=await pg.inner_text('#sheet')
    ok('רשימת חברים עם מנהל ותאריך הצטרפות', 'ארז' in sh and 'דני' in sh and 'מנהל' in sh and 'הצטרפות' in sh and '(אני)' in sh, sh[:300])
    ok('מספר השיתופים של כל חבר החודש', 'שיתופים החודש' in sh)
    ok('שם חבר מוצג כטקסט ולא כקוד', '<b>יוסי</b>' in sh)
    ok('המנהל יכול להסיר חברים אחרים אבל לא את עצמו', await pg.locator('[data-mrm]').count()==2 and await pg.locator('[data-mrm="u-me"]').count()==0)
    pg.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.click('[data-mrm="u-3"]'); await pg.wait_for_timeout(1200)
    ok('הסרת חבר', await pg.evaluate("!__T.group_members.some(m=>m.user_id==='u-3')"))
    await pg.evaluate("closeSheet()"); await grp(pg); await pg.click('#grMem'); await pg.wait_for_timeout(300)
    old=await pg.evaluate("myGroups[0].join_code")
    pg.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.click('#mCode'); await pg.wait_for_timeout(1200)
    new=await pg.evaluate("__T.groups[0].join_code")
    ok('החלפת קוד הצטרפות', new!=old and len(new)==10, (old,new))
    # a member who is not the owner
    await pg.evaluate("__T.groups[0].owner='u-2'; myGroups[0].owner='u-2'")
    await pg.evaluate("renderGroup(false)"); await pg.wait_for_timeout(1500)
    ok('חבר רגיל לא יכול ליצור, לערוך או למחוק', await pg.locator('#chNew').count()==0 and await pg.locator('[data-che],[data-chd]').count()==0)
    ok('חבר רגיל רואה את האתגרים', 'אתגר החודש' in await pg.inner_text('#v-group'))
    ok('חבר רגיל לא יכול להסיר את האתגר האוטומטי', await pg.locator('[data-chauto]').count()==0)
    await pg.click('#grMem'); await pg.wait_for_timeout(300)
    ok('חבר רגיל רואה את רשימת החברים בלי כפתורי הסרה', 'חברי הקבוצה' in await pg.inner_text('#sheet') and await pg.locator('[data-mrm],#mCode').count()==0)
    await pg.evaluate("closeSheet()")
    # escaping
    await pg.evaluate("__T.group_challenges.push({id:'x',group_id:'g1',kind:'finds',title:'<img src=x onerror=\"window.__xss=9\">',note:'<b>n</b>',starts_at:new Date(Date.now()-1000).toISOString(),ends_at:new Date(Date.now()+86400000).toISOString()})")
    await grp(pg)
    ok('שם והערה של אתגר לא מריצים קוד', await pg.evaluate("!window.__xss"))
    ok('בלי שגיאות', not errs, errs)
    await c.close(); print('\n'.join(R)); await b.close()
asyncio.run(main())
