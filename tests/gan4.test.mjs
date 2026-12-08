import test from 'node:test';import assert from 'node:assert/strict';import {createCipheriv} from 'node:crypto';
import {ganDecryptor,decodeGan4,GanOrientation,ganSerialDelta,isAmbiguousWrapSnapshot} from '../dist/packages/devices/src/gan4.js';
import {solved,signature,applyMove} from '../dist/packages/core/src/cube.js';
import {personalBest,turnsPerSecond} from '../dist/packages/core/src/timer.js';
// Synthetic MAC and test packets; no user hardware identifiers or capture included.
const fake='12:34:56:78:9A:BC';
function encrypt(plain){const salt=Buffer.from(fake.replaceAll(':',''),'hex').reverse();const key=Buffer.from('01024228319116072005185442111253','hex'),iv=Buffer.from('11033228210176272095781432120243','hex');for(let i=0;i<6;i++){key[i]=(key[i]+salt[i])%255;iv[i]=(iv[i]+salt[i])%255;}const result=Buffer.from(plain);for(const off of [0,4]){const c=createCipheriv('aes-128-cbc',key,iv);c.setAutoPadding(false);Buffer.concat([c.update(result.subarray(off,off+16)),c.final()]).copy(result,off);}return result;}
const state=(cp,co,ep,eo,serial=0)=>{const a=new Uint8Array(20);a[0]=0xed;a[1]=14;new DataView(a.buffer).setUint16(2,serial,true);const put=(start,n,val)=>{for(let i=0;i<n;i++)if(val&(1<<(n-i-1)))a[(start+i)>>3]|=1<<(7-(start+i)%8);};for(let i=0;i<7;i++){put(32+i*3,3,cp[i]);put(53+i*2,2,co[i]);}for(let i=0;i<11;i++){put(69+i*4,4,ep[i]);put(113+i,1,eo[i]);}return a;};
test('GAN encrypted packet round trip (independent Node crypto reference)',async()=>{const plain=new Uint8Array(20);plain.set([1,7,0x78,0x56,0x34,0x12,0xff,0x01,0x60]);const decrypt=await ganDecryptor(fake);assert.deepEqual(await decrypt(encrypt(plain)),plain);assert.deepEqual(decodeGan4(plain),{type:'MOVE',move:"R'",serial:511,deviceMs:0x12345678});await assert.rejects(ganDecryptor('xx'));await assert.rejects(decrypt(new Uint8Array(19)));});
test('GAN facelets reconstruct solved state and U turn',()=>{const cp=[0,1,2,3,4,5,6,7],ep=[0,1,2,3,4,5,6,7,8,9,10,11],co=Array(8).fill(0),eo=Array(12).fill(0);assert.equal(signature(decodeGan4(state(cp,co,ep,eo)).state),signature(solved()));const u=state([3,0,1,2,4,5,6,7],co,[3,0,1,2,4,5,6,7,8,9,10,11],eo);assert.equal(signature(decodeGan4(u).state),signature(applyMove(solved(),'U')));assert.throws(()=>decodeGan4(state([0,0,2,3,4,5,6,7],co,ep,eo)));});
test('GAN gyroscope validates and parses unit quaternion',()=>{const p=new Uint8Array(20);p.set([0xec,10,0x7f,0xff]);assert.deepEqual(decodeGan4(p),{type:'GYRO',quaternion:[0,0,0,1]});p[2]=0;p[3]=0;assert.throws(()=>decodeGan4(p));});
test('Recenter persists across gyroscope notifications',()=>{const o=new GanOrientation();const base=o.update([0,0,0,1]);const moved=o.update([0,Math.SQRT1_2,0,Math.SQRT1_2]);assert.notDeepEqual(base,moved);o.reset();const recentered=o.update([0,Math.SQRT1_2,0,Math.SQRT1_2]);for(let i=0;i<4;i++)assert.ok(Math.abs(base[i]-recentered[i])<1e-10);});
test('Best rolling average and live TPS',()=>{const a=[1,2,3,4,5,100].map(timeMs=>({timeMs,penalty:'none'}));assert.equal(personalBest(a,5),3);assert.equal(personalBest(a,12),null);assert.equal(turnsPerSecond(20,4000),5);assert.equal(turnsPerSecond(0,0),null);});
// A nontrivial initial sensor attitude exposes world-frame vs body-frame multiplication errors.
const qmul=([x,y,z,w],[X,Y,Z,W])=>[w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];
const nearQ=(a,b)=>assert.ok(Math.abs(Math.abs(a.reduce((sum,v,i)=>sum+v*b[i],0))-1)<1e-10,`${a} != ${b}`);
const h=Math.SQRT1_2;
for(const [name,raw,expected] of [['white face toward viewer',[h,0,0,h],[-h,0,0,h]],['horizontal rotation',[0,0,h,h],[0,h,0,h]],['rotation about front/back',[0,h,0,h],[0,0,h,h]]])test(`GAN calibrated 90-degree rotation: ${name}`,()=>{const ref=[.5,.5,.5,.5],o=new GanOrientation();nearQ(o.update(ref),[0,0,0,1]);nearQ(o.update(qmul(ref,raw)),expected);nearQ(o.update(qmul(ref,raw).map(v=>-v)),expected);nearQ(o.update(ref),[0,0,0,1]);});
test('GAN recenter at arbitrary pose keeps subsequent local axes',()=>{const o=new GanOrientation(),ref=[.5,-.5,.5,.5];o.update([0,0,0,1]);o.update(ref);nearQ(o.reset(),[0,0,0,1]);nearQ(o.update(qmul(ref,[h,0,0,h])),[-h,0,0,h]);});

