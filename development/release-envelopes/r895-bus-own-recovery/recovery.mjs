// Private original bus durable seat/frame read bridge. No public route or write.
// A clock label/schedule cannot prove a physical frame, departure or arrival.
export const originalBusRecoveryAuthority=Symbol('internal original ordinary bus recovery');
const T=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,F=x=>Number.isFinite(x),same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const denied=reason=>({ok:false,reason,seatAuthority:false,authorizesBoard:false,authorizesRelease:false,writes:0});
const info=(s,more={})=>({ok:true,state:s,seatAuthority:false,authorizesBoard:false,authorizesRelease:false,writes:0,...more});
export async function readOriginalFormalHandoff(env,a,q,cap){
 if(cap!==originalBusRecoveryAuthority||!env?.XILE_DB?.prepare||!a?.epoch||!T(a.epoch.id)||!N(a.epoch.at,1))return null;
 const db=env.XILE_DB;
 try{
 if(q.mode==='released'){
  const row=await db.prepare(`SELECT h.x,h.y,h.last_request,h.seq,b.closed_receipt,i.arrival_receipt,i.x arrival_x,i.y arrival_y, ar.request_id arrival_request
 FROM world63_bus_formal_arrival_v1 i JOIN world63_bus_formal_handoff_v1 b USING(handoff_id)
 JOIN world63_formal_motion_receipts ar ON ar.epoch_id=b.epoch_id AND ar.epoch_at=b.epoch_at AND ar.subject_kind='player' AND ar.subject_key=b.uid AND ar.cid=b.cid AND ar.generation=b.generation AND ar.request_id=i.arrival_receipt AND ar.kind='verified-arrival-anchor' AND ar.source_receipt='bus-arrival:'||i.lease_id
 JOIN world63_formal_motion_heads h ON h.epoch_id=b.epoch_id AND h.epoch_at=b.epoch_at AND h.subject_kind='player' AND h.subject_key=b.uid AND h.cid=b.cid AND h.generation=b.generation
 JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y
 WHERE b.epoch_id=? AND b.epoch_at=? AND b.uid=? AND b.cid=? AND b.generation=? AND i.lease_id=? AND b.closed_receipt=i.arrival_receipt AND h.seq>=ar.expected_seq+1`).bind(a.epoch.id,a.epoch.at,a.uid,a.cid,a.generation,q.leaseId).first();
  return row?{verified:true,position:{x:row.x,y:row.y},atArrival:row.last_request===row.arrival_receipt&&row.x===row.arrival_x&&row.y===row.arrival_y}:null;
 }
 const b=await db.prepare(`SELECT b.handoff_id FROM world63_bus_formal_handoff_v1 b JOIN world63_formal_motion_heads h ON h.epoch_id=b.epoch_id AND h.epoch_at=b.epoch_at AND h.subject_kind='player' AND h.subject_key=b.uid AND h.cid=b.cid AND h.generation=b.generation AND h.seq=b.head_seq AND h.last_request=b.head_receipt AND h.x=b.origin_x AND h.y=b.origin_y AND h.topology_hash=b.topology_hash
 JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y
 JOIN world63_bus_motion m ON m.uid=b.uid AND m.cid=b.cid AND m.generation=b.generation AND m.world_epoch=b.epoch_id||':'||b.epoch_at AND m.topology=b.bus_geometry AND m.revision=b.clock_revision
 WHERE b.epoch_id=? AND b.epoch_at=? AND b.uid=? AND b.cid=? AND b.generation=? AND b.closed_receipt IS NULL AND ((?='foot' AND m.lease IS NULL AND m.receipt=?) OR (?='riding' AND m.lease=? AND m.receipt=?))`).bind(a.epoch.id,a.epoch.at,a.uid,a.cid,a.generation,q.mode,q.footReceipt??'',q.mode,q.leaseId??'',q.boardingReceipt??'').first();
 return b?{verified:true}:null;
 }catch{return null}
}
const source=`SELECT r.lease_id,r.boarding_receipt,r.vehicle_id,r.seat_id,r.route_key,r.cycle,r.from_stop,r.to_stop,r.geometry_digest,r.clock_revision,r.arrival_phase,r.boarded_motion_ms,r.boarded_world_ms,r.delivered_motion_ms,r.delivered_world_ms,r.curb_x,r.curb_y,
 b.lease_id board_evidence,m.lease active_lease,m.receipt motion_receipt,m.x,m.y,m.motion_ms cursor_motion_ms,m.world_ms cursor_world_ms,
 w.lease_id arrival_window,w.opened_motion_ms,w.opened_world_ms,
 f.capture_id,f.world_version frame_world_version,f.world_ms frame_world_ms,f.motion_ms frame_motion_ms,f.revision frame_revision,f.surface_version frame_surface_version,f.body frame_body,s.body surface_body,s.token surface_token,s.world_version surface_world_version,s.revision surface_revision,s.motion_ms surface_motion_ms,s.surface_version
 FROM world63_confirmed_bus_rides r
 JOIN world63_bus_board_evidence b ON b.lease_id=r.lease_id
 JOIN world63_bus_motion m ON m.uid=r.uid AND m.cid=r.cid AND m.generation=r.generation AND m.world_epoch=r.world_epoch
 LEFT JOIN world63_bus_arrival_windows w ON w.lease_id=r.lease_id
 LEFT JOIN world63_bus_vehicle_frames f ON f.world_epoch=r.world_epoch AND f.vehicle_id=r.vehicle_id
 LEFT JOIN world63_bus_surfaces s ON s.world_epoch=f.world_epoch AND s.vehicle_id=f.vehicle_id AND s.token=json_extract(f.body,'$.surfaceToken')
 WHERE r.uid=? AND r.cid=? AND r.generation=? AND r.world_epoch=? AND r.topology_version='apricot-city-v2/verified-frame/1'
 AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
 AND EXISTS(SELECT 1 FROM society_entities p WHERE p.kind='people' AND p.entity_id=r.uid AND p.revision<=? AND json_extract(p.body,'$.cid')=r.cid AND json_extract(p.body,'$.generation')=r.generation)
 ORDER BY r.delivered_motion_ms IS NULL DESC,r.boarded_motion_ms DESC LIMIT 2`;
