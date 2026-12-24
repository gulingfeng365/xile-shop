import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {national} from '../../site/city2d-grid.js';

// Isolated proposal only. The eventual server placement transaction must
// read the creation receipt itself, enforce unique CID+epoch and check CAS.
// Neither this record nor the public spawn proves a stop visit or boarding.
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(s);
const natural=n=>Number.isSafeInteger(n)&&n>=0;

export function proposeInitialStreetAnchor({creation,actor,world,topologyVersion,clock}={}){
 if(!national||typeof world?.at!=='function'||!token(topologyVersion)||
   clock?.paused!==false||clock.rate!==50||!natural(clock.worldMs)||!natural(clock.revision))return null;
 if(!token(actor?.cid)||actor.generation!==1||!token(actor.worldEpoch)||actor.anchor!=null||
   creation?.source!=='verified-initial-character-creation'||!token(creation.receiptId)||
   creation.cid!==actor.cid||creation.generation!==actor.generation||creation.worldEpoch!==actor.worldEpoch||
   creation.topologyVersion!==topologyVersion||creation.worldMs!==clock.worldMs||creation.clockRevision!==clock.revision)
  return null;
 // Exactly the current map's starting sidewalk, not a supplied coordinate,
 // private title, room, stop, browser save, or owner-specific test shortcut.
 const [x,y]=streetStops.home;
 if(blocker('street',x,y,world,true))return null;
 return Object.freeze({source:'initial-street-placement',fromReceipt:creation.receiptId,cid:actor.cid,
  generation:actor.generation,worldEpoch:actor.worldEpoch,topologyVersion,worldMs:clock.worldMs,
  clockRevision:clock.revision,sequence:0,room:'street',x,y});
}
