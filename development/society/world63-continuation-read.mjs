// Optional owner read annotation. No registry wiring or mutable route.
// The cutover builder intentionally passes no reader, and the flag defaults off.
const gate='verified-owner-continuation-read-v1';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;

export async function readWorld63ContinuationStatus({enabled,reader,ownerId,player,version,epoch,policy}={}){
 if(enabled!==gate||typeof reader!=='function'||policy?.mortality!=='disabled'||
    !id(ownerId)||!id(player?.cid)||!count(player.generation)||player.generation===0||
    !count(version)||!id(epoch?.request_id)||!count(epoch?.world_ms))return null;
 const context=Object.freeze({ownerId,cid:player.cid,generation:player.generation,worldId:'world63',
  epochId:epoch.request_id,epochWorldMs:epoch.world_ms,worldVersion:version});
 try{
  // The injected reader receives identifiers from the existing authoritative
  // actor snapshot, not Request, query parameters, env, DB, or mutable state.
  const receipt=await reader(context);
  if(receipt?.source!==gate||receipt.readOnly!==true||receipt.verified!==true||
     !['waiting','eligible-preview'].includes(receipt.state)||
     !Object.entries(context).every(([k,v])=>receipt[k]===v))return null;
  // Preserve the existing production policy; proof cannot grant an operation.
  return {readOnly:true,canExecute:false,status:'development-paused'};
 }catch{return null}
}
