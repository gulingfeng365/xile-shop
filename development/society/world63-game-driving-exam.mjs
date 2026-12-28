// Fictional registered driving competency evidence. Separate from the
// ordinary vehicle owner and from the existing family licence grant.
// No source import installs schema, mounts route, or issues a licence.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {parkingMotionKey,registeredParkingMotion,legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet,specialPermit} from '../../site/city2d-fleet.js';
import {catalog} from '../../site/city2d-catalog.js';
import {clearDriveHull,sweptDriveGround} from '../../site/city2d-drive-ground.js';
export const gameDrivingExamAuthority=Symbol('verified in-game driving examination owner');
export const gameDrivingExamPath='/api/world/world63/society/driving-exam';
export const gameDrivingExamMode='owner-approved-driving-exam-v1';
const table='world63_driving_exam_event_v1';
export const gameDrivingExamSchema=Object.freeze([
 `CREATE TABLE ${table}(actor TEXT NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,attempt TEXT NOT NULL,seq INTEGER NOT NULL,operation TEXT NOT NULL CHECK(operation IN ('start','checkpoint','complete')),action_ref TEXT NOT NULL,real_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,course TEXT NOT NULL CHECK(json_valid(course)),detail TEXT NOT NULL CHECK(json_valid(detail)),PRIMARY KEY(actor,epoch_id,epoch_at,cid,generation,attempt,seq),UNIQUE(actor,action_ref),CHECK(seq>=0))`,
 `CREATE INDEX world63_driving_exam_current_v1 ON ${table}(actor,epoch_id,epoch_at,cid,generation,real_ms DESC,seq DESC)`,
 `CREATE TRIGGER world63_driving_exam_append_v1 BEFORE INSERT ON ${table} BEGIN
 SELECT RAISE(ABORT,'exam-chain-conflict') WHERE
 (NEW.seq=0 AND NEW.operation<>'start') OR (NEW.seq>0 AND NEW.operation='start') OR
 NEW.seq<>COALESCE((SELECT MAX(seq)+1 FROM ${table} WHERE actor=NEW.actor AND epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND cid=NEW.cid AND generation=NEW.generation AND attempt=NEW.attempt),0)
 OR (NEW.seq>0 AND NOT EXISTS(SELECT 1 FROM ${table} p WHERE p.actor=NEW.actor AND p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.cid=NEW.cid AND p.generation=NEW.generation AND p.attempt=NEW.attempt AND p.seq=NEW.seq-1 AND p.operation<>'complete' AND p.real_ms<NEW.real_ms AND p.world_ms<=NEW.world_ms AND p.course=NEW.course)); END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_driving_exam_no_${op.toLowerCase()}_v1 BEFORE ${op} ON ${table} BEGIN SELECT RAISE(ABORT,'exam-history-immutable'); END`)
]);
const privatePassenger=model=>{if(!Number.isSafeInteger(model)||model<0||!fleet[model]||specialPermit(model)||fleet[model][5]<1)return false;const style=fleet[model][4],spec=catalog[style];return !spec?['sedan','compact','suv','wagon','van'].includes(style):spec.group>=1&&spec.group<=5&&!['taxi','hail','ranger','flat'].includes(spec.kit)};
const nat=x=>Number.isSafeInteger(x)&&x>=0,word=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{1,128}$/.test(x),hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=async obj=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(obj)))),n=>n.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),near=(a,b,r=12)=>Math.hypot(a.x-b.x,a.y-b.y)<=r;
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),stmt=(db,s,...a)=>db.prepare(s).bind(...a);
const json=(s,d=null)=>{try{return JSON.parse(s)}catch{return d}};
const h={'Cache-Control':'private, no-store','Vary':'Cookie, X-Xile-Map-Mode','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'};
const reply=(v,status=200)=>Response.json(v,{status,headers:h});
const active=env=>env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_DRIVING_EXAM===gameDrivingExamMode;
const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
const roleSafe=p=>p&&!p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!p.incident&&!p.work&&!p.assignment&&!p.ride&&!p.tram&&!p.railJourney&&!p.metro2Journey&&!p.highwayJourney&&!inCustody(p.armory?.case);
const subjectSql=`SELECT e.body person,e.revision person_revision,p.room,p.x,p.y,p.vehicle,p.seen,o.detail outfit,w.version,json_extract(w.body,'$.now') world_ms
 FROM society_entities e CROSS JOIN society_world w LEFT JOIN society_presence p ON p.actor=e.entity_id LEFT JOIN society_outfits o ON o.actor=e.entity_id WHERE e.kind='people' AND e.entity_id=? AND w.singleton=1`;
