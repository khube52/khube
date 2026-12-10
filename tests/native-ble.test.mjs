import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeBluetooth,scanDevice} from '../mobile/src/native-transport.mjs';
const S='00000010-0000-fff7-fff6-fff5fff4fff0', N='0000fff6-0000-1000-8000-00805f9b34fb', W='0000fff5-0000-1000-8000-00805f9b34fb', ID='AA:BB:CC:DD:EE:FF';
const view=a=>new DataView(Uint8Array.from(a).buffer);
function fixture(){
 const calls=[];let notify,drop,connected=false;
 const ble={
  async initialize(o){calls.push(['init',o.androidNeverForLocation]);},async isEnabled(){return true;},async isLocationEnabled(){return true;},
  async connect(id,cb){calls.push(['connect',id]);connected=true;drop=cb;},
  async getServices(){calls.push(['services']);return [{uuid:S.toUpperCase(),characteristics:[{uuid:N,properties:{notify:true}},{uuid:W,properties:{write:true,writeWithoutResponse:true}}]}];},
  async startNotifications(id,s,c,cb){calls.push(['notify',id,s,c]);notify=cb;},async stopNotifications(){calls.push(['stop']);},
  async write(id,s,c,v){assert(connected);calls.push(['write',Array.from(new Uint8Array(v.buffer,v.byteOffset,v.byteLength))]);},
  async writeWithoutResponse(id,s,c,v){calls.push(['writeNoResponse',Array.from(new Uint8Array(v.buffer,v.byteOffset,v.byteLength))]);},
  async disconnect(){calls.push(['disconnect']);connected=false;}
 };
 return {ble,calls,emit:v=>notify(v),drop:()=>{connected=false;drop();}};
}
test('GAN scan accepts advertised service or name and reads little endian MAC',()=>{
 const x=scanDevice({device:{deviceId:ID},localName:'GAN-test',manufacturerData:{257:view([9,6,5,4,3,2,1])},rssi:-51});
 assert.equal(x.address,'01:02:03:04:05:06');assert(x.gan);
 assert(scanDevice({device:{deviceId:ID},uuids:[S.toUpperCase()]}).gan);
 const later=scanDevice({device:{deviceId:ID},manufacturerData:{257:view([9,6,5,4,3,2,1])}},scanDevice({device:{deviceId:ID,name:'GAN'}}));assert(later.gan);assert.equal(later.address,'01:02:03:04:05:06');
 assert.equal(scanDevice({device:{deviceId:ID,name:'Headphones'},manufacturerData:{257:view([9,6,5,4,3,2,1])}}).address,undefined);
});
test('native notification, byte offsets, write modes and orderly teardown',async()=>{
 const f=fixture(),bt=createNativeBluetooth(f.ble,{choose:async()=>({deviceId:ID,name:'GAN'})});
 const d=await bt.requestDevice();assert.equal(d.nativeAddress,ID);assert(d.nativeTransport);
 const server=await d.gatt.connect();const [s]=await server.getPrimaryServices();assert.equal(s.uuid,S);
 const [n,w]=await s.getCharacteristics();let received;
 n.addEventListener('characteristicvaluechanged',e=>received=Array.from(new Uint8Array(e.target.value.buffer)));
 await n.startNotifications();await n.startNotifications();
 f.emit(new DataView(Uint8Array.from([9,1,2,9]).buffer,1,2));assert.deepEqual(received,[1,2]);
 await w.writeValueWithResponse(Uint8Array.from([9,3,4,9]).subarray(1,3));
 await w.writeValueWithoutResponse(Uint8Array.of(5));
 assert.deepEqual(f.calls.filter(x=>x[0].startsWith('write')),[['write',[3,4]],['writeNoResponse',[5]]]);
 assert.equal(f.calls.filter(x=>x[0]==='notify').length,1);
 server.disconnect();assert(!server.connected);f.emit(view([7]));assert.deepEqual(received,[1,2]);
 const d2=await bt.requestDevice();await d2.gatt.connect();assert(f.calls.findIndex(x=>x[0]==='disconnect')<f.calls.findLastIndex(x=>x[0]==='connect'));
});
test('unexpected disconnect invalidates stale notifications and GATT writes',async()=>{
 const f=fixture(),bt=createNativeBluetooth(f.ble,{choose:async()=>({deviceId:ID})});
 const d=await bt.requestDevice(),server=await d.gatt.connect(),[s]=await server.getPrimaryServices(),[n,w]=await s.getCharacteristics();
 let moves=0,lost=0;d.addEventListener('gattserverdisconnected',()=>lost++);n.addEventListener('characteristicvaluechanged',()=>moves++);
 await n.startNotifications();f.emit(view([1]));f.drop();f.emit(view([2]));
 assert.equal(moves,1);assert.equal(lost,1);assert(!server.connected);await assert.rejects(w.writeValueWithResponse(Uint8Array.of(1)),/déconnecté/);
});
test('permissions and disabled location fail before starting a scan; retry is allowed',async()=>{
 const f=fixture();let picks=0;const bt=createNativeBluetooth(f.ble,{choose:async()=>{picks++;return {deviceId:ID};}});
 f.ble.isLocationEnabled=async()=>false;await assert.rejects(bt.requestDevice(),/localisation/);assert.equal(picks,0);
 f.ble.isLocationEnabled=async()=>true;await bt.requestDevice();assert.equal(picks,1);
});
