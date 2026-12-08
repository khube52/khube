"""Compare the actual compiled Chrono and training layouts, without a Bluetooth device."""
import base64, json, os, pathlib, re
from functools import lru_cache
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
@lru_cache(None)
def module(path):
    s=path.read_text(encoding='utf-8');s=re.sub(r'(?<=from )([\'\"])(\.[^\'\"]+)\1',lambda m:json.dumps(module((path.parent/m[2]).resolve())),s)
    return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':650});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('''() => {window.savedSnapshot=null;const db={transaction:()=>{const tx={objectStore:()=>({get:()=>{const r={};setTimeout(()=>{r.result=window.savedSnapshot;r.onsuccess?.()},0);return r;},put:(value)=>{window.savedSnapshot=structuredClone(value);setTimeout(()=>tx.oncomplete?.(),0);}})};return tx;}};Object.defineProperty(window,'indexedDB',{value:{open:()=>{const r={result:db};setTimeout(()=>r.onsuccess?.(),0);return r;}}});}''')
    page.evaluate('async url=>{const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"R U2 R\u0027 F2 D B2 L2 U F R D2 B\u0027 R2 U2 L D2 F\u0027 U L2 B D2");}',module(ROOT/'apps/web/src/app.js'))
    page.locator("#focus-toggle").click()
    def nav(name):
        page.locator('[data-nav='+name+']').click();expect(page.locator('#page-'+name)).to_be_visible()
    def geometry(kind):
        return page.evaluate('''kind=>{const prefix=kind==='timer'?'#page-timer':'#training-detail';const cube=document.querySelector(kind==='timer'?'#cube-main':'#training-cube');const clock=document.querySelector(kind==='timer'?'#clock':'#training-clock');const scramble=document.querySelector(prefix+' .scramble-block');const c=cube.getBoundingClientRect(),k=clock.getBoundingClientRect(),s=scramble.getBoundingClientRect();return [c.x+c.width/2,c.y,c.height,parseFloat(getComputedStyle(cube.querySelector('.cube-object')).width),k.y,k.height,parseFloat(getComputedStyle(clock).fontSize),s.y,s.height]}''',kind)
    def fit():
        assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1'),page.evaluate('({w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollHeight})')
    for mode in ['manual','virtual']:
        nav('timer')
        if mode=='virtual': page.locator('#virtual-mode').click()
        for w,h in [(1920,900),(1440,760),(1366,650),(1280,600),(1024,600)]:
            page.set_viewport_size({'width':w,'height':h});fit();t=geometry('timer')
            nav('training');
            if not page.locator('#training-detail').is_visible(): page.locator('[data-case="pll-T"]').click()
            page.locator('#training-source').select_option(mode);fit();g=geometry('training')
            print(mode,w,h,'chrono',t,'training',g,flush=True)
            assert all(abs(a-b)<1.1 for a,b in zip(g,t)),(mode,w,h,g,t)
            assert page.locator('#training-case-name').inner_text()=='T Perm'
            assert page.locator('#training-next-face').count()==0 and page.locator('#training-feedback').count()==0
            assert page.locator('.training-options').evaluate('e=>{const r=e.getBoundingClientRect();return r.right>=innerWidth-13&&r.bottom>=innerHeight-13}')
            page.locator('.training-extra summary').click();fit();assert geometry('training')==g;page.locator('.training-extra summary').click()
            page.locator('#training-mode').select_option('memory');expect(page.locator('#training-mode-help')).to_contain_text('masqués');assert geometry('training')==g
            if mode=='manual' and w==1366: page.screenshot(path='/tmp/khube037-training.png',full_page=False)
            nav('timer');
            if mode=='manual' and w==1366: page.screenshot(path='/tmp/khube037-timer.png',full_page=False)
    nav('training');page.set_viewport_size({'width':1366,'height':650});page.locator('#nav-toggle').click();assert abs(geometry('training')[0]-683)<1;fit();page.locator('#nav-toggle').click()
    for name in ['stats','cube','settings','history']:
        nav(name);print(name,page.evaluate('({page:document.querySelector(".shell").dataset.page,right:document.querySelector("main").getBoundingClientRect().right,width:innerWidth})'),flush=True);assert page.evaluate('Math.abs(document.querySelector("main").getBoundingClientRect().right-innerWidth)<2')
    assert not errors,errors
    browser.close();print('Shared stage, modes, settings and page transitions passed.')
