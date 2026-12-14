import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
OLD='https://erezdahari-dev.github.io/detector/'; NEW='https://ildetect.app/'
async def ctx(b, moved=True):
  c=await b.new_context(viewport={'width':390,'height':844},geolocation={'latitude':32.2879,'longitude':34.9275,'accuracy':5},permissions=['geolocation'],service_workers='block',timezone_id='Asia/Jerusalem')
  errs=[]
  async def route(r):
    u=r.request.url
    if 'supabase-js' in u: await r.fulfill(path=FX+'fakesb.js',content_type='text/javascript')
    elif u in M: await r.fulfill(path=M[u])
    elif 'api.open-meteo.com' in u: await r.fulfill(path=FX+'wx.json',content_type='application/json')
    elif 'marine-api' in u: await r.fulfill(path=FX+'sea.json',content_type='application/json')
    elif u.startswith(NEW+'moved.json'):
      if moved: await r.fulfill(path=ROOT+'moved.json',content_type='application/json',headers={'Access-Control-Allow-Origin':'*'})
      else: await r.abort()
    elif u.startswith(OLD) or u.startswith(NEW):
      rest=u[len(OLD):] if u.startswith(OLD) else u[len(NEW):]
      await r.fulfill(path=ROOT+(rest.split('?')[0].split('#')[0] or 'index.html'))
    else: await r.abort()
  await c.route('**/*',route)
  await c.add_init_script(SR)
  await c.add_init_script("try{if(location.host==='erezdahari-dev.github.io'){localStorage.setItem('toured','1');localStorage.setItem('consent',JSON.stringify({v:1,t:1}));localStorage.setItem('lang','en')}}catch(e){}")
  return c,errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # 1) real CSP: export with photo -> import (regression for data: fetch)
    c,errs=await ctx(b); pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(OLD); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.getElementById('sheet').classList.remove('on')")
    await pg.click('nav [data-v=map]'); await pg.wait_for_timeout(300); await pg.click('#bDig'); await pg.click('[data-k="7"]'); await pg.click('#dF')
    await pg.set_input_files('#fP',FX+'photo.png'); await pg.fill('#fT','מטבע מעבר'); await pg.click('#fOk'); await pg.wait_for_timeout(800)
    await pg.evaluate("(async()=>{const f=D.finds.find(x=>x.title==='מטבע מעבר'); await rawPut('audio',{id:f.id,blob:new Blob([new Uint8Array([1,2,3,4])],{type:'audio/webm'})}); await setMeta('night',true)})()")
    n=await pg.evaluate("(async()=>{const b=await buildBackup(false,true); const f=b.finds.find(x=>x.title==='מטבע מעבר'); D.finds=D.finds.filter(x=>x.id!==f.id); await del('finds',f.id); return await importBackup(b)})()")
    ok('ייבוא גיבוי עם תמונה תחת מדיניות האבטחה האמיתית', n>=1 and await pg.evaluate("D.finds.find(x=>x.title==='מטבע מעבר').photo instanceof Blob"), n)
    # 2) old address detects the move
    await pg.reload(); await pg.wait_for_timeout(6000)
    ok('הכתובת הישנה מזהה את המעבר', await pg.locator('#mvGo').count()==1)
    async with c.expect_page() as pi: await pg.click('#mvGo')
    np=await pi.value; np.on('pageerror',lambda e:errs.append('NEW: '+str(e)))
    st=''
    for _ in range(40):
        await np.wait_for_timeout(500); st=await pg.inner_text('#mvSt')
        if 'moved' in st or 'הועברו' in st: break
    ok('הכתובת הישנה מאשרת שהנתונים הועברו', 'moved' in st or 'הועברו' in st, st)
    ok('נפתחה הכתובת החדשה', np.url.startswith(NEW) and 'migrate' not in np.url, np.url)
    f=await np.evaluate("(()=>{const f=D.finds.find(x=>x.title==='מטבע מעבר'); return f?{photo:f.photo instanceof Blob, size:f.photo&&f.photo.size}:null})()")
    ok('הממצא והתמונה הגיעו לכתובת החדשה', f and f['photo'] and f['size']>100, f)
    ok('הקלטת הצליל הגיעה', await np.evaluate("(async()=>{const f=D.finds.find(x=>x.title==='מטבע מעבר'); const a=await getAudio(f.id); return !!a && a.blob.size===4})()"))
    ok('ההגדרות הגיעו (מצב לילה, שפה, אישור תנאים)', await np.evaluate("D.meta.night===true && localStorage.getItem('lang')==='en' && !!localStorage.getItem('consent')"))
    ok('בכתובת החדשה אין שוב מסך הרשאות', await np.locator('#consent').count()==0)
    ok('הכתובת הישנה זוכרת שהמעבר בוצע', await pg.evaluate("!!D.meta.movedAt"))
    await pg.reload(); await pg.wait_for_timeout(6000)
    ok('אחרי מעבר — ההודעה לא חוזרת', await pg.locator('#mvGo').count()==0)
    ok('בלי שגיאות', not errs, errs); await c.close()
    # 3) before the domain exists: nothing happens
    c,errs=await ctx(b, moved=False); pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(OLD); await pg.wait_for_timeout(6000)
    ok('לפני שהדומיין קיים — אין הודעת מעבר', await pg.locator('#mvGo').count()==0)
    # 4) a foreign page cannot inject data into the new address
    c2,e2=await ctx(b); np=await c2.new_page()
    await np.goto(NEW+'?migrate=1'); await np.wait_for_timeout(1500)
    await np.evaluate("window.postMessage({type:'ildetect-data',data:{app:'detector-log',finds:[{id:'evil',title:'זדוני',lat:1,lng:1,ts:1}]}},'*')"); await np.wait_for_timeout(800)
    ok('הודעה ממקור זר נדחית', await np.evaluate("!D.finds.some(x=>x.id==='evil')"))
    await c.close(); await c2.close()
    print('\n'.join(R)); await b.close()
asyncio.run(main())
