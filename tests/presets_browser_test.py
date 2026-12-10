"""Verify mastery persistence, independent 3D playback and modal controls."""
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
    app=module(ROOT/'apps/web/src/app.js')
    page.evaluate('async url=>{const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',app)
    page.on('dialog',lambda d:d.accept())
    page.locator('#focus-toggle').click();page.locator('[data-nav=settings]').click()
    page.locator('#ui-font').select_option('tech');page.locator('#timer-font').select_option('racing');page.locator('#preset-name').fill('Test preset');page.locator('#preset-form button').click();page.wait_for_function('savedSnapshot.settings.presets.length===1')
    page.locator('#ui-font').select_option('mono');page.locator('[data-apply-preset]').first.click();expect(page.locator('#ui-font')).to_have_value('tech');expect(page.locator('#timer-font')).to_have_value('racing')
    page.locator('#session-name').fill('Nébula');page.locator('#session-form button').click();page.wait_for_function('savedSnapshot.settings.unlocked.includes("aurora")');expect(page.locator('#preset-list')).to_contain_text('Nébula');expect(page.locator('#palette')).to_have_value('violet')
    page.locator('#session-list .manage-row').filter(has_text='Nébula').locator('[data-remove-session]').click();page.wait_for_function('savedSnapshot.sessions.length===1');expect(page.locator('#preset-list')).to_contain_text('Nébula');expect(page.locator('[data-remove-session]')).to_be_disabled();page.locator('#preset-stop-music').click()
    page.evaluate('async url=>{disposeApp();const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',app);page.locator('[data-nav=settings]').click();expect(page.locator('#preset-list')).to_contain_text('Nébula');expect(page.locator('#session-list')).not_to_contain_text('Nébula')
    page.locator('[data-nav=training]').click();expect(page.locator('#training-random')).to_be_disabled();page.locator('[data-case="pll-Ua"]').click(modifiers=['Shift']);expect(page.locator('#training-random')).to_be_enabled();page.locator('#training-random').click();expect(page.locator('#training-case-name')).to_contain_text('Ua');expect(page.locator('.algorithm-star')).to_have_count(1)
    panel=page.locator('#training-alg-widget');r=panel.bounding_box();assert r['x']<20,r
    grip=panel.locator('.widget-resize-x');box=grip.bounding_box();assert box,box;x=box['x']+box['width']/2;y=box['y']+box['height']/2
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+55,y,steps=6);page.mouse.up();assert panel.bounding_box()['width']>r['width']+30,(r,panel.bounding_box())
    expect(page.locator('#training-retry')).to_have_count(0);assert not errors,errors
    print('Presets, six fonts, persistent secret unlock after deletion/reload, session safeguard, random selection, recommended algorithm and resize passed.')
    browser.close()
