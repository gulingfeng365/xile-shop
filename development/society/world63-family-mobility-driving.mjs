// Private service only. The owner host provides the actor, clock, licence,
// frame, activity and consent. No poses, CIDs, titles or proofs in commands.
import {clearVehicleBays} from './world63-family-mobility-bay-fence.mjs';
import {familyRightsFence} from './world63-family-mobility-fence.mjs';
import {readUsableFamilyParking,readFamilyLicence} from './world63-family-mobility-rights.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {readFamily,familyReceipt} from './world63-family-mobility-roster.mjs';
import {familyGarage,familyTrip,resumeFamilyTrip} from './world63-family-mobility.mjs';
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {readVerifiedFormalObserver,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {familyStopFields,planFamilyStop} from './world63-family-mobility-activities.mjs';
import {planLastLeg,continueLastLeg,returnPath,walkView} from './world63-family-mobility-walk.mjs';
import {parkingMotionKey} from './world63-vehicle-parking.mjs';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {inCustody} from '../../site/city2d-law.js';

export const familyDriveAuthority=Symbol('authenticated family driving owner');
const ok=(x,reason='家庭用车核验失败')=>{if(!x)throw Error(reason)};
const word=s=>typeof s==='string'&&s.length&&s.length<=128&&s.trim()===s;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const same=(a,b)=>a&&b&&a.cid===b.cid&&a.generation===b.generation;
const matches=(a,b,keys)=>keys.every(k=>a[k]===b[k]);
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
const walkTable='world63_family_vehicle_walk_v1';
const live='world63_family_vehicle_live_v1',keys='world63_family_vehicle_keys_v1',ends='world63_family_vehicle_ends_v1';
const loadLive=(db,id)=>get(db,`SELECT * FROM ${live} WHERE vehicle_id=?`,id);
const member=(family,n)=>family.members.find(m=>m.sourceKind==='player'&&m.ordinal===n);
const identity=({cid,generation,ordinal,revision})=>({cid,generation,ordinal,revision});
const noTravel=p=>!p.ride&&!p.incident&&!p.tram&&!p.highwayJourney&&!p.railJourney&&!p.metro2Journey&&!p.deceased&&
 p.lifeStatus!=='deceased'&&!p.suspended&&!inCustody(p.armory?.case);
const allowed=new Set(['grant','renew','revoke','preparePickup','cancel','depart','park']);

function trusted(frame,authority){
 ok(authority===familyDriveAuthority&&word(frame?.uid)&&word(frame.householdId)&&frame.map?.at&&
  frame.clockRunning===true&&frame.worldMs===frame.processedMs&&integer(frame.worldVersion)&&
  integer(frame.worldMs)&&integer(frame.nowMs)&&/^[0-9a-f]{64}$/.test(frame.topologyHash),'无有效服务端会话');
}
function validateDriver(q,m,p){
 const licence=q.licence;
 ok(same(m,p)&&same(m,licence)&&licence.valid===true&&licence.worldVersion===q.worldVersion&&
  licence.until>q.worldMs&&m.lifeState==='active'&&integer(m.age)&&m.age>=18&&
  noTravel(p)&&!p.work&&!p.assignment,'驾驶资格或活动已变化');
}
function linkage(q,owner,driver,car){
 return {epochId:q.epochId,epochAt:q.epochAt,householdId:q.householdId,manifestId:q.manifestId??null,
  topologyHash:q.topologyHash,owner:identity(owner),driver:identity(driver),id:car.vehicleInstanceId,
  purchased:car.purchased,plate:car.plate,model:car.model,city:car.city,revision:car.vehicleParking.revision};
}
const compatible=(a,b)=>matches(a,b,['epochId','epochAt','householdId','manifestId','topologyHash',
 'id','purchased','plate','model','city','revision'])&&['owner','driver'].every(role=>same(a[role],b[role])&&
 matches(a[role],b[role],['ordinal','revision']));

// The original /presence records the authoritative sample clock, which
// can lead the committed world cursor. This is a bound on the observation,
// never permission to date a trip, fee or parked title in the future.
function sampledAt(q,at){
 if(!integer(at)||at<q.worldMs)return false;
 if(at===q.worldMs)return true;
 const c=q.processedClock;
 return c?.ok===true&&c.source==='formal-committed-processed-clock-v1'&&c.readyForActualActivities===true&&
  c.paused===false&&matches(c,q,['epochId','epochAt','worldVersion'])&&c.processedWorldMs===q.worldMs&&
  c.maxActualEventWorldMs===q.worldMs&&integer(c.authoritativeWorldMs)&&at<=c.authoritativeWorldMs;
}
async function atScene(db,q,driving=false){
 const sample=await get(db,`SELECT p.room,p.x,p.y,p.vehicle,p.seen,o.detail FROM society_presence p
  LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=?`,q.uid);
 ok(sample&&sample.room==='street'&&!!sample.vehicle===driving&&integer(sample.seen)&&
  sample.seen<=q.nowMs&&q.nowMs-sample.seen<=2000,'请在原处同步现场');
 const {style,angle,drive}=JSON.parse(sample.detail??'{}');
 if(driving)ok(drive&&matches(drive,sample,['x','y'])&&drive.angle===angle&&drive.style===style&&
  sampledAt(q,drive.at),'驾驶样本与世界时钟不一致');
 return {x:sample.x,y:sample.y,seen:sample.seen,room:'street',vehicle:driving,driving,style,angle,
  serverNow:q.nowMs,parkingContext:{epochId:q.epochId,epochAt:q.epochAt,topologyHash:q.topologyHash}};
}
async function nearby(db,q,spot,state){
 const {results}=await stmt(db,`SELECT p.x,p.y,json_extract(o.detail,'$.style') style,
  json_extract(o.detail,'$.angle') angle FROM society_presence p JOIN society_outfits o ON o.actor=p.actor
  WHERE p.actor<>? AND p.vehicle=1 AND p.room='street' AND p.seen>=?
   AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? LIMIT 129`,q.uid,q.nowMs-2000,
  spot.x-300,spot.x+300,spot.y-300,spot.y+300).all();
 ok(results.length<129,'附近车辆过多，暂缓提停');
 // Dealer inventory still physically occupies its saved bay.
 for(const d of state.districts)for(const c of d.preowned??[]){
  const p=c.vehicleParking?.pose;
  if(p)ok(Math.hypot(spot.x-p.x,spot.y-p.y)>100,'车位已由待售车辆占用');
 }
 return results;
}
function frameFor(q,family,owner,driver,car,people,spot,session){
 return {family,kind:'private',owner,driver,uid:q.uid,caravan:car,people,peers:[],world:q.map,
  now:q.worldMs,licensed:true,spot,grants:[{owner,driver,vehicleInstanceId:car.vehicleInstanceId,
   householdId:q.householdId,expires:session.expires}],activity:session.activity};
}
function restore(car,detail){
 return {...car,familyTrip:detail.trip,vehicleParking:{...car.vehicleParking,
  ...(detail.pickup?{pickup:detail.pickup}:{})}};
}
function updateTitle(car,session){
 const {familyTrip,vehicleParking,lastFamilyTrip,...title}=car;
 const {pickup,...parking}=vehicleParking;
 session.trip=familyTrip;
 if(pickup)session.pickup=pickup;else delete session.pickup;
 return {...title,vehicleParking:parking};
}
// A command lost after commit can be retried. A request id cannot be
// rebound to another operation, household member or driving authorisation.
async function replay(db,uid,request,body){
 const r=await get(db,'SELECT command,delta,version FROM society_receipts WHERE actor=? AND request_id=?',uid,request);
 if(!r)return null;
 ok(r.delta===0&&r.command===JSON.stringify(body),'订单标识已使用');
 return {ok:true,replayed:true,version:r.version};
}
function remove(db,row){
 return stmt(db,`DELETE FROM ${live} WHERE vehicle_id=? AND grant_request=? AND seq=? AND stage=?`,
  row.vehicle_id,row.grant_request,row.seq,row.stage);
}
// A later, private exit supersedes the original pedestrian head. It stays
// authoritative until walking back or handing off at exactly the same point.
async function pickupWalk(db,q,car,driver,reserve,session){
 const r=await get(db,`SELECT t.*,e.details,e.vehicle_id FROM ${walkTable} t
  JOIN ${ends} e USING(driver,request) WHERE t.driver=?`,q.uid);
 if(!r){
  ok(!session.walk,'原车门位置已交接');
  return null;
 }
 const {exit,binding}=JSON.parse(r.details);
 ok(same(driver,binding.driver)&&matches(q,binding,['epochId','epochAt','topologyHash'])&&
  r.vehicle_id===car.vehicleInstanceId&&exit.parkingRevision===car.vehicleParking.revision&&
  exit.position[0]===r.x&&exit.position[1]===r.y,'请先从当前位置步行回原车门或完成同位置交接');
 if(reserve){
  ok(q.nowMs>=r.real_ms&&q.nowMs-r.real_ms<=2000,'请先在车门原位同步');
  session.walk={request:r.request,seq:r.seq};
 }else ok(session.walk&&matches(r,session.walk,['request','seq']),'步行凭证已变更');
 return {...exit,seq:r.seq,realMs:r.real_ms};
}
function save(db,row,detail,stage){
 if(stage==='reserved'&&detail.walk){
  // This sequence has a separate CAS from the world head. A simultaneous
  // pedestrian step or handoff must invalidate the entire pickup batch.
  return stmt(db,`INSERT INTO ${live}(vehicle_id,owner,driver,grant_request,stage,seq,detail)
   VALUES(?,?,?,?,CASE WHEN EXISTS(SELECT 1 FROM ${walkTable}
    WHERE driver=? AND request=? AND seq=?) THEN ? END,?,?)`,
   row.vehicle_id,row.owner,row.driver,row.grant_request,row.driver,detail.walk.request,detail.walk.seq,
   stage,row.seq,JSON.stringify(detail));
 }
 return stmt(db,`INSERT INTO ${live}(vehicle_id,owner,driver,grant_request,stage,seq,detail)
  VALUES(?,?,?,?,?,?,?)`,row.vehicle_id,row.owner,row.driver,row.grant_request,stage,row.seq,JSON.stringify(detail));
}

// The existing world version guards the short title transitions. Motion
// between them advances only the private live sequence (see recordFamilyMotion).
export async function familyDriveCommand(db,q,command,authority){
 trusted(q,authority);
 const {op,request}=command??{};
 ok(allowed.has(op)&&word(request)&&Object.keys(command).every(k=>['op','request'].includes(k)));
 ok(integer(q.ownerOrdinal)&&integer(q.driverOrdinal)&&word(q.grant));
 const body={type:'familyDrive',op,request,grant:q.grant,ownerOrdinal:q.ownerOrdinal,
  driverOrdinal:q.driverOrdinal,epoch:q.epochId,stamp:q.epochAt};
 if(op==='grant'||op==='renew')body.expires=q.expires;
 const saved=await replay(db,q.uid,request,body);
 if(saved)return saved;
 try{
  return await transition(db,q,body);
 }catch(error){
  // Another connection can post this order during any asynchronous read,
  // including before the family or world version checks.
  const committed=await replay(db,q.uid,request,body);
  if(committed)return committed;
  throw error;
 }
}
// Stable across world ticks, private to the key. Consent must not follow
// a changed passenger, destination, parking pose or replacement appointment.
async function stopKey(intent){
 const {purpose,pose}=intent??{};
 ok(typeof purpose==='string'&&Number.isSafeInteger(pose?.x)&&Number.isSafeInteger(pose.y)&&
   Number.isFinite(pose.angle),'需先确定用车任务和停车位置');
 const bytes=new TextEncoder().encode(JSON.stringify(familyStopFields(intent)));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  n=>n.toString(16).padStart(2,'0')).join('');
}

