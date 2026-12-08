"""Chromium workflow with compiled assets loaded in memory.
Verifies browser layout, animation, 2D and in-memory solves; no persistence or Bluetooth hardware.
"""
import os, pathlib, base64, json, re
from functools import lru_cache
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
@lru_cache(None)
def module(path):
    source=path.read_text(encoding='utf-8')
    source=re.sub(r'(?<=from )([\'\"])(\.[^\'\"]+)\1',lambda m:json.dumps(module((path.parent/m[2]).resolve())),source)
    return 'data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()

def sample(page,button,panel,prop):
    return page.evaluate('''async ([b,p,prop])=>{const el=document.querySelector(p); const read=()=>({size:el.getBoundingClientRect()[prop], centers:['#cube-main','#clock'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.x+r.width/2}),active:el.getAnimations().length});const a=[read()];document.querySelector(b).click();const start=performance.now();while(performance.now()-start<680){await new Promise(requestAnimationFrame);a.push(read())}return a}''',[button,panel,prop])
def verify(samples,width,animated=True):
    start,end=samples[0]['size'],samples[-1]['size'];assert abs(start-end)>30,(start,end)
    lo,hi=sorted([start,end]);intermediate=[s for s in samples if lo+3<s['size']<hi-3];assert (len(intermediate)>=4 and any(s['active'] for s in intermediate)) if animated else not intermediate,(start,end,len(intermediate))
    assert all(abs(c-width/2)<1.1 for s in samples for c in s['centers']),samples
    return len(intermediate)


with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':650},reduced_motion='no-preference');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('async url => {const m=await import(url); await m.mount(document.getElementById("app"),async()=>"U2");}',module(ROOT/'apps/web/src/app.js'))
    page.evaluate('document.getElementById("notice").textContent=""');page.locator('#focus-toggle').click()
    for b,el in [('#rail-toggle','#rail-content'),('#recent-toggle','#recent-content')]:
        for action in ['close','open']:
            samples=sample(page,b,el,'height');print(b,action,verify(samples,1366,True), 'intermediate frames',flush=True)
    # Reversing a collapse during its transition must leave the panel open and interactive.
    for button,panel in [('#rail-toggle','#rail-content'),('#recent-toggle','#recent-content')]:
        page.locator(button).click();page.wait_for_timeout(45);page.locator(button).click();page.wait_for_timeout(250);expect(page.locator(button)).to_have_attribute('aria-expanded','true');assert page.locator(panel).evaluate('e=>!e.inert&&e.getBoundingClientRect().height>20')
    for panel,text in [('#metrics-widget','#metric-ao5'),('#recent-widget','#recent-times li')]:
        if panel=='#recent-widget':
            page.locator('#start-stop').click();page.wait_for_timeout(100);page.locator('#start-stop').click()
        before=page.locator(text).first.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)')
        grip=page.locator(panel+' .widget-resize:not(.widget-resize-x):not(.widget-resize-y)');grip.focus()
        for _ in range(5):page.keyboard.press('ArrowRight');page.keyboard.press('ArrowDown')
        page.wait_for_timeout(150)
        straight=page.locator(text).first.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)')
        assert straight>=before*.85,(panel,before,straight)
        before_rect=page.locator(panel).bounding_box()
        for _ in range(8):page.keyboard.press('Shift+ArrowRight')
        page.wait_for_timeout(150)
        after=page.locator(text).first.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)');after_rect=page.locator(panel).bounding_box()
        assert after>=straight-.1,(panel,before,straight,after)
        assert abs(after_rect['width']/after_rect['height']-before_rect['width']/before_rect['height'])<.035,(before_rect,after_rect)
        print(panel,'font size',before,straight,after,flush=True)
        toggle='#rail-toggle' if panel=='#metrics-widget' else '#recent-toggle'
        for action in ['close','open']:
            samples=sample(page,toggle,panel,'height');print(panel,action,verify(samples,1366,True),'intermediate frames after resize',flush=True)
        assert abs(page.locator(panel).bounding_box()['height']-after_rect['height'])<2

    page.locator('[data-nav=settings]').click();page.locator('#reset-panel-positions').click();page.locator('#panel-color').fill('#703baf');page.locator('#panel-color').dispatch_event('input');page.locator('#panel-opacity').fill('37');page.locator('#wallpaper-opacity').fill('93');page.locator('#background').select_option('aurora')
    assert page.locator('html').evaluate('e=>e.style.getPropertyValue("--panel-opacity")==="37%" && e.style.getPropertyValue("--panel-color")==="#703baf" && e.style.getPropertyValue("--wallpaper-opacity")==="0.93"')
    assert page.evaluate('getComputedStyle(document.body,"::before").animationName')=='aurora-drift'
    # Use a locally generated animated GIF, never an external asset.
    import io
    from PIL import Image
    f=io.BytesIO();frames=[Image.new('RGB',(16,16),c) for c in ['#172744','#555099']];frames[0].save(f,format='GIF',save_all=True,append_images=frames[1:],duration=350,loop=0)
    page.locator('#wallpaper').set_input_files({'name':'test.gif','mimeType':'image/gif','buffer':f.getvalue()});expect(page.locator('html')).to_have_attribute('data-animated-wallpaper','true')
    page.locator('[data-nav=timer]').click();assert 'data:image/gif' in page.evaluate('getComputedStyle(document.body,"::after").backgroundImage')
    assert '0.37' in page.locator('#metrics-widget').evaluate('e=>getComputedStyle(e).backgroundColor') or '37%' in page.locator('#metrics-widget').evaluate('e=>getComputedStyle(e).backgroundColor')
    page.emulate_media(reduced_motion='reduce');assert page.evaluate('getComputedStyle(document.body,"::before").animationName')=='none';assert page.evaluate('getComputedStyle(document.body,"::after").backgroundImage')=='none'
    page.emulate_media(reduced_motion='no-preference');page.locator('[data-nav=settings]').click();page.locator('#remove-wallpaper').click();page.locator('#panel-color-reset').click();page.locator('#panel-opacity').fill('85');page.locator('#wallpaper-opacity').fill('35');page.locator('#background').select_option('aurora');page.locator('[data-nav=timer]').click();page.screenshot(path='/tmp/khube044-appearance.png')
    # Independent guide rendering: advancing moves animates only on a changed sequence.
    guide=module(ROOT/'apps/web/src/guide-display.js');result=page.evaluate('''async url=>{const {renderGuide}=await import(url);const el=document.createElement('p');el.id='guide-test';document.body.append(el);const run={phase:'guiding',pending:['R','U','F'],guideFeedback:null,guideDelayUntil:0,reason:''};renderGuide(el,run);run.pending.shift();renderGuide(el,run);const node=el.firstElementChild,active=node.getAnimations().length,rest=el.querySelector('span').getAnimations().length;renderGuide(el,run);const same=el.firstElementChild===node;el.remove();return {active,rest,same};}''',guide);assert result['active']>0 and result['rest']>0 and result['same'],result
    page.locator('[data-nav=training]').click();page.locator('[data-family=F2L]').click();page.locator('[data-case="f2l-1"]').click();
    for key in ['alg','stat']:
        button=page.locator('#training-'+key+'-toggle');content=page.locator('#training-'+key+'-content');button.click();expect(content).to_be_hidden();button.click();expect(content).to_be_visible();page.wait_for_timeout(250);assert content.evaluate('e=>!e.inert')
    assert not errors,errors;browser.close();print('Animated panel height, scalable text, local GIF, opacity and reduced motion passed.')
