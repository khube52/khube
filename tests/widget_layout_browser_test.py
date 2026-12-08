"""Exercise independent resize axes, responsive content and scroll-free guide animations."""
import base64,json,os,pathlib,re
from functools import lru_cache
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
@lru_cache(None)
def module(path):
    source=path.read_text(encoding='utf-8')
    source=re.sub(r'(?<=from )([\'\"])(\.[^\'\"]+)\1',lambda m:json.dumps(module((path.parent/m[2]).resolve())),source)
    return 'data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('async u=>{await (await import(u)).mount(document.getElementById("app"),async()=>"R U2 F");}',module(ROOT/'apps/web/src/app.js'))
    page.locator('#focus-toggle').click()
    def dimensions(panel):
        return page.locator(panel).evaluate('''e=>{const r=e.getBoundingClientRect(),g=e.querySelector('.rail-metrics,.recent-times'),v=e.querySelector('.metric-card strong,.recent-times li'),c=e.querySelector('#rail-content,#recent-content');return {w:r.width,h:r.height,columns:getComputedStyle(g).gridTemplateColumns.split(' ').length,font:parseFloat(getComputedStyle(v).fontSize),overflow:c.scrollWidth-c.clientWidth,vertical:c.scrollHeight-c.clientHeight}}''')
    def drag(panel,axis,dx,dy):
        el=page.locator(panel+' .widget-resize-'+axis);r=el.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=12);page.mouse.up();page.wait_for_timeout(100)
    # Move away from viewport edge so drag travel is not limited by browser bounds.
    for id in ['metrics','recent']:
        panel='#'+id+'-widget';handle=page.locator('#'+id+'-drag');r=handle.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-450,y,steps=10);page.mouse.up()
        original=dimensions(panel);drag(panel,'x',260,0);wide=dimensions(panel)
        assert wide['w']>original['w']+240 and abs(wide['h']-original['h'])<2,(original,wide)
        assert wide['columns']>original['columns'] and wide['overflow']<=1,(original,wide)
        drag(panel,'y',0,-min(110,wide['h']-76));short=dimensions(panel)
        assert abs(short['w']-wide['w'])<2 and short['h']<wide['h'] and short['font']<=wide['font']+.1,(wide,short)
        assert short['overflow']<=1 and short['font']>=11,(wide,short)
        print(id,original,wide,short,flush=True)
    page.locator('[data-nav=settings]').click();page.locator('#reset-panel-positions').click();page.locator('[data-nav=timer]').click();page.wait_for_timeout(100)
    # Labels use foreground color, not muted gray, and have a useful weight and size.
    assert page.evaluate('''()=>{const l=getComputedStyle(document.querySelector('.metric-card span')),v=getComputedStyle(document.querySelector('.metric-card strong'));return l.color===v.color&&parseFloat(l.fontSize)>=12&&Number(l.fontWeight)>=600}''')
    page.screenshot(path='/tmp/khube045-panels.png')
    def guide_check(selector):
        result=page.evaluate('''async ([url,sel])=>{const {renderGuide}=await import(url),el=document.querySelector(sel);const run={phase:'guiding',pending:Array.from({length:35},(_,i)=>['R','U2',"F'",'D2'][i%4]),guideFeedback:null,guideDelayUntil:0,reason:''};renderGuide(el,run);run.pending.shift();renderGuide(el,run);let samples=[];for(let i=0;i<15;i++){await new Promise(requestAnimationFrame);const c=getComputedStyle(el);samples.push([c.scrollbarWidth,c.overflowX,c.overflowY,el.getBoundingClientRect().height,el.firstElementChild.getAnimations().length]);}return samples}''',[module(ROOT/'apps/web/src/guide-display.js'),selector])
        assert all(r[0]=='none' and r[1]=='hidden' and r[2]=='auto' for r in result),result
        assert any(r[4]>0 for r in result),result
        assert max(r[3] for r in result)-min(r[3] for r in result)<1,result
    guide_check('#scramble');page.locator('[data-nav=training]').click();page.locator('[data-family=F2L]').click();page.locator('[data-case="f2l-1"]').click();guide_check('#training-scramble')
    assert not errors,errors;browser.close();print('Responsive content, readable labels and invisible scramble scrollbars passed.')
