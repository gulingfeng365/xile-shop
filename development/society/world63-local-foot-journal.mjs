// Isolated next-stage primitive, not mounted by any Worker or HTTP endpoint.
// The named SQLite Durable Object owns the foot/event journal. Remote D1
// can receive an exact replica of committed events, NEVER supply live feet.
import {planWorld63StreetHop} from './world63-street-hop.mjs';
import {occupiedLanding,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';

const id=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(v);
const n=v=>Number.isSafeInteger(v)&&v>=0;
const fail=code=>({ok:false,code});
const scopeKey=s=>JSON.stringify([s.domain,s.owner,s.uid,s.cid,s.generation,s.worldEpoch,s.topologyVersion,s.fence]);
const sameActor=(s,a)=>a?.uid===s.uid&&a.cid===s.cid&&a.generation===s.generation&&a.worldEpoch===s.worldEpoch;
const validScope=s=>s&&['domain','owner','uid','cid','worldEpoch','topologyVersion','fence'].every(k=>id(s[k]))&&n(s.generation)&&s.generation>0;
const groups=['vehicles','parked','pedestrians','closures','seats'];
const validBody=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 Math.abs(b.c*b.c+b.s*b.s-1)<.0001&&b.halfLength>0&&b.halfWidth>0&&['surface','underpass'].includes(b.level);
const schema=[
 'CREATE TABLE IF NOT EXISTS local_foot_owner(singleton INTEGER PRIMARY KEY CHECK(singleton=1),scope TEXT NOT NULL,stopped INTEGER NOT NULL DEFAULT 0 CHECK(stopped IN(0,1)))',
 'CREATE TABLE IF NOT EXISTS local_foot_head(singleton INTEGER PRIMARY KEY CHECK(singleton=1),sequence INTEGER NOT NULL,receipt TEXT NOT NULL UNIQUE,body TEXT NOT NULL CHECK(json_valid(body)))',
 'CREATE TABLE IF NOT EXISTS local_foot_event(sequence INTEGER PRIMARY KEY,request_id TEXT NOT NULL UNIQUE,intent TEXT NOT NULL,previous TEXT,receipt TEXT NOT NULL UNIQUE,body TEXT NOT NULL CHECK(json_valid(body)),synced INTEGER NOT NULL DEFAULT 0 CHECK(synced IN(0,1)))'
];

function validateObservation(o,scope,foot,world,wall){
 const c=o?.clock;
 return o?.source==='local-owner-scene-v1'&&o.scope===scopeKey(scope)&&sameActor(scope,o.actor)&&
 o.actorActive===true&&o.fence===scope.fence&&o.sequence===foot.sequence&&o.receipt===foot.receipt&&
 n(o.worldVersion)&&o.worldVersion>=foot.worldVersion&&o.groundRevision===world.busGroundRevision()&&
 n(o.sampledWallMs)&&wall>=o.sampledWallMs&&wall-o.sampledWallMs<=100&&
 c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&[1.5,50].includes(c.rate)&&
 c.revision===foot.clockRevision&&n(c.worldMs)&&n(c.motionMs)&&c.worldMs>=foot.worldMs&&c.motionMs>=foot.motionMs&&
 Math.abs(c.worldMs-foot.worldMs-(c.motionMs-foot.motionMs)*c.rate)<=c.rate+1&&
 groups.every(g=>o.coverage?.[g]===true)&&Array.isArray(o.bodies)&&o.bodies.every(validBody)&&
 // The private scene assembles all other occupants, NOT this same foot.
 !o.bodies.some(b=>b.actor&&sameActor(scope,b.actor))
}

// observe and initialProof are server-local synchronous capabilities.
// A future owner must feed them locally committed clock, identity and scene
// evidence, never browser data or stale D1 positions. Scope authorization and
// exclusion of the legacy writer must be established before cutover.
export function createLocalFootJournal({storage,scope,world,observe,initialProof,now=Date.now}){
 if(!validScope(scope)||typeof storage?.transactionSync!=='function'||!storage.sql?.exec||
   typeof observe!=='function'||typeof initialProof!=='function'||typeof world?.busGroundRevision!=='function')
   throw TypeError('private SQLite owner capabilities required');
 scope=Object.freeze({...scope});const key=scopeKey(scope),query=(q,...args)=>storage.sql.exec(q,...args);
 const one=(q,...args)=>Array.from(query(q,...args))[0]??null;
 const transaction=fn=>storage.transactionSync(fn);
 for(const q of schema)query(q);
 const owner=()=>one('SELECT * FROM local_foot_owner WHERE singleton=1');
 const head=()=>{const row=one('SELECT body FROM local_foot_head WHERE singleton=1');return row&&JSON.parse(row.body)};
 const active=()=>{const row=owner();return row?.scope===key&&row.stopped===0};
 const byRequest=req=>one('SELECT * FROM local_foot_event WHERE request_id=?',req);
 const snapshot=()=>active()?head():null;
 function append(foot,request,intent,previous){
  const body=JSON.stringify(foot);
  query('INSERT INTO local_foot_event(sequence,request_id,intent,previous,receipt,body) VALUES(?,?,?,?,?,?)',
    foot.sequence,request,intent,previous,foot.receipt,body);
  if(previous===null)query('INSERT INTO local_foot_head VALUES(1,?,?,?)',foot.sequence,foot.receipt,body);
  else query('UPDATE local_foot_head SET sequence=?,receipt=?,body=? WHERE singleton=1 AND receipt=?',
   foot.sequence,foot.receipt,body,previous);
  if(head()?.receipt!==foot.receipt)throw Error('local-head-conflict');
 }
 function initialize(){
  return transaction(()=>{
   if(owner())return active()&&head()?{ok:true,foot:head()}:fail('wrong-owner-or-stopped');
   // Callable only on this server-local owner. No checkpoint read is exposed.
   const p=initialProof();
   if(p?.source!=='exclusive-verified-first-placement-cutover-v1'||p.scope!==key||p.legacyWriterClosed!==true||
      !p.foot||p.foot.sequence!==0||!id(p.foot.receipt)||!sameActor(scope,p.foot)||
      p.foot.topologyVersion!==scope.topologyVersion||p.foot.room!=='street'||
      p.foot.source!=='initial-street-placement'||!['worldMs','motionMs','clockRevision','x','y','worldVersion'].every(k=>n(p.foot[k])))
    return fail('cutover-unproven');
   const foot=Object.freeze({...p.foot});
   query('INSERT INTO local_foot_owner(singleton,scope) VALUES(1,?)',key);
   append(foot,'initial-cutover','initial',null);
   return {ok:true,foot}
  })
 }
 function step(actor,intent){
  if(!sameActor(scope,actor)||!intent||Object.keys(intent).length!==3||
    !id(intent.requestId)||intent.requestId==='initial-cutover'||!n(intent.sequence)||!id(intent.direction))
   return fail('invalid-intent');
  const fingerprint=JSON.stringify([intent.sequence,intent.direction]);
  return transaction(()=>{
   if(!active())return fail('owner-unavailable');
   const before=head();
   if(!before)return fail('position-not-established');
   const existing=byRequest(intent.requestId);
   if(existing&&existing.intent!==fingerprint)return fail('request-conflict');
   // Authorization remains an explicit local observation even for retries.
   // A retry must not replay movement; return the current authoritative foot.
   const o=observe({scope,foot:before});
   if(!validateObservation(o,scope,before,world,now()))return fail('scene-unavailable');
   if(existing)return {ok:true,replayed:true,receipt:existing.receipt,foot:before};
   const plan=planWorld63StreetHop({actor,accepted:before,step:{sequence:intent.sequence,direction:intent.direction},
    world,topologyVersion:scope.topologyVersion,clock:o.clock});
   if(!plan)return fail('step-blocked');
   const {x,y}=plan.next;
   if(occupiedLanding(o.bodies,x,y)||pedestrianVehicleBlocked(o.bodies,before.x,before.y,x,y))
    return fail('step-blocked');
   // No awaited RPC or remote DB in this transaction. Recheck actual local
   // wall deadline and ground immediately before the atomic foot/event pair.
   if(!validateObservation(o,scope,before,world,now()))return fail('scene-unavailable');
   const foot={...plan.next,receipt:crypto.randomUUID(),worldVersion:o.worldVersion};
   append(foot,intent.requestId,fingerprint,before.receipt);
   return {ok:true,replayed:false,receipt:foot.receipt,foot};
  })
 }
 // An explicit control-plane fence revocation is persisted. No old D1 row,
 // process restart or second owner incarnation can re-enable this journal.
 const stop=()=>transaction(()=>{if(!active())return false;query('UPDATE local_foot_owner SET stopped=1 WHERE singleton=1');return true});
 const nextCheckpoint=()=>owner()?.scope===key?one('SELECT sequence,receipt,previous,body FROM local_foot_event WHERE synced=0 ORDER BY sequence LIMIT 1'):null;
 async function flush(checkpointDB,{limit=32}={}){
  if(!checkpointDB?.prepare||!n(limit)||limit>100)return fail('invalid-checkpoint');
  let sent=0;
  for(;sent<limit;sent++){
   const event=nextCheckpoint();if(!event)break;
   // The DB has a separately provisioned immutable scope. It refuses
   // gaps, wrong generations/epochs and conflicting sequence/receipt.
   // Each insert is idempotent; a crash after remote insert and before local
   // ack only retries that exact record. No checkpoint response changes feet.
   try{
    await checkpointDB.prepare(`INSERT INTO local_motion_checkpoint(scope,sequence,receipt,previous,body)
     SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM local_motion_checkpoint_scope WHERE singleton=1 AND scope=?)
     AND ((?=0 AND ? IS NULL) OR EXISTS(
      SELECT 1 FROM local_motion_checkpoint WHERE scope=? AND sequence=?-1 AND receipt=?))
     ON CONFLICT DO NOTHING`).bind(key,event.sequence,event.receipt,event.previous,event.body,key,
       event.sequence,event.previous,key,event.sequence,event.previous).run();
    const saved=await checkpointDB.prepare('SELECT receipt,previous,body FROM local_motion_checkpoint WHERE scope=? AND sequence=?')
     .bind(key,event.sequence).first();
    if(saved?.receipt!==event.receipt||saved.previous!==event.previous||saved.body!==event.body)return fail('checkpoint-conflict');
    transaction(()=>query('UPDATE local_foot_event SET synced=1 WHERE sequence=? AND receipt=?',event.sequence,event.receipt));
   }catch{return {...fail('checkpoint-unavailable'),sent}}
  }
  return {ok:true,sent,pending:!!nextCheckpoint()}
 }
 return Object.freeze({initialize,step,snapshot,stop,flush});
}
export const localFootScopeKey=scopeKey;
