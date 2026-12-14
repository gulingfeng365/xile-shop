
import {prepareV3FrozenTimeline,publicV3Progress} from './c38-v3-live-progress.mjs';
import {stationIdsV3,ONLINE_V3} from './official-national-station-v3.mjs';
const ids=stationIdsV3(), set=new Set(ids);
const need=(ok,m)=>{if(!ok)throw Error('v3-turnout-service:'+m);};
// Internal workflow orchestration. All authorities below are verified adapters;
// these methods are never directly forwarded from browser input.
export function createV3TurnoutService({coordinator,official,rowStore,authorityClock}={}){
 need(coordinator?.openPart&&coordinator?.preparePrivateStation&&official?.readPreparation&&official?.readPublished&&official?.readClosure&&
  official?.visitSignedPart&&official?.certifyClosedStation&&rowStore?.putForecast&&rowStore?.readForecast&&rowStore?.allForecasts&&rowStore?.putTimeline&&
  rowStore?.timeline&&rowStore?.cutoff&&rowStore?.putCutoff&&rowStore?.publishStation&&rowStore?.publishedStations&&typeof authorityClock==='function','installed private workflow bindings required');
 function pin(e,what){
  need(e?.verified===true&&typeof e.id==='string'&&e.kind==='referendum'&&e.clock==='wall'&&
   Number.isSafeInteger(e.opensAt)&&Number.isSafeInteger(e.closesAt)&&e.closesAt>e.opensAt&&
   typeof e.planDigest==='string'&&typeof e.npcManifest==='string'&&e.phase===what,'wrong official phase');
  return e;
 }
 async function preparePart(id,part){
  const e=await official.readPreparation(id);
  need(e?.verified===true&&['prepared-unopened','published-open'].includes(e.phase)&&e.id===id&&await authorityClock()<e.closesAt,'expired or unsigned preparation');
  const q=await coordinator.openPart(id,part);
  const proof=await official.visitSignedPart(e,part,(row,station)=>q.visit(row,station));
  need(proof?.verified===true&&proof.part===part&&proof.id===id&&proof.planDigest===e.planDigest,'mismatched eligible membership');
  return q.commit(proof);
 }
 async function prepareStation(id,station){
  need(set.has(station),'not a physical station');
  const x=await coordinator.preparePrivateStation(id,station);
  if(!x)return {status:'waiting-for-verified-roster'};
  await rowStore.putForecast(x);
  return {station,status:'private-forecast-ready'};
 }
 async function sealAttendance(id){
  const ctx=await official.readPreparation(id);
  need(ctx?.verified===true&&['prepared-unopened','published-open'].includes(ctx.phase)&&await authorityClock()<ctx.closesAt,'late or unsigned attendance');
  const forecasts=await rowStore.allForecasts(ctx);
  if(forecasts.length!==ids.length)return {status:'awaiting-stations',ready:forecasts.length};
  const timeline=prepareV3FrozenTimeline(ctx,forecasts);
  await rowStore.putTimeline(ctx,timeline);
  return {status:'attendance-ready',stations:ids.length};
 }
 async function lockCutoff(id){
  const e=pin(await official.readClosure(id),'closed-sealed');
  need(await authorityClock()>=e.closesAt&&Number.isSafeInteger(e.playerCast)&&e.playerCast>=0&&e.playerCast<=e.registeredPlayers,'unverified online closure');
  const timeline=await rowStore.timeline(e);
  if(!timeline)return {status:'attendance-not-yet-verified'};
  await rowStore.putCutoff(e,{cast:timeline.npcFinal+e.playerCast,closureRoot:e.closureRoot});
  return {status:'attendance-locked'};
 }
 async function countAndPublish(id,station){
  need(set.has(station)||station===ONLINE_V3,'unknown station');
  const e=pin(await official.readClosure(id),'closed-sealed'),at=await authorityClock();
  need(at>=e.closesAt,'cannot count before closure');
  const frozen=station===ONLINE_V3?null:await rowStore.readForecast(e,station);
  if(station!==ONLINE_V3&&!frozen)return {status:'awaiting-verified-physical-receipt'};
  const proof=await official.certifyClosedStation(e,station,frozen);
  need(proof?.verified===true&&proof.id===id&&proof.station===station&&proof.planDigest===e.planDigest&&proof.closureRoot===e.closureRoot,
   'station proof not approved');
  // Commit immediately after this station’s proof, no presentation pacing.
  await rowStore.publishStation(e,{...proof,at});
  return {station,status:'published'};
 }
 async function publicStatus(id){
  const now=await authorityClock(),e=await official.readPublished(id);
  need(e?.verified===true&&e.id===id&&typeof e.id==='string'&&e.kind==='referendum'&&e.clock==='wall','unverified or private contest');
  const [timeline,locked,previous]=await Promise.all([rowStore.timeline(e),rowStore.cutoff(e),now>=e.closesAt?rowStore.publishedStations(e):null]);
  return publicV3Progress({plan:e,now,verifiedTimeline:timeline,livePlayerCast:e.playerCast,cutoffCast:locked?.cast,certifiedStations:previous});
 }
 return {preparePart,prepareStation,sealAttendance,lockCutoff,countAndPublish,publicStatus};
}
