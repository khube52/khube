export type Vec = readonly [number, number, number];
export const FACES = ['U','R','F','D','L','B'] as const;
export type Face = typeof FACES[number];
export type Sticker = { readonly p: Vec; readonly n: Vec; readonly color: Face };
export type CubeState = readonly Sticker[];
export const COLORS: Record<Face,string> = {U:'#ffffff',D:'#ffd83d',F:'#00c85f',B:'#2e6bff',R:'#ff4d4f',L:'#ff8a2a'};
const normals: Record<Face,Vec>={U:[0,1,0],D:[0,-1,0],R:[1,0,0],L:[-1,0,0],F:[0,0,1],B:[0,0,-1]};
// Face coordinates are defined as seen from outside the puzzle.
export function position(face:Face,row:number,col:number):Vec {
 const a=col-1,b=1-row;
 switch(face){case 'U':return [a,1,-b];case 'D':return [a,-1,b];case 'F':return [a,b,1];case 'B':return [-a,b,-1];case 'R':return [1,b,-a];case 'L':return [-1,b,a];}
}
export function solved():CubeState {return FACES.flatMap(color=>Array.from({length:9},(_,i)=>({color,p:position(color,Math.floor(i/3),i%3),n:normals[color]})));}
const same=(a:Vec,b:Vec)=>a.every((v,i)=>v===b[i]);
export function faceColor(state:CubeState,face:Face,row:number,col:number):Face {
 const s=state.find(s=>same(s.p,position(face,row,col))&&same(s.n,normals[face]));if(!s)throw Error('Missing sticker');return s.color;
}
export function signature(state:CubeState):string {return FACES.map(f=>Array.from({length:9},(_,i)=>faceColor(state,f,Math.floor(i/3),i%3)).join('')).join('');}
export function isSolved(state:CubeState):boolean {return FACES.every(f=>{const c=faceColor(state,f,1,1);return Array.from({length:9},(_,i)=>faceColor(state,f,Math.floor(i/3),i%3)===c).every(Boolean);});}
const spec:Record<string,readonly [number,readonly number[],number]>={U:[1,[1],-1],D:[1,[-1],1],R:[0,[1],-1],L:[0,[-1],1],F:[2,[1],-1],B:[2,[-1],1],M:[0,[0],1],E:[1,[0],1],S:[2,[0],-1],x:[0,[-1,0,1],-1],y:[1,[-1,0,1],-1],z:[2,[-1,0,1],-1],Rw:[0,[0,1],-1],Lw:[0,[-1,0],1],Uw:[1,[0,1],-1],Dw:[1,[-1,0],1],Fw:[2,[0,1],-1],Bw:[2,[-1,0],1]};
export function normalizeMove(raw:string):string {const m=/^([URFDLB]w?|[urfdlbMESxyz])(2'?|'?)$/.exec(raw.replace(/’/g,"'"));if(!m)throw Error(`Invalid move: ${raw}`);let face=m[1]!;if(/^[urfdlb]$/.test(face))face=face.toUpperCase()+'w';return face+(m[2]==="2'"?'2':m[2]);}
export function parseAlg(text:string):string[]{return text.trim()?text.trim().split(/\s+/).map(normalizeMove):[];}
export function invertMove(raw:string):string {const m=normalizeMove(raw);return m.endsWith('2')?m:m.endsWith("'")?m.slice(0,-1):m+"'";}
export function inverse(moves:readonly string[]):string[]{return [...moves].reverse().map(invertMove);}
function rotate(v:Vec,axis:number,dir:number):Vec {const [x,y,z]=v;switch(axis){case 0:return [x,-dir*z,dir*y];case 1:return [dir*z,y,-dir*x];default:return [-dir*y,dir*x,z];}}
export function moveSpec(raw:string){const m=normalizeMove(raw);const base=m.replace(/[2']$/,'');const [axis,layers,dir]=spec[base]!;return {axis,layers,dir:dir*(m.endsWith("'")?-1:1),turns:m.endsWith('2')?2:1};}
export function applyMove(state:CubeState,raw:string):CubeState {const {axis,layers,dir,turns}=moveSpec(raw);return state.map(s=>{if(!layers.includes(s.p[axis]!))return s;let {p,n}=s;for(let i=0;i<turns;i++){p=rotate(p,axis,dir);n=rotate(n,axis,dir);}return {...s,p,n};});}
export function applyAlg(state:CubeState, moves:readonly string[]):CubeState {return moves.reduce(applyMove,state);}
export function randomTurns(count=25,includeSlices=false):string[]{const result:string[]=[];let lastAxis=-1;for(let i=0;i<count;i++){const candidates=(includeSlices?[...FACES,'M']:FACES).filter(f=>moveSpec(f).axis!==lastAxis);const f=candidates[Math.floor(Math.random()*candidates.length)]!;lastAxis=moveSpec(f).axis;result.push(f+['',"'",'2'][Math.floor(Math.random()*3)]!);}if(includeSlices&&result.length&&!result.some(m=>m.startsWith('M'))){const indices=result.map((m,i)=>moveSpec(m).axis===0?i:-1).filter(i=>i>=0);const i=indices.length?indices[Math.floor(Math.random()*indices.length)]!:Math.floor(Math.random()*result.length);result[i]='M'+result[i]!.slice(1);}return result;}

/** Restore the canonical center orientation after slices, wide moves or rotations. */
const centerKey=(s:CubeState)=>FACES.map(f=>faceColor(s,f,1,1)).join('');
const centerHome=FACES.join('');
let orientations:Map<string,string[]>|undefined;
export function canonicalCenters(state:CubeState):CubeState{
 const key=centerKey(state);if(key===centerHome)return state;
 if(!orientations){orientations=new Map();const queue=[{s:solved(),path:[] as string[]}];for(let i=0;i<queue.length;i++){const {s,path}=queue[i]!;const k=centerKey(s);if(orientations.has(k))continue;orientations.set(k,inverse(path));for(const m of ['x','y','z'])queue.push({s:applyMove(s,m),path:[...path,m]});}}
 const path=orientations.get(key);if(!path)throw Error('Invalid center orientation');return applyAlg(state,path);
}
