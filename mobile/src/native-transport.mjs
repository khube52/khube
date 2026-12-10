// Native-only GATT transport. The injected BLE client is also used in deterministic tests.
const GAN_SERVICE='00000010-0000-fff7-fff6-fff5fff4fff0';
const validMac=value=>typeof value==='string'&&/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(value)&&!['00:00:00:00:00:00','FF:FF:FF:FF:FF:FF'].includes(value.toUpperCase())?value.toUpperCase():undefined;
const bytes=value=>value instanceof ArrayBuffer?new Uint8Array(value):ArrayBuffer.isView(value)?new Uint8Array(value.buffer,value.byteOffset,value.byteLength):Uint8Array.from(value);
const asView=value=>new DataView(Uint8Array.from(bytes(value)).buffer);
const uuid=value=>String(value).toLowerCase();
export function scanDevice(result,previous){
 const device=result.device;
 if(!device?.deviceId)return null;
 const name=result.localName||device.name||previous?.name||'';
 const gan=!!previous?.gan||/gan/i.test(name)||(result.uuids??[]).some(id=>uuid(id)===GAN_SERVICE);
 let address;
 if(gan)for(const [id,value] of Object.entries(result.manufacturerData??{})){
  if((Number(id)&255)!==1||!value||value.byteLength<7)continue;
  const data=bytes(value);
  address=validMac(Array.from(data.slice(-6).reverse(),v=>v.toString(16).padStart(2,'0')).join(':'));
  if(address)break;
 }
 return {deviceId:device.deviceId,name,gan,address:address??previous?.address,rssi:result.rssi??previous?.rssi};
}
export function createNativeBluetooth(ble,{choose,platform='android'}){
 let closeQueue=Promise.resolve(),selecting=false,activeDevice=null;
 const error=(phase,e)=>new Error(phase+' : '+(e?.message??String(e)));
 class NativeCharacteristic extends EventTarget{
  constructor(device,service,c){super();this.device=device;this.service=service;this.uuid=uuid(c.uuid);this.properties=c.properties??{};this.value=undefined;this.subscribed=false;}
  async startNotifications(){
   if(this.subscribed)return this;
   const device=this.device,gen=device.generation;
   await device.perform('Notifications',async()=>{
    await ble.startNotifications(device.id,this.service,this.uuid,value=>{
     if(device.generation!==gen||!device.gatt.connected)return;
     this.value=asView(value);this.dispatchEvent(new Event('characteristicvaluechanged'));
    });
    this.subscribed=true;device.subscriptions.add(this);
   });
   return this;
  }
  async writeValueWithResponse(data){const value=asView(data);await this.device.perform('Écriture BLE',()=>ble.write(this.device.id,this.service,this.uuid,value,{timeout:5000}));}
  async writeValueWithoutResponse(data){const value=asView(data);await this.device.perform('Écriture BLE',()=>ble.writeWithoutResponse(this.device.id,this.service,this.uuid,value,{timeout:5000}));}
 }
 class NativeDevice extends EventTarget{
  constructor(info){
   super();this.id=info.deviceId;this.name=info.name||'Cube BLE';this.nativeTransport=true;this.nativeAddress=platform==='android'?(validMac(info.address)??validMac(info.deviceId)):undefined;
   this.generation=0;this.queue=Promise.resolve();this.subscriptions=new Set();this.services=null;this.connecting=false;
   const self=this;
   this.gatt={connected:false,connect:()=>self.connect(),disconnect:()=>self.disconnect(),getPrimaryServices:()=>self.getPrimaryServices()};
  }
  perform(phase,operation){
   const gen=this.generation;
   const job=this.queue.then(async()=>{
    if(gen!==this.generation||!this.gatt.connected)throw Error('Cube déconnecté');
    try{const result=await operation();if(gen!==this.generation||!this.gatt.connected)throw Error('Cube déconnecté');return result;}catch(e){throw error(phase,e);}
   });this.queue=job.catch(()=>{});return job;
  }
  async connect(){
   if(this.gatt.connected)return this.gatt;
   if(this.connecting)throw Error('Connexion déjà en cours');
   this.connecting=true;
   const gen=++this.generation;
   if(activeDevice&&activeDevice!==this)activeDevice.disconnect();
   let dropped=false;
   try{
    await closeQueue;
    if(gen!==this.generation)throw Error('Connexion annulée');
    activeDevice=this;
    await ble.connect(this.id,()=>{
     if(gen!==this.generation)return;
     dropped=true;const was=this.gatt.connected;this.gatt.connected=false;this.generation++;this.services=null;this.subscriptions.clear();
     if(activeDevice===this)activeDevice=null;
     if(was)this.dispatchEvent(new Event('gattserverdisconnected'));
    },{timeout:15000});
    if(dropped||gen!==this.generation)throw Error('Connexion interrompue');
    this.gatt.connected=true;
    return this.gatt;
   }catch(e){if(gen===this.generation)this.disconnect();throw error('Connexion GATT',e);}
   finally{this.connecting=false;}
  }
  disconnect(){
   if(!this.gatt.connected&&!this.connecting&&activeDevice!==this)return;
   this.gatt.connected=false;this.generation++;this.services=null;
   const subs=[...this.subscriptions];this.subscriptions.clear();
   if(activeDevice===this)activeDevice=null;
   // Serialize teardown with the next connection to avoid Android's stale GATT callbacks.
   closeQueue=closeQueue.then(async()=>{
    await this.queue.catch(()=>{});
    for(const c of subs){try{await ble.stopNotifications(this.id,c.service,c.uuid);}catch{}c.subscribed=false;}
    try{await ble.disconnect(this.id);}catch{}
   });
  }
  async getPrimaryServices(){
   if(this.services)return this.services;
   return this.perform('Services GATT',async()=>{
    let list=await ble.getServices(this.id);
    if(!list.some(s=>uuid(s.uuid)===GAN_SERVICE)&&typeof ble.discoverServices==='function'){
     await ble.discoverServices(this.id);list=await ble.getServices(this.id);
    }
    this.services=list.map(s=>{
     const service=uuid(s.uuid),chars=s.characteristics.map(c=>new NativeCharacteristic(this,service,c));
     return {uuid:service,async getCharacteristics(){return chars;}};
    });
    return this.services;
   });
  }
 }
 return {
  async requestDevice(options={}){
   if(selecting)throw Error('Recherche Bluetooth déjà en cours');
   selecting=true;
   try{
    await closeQueue;
    try{await ble.initialize({androidNeverForLocation:false});}catch(e){throw error('Autorisations Bluetooth / appareils à proximité / localisation refusées',e);}
    if(!await ble.isEnabled()){
     try{await ble.requestEnable();}catch(e){throw error('Bluetooth désactivé',e);}
     if(!await ble.isEnabled())throw Error('Active le Bluetooth dans Android puis réessaie.');
    }
    // With location-enabled scanning, Android may suppress results when location is off.
    if(platform==='android'&&typeof ble.isLocationEnabled==='function'&&!await ble.isLocationEnabled())throw Error('Active la localisation Android pour la recherche BLE, puis réessaie.');
    const info=await choose(ble,options);
    if(!info?.deviceId)throw Error('Recherche annulée');
    return new NativeDevice(info);
   }finally{selecting=false;}
  }
 };
}
