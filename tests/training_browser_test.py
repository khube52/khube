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
    page.locator('#device').click();page.locator('#gan-mac').fill('12:34:56:78:9A:BC');page.locator('[data-nav=training]').click();expect(page.locator('[data-case]')).to_have_count(21)
    for family,n in [('F2L',41),('OLL',57),('2-look OLL',10),('2-look PLL',6),('PLL',21)]:
        page.locator('[data-family="'+family+'"]').click();expect(page.locator('[data-case]')).to_have_count(n);expect(page.locator('.training-card-open svg')).to_have_count(n)
    expect(page.locator('[data-family=OLL]')).to_have_text('1 LOOK OLL')
    expect(page.locator('[data-family=PLL]')).to_have_text('1 LOOK PLL')
    page.locator('[data-family=F2L]').click();expect(page.locator('.training-card-open svg.f2l-diagram')).to_have_count(41)
    expect(page.locator('#training-catalog-note')).to_have_count(0)
    for slot in ['FL','BL','BR','FR']:
        page.locator('#training-slot').select_option(slot);expect(page.locator('[data-case]')).to_have_count(41)
        assert page.locator('[data-case]').first.get_attribute('data-case')==('f2l-1' if slot=='FR' else 'f2l-1-'+slot.lower())
    page.screenshot(path='/tmp/khube-f2l032.png',full_page=False)
    page.locator('[data-family=PLL]').click()
    page.locator('#device').click();expect(page.locator('#gan-status')).to_contain_text('En attente du premier état complet');page.evaluate('emitState()');expect(page.locator('#device')).to_have_class(re.compile('connected'));expect(page.locator('#training-source-label')).not_to_be_visible();page.locator('[data-case="pll-T"]').click();expect(page.locator('#training-detail')).to_be_visible();expect(page.locator('#training-status')).to_contain_text('surbrillance');expect(page.locator('.algorithm-option').first).to_be_visible();
    for width,height in [(1920,900),(1440,760),(1366,650),(1280,600),(1024,600)]:
        page.set_viewport_size({'width':width,'height':height})
        assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1'),page.evaluate('({w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollHeight})')
        assert page.locator('#training-case-image svg').is_visible()
        assert page.locator('#training-goal').count()==0
        assert page.locator('.algorithm-option').first.evaluate('el=>parseFloat(getComputedStyle(el).fontSize)>=15')
    page.set_viewport_size({'width':1366,'height':650})
    assert page.evaluate("""()=>[...document.querySelectorAll('.header-nav button')].every(b=>{const r=b.getBoundingClientRect(),s=b.querySelector('svg').getBoundingClientRect();return s.width>=19&&s.height>=19&&s.left>=r.left&&s.right<=r.right&&s.top>=r.top&&s.bottom<=r.bottom})""")
    page.screenshot(path='/tmp/khube035-training-guiding.png',full_page=False)
    # Drive the setup using the literal instructions visible in the UI, not a precomputed path.
    # The independent map reflects physical centres when yellow is up and green is front.
    for i in range(10):
        if i in (0,1):
            frame='white' if i==0 else 'yellow'
            page.locator('.training-extra summary').click();page.locator('#training-frame').select_option(frame);page.locator('.training-extra summary').click()
            expect(page.locator('#training-next-face')).to_have_count(0)
            expect(page.locator('#training-feedback')).to_have_count(0)
            if i==0:
                # Deliberately move a different face, then follow the shown correction.
                expected=page.locator('#training-scramble .next-turn').inner_text()
                wrong='F' if expected[0]!='F' else 'U'
                page.evaluate('m=>emitMove(m)',wrong)
                expect(page.locator('#training-scramble .next-turn')).to_have_text(wrong+"'")
            mapping=dict(zip('URFDLB','DLFURB')) if frame=='yellow' else dict(zip('URFDLB','URFDLB'))
            for _ in range(100):
                if 'Prêt' in page.locator('#training-status').inner_text(): break
                displayed=page.locator('#training-scramble .next-turn').inner_text()
                native=mapping[displayed[0]]+displayed[1:]
                page.evaluate('m=>emitMove(m)',native)
                page.wait_for_timeout(30)
            page.evaluate('emitState()')
            expect(page.locator('#training-status')).to_contain_text('Prêt')
        else:
            # The first setup turn has already been performed to trigger the next attempt.
            # Follow visible route, which may be recalculated from that state.
            for _ in range(120):
                if 'Prêt' in page.locator('#training-status').inner_text(): break
                next_turn=page.locator('#training-scramble .next-turn')
                if not next_turn.count(): page.wait_for_timeout(50);continue
                displayed=next_turn.inner_text();mapping=dict(zip('URFDLB','DLFURB'))
                page.evaluate('m=>emitMove(m)',mapping[displayed[0]]+displayed[1:]);page.wait_for_timeout(30)
            page.evaluate('emitState()');expect(page.locator('#training-status')).to_contain_text('Prêt');
        page.evaluate('''()=>{const c=testCases.find(x=>x.id==='pll-T');for(const m of cfopCore.physicalNotation(c.algorithms[0]))emitMove(m);emitState();}''');expect(page.locator('#training-status')).to_have_text('Terminé !');
        page.wait_for_function('n=>savedSnapshot?.training?.attempts?.length===n',arg=i+1)
        if i<9:
            page.wait_for_timeout(1000);expect(page.locator('#training-status')).to_have_text('Terminé !')
            # The next physical move is part of the next setup, not the recorded attempt.
            page.evaluate('''()=>{const c=testCases.find(x=>x.id==='pll-T');emitMove(c.setup[0]);}''')
            expect(page.locator('#training-status')).to_contain_text('surbrillance',timeout=5000)
    assert page.evaluate('savedSnapshot.training.attempts.every(a=>a.caseId==="pll-T"&&a.verified&&a.success&&a.source==="gan"&&a.timeMs>0)');assert page.evaluate('savedSnapshot.solves.length')==0;expect(page.locator('.training-attempt')).to_have_count(10)
    page.locator('#training-back').click();page.locator('#device').click();page.locator('#ble-disconnect').click();expect(page.locator('#device')).not_to_have_class(re.compile('connected'));page.locator('[data-nav=training]').click();page.locator('[data-family=OLL]').click();page.locator('[data-case="oll-27"]').click();page.locator('#training-source').select_option('virtual');expect(page.locator('#training-status')).to_contain_text('Prêt');page.locator('#training-mode').select_option('memory');expect(page.locator('#training-mode-help')).to_contain_text('masqués');expect(page.locator('#training-alg-list')).to_contain_text('retrouver');page.locator('#training-reveal').click();expect(page.locator('.algorithm-option').first).to_be_visible();
    moves=page.evaluate('cfopCore.physicalNotation(testCases.find(c=>c.id==="oll-27").algorithms[0]).map(cfopCore.displayTurn)')
    for m in moves: page.locator('[data-training-turn="'+m+'"]').click()
    expect(page.locator('#training-status')).to_have_text('Terminé !');page.wait_for_function('savedSnapshot.training.attempts.length===11');
    page.locator('#training-back').click();page.locator('[data-family=F2L]').click();page.locator('[data-case="f2l-1"]').click();page.locator('#training-source').select_option('manual');page.locator('#training-clock').click();page.keyboard.press('Space');page.wait_for_timeout(120);page.locator('#training-clock').click();page.keyboard.press('Space');expect(page.locator('#training-status')).to_have_text('Terminé !');page.wait_for_function('savedSnapshot.training.attempts.length===12');assert page.evaluate('savedSnapshot.training.attempts.at(-1).verified===false');
    expect(page.locator('#training-title')).to_have_text('F2L')
    assert not page.locator('#training-next-mode').is_visible()
    page.locator('.training-extra summary').click();expect(page.locator('#training-next-mode')).to_be_visible();page.locator('.training-extra summary').click()
    assert not page.locator('#training-custom').is_visible()
    page.locator('.training-disclosure summary').first.click();expect(page.locator('#training-custom')).to_be_visible();page.locator('.training-disclosure summary').first.click()
    page.locator('.training-history-details summary').click();expect(page.locator('.training-attempt').first).to_be_visible();page.locator('.training-history-details summary').click()
    page.locator('#training-progress input[value=mastered]').check();page.wait_for_function('savedSnapshot.training.preferences["f2l-1"].status==="mastered"');assert not errors,errors
    for width,height in [(1366,650),(1920,900),(1024,600),(390,844)]:
        page.set_viewport_size({'width':width,'height':height})
        layout=page.evaluate("""()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {main:r('main').right,aside:r('.training-algorithms').right,workspace:r('#page-training').right,scroll:document.documentElement.scrollWidth,w:innerWidth}}""")
        if layout['scroll']>width+1: print(page.evaluate("()=>[...document.querySelectorAll('body *')].map(e=>[e.id,e.className,e.getBoundingClientRect().right,e.getBoundingClientRect().width]).filter(x=>x[2]>innerWidth+1&&x[3]>0).slice(0,20)"))
        assert layout['scroll']<=width+1,layout
        if width>=900:
            assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1'),page.evaluate('({h:innerHeight,scroll:document.documentElement.scrollHeight})')
        if width>=900:
            assert page.locator('#training-alg-widget').bounding_box()['x']<20,layout
            assert page.evaluate('Math.abs(document.querySelector("#training-cube").getBoundingClientRect().left+document.querySelector("#training-cube").getBoundingClientRect().width/2-innerWidth/2)<2')
    page.set_viewport_size({'width':1366,'height':650})
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1&&Math.abs(document.querySelector("header").getBoundingClientRect().right-innerWidth)<2')
    page.screenshot(path='/tmp/khube-training-detail.png',full_page=True)
    # The stage must not move when either widget leaves its reserved rail.
    stage=lambda: page.locator('#training-cube').bounding_box()
    initial=stage(); assert abs(initial['x']+initial['width']/2-683)<3,initial
    for kind in ['alg','stat']:
        handle=page.locator('#training-'+kind+'-drag');handle.scroll_into_view_if_needed();box=handle.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-100,y+25,steps=6);page.mouse.up()
        widget=page.locator('#training-'+kind+'-widget');expect(widget).to_have_class(re.compile('floating-widget'))
        after=stage();assert abs(initial['x']-after['x'])<1 and abs(initial['width']-after['width'])<1,(initial,after)
        toggle=page.locator('#training-'+kind+'-toggle');toggle.click();expect(page.locator('#training-'+kind+'-content')).not_to_be_visible();toggle.click();expect(page.locator('#training-'+kind+'-content')).to_be_visible()
    page.locator('[data-nav=settings]').click();page.locator('#reset-panel-positions').click();page.locator('[data-nav=training]').click()
    assert page.locator('.training-widget.floating-widget').count()==0

    # Re-mount from the same saved test snapshot and verify persisted results.
    page.evaluate('async url=>{disposeApp();const m=await import(url);window.disposeApp=await m.mount(document.getElementById("app"),async()=>"U2");}',module(ROOT/'apps/web/src/app.js'));page.locator('[data-nav=training]').click();page.locator('[data-family=PLL]').click();page.locator('[data-case="pll-T"]').click();expect(page.locator('.training-attempt')).to_have_count(10);assert not errors,errors
    for name in ['stats','cube','settings','history']:
        page.locator('[data-nav='+name+']').click();expect(page.locator('#page-'+name)).to_be_visible();page.wait_for_function('Math.abs(document.querySelector("main").getBoundingClientRect().right-innerWidth)<2');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    print('CFOP browser: all families and four F2L slots, direct Bluetooth, 10 verified synthetic GAN PLL attempts with movement-triggered continuation across counter rollover (including visible instructions in both frames and wrong-turn correction), OLL virtual, F2L manual, four viewport sizes, navigation collapse, preferences and simulated storage reload passed.')
    browser.close()
