"""Google Play graphics: phone screenshots (1080x1920) and the feature graphic (1024x500).
Runs in GitHub Actions (needs real map tiles and weather). Output: store/out/*.png"""
import asyncio, os, math
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE) + '/'
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
FAKESB = os.path.join(ROOT, 'tests', 'fixtures', 'fakesb.js')
BASE = (32.2879, 34.9275)

def font(sz):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()

def coin(path, year, top, bg, metal, hole=False):
    im = Image.new('RGB', (900, 900), bg); d = ImageDraw.Draw(im)
    for i in range(0, 900, 6):  # soil texture
        d.line([(0, i), (900, i + 40)], fill=tuple(max(0, c - 8) for c in bg), width=2)
    d.ellipse([170, 170, 730, 730], fill=metal, outline=tuple(max(0, c - 60) for c in metal), width=14)
    d.ellipse([215, 215, 685, 685], outline=tuple(max(0, c - 45) for c in metal), width=6)
    if hole: d.ellipse([400, 400, 500, 500], fill=bg)
    dark = tuple(max(0, c - 90) for c in metal)
    f1, f2 = font(64), font(96)
    w = d.textlength(top, font=f1); d.text((450 - w / 2, 270), top, fill=dark, font=f1)
    w = d.textlength(year, font=f2); d.text((450 - w / 2, 540 if hole else 420), year, fill=dark, font=f2)
    im.save(path)

COINS = [('coin1.png', '1927', 'PALESTINE', (92, 74, 52), (176, 122, 72), True),
         ('coin2.png', '1942', 'PALESTINE', (104, 86, 60), (150, 150, 140), False),
         ('coin3.png', '1949', 'ISRAEL', (88, 70, 50), (190, 140, 80), False)]