test('GAN circular sequence crosses 255 -> 0 without loss and detects duplicates or gaps',()=>{for(const [a,b,n] of [[253,254,1],[254,255,1],[255,0,1],[0,1,1],[255,256,1],[511,0,1],[0,255,255],[255,255,0],[254,0,2],[0,2,2]])assert.equal(ganSerialDelta(a,b),n);});
test('Ambiguous zero snapshot at 255 never advances unchanged facelets',()=>{assert.equal(isAmbiguousWrapSnapshot(255,0,true),true);assert.equal(isAmbiguousWrapSnapshot(255,256,true),true);assert.equal(isAmbiguousWrapSnapshot(255,0,false),false);assert.equal(isAmbiguousWrapSnapshot(254,0,true),false);});

test('Frontal GAN recenter with a 15 degree top view preserves calibrated rotations',()=>{const o=new GanOrientation(-15,0),ref=[.5,-.5,.5,.5],angle=-15*Math.PI/360,target=[Math.sin(angle),0,0,Math.cos(angle)];nearQ(o.update(ref),target);nearQ(o.reset(),target);nearQ(o.update(qmul(ref,[h,0,0,h])),qmul(target,[-h,0,0,h]));nearQ(o.update(ref),target);});

test('Gen4 encrypted history command matches independent AES reference; decode history nibbles',async()=>{
 const {ganCipher,ganHistoryCommand}=await import('../dist/packages/devices/src/gan4.js');const cipher=await ganCipher(fake);const cmd=ganHistoryCommand(117,10);assert.deepEqual([...cmd.slice(0,6)],[0xd1,4,117,0,10,0]);assert.deepEqual(Buffer.from(await cipher.encrypt(cmd)),encrypt(cmd));assert.deepEqual(await cipher.decrypt(await cipher.encrypt(cmd)),cmd);
 const response=new Uint8Array(20);response.set([0xd1,3,117,0xa9,0x27]);assert.deepEqual(decodeGan4(response),{type:'HISTORY',moves:[{serial:117,move:'R'},{serial:116,move:"L'"},{serial:115,move:'U'},{serial:114,move:"F'"}]});
 for(const args of [[0,2],[2,2],[1,4],[255,33],[255,3]])assert.throws(()=>ganHistoryCommand(...args));
 const invalid=new Uint8Array(20);invalid.set([0xd1,2,3,0xff]);assert.throws(()=>decodeGan4(invalid));
});

test('Gen4 battery request and battery reply',async()=>{const {ganBatteryCommand}=await import('../dist/packages/devices/src/gan4.js');assert.deepEqual([...ganBatteryCommand().slice(0,6)],[0xdd,4,0,0xef,0,0]);const a=new Uint8Array(20);a.set([0xef,2,0,78]);assert.deepEqual(decodeGan4(a),{type:'BATTERY',level:78});a[3]=255;assert.equal(decodeGan4(a).level,100);a[1]=19;assert.throws(()=>decodeGan4(a));});

test('Gen4 solved reset and full-state read payloads',async()=>{const {ganResetCommand,ganStateCommand}=await import('../dist/packages/devices/src/gan4.js');assert.equal(Buffer.from(ganResetCommand()).toString('hex'),'d20d05397700000123456789ab00000000000000');assert.equal(Buffer.from(ganStateCommand()).toString('hex'),'dd0400ed00000000000000000000000000000000');});
