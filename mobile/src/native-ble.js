import {Capacitor} from '@capacitor/core';
import {BleClient} from '@capacitor-community/bluetooth-le';

// A narrow GATT facade keeps the existing GAN decoder, command queue and state tracker shared.
// This is injected only into the native build. No Web Bluetooth global is overwritten.
const asView=(data)=>{const copy=Uint8Array.from(data);return new DataView(copy.buffer);};
class NativeCharacteristic extends EventTarget{
 constructor(deviceId,service,c){super();this.deviceId=deviceId;this.service=service;this.uuid=c.uuid.toLowerCase();this.properties=c.properties;this.value=undefined;}
 async startNotifications(){await BleClient.startNotifications(this.deviceId,this.service,this.uuid,value=>{this.value=value;this.dispatchEvent(new Event('characteristicvaluechanged'));});return this;}
 async writeValueWithResponse(data){await BleClient.write(this.deviceId,this.service,this.uuid,asView(data));}
 async writeValueWithoutResponse(data){await BleClient.writeWithoutResponse(this.deviceId,this.service,this.uuid,asView(data));}
}
class NativeDevice extends EventTarget{
 constructor(device){
  super();this.id=device.deviceId;this.name=device.name;this.nativeAddress=Capacitor.getPlatform()==='android'?device.deviceId:undefined;
  const self=this;const server={connected:false,async connect(){await BleClient.connect(self.id,()=>{if(server.connected){server.connected=false;self.dispatchEvent(new Event('gattserverdisconnected'));}});server.connected=true;return server;},disconnect(){if(!server.connected)return;server.connected=false;void BleClient.disconnect(self.id).catch(()=>{});},async getPrimaryServices(){const list=await BleClient.getServices(self.id);return list.map(s=>({uuid:s.uuid.toLowerCase(),async getCharacteristics(){return s.characteristics.map(c=>new NativeCharacteristic(self.id,s.uuid,c));}}));}};
  this.gatt=server;
 }
}
export async function requestDevice(options){
 await BleClient.initialize();
 if(!await BleClient.isEnabled())throw Error('Bluetooth désactivé : active-le dans les réglages Android.');
 const device=await BleClient.requestDevice({namePrefix:'GAN',optionalServices:options.optionalServices??[]});
 return new NativeDevice(device);
}
if(Capacitor.isNativePlatform())window.TracubeBluetooth={requestDevice};
