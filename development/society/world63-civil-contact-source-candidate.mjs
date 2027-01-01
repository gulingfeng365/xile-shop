// Candidate INTERNAL bridge between the existing signed ordinary-foot owner,
// registered-vehicle movement owner, and original society receipt CAS. No new
// HTTP route, permission, identity, model-materialization or database table.
// Production must provide the same synchronized authoritative motion frame
// to the two original owners. Neither client hit reports nor proximity alone
// can invoke this capability. The caller retains original owner admission.
import {registeredParkingMotion,parkingMotionKey} from './world63-vehicle-parking.mjs';
import {sameRecord as eq} from '../map-versioning/rebuild/json-equal.mjs';
import {civilContactOwnerCandidateAuthority,prepareCivilContactOwnerCandidate} from './world63-civil-contact-owner-candidate.mjs';
import {fleet,specialPermit} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {createStreetImpactContinuity,impactDamage,IMPACT_COOLDOWN_MS,STREET_IMPACT_MAX_FRAME_MS} from '../../site/city2d-vehicle-impact.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {sameRevision,requirePin} from '../../site/city2d-map-contract.js';

export const civilRoadContactSourceAuthority=Symbol('candidate original civilian road owners, not HTTP authority');
const N=(x,lo=0)=>Number.isSafeInteger(x)&&x>=lo;
const S=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const XY=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
const xyEq=(a,b)=>XY(a)&&XY(b)&&a.every((x,i)=>x===b[i]);
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):null}catch{return null}};
const fail=reason=>({ok:false,reason,candidateOnly:true,writes:0,formalMutationEligible:false});
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const active=(p,now)=>p&&S(p.cid)&&N(p.generation??1,1)&&Number.isFinite(p.health)&&p.health>0&&
 !p.deceased&&!p.suspended&&!p.modelOnly&&p.formalPresence!==false&&p.lifeStatus!=='deceased'&&!p.incident&&!p.swimming?.active&&
 (p.flight==null||N(p.flight.until)&&p.flight.until<=now)&&
 (p.knockedOutUntil==null||N(p.knockedOutUntil)&&p.knockedOutUntil<=now)&&
 !['custody','criminalHold','sentence'].includes(p.armory?.case?.stage)&&
 !['busRide','ride','railJourney','metro2Journey','tram','coastRide','serverDrive','highwayJourney'].some(k=>p[k]);
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
// Two indexed personal records and the exact private signed journey row only.
// The old presence feed is an additional cross-check, NEVER the foot authority.
const snapshotSQL=`SELECT d.body driver_body,d.revision driver_revision,
 v.body victim_body,v.revision victim_revision,
 dp.room driver_room,dp.x driver_x,dp.y driver_y,dp.vehicle driver_vehicle,dp.seen driver_seen,
 o.detail driver_outfit, vp.room victim_room,vp.x victim_x,vp.y victim_y,
 vp.vehicle victim_vehicle,vp.seen victim_seen,
 j.scope journey_key,j.revision journey_revision,j.seq journey_seq,j.state_json journey_state,
 w.version world_version,w.body world_body,ep.request_id epoch_id,ep.world_ms epoch_at
 FROM society_entities d JOIN society_entities v ON v.kind='people' AND v.entity_id=?
 JOIN users du ON du.id=d.entity_id JOIN users vu ON vu.id=v.entity_id
 JOIN society_presence dp ON dp.actor=d.entity_id JOIN society_outfits o ON o.actor=d.entity_id
 JOIN society_presence vp ON vp.actor=v.entity_id JOIN world63_map_journeys_v1 j ON j.scope=?
 CROSS JOIN society_world w CROSS JOIN (${epochSQL}) ep
 WHERE d.kind='people' AND d.entity_id=? AND w.singleton=1 AND json_extract(w.body,'$.format')=2
 AND d.revision<=w.version AND v.revision<=w.version`;