async function transition(db,q,body){
 const {op,request}=body;
 const family=await readFamily(db,q);
 ok(family,'当前家庭名册不可用');
 const owner=member(family,q.ownerOrdinal),driver=member(family,q.driverOrdinal);
 const activity=q.intent?.activity;
 const site=(op==='preparePickup'||op==='depart')&&integer(activity?.city)&&integer(activity.sector)?
  [activity.city*12+activity.sector]:[];
 let scene;
 const {state,version,write}=await familyFleetSnapshot(db,
  [q.uid,owner?.sourceKey,driver?.sourceKey].filter(Boolean),site,async current=>{
   if(op!=='depart'&&op!=='park')return {};
   // Bind the neighborhood to the same server presence used by the
   // parking reducer. Its position and timestamp are checked at commit.
   scene=await atScene(db,q,true);
   const prior=current.people[owner?.sourceKey]?.caravan?.vehicleParking;
   const spaces=[{pose:scene}];
   if(op==='depart'&&prior?.pose)spaces.push(prior);
   return {spaces};
  });
 ok(version===q.worldVersion&&state.now===q.worldMs);
 const actor=family.members.find(m=>m.sourceKind==='player'&&m.sourceKey===q.uid);
 ok(actor&&same(actor,state.people[q.uid]));
 const batch=[],after=[],rights=[];
 let foot=null;
 const commit=async()=>{
  const receipt=familyReceipt(db,family,{uid:q.uid,request,command:body,foot,rights,activeSelection:q.activeSelection});
  await db.batch([receipt,...batch,...write(owner?.sourceKey??q.uid),...after]);
  return {ok:true,replayed:false,version:version+1};
 };
 // A pending pickup can be released even if one of the two members moved.
 // A moving vehicle is never recalled or released by this branch.
 if(op==='cancel'||op==='revoke'){
  const right=await get(db,`SELECT * FROM ${keys} WHERE request=? AND
   (owner=? OR driver=?) AND json_extract(binding,'$.owner.ordinal')=? AND json_extract(binding,'$.driver.ordinal')=?`,
   q.grant,q.uid,q.uid,q.ownerOrdinal,q.driverOrdinal);
  ok(right);
  const bound=JSON.parse(right.binding);
  ok(bound.epochId===q.epochId&&bound.epochAt===q.epochAt&&same(actor,q.uid===right.owner?bound.owner:bound.driver));
  if(op==='revoke'){
   ok(!right.consumed&&right.owner===q.uid);
   batch.push(stmt(db,`UPDATE ${keys} SET consumed=? WHERE owner=? AND request=? AND consumed IS NULL`,
    request,right.owner,right.request));
  }else{
   const row=await loadLive(db,right.vehicle_id);
   ok(row?.stage==='reserved'&&row.grant_request===q.grant&&row.owner===right.owner&&row.driver===right.driver);
   batch.push(remove(db,row));
  }
  return commit();
 }
 ok(owner&&driver&&q.uid===((op==='grant'||op==='renew')?owner.sourceKey:driver.sourceKey));
 const holder=state.people[owner.sourceKey],p=state.people[driver.sourceKey],car=holder?.caravan;
 ok(same(holder,owner)&&noTravel(holder)&&car&&q.tenure==='private','当前车主或车辆不适用');
 const conflict=c=>c&&c!==car&&(c.vehicleInstanceId===car.vehicleInstanceId||c.plate===car.plate);
 ok(!Object.values(state.people).some(v=>conflict(v.caravan))&&
  !state.districts.some(d=>d.preowned?.some(conflict)),'车辆编号或车牌冲突');
 validateDriver(q,driver,p);
 if(owner.sourceKey!==driver.sourceKey&&p.caravan)ok(p.caravan.vehicleParking?.status==='parked'&&
  !p.caravan.vehicleParking.pickup&&!p.caravan.familyTrip,'驾驶人已有在用车辆');
 const title=await readRegisteredVehicleKey(db,{ok:true,actor:{...owner,uid:owner.sourceKey},
  epoch:{id:q.epochId,at:q.epochAt},clock:{worldMs:q.worldMs,paused:false},expectedVersion:version});
 ok(title?.tenure==='owned'&&title.vehicleInstanceId===car.vehicleInstanceId);
 const [entry]=familyGarage(family,[{kind:'private',owner,caravan:car}],q.map).cars;
 ok(entry&&car.condition>0&&!car.familyTrip&&!car.vehicleParking?.pickup&&!car.waterIncident?.recoveryDeparturePending);
 const id=entry.id,binding=linkage(q,owner,driver,car);
 // A licence issued through the durable office always takes the guarded
 // path. Older, independently versioned owner adapters remain compatible.
 if(q.licence.evidence){
  const licence=await readFamilyLicence(db,q,driver);
  ok(licence&&licence.evidence===q.licence.evidence&&licence.until===q.licence.until,'驾驶证已变更');
  rights.push(licence.evidence);
  if(['grant','renew','preparePickup','depart'].includes(op)){
   const bay=q.intent?.pose&&legalRegisteredPark(q.map,car,q.intent.pose);
   ok(bay,'停车位置待核验');
   if(bay.kind!=='depot'){
    const permit=await readUsableFamilyParking(db,{...q,city:q.parkingCity??car.city},bay.key,car.model);
    ok(permit&&permit.until>=q.expires,'未取得有效停车许可');
    rights.push(permit.ref);
   }
  }
 }
 const existing=await loadLive(db,id);
 if(op==='grant'){
  if(q.activeSelection)ok(car.vehicleParking.revision===q.originRevision,'车辆停放位置已变更');
  binding.stopKey=await stopKey(q.intent);
  ok(!existing&&entry.bay&&q.consent===true&&q.grant===request&&integer(q.expires)&&
   q.expires>q.worldMs&&q.expires<=car.insuredUntil&&q.expires<=q.licence.until,'请由车主确认有效的用车范围');
  batch.push(stmt(db,`INSERT INTO ${keys}(owner,request,driver,vehicle_id,binding,expires) VALUES(?,?,?,?,?,?)`,
   q.uid,request,driver.sourceKey,id,JSON.stringify(binding),q.expires));
  return commit();
 }
 const right=await get(db,`SELECT * FROM ${keys} WHERE owner=? AND request=? AND driver=? AND vehicle_id=?`,
  owner.sourceKey,q.grant,driver.sourceKey,id);
 // A long stop can outlast consent. Renewal is an explicit act of the
 // same owner for the same still-qualified driver, never a new departure.
 if(op==='renew'){
  if(q.licence.evidence)ok(JSON.parse(right?.binding??'{}').stopKey===await stopKey(q.intent));
  ok(existing?.stage==='driving'&&existing.owner===q.uid&&existing.driver===driver.sourceKey&&
   existing.grant_request===q.grant&&right?.consumed&&q.consent===true&&integer(q.expires)&&
   q.expires>Math.max(right.expires,q.worldMs)&&q.expires<=car.insuredUntil&&q.expires<=q.licence.until);
  const detail=JSON.parse(existing.detail);
  ok(compatible(detail.binding,binding)&&detail.expires===right.expires);
  batch.push(stmt(db,'UPDATE '+keys+' SET expires=? WHERE owner=? AND request=?',q.expires,q.uid,q.grant));
  batch.push(stmt(db,'UPDATE '+live+' SET detail=?,seq=CASE WHEN seq=? THEN seq ELSE -1 END WHERE vehicle_id=?',
   JSON.stringify({...detail,expires:q.expires}),existing.seq,id));
  return commit();
 }
 ok(right&&right.expires>q.worldMs,'未获本次用车授权');
 const reserve=op==='preparePickup',depart=op==='depart';
 let row,session;
 if(reserve||depart){
  ok(JSON.parse(right.binding).stopKey===await stopKey(q.intent),'本次活动或停车位置已变更，请重新授权');
 }
 if(reserve){
  ok(!existing&&!right.consumed&&compatible(JSON.parse(right.binding),binding),'车辆已占用或授权已变更');
  const {drive}=planFamilyStop({state,uid:q.uid,car,world:q.map,intent:q.intent,family});
  ok(drive,'当前活动或目的地车位不适用');
  row={vehicle_id:id,owner:owner.sourceKey,driver:q.uid,grant_request:q.grant,seq:0};
  session={binding,expires:right.expires,activity:drive,distance:0};
  batch.push(stmt(db,`UPDATE ${keys} SET consumed=? WHERE owner=? AND request=? AND consumed IS NULL`,
   request,row.owner,q.grant));
 }else{
  row=existing;
  ok(row&&row.owner===owner.sourceKey&&row.driver===q.uid&&row.grant_request===q.grant&&right.consumed&&
   row.stage===(depart?'reserved':'driving'),'车辆当前未由本人使用');
  session=JSON.parse(row.detail);
  ok(compatible(session.binding,binding)&&session.expires===right.expires);
 }
 if(depart){
  const {drive}=planFamilyStop({state,uid:q.uid,car,world:q.map,intent:q.intent,family});
  ok(drive&&JSON.stringify(drive)===JSON.stringify(session.activity),'出发前活动、岗位或目的地已变化');
 }
 const spot=scene??await atScene(db,q,!reserve);
 const walk=reserve||depart?await pickupWalk(db,q,car,driver,reserve,session):null;
 if((reserve||depart)&&!walk){
  const proof=await readVerifiedFormalObserver(db,q.uid,q,formalMotionEncounterAuthority,depart);
  ok(proof&&proof.actorCid===driver.cid&&proof.actorGeneration===driver.generation,'缺少到车门的正式步行回执');
  spot.footAuthority=proof;
  if(reserve)foot=proof;
 }
 let use=reserve?car:restore(car,session);
 if(walk)use={...use,vehicleParking:{...use.vehicleParking,footHead:walk}};
 holder.caravan=use;
 const frame=frameFor(q,family,owner,p,use,state.people,spot,session);
 frame.request=request;
 frame.peers=await nearby(db,q,spot,state);
 if(depart)frame.pickupId=session.pickup?.id;
 let next=familyTrip(frame,op);
 if(reserve&&foot&&q.confirmAtDoor){
  // The first call already verified a fresh official pedestrian receipt
  // and an actual door. A slow preflight may take a stationary step at
  // that exact head, never at a replacement or at a client-supplied point.
  if(Date.now()-q.nowMs>350){
   const current=await q.confirmAtDoor(foot);
   const now=current&&await readVerifiedFormalObserver(db,q.uid,current,formalMotionEncounterAuthority);
   ok(now&&now.receiptRevision===foot.receiptRevision+1&&now.topologyHash===foot.topologyHash&&
    now.position.every((v,i)=>v===foot.position[i]),'车门位置已变化');
   foot=spot.footAuthority=now;
   spot.serverNow=current.nowMs;
   next=familyTrip(frame,op);
  }
  // No one can switch seats, walk away or replace the signed arrival
  // between the final check and the actual reservation.
  batch.push(stmt(db,`UPDATE ${keys} SET driver=CASE WHEN EXISTS(
   SELECT 1 FROM society_presence WHERE actor=? AND room='street' AND vehicle=0
    AND seen>=? AND x=? AND y=?) THEN driver ELSE NULL END WHERE owner=? AND request=?`,
   q.uid,spot.seen,spot.x,spot.y,row.owner,q.grant));
 }
 if(depart){
  // Commit the first heartbeat at the departure door. A later first
  // movement cannot establish an unrelated position as a new anchor.
  frame.caravan=holder.caravan=next;
  next=familyTrip(frame,'motion');
  session.departedAt=q.worldMs;
 }
 if(!reserve){
  // A concurrent heartbeat must invalidate a prepared park, even though
  // it intentionally did not write the shared world version.
  // A typed NPC has no society_presence account. Protect the shared
  // doorway against live traffic too, in the same short transition CAS.
  const mixed=await db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='world63_family_npc_journeys_v1'").first();
  const dims=models[spot.style];
  const gap=mixed?clearVehicleBays(q,[{pose:spot,radius:Math.ceil(Math.hypot(dims[0],dims[1])*2+2)}],id,q.uid):
   {sql:'1',bind:[]};
  batch.push(stmt(db,`UPDATE ${live} SET seq=CASE WHEN seq=? AND stage=? AND grant_request=?
    AND (${gap.sql}) AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND seen=? AND vehicle=1 AND room='street'
      AND x=? AND y=?) THEN seq ELSE -1 END WHERE vehicle_id=?`,
   row.seq,row.stage,row.grant_request,...gap.bind,q.uid,spot.seen,spot.x,spot.y,id));
  batch.push(remove(db,row));
 }
 if(depart&&walk){
  batch.unshift(stmt(db,`UPDATE ${live} SET seq=CASE WHEN
   CAST(unixepoch('subsec')*1000 AS INTEGER)<=? AND EXISTS(
    SELECT 1 FROM ${walkTable} WHERE driver=? AND request=? AND seq=?)
   THEN seq ELSE -1 END WHERE vehicle_id=?`,session.pickup.expiresAtReal,q.uid,session.walk.request,session.walk.seq,id));
  batch.push(stmt(db,`DELETE FROM ${walkTable} WHERE driver=? AND request=? AND seq=?`,
   q.uid,session.walk.request,session.walk.seq));
  delete session.walk;
 }else if(depart){
  const proof=spot.footAuthority;
  batch.unshift(stmt(db,`UPDATE ${live} SET seq=CASE WHEN
   CAST(unixepoch('subsec')*1000 AS INTEGER)<=? AND EXISTS(
    SELECT 1 FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind='player'
     AND subject_key=? AND seq=? AND last_request=? AND topology_hash=? AND cid=? AND generation=?)
   THEN seq ELSE -1 END WHERE vehicle_id=?`,session.pickup.expiresAtReal,q.epochId,q.epochAt,
   q.uid,proof.receiptRevision,proof.receiptId,q.topologyHash,driver.cid,driver.generation,id));
 }
 if(op==='park'){
  if(q.licence.evidence&&next.vehicleParking.kind!=='depot'){
   const permit=await readUsableFamilyParking(db,{...q,city:q.parkingCity??car.city},next.vehicleParking.key,car.model);
   ok(permit,'未取得实际车位许可');
   rights.push(permit.ref);
  }
  const details={...next.lastFamilyTrip,departedAt:session.departedAt,from:session.trip.origin,
   to:next.vehicleParking.key,distance:session.distance,samples:row.seq,target:session.activity.target,
   binding:session.binding,exit:next.vehicleParking.footHead};
  const title=updateTitle(next,session);
  // The driver's pedestrian receipt is private. It is not the owner's
  // walking location and is not included in the legacy player view.
  delete title.vehicleParking.footHead;
  holder.caravan=title;
  batch.push(stmt(db,`INSERT INTO ${ends}(driver,request,owner,grant_request,vehicle_id,finished_ms,details)
   VALUES(?,?,?,?,?,?,?)`,q.uid,request,row.owner,q.grant,id,q.worldMs,JSON.stringify(details)));
  const route=planLastLeg(q.map,details,title.vehicleParking.pose)??
   {path:[details.exit.position],pose:title.vehicleParking.pose,returning:true};
  batch.push(stmt(db,'DELETE FROM world63_family_vehicle_walk_v1 WHERE driver=?',q.uid));
  batch.push(stmt(db,`INSERT INTO world63_family_vehicle_walk_v1
    (driver,request,seq,real_ms,x,y,next,route) VALUES(?,?,0,?,?,?,1,?)`,
    q.uid,request,q.nowMs,...details.exit.position,JSON.stringify(route)));
 }else{
  holder.caravan=updateTitle(next,session);
  if(walk)delete holder.caravan.vehicleParking.footHead;
  session.binding=linkage(q,owner,driver,holder.caravan);
  after.push(save(db,row,session,reserve?'reserved':'driving'));
 }
 return commit();
}

