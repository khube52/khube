import {applyMove, solved, normalizeMove, type CubeState} from '../../core/src/cube.js';
export type Quaternion=readonly [number,number,number,number];
export type CubeEvent={type:'MOVE';move:string;at:number}|{type:'STATE';state:CubeState}|{type:'GYROSCOPE';quaternion:Quaternion}|{type:'DISCONNECTED'};
export interface SmartCubeAdapter {connect():Promise<void>;disconnect():Promise<void>;getState():CubeState;subscribe(listener:(event:CubeEvent)=>void):()=>void;readonly capabilities:{gyroscope:boolean;deviceClock:boolean};}
export class VirtualCube implements SmartCubeAdapter {
 private state=solved();private listeners=new Set<(e:CubeEvent)=>void>();readonly capabilities={gyroscope:true,deviceClock:false};
 async connect(){this.emit({type:'STATE',state:this.state});}async disconnect(){this.emit({type:'DISCONNECTED'});}
 getState(){return this.state;}setState(state:CubeState){this.state=state;this.emit({type:'STATE',state});}
 subscribe(listener:(event:CubeEvent)=>void){this.listeners.add(listener);return ()=>{this.listeners.delete(listener);};}
 private emit(event:CubeEvent){for(const listener of this.listeners)listener(event);}
 turn(raw:string,at=performance.now()){const move=normalizeMove(raw);this.state=applyMove(this.state,move);this.emit({type:'MOVE',move,at});}
 orientation(quaternion:Quaternion){this.emit({type:'GYROSCOPE',quaternion});}
}
