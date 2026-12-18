// Unit-test prototype only. No imports or production caller.
// All readers and the enable flag MUST be supplied by the trusted server;
// none may be derived from request parameters or client-authored data.
const knownEpochs=new Set(['national-initial-world.formal.v1','national-initial-world.formal.v2']);
const token=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(v);
const ms=v=>Number.isSafeInteger(v)&&v>=0&&v<=253402271999999;
const validEpoch=e=>e&&knownEpochs.has(e.request_id)&&e.command==='initial-national-world'&&ms(e.world_ms);

// In a real adapter, readAuthority returns epoch evidence and the event
// from the same trusted snapshot. It must independently prove that the
// requested world scope and epoch are CURRENT; the v1/v2 reader alone
// cannot establish this after an unknown rebuild.
export async function readPublishedRailRun(runId,{enabled=false,readAuthority}={}){
 if(enabled!==true||!token(runId)||typeof readAuthority!=='function')return null;
 try{
  const snapshot=await readAuthority(runId);
  if(snapshot?.currentEpochVerified!==true||!token(snapshot.worldScope)||!validEpoch(snapshot.epoch))return null;
  const {epoch,event,worldScope}=snapshot;
  if(!event||event.runId!==runId||event.worldScope!==worldScope||event.epochId!==epoch.request_id||
     event.epochMs!==epoch.world_ms||!token(event.scheduleRevision)||!token(event.lineId)||
     !token(event.fromStationId)||!token(event.toStationId)||event.fromStationId===event.toStationId||
     !['forward','reverse'].includes(event.direction)||!ms(event.plannedDepartureMs)||
     event.timeDomain!=='world-calendar-ms'||!['scheduled','cancelled'].includes(event.state))return null;
  // Always project explicit fields. Never expose storage records or fields
  // unrelated to the published schedule.
  const {scheduleRevision,lineId,fromStationId,toStationId,direction,plannedDepartureMs,timeDomain,state}=event;
  return {worldScope,epochId:epoch.request_id,epochMs:epoch.world_ms,runId,scheduleRevision,
   lineId,fromStationId,toStationId,direction,plannedDepartureMs,timeDomain,state};
 }catch{return null}
}