// Indexed survey of just the two parties. The immutable grant pins both
// civil revisions, so a move away and back cannot revive it.
const motionSource=`FROM ${live} l
 JOIN society_world w ON w.singleton=1
 JOIN society_entities h ON h.kind='people' AND h.entity_id=l.owner AND h.revision<=w.version
 JOIN society_entities d ON d.kind='people' AND d.entity_id=l.driver AND d.revision<=w.version
 JOIN society_pop_members a ON a.epoch_id=? AND a.epoch_at=? AND a.ordinal=json_extract(l.detail,'$.binding.owner.ordinal')
 JOIN society_pop_members b ON b.epoch_id=a.epoch_id AND b.epoch_at=a.epoch_at AND b.ordinal=json_extract(l.detail,'$.binding.driver.ordinal')
 WHERE l.driver=? AND l.grant_request=? AND w.version=? AND json_extract(w.body,'$.now')=?
 AND a.source_kind='player' AND b.source_kind='player' AND a.source_key=l.owner AND b.source_key=l.driver
 AND a.revision=json_extract(l.detail,'$.binding.owner.revision') AND b.revision=json_extract(l.detail,'$.binding.driver.revision')
 AND json_extract(a.current_json,'$.household')=? AND json_extract(b.current_json,'$.household')=?
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=?)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor=''
  AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
  OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) ep
  WHERE ep.request_id=a.epoch_id AND ep.world_ms=a.epoch_at)`;
