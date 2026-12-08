import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,physicalNotation} from '../dist/packages/core/src/cfop.js';
import {applyAlg,applyMove,parseAlg,signature,faceColor,FACES,solved} from '../dist/packages/core/src/cube.js';

// A rendered notation sequence may rotate the centres. Compare in the physical reference frame.
const centers=s=>FACES.map(f=>faceColor(s,f,1,1)).join('');
const orientations=new Map();const queue=[{state:solved(),path:[]}];
for(let i=0;i<queue.length;i++){const {state,path}=queue[i];const key=centers(state);if(orientations.has(key))continue;orientations.set(key,path);for(const move of ['x','y','z'])queue.push({state:applyMove(state,move),path:[...path,move]});}
const toPhysical=s=>{for(const path of orientations.values()){const result=applyAlg(s,path);if(centers(result)==='URFDLB')return result;}throw Error('Unknown centre orientation');};
test('Every catalog algorithm preview matches physical notation after centre alignment',()=>{let count=0;assert.equal(orientations.size,24);for(const item of catalog())for(const algorithm of item.algorithms){const result=applyAlg(applyMove(item.state,'z2'),parseAlg(algorithm));const expected=applyAlg(item.state,physicalNotation(algorithm));assert.equal(signature(toPhysical(result)),signature(expected),item.id+' '+algorithm);count++;}assert.ok(count>750);});
