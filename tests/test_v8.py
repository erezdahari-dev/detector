import asyncio, json
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500); await pg.select_option('#hSite','kadima'); await pg.wait_for_timeout(1200)
    await pg.click('#hGo'); await pg.wait_for_timeout(300)
    ok('אפשרות לשתף מסלול לקבוצה', await pg.locator('#ssCov').count()==1)
    await pg.click('#ssAll'); await pg.click('#ssGo'); await pg.wait_for_timeout(1500)
    if await pg.locator('#lvX').count(): await pg.click('#lvX')
    for k in range(1,6): await c.set_geolocation({'latitude':32.2879+k*0.0001,'longitude':34.9275,'accuracy':5}); await pg.wait_for_timeout(500)
    await pg.click('#bTrack'); await pg.wait_for_timeout(1500)
    sm=await pg.inner_text('#sheetBody'); ok('תנאים בסיכום היציאה', '°' in sm and 'קרקע' in sm, sm[:120].replace('\n',' | '))
    tr=await idb(pg,'tracks'); ok('תנאים נשמרו במסלול', bool(tr and tr[-1].get('cond')), tr and tr[-1].get('cond'))
    shared=await pg.evaluate("window.__T.shared.filter(x=>x.kind==='track'&&x.owner==='u-me').length"); ok('המסלול שותף לקבוצה', shared==1, shared)
    await pg.click('#osX')
    # coverage layer
    await pg.click('#bLayers'); await pg.click('#bFcov'); await pg.wait_for_timeout(800)
    n=await pg.evaluate("document.querySelectorAll('.leaflet-overlay-pane path[stroke=\"#8e44ad\"]').length"); ok('כיסוי חברים על המפה', n>=1, n)
    # insights: seed tracks with cond
    await pg.evaluate("""()=>new Promise(res=>{const q=indexedDB.open('detector-log');q.onsuccess=()=>{const tx=q.result.transaction(['tracks','finds'],'readwrite');const T=tx.objectStore('tracks'),F=tx.objectStore('finds');const now=Date.now();for(let i=0;i<6;i++){const st=now-(i+2)*86400000;T.put({id:'ct'+i,siteId:'kadima',start:st,end:st+3600000,points:[[32.28,34.92,st]],distance:1000,cond:{temp:18,code:1,soil:i<3?0.3:0.05,rain7:i<3?20:0}});for(let k=0;k<(i<3?4:1);k++)F.put({id:'cf'+i+'_'+k,ts:st+60000*(k+1),siteId:'kadima',lat:32.28,lng:34.92,title:'',cat:'מטבע',metal:'לא ידוע',notes:'',vdi:80,depth:10})}tx.oncomplete=()=>res()}})""")
    await pg.reload(); await pg.wait_for_timeout(2500); await pg.select_option('#hSite','kadima'); await pg.wait_for_timeout(800)
    await pg.click('#hAna'); await pg.wait_for_timeout(300); a=await pg.inner_text('#sheetBody')
    ok('תובנות תנאים בניתוח אתר', '🏆' in a and 'קרקע רטובה' in a, [l for l in a.split('\n') if '🏆' in l]); await pg.click('#saX')
    # challenge
    await pg.click('nav [data-v=group]'); await pg.wait_for_timeout(1200); g=await pg.inner_text('#v-group')
    ok('אתגר החודש בקבוצה', 'אתגר החודש' in g, [l for l in g.split('\n') if 'אתגר' in l])
    # measure
    await pg.click('nav [data-v=map]'); await pg.wait_for_timeout(300); await pg.click('#bDig'); await pg.click('[data-k="8"]'); await pg.click('#dF')
    await pg.set_input_files('#fP',FX+'photo.png'); await pg.fill('#fT','מדידה'); await pg.click('#fOk'); await pg.wait_for_timeout(800)
    fid=[f for f in await idb(pg,'finds') if f.get('title')=='מדידה'][0]['id']
    await pg.click('nav [data-v=finds]'); await pg.wait_for_timeout(300); await pg.click(f'.find[data-id="{fid}"]'); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelectorAll('#sheet details').forEach(d=>d.open=true)"); await pg.click('#msr'); await pg.wait_for_timeout(600); await pg.evaluate("document.getElementById('toast').classList.remove('on')")
    box=await pg.locator('#mC').bounding_box()
    for (x,y) in [(0.1,0.5),(0.3,0.5),(0.5,0.5),(0.8,0.5)]:
      box=await pg.locator('#mC').bounding_box(); await pg.mouse.click(box['x']+box['width']*x, box['y']+box['height']*y); await pg.wait_for_timeout(100)
    res=await pg.inner_text('#mRes'); ok('מדידה: 22×1.5=33 מ״מ', abs(float(res.split()[1])-33)<1.5, res)
    await pg.click('#mSave'); await pg.wait_for_timeout(500)
    sz=[f for f in await idb(pg,'finds') if f['id']==fid][0].get('size'); ok('הגודל נשמר בממצא', abs(sz-33)<1.5, sz)
    # shortcuts
    await pg.goto('https://app/?a=dig'); await pg.wait_for_timeout(2500); ok('קיצור: חפירה', await pg.locator('#dPad').count()==1 and 'a=' not in pg.url)
    await pg.goto('https://app/?a=start'); await pg.wait_for_timeout(2500); ok('קיצור: התחל יציאה', await pg.locator('#ssGo').count()==1)
    ok('אין שגיאות', not errs, errs)
    print('\n'.join(R)); await b.close()
asyncio.run(main())