async function active(db,q){
 const args=[q.epochId,q.epochAt,q.uid,q.grant,q.worldVersion,q.worldMs,q.householdId,q.householdId,q.manifestId??null];
 const row=await get(db,`SELECT l.*,h.body holder,d.body person,
  json_extract(b.current_json,'$.age') age,json_extract(b.current_json,'$.lifeState') lifeState ${motionSource}`,...args);
 ok(row,'未找到当前驾驶人的有效行程');
 const holder=JSON.parse(row.holder),session=JSON.parse(row.detail);
 const p=row.driver===row.owner?holder:JSON.parse(row.person);
 const {owner,driver}=session.binding;
 const car=holder.caravan;
 ok(same(holder,owner)&&same(p,driver)&&car?.vehicleInstanceId===row.vehicle_id&&noTravel(holder)&&
  session.expires>q.worldMs&&compatible(session.binding,linkage(q,owner,driver,car)));
 const m={...driver,age:row.age,lifeState:row.lifeState};
 validateDriver(q,m,p);
 const family={epochId:q.epochId,epochAt:q.epochAt,householdId:q.householdId,members:[owner,m]};
 if(same(owner,m))family.members=[m];
 holder.caravan=restore(car,session);
 return {row,session,holder,p,family,people:{[row.owner]:holder,[row.driver]:p},args};
}

