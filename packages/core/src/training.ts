import {applyAlg, inverse, signature, solved, type CubeState} from './cube.js';
import {PhysicalSolve} from './physical.js';
import {caseGoalReached,type AlgCase} from './cfop.js';
import type {TimedMove} from './timer.js';
export type TrainingSource='gan'|'virtual'|'manual';
export type TrainingAttempt={id:string;caseId:string;algorithm:string;date:string;timeMs:number|null;reactionMs:number|null;moves:TimedMove[];success:boolean;source:TrainingSource;verified:boolean;timeEstimated?:true;setup:string[]};
export type CasePreference={status:'new'|'learning'|'mastered';preferred:string;custom:string[]};
export type TrainingData={attempts:TrainingAttempt[];preferences:Record<string,CasePreference>};
export const emptyTraining=():TrainingData=>({attempts:[],preferences:{}});
export function trainingStats(attempts:readonly TrainingAttempt[]){const times=attempts.filter(a=>a.success&&a.timeMs!==null&&!a.timeEstimated).map(a=>a.timeMs!);const avg=(n:number)=>{if(times.length<n)return null;const t=times.slice(-n).sort((a,b)=>a-b).slice(1,-1);return t.reduce((a,b)=>a+b,0)/t.length;};return {count:attempts.length,success:attempts.filter(a=>a.success).length,best:times.length?Math.min(...times):null,ao5:avg(5),ao12:avg(12),rate:attempts.length?attempts.filter(a=>a.success).length/attempts.length:null};}
export function chooseCase(cases:readonly AlgCase[],attempts:readonly TrainingAttempt[],weighted:boolean,random=Math.random):AlgCase{if(!cases.length)throw Error('Empty case pool');const weights=cases.map(c=>{if(!weighted)return 1;const a=attempts.filter(t=>t.caseId===c.id).slice(-10);const times=a.filter(t=>t.success&&t.timeMs!==null&&!t.timeEstimated).map(t=>t.timeMs!);return 1+a.filter(t=>!t.success).length*2+(times.length?Math.min(15,times.reduce((x,y)=>x+y,0)/times.length/1000):5);});let pick=random()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<cases.length;i++){pick-=weights[i]!;if(pick<0)return cases[i]!;}return cases.at(-1)!;}
export class TrainingRun {
 readonly physical:PhysicalSolve;readyAt:number|null=null;reactionMs:number|null=null;state:CubeState;source:TrainingSource;manualStart:number|null=null;manualEnd:number|null=null;recorded=false;
 constructor(readonly item:AlgCase,source:TrainingSource,current:CubeState|null,readonly setup:readonly string[]=item.setup){this.source=source;this.physical=new PhysicalSolve(s=>caseGoalReached(s,item),source==='gan');this.state=current??solved();this.physical.begin(setup,source==='gan'?current:null);if(source!=='gan'){this.state=applyAlg(solved(),setup);this.physical.recoverSetup();this.physical.sync(this.state);}}
 resetFrom(origin:CubeState,path:string[]){this.state=origin;this.physical.begin(path,origin,origin);}
 markReady(now:number){if(this.physical.phase==='ready'&&this.readyAt===null)this.readyAt=now;}
 sync(s:CubeState,now:number){this.state=s;this.physical.sync(s);this.markReady(now);}
 turn(move:string,s:CubeState,device:number|null,now:number){this.state=s;const before=this.physical.phase;if(before==='ready'&&device!==null)this.reactionMs=this.readyAt===null?null:Math.max(0,Math.round(now-this.readyAt));if(device===null)this.physical.recoveredMove(move,s,now);else this.physical.move(move,s,device,now);this.markReady(now);if(this.source==='virtual'&&this.physical.phase==='confirming')this.physical.sync(s);}
 virtualTurn(move:string,now:number){this.turn(move,applyAlg(this.state,[move]),Math.round(now)>>>0,now);}
 manualToggle(now:number){if(this.manualStart===null){this.manualStart=now;this.reactionMs=this.readyAt===null?null:Math.round(now-this.readyAt);this.physical.phase='running';}else if(this.manualEnd===null){this.manualEnd=now;this.physical.timeMs=Math.max(0,Math.round(now-this.manualStart));this.physical.phase='finished';}}
 elapsed(now:number){if(this.source==='manual'&&this.manualStart!==null)return Math.max(0,(this.manualEnd??now)-this.manualStart);return this.physical.elapsed(now);}
 /** An exact reset path is available after a verified run, even when OLL/F2L leaves the last layer unsolved. */
 resetPath(){if(this.physical.phase!=='finished'||this.source==='manual')return null;const path=inverse(this.physical.moves.map(m=>m.move));return signature(applyAlg(this.state,path))===signature(applyAlg(solved(),this.setup))?path:null;}
}
