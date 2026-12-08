import {test} from 'node:test';
import assert from 'node:assert/strict';
import {caseDiagram,familyLabel} from '../dist/apps/web/src/case-diagram.js';
import {catalog} from '../dist/packages/core/src/cfop.js';
import {applyMove,COLORS,faceColor,position} from '../dist/packages/core/src/cube.js';
const cases=catalog();
test('1 LOOK labels expose the existing complete catalogue without changing IDs or case families',()=>{
 assert.equal(familyLabel.OLL,'1 LOOK OLL');assert.equal(familyLabel.PLL,'1 LOOK PLL');assert.equal(familyLabel['2-look OLL'],'2 LOOK OLL');assert.equal(familyLabel['2-look PLL'],'2 LOOK PLL');
 assert.equal(cases.filter(c=>c.family==='OLL').length,57);assert.equal(cases.filter(c=>c.family==='PLL').length,21);assert.equal(new Set(cases.map(c=>c.id)).size,258);
});
test('All 164 F2L diagrams have accurate stickers, including the hidden target stickers',()=>{
 const images=new Set();for(const c of cases.filter(c=>c.family==='F2L')){
  const svg=caseDiagram(c),native=applyMove(c.state,'z2'),rotation={FR:'',FL:"y'",BL:'y2',BR:'y'}[c.slot],state=rotation?applyMove(native,rotation):native,pair={FR:'FL',FL:'FR',BL:'BR',BR:'BL'}[c.slot];assert(svg.includes('class="f2l-diagram"'));images.add(svg.replace(/ (aria-label|data-[\w-]+)="[^"]*"/g,''));
  const stickers=[...svg.matchAll(/<polygon[^>]*fill="([^"]+)"[^>]*data-(face|hidden-face)="([URFDLB])" data-row="(\d)" data-col="(\d)" data-color="([URFDLB])" data-target="(true|false)"/g)];
  assert.equal(stickers.filter(m=>m[2]==='face').length,27,c.id);
  for(const [,fill,kind,f,r,k,color,marked] of stickers){const row=Number(r),col=Number(k),p=position(f,row,col);assert.equal(color,faceColor(state,f,row,col),c.id);const piece=state.filter(t=>t.p.every((v,i)=>v===p[i]));const target=[pair,pair+'U'].includes(piece.map(t=>t.color).sort().join(''));assert.equal(marked,String(target),c.id);if(target)assert.equal(fill,COLORS[color],c.id);if(kind==='hidden-face'){assert(['L','B','D'].includes(f));if(f!=='D')assert.equal(row,0);assert(target);}}
  assert.equal(stickers.filter(m=>m[7]==='true').length,5,c.id);
 }
 assert.equal(images.size,164);
});
test('SpeedCubeDB numbering is distinct from the stable historical IDs',()=>{const f=cases.filter(c=>c.family==='F2L'&&c.slot==='FR');assert.deepEqual(f.map(c=>c.name),Array.from({length:41},(_,i)=>`F2L ${i+1}`));assert.equal(f[0].algorithms[0],"U R U' R'");assert.equal(f[3].algorithms[0],"R U R'");assert.equal(f[3].id,'f2l-3');assert.deepEqual([...f.map(c=>c.id)].sort(),Array.from({length:41},(_,i)=>`f2l-${i+1}`).sort());});