export async function resumeFamilyDrive(db,q,authority){
 trusted(q,authority);
 const {row,holder,p}=await active(db,q);
 const pose=row.stage==='driving'?resumeFamilyTrip(holder.caravan,p,q.map):null;
 return {stage:row.stage,sequence:row.seq,pose};
}

// Only the seated driver may restore the exact accepted motion. An
// occupied lane can be driveable while offering no safe pedestrian exit.
// This never issues a foot receipt, a pickup or permission to disembark.
export async function resumeFamilyCabin(db,q,authority){
 trusted(q,authority);
 const {row,holder,p,session}=await active(db,q);
 ok(row.stage==='driving','当前未在驾驶');
 return verifiedFamilyCabin(q,holder.caravan,p,session.trip?.motion,row.seq);
}

// Private map handoff only after the driver has reached the real door.
// No title, owner ID, location of a remote car or parking ID is disclosed.
export async function readFamilyCabinForMap(db,q,authority){
 trusted(q,authority);
 const {row,holder,p,session}=await active(db,q);
 const car=holder.caravan,model=car.model;
 if(row.stage==='driving')return {...verifiedFamilyCabin(q,car,p,session.trip?.motion,row.seq),model};
 const seat=session.pickup,pose=seat?.pose,original=car.vehicleParking;
 ok(row.stage==='reserved'&&seat?.expiresAtReal>=q.nowMs&&seat.revision===original?.revision&&
  original.status==='parked'&&matches(pose,original.pose,['x','y','angle'])&&
  legalRegisteredPark(q.map,car,pose)?.key===original.key&&car.condition>0&&car.insuredUntil>q.worldMs);
 return {stage:'reserved',model,seat:{x:pose.x,y:pose.y,angle:pose.angle}};
}

