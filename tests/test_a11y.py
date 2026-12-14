import asyncio, json
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"common.py")).read())
AXE=open(NM+'axe-core/axe.min.js').read()
async def audit(pg, name, out):
  await pg.add_script_tag(content=AXE) if not await pg.evaluate("!!window.axe") else None
  r=await pg.evaluate("""async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']},rules:{'region':{enabled:false}}});return r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,help:v.help,ex:v.nodes.slice(0,3).map(n=>n.target.join(' ')+' :: '+(n.failureSummary||'').slice(0,140))}))}""")
  out[name]=r
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    res={}
    for scheme in ['light','dark']:
      c,pg,errs,tiles=await mk(b)
      await pg.emulate_media(color_scheme=scheme)
      await pg.set_viewport_size({'width':360,'height':740})
      # CSP blocks add_script_tag inline? use bypass
      await pg.goto('https://app/'); await pg.wait_for_timeout(2000)
      await pg.select_option('#hSite','kadima'); await pg.wait_for_timeout(1200)
      await pg.screenshot(path='/tmp/ildetect-shot.png', full_page=False)
      await audit(pg,f'{scheme} בית',res)
      for v in ['map','finds','group','more']:
        await pg.click(f'nav [data-v={v}]'); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/tmp/ildetect-shot.png'); await audit(pg,f'{scheme} {v}',res)
      await pg.click('nav [data-v=map]'); await pg.click('#bDig'); await pg.wait_for_timeout(300); await audit(pg,f'{scheme} חפירה',res); await pg.screenshot(path='/tmp/ildetect-shot.png'); await pg.click('#dX')
      # overflow check
      ov=await pg.evaluate("(()=>{const o=[];for(const v of document.querySelectorAll('.view')){v.classList.add('on');for(const e of v.querySelectorAll('*')){const r=e.getBoundingClientRect();if(r.width&&r.right>window.innerWidth+1&&getComputedStyle(e).position!=='fixed')o.push((v.id)+' '+e.tagName+'.'+e.className+' '+Math.round(r.right))}v.classList.remove('on')}return o.slice(0,15)})()")
      res[f'{scheme} גלישה אופקית']=ov
      await c.close()
    
    for k,v in res.items():
      if 'גלישה' in k: v=[x for x in v if not x.startswith('v-map')]; ok(k, not v, v[:4]); continue
      ok('נגישות '+k, not v, [(x['id'],x['impact'],x['n']) for x in v])
    print('\n'.join(R))
    await b.close()
asyncio.run(main())
