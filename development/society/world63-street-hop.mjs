import {blocker} from '../../site/city2d-geometry.js';
import {national} from '../../site/city2d-grid.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

const directions=Object.freeze({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]});
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(s);
// A half-metre cardinal edge. Default scene walking is roughly 36 units
// per real second at 50x; only one fixed step can consume any interval.
const units=12,slowest=17_000,latest=120_000;

// Pure candidate. The caller must read both actor and accepted placement
// from trusted stores (never infer one from browser presence or storage).
// No clock sample, stored state, title, seat, ledger, or registration changes.
export function planWorld63StreetHop({actor,accepted,step,world,topologyVersion,clock}={}){
 if(!national||!accepted||!token(actor?.cid)||!token(actor.worldEpoch)||!token(topologyVersion)||typeof world?.at!=='function'||
   !natural(actor.generation)||actor.generation===0||accepted.cid!==actor.cid||accepted.worldEpoch!==actor.worldEpoch||
   accepted.generation!==actor.generation||accepted.topologyVersion!==topologyVersion||accepted.room!=='street'||
   !natural(accepted.sequence)||!natural(accepted.worldMs)||!natural(accepted.x)||!natural(accepted.y)||
   !natural(accepted.clockRevision)||!['initial-street-placement','street-hop'].includes(accepted.source))return null;
 const dual=clock?.protocol==="world63-dual-phase-v1";
 if(clock?.paused!==false||clock.revision!==accepted.clockRevision||!natural(clock.worldMs)||clock.worldMs<accepted.worldMs)return null;
 if(dual){
  if(![1.5,50].includes(clock.rate)||!natural(accepted.motionMs)||!natural(clock.motionMs)||clock.motionMs-accepted.motionMs<340)return null;
 }else if(accepted.motionMs!=null||clock.rate!==50||
   !natural(clock.worldMs)||clock.worldMs-accepted.worldMs<slowest||clock.worldMs-accepted.worldMs>latest)return null;
 if(!step||Object.keys(step).length!==2||!Object.hasOwn(step,'sequence')||!Object.hasOwn(step,'direction')||
   !natural(step.sequence)||step.sequence!==accepted.sequence+1||!Object.hasOwn(directions,step.direction))return null;
 const [dx,dy]=directions[step.direction];
 for(let i=0;i<=units;i++){
  const x=accepted.x+dx*i,y=accepted.y+dy*i;
  const tile=world.at(x,y);
  // Static authority only. A lake, an unsigned crossing or a tunnel is not
  // a foot edge. Collision/traffic authority is not created by this plan.
  if(!tile||tile.lake||tile.network?.tunnel||blocker('street',x,y,world,true)||
    pedestrianRoadPlace(tile,x,y)==='road')return null;
 }
 const expected=Object.freeze({...accepted});
 const next=Object.freeze({...expected,source:'street-hop',x:expected.x+dx*units,y:expected.y+dy*units,
  sequence:step.sequence,worldMs:clock.worldMs,...(dual?{motionMs:clock.motionMs}:{})});
 return Object.freeze({expected,next});
}