export function verifiedFamilyCabin(q,car,p,motion,sequence){
 const pose=motion?.pose;
 const dims=models[fleet[car.model]?.[4]],key=parkingMotionKey(car,p);
 ok(key&&motion?.key===key&&integer(motion.seen)&&dims&&car.condition>0&&car.insuredUntil>q.worldMs&&
  Number.isSafeInteger(pose?.x)&&Number.isSafeInteger(pose?.y)&&Number.isFinite(pose?.angle)&&
  q.map.at(pose.x,pose.y)&&clearDriveHull(q.map,dims,pose.x,pose.y,pose.angle),'原驾驶位置待复核');
 const door=resumeFamilyTrip(car,p,q.map);
 return {stage:'driving',sequence,pose:{x:pose.x,y:pose.y,angle:pose.angle},hasDoor:!!door};
}

export function verifiedFamilyTurn(prior,pose,style){
 const dx=pose.x-prior.pose.x,dy=pose.y-prior.pose.y,travel=Math.hypot(dx,dy);
 // Do not accept lateral translation of a car. Allow reversing, rounded
 // street coordinates and a short turn between successive samples.
 const turn=Math.atan2(Math.sin(pose.angle-prior.pose.angle),Math.cos(pose.angle-prior.pose.angle));
 const halfLength=models[style]?.[0];
 // The shortest allowed turning radius scales with this vehicle's hull.
 // No stationary pivot. Allow for rounding to whole map units and 0.01 rad.
 ok(halfLength>0&&Math.abs(turn)<=Math.min(Math.PI/2,travel?(travel+2)/halfLength+.01:0),'车辆不能原地转向');
 const angle=prior.pose.angle+turn/2;
 ok(Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle))<=2+travel*.25,'驾驶方向与位移不一致');
 return travel;
}

