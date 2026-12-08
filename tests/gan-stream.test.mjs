import test from 'node:test';import assert from 'node:assert/strict';
import {GanStream,inferQuarterTurn} from '../dist/packages/devices/src/gan-stream.js';
import {applyMove,applyAlg,solved,signature,FACES} from '../dist/packages/core/src/cube.js';
const base=applyAlg(solved(),['R','U','F2','D',"L'"]);
const snap=(serial,state)=>({type:'STATE',serial,state});
const move=(serial,move,deviceMs)=>({type:'MOVE',serial,move,deviceMs});
const tracker=(serial=121,state=base)=>{const events=[];const stream=new GanStream(e=>events.push(e));stream.receive(snap(serial,state),0);return {events,stream,moves:()=>events.filter(e=>e.type==='move'),lost:()=>events.filter(e=>e.type==='lost')};};
test('Infer each of the twelve unique quarter turns; reject no change and half turns',()=>{for(const f of FACES)for(const m of [f,f+"'"])assert.equal(inferQuarterTurn(base,applyMove(base,m)),m);assert.equal(inferQuarterTurn(base,base),null);assert.equal(inferQuarterTurn(base,applyMove(base,'R2')),null);});
test('A state arriving ahead of its move does not cause a false loss',()=>{const {stream,moves,lost}=tracker();const s=applyMove(base,"L'");stream.receive(snap(122,s),100);stream.receive(move(123,'D',2000),120);assert.equal(moves().length,0);stream.receive(move(122,"L'",1900),180);assert.deepEqual(moves().map(m=>[m.serial,m.deviceMs]),[[122,1900],[123,2000]]);assert.equal(lost().length,0);assert.equal(signature(moves().at(-1).state),signature(applyMove(s,'D')));});
test('Single missing move inferred from state, buffered following move delivered in order',()=>{const {stream,moves,lost}=tracker();const s=applyMove(base,"L'");stream.receive(snap(122,s),100);stream.receive(move(123,"D'",2100),125);stream.tick(319);assert.equal(moves().length,0);stream.tick(321);assert.deepEqual(moves().map(m=>[m.serial,m.move,m.deviceMs]),[[122,"L'",null],[123,"D'",2100]]);assert.equal(lost().length,0);stream.receive(move(122,"L'",2000),340);assert.equal(moves().length,2);});
test('Multiple missing moves cannot be invented: fallback to complete state',()=>{const {stream,moves,lost,events}=tracker();const s=applyAlg(base,['R','L']);stream.receive(snap(123,s),100);stream.tick(321);assert.equal(moves().length,0);assert.equal(lost().length,1);assert.equal(signature(events.at(-1).state),signature(s));stream.receive(move(124,'U',3000),400);assert.equal(moves().length,1);});
test('Rollover and ambiguous snapshot remain supported',()=>{const {stream,moves,lost}=tracker(255);stream.receive(snap(0,base),100);stream.receive(move(0,'R',2000),110);stream.receive(snap(0,applyMove(base,'R')),120);assert.equal(moves().length,1);assert.equal(lost().length,0);});
test('Without a snapshot or missing packet, loss is reported after bounded timeout',()=>{const {stream,moves,lost}=tracker();stream.receive(move(123,'D',1000),100);stream.tick(1299);assert.equal(lost().length,0);stream.tick(1301);assert.equal(lost().length,1);assert.equal(moves().length,0);assert.equal(stream.synchronized,false);stream.receive(snap(123,base),1400);assert.equal(stream.synchronized,true);});

test('GAN history recovers nine missing turns in the correct order, with duplicate suppression',()=>{
 const events=[],requests=[];const stream=new GanStream(e=>events.push(e),220,(end,count)=>requests.push([end,count]));
 const seq=['R',"L'","L'",'R',"U'",'R',"L'","L'",'R'];const final=applyAlg(base,seq);
 stream.receive(snap(108,base),0);stream.receive(snap(117,final),100);stream.receive(move(118,'D',4000),110);stream.tick(200);
 assert.deepEqual(requests,[[117,10]]);stream.receive({type:'HISTORY',moves:[...seq.map((m,i)=>({serial:109+i,move:m})),{serial:108,move:'F'}].reverse()},250);
 const received=events.filter(e=>e.type==='move');assert.deepEqual(received.map(e=>e.move),[...seq,'D']);assert.deepEqual(received.map(e=>e.serial),Array.from({length:10},(_,i)=>109+i));assert.ok(received.slice(0,9).every(e=>e.deviceMs===null));assert.equal(received[9].deviceMs,4000);assert.equal(events.filter(e=>e.type==='lost').length,0);assert.equal(signature(received.at(-1).state),signature(applyMove(final,'D')));
});
test('History requests split at rollover and never request future moves',()=>{
 const events=[],requests=[];const stream=new GanStream(e=>events.push(e),220,(end,count)=>requests.push([end,count]));
 stream.receive(snap(253,base),0);stream.receive(move(2,'F',3000),100);stream.tick(190);assert.deepEqual(requests,[[255,2]]);
 stream.receive({type:'HISTORY',moves:[{serial:255,move:'L'},{serial:254,move:'R'}]},200);stream.tick(290);assert.deepEqual(requests,[[255,2],[1,2]]);
 stream.receive({type:'HISTORY',moves:[{serial:1,move:'D'},{serial:0,move:'U'}]},310);assert.deepEqual(events.filter(e=>e.type==='move').map(e=>e.serial),[254,255,0,1,2]);assert.equal(events.filter(e=>e.type==='lost').length,0);
});
test('Live packet wins over history, unrequested and stale entries are ignored',()=>{
 const events=[],requests=[];const stream=new GanStream(e=>events.push(e),220,(end,count)=>requests.push([end,count]));
 stream.receive(snap(108,base),0);stream.receive(move(111,'U',3000),100);stream.tick(200);stream.receive(move(110,'F',2500),210);
 stream.receive({type:'HISTORY',moves:[{serial:112,move:'B'},{serial:111,move:'B'},{serial:110,move:'B'},{serial:109,move:'L'},{serial:108,move:'B'}]},250);
 assert.deepEqual(events.filter(e=>e.type==='move').map(e=>[e.serial,e.move,e.deviceMs]),[[109,'L',null],[110,'F',2500],[111,'U',3000]]);
});
test('Unavailable history falls back to authoritative snapshot after bounded retries',()=>{
 const events=[],requests=[];const stream=new GanStream(e=>events.push(e),220,(end,count)=>requests.push([end,count]));const state=applyAlg(base,['R','L']);stream.receive(snap(121,base),0);stream.receive(snap(123,state),100);for(const t of [200,500,800,1100,1400])stream.tick(t);assert.equal(requests.length,4);assert.equal(events.filter(e=>e.type==='lost').length,0);stream.tick(1601);assert.equal(events.filter(e=>e.type==='lost').length,1);assert.equal(signature(events.at(-1).state),signature(state));
});

test('Manual reset invalidates the old counter and buffered moves',()=>{const {stream,moves,events}=tracker(180);stream.receive(move(182,'R',200),100);stream.invalidate();assert.equal(stream.synchronized,false);stream.receive(move(183,'U',300),200);assert.equal(moves().length,0);stream.receive(snap(3,solved()),300);assert.equal(signature(events.at(-1).state),signature(solved()));stream.receive(move(4,'U',400),400);assert.equal(moves().length,1);assert.equal(signature(moves()[0].state),signature(applyMove(solved(),'U')));});
