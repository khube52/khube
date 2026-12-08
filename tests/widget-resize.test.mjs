import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resizeWidget} from '../dist/apps/web/src/panels.js';
test('straight resize preserves font scale, diagonal preserves aspect ratio',()=>{
 const original={width:200,height:160,scale:1};
 assert.deepEqual(resizeWidget(original,80,40,'x',900,600),{width:280,height:160,scale:1});
 assert.deepEqual(resizeWidget(original,80,40,'y',900,600),{width:200,height:200,scale:1});
 assert.deepEqual(resizeWidget(original,100,80,'both',900,600),{width:300,height:240,scale:1.5});
 const r=resizeWidget(original,1000,1000,'both',400,300);assert.equal(r.width/r.height,1.25);assert.equal(r.height,300);
});

test('widget content fits the available width and height independently',async()=>{
 const {fitWidget}=await import('../dist/apps/web/src/panels.js');
 const narrow=fitWidget('metrics',175,390),wide=fitWidget('metrics',420,390),short=fitWidget('metrics',420,220);
 assert.equal(narrow.columns,1);assert.ok(wide.columns>narrow.columns);assert.ok(wide.scale>=narrow.scale);assert.ok(short.scale<=wide.scale);
 assert.ok(fitWidget('recent',480,130).columns>fitWidget('recent',160,130).columns);
 assert.equal(fitWidget('metrics',150,76).scale,.85);
});
