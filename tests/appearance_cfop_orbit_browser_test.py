"""Check real pointer capture, CFOP caption centers, wallpaper blur and default preset."""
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
    page.locator('[data-nav=settings]').click();expect(page.locator('#palette')).to_have_value('custom');expect(page.locator('#custom-accent')).to_have_value('#ff0000');expect(page.locator('#background')).to_have_value('paper');expect(page.locator('#ui-font')).to_have_value('mono');expect(page.locator('#timer-font')).to_have_value('mono')
    page.locator('#wallpaper-blur').fill('50');page.locator('#wallpaper-blur').dispatch_event('change');assert page.evaluate('getComputedStyle(document.body,"::after").filter')=='blur(12px)';expect(page.locator('#wallpaper-blur-value')).to_have_text('50 %')
    page.locator('#preset-name').fill('Flou');page.locator('#preset-form button').click();page.wait_for_function('savedSnapshot.settings.presets.some(p=>p.name==="Flou"&&p.appearance.wallpaperBlur===50)');page.locator('#reset-appearance').click();expect(page.locator('#wallpaper-blur')).to_have_value('0');page.locator('[data-apply-preset]').first.click();expect(page.locator('#wallpaper-blur')).to_have_value('50')
    page.locator('[data-nav=timer]').click();page.wait_for_timeout(100);page.screenshot(path='/tmp/khube0411-default.png');page.locator('#virtual-mode').click();page.wait_for_timeout(200)
    scene=page.locator('#cube-main .cube-scene');obj=page.locator('#cube-main .cube-object');r=scene.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
    for dx,dy in [(90,40),(-70,-50),(80,-60)]:
        old=obj.evaluate('e=>e.style.transform');page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=6);page.mouse.up();assert obj.evaluate('e=>e.style.transform')!=old
    # Repeat drag after a real animated face turn and while focus is active.
    page.keyboard.press('R');page.wait_for_timeout(200);old=obj.evaluate('e=>e.style.transform');page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+80,y+30,steps=7);page.mouse.up();assert obj.evaluate('e=>e.style.transform')!=old
    print('Default preset, blur persistence and repeated orbit drags passed.',flush=True)
    # Use a staged, mathematically verified CFOP solve with a very short OLL.
    result=page.evaluate('''async ([reportUrl,coreUrl,cfopUrl])=>{const {mountCompactReport}=await import(reportUrl),{inverse}=await import(coreUrl),{catalog,physicalNotation}=await import(cfopUrl);const by=id=>catalog().find(c=>c.id===id);const cross=['U'],f2l=physicalNotation(by('f2l-1').algorithms[0]),oll=physicalNotation(by('oll-27').algorithms[0]),pll=physicalNotation(by('pll-T').algorithms[0]);const turns=[...cross,...f2l,...oll,...pll];let t=0;const moves=turns.map((move,i)=>({move,tMs:t+=i===0?0:i<cross.length+f2l.length?500:i<cross.length+f2l.length+oll.length?10:230}));const solve={source:'gan',scramble:inverse(turns).join(' '),moves,timeMs:t,penalty:'none'};const parent=document.getElementById('chrono-cfop');mountCompactReport(parent,solve);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return [...parent.querySelectorAll('.chrono-cfop-segment')].map(e=>{const a=e.querySelector('i').getBoundingClientRect(),b=e.querySelector('small').getBoundingClientRect();return {name:e.querySelector('small').textContent,bar:a.width,delta:Math.abs(a.x+a.width/2-b.x-b.width/2),caption:b.width};});}''',[module(ROOT/'apps/web/src/compact-report.js'),module(ROOT/'packages/core/src/cube.js'),module(ROOT/'packages/core/src/cfop.js')]);print(result,flush=True);assert len(result)>=3 and any(x['name']=='OLL' and x['bar']<x['caption'] for x in result),result;assert all(x['delta']<1 for x in result),result
    page.screenshot(path='/tmp/khube0411-render.png');assert not errors,errors;browser.close()
