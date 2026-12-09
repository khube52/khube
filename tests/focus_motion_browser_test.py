"""Measure actual opacity/geometry over successive browser frames, including a forced motion preference."""
import base64,json,os,pathlib,re
from functools import lru_cache
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
@lru_cache(None)
def module(path):
    s=path.read_text(encoding='utf-8');s=re.sub(r'(?<=from )([\'\"])(\.[^\'\"]+)\1',lambda m:json.dumps(module((path.parent/m[2]).resolve())),s)
    return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':650},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('async url=>{const m=await import(url);await m.mount(document.getElementById("app"),async()=>"U2 R U");}',module(ROOT/'apps/web/src/app.js'))
    def frames(trigger):
        return page.evaluate('''async sel=>{const nav=document.querySelector('.header-nav'),panel=document.querySelector('#recent-widget'),cube=document.querySelector('#cube-main'),clock=document.querySelector('#clock');const read=()=>{const r=cube.getBoundingClientRect(),c=clock.getBoundingClientRect();return {nav:nav.getClientRects().length?Number(getComputedStyle(nav).opacity):0,panel:panel.getClientRects().length?Number(getComputedStyle(panel).opacity):0,center:r.x+r.width/2,width:r.width,clock:c.x+c.width/2,focused:document.querySelector('.shell').classList.contains('practice-focus'),navTransform:getComputedStyle(nav).transform}};const a=[read()];window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true,cancelable:true}));const start=performance.now();while(performance.now()-start<420){await new Promise(requestAnimationFrame);a.push(read())}return a}''',trigger)
    for trigger in ['#start-stop','#clock']:
        a=frames(trigger);nav=[f['nav'] for f in a];panel=[f['panel'] for f in a];print(trigger,'nav',nav[0],nav[-1],sum(0<x<.99 for x in nav),'panel',panel[0],panel[-1],sum(0<x<.99 for x in panel),flush=True)
        assert sum(0<x<.99 for x in nav)>=3 and sum(0<x<.99 for x in panel)>=3,a
        assert all(abs(f['center']-a[0]['center'])<1.1 and abs(f['width']-a[0]['width'])<1.1 and abs(f['clock']-a[0]['clock'])<1.1 for f in a),a
        assert a[-1]['focused']==(trigger=='#start-stop')
        if trigger=='#clock':assert any(f['navTransform']!='none' for f in a)
    # The explicit preference enables motion even when the OS asks for reduced motion.
    data=page.evaluate('''async url=>{const {renderGuide}=await import(url);const el=document.querySelector('#scramble');const run={phase:'guiding',pending:['R','U','F'],guideFeedback:null,guideDelayUntil:0,reason:''};renderGuide(el,run);run.pending.shift();renderGuide(el,run);const n=el.firstElementChild,rest=el.querySelector('span');const a=[];const start=performance.now();while(performance.now()-start<300){await new Promise(requestAnimationFrame);a.push([Number(getComputedStyle(n).opacity),getComputedStyle(n).transform,Number(getComputedStyle(rest).opacity)])}return a}''',module(ROOT/'apps/web/src/guide-display.js'))
    assert sum(0<x[0]<.99 for x in data)>=3 and sum(0<x[2]<.99 for x in data)>=3,data
    assert data[-1][0]==1 and data[-1][2]==1
    page.locator('[data-nav=settings]').click();page.locator('#panel-motion').select_option('off');page.locator('[data-nav=timer]').click();page.locator('#new-scramble').click();a=frames('#start-stop');assert not any(0<f['nav']<.99 for f in a);assert a[-1]['focused'];page.keyboard.press('Space');expect(page.locator('.header-nav')).to_be_visible()
    assert not errors,errors;browser.close();print('Real focus fades, return slide, guide motion with reduced-motion OS preference, and explicit off passed.')
