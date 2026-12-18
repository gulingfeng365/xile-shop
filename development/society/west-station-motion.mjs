import {blockKey,national,streetTop} from '../../site/city2d-grid.js';
import {terminals} from '../../site/city2d-hubs.js';
import {blocker} from '../../site/city2d-geometry.js';
import {dualPhaseV1} from './world-clock-contract.mjs';

const names=['world','epoch','mapRevision','uid','cid','generation'];
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const scopeOf=v=>v&&names.slice(0,-1).every(k=>typeof v[k]==='string'&&v[k].length>0)&&natural(v.generation)
 ?Object.freeze(Object.fromEntries(names.map(k=>[k,v[k]]))):null;
const same=(a,b)=>!!a&&!!b&&names.every(k=>a[k]===b[k]);
const onFoot=(p,scene)=>p?.scene===scene&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const clockOk=v=>v?.protocol===dualPhaseV1&&v.paused===false&&natural(v.motionMs)&&natural(v.revision);
const samePoint=(a,b)=>a?.scene===b.scene&&a.x===b.x&&a.y===b.y;
const inside=(p,x,y,r)=>Math.hypot(p.x-x,p.y-y)<r;
const footSpeed=36,gateRadius=29,localProofRadius=120,tickLimit=100;

// Isolation only. readDoorAnchor and readCoverage must originate in the server's
// own physical state, never the browser presence table. A server caller owns
// current-state persistence/CAS; neither old state nor entry events are made
// authoritative before that caller commits them. The input is only a direction
// or a request to use the nearby door, never a player-specified position.
export function createWestStationMotion({world,readDoorAnchor,readClock,wallClock,readCoverage}){
 const west=national&&terminals.find(t=>t.name==='喜乐西站'&&t.mode==='高铁');
 const expected=west&&blockKey(west.i,west.j);
 const tile=west&&world?.at(west.i*840+1,streetTop(west.j)+1);
 const gate=tile?.key===expected&&'metro-'+expected;
 const marker=gate&&tile.stops?.[gate],scene=gate&&gate+':1';
 const hasDoor=Array.isArray(marker)&&marker[2]===west?.name&&marker.slice(0,2).every(Number.isFinite);
 const entry={scene,x:420,y:470};
 const legal=p=>onFoot(p,'street')&&inside(p,marker[0],marker[1],localProofRadius)&&world.at(p.x,p.y)&&!blocker('street',p.x,p.y,world,true);
 const staticStep=(from,to)=>{
  if(!legal(from)||!legal(to))return false;
  const dx=to.x-from.x,dy=to.y-from.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/1.5));
  for(let i=1;i<n;i++)if(!legal({scene:'street',x:from.x+dx*i/n,y:from.y+dy*i/n}))return false;
  return true;
 };
 return Object.freeze({
  async start(actor){
   const scope=scopeOf(actor),clock=readClock();
   if(!scope||!hasDoor||!clockOk(clock))return null;
   const anchor=await readDoorAnchor(scope);
   if(!same(scope,anchor?.scope)||anchor.gate!==gate||anchor.source!=='committed-server-footpoint-v1'||
      anchor.revision!==clock.revision||!natural(anchor.sequence)||!natural(anchor.motionMs)||
      anchor.motionMs>clock.motionMs||clock.motionMs-anchor.motionMs>tickLimit||!legal(anchor.position))return null;
   const {x,y}=anchor.position;
   return {scope,gate,sequence:anchor.sequence,revision:clock.revision,motionMs:clock.motionMs,position:{scene:'street',x,y}};
  },
  async step(actor,state,command){
   const scope=scopeOf(actor),clock=readClock();
   if(!scope||!hasDoor||!same(scope,state?.scope)||state.gate!==gate||!legal(state.position)||
      !clockOk(clock)||clock.revision!==state.revision||!natural(state.sequence)||!natural(state.sequence+1))return null;
   const elapsed=clock.motionMs-state.motionMs;
   if(!natural(state.motionMs)||!natural(elapsed)||elapsed===0||elapsed>tickLimit)return null;
   const next={...state,motionMs:clock.motionMs,sequence:state.sequence+1};
   const stay=()=>({next,event:null});
   const from=state.position;
   let to,op=command?.op;
   if(op==='enter'&&Object.keys(command).length===1){
    if(!inside(from,marker[0],marker[1],gateRadius)||!onFoot(entry,scene)||blocker(scene,entry.x,entry.y,null,true))return stay();
    to=entry;
   }else if(op==='walk'&&Object.keys(command).length===3&&[-1,0,1].includes(command.dx)&&[-1,0,1].includes(command.dy)){
    const length=Math.hypot(command.dx,command.dy);
    if(length===0)return stay();
    const d=footSpeed*elapsed/1000/length;
    to={scene:'street',x:from.x+command.dx*d,y:from.y+command.dy*d};
    if(!staticStep(from,to))return stay();
   }else return null;
   const query={scope,gate,from,to,fromMotion:state.motionMs,untilMotion:next.motionMs,revision:clock.revision};
   const proof=await readCoverage(query);
   if(!same(scope,proof?.scope)||proof.gate!==gate||proof.source!=='committed-physical-sweep-v1'||
      proof.complete!==true||proof.clear!==true||!samePoint(proof.from,from)||!samePoint(proof.to,to)||proof.fromMotion!==query.fromMotion||
      proof.untilMotion!==query.untilMotion||proof.revision!==query.revision)return stay();
   const at=wallClock(),current=readClock();
   if(!natural(at)||!clockOk(current)||current.revision!==clock.revision||current.motionMs!==clock.motionMs)return null;
   next.position={...to};
   return {next,event:op==='enter'?{...scope,gate,from:{...from},to:{...to},mode:'foot',op,at,sequence:next.sequence}:null};
  }
 });
}
