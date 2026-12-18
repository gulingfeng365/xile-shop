// Checkpoint only. Do not wire into a request handler before there is an
// authoritative server-side movement producer (see NPC_ARRIVAL_AUTHORITY.md).
const ident=v=>typeof v==='string'&&v.length>0;
const stamp=v=>Number.isSafeInteger(v)&&v>=0;
const unverified=reason=>({status:'unverified',reason});

export async function checkNpcWorkArrival(shift,readLatestServerMovement){
  if(!shift||![
    shift.worldScope,shift.epochId,shift.npcId,shift.workplaceId,
    shift.workZoneId,shift.assignmentRevision,shift.shiftId,shift.routeRevision
  ].every(ident)||![
    shift.epochMs,shift.startsAt,shift.endsAt,shift.nowMs,shift.maxObservationAgeMs
  ].every(stamp)||shift.maxObservationAgeMs===0)
    return unverified('invalid-context');
  if(!(shift.startsAt<=shift.nowMs&&shift.nowMs<shift.endsAt))
    return unverified('not-current-shift');
  if(typeof readLatestServerMovement!=='function')
    return unverified('no-server-movement-source');

  let current;
  try{
    const {worldScope,epochId,epochMs,npcId}=shift;
    // Query by NPC, not by phase, shift or workplace. Otherwise the reader
    // might fetch an old arrival while hiding a newer departure.
    current=await readLatestServerMovement({worldScope,epochId,epochMs,npcId});
  }catch{return unverified('server-movement-unavailable')}
  if(!current)return unverified('no-server-observation');
  for(const key of ['worldScope','epochId','epochMs','npcId','workplaceId',
    'workZoneId','assignmentRevision','shiftId','routeRevision']){
    if(current[key]!==shift[key])return unverified('observation-scope-mismatch');
  }
  if(current.phase!=='at-workplace')return unverified('not-observed-at-workplace');
  const {arrivedAt,observedAt,sequence}=current;
  if(![arrivedAt,observedAt,sequence].every(stamp)||sequence===0||
     !(shift.startsAt<=arrivedAt&&arrivedAt<=observedAt&&observedAt<=shift.nowMs))
    return unverified('invalid-observation-time');
  if(shift.nowMs-observedAt>shift.maxObservationAgeMs)
    return unverified('stale-server-observation');
  return {status:'arrived',arrivedAt,observedAt,sequence};
}
