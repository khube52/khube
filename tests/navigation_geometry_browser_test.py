"""Check stable header centering across tabs and restored cube materials."""
import base64, json, os, pathlib, re
from functools import lru_cache
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
@lru_cache(None)
def module(path):
    if path.name=='secret-assets.js':
        s='\n'.join(f'export const {name}_wallpaper="data:image/webp;base64,AAAA"; export const {name}_music="data:audio/mpeg;base64,AAAA";' for name in ['ad','rzizi','mogbang'])
    else:
        s=path.read_text(encoding='utf-8');s=re.sub(r'(?<=from )([\'\"])(\.[^\'\"]+)\1',lambda m:json.dumps(module((path.parent/m[2]).resolve())),s)
    return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':650});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('''() => {window.savedSnapshot=null;const db={transaction:()=>{const tx={objectStore:()=>({get:()=>{const r={};setTimeout(()=>{r.result=window.savedSnapshot;r.onsuccess?.()},0);return r;},put:(value)=>{window.savedSnapshot=structuredClone(value);setTimeout(()=>tx.oncomplete?.(),0);}})};return tx;}};Object.defineProperty(window,'indexedDB',{value:{open:()=>{const r={result:db};setTimeout(()=>r.onsuccess?.(),0);return r;}}});}''')
    page.evaluate('async url=>{const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"R U");}',module(ROOT/'apps/web/src/app.js'))
    def nav(name):
        page.locator('[data-nav='+name+']').click();expect(page.locator('#page-'+name)).to_be_visible()
    def positions():
        return page.evaluate("""()=>{const r=document.querySelector('header').getBoundingClientRect(),s=document.querySelector('.head-session').getBoundingClientRect();return [r.x,r.width,s.x+s.width/2,document.documentElement.clientWidth]}""")
    for w,h in [(1366,650),(1440,900),(1024,600)]:
        page.set_viewport_size({'width':w,'height':h});nav('timer');base=positions();assert base[3]==w,(w,base)
        for name in ['training','history','stats','cube','settings','achievements','timer']:
            nav(name);now=positions();print(w,h,name,base,now,flush=True);assert max(abs(a-b) for a,b in zip(base,now))<1.1,(name,base,now)
        nav('training');page.locator('[data-case="pll-T"]').click();now=positions();assert max(abs(a-b) for a,b in zip(base,now))<1.1,(base,now)
        for name in ['settings','history','timer','training']:
            nav(name);now=positions();assert max(abs(a-b) for a,b in zip(base,now))<1.1,(name,base,now)
        if page.locator('#training-back').is_visible():page.locator('#training-back').click()
    nav('timer');assert page.locator('#cube-main .cube-face').first.evaluate('e=>getComputedStyle(e).gap')=='3.6px';assert page.locator('#cube-main .cube-face .sticker').first.evaluate('e=>getComputedStyle(e).borderRadius')=='4px';assert page.locator('#cube-main .cube-face').first.evaluate('e=>getComputedStyle(e).backgroundColor')=='rgb(21, 23, 22)';assert not errors,errors;browser.close()
