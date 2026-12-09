export type TimerState='idle'|'ready'|'running'|'finished'|'interrupted';
export type TimedMove={move:string;tMs:number;estimated?:true};
export class Timer {
 state:TimerState='idle'; startAt=0; endAt=0; moves:TimedMove[]=[];
 arm(){if(this.state==='running')throw Error('Timer running');this.state='ready';this.moves=[];this.startAt=0;this.endAt=0;}
 start(now:number){if(this.state!=='ready')return false;this.startAt=now;this.state='running';return true;}
 record(move:string,now:number){if(this.state==='running')this.moves.push({move,tMs:Math.max(0,Math.round(now-this.startAt))});}
 stop(now:number){if(this.state!=='running')return false;this.endAt=Math.max(now,this.startAt);this.state='finished';return true;}
 interrupt(){if(this.state==='running')this.state='interrupted';}
 elapsed(now:number){return this.state==='running'?Math.max(0,now-this.startAt):this.state==='finished'?this.endAt-this.startAt:0;}
}
export type Penalty='none'|'+2'|'DNF';
export type Solve={id:string;sessionId:string;date:string;timeMs:number;penalty:Penalty;scramble:string;scrambleKind:'random-state'|'random-turns';moves:TimedMove[];source:'manual'|'virtual'|'gan';timeSource?:'device'|'browser';};
export const effective=(s:Pick<Solve,'timeMs'|'penalty'>)=>s.penalty==='DNF'?Infinity:s.timeMs+(s.penalty==='+2'?2000:0);
export function average(solves:readonly Solve[],n:number,trim= n>=5?Math.ceil(n*.05):0):number|null {if(solves.length<n)return null;const a=solves.slice(-n).map(effective).sort((a,b)=>a-b).slice(trim,n-trim);return a.reduce((x,y)=>x+y,0)/a.length;}
export function formatTime(ms:number|null):string {if(ms===null)return '—';if(!Number.isFinite(ms))return 'DNF';const cs=Math.floor(Math.max(0,ms)/10);const sec=Math.floor(cs/100);const rest=(cs%100).toString().padStart(2,'0');return sec>=60?`${Math.floor(sec/60)}:${(sec%60).toString().padStart(2,'0')}.${rest}`:`${sec}.${rest}`;}
/** Best completed rolling window in the provided chronological history. */
export function personalBest(solves:readonly Solve[],n:number):number|null {
 let best=Infinity;for(let i=n;i<=solves.length;i++){const a=average(solves.slice(i-n,i),n);if(a!==null&&a<best)best=a;}return Number.isFinite(best)?best:null;
}
/** Average rate since the timer started; no misleading value for manual timing. */
export function turnsPerSecond(moves:number,elapsedMs:number):number|null{return moves>0&&elapsedMs>0?moves*1000/elapsedMs:null;}

/** Strict improvement over the global single PB, measured in stored milliseconds. */
export function singleImprovement(history:readonly Pick<Solve,'timeMs'|'penalty'>[],candidate:Pick<Solve,'timeMs'|'penalty'>):number|null {
 let previous=Infinity;for(const solve of history)previous=Math.min(previous,effective(solve));
 const next=effective(candidate);return Number.isFinite(previous)&&Number.isFinite(next)&&next<previous?previous-next:null;
}

/** WCA-style inspection, measured with the same monotonic clock as the timer. */
export class Inspection {
 private started:number|null=null;
 get active(){return this.started!==null;}
 begin(now:number){this.started=now;}
 clear(){this.started=null;}
 elapsed(now:number){return this.started===null?0:Math.max(0,now-this.started);}
 penalty(now:number):Penalty{if(!this.active)return 'none';const ms=this.elapsed(now);return ms>=17000?'DNF':ms>=15000?'+2':'none';}
 display(now:number){const p=this.penalty(now);return p==='none'?String(Math.max(0,Math.ceil((15000-this.elapsed(now))/1000))):p;}
 consume(now:number){const p=this.penalty(now);this.clear();return p;}
}

export function sessionMoments(solves:readonly Pick<Solve,'timeMs'|'penalty'>[]){const times=solves.map(effective).filter(Number.isFinite);if(!times.length)return {mean:null,sd:null};const mean=times.reduce((a,b)=>a+b,0)/times.length;return {mean,sd:Math.sqrt(times.reduce((sum,t)=>sum+(t-mean)**2,0)/times.length)};}
