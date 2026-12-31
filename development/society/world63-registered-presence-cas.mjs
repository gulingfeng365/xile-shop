// Exact existing registered parking presence and commit CAS; no new table,
// physical source or permission. Call only after existing owner validation.
export function createRegisteredParkingRegionCAS(){
 const parse=s=>{try{return typeof s==='string'?JSON.parse(s):s??null}catch{return null}};
 const N=n=>Number.isSafeInteger(n)&&n>=0,txt=s=>typeof s==='string'&&s.length>0;
 const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
 const epoch=v=>{const p=parse(v);return p&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(p.id)&&N(p.worldMs)&&p.worldMs>0?p:null};
 const bound=(a,b)=>{
  const q=[a,b].filter(v=>v!=null);if(!q.length||q.some(v=>!pose(v)))return null;
  return [Math.min(...q.map(v=>v.x))-1536,Math.max(...q.map(v=>v.x))+1536,Math.min(...q.map(v=>v.y))-1536,Math.max(...q.map(v=>v.y))+1536]
 };
 const matchBounds=(alias,b)=>b?{sql:' AND '+alias+'.max_x>=? AND '+alias+'.min_x<=? AND '+alias+'.max_y>=? AND '+alias+'.min_y<=?',bind:b}:{sql:'',bind:[]};
 const currentEpoch=`(SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=? AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=?`;
 const regionFence=(ep,b)=>{
  const r=matchBounds('h',b);
  return {sql:`NOT EXISTS(SELECT 1 FROM world63_region_frame_head_v1 h JOIN world63_region_lease_cell_v1 c ON c.epoch_id=h.epoch_id AND c.epoch_at=h.epoch_at AND c.cell_key=h.cell_key JOIN world63_region_lease_v1 l USING(lease_id) LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id)
   WHERE h.epoch_id=? AND h.epoch_at=? AND o.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)`+r.sql+')',bind:[ep.id,ep.worldMs,...r.bind]};
 };
 const regionWrites=(db,plan)=>{
  if(!plan)return [];
  const r=matchBounds('world63_region_source_watermark_v1',plan.bounds),h=matchBounds('world63_region_frame_head_v1',plan.bounds),scope=[plan.epoch.id,plan.epoch.worldMs];
  return [db.prepare("UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE category='private-commercial-moving' AND valid=1 AND epoch_id=? AND epoch_at=?"+r.sql).bind(...scope,...r.bind),
   db.prepare('UPDATE world63_region_frame_head_v1 SET valid=0 WHERE valid=1 AND epoch_id=? AND epoch_at=?'+h.sql).bind(...scope,...h.bind)]
 };
 const combine=(a,b)=>!a?b:!b?a:{sql:'('+a.sql+') AND ('+b.sql+')',bind:[...a.bind,...b.bind]};
 const motionChanged=(prior,next)=>JSON.stringify(parse(prior))!==JSON.stringify(next??null);
 const regionPlan=(ep,prior,next)=>{const old=parse(prior);if(!motionChanged(prior,next))return null;return {epoch:ep,bounds:(prior!=null&&!pose(old?.pose)||next!=null&&!pose(next?.pose))?null:bound(old?.pose??null,next?.pose??null)}};
 const engaged=c=>!!(parse(c?.caravan)?.vehicleParking||c?.registeredMotion!=null);
 // Whole original authenticated title and the exact previous paired row,
 // not merely same timestamp, prevent a concurrent title/role/pose change
 // from committing an old movement marker. The NOT NULL guard in the first
 // INSERT makes stale read roll back **both** writes and any regional changes.
 function snapshotFence(actor,c){
  const ep=epoch(c.deskEpoch);if(!ep||!txt(c.cid))throw Error('registered-vehicle-context-unavailable');
  return {epoch:ep,sql:`EXISTS(SELECT 1 FROM society_entities p WHERE p.kind='people' AND p.entity_id=? AND json_extract(p.body,'$.cid') IS ? AND json_extract(p.body,'$.generation') IS ? AND json_extract(p.body,'$.caravan') IS ?)
    AND (SELECT p.seen FROM society_presence p WHERE p.actor=?) IS ?
    AND (SELECT p.room FROM society_presence p WHERE p.actor=?) IS ?
    AND (SELECT p.x FROM society_presence p WHERE p.actor=?) IS ?
    AND (SELECT p.y FROM society_presence p WHERE p.actor=?) IS ?
    AND (SELECT p.vehicle FROM society_presence p WHERE p.actor=?) IS ?
    AND (SELECT o.detail FROM society_outfits o WHERE o.actor=?) IS ? AND `+currentEpoch,
    bind:[actor,c.cid,c.generation??null,c.caravan??null,actor,c.seen??null,actor,c.registeredPriorRoom??null,actor,c.registeredPriorX??null,actor,c.registeredPriorY??null,actor,c.registeredPriorVehicle??null,actor,c.registeredPriorOutfit??null,ep.id,ep.worldMs]};
 }
 async function write(db,actor,c,next,detail,alias){
  let g=snapshotFence(actor,c);
  const plan=regionPlan(g.epoch,c.registeredMotion,detail.registeredMotion??null);
  if(plan)g=combine(g,regionFence(plan.epoch,plan.bounds));
  const result=await db.batch([
   db.prepare(`INSERT INTO society_presence VALUES(?,?,CASE WHEN `+g.sql+` THEN ? ELSE NULL END,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias`).bind(actor,alias,...g.bind,next.room,next.x,next.y,next.vehicle,next.seen),
   db.prepare('INSERT INTO society_outfits VALUES(?,?) ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail').bind(actor,JSON.stringify(detail)),
   ...regionWrites(db,plan)]);
  const out=result?.[0]?.results?.[0];if(result?.length!==(plan?4:2)||result.some(r=>r.success!==true)||!txt(out?.alias))throw Error('registered-vehicle-paired-result-unavailable');return out;
 }
 const snapshotSelect=`SELECT json_extract(p.body,'$.cid') cid,json_extract(p.body,'$.generation') generation,json_extract(p.body,'$.caravan') caravan,
 (SELECT json_object('id',request_id,'worldMs',world_ms) FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) deskEpoch,
 q.alias registeredAlias,q.seen,q.room registeredPriorRoom,q.x registeredPriorX,q.y registeredPriorY,q.vehicle registeredPriorVehicle,
 o.detail registeredPriorOutfit,json_extract(o.detail,'$.registeredMotion') registeredMotion
 FROM (SELECT ? actor) u LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=u.actor
 LEFT JOIN society_presence q ON q.actor=u.actor LEFT JOIN society_outfits o ON o.actor=u.actor`;
 // An opaque comparison value, never a login, position or movement grant.
 // Bind the actual persisted frame rather than relying on a millisecond alone.
 async function leaveReceipt(actor,c,alias,frame){
  const ep=epoch(c?.deskEpoch);
  if(!ep||!txt(c.cid)||!txt(alias)||!N(frame?.seen)||!frame.seen)return null;
  const bytes=new TextEncoder().encode(JSON.stringify(['presence-leave-v1',actor,c.cid,c.generation??null,
   ep.id,ep.worldMs,alias,frame.seen,frame.room,frame.x,frame.y,frame.vehicle]));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 }
 async function leave(db,actor,leaveIf){
  // Old tabs have no comparison value. Let their short display timeout
  // elapse rather than clearing a newer tab's sample on their behalf.
  if(!txt(leaveIf)||!/^[a-f0-9]{64}$/.test(leaveIf))return null;
  const c=await db.prepare(snapshotSelect).bind(actor).first();
  if(!N(c?.seen)||!c.seen||!txt(c.registeredAlias))return null;
  // A receipt is only a veto. The authenticated actor and all physical
  // data come from the original server snapshot, never the request.
  if(leaveIf!==await leaveReceipt(actor,c,c.registeredAlias,{seen:c.seen,room:c.registeredPriorRoom,
    x:c.registeredPriorX,y:c.registeredPriorY,vehicle:c.registeredPriorVehicle}))return null;
  const priorFence=snapshotFence(actor,c);
  let g=combine(priorFence,{sql:'alias=?',bind:[c.registeredAlias]});
  if(!engaged(c)){
   // A new heartbeat or a transition to driving can race the first read.
   // A newer presence wins without invalidating its regional observations.
   return db.prepare('UPDATE society_presence SET seen=0 WHERE actor=? AND '+g.sql).bind(actor,...g.bind).run();
  }
  const prior=parse(c.registeredMotion),plan=prior?{epoch:priorFence.epoch,bounds:bound(prior.pose,null)}:null;
  if(plan)g=combine(g,regionFence(plan.epoch,plan.bounds));
  const batch=await db.batch([db.prepare('UPDATE society_presence SET seen=CASE WHEN '+g.sql+' THEN 0 ELSE NULL END WHERE actor=?').bind(...g.bind,actor),...regionWrites(db,plan)]);
  if(!Array.isArray(batch)||batch.length!==(plan?3:1)||batch.some(r=>r.success!==true))throw Error('registered-vehicle-leave-unavailable');return batch[0];
 }
 // Final owner action guard. The old j7 world CAS remains in charge of titles,
 // rights, money and receipt. This separately pins physical presence/registered
 // marker because those rows are updated outside the world version.
 function parkingCommit(actor,spot,person,command,rawMotion){
  if(!['preparePickup','depart','park','startArrivalFoot'].includes(command?.op)||!txt(actor)||!txt(person?.cid)||!N(spot?.seen))return null;
  const ep=epoch(spot.parkingContext&&{id:spot.parkingContext.epochId,worldMs:spot.parkingContext.epochAt})??epoch(spot.footAuthority&&{id:spot.footAuthority.epochId,worldMs:spot.footAuthority.epochAt});
  const next=command.op==='park'||command.op==='depart',plan=next&&ep?{epoch:ep,bounds:bound(person.caravan?.vehicleParking?.pose??null,{x:spot.x,y:spot.y,angle:spot.angle})}:null;
  // Require actual epoch for title transitions and exact observed physical
  // frame still fresh at commit. No caller coordinates or title reconstructed.
  if(next&&!plan)return null;
  let fence={sql:`EXISTS(SELECT 1 FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor
    JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor WHERE p.actor=? AND p.room=? AND p.x=? AND p.y=? AND p.vehicle=? AND p.seen=?
    AND json_extract(e.body,'$.cid') IS ? AND json_extract(e.body,'$.generation') IS ?
    AND json_extract(o.detail,'$.style') IS ? AND json_extract(o.detail,'$.angle') IS ? AND json_extract(o.detail,'$.registeredMotion') IS ?
    AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN p.seen AND p.seen+5000)`,
    bind:[actor,spot.room,spot.x,spot.y,spot.vehicle,spot.seen,person.cid,person.generation??null,spot.style??null,spot.angle??null,rawMotion??null]};
  if(ep)fence=combine(fence,{sql:currentEpoch,bind:[ep.id,ep.worldMs]});
  if(plan)fence=combine(fence,regionFence(plan.epoch,plan.bounds));
  return {fence,plan};
 }
 return {engaged,write,leave,leaveReceipt,parkingCommit,regionWrites,combine,snapshotSelect};
}
