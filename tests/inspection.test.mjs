import test from 'node:test';
import assert from 'node:assert/strict';
import {Inspection} from '../dist/packages/core/src/timer.js';
import {defaults,validateSnapshot} from '../dist/packages/storage/src/db.js';
test('inspection exact boundaries and reset',()=>{const i=new Inspection();i.begin(100);assert.equal(i.display(100),'15');assert.equal(i.penalty(15099),'none');assert.equal(i.penalty(15100),'+2');assert.equal(i.penalty(17099),'+2');assert.equal(i.consume(17100),'DNF');assert.equal(i.active,false);assert.equal(i.penalty(50000),'none');});
test('inspection setting migrates old snapshots',()=>{const s=defaults();delete s.settings.inspectionEnabled;assert.equal(validateSnapshot(s).settings.inspectionEnabled,false);s.settings.inspectionEnabled=true;assert.equal(validateSnapshot(s).settings.inspectionEnabled,true);s.settings.inspectionEnabled='bad';assert.throws(()=>validateSnapshot(s));});