export async function recordFamilyMotion(db,q,expected,authority){
 trusted(q,authority);
 const {row,holder,p,family,people,session,args}=await active(db,q);
 ok(row.stage==='driving'&&integer(expected)&&row.seq===expected,'驾驶进度已更新');
 const spot=await atScene(db,q,true);
 const prior=session.trip.motion;
 const frame=frameFor(q,family,holder,p,holder.caravan,people,spot,session);
 const next=familyTrip(frame,'motion');
 const {pose}=next.familyTrip.motion;
 const travel=verifiedFamilyTurn(prior,pose,spot.style);
 session.distance+=travel;
 // Retain only the start of this segment for the regional occupancy
 // reader. The title and the CAS-governed trip remain the sole authority.
 session.previousMotion={x:prior.pose.x,y:prior.pose.y,seen:prior.seen};
 session.trip=next.familyTrip;
 const data=JSON.stringify(session);
 // Native D1 counts writes made by regional invalidation triggers too.
 // Read only the sequence returned by the unique CAS target.
 const fence=familyRightsFence(q,q.licence.evidence?[q.licence.evidence]:[]);
 const result=await stmt(db,`UPDATE ${live} SET detail=?,seq=seq+1
  WHERE vehicle_id=? AND seq=? AND stage='driving' AND detail=?
   AND EXISTS(SELECT 1 ${motionSource} AND l.vehicle_id=?)
   AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room='street' AND vehicle=1 AND seen=? AND x=? AND y=?) AND (${fence.sql}) RETURNING seq`,
  data,row.vehicle_id,row.seq,row.detail,...args,row.vehicle_id,q.uid,spot.seen,spot.x,spot.y,...fence.bind).first();
 ok(result?.seq===expected+1,'驾驶样本已过期');
 return {sequence:expected+1};
}

