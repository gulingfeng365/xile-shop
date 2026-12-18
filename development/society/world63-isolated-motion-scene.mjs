import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const rect=r=>[r?.left,r?.top,r?.right,r?.bottom].every(nat)&&r.left<r.right&&r.top<r.bottom&&
 r.right-r.left<=1000&&r.bottom-r.top<=1000;
const contains=(a,b)=>a.left<=b.left&&a.top<=b.top&&a.right>=b.right&&a.bottom>=b.bottom;
const inside=(a,p)=>a.left<=p.x&&p.x<=a.right&&a.top<=p.y&&p.y<=a.bottom;
const level=x=>['surface','underpass','elevated'].includes(x);
const pose=p=>Number.isFinite(p?.x)&&p.x>=0&&Number.isFinite(p?.y)&&p.y>=0&&
 Number.isFinite(p?.heading)&&Math.abs(p.heading)<=Math.PI*2&&level(p.level);
const hull=p=>pose(p)&&[p.halfLength,p.halfWidth].every(v=>Number.isFinite(v)&&v>0&&v<=256);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const parked=p=>pose(p)&&uuid(p.vehicleInstanceId)&&p.kind==='registered-parked'&&p.speed===0;
const validBody=b=>Array.isArray(b?.vehicles)&&b.vehicles.length<=160&&b.vehicles.every(parked)&&
 new Set(b.vehicles.map(v=>v.vehicleInstanceId)).size===b.vehicles.length&&
 Array.isArray(b?.obstacles)&&b.obstacles.length<=128&&b.obstacles.every(hull);
const keys=['uid','cid','generation','worldEpoch','topologyVersion','version','controlRevision','frameRevision',
 'blockerRevision','clockRevision','motionMs','worldMs'];
const snapshot=r=>({uid:r.uid,cid:r.cid,generation:r.generation,worldEpoch:r.world_epoch,topologyVersion:r.topology_version,
 version:r.version,controlRevision:r.control_revision,frameRevision:r.frame_revision,blockerRevision:r.blocker_revision,
 clockRevision:r.clock_revision,motionMs:r.motion_ms,worldMs:r.world_ms,
 foot:{x:r.x,y:r.y,level:'surface',mode:'foot',motionMs:r.motion_ms,frameRevision:r.frame_revision}});
const vehicle=(v,r)=>({x:v.x,y:v.y,heading:v.heading,level:v.level,vehicleInstanceId:v.vehicleInstanceId,
 kind:v.kind,speed:0,motionMs:r.motionMs,frameRevision:r.frameRevision});
const obstacle=h=>({x:h.x,y:h.y,heading:h.heading,level:h.level,halfLength:h.halfLength,halfWidth:h.halfWidth});

// Fixture-only scene storage. Reuses the existing control and foot cursor;
// neither this schema nor this adapter is installed by the production Worker.
export const isolatedWorldMotionSceneDDL=`
CREATE TABLE world63_isolated_local_scene (
 uid TEXT PRIMARY KEY REFERENCES users(id),cid TEXT NOT NULL,generation INTEGER NOT NULL,
 world_epoch TEXT NOT NULL,topology_version TEXT NOT NULL,session_ref TEXT NOT NULL,
 version INTEGER NOT NULL,control_revision INTEGER NOT NULL,frame_revision INTEGER NOT NULL,
 blocker_revision INTEGER NOT NULL,clock_revision INTEGER NOT NULL,motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,
 foot_x INTEGER NOT NULL,foot_y INTEGER NOT NULL,left_edge INTEGER NOT NULL,top_edge INTEGER NOT NULL,right_edge INTEGER NOT NULL,bottom_edge INTEGER NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body))
);`;
const fields='uid,cid,generation,world_epoch,topology_version,session_ref,version,control_revision,frame_revision,blocker_revision,clock_revision,motion_ms,world_ms';
const current=`WITH epoch(id) AS(
 SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END
 FROM society_receipts WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
), current AS (
 SELECT c.uid,c.cid,c.generation,c.world_epoch,c.topology_version,session.token_hash AS session_ref,
  w.version,c.control_revision,c.frame_revision,c.blocker_revision,c.clock_revision,c.motion_ms,c.world_ms,f.x,f.y
 FROM world63_apricot6_motion_control c
 JOIN epoch ON epoch.id=c.world_epoch
 JOIN users u ON u.id=c.uid
 JOIN sessions session ON session.user_id=c.uid AND session.token_hash=?5 AND session.expires_at>?6
 JOIN society_world w ON w.singleton=1 AND w.version=?7 AND json_extract(w.body,'$.format')=2
 JOIN society_entities role ON role.kind='people' AND role.entity_id=c.uid AND role.revision<=w.version
 JOIN world63_apricot6_boarding_feet f ON f.uid=c.uid AND f.cid=c.cid AND f.generation=c.generation
  AND f.world_epoch=c.world_epoch AND f.topology_version=c.topology_version AND f.room='street' AND f.locomotion='foot'
  AND f.foot_revision=c.frame_revision AND f.clock_revision=c.clock_revision AND f.motion_ms=c.motion_ms AND f.world_ms=c.world_ms
  AND f.x>=0 AND f.y>=0 AND substr(f.proof_id,1,8)<>'retired:'
 WHERE c.uid=?1 AND c.cid=?2 AND c.generation=?3 AND c.topology_version=?4 AND c.world_epoch=?11
   AND c.locomotion='street-foot' AND c.receipt_id IS NULL
   AND c.clock_revision=?8 AND c.motion_ms=?9 AND c.world_ms=?10 AND c.world_ms>=json_extract(w.body,'$.now')
   AND json_type(role.body,'$.cid')='text' AND json_extract(role.body,'$.cid')=?2
   AND json_type(role.body,'$.generation')='integer' AND json_extract(role.body,'$.generation')=?3
   AND COALESCE(json_extract(role.body,'$.suspended'),0)=0 AND COALESCE(json_type(role.body,'$.incident'),'null')='null'
   AND COALESCE(json_extract(role.body,'$.deceased'),0)=0 AND COALESCE(json_extract(role.body,'$.lifeStatus'),'')<>'deceased'
   AND COALESCE(json_extract(role.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
)`;
const cols=fields.split(',');
const also=cols.map(k=>'p.'+k+'=s.'+k).join(' AND ')+' AND p.foot_x=s.x AND p.foot_y=s.y';
const update=cols.slice(1).concat('foot_x','foot_y','left_edge','top_edge','right_edge','bottom_edge','body').map(k=>k+'=excluded.'+k).join(',');

