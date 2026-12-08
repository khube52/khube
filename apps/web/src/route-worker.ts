import {routeBetweenKeys} from '../../../packages/core/src/route-solver.js';
// Module worker: table generation and search never block the UI thread.
self.addEventListener('message',(event:MessageEvent<{id:number;current:string;target:string}>)=>{const {id,current,target}=event.data;try{self.postMessage({id,path:routeBetweenKeys(current,target)});}catch(e){self.postMessage({id,error:String(e)});}});
