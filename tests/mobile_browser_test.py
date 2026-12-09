"""Run the real autonomous build in Chromium (touch + desktop), without fake assets."""
import functools, http.server, os, pathlib, threading
from playwright.sync_api import sync_playwright, expect

ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
handler=functools.partial(QuietHandler,directory=str(ROOT))
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2,service_workers='block')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        expect(page.locator('#scramble')).not_to_have_text('Chargement…',timeout=20000)
        expect(page.locator('#start-stop')).to_have_count(0)
        page.locator('#focus-toggle').click()
        def nav(name):
            page.locator('[data-nav='+name+']').tap()
            expect(page.locator('#page-'+name)).to_be_visible()
            page.wait_for_function("() => !document.querySelector('.page:not([hidden])')?.getAnimations().some(a=>a.playState==='running')")
        for w,h in [(320,640),(360,740),(390,844),(412,915),(768,1024)]:
            page.set_viewport_size({'width':w,'height':h})
            for name in ['timer','training','history','stats','cube','achievements','settings']:
                nav(name)
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,h,name)
                assert page.locator('[data-nav]').count()==7
                if w<=720:
                    assert page.locator('.shell > .header-nav button').count()==5
                    assert page.locator('.mobile-secondary button').count()==2
                    assert page.locator('.shell > .header-nav').evaluate('(el)=>Math.abs(el.getBoundingClientRect().bottom-innerHeight)<=1')
                else:
                    assert page.locator('header .header-nav button').count()==7
                assert page.locator('[data-nav]').evaluate_all('(buttons)=>buttons.every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.width>0})'),(w,h,name)
            nav('timer')
            if w<=720:
                assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1'),(w,h,'timer',page.evaluate('document.documentElement.scrollHeight'))
                assert page.locator('#clock').evaluate('e=>e.getBoundingClientRect().bottom<document.querySelector(".header-nav").getBoundingClientRect().top')
                assert page.locator('#clock').evaluate('e=>{const r=e.getBoundingClientRect();return Math.abs(r.y+r.height/2-innerHeight/2)<innerHeight*.14}'),(w,h,'clock center')
                assert page.locator('#metrics-widget').evaluate('e=>{const r=e.getBoundingClientRect(),nav=document.querySelector(".header-nav").getBoundingClientRect();return nav.top-r.bottom>=-1&&nav.top-r.bottom<64}'),(w,h,'bottom metrics')
            nav('training')
            expect(page.locator('.case-probability').first).to_contain_text('%')
            page.locator('.training-card-open').first.tap()
            expect(page.locator('#training-detail')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,h,'detail')
            page.locator('#training-back').tap()
            print(f'{w}x{h}: navigation, timer and training detail',flush=True)
        page.set_viewport_size({'width':390,'height':844})
        nav('timer')
        page.locator('#focus-toggle').click()
        expect(page.locator('.head-session')).to_be_hidden()
        # A drag on the preview must not start a manual solve.
        cube=page.locator('#cube-main .cube-scene').bounding_box()
        cdp=page.context.new_cdp_session(page)
        x,y=cube['x']+cube['width']/2,cube['y']+cube['height']/2
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+40,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        expect(page.locator('#timer-status')).to_have_text('Prêt à résoudre')
        # Tap an empty surface at the edge, not the clock or a button.
        page.touchscreen.tap(6,round(page.locator('#clock').bounding_box()['y']+20))
        expect(page.locator('.shell')).to_have_class(__import__('re').compile('practice-focus'))
        rect=page.locator('#clock').bounding_box()
        cdp=page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':rect['x']+rect['width']/2,'y':rect['y']+rect['height']/2}]})
        expect(page.locator('.chrono-touch')).to_have_count(1)
        expect(page.locator('.chrono-touch')).to_have_count(0,timeout=1000)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        expect(page.locator('#mobile-penalties')).to_be_visible()
        page.locator('[data-mobile-penalty="+2"]').tap()
        expect(page.locator('[data-mobile-penalty="+2"]')).to_have_attribute('aria-pressed','true')
        page.locator('[data-mobile-penalty="DNF"]').tap()
        expect(page.locator('[data-mobile-penalty="DNF"]')).to_have_attribute('aria-pressed','true')
        page.locator('[data-mobile-penalty="none"]').tap()
        expect(page.locator('[data-mobile-penalty="none"]')).to_have_attribute('aria-pressed','true')
        nav('history')
        expect(page.locator('#history-body tr')).to_have_count(1)
        page.reload()
        expect(page.locator('#history-body tr')).to_have_count(1)
        nav('settings')
        page.locator('#inspection-enabled').check()
        nav('timer')
        page.locator('#new-scramble').tap()
        page.locator('#clock').tap()
        expect(page.locator('#page-timer')).to_have_attribute('data-inspecting','true')
        page.locator('#clock').tap()
        expect(page.locator('#page-timer')).to_have_attribute('data-inspecting','false')
        page.locator('#clock').tap()
        expect(page.locator('#mobile-penalties')).to_be_visible()
        nav('settings')
        page.reload()
        expect(page.locator('#inspection-enabled')).to_be_checked()
        desktop=browser.new_page(viewport={'width':1366,'height':768},service_workers='block')
        desktop.goto(f'http://127.0.0.1:{server.server_port}/')
        expect(desktop.locator('#scramble')).not_to_have_text('Chargement…',timeout=20000)
        expect(desktop.locator('#start-stop')).to_have_count(0)
        desktop.keyboard.press('Space')
        expect(desktop.locator('#timer-status')).to_have_text('Résolution en cours')
        desktop.keyboard.press('Space')
        expect(desktop.locator('#timer-status')).to_have_text('Résolution terminée')
        desktop.close()
        assert not errors,errors
        browser.close()
finally:
    server.shutdown()
    server.server_close()
