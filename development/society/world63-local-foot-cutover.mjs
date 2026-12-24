// Server-local adapter for a SQLite-backed Cloudflare Durable Object.
// Install separately on the exclusive isolated owner only. Never mount the
// old motion or lake routes on the same cutover domain. No production import.
import {createLocalFootJournal,localFootScopeKey} from './world63-local-foot-journal.mjs';

const fail=code=>({ok:false,code});
const same=(a,b)=>a===b;
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(s);
const n=s=>Number.isSafeInteger(s)&&s>=0;
const statusSQL='SELECT scope,seed,phase FROM isolated_local_foot_cutover WHERE singleton=1';
const fenceNames=['local_cutover_world63_bus_motion_insert', 'local_cutover_world63_bus_motion_update', 'local_cutover_world63_bus_motion_delete', 'local_cutover_world63_confirmed_bus_rides_insert', 'local_cutover_world63_confirmed_bus_rides_update', 'local_cutover_world63_confirmed_bus_rides_delete', 'local_cutover_world63_bus_wait_insert', 'local_cutover_world63_bus_wait_update', 'local_cutover_world63_bus_wait_delete', 'local_cutover_world63_bus_vehicle_frames_insert', 'local_cutover_world63_bus_vehicle_frames_update', 'local_cutover_world63_bus_vehicle_frames_delete', 'local_cutover_world63_bus_surfaces_insert', 'local_cutover_world63_bus_surfaces_update', 'local_cutover_world63_bus_surfaces_delete', 'local_cutover_world63_bus_board_evidence_insert', 'local_cutover_world63_bus_board_evidence_update', 'local_cutover_world63_bus_board_evidence_delete', 'local_cutover_world63_bus_arrival_windows_insert', 'local_cutover_world63_bus_arrival_windows_update', 'local_cutover_world63_bus_arrival_windows_delete', 'local_cutover_world63_birth_motion_origin_insert', 'local_cutover_world63_birth_motion_origin_update', 'local_cutover_world63_birth_motion_origin_delete', 'local_cutover_society_world_insert', 'local_cutover_society_world_update', 'local_cutover_society_world_delete', 'local_cutover_society_entities_insert', 'local_cutover_society_entities_update', 'local_cutover_society_entities_delete', 'local_cutover_society_receipts_insert', 'local_cutover_society_receipts_update', 'local_cutover_society_receipts_delete', 'local_cutover_users_insert', 'local_cutover_users_update', 'local_cutover_users_delete', 'local_cutover_shop_admins_insert', 'local_cutover_shop_admins_update', 'local_cutover_shop_admins_delete', 'isolated_local_cutover_immutable', 'isolated_local_cutover_no_delete'];
const fencesSQL=`(SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN (${fenceNames.map(name=>"'"+name+"'").join(',')}))=${fenceNames.length}`;

// This is the only legal migration source: a genuine generation-1 registered
// birth motion origin and its exact, as-yet unadvanced seq0 foot. D1 SQLite
// serializes the INSERT with every old write. Trigger fences take effect in
// that same statement/transaction, before DO initialization or further RPC.
const sealSQL=`INSERT INTO isolated_local_foot_cutover(singleton,scope,seed,phase)
 SELECT 1,?,json_object('source','initial-street-placement','uid',m.uid,'cid',m.cid,
 'generation',m.generation,'worldEpoch',m.world_epoch,'topologyVersion',m.topology,
 'room','street','sequence',m.seq,'receipt',m.receipt,'worldMs',m.world_ms,
 'motionMs',m.motion_ms,'clockRevision',m.revision,'x',m.x,'y',m.y,
 'worldVersion',w.version),'sealed'
 FROM world63_bus_motion m
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.uid=m.uid AND i.cid=m.cid AND i.generation=m.generation
 JOIN society_world w ON w.singleton=1
 JOIN world63_birth_motion_origin o ON o.uid=m.uid AND o.cid=m.cid AND o.world_epoch=m.world_epoch
 JOIN society_entities p ON p.kind='people' AND p.entity_id=m.uid AND p.revision=o.revision
 WHERE ${fencesSQL} AND i.domain=? AND m.uid=? AND m.cid=? AND m.generation=1 AND m.world_epoch=? AND m.topology=?
 AND m.seq=0 AND m.lease IS NULL AND m.x=o.x AND m.y=o.y
 AND m.world_ms>=0 AND m.motion_ms>=0 AND m.revision>=0
 AND json_extract(p.body,'$.cid')=m.cid AND json_extract(p.body,'$.generation')=1
 AND json_extract(p.body,'$.birthHome.registration')=o.registration
 AND json_extract(p.body,'$.birthHome.x')=o.x AND json_extract(p.body,'$.birthHome.y')=o.y
 AND COALESCE(json_type(p.body,'$.deceased'),'null')<>'true'
 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND o.revision<=w.version
 AND (SELECT count(*) FROM users)=1
 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND (SELECT count(*) FROM shop_admins)=0
 AND (SELECT count(*) FROM world63_bus_motion)=1
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides)
 AND NOT EXISTS(SELECT 1 FROM world63_bus_wait)
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=m.uid)
 AND EXISTS(SELECT 1 FROM society_receipts r WHERE r.actor='' AND r.delta=0
   AND r.command='initial-national-world' AND r.request_id||':'||r.world_ms=m.world_epoch
   AND ((r.request_id='national-initial-world.formal.v1' AND r.version=1)
     OR (r.request_id='national-initial-world.formal.v2' AND r.version=2)))
 ON CONFLICT DO NOTHING`;
