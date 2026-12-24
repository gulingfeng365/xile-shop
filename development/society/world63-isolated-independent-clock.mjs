// Clock of a separately approved isolated test world. Public clock is
// READ ONLY, sampled once as the actual seed. No shared time changes.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
export const isolatedD1ClockAuthority=Symbol('exclusive-d1-clock-authority');
export const isolatedClockDomain='isolated-independent-d1-wall-v1';
const wall="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const fail=()=>Response.json({ok:false,code:'isolated-clock-unavailable'},{status:503,headers:{'Cache-Control':'private, no-store'}});
const epochSQL=`SELECT request_id||':'||world_ms AS epoch,command FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
// Only this exact opt-in service can extend the existing immutable clock
// to an actually committed same-role lease. Old/public leases remain closed.
const validIndependentLease=`m.lease IS NOT NULL AND m.x IS NULL AND m.y IS NULL
 AND (SELECT count(*) FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)=1
 AND EXISTS(SELECT 1 FROM isolated_independent_board_receipts b
 JOIN world63_confirmed_bus_rides r ON r.lease_id=b.lease_id AND r.boarding_receipt=b.boarding_receipt
 JOIN world63_bus_board_evidence e ON e.lease_id=r.lease_id AND e.frame=b.frame AND e.surface=b.surface
 WHERE b.domain=i.domain AND b.uid=i.uid AND b.cid=i.cid AND b.generation=i.generation
 AND b.epoch=m.world_epoch AND b.lease_id=m.lease AND b.boarding_receipt=m.receipt
 AND b.topology=m.topology AND b.revision=m.revision AND b.seq=m.seq
 AND b.motion_ms=m.motion_ms AND b.world_ms=m.world_ms AND b.world_version=w.version
 AND r.uid=i.uid AND r.cid=i.cid AND r.generation=i.generation AND r.world_epoch=m.world_epoch
 AND r.geometry_digest=b.topology AND r.clock_revision=b.revision AND r.route_key=b.route
 AND r.vehicle_id=b.vehicle AND r.seat_id=b.seat AND r.cycle=b.cycle
 AND r.foot_receipt=b.foot_receipt AND r.boarded_motion_ms=b.motion_ms AND r.boarded_world_ms=b.world_ms
 AND r.topology_version='apricot-city-v2/verified-frame/1' AND r.delivered_motion_ms IS NULL)`;
const noLease="m.lease IS NULL AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)";
const leaseAllowed=enabled=>enabled?`((${noLease}) OR (${validIndependentLease}))`:noLease;
const identitySQL=enabled=>`WITH e AS (${epochSQL})
 SELECT i.domain,i.uid,i.cid,i.generation,e.epoch,w.version,
 json_extract(w.body,'$.now') AS processed,
 m.revision AS foot_revision,m.motion_ms AS foot_motion,m.world_ms AS foot_world,m.lease AS foot_lease,
 CASE WHEN ${leaseAllowed(enabled)} THEN 1 ELSE 0 END AS scoped_lease_ok,
 (SELECT count(*) FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL) AS active_rides,
 COALESCE((SELECT max(motion_ms) FROM world63_bus_vehicle_frames WHERE world_epoch=e.epoch),0) AS vehicle_motion,
 COALESCE((SELECT max(world_ms) FROM world63_bus_vehicle_frames WHERE world_epoch=e.epoch),0) AS vehicle_world
 FROM isolated_motion_identity i CROSS JOIN e CROSS JOIN society_world w
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 LEFT JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 WHERE i.singleton=1 AND w.singleton=1 AND e.command='initial-national-world'
 AND json_extract(p.body,'$.cid')=i.cid AND COALESCE(json_extract(p.body,'$.generation'),1)=i.generation
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)`;
const sampleSQL=enabled=>`WITH now AS MATERIALIZED(SELECT ${wall} AS at),e AS (${epochSQL}), frame AS MATERIALIZED (
 SELECT a.domain,a.epoch,a.revision,a.rate,now.at AS serverMs,
   a.anchor_motion_ms+now.at-a.anchor_wall_ms AS motionMs,
   a.anchor_world_ms+CAST((now.at-a.anchor_wall_ms)*a.rate AS INTEGER) AS worldMs
 FROM isolated_clock_anchor a CROSS JOIN now CROSS JOIN e
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=a.domain
 JOIN society_world w ON w.singleton=1
 LEFT JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=a.epoch
 WHERE a.singleton=1 AND a.domain=?1 AND a.epoch=e.epoch AND e.command='initial-national-world'
 AND now.at>=a.anchor_wall_ms
 AND ${leaseAllowed(enabled)}
 AND a.revision=COALESCE(m.revision,a.revision)
 AND a.anchor_motion_ms+now.at-a.anchor_wall_ms>=COALESCE(m.motion_ms,0)
 AND a.anchor_world_ms+CAST((now.at-a.anchor_wall_ms)*a.rate AS INTEGER)>=COALESCE(m.world_ms,0)
 AND a.anchor_world_ms+CAST((now.at-a.anchor_wall_ms)*a.rate AS INTEGER)>=json_extract(w.body,'$.now')
 AND a.anchor_motion_ms+now.at-a.anchor_wall_ms>=COALESCE((SELECT max(motion_ms) FROM world63_bus_vehicle_frames WHERE world_epoch=a.epoch),0)
 AND a.anchor_world_ms+CAST((now.at-a.anchor_wall_ms)*a.rate AS INTEGER)>=COALESCE((SELECT max(world_ms) FROM world63_bus_vehicle_frames WHERE world_epoch=a.epoch),0)
 AND now.at>=COALESCE((SELECT wall_ms FROM isolated_clock_physical_sample WHERE singleton=1),0)
)`;
class IndependentD1Clock{
 constructor(outer){this.outer=outer;this.db=outer.WORLD63_PRIVATE_SIM_DB;this.name=outer.WORLD63_ISOLATED_SCENE_DOMAIN;this.pending=null;this.anchor=null;this.last=null;this.board=outer.WORLD63_ISOLATED_BOARD_ROLLOUT==='independent-d1-board-v1'}
 async init(){
  if(this.anchor)return true;
  if(this.pending)return this.pending;
  this.pending=this.prepare();
  try{return await this.pending}finally{this.pending=null}
 }
 async prepare(){
  try{
   if(this.outer.XILE_DB||this.outer.WORLD63_EXCLUSIVE_ROLLOUT!=='single-pilot-isolated-v1'||
     this.outer.WORLD63_ISOLATED_CLOCK_ROLLOUT!=='independent-d1-wall-v1'||
     !this.db?.prepare||!this.outer.WORLD_CLOCK?.fetch)return false;
   const a=await this.db.prepare(identitySQL(this.board)).first();
   if(!a||a.domain!==this.name||!nat(a.processed)||!nat(a.version)||a.scoped_lease_ok!==1)return false;
   let anchor=await this.db.prepare('SELECT * FROM isolated_clock_anchor WHERE singleton=1').first();
   if(!anchor){
    if(this.outer.WORLD63_ISOLATED_CLOCK_BOOTSTRAP!=='owner-approved-once-v1'||a.foot_lease!==null||a.active_rides!==0)return false;
    const res=await this.outer.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
    if(!res.ok)return false;
    const raw=await res.json(),c=admittedWorldClock(raw,{dual:true});
    if(c.protocol!==dualPhaseV1||c.paused||!nat(raw.serverMs)||c.worldMs<a.processed||
      c.worldMs<Math.max(a.foot_world??0,a.vehicle_world)||c.motionMs<Math.max(a.foot_motion??0,a.vehicle_motion)||
      a.foot_revision!==null&&a.foot_revision!==c.revision)return false;
    // Use public game world/motion ONLY as genuine initial values. The
    // independent wall origin comes from this same isolated D1 writer.
    await this.db.prepare(`INSERT INTO isolated_clock_anchor
     SELECT 1,?,?,?, ?,${wall},?,?,? WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
     AND EXISTS(SELECT 1 FROM isolated_motion_identity WHERE singleton=1 AND domain=? AND uid=? AND cid=? AND generation=?)
     ON CONFLICT(singleton) DO NOTHING RETURNING singleton`).bind(a.domain,a.epoch,c.worldMs,c.motionMs,
      raw.serverMs,c.revision,c.rate,a.version,a.domain,a.uid,a.cid,a.generation).first();
    anchor=await this.db.prepare('SELECT * FROM isolated_clock_anchor WHERE singleton=1').first();
   }
   if(anchor?.domain!==a.domain||anchor.epoch!==a.epoch||!nat(anchor.revision)||![1.5,50].includes(anchor.rate))return false;
   if(a.foot_revision!==null&&a.foot_revision!==anchor.revision)return false;
   this.anchor=anchor;return true
  }catch{return false}
 }
 async read(physical=false){
  try{
   if(!await this.init())return null;
   const sampleId=physical?crypto.randomUUID():null;
   // A physical sample is issued by the D1 writer, stored in a singleton
   // row. The following hop will atomically compare that exact row/anchor
   // and the same database's current wall, not Worker Date.now().
   const query=physical?sampleSQL(this.board)+`
    INSERT INTO isolated_clock_physical_sample
    SELECT 1,?2,domain,epoch,revision,serverMs,motionMs,worldMs FROM frame WHERE 1
    ON CONFLICT(singleton) DO UPDATE SET sample_id=excluded.sample_id,domain=excluded.domain,epoch=excluded.epoch,
      revision=excluded.revision,wall_ms=excluded.wall_ms,motion_ms=excluded.motion_ms,world_ms=excluded.world_ms
    WHERE excluded.domain=isolated_clock_physical_sample.domain AND excluded.epoch=isolated_clock_physical_sample.epoch
       AND excluded.revision=isolated_clock_physical_sample.revision AND excluded.wall_ms>=isolated_clock_physical_sample.wall_ms
    RETURNING domain,epoch,revision,wall_ms AS serverMs,motion_ms AS motionMs,world_ms AS worldMs,sample_id`:
    sampleSQL(this.board)+' SELECT * FROM frame';
   const stmt=this.db.prepare(query),r=await (physical?stmt.bind(this.name,sampleId):stmt.bind(this.name)).first();
   if(!r||r.domain!==this.anchor.domain||r.epoch!==this.anchor.epoch||r.revision!==this.anchor.revision||
     ![r.serverMs,r.motionMs,r.worldMs].every(nat)||this.last!==null&&r.serverMs<this.last||
     physical&&r.sample_id!==sampleId)return null;
   this.last=r.serverMs;
   return {ok:true,protocol:dualPhaseV1,paused:false,rate:this.anchor.rate,revision:r.revision,
     motionMs:r.motionMs,worldMs:r.worldMs,serverMs:r.serverMs,clockDomain:isolatedClockDomain,
     ...(physical?{d1Proof:{sampleId,domain:r.domain,epoch:r.epoch}}:{})}
  }catch{return null}
 }
 async fetch(req){
  if(new URL(req.url).pathname!=='/api/world/clock')return fail();
  const data=await this.read();return data?Response.json(data,{headers:{'Cache-Control':'private, no-store'}}):fail()
 }
}
// Trusted in-process capability: a public Worker or browser cannot install
// this Symbol or falsely assert an isolated D1-backed physical frame.
export function independentIsolatedClockEnv(outer){
 if(outer.WORLD63_ISOLATED_CLOCK_ROLLOUT!=='independent-d1-wall-v1')return outer;
 const clock=new IndependentD1Clock(outer);
 return {...outer,WORLD_CLOCK:{fetch:req=>clock.fetch(req)},
   [isolatedD1ClockAuthority]:Object.freeze({samplePhysical:()=>clock.read(true)})}
}
