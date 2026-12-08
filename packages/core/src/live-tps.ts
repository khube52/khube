/** Rolling observed turn rate, independent of solve timing and persistence. */
export class LiveTps {
 private samples:{at:number;recovered:boolean}[]=[];
 constructor(readonly windowMs=2000){}
 reset(){this.samples=[];}
 record(at:number,recovered=false){if(!Number.isFinite(at))return;this.samples.push({at,recovered});if(this.samples.length>512)this.samples=this.samples.slice(-512);}
 read(now:number){this.samples=this.samples.filter(s=>s.at>now-this.windowMs&&s.at<=now);return {rate:this.samples.length*1000/this.windowMs,estimated:this.samples.some(s=>s.recovered)};}
}
