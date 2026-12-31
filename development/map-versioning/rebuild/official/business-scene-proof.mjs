// Isolated candidate only. Internal read capability, not a public endpoint,
// position mutation, old presence adapter, business authorization or receipt.
// Caller must already have authenticated the original World63 account and
// opened its original command. The expected browser receipt can only narrow.
import {sameRecord as same} from '../json-equal.mjs';

const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const nat=n=>Number.isSafeInteger(n)&&n>=0, pos=n=>nat(n)&&n>0;
const nonempty=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const check=v=>{if(!v)throw Error('business position unavailable')};
const epoch=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1`;
// A single current read binds the actual owner, current scene row, parent
// if any, original learner, and original request's absence. No writes.
const read=`SELECT p.revision actorRevision,w.version worldVersion,json_extract(w.body,'$.now') worldMs,
 e.request_id epochId,e.world_ms epochAt,json_extract(p.body,'$.cid') cid,
 coalesce(json_extract(p.body,'$.generation'),1) generation,
 CASE ?4 WHEN 'self' THEN json_extract(p.body,'$.students.self') WHEN 'child' THEN json_extract(p.body,'$.students.child') END student,
 j.revision revision,j.seq seq,j.state_json state,
 base.revision parentRevision,base.seq parentSeq,base.state_json parentState
 FROM society_entities p CROSS JOIN society_world w CROSS JOIN (${epoch}) e
 JOIN world63_map_journeys_v1 j ON j.scope=?2
 LEFT JOIN world63_map_journeys_v1 base ON base.scope=?3
 WHERE p.kind='people' AND p.entity_id=?1 AND w.singleton=1 AND p.revision<=w.version
 AND json_extract(w.body,'$.format')=2
 AND coalesce(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND coalesce(json_extract(p.body,'$.deceased'),0)=0
 AND coalesce(json_extract(p.body,'$.incident.stage'),'')!='dead'
 AND NOT EXISTS(SELECT 1 FROM society_presence WHERE actor=?1 AND coalesce(vehicle,0)<>0)
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=?1 AND request_id=?5)`;
// The original society_guard receipt version is forced invalid if this
// exact current row condition fails. No client SQL, separate transaction,
// staged balance, legacy coordinates, or new table. Only school can use it.
function schoolFence(user,command,observation){
 const {row,key,baseKey}=observation;
 const parent=key===baseKey?'1=1':row.parentState===null?
  'NOT EXISTS(SELECT 1 FROM world63_map_journeys_v1 b WHERE b.scope=?)':
  'EXISTS(SELECT 1 FROM world63_map_journeys_v1 b WHERE b.scope=? AND b.revision=? AND b.seq=? AND b.state_json=?)';
 const parentBind=key===baseKey?[]:row.parentState===null?[baseKey]:[baseKey,row.parentRevision,row.parentSeq,row.parentState];
 return Object.freeze({sql:`EXISTS(SELECT 1 FROM society_world w CROSS JOIN (${epoch}) e
 JOIN society_entities p ON p.kind='people' AND p.entity_id=?
 JOIN world63_map_journeys_v1 j ON j.scope=?
 WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?
 AND e.request_id=? AND e.world_ms=? AND p.revision=? AND json_extract(p.body,'$.cid')=?
 AND coalesce(json_extract(p.body,'$.generation'),1)=?
 AND (CASE ? WHEN 'self' THEN json_extract(p.body,'$.students.self') WHEN 'child' THEN json_extract(p.body,'$.students.child') END) IS ?
 AND coalesce(json_extract(p.body,'$.lifeStatus'),'')!='deceased' AND coalesce(json_extract(p.body,'$.deceased'),0)=0 AND coalesce(json_extract(p.body,'$.incident.stage'),'')!='dead' AND j.revision=? AND j.seq=? AND j.state_json=?
 AND (${parent})
 AND NOT EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND coalesce(vehicle,0)<>0)
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=?))`,
 bind:Object.freeze([user,key,row.worldVersion,row.worldMs,row.epochId,row.epochAt,row.actorRevision,row.cid,row.generation,command.person,row.student,
 row.revision,row.seq,row.state,...parentBind,user,user,command.request])});
}
async function digest(v){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('')}
function classify(a,market){
 check(a&&/^[-a-zA-Z0-9]{8,64}$/.test(a.request));
 if(a.type==='school'&&['attend','practice'].includes(a.op)&&['self','child'].includes(a.person))return {kind:'school',person:a.person};
 if(a.type==='produce'&&['buy','mediate','partner'].includes(a.op)&&nat(a.city)&&market?.towns[a.city]&&nat(a.index)&&market.counters[a.index]&&pos(a.price)&&nonempty(a.item))
  return {kind:'market',person:null};
 throw Error('unsupported business');
}
function subjectMatches(a,b){return a&&b&&['epochId','epochAt','cid','generation'].every(k=>a[k]===b[k])}
function currentClock(owner,ground,readPublicClock,walkingPresenceMs){
 const c=readPublicClock(owner.clock),p=ground.pose;
 check(c?.epoch==='world63-dual-phase-v1'&&!c.paused&&c.worldMs>=owner.subject.epochAt&&
  c.revision===ground.revision&&nat(p.motionMs)&&c.phase>=p.motionMs&&c.phase-p.motionMs<=walkingPresenceMs);
 return c;
}
async function rawMatches(row,owner,checkpoint,baseKey,view){
 check(row&&pos(row.actorRevision)&&pos(row.worldVersion)&&row.worldVersion===owner.worldVersion&&nat(row.worldMs)&&
  subjectMatches(row,owner.subject)&&row.revision===view.pin.revision&&row.seq===owner.version&&row.seq===checkpoint.version&&pos(row.seq));
 const raw=JSON.parse(row.state),parent=raw.parentCheckpoint;
 check(raw.scope===checkpoint.key&&raw.format==='xl-owner-scene-v1'&&same(raw.pin,view.pin)&&!raw.subject);
 if(checkpoint.key!==baseKey){
  const review=view.manifest?.stationReview;
  check(review&&same(parent?.pin,review.parent)&&nat(parent.seq)&&row.seq>parent.seq);
  if(parent.seq){
   check(row.parentRevision===review.parent.revision&&row.parentSeq===parent.seq&&typeof row.parentState==='string'&&await digest(row.parentState)===parent.digest);
   const previous=JSON.parse(row.parentState);
   check(previous.scope===baseKey&&same(previous.pin,review.parent)&&nat(previous.ground?.pose?.seq)&&
    // First child projection merely increments the parent pose sequence.
    // Require a later committed action under THIS map, never migration alone.
    raw.ground.pose.seq>previous.ground.pose.seq+1);
  }else check(row.parentState===null&&parent.digest===null&&raw.ground.pose.seq>=2);
 }else check(parent===undefined&&raw.ground.pose.seq>=2);
 // The initial old-placement projection can reach seq=1. It is never a
 // fresh business visit by itself. Both root/child require actual movement.
 const {parentCheckpoint,...body}=raw;
 const logical={...body,scope:owner.scope,subject:owner.subject};
 if(logical.air)logical.air={...logical.air,scope:owner.scope,subject:owner.subject};
 check(same(logical,checkpoint.record)&&same(logical,owner.record));
 return raw;
}
function originalLocation(kind,command,row,lot,p,schools,market){
 const {spec,source:s}=lot;
 check(spec.kind==='service'&&s&&p.door===lot.id&&p.district===lot.district&&p.level<=spec.levels);
 if(kind==='school'){
  const learner=JSON.parse(row.student??'null'),school=schools[learner?.school];
  check(learner&&!learner.finished&&!learner.graduated&&school&&school.id===lot.id&&
    s.schoolIndex===school.index&&s.schoolStage===school.stage&&s.city===school.city&&spec.use==='education'&&
    p.level===(command.op==='practice'?2:1));
  return {school:school.index,person:command.person};
 }
 const city=command.city;
 check(p.level===1&&lot.id===market?.address(city,10).id&&s.city===city&&s.sector===10&&spec.type==='produce-market-agricultural-service'&&spec.use==='retail');
 return {city,stall:command.index};
}

/** Returns one private, read-only observation or null. No external receipt,
 * no grant, no DB writes. Existing business owner must recheck the witness
 * and add the exact same-row CAS to its original atomic transaction before
 * any future integration. A replay remains the ORIGINAL receipt owner's job.
 */
export function createBusinessSceneReader({view,openActor,activeRelease,contracts}){
 const {lifeScope,requirePin,readPublicClock,createFloorVisit,contains,schools,localDay,walkingPresenceMs,market}=contracts??{};
 // The reviewed packed map already owns the actual pin, clock, life key,
 // school catalogue, and measured floor constructor. Inject those exact
 // functions from that instance; never compile a second map/actor owner.
 check([lifeScope,requirePin,readPublicClock,createFloorVisit,contains,localDay].every(f=>typeof f==='function')&&Array.isArray(schools)&&walkingPresenceMs===18000);
 const pin=Object.freeze({...requirePin(view.pin)});
 check(typeof openActor==='function'&&typeof activeRelease==='function');
 async function observation(env,context,expected,command){
  const business=classify(command,market);
  check(context?.user&&context.action==='pose'&&hash(context.bundleDigest)&&hash(context.releaseDigest)&&
    activeRelease()===context.releaseDigest&&same(context.pin,pin)&&same(view.pin,pin)&&
    hash(expected?.scope)&&nonempty(expected.cid)&&pos(expected.generation)&&same(expected.pin,pin)&&pos(expected.seq)&&nonempty(expected.door)&&pos(expected.level));
  const owner=await openActor(env,context),checkpoint=owner?.parkingCheckpoint?.();
  check(owner?.verified===true&&owner.user===context.user&&owner.bundleDigest===context.bundleDigest&&owner.releaseDigest===context.releaseDigest&&
    same(owner.pin,pin)&&owner.scope===expected.scope&&owner.subject?.cid===expected.cid&&owner.subject.generation===expected.generation&&
    checkpoint&&hash(checkpoint.key)&&checkpoint.scope===owner.scope&&subjectMatches(checkpoint.subject,owner.subject)&&
    same(checkpoint.pin,pin)&&checkpoint.version===owner.version&&!owner.mobility?.occupied&&!owner.mobility?.rights?.vehicle&&
    !owner.mobility?.legacy?.active&&!owner.mobility?.legacy?.unclaimedArrival);
  const record=checkpoint.record,ground=record?.ground,p=ground?.pose;
  check(p?.scene==='indoor'&&same(p.pin,pin)&&p.seq===expected.seq&&nonempty(p.door)&&point(p.point)&&pos(p.level)&&
    expected.door===p.door&&expected.level===p.level&&
    record.transit?.saved===null&&!record.air?.trip&&!record.link?.trip&&!record.metroMeter);
  const clock=currentClock(owner,ground,readPublicClock,walkingPresenceMs),baseKey=await lifeScope(context.user,owner.subject);
  const row=await env.XILE_DB.prepare(read).bind(context.user,checkpoint.key,baseKey,business.person,command.request).first();
  await rawMatches(row,owner,checkpoint,baseKey,view);
  check(clock.worldMs>=row.worldMs&&clock.phase>=p.motionMs);
  const lot=await view.locate(p.door,pin);
  check(lot?.id===p.door&&lot.district===p.district);
  const source=originalLocation(business.kind,command,row,lot,p,schools,market);
  // Reconstruct actual measured room/solid geometry, never convert point to
  // legacy room coordinates or imply proximity to a former numbered stall.
  const visit=createFloorVisit({lot,level:p.level,visibleUnits:[],point:p.point});
  check(visit);
  const {plan}=visit.pose(),rooms=plan.rooms.filter(r=>contains(r.rect,...p.point));
  check(rooms.length<=1);
  const room=rooms[0]??null;
  if(expected.room!==undefined)check(expected.room===(room?.id??null));
  if(business.kind==='market')check(room?.kind==='produce');
  const identity={kind:business.kind,operation:command.op,commandDigest:await digest(JSON.stringify(command)),source,door:p.door,level:p.level,room:room?.id??null,
    seq:p.seq,sceneVersion:owner.version,sourceWorldVersion:owner.worldVersion,scope:owner.scope,subject:owner.subject,pin,
    clockRevision:clock.revision,clockRate:clock.rate,motionMs:p.motionMs,worldMs:row.worldMs,request:command.request};
  return {identity,row,clock,key:checkpoint.key,baseKey};
 }
 async function readCurrent(env,context,expected,command){
  try{
   // Freeze by copy: the original owner supplies, and retains, its command.
   context=structuredClone(context);expected=structuredClone(expected);command=structuredClone(command);
   const first=await observation(env,context,expected,command),second=await observation(env,context,expected,command);
   check(same(first.identity,second.identity)&&same(first.row,second.row)&&second.clock.phase>=first.clock.phase&&
    first.key===second.key&&first.baseKey===second.baseKey&&second.clock.worldMs>=first.clock.worldMs&&activeRelease()===context.releaseDigest&&same(view.pin,pin));
   const school=second.identity.kind==='school';
   // This closure is internal only, never a new bearer receipt. It cannot be
   // replayed across an actor, command, scene step or original committed id.
   // It is deliberately not an atomic authorization for a later write.
   let checked=false;
   const verifyBeforeUse=async()=>{
    if(checked)return false;checked=true;
    try{const q=await observation(env,context,expected,command);
     return same(q.identity,second.identity)&&same(q.row,second.row)&&q.clock.phase>=second.clock.phase&&q.clock.worldMs>=second.clock.worldMs&&
      q.key===second.key&&q.baseKey===second.baseKey&&activeRelease()===context.releaseDigest&&same(view.pin,pin);
    }catch{return false}
   };
   // Only the isolated, same-instance original school command owner can use
   // this in its EXISTING guarded receipt+state batch. The read result itself
   // is never a formal authorization. Market never gets a mutation fence.
   const atomicSchoolFence=async({user,worldVersion,clock,command:original})=>{
    if(!school||user!==context.user||worldVersion!==second.row.worldVersion||!same(command,original))return null;
    const c=readPublicClock(clock);
    if(c?.epoch!=='world63-dual-phase-v1'||c.paused||c.revision!==second.identity.clockRevision||
       c.rate!==second.clock.rate||c.phase>second.clock.phase||
       c.worldMs<second.row.worldMs||c.worldMs>second.clock.worldMs||c.phase<second.identity.motionMs||
       c.phase-second.identity.motionMs>walkingPresenceMs||localDay(c.worldMs)!==localDay(second.clock.worldMs))return null;
    if(!await verifyBeforeUse())return null;
    const q=await observation(env,context,expected,command).catch(()=>null);
    if(!q||q.key!==second.key||q.baseKey!==second.baseKey||!same(q.identity,second.identity)||!same(q.row,second.row)||q.clock.phase<second.clock.phase||
       q.clock.worldMs<second.clock.worldMs||localDay(q.clock.worldMs)!==localDay(c.worldMs)||activeRelease()!==context.releaseDigest||!same(view.pin,pin))return null;
    return schoolFence(context.user,command,second);
   };
   // Do not expose mutable aliases of the witness retained for the final check.
   const published=structuredClone(second.identity);
   Object.freeze(published.source);Object.freeze(published.subject);Object.freeze(published.pin);
   return Object.freeze({...published,observedWorldMs:second.clock.worldMs,observedMotionMs:second.clock.phase,verified:true,sourceKind:'committed-signed-map-scene-v1',
    schoolLocationEquivalent:school,authorizesPurchase:false,authorizesBusinessWrite:false,
    ...(school?{atomicSchoolFence}:{missing:'original-stall-to-measured-counter-binding'}),verifyBeforeUse});
  }catch{return null}
 }
 return Object.freeze({readCurrent});
}
