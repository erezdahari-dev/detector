import asyncio
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
OUT='{"errorCode":0,"status":1,"message":"אין תוצאות","data":null,"active":false}'
IN='{"errorCode":0,"status":0,"message":null,"data":[{"Fields":[{"FieldName":"שם אתר","Value":"ארשף, תל"},{"FieldName":"מספר אתר","Value":"988/0"}],"distance":0}],"active":false}'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    c,pg,errs,t=await mk(b)
    await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
    await pg.evaluate("window.proj4=()=>[186547,675721]")
    await pg.evaluate("""r=>{CFG.govmapToken='test'; gmState='ready'; gmLoading=Promise.resolve(); window.__gm=JSON.parse(r); window.govmap={getLayerData:async()=>window.__gm}; pos={lat:32.17,lng:34.85,acc:5}; lastAntiCheck=0;}""", OUT)
    await pg.evaluate("(pos={lat:32.17,lng:34.85,acc:5}, lastAntiCheck=0, checkAntiquities())"); await pg.wait_for_timeout(300)
    ok('מחוץ לאתר (GovMap: "אין תוצאות"): אין התראה', await pg.evaluate("antiHit")==False and 'אזור אסור' not in await pg.inner_text('#toast'))
    await pg.evaluate("r=>{window.__gm=JSON.parse(r); lastAntiCheck=0; pos={lat:32.17,lng:34.85,acc:5};}", IN)
    await pg.evaluate("(pos={lat:32.17,lng:34.85,acc:5}, lastAntiCheck=0, checkAntiquities())"); await pg.wait_for_timeout(300)
    ok('בתוך אתר: התראה', await pg.evaluate("antiHit")==True)
    ok('ההתראה כוללת את שם האתר', 'ארשף, תל' in await pg.inner_text('#warn'), await pg.inner_text('#warn'))
    await pg.evaluate("r=>{window.__gm=JSON.parse(r); lastAntiCheck=0; pos={lat:32.17,lng:34.85,acc:5};}", OUT)
    await pg.evaluate("(pos={lat:32.17,lng:34.85,acc:5}, lastAntiCheck=0, checkAntiquities())"); await pg.wait_for_timeout(300)
    ok('יציאה מהאתר מבטלת את המצב', await pg.evaluate("antiHit")==False and not await pg.evaluate("inZones.has('_gov')"))
    await pg.evaluate("window.govmap={getLayerData:()=>new Promise(()=>{})}; lastAntiCheck=0; window.__t0=Date.now(); checkAntiquities().then(()=>window.__done=Date.now())")
    await pg.wait_for_timeout(16000)
    ok('אם GovMap לא עונה, הבדיקה נגמרת אחרי 15 שניות בלי להיתקע', await pg.evaluate("!!window.__done && window.__done-window.__t0<17000"))
    ok('בלי שגיאות', not errs, errs)
    await c.close(); print('\n'.join(R)); await b.close()
asyncio.run(main())
