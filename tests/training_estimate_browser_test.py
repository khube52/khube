"""CFOP browser integration using synthetic GATT and an in-memory IndexedDB substitute."""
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
    page=browser.new_page(viewport={'width':1366,'height':650},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+ (ROOT/'styles.css').read_text(encoding='utf-8')+'</style><div id="app"></div>')
    page.evaluate('''() => {
      window.pbAnimations=0;window.pbNotes=0;const nativeAnimate=Element.prototype.animate;Element.prototype.animate=function(...args){if(this.id==='pb-feedback')window.pbAnimations++;return nativeAnimate.apply(this,args);};const nativeOscillator=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(...args){window.pbNotes++;return nativeOscillator.apply(this,args);};
      // Pass plaintext through the CBC block wrapper: AES itself is verified in gan4.test.mjs.
      Object.defineProperty(crypto,'subtle',{value:{importKey:async()=>({}),encrypt:async()=>new Uint8Array(16).buffer,decrypt:async(o,k,input)=>input.slice(0,16).buffer}});
      const c=new EventTarget();c.uuid='0000fff6-0000-1000-8000-00805f9b34fb';c.startNotifications=async()=>c;
      const device=new EventTarget();device.name='GAN-Test';device.gatt={connect:async()=>device.gatt,disconnect:()=>{},getPrimaryServices:async()=>[{uuid:'00000010-0000-fff7-fff6-fff5fff4fff0',getCharacteristics:async()=>[c]}]};
      window.chooserCalls=0;Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>{window.chooserCalls++;return device;}}});
      const emit=a=>{c.value=new DataView(a.buffer);c.dispatchEvent(new Event('characteristicvaluechanged'));};
      window.mockState=(serial,turns=0)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=0xed;a[1]=14;dv.setUint16(2,serial,true);const put=(start,n,val)=>{for(let i=0;i<n;i++)if(val&(1<<(n-i-1)))a[(start+i)>>3]|=1<<(7-(start+i)%8);};for(let i=0;i<7;i++)put(32+i*3,3,i<4?(i-turns+4)%4:i);for(let i=0;i<11;i++)put(69+i*4,4,i<4?(i-turns+4)%4:i);emit(a);};
      window.mockMove=(serial,ms,code)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=1;a[1]=7;dv.setUint32(2,ms,true);dv.setUint16(6,serial,true);a[8]=code;emit(a);};

      window.mockGyro=(w,x,y,z)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=0xec;a[1]=10;[w,x,y,z].forEach((v,i)=>dv.setUint16(2+i*2,(v<0?0x8000:0)|Math.round(Math.abs(v)*32767)));emit(a);};
      window.mockDisconnect=()=>device.dispatchEvent(new Event('gattserverdisconnected'));
    }''')
    page.evaluate('''() => {
      // Exercise the real LocalStore API path using a deterministic asynchronous test substitute.
      window.savedSnapshot=null;
      const db={transaction:()=>{const tx={objectStore:()=>({get:()=>{const r={};setTimeout(()=>{r.result=window.savedSnapshot;r.onsuccess?.()},0);return r;},put:(value)=>{window.savedSnapshot=structuredClone(value);setTimeout(()=>tx.oncomplete?.(),0);}})};return tx;}};
      Object.defineProperty(window,'indexedDB',{value:{open:()=>{const r={result:db};setTimeout(()=>r.onsuccess?.(),0);return r;}}});
      const corners=[[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
      const edges=[[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
      const faceOrder='URFDLB';
      // Encode an independently generated sticker signature as a Gen4 state packet.
      window.stateFromSignature=(serial,sig)=>{const a=new Uint8Array(20),dv=new DataView(a.buffer);a[0]=0xed;a[1]=14;dv.setUint16(2,serial,true);const put=(start,n,val)=>{for(let i=0;i<n;i++)if(val&(1<<(n-i-1)))a[(start+i)>>3]|=1<<(7-(start+i)%8);};
        for(const [pieces,startPerm,startOri,permBits,oriBits] of [[corners,32,53,3,2],[edges,69,113,4,1]]){
          for(let i=0;i<pieces.length-1;i++){const pos=pieces[i],actual=pos.map(j=>sig[j]);let found=false;for(let k=0;k<pieces.length;k++){const source=pieces[k].map(j=>faceOrder[Math.floor(j/9)]);for(let o=0;o<pos.length;o++){if(source.every((x,j)=>actual[(j+o)%pos.length]===x)){put(startPerm+i*permBits,permBits,k);put(startOri+i*oriBits,oriBits,o);found=true;break;}}if(found)break;}if(!found)throw Error('Invalid piece');}
        }window.emitTrainingPacket(a);
      };
    }''')
    # The mock emitter from the previous test is scoped; expose it through the known move event wrapper instead.
    # Reinstall a mock GATT object with both state and move methods for this test.
    page.evaluate('''()=>{const c=new EventTarget();c.uuid='0000fff6-0000-1000-8000-00805f9b34fb';c.startNotifications=async()=>c;const device=new EventTarget();device.name='GAN-Training';device.gatt={connect:async()=>device.gatt,disconnect:()=>{},getPrimaryServices:async()=>[{uuid:'00000010-0000-fff7-fff6-fff5fff4fff0',getCharacteristics:async()=>[c]}]};window.chooserCalls=0;Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>{window.chooserCalls++;return device;}}});window.emitTrainingPacket=a=>{c.value=new DataView(a.buffer);c.dispatchEvent(new Event('characteristicvaluechanged'));};window.mockMove=(serial,ms,code)=>{const a=new Uint8Array(20),d=new DataView(a.buffer);a[0]=1;a[1]=7;d.setUint32(2,ms,true);d.setUint16(6,serial,true);a[8]=code;window.emitTrainingPacket(a);};}''')
    page.evaluate('async url=>{const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',module(ROOT/'apps/web/src/app.js'))
    page.locator("#focus-toggle").click()
    page.evaluate('async urls=>{window.cubeCore=await import(urls[0]);window.cfopCore=await import(urls[1]);window.testCases=cfopCore.catalog();window.testState=cubeCore.solved();window.serial=250;window.devMs=10000;window.emitState=()=>stateFromSignature(serial,cubeCore.signature(testState));window.emitMove=m=>{const code={U:2,R:32,F:8,D:1,L:16,B:4};for(const quarter of m.endsWith("2")?[m[0],m[0]]:[m]){testState=cubeCore.applyMove(testState,quarter);serial=(serial+1)&255;devMs+=100;mockMove(serial,devMs,code[quarter[0]]+(quarter.endsWith("\x27")?64:0));}};}',[module(ROOT/'packages/core/src/cube.js'),module(ROOT/'packages/core/src/cfop.js')])
    page.locator('#device').click();page.locator('#gan-mac').fill('12:34:56:78:9A:BC');page.locator('[data-nav=training]').click();page.locator('[data-family=PLL]').click();page.locator('#device').click();expect(page.locator('#gan-status')).to_contain_text('En attente du premier état complet');page.evaluate('emitState()');expect(page.locator('#device')).to_have_class(re.compile('connected'));page.locator('[data-case="pll-T"]').click()
    page.evaluate("()=>{const c=testCases.find(x=>x.id==='pll-T');for(const m of c.setup)emitMove(m);emitState();}");expect(page.locator('#training-status')).to_contain_text('Prêt')
    page.evaluate("()=>{window.solution=cfopCore.physicalNotation(testCases.find(x=>x.id==='pll-T').algorithms[0]);window.quarters=solution.flatMap(m=>m.endsWith('2')?[m[0],m[0]]:[m]);window.skipMove=m=>{testState=cubeCore.applyMove(testState,m);serial=(serial+1)&255;devMs+=100;emitState();};skipMove(quarters[0]);}")
    page.wait_for_timeout(350);expect(page.locator('#training-status')).to_contain_text('Exécution');page.evaluate('()=>{for(const m of quarters.slice(1,-1))emitMove(m);skipMove(quarters.at(-1));}')
    expect(page.locator('#training-status')).to_contain_text('temps estimé',timeout=3000);page.wait_for_function('savedSnapshot?.training?.attempts?.length===1');assert page.evaluate('savedSnapshot.training.attempts[0].success&&savedSnapshot.training.attempts[0].verified&&savedSnapshot.training.attempts[0].timeEstimated===true');assert page.locator('#training-stats').inner_text().count('—')>=3;page.wait_for_timeout(1000);expect(page.locator('#training-status')).to_contain_text('temps estimé');assert not errors,errors;browser.close();print('Recovered first and last training timestamps: estimated success saved, exact PB excluded, finished result retained.')
