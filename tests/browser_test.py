"""Run against the precompiled offline build; requires Python Playwright."""
import os, subprocess, time, urllib.request, pathlib, sys
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
env={**os.environ,'PORT':'5179'}
server=subprocess.Popen(['node','scripts/serve.mjs'],cwd=ROOT,env=env)
url='http://localhost:5179/'
try:
    for _ in range(50):
        try:
            urllib.request.urlopen(url,timeout=1).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:
        opts={'executable_path':os.environ['CHROMIUM_PATH']} if 'CHROMIUM_PATH' in os.environ else {}
        browser=p.chromium.launch(**opts)
        context=browser.new_context(viewport={'width':1366,'height':900},accept_downloads=True)
        page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(url);expect(page.locator('#scramble-kind')).to_contain_text('non WCA')
        expect(page.locator('#cube-main .cube-face .sticker')).to_have_count(54)
        def center(selector):
            b=page.locator(selector).bounding_box();return b['x']+b['width']/2
        for _ in range(2):
            page.locator('#nav-toggle').click();page.wait_for_timeout(600)
            assert abs(center('#cube-main')-683)<1 and abs(center('#clock')-683)<1
        page.locator('#rail-toggle').click();expect(page.locator('#rail-content')).to_have_attribute('aria-hidden','true');page.wait_for_timeout(600)
        assert abs(center('#cube-main')-683)<1 and abs(center('#clock')-683)<1
        page.locator('#rail-toggle').click();expect(page.locator('#rail-content')).to_have_attribute('aria-hidden','false');page.wait_for_timeout(600)
        expect(page.locator('#metric-ao5')).to_be_visible()
        assert abs(center('#cube-main')-683)<1 and abs(center('#clock')-683)<1
        page.keyboard.press('Space');expect(page.locator('#timer-status')).to_have_text('Résolution en cours')
        page.wait_for_timeout(120);page.keyboard.press('Space');expect(page.locator('#last-line')).to_contain_text('1 résolution')
        page.locator('#virtual-mode').click();scramble=page.locator('#scramble').inner_text().split();page.locator('#virtual-mode').blur() if hasattr(page.locator('#virtual-mode'),'blur') else page.evaluate('document.activeElement.blur()')
        for m in reversed(scramble):
            v=m[0];modifier='Alt+' if m.endswith('2') else '' if m.endswith("'") else 'Shift+';page.keyboard.press(modifier+v)
        expect(page.locator('#cube-main')).to_have_attribute('data-solved','true');expect(page.locator('#last-line')).to_contain_text('2 résolutions')
        page.locator('[data-nav=history]').click();expect(page.locator('#history-body tr')).to_have_count(2)
        page.locator('[data-penalty]').first.click();expect(page.locator('#history-body tr').first).to_contain_text('+2')
        page.locator('[data-detail]').first.click();expect(page.locator('#history-detail')).to_contain_text('Cube virtuel')
        page.locator('[data-nav=timer]').click();page.locator('#page-timer [data-cube-mode="2d"]').click();expect(page.locator('#cube-main')).to_have_attribute('data-view','2d');expect(page.locator('#cube-main .cube-net')).to_be_visible();expect(page.locator('#cube-main .cube-scene')).to_be_hidden();expect(page.locator('#cube-main .net-face .sticker')).to_have_count(54)
        page.locator('[data-nav=cube]').click();expect(page.locator('#gan-preview .cube-net')).to_be_visible();page.locator('#page-cube [data-cube-mode="3d"]').click();expect(page.locator('#gan-preview .cube-scene')).to_be_visible();expect(page.locator('#gan-preview .cube-net')).to_be_hidden();page.locator('[data-nav=timer]').click();expect(page.locator('#cube-main .cube-scene')).to_be_visible()
        expect(page.locator('html')).to_have_attribute('data-theme','dark');page.locator('#theme').click();expect(page.locator('html')).to_have_attribute('data-theme','light');page.locator('#theme').click();expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.locator('[data-nav=settings]').click();page.locator('#ui-font').select_option('rounded');page.locator('#timer-font').select_option('digital');page.locator('#background').select_option('lilac');page.locator('#palette').select_option('cobalt');page.locator('#cube-scale').fill('120');page.locator('#cube-scale').dispatch_event('change');expect(page.locator('.sample-clock svg')).to_have_count(5);page.wait_for_timeout(300);page.reload();expect(page.locator('#page-settings')).to_be_visible();expect(page.locator('html')).to_have_attribute('data-theme','dark');expect(page.locator('html')).to_have_attribute('data-font','rounded');expect(page.locator('html')).to_have_attribute('data-timer-font','digital');expect(page.locator('#cube-scale')).to_have_value('120');expect(page.locator('html')).to_have_attribute('data-background','lilac');expect(page.locator('html')).to_have_attribute('data-palette','cobalt')
        page.locator('[data-nav=history]').click();expect(page.locator('#history-body tr')).to_have_count(2)
        page.locator('[data-nav=settings]').click();page.locator('#session-name').fill('Test');page.locator('#session-form button').click();expect(page.locator('#session option:checked')).to_have_text('Test')
        with page.expect_download() as info:page.locator('#json-export').click()
        assert info.value.suggested_filename=='khube-backup.json'
        page.locator('[data-nav=timer]').click();page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        browser.close();print('Browser workflow passed.')
finally:
    server.terminate();server.wait(timeout=5)
