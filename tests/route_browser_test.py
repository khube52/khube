"""UI integration with synthetic Gen4 plaintext packets and fake GATT.
AES is independently tested in Node; the insecure in-memory browser has no WebCrypto.
No physical cube or real IndexedDB is exercised here.
"""
import base64, json, os, pathlib, re
from functools import lru_cache
import re
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
@lru_cache(None)
def module(path):
    s=path.read_text(encoding='utf-8');s=re.sub(r'(?<=from )([\'\"])(\.[^\'\"]+)\1',lambda m:json.dumps(module((path.parent/m[2]).resolve())),s)
    if path.name=='route-planner.js':
        s=s.replace("new URL('./route-worker.js', import.meta.url)", json.dumps(module(path.parent/'route-worker.js')))
    return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':650},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('''() => {
      window.pbAnimations=0;window.pbNotes=0;const nativeAnimate=Element.prototype.animate;Element.prototype.animate=function(...args){if(this.id==='pb-feedback')window.pbAnimations++;return nativeAnimate.apply(this,args);};const nativeOscillator=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(...args){window.pbNotes++;return nativeOscillator.apply(this,args);};
      // Pass plaintext through the CBC block wrapper: AES itself is verified in gan4.test.mjs.
      Object.defineProperty(crypto,'subtle',{value:{importKey:async()=>({}),encrypt:async()=>new Uint8Array(16).buffer,decrypt:async(o,k,input)=>input.slice(0,16).buffer}});
      const c=new EventTarget();c.uuid='0000fff6-0000-1000-8000-00805f9b34fb';c.startNotifications=async()=>c;
      const device=new EventTarget();device.name='GAN-Test';device.gatt={connect:async()=>device.gatt,disconnect:()=>{},getPrimaryServices:async()=>[{uuid:'00000010-0000-fff7-fff6-fff5fff4fff0',getCharacteristics:async()=>[c]}]};
      window.chooserCalls=0;Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>{window.chooserCalls++;return device;}}});
      const emit=a=>{c.value=new DataView(a.buffer);c.dispatchEvent(new Event('characteristicvaluechanged'));};
      window.mockState=(serial,turns=0)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=0xed;a[1]=14;dv.setUint16(2,serial,true);const put=(start,n,val)=>{for(let i=0;i<n;i++)if(val&(1<<(n-i-1)))a[(start+i)>>3]|=1<<(7-(start+i)%8);};for(let i=0;i<7;i++)put(32+i*3,3,i<4?(i-turns+4)%4:i);for(let i=0;i<11;i++)put(69+i*4,4,i<4?(i-turns+4)%4:i);emit(a);};
      window.mockMove=(serial,ms,code)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=1;a[1]=7;dv.setUint32(2,ms,true);dv.setUint16(6,serial,true);a[8]=code;emit(a);};

      window.mockGyro=(w,x,y,z)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=0xec;a[1]=10;[w,x,y,z].forEach((v,i)=>dv.setUint16(2+i*2,(v<0?0x8000:0)|Math.round(Math.abs(v)*32767)));emit(a);};
      window.mockDisconnect=()=>device.dispatchEvent(new Event('gattserverdisconnected'));
    }''')
    page.evaluate('async url=>{const m=await import(url);await m.mount(document.getElementById("app"),async()=>"U2");}',module(ROOT/'apps/web/src/app.js'))
    page.locator("#focus-toggle").click()
    page.locator('#device').click();page.locator('#gan-mac').fill('12:34:56:78:9A:BC');page.locator('[data-nav=timer]').click();page.locator('#device').click();expect(page.locator('#gan-status')).to_contain_text('En attente du premier état complet');page.evaluate('mockState(10,1)');expect(page.locator('#timer-status')).to_have_text('Effectue le mélange guidé',timeout=20000);expect(page.locator('#scramble .next-turn')).to_have_text('U');page.evaluate('mockMove(11,1000,2);mockState(11,2)');expect(page.locator('#timer-status')).to_contain_text('Prêt');page.evaluate('mockMove(12,2000,66);mockMove(13,2500,66);mockState(13)');expect(page.locator('#timer-status')).to_have_text('Résolution terminée');expect(page.locator('#clock')).to_have_text('0.50');assert not errors,errors
    print('Real module worker: arbitrary U state to U2 target, guided setup, timed solve and final state passed.');browser.close()
