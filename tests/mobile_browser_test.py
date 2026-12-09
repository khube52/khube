"""Portrait mobile UI smoke test, no network/physical BLE required."""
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
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('async url=>{const m=await import(url);await m.mount(document.getElementById("app"),async()=>"R U2 R\u0027 F2 D B2 L2 U F R D2 B\u0027 R2 U2 L D2 F\u0027 U L2 B D2");}',module(ROOT/'apps/web/src/app.js'))
    page.locator('#focus-toggle').click()
    for w,h in [(320,640),(360,740),(390,844),(412,915),(768,1024)]:
        page.set_viewport_size({'width':w,'height':h})
        for name in ['timer','training','history','stats','cube','achievements','settings']:
            page.locator('[data-nav='+name+']').tap();expect(page.locator('#page-'+name)).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,h,name,page.evaluate('document.documentElement.scrollWidth'))
            assert page.locator('[data-nav]').count()==7
            if w<=720:
                assert page.locator('.shell > .header-nav button').count()==5
                assert page.locator('.mobile-secondary button').count()==2
                assert page.locator('.shell > .header-nav').evaluate('(el)=>Math.abs(el.getBoundingClientRect().bottom-innerHeight)<=1')
            else:
                assert page.locator('header .header-nav button').count()==7
            assert page.locator('[data-nav]').evaluate_all('(buttons)=>buttons.every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.width>0})'),(w,h,name)
        page.locator('[data-nav=timer]').tap()
        if w<=720:
            assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1'),(w,h,'timer',page.evaluate('document.documentElement.scrollHeight'))
        page.locator('[data-nav=training]').tap();page.locator('.training-card-open').first.tap();expect(page.locator('#training-detail')).to_be_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,h,'detail',page.evaluate('document.documentElement.scrollWidth'));page.locator('#training-back').tap()
        print(f'{w}x{h}: seven tabs and training detail fit horizontally',flush=True)
    assert not errors,errors
    browser.close()