function scopeValid(scope,ctx,env){
 const owner=ctx?.id?.toString?.();
 return scope&&scope.owner===owner&&scope.domain===env?.WORLD63_ISOLATED_SCENE_DOMAIN&&
 scope.fence===env.WORLD63_LOCAL_FOOT_FENCE&&scope.generation===1&&
 ['domain','owner','uid','cid','worldEpoch','topologyVersion','fence'].every(k=>validId(scope[k]));
}

// Called by the one actual Durable Object subclass, with ctx.storage.sql
// and transactionSync directly. The outer class must authenticate requests
// and provide synchronous committed local observations; no browser fields or
// D1 samples may construct the hot-path observation. The existing bus/lake
// contracts are intentionally unavailable until they share this journal.
export function createExclusiveLocalFootAdapter(ctx,env,{scope,world,observe,now=Date.now}={}){
 const db=env?.WORLD63_PRIVATE_SIM_DB,replica=env?.WORLD63_LOCAL_FOOT_CHECKPOINT_DB;
 if(env?.WORLD63_LOCAL_FOOT_ROLLOUT!=='exclusive-local-foot-v1'||env.XILE_DB||
   env.WORLD63_LOCAL_FOOT_LEGACY_ROUTES!=='closed-v1'||!db?.prepare||!replica?.prepare||db===replica||
   !scopeValid(scope,ctx,env)||typeof observe!=='function')
   return null;
 const storage=ctx.storage,key=localFootScopeKey(scope);
 if(!storage?.sql?.exec||typeof storage.transactionSync!=='function')return null;
 const q=(sql,...args)=>storage.sql.exec(sql,...args),one=(sql,...args)=>Array.from(q(sql,...args))[0]??null;
 q(`CREATE TABLE IF NOT EXISTS isolated_local_owner_activation(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),scope TEXT NOT NULL,seed TEXT NOT NULL,
 phase TEXT NOT NULL CHECK(phase IN('seeded','active')))`);
 const activation=()=>one('SELECT scope,seed,phase FROM isolated_local_owner_activation WHERE singleton=1');
 let seed=null,working=false;
 const journal=createLocalFootJournal({storage,scope,world,observe,now,initialProof:()=>seed&&({
   source:'exclusive-verified-first-placement-cutover-v1',scope:key,legacyWriterClosed:true,foot:seed
 })});
 function validSeed(row){
  try{
   const p=JSON.parse(row?.seed);
   return row?.scope===key&&['sealed','active'].includes(row.phase)&&
    p.source==='initial-street-placement'&&p.uid===scope.uid&&p.cid===scope.cid&&p.generation===1&&
    p.worldEpoch===scope.worldEpoch&&p.topologyVersion===scope.topologyVersion&&p.sequence===0&&
    validId(p.receipt)&&['x','y','worldMs','motionMs','clockRevision','worldVersion'].every(k=>n(p[k]))?p:null
  }catch{return null}
 }
 const ready=()=>{const a=activation();return a?.scope===key&&a.phase==='active'&&!!journal.snapshot()};
 // Critical restart rule: once D1 says active but the local journal is
 // missing, NEVER restore seq0 from D1. Operator must recover the local DO.
 // A seal with no active bit is safe to finish after interruption; no moves
 // have yet been admitted by this adapter.
 async function activate(){
  if(ready())return {ok:true,foot:journal.snapshot()};
  if(working)return fail('owner-busy');
  working=true;
  try{
   const fences=await db.prepare(`SELECT CASE WHEN ${fencesSQL} THEN 1 ELSE 0 END AS complete`).first();
   if(fences?.complete!==1)return fail('legacy-fence-schema-incomplete');
   let row=await db.prepare(statusSQL).first();
   if(!row){
    // Require the separately provisioned exact checkpoint scope before
    // irrevocably retiring the old writer. Later replica outages do not
    // stop or regress the authoritative local DO.
    const replicaScope=await replica.prepare('SELECT scope FROM local_motion_checkpoint_scope WHERE singleton=1').first();
    if(replicaScope?.scope!==key)return fail('checkpoint-scope-unproven');
    if(activation()||journal.snapshot())return fail('missing-remote-seal');
    await db.prepare(sealSQL).bind(key,scope.domain,scope.uid,scope.cid,scope.worldEpoch,scope.topologyVersion).run();
    row=await db.prepare(statusSQL).first();
   }
   const p=validSeed(row);if(!p)return fail('legacy-cutover-unproven');
   let a=activation(),old=journal.snapshot();
   if(a&&(a.scope!==key||!same(a.seed,row.seed)))return fail('cutover-conflict');
   if(row.phase==='active'&&(!a||!old))return fail('local-authority-lost');
   if(old&&(old.receipt!==p.receipt||old.sequence!==0))return fail('unexpected-local-head');
   if(!old){
    seed=p;
    const result=journal.initialize();seed=null;
    if(!result.ok)return result;
   }
   // A restart can happen between local journal creation and activation row.
   // Nothing can move until the active row is durably committed.
   if(!a)storage.transactionSync(()=>q('INSERT INTO isolated_local_owner_activation VALUES(1,?,?,?)',key,row.seed,'seeded'));
   if(row.phase==='sealed'){
    await db.prepare("UPDATE isolated_local_foot_cutover SET phase='active' WHERE singleton=1 AND scope=? AND seed=? AND phase='sealed'")
     .bind(key,row.seed).run();
    row=await db.prepare(statusSQL).first();
   }
   if(!validSeed(row)||row.phase!=='active'||row.seed!==activation()?.seed)return fail('activation-unconfirmed');
   storage.transactionSync(()=>q("UPDATE isolated_local_owner_activation SET phase='active' WHERE singleton=1 AND scope=? AND seed=? AND phase='seeded'",key,row.seed));
   return ready()?{ok:true,foot:journal.snapshot()}:fail('activation-unconfirmed');
  }catch{return fail('cutover-unavailable')}
  finally{seed=null;working=false}
 }
 // No D1 access in either read or step after activation; old D1 position
 // remains frozen at seq0 indefinitely and is not a fallback.
 const read=()=>ready()?{ok:true,foot:journal.snapshot()}:fail('owner-not-active');
 const step=(actor,intent)=>ready()?journal.step(actor,intent):fail('owner-not-active');
 const flush=opts=>ready()?journal.flush(replica,opts):Promise.resolve(fail('owner-not-active'));
 const stop=()=>journal.stop();
 return Object.freeze({activate,read,step,flush,stop});
}

// The proposed successor uses this gate for a retired legacy endpoint
// wrapper. Never dispatch old GET, walking, bus, lake or alarm after seal.
// The shipping isolated deployment must deactivate the former routes first;
// this is a secondary guard for an unexpected still-running legacy host.
export async function legacyLocalFootClosed(db){
 try{return !!await db.prepare(statusSQL).first()}
 catch{return true} // this wrapper is opt-in; unknown gate fails closed
}

// Binding-only wrapper around a legacy controller (not a public route).
// In the isolated successor use for BOTH its fetch and scheduled alarm.
export function withRetiredLocalFootGate(controller,db){
 return {async fetch(req){if(await legacyLocalFootClosed(db))return Response.json(fail('legacy-motion-retired'),{status:409});return controller.fetch(req)},
  async alarm(){if(!await legacyLocalFootClosed(db))return controller.alarm()}};
}
