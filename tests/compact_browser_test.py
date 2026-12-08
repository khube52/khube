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

def fit(page,w,h):
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(80)
    result=page.evaluate('''()=>({h:document.documentElement.scrollHeight,w:document.documentElement.scrollWidth,center:['#cube-main','#clock'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.x+r.width/2}),bt:document.querySelector('#device').getBoundingClientRect().right,bottom:document.querySelector('.timer-center').getBoundingClientRect().bottom,rail:document.querySelector('.timer-rail').getBoundingClientRect().bottom})''')
    print(f'{w}x{h}: {result}',flush=True)
    assert result['h']<=h+1 and result['w']<=w+1,(w,h,result)
    assert all(abs(x-w/2)<1.1 for x in result['center']),result
    assert w-result['bt']<30,result
    assert max(result['bottom'],result['rail'])<=h+1,result
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':1366,'height':650},reduced_motion='reduce')
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>');page.evaluate('async url => {const m=await import(url); await m.mount(document.getElementById("app"));}',module(ROOT/'apps/web/src/app.js'));page.evaluate('document.getElementById("notice").textContent=""');expect(page.locator('#scramble-kind')).to_contain_text('non WCA');expect(page.locator('html')).to_have_attribute('data-theme','dark');expect(page.locator('html')).to_have_attribute('data-panel-motion','on')
    page.locator("#focus-toggle").click()
    for w,h in [(1920,900),(1366,650),(1280,600),(1024,600),(1440,760)]:fit(page,w,h)
    page.set_viewport_size({'width':1366,'height':650});page.wait_for_timeout(150)
    page.locator('[data-nav=settings]').click();page.locator('#panel-motion').select_option('off');page.locator('[data-nav=timer]').click()
    for b,el,prop in [('#rail-toggle','#rail-content','height'),('#recent-toggle','#recent-content','height')]:
        for action in ['close','open']:print(b,action,verify(sample(page,b,el,prop),1366,False),'intermediate frames',flush=True)
    # Resize both panels, collapse/reopen without losing dimensions, and reset.
    for panel,toggle in [('#metrics-widget','#rail-toggle'),('#recent-widget','#recent-toggle')]:
        grip=page.locator(panel+' .widget-resize:not(.widget-resize-x):not(.widget-resize-y)');before=page.locator(panel).bounding_box();grip.focus();page.keyboard.press('ArrowRight');page.keyboard.press('ArrowRight');page.keyboard.press('ArrowDown');page.wait_for_timeout(100)
        resized=page.locator(panel).bounding_box();assert resized['width']>=before['width']+15,(before,resized)
        grip_box=grip.bounding_box();x=grip_box['x']+grip_box['width']/2;y=grip_box['y']+grip_box['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-35,y-30,steps=6);page.mouse.up();page.wait_for_timeout(80)
        mouse_size=page.locator(panel).bounding_box();assert mouse_size['width']<resized['width']-15 or mouse_size['width']<=181,(resized,mouse_size);resized=mouse_size
        page.locator(toggle).click();page.wait_for_timeout(50);assert page.locator(panel).bounding_box()['height']<resized['height'];page.locator(toggle).click();page.wait_for_timeout(50);assert abs(page.locator(panel).bounding_box()['height']-resized['height'])<2
        assert abs(page.locator('#clock').evaluate('e=>e.getBoundingClientRect().x+e.getBoundingClientRect().width/2')-683)<1.1
    page.locator('[data-nav=settings]').click();page.locator('#reset-panel-positions').click();page.locator('[data-nav=timer]').click();page.wait_for_timeout(80);assert page.locator('.sized-widget').count()==0
    print('Resize, collapse/reopen and reset passed.',flush=True)
    assert page.locator('.header-nav button').count()==6
    for handle,panel,dx,dy in [('#metrics-drag','#metrics-widget',-220,35),('#recent-drag','#recent-widget',-330,-65)]:
        handle_box=page.locator(handle).bounding_box();before=page.locator(panel).bounding_box()
        x=handle_box['x']+handle_box['width']/2;y=handle_box['y']+handle_box['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=10);page.mouse.up();page.wait_for_timeout(80)
        expect(page.locator(panel)).to_have_class(re.compile('floating-widget'))
        after=page.locator(panel).bounding_box();assert abs(after['x']-before['x'])>50,(before,after)
        assert 0<=after['x'] and after['x']+after['width']<=1366.5
        assert 0<=after['y'] and after['y']+after['height']<=650.5
        page.locator(handle).focus();page.keyboard.press('ArrowLeft');page.wait_for_timeout(40)
        assert page.locator(panel).bounding_box()['x']<after['x']
        assert abs(page.locator('#clock').evaluate('e=>e.getBoundingClientRect().x+e.getBoundingClientRect().width/2')-683)<1.1
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(80)
    assert not page.locator('#metrics-widget').evaluate("e=>e.classList.contains('floating-widget')")
    page.set_viewport_size({'width':1366,'height':650});page.wait_for_timeout(80)
    expect(page.locator('#metrics-widget')).to_have_class(re.compile('floating-widget'))
    page.locator('[data-nav=settings]').click();page.locator('#reset-panel-positions').click();page.locator('[data-nav=timer]').click();page.wait_for_timeout(80)
    assert not page.locator('#metrics-widget').evaluate("e=>e.classList.contains('floating-widget')")
    assert not page.locator('#recent-widget').evaluate("e=>e.classList.contains('floating-widget')")
    print('Drag, keyboard movement, responsive fallback, reset and hidden navigation labels passed.',flush=True)
    # rapid reversal should start from actual in-flight position, then settle open
    page.locator('#rail-toggle').click();page.wait_for_timeout(60);page.locator('#rail-toggle').click();page.wait_for_timeout(260);expect(page.locator('#rail-toggle')).to_have_attribute('aria-expanded','true')
    # 6 real manual resolves -> last five are stored, recent list only 5 entries
    for _ in range(6):
        page.locator('#start-stop').click();page.wait_for_timeout(85);page.locator('#start-stop').click();expect(page.locator('#timer-status')).to_have_text('Résolution terminée');page.locator('#start-stop').click();expect(page.locator('#timer-status')).to_have_text('Prêt à résoudre')
    expect(page.locator('#recent-times li')).to_have_count(5);assert all(x!='—' for x in page.locator('#recent-times li').all_text_contents());expect(page.locator('#last-line')).to_contain_text('6 résolutions')
    page.locator('[data-nav=history]').click();expect(page.locator('#history-body tr')).to_have_count(6);page.locator('[data-penalty]').first.click();page.locator('[data-nav=timer]').click();expect(page.locator('#recent-times li').last).to_contain_text('+2');page.locator('[data-nav=history]').click();page.locator('[data-penalty]').first.click();page.locator('[data-nav=timer]').click();expect(page.locator('#recent-times li').last).to_have_text('DNF')
    page.locator('#virtual-mode').click();expect(page.locator('#move-panel')).to_be_visible();
    for w,h in [(1920,900),(1366,650),(1280,600),(1024,600),(1440,760)]:fit(page,w,h)
    page.locator('#page-timer [data-cube-mode="2d"]').click();expect(page.locator('#cube-main .cube-net')).to_be_visible();fit(page,1366,650)
    page.locator('[data-nav=settings]').click();page.locator('#custom-accent').fill('#f25ca2');page.locator('#custom-accent').dispatch_event('change');expect(page.locator('html')).to_have_attribute('data-palette','custom');expect(page.locator('#custom-accent')).to_have_value('#f25ca2');expect(page.locator('html')).to_have_attribute('data-palette','custom')
    page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');assert not errors,errors
    browser.close();print('Browser workflow passed.')
