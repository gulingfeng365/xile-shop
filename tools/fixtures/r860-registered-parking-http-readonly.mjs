export default async()=>{// Exact existing registered parking presence and commit CAS; no new table,
// physical source or permission. Call only after existing owner validation.
function createRegisteredParkingRegionCAS(){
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
 q.seen,q.room registeredPriorRoom,q.x registeredPriorX,q.y registeredPriorY,q.vehicle registeredPriorVehicle,
 o.detail registeredPriorOutfit,json_extract(o.detail,'$.registeredMotion') registeredMotion
 FROM (SELECT ? actor) u LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=u.actor
 LEFT JOIN society_presence q ON q.actor=u.actor LEFT JOIN society_outfits o ON o.actor=u.actor`;
 async function leave(db,actor){
  const c=await db.prepare(snapshotSelect).bind(actor).first();
  if(!engaged(c))return db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').bind(actor).run();
  if(c.seen==null||c.seen===0)return null;
  let g=snapshotFence(actor,c);const prior=parse(c.registeredMotion),plan=prior?{epoch:g.epoch,bounds:bound(prior.pose,null)}:null;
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
 return {engaged,write,leave,parkingCommit,regionWrites,combine,snapshotSelect};
}

const r857RegisteredCASParent='72f9770d2bb09602be2e42066f5184b5224bb93112cfab90c756072a2dc5ba75';

function replaceRegisteredParkingCASAnchors(host,edits=[]){
 const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique registered parking CAS anchor: '+a.slice(0,120));edits.push([a,b]);return s.replace(a,()=>b)};
 let s=one(host,'async function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false){','const _xlRegisteredParkingCAS=('+createRegisteredParkingRegionCAS.toString()+')();\nasync function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false){');
 s=one(s,'if(n.leave===!0)return await e.prepare("UPDATE society_presence SET seen=0 WHERE actor=?").bind(t).run(),{nearby:[]};let{room:s', 'if(n.leave===!0){if(xileFormalParking)await _xlRegisteredParkingCAS.leave(e,t);else await e.prepare("UPDATE society_presence SET seen=0 WHERE actor=?").bind(t).run();return{nearby:[]}}let{room:s');
 const oldSelect="json_extract(e.body,'$.social') AS social,json_extract(e.body,'$.caravan') AS caravan,";
 // Only add new aliases before p.seen, so the existing career/scoped
 // presence guard can be composed without replacing its own fields.
 s=one(s,oldSelect,oldSelect+"p.room AS registeredPriorRoom,p.x AS registeredPriorX,p.y AS registeredPriorY,p.vehicle AS registeredPriorVehicle,o.detail AS registeredPriorOutfit,");
 const oldWrite=`let h=await e.prepare(\`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,
   vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias\`).bind(t,crypto.randomUUID(),s,a,A,Number(d),r).first();await e.prepare(\`INSERT INTO society_outfits VALUES(?,?)
   ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail\`).bind(t,JSON.stringify(m)).run();`;
 const newWrite="let h;if(xileFormalParking&&_xlRegisteredParkingCAS.engaged(c)){h=await _xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID())}else{"+oldWrite.replace('let h=','h=')+"}";
 s=one(s,oldWrite,newWrite);
 const raw='  if(motion)m.registeredMotion=motion;';
 s=one(s,raw,'  if(d&&n.parkingDriving===!0&&!_xileVehicleWater.permittedWaterPose(title,m.style,{x:a,y:A,angle:m.angle})&&(!motion||motion.seen!==r||motion.pose?.x!==a||motion.pose?.y!==A||motion.pose?.angle!==m.angle))throw new d0("登记车辆移动未通过实际道路与位置校验，未保存本次位置");\n'+raw);
 s=one(s,'if(xileFormalParking)await _xlRegisteredParkingCAS.leave(e,t);','if(xileFormalParking){try{await _xlRegisteredParkingCAS.leave(e,t)}catch(err){if(/NOT NULL constraint failed: society_presence\\.seen/.test(String(err?.message)))throw new d0("登记车辆状态或区域同步已变化，请稍后重试");throw err}}');
 s=one(s,'h=await _xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID())','try{h=await _xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID())}catch(err){if(/NOT NULL constraint failed: society_presence\\.room/.test(String(err?.message)))throw new d0("登记车辆状态或区域同步已变化，请稍后重试");throw err}');
 s=one(s,'parkingFence,__g10QaFence1147,__g10QaArmorFence;', 'parkingFence,registeredParkingRegion=null,registeredParkingCommit=false,__g10QaFence1147,__g10QaArmorFence;');
 s=one(s,'if(S){S.registeredMotion=JSON.parse(S.motion||"null");delete S.motion;S.serverNow=Date.now();','if(S){const _registeredRawMotion=S.motion;S.registeredMotion=JSON.parse(S.motion||"null");delete S.motion;S.serverNow=Date.now();');
 const ownFence='if(S.parkingContext?.staticMotionFence)parkingFence=_xileParkingRuntime.combineParkingFences(parkingFence,_xileParkingRuntime.parkingContextFence(S.parkingContext));';
 s=one(s,ownFence,ownFence+`\n  if(e[u2]===!0&&["preparePickup","depart","park","startArrivalFoot"].includes(n.op)){
   const scoped=_xlRegisteredParkingCAS.parkingCommit(t,S,h.people[t],n,_registeredRawMotion);
   if(!scoped)throw new d0("实际登记车辆位置或正式世界尚未核对，请重新同步后办理停车");
   parkingFence=_xlRegisteredParkingCAS.combine(parkingFence,scoped.fence);registeredParkingRegion=scoped.plan;registeredParkingCommit=true;
  }`);
 const commit='...B?[l("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)",B.actor,"sale:"+R,"sale",B.amount,R,u)]:[],...F8(A,h,R,f.previous)])';
 s=one(s,commit,commit.replace('...F8(A,h,R,f.previous)','...registeredParkingRegion?_xlRegisteredParkingCAS.regionWrites(A,registeredParkingRegion):[],...F8(A,h,R,f.previous)'));
 const catchAnchor='catch(j){if(/society_conflict|UNIQUE constraint/.test(j.message)){if(__g10QaArmorFence';
 s=one(s,catchAnchor,'catch(j){if(/society_conflict|UNIQUE constraint/.test(j.message)){if(registeredParkingCommit)throw new d0("实际登记车辆位置或正式状态已变化，未保存本次停车，请刷新核对后再办理");if(__g10QaArmorFence');
 return s;
}

const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const path='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
const d=await cloudflare.request({method:'GET',path:path+'/deployments'}),v=d.result.deployments[0].versions;
const x=await cloudflare.request({method:'GET',path:path+'/content/v2'}),t=typeof x==='string'?x:new TextDecoder().decode(x),b=t.slice(0,t.indexOf('\r\n')),parts=t.split(b).filter(q=>/name="[^"]+"/.test(q)).map(q=>{let i=q.indexOf('\r\n\r\n');return{name:q.slice(0,i).match(/name="([^"]+)"/)[1],code:q.slice(i+4,-2)}}),main=parts.find(q=>q.name==='worker.js');
if(v.length!==1||v[0].version_id!=='950191b8-2cf8-44fc-89bd-637d0cebc696'||v[0].percentage!==100||await sha(main.code)!=='bd3349ee61b6cfdf0a561644d71c8aa9a5a808c6ebb9712708ad405555d8ea04'||parts.length!==52)throw Error('wrong staged parent');
const edits=[],candidate=replaceRegisteredParkingCASAnchors(main.code,edits);
let inverse=candidate;for(const [a,b]of edits.slice().reverse()){if(inverse.split(b).length!==2)throw Error('inverse drift');inverse=inverse.replace(b,()=>a)}if(inverse!==main.code)throw Error('inverse mismatch');
const slots=s=>new Map([...s.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));const a=slots(main.code),z=slots(candidate);if(a.size!==z.size||[...a].some(([n,g])=>z.get(n)!==g))throw Error('asset changed');
const ccStart=candidate.indexOf('async function cc('),ccEnd=candidate.indexOf('function ',ccStart+20),cc=candidate.slice(ccStart,ccEnd);
const parkingStart=candidate.indexOf('let S,j;if(n.type==="vehicleParking")'),parkingEnd=candidate.indexOf('if(n.type==="vehicleWater"',parkingStart),branch=candidate.slice(parkingStart,parkingEnd);
const info=[];for(const q of parts){const code=q===main?candidate:q.code;const gz=new Uint8Array(await new Response(new Blob([code]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());info.push([q.name,await sha(code),gz.length]);}return {active:v[0].version_id,main:await sha(main.code),candidate:await sha(candidate),parts:parts.length,edits:edits.length,assets:a.size,info}
}
