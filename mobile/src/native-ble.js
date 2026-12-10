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
 const found=new Map();let timer=0,scanning=false,ended=false,scanGeneration=0,operation=Promise.resolve();
 let resolveChoice,rejectChoice;const choice=new Promise((resolve,reject)=>{resolveChoice=resolve;rejectChoice=reject;});
 const queue=fn=>{operation=operation.then(fn,fn);return operation;};
 const paint=()=>{
  const results=[...found.values()].filter(x=>x.gan||all.checked).sort((a,b)=>Number(b.gan)-Number(a.gan)||(b.rssi??-999)-(a.rssi??-999));
  list.replaceChildren();
  for(const item of results){
   const button=document.createElement('button');button.type='button';button.className='secondary';button.style.cssText='display:flex;justify-content:space-between;align-items:center;text-align:left;gap:10px;padding:12px;min-height:48px';
   const label=document.createElement('span');label.textContent=(item.name||'Périphérique sans nom')+' · '+item.deviceId;
   const signal=document.createElement('small');signal.textContent=Number.isFinite(item.rssi)?item.rssi+' dBm':'';
   button.append(label,signal);button.onclick=()=>finish(item);list.append(button);
  }
  if(scanning)status.textContent='Recherche BLE… '+results.length+' périphérique(s)';
  else status.textContent=results.length?'Sélectionne ton cube.':'Aucun cube détecté. Réveille-le puis relance la recherche.';
 };
 const stop=async()=>{clearTimeout(timer);scanGeneration++;if(scanning){scanning=false;try{await ble.stopLEScan();}catch{}}};
 const finish=(item)=>{if(ended)return;ended=true;dialog.close();dialog.remove();void queue(async()=>{await stop();item?resolveChoice(item):rejectChoice(Error('Recherche annulée'));});};
 const start=()=>queue(async()=>{
  if(ended)return;await stop();found.clear();retry.hidden=true;scanning=true;paint();const gen=++scanGeneration;
  try{
   await ble.requestLEScan({allowDuplicates:true,scanMode:2},result=>{
    if(ended||gen!==scanGeneration)return;
    const next=scanDevice(result);if(!next)return;
    const prior=found.get(next.deviceId);
    found.set(next.deviceId,{...next,name:next.name||prior?.name||'',gan:next.gan||!!prior?.gan,address:next.address||prior?.address});paint();
   });
   if(ended){await stop();return;}
   timer=window.setTimeout(()=>void queue(async()=>{await stop();if(!ended){retry.hidden=false;paint();}}),12000);
  }catch(e){await stop();if(!ended){status.textContent='Échec du scan : '+(e?.message??String(e));retry.hidden=false;}}
 });
 all.onchange=paint;retry.onclick=()=>void start();dialog.querySelector('[data-cancel]').onclick=()=>finish(null);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null);});
 void start();return choice;
}
if(Capacitor.isNativePlatform())window.TracubeBluetooth=createNativeBluetooth(BleClient,{choose:chooseCube,platform:Capacitor.getPlatform()});