// Advance only on explicit foreground steps. No offline distance after a
// disconnect. A clock hold resynchronises time without changing location.
export async function familyArrival(db,q,command,authority){
 trusted(q,authority);
 const {op,expected}=command??{};
 ok(['read','advance','hold','turnBack','handoff'].includes(op)&&Object.keys(command).every(k=>['op','expected'].includes(k)));
 const row=await get(db,`SELECT t.*,e.details,p.body person,f.body firm FROM world63_family_vehicle_walk_v1 t
  JOIN ${ends} e USING(driver,request)
  JOIN society_entities p ON p.kind='people' AND p.entity_id=t.driver
  LEFT JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(json_extract(p.body,'$.firm') AS TEXT)
  JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
  WHERE t.driver=? AND e.grant_request=? AND NOT EXISTS(SELECT 1 FROM ${live} l WHERE l.driver=t.driver)`,
  q.worldVersion,q.worldMs,q.uid,q.grant);
 if(!row)return null;
 const details=JSON.parse(row.details),person=JSON.parse(row.person);
 ok(same(person,details.binding.driver)&&noTravel(person)&&matches(q,details.binding,['epochId','epochAt','topologyHash']));
 const state={people:{[q.uid]:person},firms:{[person.firm]:JSON.parse(row.firm)}};
 const display=r=>walkView(r,details,state,q.uid,q.map);
 if(op==='read')return display(row);
 ok(integer(expected)&&expected===row.seq,'步行进度已更新');
 ok(!person.work&&!person.assignment,'当前活动尚未结束');
 if(op==='handoff'){
  // Never overwrite the formal pedestrian head. Its owner must already
  // have committed an independently verified arrival at this exact point.
  const proof=await readVerifiedFormalObserver(db,q.uid,q,formalMotionEncounterAuthority);
  ok(proof&&proof.actorCid===person.cid&&proof.actorGeneration===person.generation&&
   proof.position[0]===row.x&&proof.position[1]===row.y,'正式步行位置尚未衔接');
  const result=await stmt(db,`DELETE FROM ${walkTable} WHERE driver=? AND request=? AND seq=?
   AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?)
   AND NOT EXISTS(SELECT 1 FROM ${live} l WHERE l.driver=?)
   AND EXISTS(SELECT 1 FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind='player'
    AND subject_key=? AND cid=? AND generation=? AND seq=? AND last_request=? AND topology_hash=? AND x=? AND y=?
    AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN real_ms-50 AND real_ms+2000) RETURNING seq`,
   q.uid,row.request,expected,q.worldVersion,q.worldMs,q.uid,q.epochId,q.epochAt,q.uid,person.cid,person.generation,
   proof.receiptRevision,proof.receiptId,q.topologyHash,row.x,row.y).first();
  ok(result?.seq===expected,'步行进度已更新');
  return {handedOff:true};
 }
 const elapsed=q.nowMs-row.real_ms;
 if(op==='advance'){
  ok(row.next<JSON.parse(row.route).path.length,'已到达步行终点');
  // Retain the clock anchor for rapid input. A same-position read is not
  // a movement commit and cannot consume the interval or create an arrival.
  if(elapsed>=0&&elapsed<100)return display(row);
 }
 ok(elapsed>0,'步行时钟尚未推进');
 const turning=op==='turnBack';
 const route=turning?JSON.stringify(returnPath(row)):row.route;
 const {point:[x,y],index}=turning?{point:[row.x,row.y],index:1}:continueLastLeg(q.map,row,details,q.nowMs,op==='hold');
 const result=await stmt(db,`UPDATE world63_family_vehicle_walk_v1 SET seq=seq+1,real_ms=?,x=?,y=?,next=?,route=?
  WHERE driver=? AND request=? AND seq=? AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
  AND NOT EXISTS(SELECT 1 FROM ${live} l WHERE l.driver=?) RETURNING seq`,
  q.nowMs,x,y,index,route,q.uid,row.request,expected,q.worldVersion,q.uid).first();
 ok(result?.seq===expected+1,'步行进度已更新');
 return display({...row,x,y,route,next:index,seq:expected+1});
}

// Narrow projection for an authenticated owner or borrower. No identifier,
// trip record, coordinates, ledger or other household data leaves this view.
export async function familyDriveCard(db,q,authority){
 trusted(q,authority);
 const family=await readFamily(db,q);
 ok(family);
 const owner=member(family,q.ownerOrdinal),driver=member(family,q.driverOrdinal);
 ok(owner&&driver&&[owner.sourceKey,driver.sourceKey].includes(q.uid));
 const mine=q.uid===owner.sourceKey,canDrive=q.uid===driver.sourceKey;
 const key=await get(db,`SELECT * FROM ${keys} WHERE owner=? AND request=? AND driver=?`,
  owner.sourceKey,q.grant,driver.sourceKey);
 const title=await readRegisteredVehicleKey(db,{ok:true,actor:{...owner,uid:owner.sourceKey},
  epoch:{id:q.epochId,at:q.epochAt},clock:{worldMs:q.worldMs,paused:false},expectedVersion:q.worldVersion});
 const busy={phase:'unavailable',actions:[]};
 if(title?.tenure!=='owned'||q.tenure!=='private'||key&&key.vehicle_id!==title.vehicleInstanceId)return busy;
 const row=await loadLive(db,title.vehicleInstanceId);
 if(row){
  if(row.grant_request!==q.grant||row.driver!==driver.sourceKey||row.owner!==owner.sourceKey)return busy;
  if(row.stage==='reserved'){
   const pending=JSON.parse(row.detail);
   const ready=canDrive&&pending.pickup?.expiresAtReal>=q.nowMs&&key?.expires>q.worldMs;
   return {phase:ready?'reserved':'pending',actions:ready?['depart','cancel']:['cancel']};
  }
  if(key?.expires<=q.worldMs)return {phase:'expired',actions:mine?['renew']:[]};
  return {phase:'driving',actions:canDrive?['park']:[]};
 }
 if(!key)return mine?{phase:'available',actions:['grant']}:{phase:'waiting',actions:[]};
 if(!key.consumed&&key.expires>q.worldMs)return {phase:'offered',
  actions:[...(canDrive?['preparePickup']:[]),...(mine?['revoke']:[])]};
 const last=await get(db,`SELECT request FROM ${ends} WHERE driver=? AND owner=? AND grant_request=?`,
  driver.sourceKey,owner.sourceKey,q.grant);
 if(!last)return busy;
 const walking=canDrive?await familyArrival(db,q,{op:'read'},authority):null;
 if(walking?.returning)return {phase:walking.atDoor?'door':'returning',actions:[]};
 if(walking?.atEntrance)return {phase:'entrance',actions:['turnBack']};
 return {phase:'parked',actions:[]};
}