const foot=`SELECT m.receipt,m.seq,m.x,m.y,m.lease,w.route,w.receipt waiting_receipt FROM world63_bus_motion m LEFT JOIN world63_bus_wait w ON w.receipt=m.receipt WHERE m.uid=? AND m.cid=? AND m.generation=? AND m.world_epoch=? AND m.revision=?`;
// sessionActor must be the existing private owner authorization function (not
// a request body). readFormalHandoff independently verifies canonical formal
// foot/ride handoff; this bridge never supplies a fallback from browser state.
export function createOriginalBusRecovery({sessionActor,readFormalHandoff=(env,a,q)=>readOriginalFormalHandoff(env,a,q,originalBusRecoveryAuthority)}={},authority){
 if(authority!==originalBusRecoveryAuthority||typeof sessionActor!=='function'||typeof readFormalHandoff!=='function')return null;
 return Object.freeze({async read(request,env,cap){
 if(cap!==originalBusRecoveryAuthority)return denied('owner-required');
 try{
 const a=await sessionActor(request,env),db=env?.XILE_DB;
 if(!a?.ok||!db?.prepare||!T(a.uid)||!T(a.cid)||!N(a.generation,1)||!T(a.worldEpoch)||!N(a.expectedVersion,1)||!N(a.clock?.revision,1)||!N(a.clock.motionMs)||!N(a.clock.worldMs))return denied('formal-session-missing');
 const query=()=>db.prepare(source).bind(a.uid,a.cid,a.generation,a.worldEpoch,a.expectedVersion,a.expectedVersion).all(),rows=(await query()).results;
 if(!Array.isArray(rows)||rows.filter(r=>r.delivered_motion_ms===null).length>1)return denied('ride-source-conflict');
 const r=rows[0];let result,postRead=async()=>true;
 if(!r){
 const m=await db.prepare(foot).bind(a.uid,a.cid,a.generation,a.worldEpoch,a.clock.revision).first();
 if(!m||m.lease!==null||!T(m.receipt)||!F(m.x)||!F(m.y))return denied('formal-foot-source-unavailable');
 if((await readFormalHandoff(env,a,{mode:'foot',footReceipt:m.receipt,x:m.x,y:m.y}))?.verified!==true)return denied('canonical-foot-unavailable');
 postRead=async()=>JSON.stringify(await db.prepare(foot).bind(a.uid,a.cid,a.generation,a.worldEpoch,a.clock.revision).first())===JSON.stringify(m)&&(await readFormalHandoff(env,a,{mode:'foot',footReceipt:m.receipt,x:m.x,y:m.y}))?.verified===true;
 result=info(m.waiting_receipt===m.receipt&&T(m.route)?'waiting':'walking',{position:{x:m.x,y:m.y},...(m.waiting_receipt===m.receipt&&T(m.route)?{route:m.route}:{})});
 }else if(!T(r.lease_id)||r.board_evidence!==r.lease_id||!T(r.boarding_receipt)||!T(r.vehicle_id)||!T(r.seat_id)||!T(r.route_key)||!N(r.cycle)||!N(r.boarded_motion_ms)||!N(r.boarded_world_ms)||!F(r.arrival_phase)||r.arrival_phase<=r.boarded_motion_ms||r.clock_revision!==a.clock.revision)return denied('original-seat-evidence-missing');
 else{
 const stable={leaseId:r.lease_id,seatId:r.seat_id,vehicleId:r.vehicle_id,route:r.route_key,cycle:r.cycle,from:r.from_stop,to:r.to_stop};
 if(r.delivered_motion_ms!==null){
 // Only the actual exit receipt may return arrived. A later legitimate
 // walk/wait may have advanced the foot cursor; never rewind it to curb.
 if(!N(r.delivered_motion_ms)||!N(r.delivered_world_ms)||r.delivered_motion_ms<r.arrival_phase||r.delivered_motion_ms>a.clock.motionMs||r.delivered_world_ms>a.clock.worldMs||r.active_lease!==null||!F(r.x)||!F(r.y)||r.cursor_motion_ms<r.delivered_motion_ms)return denied('original-release-evidence-missing');
 const handoff=await readFormalHandoff(env,a,{mode:'released',leaseId:r.lease_id,boardingReceipt:r.boarding_receipt,exitReceipt:'exit:'+r.lease_id,footReceipt:r.motion_receipt,x:r.x,y:r.y});if(handoff?.verified!==true||!F(handoff.position?.x)||!F(handoff.position?.y))return denied('canonical-release-unavailable');
 postRead=async()=>JSON.stringify(await readFormalHandoff(env,a,{mode:'released',leaseId:r.lease_id,boardingReceipt:r.boarding_receipt,exitReceipt:'exit:'+r.lease_id,footReceipt:r.motion_receipt,x:r.x,y:r.y}))===JSON.stringify(handoff);
 result=handoff.atArrival===true&&r.motion_receipt==='exit:'+r.lease_id&&handoff.position.x===r.curb_x&&handoff.position.y===r.curb_y?info('arrived',{...stable,position:handoff.position,released:true}):info('walking',{position:handoff.position,priorLeaseId:r.lease_id,released:true});
 }else{
 if(r.active_lease!==r.lease_id||r.motion_receipt!==r.boarding_receipt||r.x!==null||r.y!==null||(await readFormalHandoff(env,a,{mode:'riding',leaseId:r.lease_id,boardingReceipt:r.boarding_receipt}))?.verified!==true)return denied('canonical-seat-handoff-unavailable');
 postRead=async()=>(await readFormalHandoff(env,a,{mode:'riding',leaseId:r.lease_id,boardingReceipt:r.boarding_receipt}))?.verified===true;
 const reached=r.arrival_window===r.lease_id&&N(r.opened_motion_ms)&&N(r.opened_world_ms)&&r.opened_motion_ms>=r.arrival_phase&&r.opened_motion_ms<=a.clock.motionMs&&r.opened_world_ms<=a.clock.worldMs;
 if(reached)result=info('awaiting-exit',{...stable,arrivalProved:true});
 else if(a.clock.motionMs>=r.arrival_phase)result=info('awaiting-verified-arrival',{...stable,arrivalProved:false});
 else{
 const b=parse(r.frame_body),s=parse(r.surface_body);
 const verified=T(r.capture_id)&&r.frame_world_version===a.expectedVersion&&r.frame_revision===a.clock.revision&&N(r.frame_motion_ms)&&r.frame_motion_ms>=r.boarded_motion_ms&&r.frame_motion_ms<=a.clock.motionMs&&a.clock.motionMs-r.frame_motion_ms<=200&&r.frame_world_ms<=a.clock.worldMs&&b?.source==='committed-vehicle-frame'&&b.vehicleId===r.vehicle_id&&b.route===r.route_key&&b.cycle===r.cycle&&b.motionMs===r.frame_motion_ms&&F(b.x)&&F(b.y)&&F(b.angle)&&b.safe===true&&r.surface_token===b.surfaceToken&&r.surface_world_version===r.frame_world_version&&r.surface_revision===r.frame_revision&&r.surface_motion_ms===r.frame_motion_ms&&r.surface_version===r.frame_surface_version&&s?.route===r.route_key&&s.cycle===r.cycle;
 result=verified?info('riding',{...stable,frameId:r.capture_id,position:{x:b.x,y:b.y,angle:b.angle},frameMotionMs:r.frame_motion_ms}):info('riding-awaiting-frame',{...stable,arrivalProved:false});
 }
 }
 }
 const again=await sessionActor(request,env);if(!again?.ok||!same(a,again,['uid','cid','generation','worldEpoch','expectedVersion'])||again.clock?.revision!==a.clock.revision||again.clock.motionMs<a.clock.motionMs||again.clock.motionMs-a.clock.motionMs>200||again.clock.worldMs<a.clock.worldMs||JSON.stringify((await query()).results)!==JSON.stringify(rows)||!await postRead())return denied('source-advanced-retry');
 return result;
 }catch{return denied('original-seat-source-unavailable')}
 }});
}
