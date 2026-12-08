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
    import io,wave,struct,math
    wav=io.BytesIO()
    with wave.open(wav,'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000);f.writeframes(b''.join(struct.pack('<h',int(1500*math.sin(2*math.pi*660*i/16000))) for i in range(1600)))
    fixture={'name':'test-tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()}
    page.evaluate("()=>{window.musicPlays=0;const nativePlay=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.musicPlays++;return nativePlay.call(this)};}")
    page.locator('#focus-toggle').click();page.locator('[data-nav=settings]').click()
    for name in ['Rzizi','AD','mogbang']:
        page.locator('#session-name').fill(name);page.locator('#session-form button').click();page.wait_for_function('(name)=>savedSnapshot.settings.unlocked.includes(name.toLowerCase())',arg=name)
        row=page.locator('#preset-list .manage-row').filter(has_text=name)
        row.locator('[data-preset-music]').set_input_files(fixture);page.wait_for_function('(name)=>savedSnapshot.settings.presets.find(p=>p.name===name).music.startsWith("data:audio/")',arg=name)
        row.locator('[data-apply-preset]').click()
        page.locator('#session-list .manage-row').filter(has_text=name).locator('[data-remove-session]').click()
    assert page.evaluate('musicPlays')>=3
    page.evaluate('async url=>{disposeApp();const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',app)
    page.locator('[data-nav=settings]').click();before=page.evaluate('musicPlays');page.locator('#session-name').fill('RZIZI');page.locator('#session-form button').click();assert page.evaluate('musicPlays')==before+1;expect(page.locator('#palette')).to_have_value('rose')
    page.locator('#preset-stop-music').click()
    page.locator('#pb-sound-file').set_input_files(fixture);expect(page.locator('#pb-sound-status')).to_contain_text('Son personnel enregistré')
    page.locator('#completion-sound-file').set_input_files(fixture);expect(page.locator('#completion-sound-status')).to_contain_text('Son personnel enregistré')
    page.locator('#preset-name').fill('Avec sons');page.locator('#preset-form button').click();page.wait_for_function('savedSnapshot.settings.presets.some(p=>p.name==="Avec sons"&&p.sounds.pb&&p.sounds.completion)')
    page.locator('#pb-sound-reset').click();page.locator('#completion-sound-reset').click();page.locator('#preset-list .manage-row').filter(has_text='Avec sons').locator('[data-apply-preset]').click();expect(page.locator('#completion-sound-status')).to_contain_text('Son personnel enregistré');expect(page.locator('#pb-sound-status')).to_contain_text('Son personnel enregistré')
    page.locator('#completion-preview').click();notice=page.locator('.solve-complete-feedback');expect(notice).to_be_visible();assert notice.evaluate('e=>e.getAnimations().length')>0;expect(notice).to_have_count(0,timeout=3000)
    page.locator('#pb-sound-preview').click();expect(page.locator('#pb-feedback')).to_be_visible();assert page.locator('#pb-feedback').evaluate('e=>e.getAnimations().length')>0;expect(page.locator('#pb-feedback')).to_be_hidden(timeout=7000);expect(page.locator('.pb-confetti')).to_have_count(0)
    page.locator('[data-nav=timer]').click();page.locator('#start-stop').click();page.wait_for_timeout(120);page.locator('#start-stop').click();page.locator('[data-nav=achievements]').click();expect(page.locator('.achievement-card.earned')).to_have_count(7)
    page.locator('[data-nav=training]').click();page.locator('.training-card-open').first.click();panel=page.locator('#training-stat-widget');before=panel.bounding_box();grip=panel.locator('.widget-resize-x');grip.focus();page.keyboard.press('ArrowRight');page.keyboard.press('ArrowRight');assert panel.bounding_box()['width']>before['width']+15
    assert page.locator('.algorithm-option').evaluate_all('(rows)=>rows.every(row=>row.querySelector(".algorithm-notation").getBoundingClientRect().right<=row.querySelector(".algorithm-play").getBoundingClientRect().left+1)')
    assert not errors,errors
    print('Three secret tracks, independent presets with sounds, auto fading completion/PB, achievements and training resizing passed.')
    browser.close()
