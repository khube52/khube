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
    page.locator('#focus-toggle').click();page.locator('[data-nav=training]').click()
    card=page.locator('.training-card:has([data-case="pll-T"])');card.locator('[data-learned]').check();expect(card).to_have_class(re.compile('learned'));expect(card.locator('[data-pool]')).not_to_be_checked();page.wait_for_function('savedSnapshot.training.preferences["pll-T"].status==="mastered"')
    card.locator('[data-case]').click();expect(page.locator('#training-progress')).to_be_checked();expect(page.locator('#training-back')).to_be_visible()
    before=page.locator('#training-cube .cube-face .sticker').evaluate_all('(nodes)=>nodes.map(n=>n.style.backgroundColor)')
    page.locator('.algorithm-option').first.click();expect(page.locator('#algorithm-preview')).to_be_visible();page.locator('#preview-play').click();page.locator('#preview-reset').click();expect(page.locator('#preview-seek')).to_have_value('0')
    page.locator('#preview-next').click();expect(page.locator('#preview-seek')).to_have_value('1');page.locator('#preview-prev').click();expect(page.locator('#preview-seek')).to_have_value('0');page.locator('#preview-seek').evaluate('(el)=>{el.value=el.max;el.dispatchEvent(new Event("input"))}')
    expect(page.locator('#preview-cube')).to_have_attribute('data-solved','true');assert before==page.locator('#training-cube .cube-face .sticker').evaluate_all('(nodes)=>nodes.map(n=>n.style.backgroundColor)')
    page.screenshot(path='/tmp/khube046-preview.png');page.keyboard.press('Escape');expect(page.locator('#algorithm-preview')).not_to_be_visible();page.locator('#training-back').click();expect(card.locator('[data-learned]')).to_be_checked()
    page.evaluate('async url=>{disposeApp();const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',app);page.locator('[data-nav=training]').click();expect(card.locator('[data-learned]')).to_be_checked();card.locator('[data-learned]').uncheck();expect(card).not_to_have_class(re.compile('learned'))
    assert not errors,errors
    print('Mastery persistence, separate selection, preview controls, solved PLL, unchanged training cube and modal close passed.')
    browser.close()
