import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CubeView,slerp} from '../dist/apps/web/src/cube-view.js';
import {solved,applyMove} from '../dist/packages/core/src/cube.js';
import {defaults,validateSnapshot,PALETTE_CHOICES,BACKGROUND_CHOICES} from '../dist/packages/storage/src/db.js';
// Lightweight element double: verify the renderer's explicit visibility and sticker state.
class Element {
 constructor(){this.children=[];this.dataset={};this.style={};this.attributes={};this.hidden=false;this.classList={add:()=>{}};this.parentElement=null;}
 append(...children){for(const c of children){c.parentElement=this;this.children.push(c);}}
 addEventListener(){}
 setAttribute(key,value){this.attributes[key]=value;}
}
test('CubeView switches 3D/2D explicitly and both renderers share all 54 colors',()=>{
 const prior=globalThis.document;globalThis.document={createElement:()=>new Element()};
 try{
  const root=new Element(),view=new CubeView(root);const [scene,net]=root.children;
  assert.equal(scene.hidden,false);assert.equal(net.hidden,true);
  view.render(applyMove(solved(),'R'));view.setView('2d');assert.equal(root.dataset.view,'2d');assert.equal(scene.hidden,true);assert.equal(net.hidden,false);
  const colors=faces=>faces.flatMap(face=>face.children.map(sticker=>sticker.style.backgroundColor));
  const a=colors(scene.children[0].children),b=colors(net.children);assert.equal(a.length,54);assert.deepEqual(a,b);assert.ok(a.every(Boolean));
  view.render(applyMove(solved(),'F'));assert.notDeepEqual(colors(net.children),b);assert.deepEqual(colors(scene.children[0].children),colors(net.children));
  view.setView('3d');assert.equal(scene.hidden,false);assert.equal(net.hidden,true);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
test('All expanded palettes and backgrounds persist independently in old-format snapshots',()=>{
 assert.equal(PALETTE_CHOICES.length,13);assert.equal(BACKGROUND_CHOICES.length,13);
 for(const palette of PALETTE_CHOICES)for(const background of BACKGROUND_CHOICES){const s=defaults();Object.assign(s.settings.appearance,{palette,background});assert.deepEqual(validateSnapshot(s),s);}
});

 test('Dark defaults and custom accent validate; explicit old light theme is preserved',()=>{const s=defaults();assert.equal(s.settings.theme,'dark');s.settings.theme='light';s.settings.appearance.palette='custom';s.settings.appearance.customAccent='#ff66aa';assert.deepEqual(validateSnapshot(s),s);s.settings.appearance.customAccent='bad';assert.throws(()=>validateSnapshot(s));});

test('Quaternion interpolation uses the shortest arc and preserves unit length',()=>{const a=[0,0,0,1],b=[0,Math.SQRT1_2,0,Math.SQRT1_2];const m=slerp(a,b,.5);assert.ok(Math.abs(m[1]-Math.sin(Math.PI/8))<1e-10);assert.ok(Math.abs(Math.hypot(...m)-1)<1e-10);assert.deepEqual(slerp(a,[0,0,0,-1],.5),a);});

test('Cube motion defaults on independently of panel motion and persists its opt-out',()=>{const s=defaults();assert.equal(s.settings.appearance.cubeMotion,true);assert.equal(s.settings.appearance.panelMotion,'on');delete s.settings.appearance.cubeMotion;assert.equal(validateSnapshot(s).settings.appearance.cubeMotion,true);s.settings.appearance.cubeMotion=false;assert.equal(validateSnapshot(s).settings.appearance.cubeMotion,false);s.settings.appearance.cubeMotion='invalid';assert.throws(()=>validateSnapshot(s));});

test('Paper/red/monospace default and wallpaper blur validation preserve older customized appearance',()=>{const s=defaults();const a=s.settings.appearance;assert.equal(a.palette,'custom');assert.equal(a.customAccent,'#ff0000');assert.equal(a.background,'paper');assert.equal(a.font,'mono');assert.equal(a.timerFont,'mono');assert.equal(a.wallpaperBlur,0);a.wallpaperBlur=100;assert.equal(validateSnapshot(s).settings.appearance.wallpaperBlur,100);for(const v of [-1,101,2.5,'50']){a.wallpaperBlur=v;assert.throws(()=>validateSnapshot(s));}delete a.wallpaperBlur;a.palette='ocean';a.background='mist';a.font='modern';const old=validateSnapshot(s).settings.appearance;assert.equal(old.wallpaperBlur,0);assert.equal(old.palette,'ocean');assert.equal(old.background,'mist');assert.equal(old.font,'modern');});
