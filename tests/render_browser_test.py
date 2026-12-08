"""Measure rAF cadence and actual layer transforms with synthetic turns and gyro."""
import base64, json, os, pathlib, re
from functools import lru_cache
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
@lru_cache(None)
def module(path):
    s=path.read_text(encoding='utf-8');s=re.sub(r'(?<=from )([\'\"])(\.[^\'\"]+)\1',lambda m:json.dumps(module((path.parent/m[2]).resolve())),s)
    return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':650},reduced_motion='reduce')
    page.set_content('<style>'+ (ROOT/'styles.css').read_text()+'</style><div id="cube" style="--size:180px;height:340px"></div>')
    result=page.evaluate('''async ([viewUrl,coreUrl])=>{
      const {CubeView}=await import(viewUrl),{solved,applyMove,FACES,faceColor,COLORS}=await import(coreUrl);
      const root=document.querySelector('#cube');document.documentElement.dataset.cubeMotion='on';const view=new CubeView(root);let state=solved();view.render(state);const turn=m=>{state=applyMove(state,m);view.turn(m,state);};
      const group=()=>root.querySelector('.turn-model .turn-group:nth-child(2)');
      const delay=t=>new Promise(r=>setTimeout(r,t));
      const check=()=>{const colors=[...root.querySelectorAll('.net-face .sticker')].map(e=>e.style.backgroundColor);const expected=FACES.flatMap(f=>Array.from({length:9},(_,i)=>{const e=document.createElement('span');e.style.backgroundColor=COLORS[faceColor(state,f,Math.floor(i/3),i%3)];return e.style.backgroundColor;}));return JSON.stringify(colors)===JSON.stringify(expected);};
      const individual=[];for(const m of ['R',"U'",'F2','L','D',"B'"]){turn(m);const angles=[];const start=performance.now();while(performance.now()-start<230){await new Promise(requestAnimationFrame);const g=group();if(g)angles.push(g.style.transform);}individual.push({m,frames:new Set(angles).size,correct:check()});}
      // Synthetic continuous 7.5 turns/s and 12 gyro updates/s for two seconds.
      const seq=['R','U',"R'","U'",'F','L','D',"B'"];let n=0;const moves=setInterval(()=>turn(seq[n++%seq.length]),133);const gyro=setInterval(()=>{const a=performance.now()/500;view.setQuaternion([0,Math.sin(a/2),0,Math.cos(a/2)]);},83);const times=[],transforms=[];const start=performance.now();while(performance.now()-start<2100){await new Promise(requestAnimationFrame);times.push(performance.now());const g=group();if(g)transforms.push(g.style.transform);}clearInterval(moves);clearInterval(gyro);await delay(400);
      const correct=check(),settled=!group();for(const m of ['R','U','F','L',"D'","B'"])turn(m);await delay(420);const burst=check()&&!group();
      document.documentElement.dataset.cubeMotion='off';turn('R');const disabled=!group()&&check();document.documentElement.dataset.cubeMotion='on';view.setView('2d');turn('U');const flat=!group()&&check();
      const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);return {individual,turns:n,rafHz:1000*(times.length-1)/(times.at(-1)-times[0]),medianMs:gaps[Math.floor(gaps.length/2)],p95Ms:gaps[Math.floor(.95*gaps.length)],transforms:new Set(transforms).size,correct,settled,burst,disabled,flat};
    }''',[module(ROOT/'apps/web/src/cube-view.js'),module(ROOT/'packages/core/src/cube.js')]);print(json.dumps(result,indent=2));assert all(t['frames']>=4 and t['correct'] for t in result['individual']),result;assert all(result[k] for k in ['correct','settled','burst','disabled','flat']),result;assert result['transforms']>=20,result;browser.close()
