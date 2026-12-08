import test from 'node:test';
import assert from 'node:assert/strict';
import {LiveTps} from '../dist/packages/core/src/live-tps.js';
test('free TPS counts turns in a rolling two-second window and decays to zero',()=>{const r=new LiveTps();for(let i=0;i<8;i++)r.record(1000+i*100);assert.deepEqual(r.read(1800),{rate:4,estimated:false});assert.equal(r.read(3200).rate,2.5);assert.equal(r.read(3700).rate,0);});
test('delayed recovered turns are explicitly approximate, reset clears measurements',()=>{const r=new LiveTps();r.record(1100);r.record(1000,true);assert.deepEqual(r.read(1200),{rate:1,estimated:true});assert.deepEqual(r.read(3050),{rate:.5,estimated:false});r.reset();assert.equal(r.read(3050).rate,0);});
