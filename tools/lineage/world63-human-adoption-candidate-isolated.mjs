// Isolated contract proof only. This is not a World63 router, a registrar,
// an asset transfer, a role reservation service or an enable-mortality flag.
import {chooseOwnHumanContinuation} from '../../development/society/world63-lineage-candidate.mjs';

const wait=code=>({status:'waiting',code});
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const tick=x=>Number.isSafeInteger(x)&&x>=0;
const own=new Set(['create-own','select-own']);
export function makeIsolatedHumanContinuation({scope,readOwnAvatar,readAdoptionRegistry,authorityClock}={}){
 if(scope!=='human-lineage-ephemeral-v1'||[readOwnAvatar,readAdoptionRegistry,authorityClock].some(f=>typeof f!=='function'))
  throw new Error('isolated registrar readers required');
 // Only selection is client input; session UID, terminal and prior receipt are server inputs.
 return async ({terminal,authenticatedUid,selection,claim}={})=>{
  const original=chooseOwnHumanContinuation({terminal,authenticatedUid,claim});
  if(original.status!=='waiting'||original.code!=='awaiting-owner-choice')return original;
  if(selection?.confirmed!==true||selection.eventId!==terminal.eventId||selection.currentCid!==terminal.cid||
     !id(selection.nextCid)||selection.nextCid===terminal.cid)return wait('awaiting-owner-choice');
  if(own.has(selection.method)){
   try{
    const avatar=await readOwnAvatar({uid:authenticatedUid,cid:selection.nextCid,eventId:terminal.eventId});
    return chooseOwnHumanContinuation({terminal,authenticatedUid,selection,avatar});
   }catch{return wait('avatar-unavailable')}
  }
  if(selection.method!=='select-unmanaged')return wait('awaiting-owner-choice');
  // These two readers are test-only stand-ins for authoritative current sources.
  // Client confirmation names a CID; it cannot supply custody, status or slot proof.
  try{
   const now=authorityClock(), world=terminal.worldId;
   if(now?.running!==true||now.worldId!==world||!id(world)||!tick(now.worldMs)||now.worldMs<terminal.worldMs)
    return wait('adoption-authority-unavailable');
   const row=await readAdoptionRegistry({worldId:world,cid:selection.nextCid});
   const permit=row?.reservation, latest=authorityClock();
   if(latest?.running!==true||latest.worldId!==world||!tick(latest.worldMs)||latest.worldMs<now.worldMs)
    return wait('adoption-authority-unavailable');
   if(row?.registrar!=='isolated-adoption-register-v1'||row.worldId!==world||row.cid!==selection.nextCid||
      row.kind!=='npc'||row.ownerId!==null||row.controllerUid!==null||row.custody!=='unassigned'||
      row.state!=='available'||row.allowsContinuation!==true||
      permit?.ownerId!==authenticatedUid||permit.eventId!==terminal.eventId||
      permit.fromCid!==terminal.cid||permit.generation!==terminal.generation||
      !tick(permit.until)||permit.until<=latest.worldMs)
    return wait('avatar-unavailable');
   return {status:'candidate',ownerId:authenticatedUid,eventId:terminal.eventId,fromCid:terminal.cid,
    nextCid:row.cid,generation:terminal.generation+1,source:'select-unmanaged'};
  }catch{return wait('adoption-authority-unavailable')}
 };
}