const keySql='actor=? AND epoch_id=? AND epoch_at=? AND cid=? AND generation=?';
const bind=q=>[q.uid,q.epochId,q.epochAt,q.cid,q.generation];
async function sample(env,uid){
 const db=env.XILE_DB,a=await readAuthority(env,uid);
 if(!a.ok||a.clock.paused)return null;
 const m=await readFormalMotionContext(env,uid,a,formalMotionContextAuthority);
 if(!m?.clockRunning||m.processedMs!==a.world.processedMs)return null;
 const row=await get(db,subjectSql,uid),p=json(row?.person),car=p?.caravan;
 if(!roleSafe(p)||p.cid!==m.actorCid||p.generation!==m.actorGeneration||!privatePassenger(car?.model)||!nat(car?.vehicleParking?.revision)||!pose(car.vehicleParking.pose)||row.version!==m.worldVersion||row.world_ms!==m.processedMs)return null;
 const civil=await get(db,`SELECT ordinal,revision,state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='player' AND source_key=? AND cid=? AND generation=? AND json_extract(current_json,'$.lifeState')='active' AND json_extract(current_json,'$.age')>=18`,m.epochId,m.epochAt,uid,p.cid,p.generation);
 if(!nat(civil?.ordinal)||!nat(civil.revision)||!hash(civil.state_hash))return null;
 const title=await readRegisteredVehicleKey(db,{ok:true,actor:{uid,cid:p.cid,generation:p.generation},clock:a.clock,expectedVersion:m.worldVersion,epoch:{id:m.epochId,at:m.epochAt}});
 if(!title||title.vehicleInstanceId!==car.vehicleInstanceId||title.city!==car.city||title.model!==car.model)return null;
 const q={uid,cid:p.cid,generation:p.generation,epochId:m.epochId,epochAt:m.epochAt,worldVersion:m.worldVersion,worldMs:m.processedMs,topologyHash:m.topologyHash,ordinal:civil.ordinal,civilRevision:civil.revision,civilHash:civil.state_hash};
 const o=json(row.outfit,{}),marker=o.registeredMotion,driving=car.vehicleParking.status==='driving';
 const now=Date.now();
 if(driving&&(!marker||marker.key!==parkingMotionKey(car,p)||!pose(marker.pose)||!nat(marker.seen)||!nat(marker.stationarySince)||marker.seen<marker.stationarySince||row.room!=='street'||row.vehicle!==1||row.seen!==marker.seen||row.x!==marker.pose.x||row.y!==marker.pose.y||o.angle!==marker.pose.angle||o.style!==fleet[car.model][4]||now-marker.seen<0||now-marker.seen>2000))return null;
 if(!driving&&car.vehicleParking.status!=='parked')return null;
 return {q,row,person:p,car,title,map:m.map,m,marker:driving?marker:null,now};
}
function courseOf(raw,s){
 if(!raw||raw.verified!==true||raw.approved!==true||raw.modelOnly===true||raw.uid!==s.q.uid||raw.cid!==s.q.cid||raw.generation!==s.q.generation||raw.epochId!==s.q.epochId||raw.epochAt!==s.q.epochAt||raw.topologyHash!==s.q.topologyHash||raw.city!==s.car.city||!word(raw.courseId)||!word(raw.schoolRef)||!word(raw.receipt)||!nat(raw.until)||raw.until<=s.q.worldMs||!Array.isArray(raw.points)||raw.points.length<4||raw.points.length>32||!raw.points.every(pose))return null;
 const points=raw.points.map(({x,y,angle})=>({x,y,angle})),dim=models[fleet[s.car.model][4]],clear=(x,y,a)=>clearDriveHull(s.map,dim,x,y,a);
 if(!dim||points.some(p=>!clear(p.x,p.y,p.angle)||s.m.resolveCity([p.x,p.y])!==raw.city))return null;
 let metres=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],d=Math.hypot(a.x-b.x,a.y-b.y);
  if(d<24||d>1200||!sweptDriveGround({x:a.x,y:a.y,heading:a.angle},{x:b.x,y:b.y,heading:b.angle},clear))return null;metres+=d/24;
 }
 if(new Set(points.map(p=>p.x+':'+p.y)).size<3||metres<10||!legalRegisteredPark(s.map,s.car,points[0])||!legalRegisteredPark(s.map,s.car,points.at(-1)))return null;
 const qualificationUntil=nat(raw.qualificationValidUntil)&&raw.qualificationValidUntil>=raw.until?raw.qualificationValidUntil:null;
 return {id:raw.courseId,schoolRef:raw.schoolRef,receipt:raw.receipt,city:raw.city,until:raw.until,qualificationUntil,topologyHash:raw.topologyHash,points,metres};
}
const visible=row=>row?{attempt:row.attempt,completed:row.operation==='complete',checkpoint:row.seq,checkpointTotal:json(row.course)?.points?.length??null}:null;
async function latest(db,q){return get(db,`SELECT * FROM ${table} WHERE ${keySql} ORDER BY real_ms DESC,seq DESC LIMIT 1`,...bind(q))}
async function prepare(env,s,readApprovedCourse){
 const {q,car,marker}=s,db=env.XILE_DB,course=courseOf(await readApprovedCourse(env,q,s),s);
 if(!course)return null;
 const prev=await latest(db,q),prevDetail=json(prev?.detail);
 const atStart=marker&&marker.seen-marker.stationarySince>=400&&near(marker.pose,course.points[0],2);
 if(prev?.operation==='complete')return {prev,course,decision:null};
 let seq=0,operation='start',attempt;
 const stale=prev&&(!same(json(prev.course),course)||prevDetail?.title!==s.title.vehicleInstanceId||prevDetail?.generation!==q.generation||prevDetail?.epoch!==q.epochId||prevDetail?.topologyHash!==q.topologyHash||marker&&marker.seen-prevDetail.marker?.seen>5000);
 if(prev&&!stale){
  attempt=prev.attempt;seq=prev.seq+1;
  if(seq===course.points.length){
   operation='complete';
   if(marker||car.vehicleParking.status!=='parked'||car.vehicleParking.revision!==prevDetail.parkingRevision+1||!same(car.vehicleParking.pose,prevDetail.marker.pose)||!legalRegisteredPark(s.map,car,car.vehicleParking.pose))return {prev,course,decision:null};
  }else{
   operation='checkpoint';
   const prior=prevDetail.marker;
   if(!marker||marker.key!==prior.key||marker.seen<=prior.seen||marker.seen-prior.seen>5000||!near(marker.pose,course.points[seq])||near(marker.pose,prior.pose,12))return {prev,course,decision:null};
   const checked=registeredParkingMotion(car,s.person,prior,{room:'street',vehicle:true,driving:true,x:marker.pose.x,y:marker.pose.y,angle:marker.pose.angle,style:fleet[car.model][4],seen:marker.seen,worldMs:s.m.worldMs},s.map);
   if(!checked||checked.key!==marker.key||checked.seen!==marker.seen||!same(checked.pose,marker.pose))return {prev,course,decision:null};
   if(seq===course.points.length-1&&marker.seen-marker.stationarySince<400)return {prev,course,decision:null};
  }
 }else{
  if(!atStart)return {prev,course,decision:null};
  attempt=await sha(['driving-exam-attempt-v1',q.uid,q.cid,q.generation,q.epochId,q.epochAt,course,marker.key,prev?.attempt??null]);
 }
 const detail={restart:!!stale,title:s.title.vehicleInstanceId,generation:q.generation,epoch:q.epochId,topologyHash:q.topologyHash,parkingRevision:car.vehicleParking.revision,marker:marker??prevDetail.marker,finalPark:operation==='complete'?car.vehicleParking.pose:null};
 const realMs=operation==='complete'?car.vehicleParking.footHead?.realMs:marker.seen;
 if(!nat(realMs))return {prev,course,decision:null};
 if(operation==='complete'){
  const foot=car.vehicleParking.footHead,receipt=await get(db,'SELECT command,delta,world_ms FROM society_receipts WHERE actor=? AND request_id=?',q.uid,foot?.receiptId);
  const cmd=json(receipt?.command);
  if(receipt?.delta!==0||cmd?.type!=='vehicleParking'||cmd?.op!=='park'||receipt.world_ms>q.worldMs)return {prev,course,decision:null};
 }
 if(prev&&realMs<=prev.real_ms)return {prev,course,decision:null};
 const decision={attempt,seq,operation,course,detail,realMs,worldMs:q.worldMs,priorAction:prev?.action_ref??null};
 const actionRef=await sha(['driving-exam-action-v1',q.uid,q.cid,q.generation,q.epochId,q.epochAt,q.topologyHash,q.ordinal,q.civilRevision,q.civilHash,s.title.vehicleInstanceId,attempt,seq,operation,course,prev?.action_ref??null]);
 return {prev,course,decision:{...decision,actionRef}};
}
async function commit(db,s,d){
 const {q,row}=s,old=await get(db,`SELECT seq,operation FROM ${table} WHERE actor=? AND action_ref=?`,q.uid,d.actionRef);
 if(old)return {ok:true,replayed:true,completed:old.operation==='complete',checkpoint:old.seq};
 const sql=`INSERT INTO ${table}(actor,epoch_id,epoch_at,cid,generation,attempt,seq,operation,action_ref,real_ms,world_ms,course,detail)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?
 WHERE EXISTS(SELECT 1 FROM society_entities e CROSS JOIN society_world w LEFT JOIN society_presence p ON p.actor=e.entity_id LEFT JOIN society_outfits o ON o.actor=e.entity_id
 WHERE e.kind='people' AND e.entity_id=? AND e.body=? AND e.revision=? AND w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND p.seen IS ? AND p.x IS ? AND p.y IS ? AND p.room IS ? AND p.vehicle IS ? AND o.detail IS ?)
 AND (SELECT action_ref FROM ${table} WHERE ${keySql} ORDER BY real_ms DESC,seq DESC LIMIT 1) IS ?
 AND EXISTS(SELECT 1 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='player' AND source_key=? AND cid=? AND generation=? AND ordinal=? AND revision=? AND state_hash=?)`;
 try{await db.batch([stmt(db,sql,...bind(q),d.attempt,d.seq,d.operation,d.actionRef,d.realMs,d.worldMs,JSON.stringify(d.course),JSON.stringify(d.detail),
 q.uid,row.person,row.person_revision,q.worldVersion,q.worldMs,row.seen,row.x,row.y,row.room,row.vehicle,row.outfit,...bind(q),d.priorAction,
 q.epochId,q.epochAt,q.uid,q.cid,q.generation,q.ordinal,q.civilRevision,q.civilHash)]);
 }catch(error){const result=await get(db,`SELECT seq,operation FROM ${table} WHERE actor=? AND action_ref=?`,q.uid,d.actionRef);if(result)return {ok:true,replayed:true,completed:result.operation==='complete',checkpoint:result.seq};throw error}
 const proof=await get(db,`SELECT seq,operation FROM ${table} WHERE actor=? AND action_ref=?`,q.uid,d.actionRef);
 return proof?{ok:true,replayed:false,completed:proof.operation==='complete',checkpoint:proof.seq}:null;
}
export function openGameDrivingExam({readApprovedCourse}={},authority){
 if(authority!==gameDrivingExamAuthority||typeof readApprovedCourse!=='function')return null;
 async function handle(request,env){
  const u=new URL(request.url),post=request.method==='POST';
  if(!active(env)||u.pathname!==gameDrivingExamPath)return reply({error:'unavailable'},404);
  if(!post&&request.method!=='GET')return reply({error:'method'},405);
  if(u.search||request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({error:'scope'},400);
  if(u.protocol!=='https:'||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site'))||((post||request.headers.has('origin'))&&request.headers.get('origin')!==u.origin))return reply({error:'origin'},403);
  try{
   const uid=await authorizeWorld63(request,env);if(typeof uid!=='string')return reply({error:'session'},uid?.status===401?401:503);
   let actionRef=null;
   if(post){
    const length=request.headers.get('content-length');
    if(request.headers.get('content-type')!=='application/json'||length!==null&&(!/^\d+$/.test(length)||Number(length)>128))return reply({error:'invalid-action'},400);
    if(!request.body)return reply({error:'invalid-action'},400);
    const reader=request.body.getReader(),buf=new Uint8Array(128);let n=0;
    try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>128){await reader.cancel();return reply({error:'invalid-action'},400)}buf.set(value,n);n+=value.length}}finally{reader.releaseLock()}
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n));actionRef=/^\s*\{\s*"actionRef"\s*:\s*"([a-f0-9]{64})"\s*\}\s*$/.exec(raw.length<=128?raw:'')?.[1];
    if(!actionRef)return reply({error:'invalid-action'},400);
   }
   const s=await sample(env,uid);if(!s)return reply({ready:false},409);
   if(post){
    const prior=await get(env.XILE_DB,`SELECT * FROM ${table} WHERE ${keySql} AND action_ref=?`,...bind(s.q),actionRef);
    if(prior)return reply({ok:true,replayed:true,completed:prior.operation==='complete',checkpoint:prior.seq});
   }
   const v=await prepare(env,s,readApprovedCourse);
   if(!post)return reply({ready:!!v?.decision,progress:visible(v?.prev),nextPoint:v?.course&&v.prev?.operation!=='complete'?v.course.points[v.decision?.detail?.restart?0:Math.min((v.prev?.seq??-1)+1,v.course.points.length-1)]:null,action:v?.decision?{kind:v.decision.operation==='start'&&v.prev?'restart':v.decision.operation,actionRef:v.decision.actionRef,checkpoint:v.decision.seq,checkpointTotal:v.decision.course.points.length,point:v.decision.course.points[Math.min(v.decision.seq,v.decision.course.points.length-1)]}:null,licenceIssued:false});
   if(!v?.decision||v.decision.actionRef!==actionRef)return reply({error:'action-changed'},409);
   const result=await commit(env.XILE_DB,s,v.decision);
   return result?reply(result):reply({error:'exam-changed'},409);
  }catch{return reply({error:'exam-unavailable'},post?409:503)}
 }
 // Never issue a licence here. The existing authenticated licence consent
 // office can consume this private actual completed-exam evidence after
 // independent policy approval and separate activation.
 async function readCompleted(env,scope,{until}={}){
  if(!active(env)||!word(scope?.uid)||!nat(until)||until<=scope.worldMs)return null;
  const db=env.XILE_DB,s=await sample(env,scope.uid);if(!s||scope.memberRevision!==s.q.civilRevision||scope.stateHash!==s.q.civilHash||['cid','generation','epochId','epochAt','worldVersion','worldMs','topologyHash','ordinal'].some(k=>scope[k]!==s.q[k]))return null;
  const r=await latest(db,s.q),course=json(r?.course);if(r?.operation!=='complete'||r.world_ms>scope.worldMs||!nat(course?.qualificationUntil)||until>course.qualificationUntil||until>r.world_ms+365*86400000||json(r.detail)?.topologyHash!==scope.topologyHash)return null;
  return Object.freeze({...scope,verified:true,qualificationVerified:true,qualificationSource:'completed-in-game-driving-exam',result:'passed',sourceReceipt:'driving-exam:'+r.action_ref,passedAt:r.world_ms,until,automaticApproval:false});
 }
 return Object.freeze({handle,readCompleted});
}
