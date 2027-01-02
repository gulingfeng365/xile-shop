// Exact actual R1260 source-only composer; no network or deployment action.
import{createHash}from'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(v,m)=>{if(!v)throw Error(m)};
export const pins=Object.freeze({
  "source": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
  "candidate": "47a53f2150fd9d1f90d43504e2ae49038de929c35ee51fdfff768921cea582ee",
  "sourceLen": 5813319,
  "candidateLen": 5815432,
  "edits": [
    {
      "start": 2278249,
      "end": 2279906,
      "beforeSHA": "6e1833a3c21fab24eccd5027811679d83bfe782fcd6aa4969933da91ba20d283",
      "afterSHA": "e5537a659843386d46ea1d5013538107cfba6c89242ae7d093f25ccea3670e2f"
    },
    {
      "start": 2376659,
      "end": 2376825,
      "beforeSHA": "04086579e5ce5319b4a91d7b51ff4921d1f505d65c8f92b7380176c16ada9545",
      "afterSHA": "bb745e02006c55c7d7b553ca13e91ad7e7c3e0ce5f0bdd4ed96ab259bac207fb"
    }
  ],
  "inverse": true,
  "otherModules": "unchanged",
  "versionId": "8403e42f-dbdc-4eb3-81d8-2af93ff4113c",
  "deploymentId": "028236cb-d356-42a5-9323-7fffa6493ed9",
  "module": "worker.js"
});
export const edits=Object.freeze([
  {
    "start": 2278249,
    "end": 2279906,
    "before": "function parkingCommit(actor,spot,person,command,rawMotion){\n  if(!['preparePickup','depart','park','startArrivalFoot'].includes(command?.op)||!txt(actor)||!txt(person?.cid)||!N(spot?.seen))return null;\n  const ep=epoch(spot.parkingContext&&{id:spot.parkingContext.epochId,worldMs:spot.parkingContext.epochAt})??epoch(spot.footAuthority&&{id:spot.footAuthority.epochId,worldMs:spot.footAuthority.epochAt});\n  const next=command.op==='park'||command.op==='depart',plan=next&&ep?{epoch:ep,bounds:bound(person.caravan?.vehicleParking?.pose??null,{x:spot.x,y:spot.y,angle:spot.angle})}:null;\n  // Require actual epoch for title transitions and exact observed physical\n  // frame still fresh at commit. No caller coordinates or title reconstructed.\n  if(next&&!plan)return null;\n  let fence={sql:`EXISTS(SELECT 1 FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor\n    JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor WHERE p.actor=? AND p.room=? AND p.x=? AND p.y=? AND p.vehicle=? AND p.seen=?\n    AND json_extract(e.body,'$.cid') IS ? AND json_extract(e.body,'$.generation') IS ?\n    AND json_extract(o.detail,'$.style') IS ? AND json_extract(o.detail,'$.angle') IS ? AND json_extract(o.detail,'$.registeredMotion') IS ?\n    AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN p.seen AND p.seen+5000)`,\n    bind:[actor,spot.room,spot.x,spot.y,spot.vehicle,spot.seen,person.cid,person.generation??null,spot.style??null,spot.angle??null,rawMotion??null]};\n  if(ep)fence=combine(fence,{sql:currentEpoch,bind:[ep.id,ep.worldMs]});\n  if(plan)fence=combine(fence,regionFence(plan.epoch,plan.bounds));\n  return {fence,plan};\n }",
    "after": "function eligibleSamePosePickupPulse(actor,spot,person,command,rawMotion,ep){\n  // A passive newer heartbeat is not a new position, receipt or parking right.\n  // Only the already-pinned original reviewed-map foot for ordinary pickup\n  // preparation may use it. Park/depart/rail transfer remain exact-frame CAS.\n  const proof=spot?.footAuthority,context=spot?.parkingContext,car=person?.caravan,point=proof?.position;\n  return command?.op==='preparePickup'&&spot?.__r1260SamePoseOrdinaryPickup===true&&rawMotion==null&&spot?.room==='street'&&spot.vehicle===0&&spot.allowSeatedAnchor!==true&&\n    Number.isSafeInteger(spot.x)&&Number.isSafeInteger(spot.y)&&N(spot.seen)&&Number.isSafeInteger(spot.seen+5000)&&\n    txt(car?.vehicleInstanceId)&&['parked','stopped'].includes(car?.vehicleParking?.status)&&N(car.vehicleParking.revision)&&car.vehicleParking.revision>0&&\n    txt(person?.cid)&&N(person.generation)&&person.generation>0&&\n    proof?.source==='server-owned-reviewed-map-foot'&&proof.uid===actor&&proof.actorCid===person.cid&&proof.actorGeneration===person.generation&&\n    txt(proof.receiptId)&&/^map-ground:[a-f0-9]{64}$/.test(proof.receiptId)&&N(proof.receiptRevision)&&proof.receiptRevision>0&&proof.room==='street'&&\n    Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)&&Math.hypot(spot.x-point[0],spot.y-point[1])<=8&&\n    !!ep&&proof.epochId===ep.id&&proof.epochAt===ep.worldMs&&context?.epochId===ep.id&&context?.epochAt===ep.worldMs&&\n    context.uid===actor&&context.actorCid===person.cid&&context.actorGeneration===person.generation&&N(context.worldVersion)&&context.worldVersion>0&&context.clockRunning===true&&\n    /^[a-f0-9]{64}$/.test(proof.topologyHash)&&proof.topologyHash===context.topologyHash;\n }\n function parkingCommit(actor,spot,person,command,rawMotion){\n  if(!['preparePickup','depart','park','startArrivalFoot'].includes(command?.op)||!txt(actor)||!txt(person?.cid)||!N(spot?.seen))return null;\n  const ep=epoch(spot.parkingContext&&{id:spot.parkingContext.epochId,worldMs:spot.parkingContext.epochAt})??epoch(spot.footAuthority&&{id:spot.footAuthority.epochId,worldMs:spot.footAuthority.epochAt});\n  const next=command.op==='park'||command.op==='depart',plan=next&&ep?{epoch:ep,bounds:bound(person.caravan?.vehicleParking?.pose??null,{x:spot.x,y:spot.y,angle:spot.angle})}:null;\n  // Require actual epoch for title transitions and exact observed physical\n  // frame still fresh at commit. No caller coordinates or title reconstructed.\n  if(next&&!plan)return null;\n  const samePosePulse=eligibleSamePosePickupPulse(actor,spot,person,command,rawMotion,ep);\n  let fence={sql:`EXISTS(SELECT 1 FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor\n    JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor WHERE p.actor=? AND p.room=? AND p.x=? AND p.y=? AND p.vehicle=? AND p.seen${samePosePulse?'>=':'='}?\n    AND json_extract(e.body,'$.cid') IS ? AND json_extract(e.body,'$.generation') IS ?\n    AND json_extract(o.detail,'$.style') IS ? AND json_extract(o.detail,'$.angle') IS ? AND json_extract(o.detail,'$.registeredMotion') IS ?\n    AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN p.seen AND p.seen+5000${samePosePulse?\" AND typeof(p.seen)='integer' AND CAST(unixepoch('subsec')*1000 AS INTEGER)<=?\":\"\"})`,\n    bind:[actor,spot.room,spot.x,spot.y,spot.vehicle,spot.seen,person.cid,person.generation??null,spot.style??null,spot.angle??null,rawMotion??null,...samePosePulse?[spot.seen+5000]:[]]};\n  if(ep)fence=combine(fence,{sql:currentEpoch,bind:[ep.id,ep.worldMs]});\n  if(plan)fence=combine(fence,regionFence(plan.epoch,plan.bounds));\n  return {fence,plan};\n }"
  },
  {
    "start": 2376659,
    "end": 2376825,
    "before": "if(mapped){S.allowSeatedAnchor=mapped.allowSeatedAnchor===true;S.footAuthority=mapped.proof;S.parkingMap=native.map;S.parkingContext=native;parkingFence=mapped.fence}",
    "after": "if(mapped){S.allowSeatedAnchor=mapped.allowSeatedAnchor===true;S.footAuthority=mapped.proof;S.parkingMap=native.map;S.parkingContext=native;parkingFence=mapped.fence;if(n.op===\"preparePickup\"&&__xlMapPark.ordinarySeatRecoveryAvailable(e,t,me))S.__r1260SamePoseOrdinaryPickup=true}"
  }
].map(Object.freeze));
export const before=edits[0].before,after=edits[0].after;
export function composeR1260PickupHeartbeat(worker){
 check(typeof worker==='string'&&worker.length===pins.sourceLen&&sha(worker)===pins.source,'actual original R1260 worker required');
 let candidate=worker,delta=0,last=-1;const placed=[];
 for(const [i,e]of edits.entries()){
  const pin=pins.edits[i];check(e.start>=last&&e.start===pin.start&&e.end===pin.end&&sha(e.before)===pin.beforeSHA&&sha(e.after)===pin.afterSHA&&worker.slice(e.start,e.end)===e.before&&worker.indexOf(e.before)===e.start&&worker.lastIndexOf(e.before)===e.start,'exact original source interval required');
  const at=e.start+delta;candidate=candidate.slice(0,at)+e.after+candidate.slice(e.end+delta);placed.push({...e,at});delta+=e.after.length-e.before.length;last=e.end;
 }
 let inverse=candidate;for(const e of placed.reverse())inverse=inverse.slice(0,e.at)+e.before+inverse.slice(e.at+e.after.length);
 check(candidate.length===pins.candidateLen&&sha(candidate)===pins.candidate&&inverse===worker,'candidate/inverse mismatch');
 return candidate;
}
