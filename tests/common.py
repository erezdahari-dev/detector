# קוד משותף לבדיקות. נתיבים יחסיים לשורש המאגר.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE) + '/'
FX = os.path.join(HERE, 'fixtures') + '/'
NM = os.path.join(HERE, 'node_modules') + '/'
import asyncio, json, xml.dom.minidom as X
from datetime import datetime, timezone, timedelta
import asyncio
from playwright.async_api import async_playwright
APP=ROOT
M={'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js':NM+'@supabase/supabase-js/dist/umd/supabase.js','https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.9.0/proj4.js':NM+'proj4/dist/proj4.js','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js':NM+'leaflet/dist/leaflet.js','https://unpkg.com/leaflet@1.9.4/dist/leaflet.css':NM+'leaflet/dist/leaflet.css','https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js':NM+'leaflet.heat/dist/leaflet-heat.js'}
APP=ROOT
R=[]
def ok(name, cond, extra=''): R.append(('✅' if cond else '❌')+' '+name+(' — '+str(extra) if extra else ''))
SR="""window.__say='';window.SpeechRecognition=window.webkitSpeechRecognition=class{start(){setTimeout(()=>this.onresult&&this.onresult({results:[[{transcript:window.__say}]]}),50)}};"""
async def mk(b, fake=True):
  c=await b.new_context(viewport={'width':390,'height':844},geolocation={'latitude':32.2879,'longitude':34.9275,'accuracy':5},permissions=['geolocation','microphone'],accept_downloads=True,service_workers='block',bypass_csp=True,timezone_id='Asia/Jerusalem')
  pg=await c.new_page(); errs=[]; tiles=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('console',lambda m: errs.append('CSP: '+m.text[:200]) if 'Content Security Policy' in m.text else None)
  async def route(r):
    u=r.request.url
    if 'supabase-js' in u and fake: await r.fulfill(path=FX+'fakesb.js',content_type='text/javascript')
    elif u in M: await r.fulfill(path=M[u])
    elif 'marine-api' in u: await r.fulfill(path=FX+'sea.json',content_type='application/json')
    elif 'api.open-meteo.com' in u: await r.fulfill(path=FX+'wx.json',content_type='application/json')
    elif u.startswith('https://app/'): await r.fulfill(path=APP+(u[12:].split('?')[0].split('#')[0] or 'index.html'))
    elif 'palopenmaps.org/tiles' in u: tiles.append(u); await r.fulfill(path=FX+'photo.png')
    else: await r.abort()
  await pg.route('**/*',route); await pg.add_init_script(SR); await pg.add_init_script("try{localStorage.setItem('toured','1');if(!window.__noConsent)localStorage.setItem('consent',JSON.stringify({v:99,t:1}))}catch(e){}")
  return c,pg,errs,tiles
async def idb(pg, store):
  return await pg.evaluate("s=>new Promise(r=>{const q=indexedDB.open('detector-log');q.onsuccess=()=>{const t=q.result.transaction(s).objectStore(s).getAll();t.onsuccess=()=>r(t.result.map(x=>({...x,photo:!!x.photo,blob:x.blob?x.blob.size:undefined})))}})", store)