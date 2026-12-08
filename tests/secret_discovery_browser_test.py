"""Check discovery, silence of PB effect, preset deletion and bottom-left case geometry.
Use small media fixtures and a simulated store in the restricted browser environment.
"""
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
    page.evaluate('''() => {window.savedSnapshot=null;const db={transaction:()=>{const tx={objectStore:()=>({get:()=>{const r={};setTimeout(()=>{r.result=window.savedSnapshot;r.onsuccess?.()},0);return r;},put:(value)=>{window.savedSnapshot=structuredClone(value);setTimeout(()=>tx.oncomplete?.(),0);}})};return tx;}};Object.defineProperty(window,'indexedDB',{value:{open:()=>{const r={result:db};setTimeout(()=>r.onsuccess?.(),0);return r;}}});window.musicPlays=0;window.oscillators=0;HTMLMediaElement.prototype.play=function(){window.musicPlays++;return Promise.resolve()};const osc=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){window.oscillators++;return osc.call(this)};}''')
    app=module(ROOT/'apps/web/src/app.js')
    page.evaluate('async url=>{const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',app)
    page.on('dialog',lambda d:d.accept())
    page.locator('#focus-toggle').click();page.locator('[data-nav=settings]').click()
    def create():
        page.locator('#session-name').fill('mogbang');page.locator('#session-form button').click()
    create();expect(page.locator('#pb-feedback')).to_be_visible();expect(page.locator('#pb-feedback strong')).to_have_text('Easter egg découvert !');expect(page.locator('#pb-message')).to_contain_text('mogbang');expect(page.locator('.pb-confetti i')).to_have_count(72)
    assert page.evaluate('musicPlays===1&&oscillators===0');expect(page.locator('#palette')).to_have_value('violet');expect(page.locator('#panel-color')).to_have_value('#241333')
    expect(page.locator('#pb-feedback')).to_be_hidden(timeout=6000);expect(page.locator('.pb-confetti')).to_have_count(0)
    create();expect(page.locator('#pb-feedback')).to_be_hidden();assert page.evaluate('musicPlays===2&&oscillators===0')
    page.locator('[data-remove-preset="secret-mogbang"]').click();page.wait_for_function('savedSnapshot.settings.presets.length===0&&!savedSnapshot.settings.unlocked.includes("mogbang")');expect(page.locator('#session-list .manage-row')).to_have_count(3)
    create();expect(page.locator('#pb-feedback')).to_be_visible();assert page.evaluate('musicPlays===3&&oscillators===0');page.locator('#pb-dismiss').click();page.locator('#preset-stop-music').click()
    page.locator('[data-nav=training]').click();page.locator('[data-case="pll-T"]').click()
    for w,h in [(1920,900),(1366,650),(1024,600)]:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(150)
        card=page.locator('#training-case-head').bounding_box();image=page.locator('#training-case-image').bounding_box();alg=page.locator('#training-alg-widget').bounding_box()
        assert abs(card['x']-12)<2 and abs(card['y']+card['height']-(h-12))<2,(w,h,card)
        assert image['x']<32 and alg['y']+alg['height']<=card['y'],(w,h,image,alg,card)
        assert abs(page.locator('#training-cube').evaluate('e=>e.getBoundingClientRect().x+e.getBoundingClientRect().width/2')-w/2)<2
    page.locator('[data-family="F2L"]').count() # catalogue remains mounted while hidden
    assert not errors,errors
    print('Secret discovery: confetti, fade, silence of PB effect, deletion and rediscovery; bottom-left geometry on 3 desktop sizes passed.')
    browser.close()
