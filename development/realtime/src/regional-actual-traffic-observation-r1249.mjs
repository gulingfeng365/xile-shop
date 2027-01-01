// Private source-only R1249 regional dynamic input. No route, DDL, mutation,
// lease issuance or historic coverage claim. All coordinates remain inside
// the original server composition. A positive veto is NOT a collision receipt.
import {originalParkedStatements,originalParkedCandidates,verifyOriginalParked} from './regional-registered-parked-observation-r1255.mjs';
export const regionalActualTrafficAuthority=Symbol('original private traffic adapter');
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const scopeKeys=['epochId','epochAt','worldVersion','worldMs','clockRevision','topologyHash'];
const scopeOK=s=>s&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.clockRevision)&&H(s.topologyHash);
const rectOK=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[0]<=r[2]&&r[1]<=r[3]&&r[2]-r[0]<=720&&r[3]-r[1]<=720;
const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
const eqPose=(a,b)=>pose(a)&&pose(b)&&a.x===b.x&&a.y===b.y&&a.angle===b.angle;
const bounded=r=>Array.isArray(r)&&r.length<=128;
const age=2000;
export const trafficReadSQL=Object.freeze({
 world:`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt
 FROM society_world w CROSS JOIN (SELECT request_id,world_ms,version FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2
 AND ((e.request_id='national-initial-world.formal.v1' AND e.version=1) OR (e.request_id='national-initial-world.formal.v2' AND e.version=2))`,
 ordinary:`SELECT p.actor,p.alias,p.room,p.x,p.y,p.vehicle,p.seen FROM society_presence p
 WHERE p.room='street' AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? AND p.seen BETWEEN ? AND ? ORDER BY p.actor LIMIT 129`,
 registered:`SELECT p.actor,p.alias,p.room,p.x,p.y,p.vehicle,p.seen,o.detail,e.revision,e.body
 FROM society_presence p JOIN society_outfits o ON o.actor=p.actor
 JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor
 WHERE p.room='street' AND p.vehicle=1 AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? AND p.seen BETWEEN ? AND ?
 AND json_extract(e.body,'$.caravan.vehicleParking.status')='driving'
 ORDER BY p.actor LIMIT 129`,
 family:`SELECT l.vehicle_id,l.owner,l.driver,l.grant_request,l.stage,l.seq,l.detail,k.binding keyBinding,k.expires keyExpires,k.consumed,
 g.request_id grantReceipt,g.version grantVersion,g.delta grantDelta,g.command grantCommand,
 o.body playerOwner,d.body playerDriver,n.actor_json npcOwner,m.actor_json npcDriver
 FROM world63_family_vehicle_live_v1 l
 LEFT JOIN world63_family_vehicle_keys_v1 k ON k.owner=l.owner AND k.request=l.grant_request AND k.driver=l.driver AND k.vehicle_id=l.vehicle_id
 LEFT JOIN society_receipts g ON g.actor=l.owner AND g.request_id=l.grant_request
 LEFT JOIN society_entities o ON o.kind='people' AND o.entity_id=l.owner
 LEFT JOIN society_entities d ON d.kind='people' AND d.entity_id=l.driver
 LEFT JOIN society_npc_economic_principals n ON n.principal_key=l.owner
 LEFT JOIN society_npc_economic_principals m ON m.principal_key=l.driver
 WHERE l.stage='driving' AND (typeof(json_extract(l.detail,'$.binding.epochId'))<>'text' OR typeof(json_extract(l.detail,'$.binding.epochAt'))<>'integer'
 OR (json_extract(l.detail,'$.binding.epochId')=? AND json_extract(l.detail,'$.binding.epochAt')=?))
 AND (typeof(json_extract(l.detail,'$.trip.motion.pose.x'))<>'integer' OR typeof(json_extract(l.detail,'$.trip.motion.pose.y'))<>'integer'
 OR (l.seq>0 AND (typeof(json_extract(l.detail,'$.previousMotion.x'))<>'integer' OR typeof(json_extract(l.detail,'$.previousMotion.y'))<>'integer'))
 OR (max(json_extract(l.detail,'$.trip.motion.pose.x'),CASE WHEN l.seq>0 THEN json_extract(l.detail,'$.previousMotion.x') ELSE json_extract(l.detail,'$.trip.motion.pose.x') END)+118>=?
 AND min(json_extract(l.detail,'$.trip.motion.pose.x'),CASE WHEN l.seq>0 THEN json_extract(l.detail,'$.previousMotion.x') ELSE json_extract(l.detail,'$.trip.motion.pose.x') END)-118<=?
 AND max(json_extract(l.detail,'$.trip.motion.pose.y'),CASE WHEN l.seq>0 THEN json_extract(l.detail,'$.previousMotion.y') ELSE json_extract(l.detail,'$.trip.motion.pose.y') END)+118>=?
 AND min(json_extract(l.detail,'$.trip.motion.pose.y'),CASE WHEN l.seq>0 THEN json_extract(l.detail,'$.previousMotion.y') ELSE json_extract(l.detail,'$.trip.motion.pose.y') END)-118<=?)) ORDER BY l.vehicle_id LIMIT 129`,
 lease:`SELECT COUNT(*) active FROM world63_region_frame_head_v1 h JOIN world63_region_lease_cell_v1 c
 ON c.epoch_id=h.epoch_id AND c.epoch_at=h.epoch_at AND c.cell_key=h.cell_key
 JOIN world63_region_lease_v1 l USING(lease_id) LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id)
 WHERE h.epoch_id=? AND h.epoch_at=? AND o.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)
 AND h.min_x<=? AND h.max_x>=? AND h.min_y<=? AND h.max_y>=?`
});
const privateScopeKeys=['uid','cid','generation','geometryPin',...scopeKeys];
const envelope=(a,b,r)=>[Math.min(a.x,b.x)-r,Math.min(a.y,b.y)-r,Math.max(a.x,b.x)+r,Math.max(a.y,b.y)+r];
const hit=(r,s)=>r[0]<=s[2]&&r[2]>=s[0]&&r[1]<=s[3]&&r[3]>=s[1];
function familyRow(r,s,t){
 const d=parse(r.detail),b=d?.binding,k=parse(r.keyBinding),m=d?.trip?.motion,p=m?.pose,prev=r.seq>0?d?.previousMotion:null;
 const own=parse(r.playerOwner??r.npcOwner),driver=parse(r.playerDriver??r.npcDriver),car=own?.caravan;
 if(!!r.playerOwner===!!r.npcOwner||!!r.playerDriver===!!r.npcDriver||!own||!driver||!b||!k||!car||!pose(p)||
 !N(r.seq)||r.stage!=='driving'||!K(r.vehicle_id)||!K(r.grant_request)||r.grantReceipt!==r.grant_request||!N(r.grantVersion,1)||r.grantVersion>s.worldVersion||r.grantDelta!==0||!K(r.consumed)||
 !same(b,k,['epochId','epochAt','householdId','manifestId','topologyHash','id','purchased','plate','model','city'])||!same(b,s,['epochId','epochAt','topologyHash'])||
 !same(own,b.owner,['cid','generation'])||!same(driver,b.driver,['cid','generation'])||!same(b.owner,k.owner,['cid','generation'])||!same(b.driver,k.driver,['cid','generation'])||
 !K(own.cid)||!N(own.generation,1)||!K(driver.cid)||!N(driver.generation,1)||car.vehicleInstanceId!==r.vehicle_id||b.id!==r.vehicle_id||
 car.vehicleParking?.status!=='driving'||car.vehicleParking.revision!==b.revision||car.model!==b.model||car.plate!==b.plate||car.purchased!==b.purchased||
 !Number.isFinite(car.condition)||car.condition<=0||!N(car.insuredUntil)||car.insuredUntil<=s.worldMs||
 !N(r.keyExpires)||!N(d.expires)||d.expires!==r.keyExpires||d.expires<=s.worldMs||
 !N(m.seen,1)||m.seen>t||t-m.seen>=age||r.seq>0&&(!Number.isSafeInteger(prev?.x)||!Number.isSafeInteger(prev?.y)||!N(prev.seen,1)||prev.seen>=m.seen))return null;
 // PreviousMotion does not persist angle or intermediate microframes.
 // 118 is the installed family writer fence padding, NOT a hull proof.
 return {row:r,pose:p,previous:prev,seen:m.seen,bounds:envelope(prev??p,p,118)};
}
function registeredRow(r,s,t,parkingRuntime,signedMap){
 const own=parse(r.body),detail=parse(r.detail),car=own?.caravan,station=car?.vehicleParking,m=detail?.registeredMotion;
 if(!own||!K(own.cid)||!N(own.generation,1)||!car||!K(car.vehicleInstanceId)||station?.status!=='driving'||!N(station.revision,1)||
 !m||!pose(m.pose)||!N(m.seen,1)||m.seen!==r.seen||r.seen>t||t-r.seen>=age||
 r.room!=='street'||r.vehicle!==1||m.pose.x!==r.x||m.pose.y!==r.y||detail.angle!==m.pose.angle||
 !K(detail.style)||!N(car.purchased)||car.purchased>s.worldMs||!N(car.condition,1)||!(car.rentedUntil!==undefined?N(car.rentedUntil,s.worldMs+1):N(car.insuredUntil,s.worldMs+1))||car.waterIncident?.recoveryDeparturePending||own.deceased||own.lifeStatus==='deceased'||own.suspended||own.ride||own.railJourney||own.metro2Journey||own.tram||own.highwayJourney)return null;
 const identity={cid:own.cid,generation:own.generation};
 const geo=parkingRuntime.nativePositionGeometry(signedMap),style=geo?.fleet?.[car.model]?.[4],dim=geo?.models?.[style];
 if(!style||style!==detail.style||!dim||!Number.isFinite(dim[0])||!Number.isFinite(dim[1])||dim[0]<=0||dim[1]<=0||geo.specialPermit(car.model))return null;
 if(parkingRuntime.parkingMotionKey(car,identity)!==m.key)return null;
 // Original current same-position validation AND verified parking geometry.
 // No fallback to vehicleParking.pose and no historic path claim.
 const current=parkingRuntime.registeredParkingMotion(car,identity,m,{room:r.room,vehicle:true,driving:true,style:detail.style,x:r.x,y:r.y,angle:detail.angle,seen:r.seen,worldMs:s.worldMs},signedMap);
 const verified=parkingRuntime.verifiedParkingResume(car,identity,m,signedMap);
 if(!current||current.key!==m.key||current.seen!==m.seen||!eqPose(current.pose,m.pose)||!eqPose(verified,m.pose))return null;
 return {row:r,pose:m.pose,bounds:envelope(m.pose,m.pose,Math.ceil(Math.hypot(dim[0],dim[1])))};
}
export function createActualTrafficObservation({readOriginalScope,readSignedOriginalMap,parkingRuntime,verifyFamilyCabin=null,wall=Date.now},authority){
 if(authority!==regionalActualTrafficAuthority||typeof readOriginalScope!=='function'||typeof readSignedOriginalMap!=='function'||!['parkingMotionKey','registeredParkingMotion','verifiedParkingResume','nativePositionGeometry','legalRegisteredPark'].every(k=>typeof parkingRuntime?.[k]==='function'))throw Error('original private owner required');
 const tokens=new WeakMap;
 async function capture(env,{observerUid,rect},a){
  if(a!==authority||!K(observerUid)||!rectOK(rect)||!env?.XILE_DB?.batch)return null;
  try{
   rect=Object.freeze(rect.slice());const db=env.XILE_DB,t=wall(),s=await readOriginalScope(env,observerUid);
   if(!scopeOK(s)||!H(s.geometryPin)||s.uid!==observerUid||!K(s.cid)||!N(s.generation,1)||!N(t,1))return null;
   let latest=t;const fresh=()=>{const n=wall();if(!N(n,1)||n<latest||n-t>=age)return false;latest=n;return true;};
   if(!fresh())return null;
   const s0=Object.freeze(Object.fromEntries(privateScopeKeys.map(k=>[k,s[k]])));
   const [x0,y0,x1,y1]=rect,from=t-age,near=[x0-1024,x1+1024,y0-1024,y1+1024,from,t];
   const sample=async()=>{const q=await db.batch([db.prepare(trafficReadSQL.world),db.prepare(trafficReadSQL.ordinary).bind(...near),
    db.prepare(trafficReadSQL.registered).bind(...near),db.prepare(trafficReadSQL.family).bind(s0.epochId,s0.epochAt,x0,x1,y0,y1),
    db.prepare(trafficReadSQL.lease).bind(s0.epochId,s0.epochAt,x1,x0,y1,y0),...originalParkedStatements(db,s0,rect)]);
    if(q.length!==7||q.some(x=>x.success!==true||!Array.isArray(x.results))||q[0].results.length!==1||q[4].results.length!==1)return null;
    return q.map(x=>x.results);};
   const f=await sample();
   if(!fresh()||!f||!same(f[0][0],s0,['epochId','epochAt','worldVersion','worldMs'])||!bounded(f[1])||!bounded(f[2])||!bounded(f[3]))return null;
   // Only the original private signed map owner may supply map geometry for
   // actual registered heads; no browser-supplied geometry or legacy fallback.
   const parked=originalParkedCandidates(f[5],f[6],s0);
   const registeredFocus=f[2].map(r=>({x:r.x,y:r.y})),parkedFocus=parked.rows.map(r=>({x:r.pose.x,y:r.pose.y}));
   const allFocus=[...registeredFocus,...parkedFocus];
   const readFocus=points=>points.length&&points.length<=112?readSignedOriginalMap(env,s0,points):null;
   const together=allFocus.length<=112;
   const map=await readFocus(together?allFocus:registeredFocus);if(!fresh())return null;
   const parkedMap=together?map:await readFocus(parkedFocus);if(!fresh())return null;
   const verifyMap=async q=>q?.pin===s0.geometryPin&&H(q.releaseDigest)&&q.world?.at&&typeof q.check==='function'&&await q.check();
   const mapOK=await verifyMap(map);if(!fresh())return null;
   const parkedMapOK=parkedMap===map?mapOK:await verifyMap(parkedMap);if(!fresh())return null;
   // Separate focus reads must be on one original signed release.
   const parkedSameRelease=parkedMapOK&&(!mapOK||map.releaseDigest===parkedMap.releaseDigest);
   const registered=mapOK?f[2].map(r=>registeredRow(r,s0,t,parkingRuntime,map.world)).filter(Boolean):[];
   const parkedVerified=parkedSameRelease?parked.rows.map(r=>verifyOriginalParked(r,s0,parkingRuntime,parkedMap.world)).filter(Boolean):[];
   const familyRows=f[3].map(r=>familyRow(r,s0,t)).filter(Boolean),verifiedFamily=[];
   if(typeof verifyFamilyCabin==='function')for(const q of familyRows){
    const v=await verifyFamilyCabin(env,q,s0);if(!fresh())return null;
    if(v?.verified===true&&v.vehicleKey===q.row.vehicle_id&&v.sequence===q.row.seq&&eqPose(v.pose,q.pose))verifiedFamily.push(q);
   }
   if(!fresh()||mapOK&&!await map.check()||!fresh()||parkedSameRelease&&parkedMap!==map&&!await parkedMap.check()||!fresh())return null;
   const after=await sample();if(!fresh())return null;
   const end=await readOriginalScope(env,observerUid);
   if(!fresh()||env.XILE_DB!==db||!same(s0,end,privateScopeKeys)||!eq(f,after))return null;
   // Return only opaque token + counts. Even an empty source is incomplete.
   const token=Object.freeze({});tokens.set(token,{db,observerUid,s0,rect,t,latest,f,registered,verifiedFamily,familyRows,parkedVerified,map:mapOK?map:null,parkedMap:parkedSameRelease?parkedMap:null});
   return Object.freeze({token,ordinaryStreetHints:f[1].length,registeredVerifiedCurrent:registered.length,
    familyPersistedCandidates:familyRows.length,familyOwnerVerifiedCurrent:verifiedFamily.length,activeRegionLeaseObserved:f[4][0].active,
    registeredParkedVerifiedCurrent:parkedVerified.length,parkedReadStatus:parked.saturated?'capped-unknown':!parked.rows.length?'no-confirmable-rows-unknown':parkedSameRelease?'positive-current-subset':'signed-map-unavailable',
    coverage:Object.freeze({'formal-motion':'unknown','ordinary-street':'hints-only','private-commercial-moving':'positive-current-subset','public-transit':'unknown','registered-parked':parkedVerified.length?'positive-current-subset':'unknown','closures-signals':'unknown'}),
    complete:false,committable:false,rightsAuthority:false,writes:0});
  }catch{return null;}
 }
 // Private one-use veto; any positive observed overlap is conservative, not a
 // collision. No absence, no clearance, no own lease bypass, no output bodies.
 async function consumeVeto(env,token,observerUid,rect,a){
  if(a!==authority||!rectOK(rect))return null;const q=tokens.get(token);tokens.delete(token);
  if(!q||q.db!==env.XILE_DB||q.observerUid!==observerUid||!eq(q.rect,rect))return null;
  // The captured rect is frozen and exclusively used across all awaits.
  const fixed=q.rect,started=wall();
  if(!N(started,1)||started<q.latest||started<q.t||started-q.t>=age)return null;
  let latest=started;const fresh=()=>{const n=wall();if(!N(n,1)||n<latest||n-q.t>=age)return false;latest=n;return true;};
  const [x0,y0,x1,y1]=fixed,db=q.db,near=[x0-1024,x1+1024,y0-1024,y1+1024,q.t-age,q.t];
  try{
   const now=await readOriginalScope(env,observerUid);
   if(!fresh()||!same(now,q.s0,privateScopeKeys)||q.map&&!await q.map.check()||!fresh()||q.parkedMap&&q.parkedMap!==q.map&&!await q.parkedMap.check()||!fresh())return null;
   const p=await db.batch([db.prepare(trafficReadSQL.world),db.prepare(trafficReadSQL.ordinary).bind(...near),
    db.prepare(trafficReadSQL.registered).bind(...near),db.prepare(trafficReadSQL.family).bind(q.s0.epochId,q.s0.epochAt,x0,x1,y0,y1),
    db.prepare(trafficReadSQL.lease).bind(q.s0.epochId,q.s0.epochAt,x1,x0,y1,y0),...originalParkedStatements(db,q.s0,fixed)]);
   if(!fresh())return null;
   const end=await readOriginalScope(env,observerUid);
   if(!fresh()||env.XILE_DB!==db||p.length!==7||p.some(x=>x.success!==true||!Array.isArray(x.results))||!eq(q.f,p.map(x=>x.results))||!same(q.s0,end,privateScopeKeys))return null;
   const otherOrdinary=q.f[1].some(r=>r.actor!==observerUid&&hit(fixed,envelope(r,r,1024)));
   const otherRegistered=q.registered.some(r=>r.row.actor!==observerUid&&hit(fixed,r.bounds));
   const otherFamily=q.familyRows.some(r=>r.row.driver!==observerUid&&hit(fixed,r.bounds));
   // A parked original title remains physical even when its owner is the
   // observer; a driving recovery must not silently ignore that conflict.
   const observedParked=q.parkedVerified.some(r=>hit(fixed,r.bounds));
   return Object.freeze({positiveOccupancyVeto:otherOrdinary||otherRegistered||otherFamily||observedParked,activeRegionLeaseObserved:q.f[4][0].active>0,
    noPositiveVetoDoesNotMeanClear:true,complete:false,committable:false,writes:0});
  }catch{return null;}
 }
 return Object.freeze({capture,consumeVeto});
}
