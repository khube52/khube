"""Synthetic GATT verifies outgoing history request, incoming history, and continued solve.
Crypto is separately covered by Node tests; no physical BLE is exercised.
"""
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
    page.evaluate('''() => {
      Object.defineProperty(crypto,'subtle',{value:{importKey:async()=>({}),encrypt:async(o,k,input)=>input.length?input.slice().buffer:new Uint8Array(16).buffer,decrypt:async(o,k,input)=>input.slice(0,16).buffer}});
      const c=new EventTarget();c.uuid='0000fff6-0000-1000-8000-00805f9b34fb';c.startNotifications=async()=>c;
      const cmd={uuid:'0000fff5-0000-1000-8000-00805f9b34fb',writeValueWithoutResponse:async a=>window.writes.push(Array.from(a))};window.writes=[];
      const device=new EventTarget();device.name='GAN-Test';device.gatt={connect:async()=>device.gatt,disconnect:()=>{},getPrimaryServices:async()=>[{uuid:'00000010-0000-fff7-fff6-fff5fff4fff0',getCharacteristics:async()=>[c,cmd]}]};
      Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>device}});
      const emit=a=>{c.value=new DataView(a.buffer);c.dispatchEvent(new Event('characteristicvaluechanged'));};
      window.mockState=(serial,turns=0)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=0xed;a[1]=14;dv.setUint16(2,serial,true);const put=(start,n,val)=>{for(let i=0;i<n;i++)if(val&(1<<(n-i-1)))a[(start+i)>>3]|=1<<(7-(start+i)%8);};for(let i=0;i<7;i++)put(32+i*3,3,i<4?(i-turns+4)%4:i);for(let i=0;i<11;i++)put(69+i*4,4,i<4?(i-turns+4)%4:i);emit(a);};
      window.mockMove=(serial,ms,code)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=1;a[1]=7;dv.setUint32(2,ms,true);dv.setUint16(6,serial,true);a[8]=code;emit(a);};
      window.mockBattery=level=>{const a=new Uint8Array(20);a.set([0xef,2,0,level]);emit(a);};
      window.mockHistory=(serial,nibbles)=>{const a=new Uint8Array(20);a.set([0xd1,1+nibbles.length/2,serial]);nibbles.forEach((v,i)=>a[3+(i>>1)]|=v<<(i%2?0:4));emit(a);};
    }''')
    page.evaluate('async url=>{const m=await import(url);await m.mount(document.getElementById("app"),async()=>"U2");}',module(ROOT/'apps/web/src/app.js'))
    page.locator("#focus-toggle").click()
    page.locator('#device').click();page.locator('#gan-mac').fill('12:34:56:78:9A:BC');page.locator('[data-nav=timer]').click();page.locator('#device').click();expect(page.locator('#gan-status')).to_contain_text('En attente du premier état complet');page.evaluate('mockState(108)');expect(page.locator('#timer-status')).to_have_text('Effectue le mélange guidé');
    # Missing U at 109, live U at 110. Response includes already processed 108.
    page.evaluate('mockMove(110,2000,2);mockState(110,2)');page.wait_for_function('writes.some(w=>w[0]===0xd1)');assert page.evaluate('writes.find(w=>w[0]===0xd1).slice(0,6)')==[0xd1,4,109,0,2,0];assert page.evaluate('writes.find(w=>w[0]===0xdd).slice(0,6)')==[0xdd,4,0,0xef,0,0];page.evaluate('mockBattery(78)');expect(page.locator('#cube-battery-level')).to_have_text('78 %')
    page.evaluate('mockHistory(109,[2,2])');expect(page.locator('#ble-log')).to_contain_text('MOVE récupéré depuis historique GAN · U · compteur 109');expect(page.locator('#timer-status')).to_contain_text('Prêt');
    page.evaluate('mockMove(111,3000,66);mockMove(112,3500,66);mockState(112)');expect(page.locator('#timer-status')).to_contain_text('Résolution terminée');expect(page.locator('#clock')).to_have_text('0.50');
    assert not errors,errors
    print('Synthetic FFF5 history request and D1 response: outgoing command, recovered U and resumed setup passed.');browser.close()
