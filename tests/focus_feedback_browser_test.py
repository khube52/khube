"""Exercise focus geometry, stable navigation anchors, PB effects and the completion chime."""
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
    page=browser.new_page(viewport={'width':1366,'height':650},reduced_motion='no-preference');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('''() => {window.savedSnapshot=null;const kv=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>kv.get(k)??null,setItem:(k,v)=>kv.set(k,String(v)),removeItem:k=>kv.delete(k)}});window.pbNotes=0;window.bufferPlays=0;const nativeOscillator=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(...args){window.pbNotes++;return nativeOscillator.apply(this,args);};const nativeBuffer=AudioContext.prototype.createBufferSource;AudioContext.prototype.createBufferSource=function(...args){const node=nativeBuffer.apply(this,args),start=node.start.bind(node);node.start=(...a)=>{window.bufferPlays++;return start(...a);};return node;};const db={transaction:()=>{const tx={objectStore:()=>({get:()=>{const r={};setTimeout(()=>{r.result=window.savedSnapshot;r.onsuccess?.()},0);return r;},put:(value)=>{window.savedSnapshot=structuredClone(value);setTimeout(()=>tx.oncomplete?.(),0);}})};return tx;}};Object.defineProperty(window,'indexedDB',{value:{open:()=>{const r={result:db};setTimeout(()=>r.onsuccess?.(),0);return r;}}});}''')
    page.evaluate('async url=>{const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',module(ROOT/'apps/web/src/app.js'))
    def icons():return page.evaluate('''()=>[...document.querySelectorAll('.header-nav button svg')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})''')
    def geometry():return page.evaluate('''()=>['#cube-main','#clock','.scramble-block'].map(id=>{const r=document.querySelector(id).getBoundingClientRect();return [r.x,r.y,r.width,r.height]})''')
    for name in ['timer','history','stats','cube','settings','training']:
        page.locator('[data-nav='+name+']').click();a=icons();assert len(a)==6 and all(x[2]==20 for x in a), (name,a)
    page.locator('[data-nav=timer]').click();before=geometry();page.locator('#start-stop').click();expect(page.locator('.header-nav')).not_to_be_visible();expect(page.locator('#metrics-widget')).to_be_visible();expect(page.locator('#recent-widget')).to_be_hidden();assert geometry()==before,(before,geometry())
    page.wait_for_timeout(160);page.locator('#clock').click();expect(page.locator('.header-nav')).to_be_visible();assert page.evaluate('pbNotes')==2;expect(page.locator('.solve-complete-feedback')).to_be_visible();expect(page.locator('.solve-complete-feedback')).to_contain_text('Cube résolu');assert page.locator('.pb-confetti').count()==0
    page.locator('[data-nav=settings]').click();page.locator('#pb-sound-preview').click();expect(page.locator('#pb-feedback')).to_be_visible();assert page.locator('.pb-confetti i').count()==72
    particle=page.locator('.pb-confetti i').first;page.wait_for_timeout(160);a=particle.evaluate('e=>getComputedStyle(e).transform');page.wait_for_timeout(160);b=particle.evaluate('e=>getComputedStyle(e).transform');assert a!=b,(a,b);assert page.evaluate('pbNotes')==5
    page.locator('#pb-dismiss').click();expect(page.locator('#pb-feedback')).to_be_hidden();assert page.locator('.pb-confetti').count()==0
    # Import an original, short WAV fixture, not a game recording. Test the decoded-buffer path.
    import io,wave,struct,math
    wav=io.BytesIO()
    with wave.open(wav,'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000);f.writeframes(b''.join(struct.pack('<h',int(1500*math.sin(2*math.pi*660*i/16000))) for i in range(1600)))
    page.locator('#pb-sound-file').set_input_files({'name':'test-tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
    # about:blank has no localStorage; inject a storage mock before mount if needed in actual test.
    expect(page.locator('#pb-sound-status')).to_contain_text('Son personnel enregistré',timeout=3000)
    page.locator('#pb-sound-preview').click();assert page.evaluate('bufferPlays')==1
    page.locator('#pb-dismiss').click();page.emulate_media(reduced_motion='reduce');page.locator('#pb-sound-preview').click();assert page.locator('.pb-confetti i').count()==72;assert page.locator('.pb-confetti i').first.evaluate('e=>getComputedStyle(e).opacity')=='0.85'
    page.locator('#pb-dismiss').click();page.locator('#pb-sound-reset').click();assert not errors,errors
    page.locator('[data-nav=training]').click();page.locator('[data-family=F2L]').click();page.evaluate('document.getElementById("notice").textContent=""');page.locator('#training-slot').select_option('BR');page.locator('[data-case="f2l-1-br"]').click();page.locator('#training-source').select_option('virtual');expect(page.locator('.shell')).to_have_class(re.compile('practice-focus'));expect(page.locator('.training-options')).not_to_be_visible();expect(page.locator('#training-alg-widget')).to_be_hidden();expect(page.locator('#training-stat-widget')).to_be_visible();assert page.locator('.shell').evaluate('e=>getComputedStyle(e,"::after").backgroundImage.includes("radial-gradient")&&Number(getComputedStyle(e,"::after").zIndex)>=20');page.screenshot(path='/tmp/khube039-focus.png',full_page=False);page.locator('#focus-toggle').click();expect(page.locator('.training-options')).to_be_visible();browser.close()
    print('Stable six navigation icons on six pages; focus preserves geometry and stats; completion notes, animated confetti, imported WAV and reduced-motion confetti passed.')