async def main():
    for c in COINS: coin(os.path.join(OUT, c[0]), *c[1:])
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 412, 'height': 732}, device_scale_factor=2.625, locale='he-IL',
                                  timezone_id='Asia/Jerusalem', geolocation={'latitude': BASE[0], 'longitude': BASE[1], 'accuracy': 4},
                                  permissions=['geolocation'], service_workers='block')
        async def route(r):
            u = r.request.url
            if 'supabase-js' in u: return await r.fulfill(path=FAKESB, content_type='text/javascript')
            if u.startswith('https://app/'): return await r.fulfill(path=ROOT + (u[12:].split('?')[0].split('#')[0] or 'index.html'))
            if 'govmap' in u: return await r.abort()
            if os.environ.get('OFFLINE'): return await (r.fulfill(path=os.path.join(ROOT,'tests','fixtures','wx.json')) if 'open-meteo' in u else r.fulfill(path=ROOT+'tests/node_modules/'+{'leaflet.js':'leaflet/dist/leaflet.js','leaflet.css':'leaflet/dist/leaflet.css'}[u.split('/')[-1]]) if 'leaflet' in u and u.split('/')[-1] in ('leaflet.js','leaflet.css') else r.abort())
            await r.continue_()
        await ctx.route('**/*', route)
        await ctx.add_init_script("localStorage.setItem('toured','1');localStorage.setItem('consent',JSON.stringify({v:9,t:1}));localStorage.setItem('lang','he')")
        pg = await ctx.new_page()
        shot = lambda n: pg.screenshot(path=os.path.join(OUT, n))
        async def hide_toast(): await pg.evaluate("(()=>{const t=document.getElementById('toast'); if(t) t.style.visibility='hidden'})()")
        await pg.goto('https://app/'); await pg.wait_for_timeout(2500)
        await pg.select_option('#hSite', 'kadima'); await pg.wait_for_timeout(5000)
        await shot('01-home.png')
        # outing: zig-zag lanes with digs
        await pg.click('#hGo'); await pg.wait_for_timeout(400)
        try: await pg.select_option('#ssQ', 'Minelab Equinox 800')
        except Exception: pass
        try: await pg.click('#ssAll')
        except Exception: pass
        await pg.click('#ssGo'); await pg.wait_for_timeout(1500)
        await pg.evaluate("closeSheet()"); await pg.wait_for_timeout(300)
        if not await pg.locator('#bDig').is_visible(): await pg.click('nav [data-v=map]'); await pg.wait_for_timeout(800)
        await hide_toast(); await pg.evaluate("Q('#sheet').classList.contains('on')&&!document.querySelector('#sheet #fT,#sheet [data-k]')&&closeSheet()")
        pts = []
        for lane in range(5):
            xs = [i * 0.00011 for i in range(11)]
            if lane % 2: xs = xs[::-1]
            pts += [(BASE[0] + lane * 0.00007, BASE[1] + x) for x in xs]
        digs = {6: ('J', '12'), 14: ('F', '78', 0, 'מטבע 5 מיל 1927'), 19: ('J', '33'), 25: ('N', '50'),
                31: ('F', '64', 1, 'מטבע 2 מיל 1942'), 37: ('J', '20'), 44: ('F', '81', 2, 'מטבע 10 פרוטה 1949'), 50: ('J', '15')}
        for i, (la, ln) in enumerate(pts):
            await ctx.set_geolocation({'latitude': la, 'longitude': ln, 'accuracy': 4}); await pg.wait_for_timeout(350)
            if i in digs:
                d = digs[i]
                await pg.click('#bDig'); await pg.wait_for_timeout(200)
                for k in d[1]: await pg.click(f'[data-k="{k}"]')
                if i == 44:
                    await pg.wait_for_timeout(300); await shot('03-dig.png')
                await pg.click({'J': '#dJ', 'N': '#dN', 'F': '#dF'}[d[0]]); await pg.wait_for_timeout(400)
                if d[0] == 'F':
                    await pg.set_input_files('#fP', os.path.join(OUT, COINS[d[2]][0])); await pg.fill('#fT', d[3])
                    await pg.wait_for_timeout(300); await pg.click('#fOk'); await pg.wait_for_timeout(800)
                await hide_toast(); await pg.evaluate("Q('#sheet').classList.contains('on')&&!document.querySelector('#sheet #fT,#sheet [data-k]')&&closeSheet()")
        await pg.evaluate("follow=false; map.fitBounds(recLine.getBounds(),{padding:[50,50],animate:false})"); await pg.wait_for_timeout(4000); await hide_toast()
        await shot('02-map.png')
        await pg.click('#bTrack'); await pg.wait_for_timeout(1800); await pg.evaluate("(()=>{const t=document.getElementById('toast'); if(t) t.style.visibility='hidden'})()")
        await shot('04-summary.png')
        try: await pg.click('#osX')
        except Exception: await pg.keyboard.press('Escape')
        await pg.click('nav [data-v=finds]'); await pg.wait_for_timeout(1500); await shot('05-finds.png')
        await pg.click('.find'); await pg.wait_for_timeout(1500); await shot('06-find.png')
        await pg.keyboard.press('Escape'); await pg.goto('https://app/?a=guides'); await pg.wait_for_timeout(3000); await shot('07-guides.png')
        # feature graphic
        fg = await b.new_page(viewport={'width': 1024, 'height': 500})
        await fg.set_content(f"""<html dir="rtl"><body style="margin:0;width:1024px;height:500px;overflow:hidden;font-family:'Noto Sans Hebrew','DejaVu Sans',sans-serif;background:linear-gradient(135deg,#1f4d3a 0%,#2f6b52 60%,#b4581c 140%);color:#fff;position:relative">
        <div style="position:absolute;right:70px;top:110px;width:520px">
          <div style="display:flex;align-items:center;gap:22px"><img src="data:image/png;base64,{__import__('base64').b64encode(open(ROOT+'icon-512.png','rb').read()).decode()}" style="width:110px;height:110px;border-radius:26px;box-shadow:0 8px 24px #0005">
          <div style="font-size:76px;font-weight:800;letter-spacing:1px" dir="ltr">ILDetect</div></div>
          <div style="font-size:38px;font-weight:700;margin-top:26px;line-height:1.3">יומן שטח לגלאי מתכות</div>
          <div style="font-size:26px;margin-top:12px;opacity:.9;line-height:1.4">מפה · מסלולים · ממצאים · בטיחות בשטח</div></div>
        <img src="data:image/png;base64,{__import__('base64').b64encode(open(os.path.join(OUT,'02-map.png'),'rb').read()).decode()}" style="position:absolute;left:70px;top:40px;width:240px;border-radius:26px;border:8px solid #111;box-shadow:0 14px 40px #0007;transform:rotate(-4deg)">
        </body></html>""")
        await fg.wait_for_timeout(1500); await fg.screenshot(path=os.path.join(OUT, 'feature-graphic-1024x500.png'))
        await b.close()
    for c in COINS: os.remove(os.path.join(OUT, c[0]))
    Image.open(os.path.join(ROOT, 'icon-512.png')).convert('RGBA').save(os.path.join(OUT, 'icon-512.png'))
    for f in sorted(os.listdir(OUT)): print(f, Image.open(os.path.join(OUT, f)).size)

asyncio.run(main())
