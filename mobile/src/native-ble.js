import {Capacitor} from '@capacitor/core';
import {BleClient} from '@capacitor-community/bluetooth-le';
import {createNativeBluetooth,scanDevice} from './native-transport.mjs';

// The Android picker lives only in the APK. Scan without a name filter: some GAN
// firmwares advertise the name or service only in subsequent packets.
async function chooseCube(ble){
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','Rechercher un cube Bluetooth');
 dialog.style.cssText='width:min(440px,calc(100vw - 28px));max-height:80dvh;padding:18px;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--ink);overflow:auto';
 dialog.innerHTML='<h2 style="margin:0 0 8px">Cube Bluetooth</h2><p style="font-size:13px;margin:0 0 12px">Tourne une face pour réveiller ton cube. Ferme les autres applications qui lui sont connectées.</p><p data-scan-status role="status" aria-live="polite">Recherche…</p><div data-devices style="display:grid;gap:7px"></div><label style="display:flex;gap:8px;margin:14px 0"><input type="checkbox" data-show-all>Afficher tous les périphériques BLE</label><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="secondary" data-retry hidden>Relancer la recherche</button><button type="button" class="secondary" data-cancel>Annuler</button></div>';
 const status=dialog.querySelector('[data-scan-status]'),list=dialog.querySelector('[data-devices]'),all=dialog.querySelector('[data-show-all]'),retry=dialog.querySelector('[data-retry]');
 document.body.append(dialog);dialog.showModal();
 const found=new Map(),rows=new Map();let timer=0,scanning=false,ended=false,scanGeneration=0,operation=Promise.resolve();
 let resolveChoice,rejectChoice;const choice=new Promise((resolve,reject)=>{resolveChoice=resolve;rejectChoice=reject;});
 const queue=fn=>{operation=operation.then(fn,fn);return operation;};
 const paint=()=>{
  // Keep the same button under a user's finger even when advertisements are frequent.
  let count=0;
  for(const item of found.values()){
   let row=rows.get(item.deviceId);
   if(!row){
    const button=document.createElement('button');button.type='button';button.className='secondary';button.style.cssText='display:flex;justify-content:space-between;align-items:center;text-align:left;gap:10px;padding:12px;min-height:48px';
    const label=document.createElement('span'),signal=document.createElement('small');
    button.append(label,signal);button.onclick=()=>finish(found.get(item.deviceId));list.append(button);
    row={button,label,signal};rows.set(item.deviceId,row);
   }
   const visible=item.gan||all.checked;
   row.button.hidden=!visible;if(visible)count++;
   const title=(item.name||'Périphérique sans nom')+' · '+item.deviceId;
   if(row.label.textContent!==title)row.label.textContent=title;
   const rssi=Number.isFinite(item.rssi)?item.rssi+' dBm':'';
   if(row.signal.textContent!==rssi)row.signal.textContent=rssi;
  }
  const msg=scanning?'Recherche BLE… '+count+' périphérique(s)':count?'Sélectionne ton cube.':'Aucun cube détecté. Réveille-le puis relance la recherche.';
  if(status.textContent!==msg)status.textContent=msg;
 };
 const stop=async()=>{clearTimeout(timer);scanGeneration++;if(scanning){scanning=false;try{await ble.stopLEScan();}catch{}}};
 const finish=(item)=>{if(ended)return;ended=true;dialog.close();dialog.remove();void queue(async()=>{await stop();item?resolveChoice(item):rejectChoice(Error('Recherche annulée'));});};
 const start=()=>queue(async()=>{
  if(ended)return;await stop();found.clear();rows.clear();list.replaceChildren();retry.hidden=true;scanning=true;paint();const gen=++scanGeneration;
  try{
   await ble.requestLEScan({allowDuplicates:true,scanMode:2},result=>{
    if(ended||gen!==scanGeneration)return;
    const next=scanDevice(result,found.get(result.device?.deviceId));if(!next)return;
    found.set(next.deviceId,next);paint();
   });
   if(ended){await stop();return;}
   timer=window.setTimeout(()=>void queue(async()=>{await stop();if(!ended){retry.hidden=false;paint();}}),12000);
  }catch(e){await stop();if(!ended){status.textContent='Échec du scan : '+(e?.message??String(e));retry.hidden=false;}}
 });
 all.onchange=paint;retry.onclick=()=>void start();dialog.querySelector('[data-cancel]').onclick=()=>finish(null);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null);});
 void start();return choice;
}
if(Capacitor.isNativePlatform())window.TracubeBluetooth=createNativeBluetooth(BleClient,{choose:chooseCube,platform:Capacitor.getPlatform()});
