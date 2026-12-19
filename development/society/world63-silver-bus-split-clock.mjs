// #29 isolated server input adapter; no HTTP, custody, seats or writes.
// The approved operator must inject one authoritative atomic clock/state/map
// read. Public client snapshots and the browser's extrapolated phase are not.
import {instruction,installation} from '../../site/city2d-junction.js';
import {signalPhase} from '../../site/city2d-streets.js';

export function readPinnedJunctionRule({clock,frameRevision,tile,axis,direction,orders,assemblies}={}){
 const natural=n=>Number.isSafeInteger(n)&&n>=0;
 if(clock?.protocol!=='world63-dual-phase-v1'||clock.paused!==false||clock.rate!==1.5||
    !natural(clock.worldMs)||!natural(clock.motionMs)||!natural(clock.revision)||!natural(frameRevision)||
    !Array.isArray(orders)||!Array.isArray(assemblies)||![0,1].includes(axis)||
    ![1,-1].includes(direction))return null;
 const node=installation(tile);
 if(!node?.signal)return null;
 // Old instruction uses one parameter for two clocks. Only its already
 // known explicit override is authoritative in the persisted world era.
 const controlled=instruction(node,clock.worldMs,orders,assemblies);
 const lights=controlled.mode==='自动'?signalPhase(clock.motionMs):controlled.lights;
 return {frameRevision,revision:clock.revision,worldMs:clock.worldMs,motionMs:clock.motionMs,
   junction:node.key,axis,direction,stopLine:(axis?node.y:node.x)-direction*node.bars[axis],
   mode:controlled.mode,phase:lights[axis]};
}
