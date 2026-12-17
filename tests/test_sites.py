import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lang in ('he','en','ru'):
      c,pg,errs,tiles=await mk(b)
      await pg.add_init_script(f"try{{localStorage.setItem('lang','{lang}')}}catch(e){{}}")
      await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
      S=await idb(pg,'sites'); Z=await idb(pg,'zones'); new=[s for s in S if s['id'].startswith('b-')]; nz=[z for z in Z if z['id'].startswith('z8-')]
      if lang=='he':
        ok('11 אתרים חדשים ו־13 אזורים אסורים', (len(new),len(nz))==(11,13), (len(new),len(nz)))
        hit=await pg.evaluate("D.sites.filter(s=>s.id.startsWith('b-')).flatMap(s=>D.zones.filter(z=>hav([s.lat,s.lng],[z.lat,z.lng])<=z.radius).map(z=>s.name+' / '+z.name))")
        ok('אף אתר חדש לא נמצא בתוך אזור אסור', not hit, hit)
        ok('כל אתר חדש מסומן משוער ועם אזהרת תחמושת', all('משוער' in s['notes'] and 'תחמושת' in s['notes'] for s in new))
        k=[s for s in S if s['id']=='m-kula'][0]['notes']; ok('עדכון יער קולה פעם אחת', k.count('שביל הלוחמים')==1)
        # משתמש קיים: מחיקת הסימון ופתיחה מחדש לא יוצרת כפילויות
        await pg.evaluate("setMeta('seed8', false)"); await pg.reload(); await pg.wait_for_timeout(2500)
        S2=await idb(pg,'sites'); Z2=await idb(pg,'zones'); k=[s for s in S2 if s['id']=='m-kula'][0]['notes']
        ok('הרצה חוזרת בלי כפילויות', (len(S2),len(Z2),k.count('שביל הלוחמים'))==(len(S),len(Z),1))
      else:
        left=await pg.evaluate("[...D.sites.filter(s=>s.id.startsWith('b-')||s.id==='m-kula'),...D.zones.filter(z=>z.id.startsWith('z8-'))].flatMap(x=>[T(x.name),T(x.notes)]).filter(t=>/[א-ת]/.test(t)||t.includes('{n}'))")
        ok('תרגום מלא: '+lang, not left, left[:3])
      await pg.select_option('#hSite','b-lavi'); await pg.wait_for_timeout(800); await pg.click('nav [data-v=map]'); await pg.wait_for_timeout(700)
      await pg.screenshot(path=f'/tmp/sites-{lang}.png')
      ok('בחירת אתר חדש במפה: '+lang, await pg.evaluate("Math.abs(map.getCenter().lat-32.7765)<.01")); ok('בלי שגיאות: '+lang, not errs, errs[:3])
      await c.close()
    await b.close()
try: asyncio.run(main())
except Exception as e: R.append('❌ STOPPED '+repr(e))
print('\n'.join(R))