const frameKeys=['epochId','epochAt','worldVersion','topologyHash','clockRevision','releaseDigest','rate'];
const pose=p=>p&&N(p.x)&&N(p.y)&&Number.isFinite(p.angle);
function streetRecord(j,pin){
 const p=j?.ground?.pose;
 return j?.format==='xl-owner-scene-v1'&&sameRevision(j.pin,pin)&&sameRevision(p?.pin,pin)&&
  p?.scene==='street'&&S(p.district)&&N(p.seq)&&N(p.motionMs)&&XY(p.point)&&
  j.transit?.saved===null&&!j.air?.trip&&!j.link?.trip;
}
function validFrame(f,pin,release){
 return f?.source==='internal-synchronized-ordinary-motion-frame-v1'&&f.paused===false&&f.rate===50&&
  H(f.topologyHash)&&f.topologyHash===pin.manifestDigest&&f.releaseDigest===release&&H(release)&&
  S(f.epochId)&&N(f.epochAt,1)&&N(f.worldVersion,1)&&N(f.clockRevision)&&N(f.realMs)&&N(f.motionMs)&&N(f.worldMs,f.epochAt);
}
function ownerCheckpoint(owner,pin,f){
 if(owner?.verified!==true||typeof owner.parkingCheckpoint!=='function'||!S(owner.user)||
    owner.releaseDigest!==f.releaseDigest||owner.worldVersion!==f.worldVersion||!sameRevision(owner.pin,pin)||
    !owner.clock||owner.clock.paused!==false||owner.clock.rate!==f.rate||
    owner.clock.revision!==f.clockRevision||!N(owner.clock.motionMs)||!N(owner.clock.worldMs)||owner.clock.motionMs<f.motionMs||owner.clock.worldMs<f.worldMs||
    owner.clock.motionMs-f.motionMs>STREET_IMPACT_MAX_FRAME_MS||
    owner.mobility?.occupied||owner.mobility?.rights?.vehicle||owner.mobility?.legacy?.active)return null;
 const q=owner.parkingCheckpoint(); // actual existing private owner method, not a client key
 if(!q||!H(q.key)||!H(q.scope)||q.scope!==owner.scope||!sameRevision(q.pin,pin)||q.version!==owner.version||
    q.subject?.epochId!==f.epochId||q.subject?.epochAt!==f.epochAt||
    !S(q.subject?.cid)||!N(q.subject?.generation,1)||!eq(q.subject,owner.subject)||
    !streetRecord(q.record,pin)||q.record.ground.pose.motionMs!==f.motionMs)return null;
 return q;
}
// Mirror official/actor.mjs in the read direction. The private journey key
// replaces the public scope on disk. Flight identity is attached only when
// the original actor opens that same record. Never discard stored fields to
// make two different histories compare equal.
function boundJourney(stored,checkpoint){
 const {key,scope,subject,record}=checkpoint;
 if(stored.scope!==key||Object.hasOwn(stored,'subject'))return false;
 const {parentCheckpoint,...body}=stored;
 if(Object.hasOwn(stored,'parentCheckpoint')&&
    (!parentCheckpoint?.pin||!N(parentCheckpoint.seq)||
     (parentCheckpoint.seq===0?parentCheckpoint.digest!==null:!H(parentCheckpoint.digest))))return false;
 if(body.air!=null){
  if(typeof body.air!=='object'||Array.isArray(body.air)||
     Object.hasOwn(body.air,'scope')||Object.hasOwn(body.air,'subject'))return false;
  body.air={...body.air,scope,subject};
 }
 return eq({...body,scope,subject},record);
}
function signedDeparture(car,f,pin){
 const park=car.vehicleParking,d=park?.lastPickupProof?.mapDeparture;
 return d?.signedOrdinaryDriver===true&&d.v===1&&H(d.scope)&&H(d.nativeTopology)&&
  d.vehicleId===car.vehicleInstanceId&&d.carRevision===park.revision&&
  d.epochId===f.epochId&&d.epochAt===f.epochAt&&sameRevision(d.pin,pin)&&
  N(d.motionMs)&&d.motionMs<=f.motionMs&&d.clockRevision===f.clockRevision;
}
function title(car,marker,receipt){
 return {vehicleInstanceId:car.vehicleInstanceId,plate:car.plate,purchased:car.purchased,model:car.model,city:car.city,
  parkingRevision:car.vehicleParking.revision,condition:car.condition,sourceReceiptId:receipt,motionTitleKey:marker.key};
}
// Never accept caller-reported collision fields. This factory belongs to
// the original server composition. readFrame must be the shared, server-
// owned real/motion clock fence used by BOTH original motion providers,
// including exact real accepted timestamps, not a later browser sync.
export function createCivilRoadContactSource({db,map,world,pin,activeRelease,readFrame,admitPair,readAcceptedContact}={}){
 requirePin(pin);
 if(!db?.prepare||typeof world?.at!=='function'||map?.at!==world.at||typeof map?.ground!=='function'||
    typeof map?.pin!=='function'||typeof world?.crosstownGroundScope!=='function'||typeof activeRelease!=='function'||
    typeof readFrame!=='function'||typeof admitPair!=='function'||typeof readAcceptedContact!=='function')throw Error('original motion owners required');
 const snapshots=new WeakMap(),footEvidence=new WeakMap();
 // createRebuildWorld owns streetGround. Its installed world owns the
 // measured district envelope. Never attach a ground shim to that world.
 function signedGround(){
  try{
   const q=world.crosstownGroundScope(),surface=map.ground();
   if(map.at!==world.at||!q?.area||!sameRevision(q.pin,pin)||!sameRevision(map.pin(),pin)||
      typeof q.covers!=='function'||typeof surface?.clear!=='function')return null;
   return {area:q.area,covers:q.covers,surface};
  }catch{return null}
 }
 function current(snapshot){
  const now=signedGround();
  return now&&snapshot.ground===now.area&&snapshot.surface===now.surface&&
   activeRelease()===snapshot.f.releaseDigest;
 };
 async function capture(driverUid,pedestrianOwner,authority){
  if(authority!==civilRoadContactSourceAuthority||!S(driverUid)||!pedestrianOwner||driverUid===pedestrianOwner.user)return null;
  try{
   const f=await readFrame(),release=activeRelease(),ground=signedGround();
   if(!ground||!validFrame(f,pin,release)||await admitPair(driverUid,pedestrianOwner.user,f)!==true)return null;
   const q=ownerCheckpoint(pedestrianOwner,pin,f);if(!q)return null;
   const row=await db.prepare(snapshotSQL).bind(pedestrianOwner.user,q.key,driverUid).first();
   if(!row||row.epoch_id!==f.epochId||row.epoch_at!==f.epochAt||row.world_version!==f.worldVersion||
      row.driver_room!=='street'||row.driver_vehicle!==1||row.victim_room!=='street'||row.victim_vehicle!==0||
      row.driver_seen!==f.realMs||!N(row.victim_seen)||row.victim_seen>f.realMs||f.realMs-row.victim_seen>1000||
      !N(row.driver_revision,1)||!N(row.victim_revision,1)||row.journey_key!==q.key||
      row.journey_revision!==pin.revision||row.journey_seq!==q.version)return null;
   const driver=parse(row.driver_body),victim=parse(row.victim_body),outfit=parse(row.driver_outfit),j=parse(row.journey_state),state=parse(row.world_body),car=driver?.caravan,m=outfit?.registeredMotion;
   if(!active(driver,state?.now)||!active(victim,state?.now)||driver.cid===victim.cid||victim.cid!==q.subject.cid||
      (victim.generation??1)!==q.subject.generation||victim.caravan?.vehicleParking?.status==='driving'||
      !state||state.format!==2||!N(state.now,f.epochAt)||state.now>f.worldMs||
      !car||!fleet[car.model]||specialPermit(car.model)||!S(car.vehicleInstanceId)||
      car.vehicleParking?.status!=='driving'||!signedDeparture(car,f,pin)||!pose(m?.pose)||m.key!==parkingMotionKey(car,driver)||
      m.seen!==f.realMs||!N(m.stationarySince)||m.stationarySince>m.seen||
      row.driver_x!==m.pose.x||row.driver_y!==m.pose.y||outfit.style!==fleet[car.model][4]||
      !Number.isFinite(outfit.angle)||Math.abs(Math.atan2(Math.sin(outfit.angle-m.pose.angle),Math.cos(outfit.angle-m.pose.angle)))>1e-6||
      !streetRecord(j,pin)||!boundJourney(j,q)||
      row.victim_x!==Math.round(j.ground.pose.point[0])||row.victim_y!==Math.round(j.ground.pose.point[1]))return null;
   if(!current({ground:ground.area,surface:ground.surface,f}))return null;
   const mark=Object.freeze({candidateOnly:true});snapshots.set(mark,{f:structuredClone(f),row,driver,victim,j,m,angle:outfit.angle,
     driverUid,victimUid:pedestrianOwner.user,pedestrianScope:q.scope,ground:ground.area,surface:ground.surface,
     record:structuredClone(q.record)});return mark;
  }catch{return null}
 }
 // Install on the original authenticated private pose-owner callback using
 // the exact parsed request that that owner is actually about to handle.
 // Only an actual successful original finish() can mint this opaque proof;
 // a client-supplied result, string kind, or copied token cannot do so.
 function bindFootOwner(owner,request,authority){
  if(authority!==civilRoadContactSourceAuthority||owner?.verified!==true||typeof owner.finish!=='function'||
     typeof owner.parkingCheckpoint!=='function'||request?.action!=='move'||!Array.isArray(request.points)||request.points.length!==1)return null;
  const prior=owner.parkingCheckpoint(),originalRequest=structuredClone(request);
  if(!prior||!H(prior.key)||!eq(prior.subject,owner.subject)||!streetRecord(prior.record,pin)||prior.version!==owner.version||prior.scope!==owner.scope||
     originalRequest.seq!==prior.record.ground.pose.seq)return null;
  const priorRecord=structuredClone(prior.record);
  let proof=null;
  const wrapped={...owner,async finish(change){
   // Do not let post-processing after a successful owner CAS turn an
   // accepted movement into an error visible to the ordinary walker.
   const accepted=await owner.finish(change);
   try{
    if(accepted===true&&!proof&&change.arrival===null&&change.ordinaryFoot===true&&change.context?.ordinaryFootCandidate===true&&
       change.context.user===owner.user&&change.version===owner.version&&change.scope===owner.scope&&
       eq(change.subject,owner.subject)&&streetRecord(change.record,pin)&&
       change.record.ground.pose.seq===priorRecord.ground.pose.seq+1&&
       xyEq(originalRequest.points[0],change.record.ground.pose.point)){
     const token=Object.freeze({candidateOnly:true});
     footEvidence.set(token,{user:owner.user,key:prior.key,scope:change.scope,request:originalRequest,
      record:structuredClone(change.record),tick:structuredClone(change.tick),
      priorRecord,priorVersion:prior.version,release:owner.releaseDigest,version:owner.worldVersion});
     proof=token;
    }
   }catch{proof=null}
   return accepted;
  }};
  return Object.freeze({owner:wrapped,evidence:()=>proof});
 }
 function wrapAcceptedFootOwner(owner,request,authority){
  try{return bindFootOwner(owner,request,authority)}catch{return null}
 }
 async function compare(before,after,footProof,authority){
  if(authority!==civilRoadContactSourceAuthority)return fail('owner-required');
  const a=snapshots.get(before),b=snapshots.get(after),footAcceptance=footEvidence.get(footProof);
  if(!a||!b||a.driverUid!==b.driverUid||a.victimUid!==b.victimUid||
    a.pedestrianScope!==b.pedestrianScope||a.ground!==b.ground||a.surface!==b.surface||
    !current(b)||!same(a.f,b.f,frameKeys)||
    !same(a.row,b.row,['driver_body','driver_revision','victim_body','victim_revision','world_version','world_body','journey_key','journey_revision'])||
    !eq(a.j.parentCheckpoint,b.j.parentCheckpoint)||a.row.journey_seq+1!==b.row.journey_seq)return fail('original-owner-source-required');
  const dt=b.f.motionMs-a.f.motionMs,ap=a.j.ground.pose,bp=b.j.ground.pose;
  if(!(N(dt,1)&&dt<=STREET_IMPACT_MAX_FRAME_MS&&b.f.realMs-a.f.realMs===dt&&
    b.f.worldMs-a.f.worldMs===dt*b.f.rate&&ap.motionMs===a.f.motionMs&&bp.motionMs===b.f.motionMs&&
    ap.seq+1===bp.seq&&ap.district===bp.district))return fail('noncontemporaneous-accepted-motion');
  // This private acceptance comes from original owner.finish *after* its
  // successful CAS. A single requested straight step and exact committed
  // point are required; prefix, indoors, handoff and any multi-leg path fail.
  const request=footAcceptance?.request,tick=footAcceptance?.tick;
  if(!footAcceptance||footAcceptance.scope!==b.pedestrianScope||footAcceptance.user!==b.victimUid||
     footAcceptance.key!==b.row.journey_key||footAcceptance.release!==b.f.releaseDigest||
     footAcceptance.version!==b.f.worldVersion||footAcceptance.priorVersion!==a.row.journey_seq||
     !eq(footAcceptance.priorRecord,a.record)||!eq(footAcceptance.record,b.record)||
     !request||request.action!=='move'||request.seq!==ap.seq||
     !sameRevision(request.pin,pin)||request.points?.length!==1||!xyEq(request.points[0],bp.point)||
     !tick||tick.motionMs!==b.f.motionMs||tick.worldMs!==b.f.worldMs||
     tick.paused!==false||tick.rate!==b.f.rate||tick.revision!==b.f.clockRevision||
     !b.surface.clear(ap.point,bp.point,8))return fail('ordinary-foot-action-unverified');
  const car=b.driver.caravan,style=fleet[car.model][4],ground=signedGround();
  // The whole ordinary hull/foot envelope must be present on this exact
  // loaded signed map; never use an unmeasured legacy/far tile as proof.
  const xs=[a.m.pose.x,b.m.pose.x,ap.point[0],bp.point[0]],ys=[a.m.pose.y,b.m.pose.y,ap.point[1],bp.point[1]];
  if(ground?.area!==b.ground||ground.surface!==b.surface||!ground.covers(Math.min(...xs)-128,Math.min(...ys)-128,Math.max(...xs)+128,Math.max(...ys)+128))return fail('signed-ground-envelope-unavailable');
  const recomputed=registeredParkingMotion(car,b.driver,a.m,{...b.m.pose,angle:b.angle,room:'street',vehicle:true,driving:true,
     style,seen:b.m.seen,worldMs:b.f.worldMs},world);
  if(!recomputed||recomputed===a.m||!eq(recomputed,b.m)||a.m.key!==b.m.key||
    ![a.m.pose,b.m.pose].every(p=>{const t=world.at(p.x,p.y);return t&&!t.lake&&!t.water&&!t.network?.tunnel&&!!t.rebuild;}))
      return fail('registered-motion-unverified');
  // Reuse the shipped ordinary body/foot continuous collision law. It
  // explicitly rejects existing overlap, crawl, protected zebra/sidewalk,
  // tangential retreat, discontinuity, elevation and anonymous models.
  const body=m=>({...roadVehicleFootprint({...m.pose,style}),id:'bound-civilian-registered-car',kind:'car',ordinary:true,level:'surface'});
  const foot=p=>({x:p.point[0],y:p.point[1],id:'bound-ordinary-player',identity:b.victim.cid+':'+(b.victim.generation??1)});
  const observer=createStreetImpactContinuity(),placeAt=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
  const sample=(f,m,p)=>({scope:'private-civil-owner',topology:f.topologyHash,now:f.motionMs,bodies:[body(m)],people:[foot(p)],placeAt});
  observer.sample(sample(a.f,a.m,ap));const hits=observer.sample(sample(b.f,b.m,bp));
  if(hits.length!==1)return fail('no-accepted-ordinary-road-contact');
  const speed=hits[0].speed,load=({minor:'light',major:'heavy','requires-care':'severe'})[impactDamage(speed).injury];
  if(!load||!Number.isFinite(speed)||speed<=0)return fail('no-injury-contact');
  const last=b.victim.sceneHazard?.cid===b.victim.cid&&b.victim.sceneHazard.generation===(b.victim.generation??1)?b.victim.sceneHazard.contact:null;
  if(last&&(!N(last.sequence,1)||!N(last.at)||b.f.worldMs-last.at<IMPACT_COOLDOWN_MS*b.f.rate))return fail('contact-cooldown');
  // Fingerprints only correlate the original owners' records. A locally
  // derived identifier is neither a receipt nor proof of non-consumption.
  const driverDigest=await hash(['registered-owner-motion-pair-v1',b.f.epochId,b.f.epochAt,b.f.topologyHash,a.m,b.m]);
  const footDigest=await hash(['signed-ordinary-owner-step-v1',b.f.epochId,b.f.epochAt,b.f.topologyHash,b.row.journey_key,
    a.row.journey_seq,b.row.journey_seq,ap,bp]);
  const original=structuredClone(await readAcceptedContact(b.driverUid,b.victimUid,driverDigest,footDigest));
  const {event:acceptedEvent,driverReceipt,footReceipt,eventConsumed}=original??{};
  if(!acceptedEvent||!H(acceptedEvent.id)||eventConsumed!==false||
     !S(driverReceipt)||!S(footReceipt)||driverReceipt===footReceipt||
     original.driverDigest!==driverDigest||original.footDigest!==footDigest||
     original.nativeTopology!==car.vehicleParking.lastPickupProof.mapDeparture.nativeTopology||
     !eq(original.footRequest,request)||original.releaseDigest!==b.f.releaseDigest||
     original.clockRevision!==b.f.clockRevision)return fail('original-receipt-required');
  const eventId=acceptedEvent.id;
  const bind=(p,revision,receipt)=>({kind:'player',room:'street',cid:p.cid,generation:p.generation??1,revision,sourceReceiptId:receipt}),
    d=bind(b.driver,b.row.driver_revision,driverReceipt),v=bind(b.victim,b.row.victim_revision,footReceipt),vehicle=title(car,b.m,driverReceipt),
    frame={epochId:b.f.epochId,epochAt:b.f.epochAt,topologyHash:b.f.topologyHash,worldVersion:b.f.worldVersion,motionMs:b.f.motionMs,worldMs:b.f.worldMs};
  // Reconstructed motion can veto a mismatch. It cannot issue its own
  // verified event or supply a database batch. The original joint traffic
  // owner must independently establish the same event in its transaction.
  const latest=await readFrame();
  if(!validFrame(latest,pin,b.f.releaseDigest)||!eq(latest,b.f)||
     await admitPair(b.driverUid,b.victimUid,latest)!==true||!current(b))return fail('source-changed');
  if(acceptedEvent.sequence!==(last?.sequence??0)+1||
     acceptedEvent.load!==load||acceptedEvent.impactUnits!==Math.round(speed)||
     !eq(acceptedEvent.frame,frame)||!eq(acceptedEvent.driver,d)||!eq(acceptedEvent.victim,v)||
     !eq(acceptedEvent.vehicle,vehicle))return fail('independent-contact-required');
  const reduced=prepareCivilContactOwnerCandidate({frame,driver:b.driver,victim:b.victim,
    driverSource:d,victimSource:v,vehicleSource:vehicle,eventConsumed},acceptedEvent,
    {paused:false,rate:b.f.rate,worldMs:b.f.worldMs},civilContactOwnerCandidateAuthority);
  if(!reduced.ok)return fail(reduced.reason);
  return Object.freeze({ok:true,candidateOnly:true,eventId,injury:reduced.injury,
    vehicleConditionLoss:reduced.vehicleConditionLoss,writes:0,formalMutationEligible:false});
 }
 async function prepare(before,after,footProof,authority){
  try{
   return await compare(before,after,footProof,authority);
  }catch{return fail('unconfirmed-contact')}
 }
 return Object.freeze({capture,wrapAcceptedFootOwner,prepare});
}