// Server adapters consume an already authenticated session and a frozen local
// engine frame, not input coordinates. Coverage is over intersecting hulls,
// not just centers. The same one-statement read can serve both map consumers.
export function isolatedWorldMotionScene({env,enabled=false,owner,topologyVersion,readIdentity,
 captureCommittedLocalScene,now=()=>new Date().toISOString()}={}){
 const configured=enabled===true&&env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&
  !!owner&&typeof owner==='object'&&id(topologyVersion)&&typeof readIdentity==='function'&&typeof captureCommittedLocalScene==='function';
 const args=async (caller,time)=>{
  if(!configured||caller!==owner||!env.XILE_DB?.prepare)return null;
  const i=await readIdentity(),c=admittedWorldClock(time,{dual:true});
  if(i?.owner!==owner||!id(i.uid)||!id(i.cid)||!nat(i.generation)||i.generation===0||!id(i.sessionRef)||!id(i.worldEpoch)||
    i.topologyVersion!==topologyVersion||!nat(i.version)||i.version===0||c.protocol!==dualPhaseV1||c.paused)return null;
  return [i.uid,i.cid,i.generation,topologyVersion,i.sessionRef,now(),i.version,c.revision,c.motionMs,c.worldMs,i.worldEpoch];
 };
 const first=(q,a)=>env.XILE_DB.prepare(q).bind(...a).first();
 async function publish(caller,time,wanted){
  try{
   if(!rect(wanted))return false;
   const a=await args(caller,time);
   if(!a)return false;
   const raw=await first(current+' SELECT * FROM current',a);
   if(!raw)return false;
   const p=snapshot(raw);
   if(!inside(wanted,p.foot))return false;
   const scene=await captureCommittedLocalScene(Object.freeze({...p,foot:Object.freeze(p.foot)}),Object.freeze({...wanted}));
   if(scene?.owner!==owner||scene.source!=='isolated-world63-local-physics-v1'||scene.complete!==true||
      !rect(scene.coverage)||!contains(scene.coverage,wanted)||keys.some(k=>scene[k]!==p[k])||!validBody(scene)||
      [...scene.vehicles,...scene.obstacles].some(v=>v.motionMs!==p.motionMs||v.frameRevision!==p.frameRevision))return false;
   a[5]=now();
   const c=scene.coverage,b=JSON.stringify({vehicles:scene.vehicles.map(v=>vehicle(v,p)),obstacles:scene.obstacles.map(obstacle)});
   const q=await first(current+`
 INSERT INTO world63_isolated_local_scene(${fields},foot_x,foot_y,left_edge,top_edge,right_edge,bottom_edge,body)
 SELECT ${cols.map(k=>'s.'+k).join(',')},s.x,s.y,?12,?13,?14,?15,?16 FROM current s
 WHERE s.control_revision=?17 AND s.frame_revision=?18 AND s.blocker_revision=?19 AND s.x=?20 AND s.y=?21
 ON CONFLICT(uid) DO UPDATE SET ${update} RETURNING frame_revision`,
    [...a,c.left,c.top,c.right,c.bottom,b,p.controlRevision,p.frameRevision,p.blockerRevision,p.foot.x,p.foot.y]);
   return q?.frame_revision===p.frameRevision
  }catch{return false}
 }
 async function read(caller,time,wanted){
  try{
   if(!rect(wanted))return null;
   const a=await args(caller,time);
   if(!a)return null;
   const r=await first(current+`
 SELECT s.*,p.body,p.left_edge,p.top_edge,p.right_edge,p.bottom_edge FROM current s
 JOIN world63_isolated_local_scene p ON ${also}
 WHERE p.left_edge<=?12 AND p.top_edge<=?13 AND p.right_edge>=?14 AND p.bottom_edge>=?15`,
    [...a,wanted.left,wanted.top,wanted.right,wanted.bottom]);
   if(!r)return null;
   const p=snapshot(r),scene=JSON.parse(r.body);
   if(!inside(wanted,p.foot)||!validBody(scene))return null;
   return {...p,source:'isolated-world63-local-physics-v1',complete:true,
    coverage:{left:r.left_edge,top:r.top_edge,right:r.right_edge,bottom:r.bottom_edge},...scene};
  }catch{return null}
 }
 return Object.freeze({publish,read});
}
