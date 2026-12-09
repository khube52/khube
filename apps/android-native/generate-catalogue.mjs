// Export the existing Khûbe mathematical catalogue, not any third-party Android code.
import {mkdirSync,writeFileSync,copyFileSync} from 'node:fs';
import {catalog,displayTurn,physicalNotation} from '../../dist/packages/core/src/cfop.js';
import {applyMove,applyAlg,solved,signature} from '../../dist/packages/core/src/cube.js';
import {caseDiagram} from '../../dist/apps/web/src/case-diagram.js';
function diagram(c){
 const svg=caseDiagram(c);const view=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
 const shapes=[...svg.matchAll(/<(polygon|rect)\b([^>]+)\/>/g)].map(m=>{
  const a=Object.fromEntries([...m[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(x=>[x[1],x[2]]));
  return m[1]==='polygon'?{points:a.points.split(' ').map(x=>x.split(',').map(Number)),fill:a.fill,stroke:a.stroke,width:Number(a['stroke-width']||0)}:{rect:[Number(a.x),Number(a.y),Number(a.width),Number(a.height)],radius:Number(a.rx||0),fill:a.fill,stroke:a.stroke,width:Number(a['stroke-width']||0)};
 });
 if(shapes.length<9||view.length!==4)throw Error('Invalid diagram '+c.id);
 return {view,shapes};
}
const cases=catalog();
const frame=s=>signature(applyMove(s,'z2')).replace(/[URFDLB]/g,c=>({U:'D',D:'U',R:'L',L:'R',F:'F',B:'B'}[c]));
function orbit(state,oll){const keys=new Set();for(const a of ['', 'D','D2',"D'"]){let t=a?applyMove(state,a):state;for(const b of oll?['']:['','y','y2',"y'"]){let u=b?applyMove(t,b):t;if(b){const f=n=>n[0]===1?'R':n[0]===-1?'L':n[1]===1?'U':n[1]===-1?'D':n[2]===1?'F':'B';const map=Object.fromEntries(u.filter(s=>s.p.filter(x=>x!==0).length===1).map(s=>[s.color,f(s.n)]));u=u.map(s=>({...s,color:map[s.color]}));}keys.add(oll?u.filter(s=>s.color==='D').map(s=>s.p.join(',')+':'+s.n.join(',')).sort().join(';'):signature(u));}}return keys.size;}
const output=cases.map(c=>({id:c.id,name:c.name,family:c.family,goal:c.goal,group:c.group,diagram:diagram(c),slot:c.slot??'',algorithms:c.algorithms,setup:c.setup.map(displayTurn).join(' '),facelets:frame(c.state),probability:c.family==='OLL'?orbit(c.state,true)/216:c.family==='PLL'?orbit(c.state,false)/288:null}));
const count=f=>output.filter(c=>c.family===f).length;
if(count('F2L')!==164||count('OLL')!==57||count('PLL')!==21||new Set(output.map(c=>c.id)).size!==output.length)throw Error('Catalogue incomplete');
for(const c of cases){if(signature(applyAlg(solved(),c.setup))!==signature(c.state))throw Error('Invalid setup '+c.id);}
for(const [f,total] of [['OLL',215/216],['PLL',284/288]])if(Math.abs(output.filter(c=>c.family===f).reduce((a,c)=>a+c.probability,0)-total)>1e-8)throw Error('Probability coverage '+f);
const dir=new URL('./app/src/main/assets/',import.meta.url);mkdirSync(dir,{recursive:true});writeFileSync(new URL('catalogue.json',dir),JSON.stringify(output));for(const f of ['LICENSE','THIRD_PARTY_NOTICES.md'])copyFileSync(new URL('../../'+f,import.meta.url),new URL(f,dir));
console.log('Native catalogue: '+output.length+' validated cases');

writeFileSync('/tmp/khube-algs.tsv',cases.flatMap(c=>c.algorithms.map(a=>[c.id,c.setup.map(displayTurn).join(' '),c.family,c.goal,a,physicalNotation(a).map(displayTurn).join(' ')].join('\t'))).join('\n'));
