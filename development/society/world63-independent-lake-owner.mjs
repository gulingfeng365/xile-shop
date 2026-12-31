// Dedicated isolated-D1 lake patrol. The normal realm clock and lake paths
// remain unchanged. An established owner foot and exact closed roster are
// mandatory, never a coordinate from HTTP. No production bindings/teleport.
import {isolatedSimulationIntent,simulationIntentEnabled,simulationIntentScope,simulationIntentCommand} from './world63-isolated-simulation-intent.mjs';
import {placedLakeEnabled,sendPlacedLakeTick} from './world63-placed-lake-writer.mjs';
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {lakePath} from './world63-regional-lake-owner.mjs';
import {createLakePatrol} from './world63-lake-patrol.mjs';
import {municipalRoadGroundFromCapturedWorks} from './world63-municipal-road-ground.mjs';
import {sceneCondition} from './player-scene-condition.mjs';
import {endurance} from '../../site/city2d-body.js';
import {hash} from './worker.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {blocker,lakeFooting} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {fleet} from '../../site/city2d-apricot-network.js';
import {flows,roadVehicleFootprint,occupiedLanding,pedestrianVehicleBlocked,createRoadClearance} from '../../site/city2d-traffic.js';

const wall="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const fail=(code,status=409)=>reply({ok:false,code},status);
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const directions=new Set(['north','south','east','west','hold']);
const emptyCivic=`COALESCE(json_type(w.body,'$.couriers'),'array')='array'
 AND COALESCE(json_array_length(w.body,'$.couriers'),0)=0
 AND COALESCE(json_type(w.body,'$.assemblies'),'array')='array'
 AND COALESCE(json_array_length(w.body,'$.assemblies'),0)=0`;
const epochSQL=`SELECT request_id||':'||world_ms AS epoch,command FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const token=req=>{
 const cs=(req.headers.get('cookie')??'').split(/;\s*/).filter(s=>s.startsWith('__Host-xile_session='));
 return cs.length===1&&/^[A-Za-z0-9_-]{16,256}$/.test(cs[0].slice(20))?cs[0].slice(20):null
};
async function intent(req){
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||
   req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return null;
 const stream=req.body?.getReader();if(!stream)return null;
 let n=0,data='';const dec=new TextDecoder('utf-8',{fatal:true});
 try{for(;;){const {done,value}=await stream.read();if(done)break;
  if((n+=value.byteLength)>256){await stream.cancel();return null}
  data+=dec.decode(value,{stream:true})}
  const m=JSON.parse(data+dec.decode());
  if(!m||!nat(m.sequence)||Array.isArray(m))return null;
  if(m.op==='steer'&&directions.has(m.direction)&&Object.keys(m).length===3)return m;
  if(['help','disconnect'].includes(m.op)&&Object.keys(m).length===2)return m;
 }catch{}
 return null
}
const inPark=t=>t?.lake===true&&t.x===(coreI+1)*width&&t.y===streetTop(coreJ+1);
// Only the immediate dry, traversable seam of the real pilot park. Never
// let the lake controller replace general street travel or cross a road.
// A committed normal 12-unit street hop can stop just short of this seam.
const vectors={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};
export function parkIngress(world,x,y){
 if(!nat(x)||!nat(y)||inPark(world.at(x,y)))return null;
 for(const [direction,[dx,dy]] of Object.entries(vectors)){
  for(let d=0;d<=12;d++){
   const nx=x+dx*d,ny=y+dy*d,tile=world.at(nx,ny);
   if(!tile||tile.network?.tunnel||pedestrianRoadPlace(tile,nx,ny)||blocker('street',nx,ny,world,true))break;
   if(inPark(tile))return {direction,distance:d,x:nx,y:ny}
  }
 }
 return null
}
function allowAdjacent(world,{from,to,resuming}){
 const p=parkIngress(world,from.x,from.y);
 if(!p)return false;
 if(resuming)return from.x===to.x&&from.y===to.y;
 const [dx,dy]=vectors[p.direction],a=to.x-from.x,b=to.y-from.y;
 // Only a cardinal movement towards the witnessed actual seam.
 if(a*dx+b*dy<=0||a*dy!==b*dx)return false;
 if(inPark(world.at(to.x,to.y)))return true;
 const n=parkIngress(world,to.x,to.y);
 return !!n&&n.direction===p.direction&&n.distance<p.distance
}
const admitted=p=>p&&!p.incident&&!p.deceased&&p.lifeStatus!=='deceased'&&!p.combatKnockdown&&!p.ride&&!p.tram&&!p.busRide&&
 !p.railJourney&&!p.metro2Journey&&!p.coastRide&&!p.serverDrive&&!['custody','criminalHold','sentence'].includes(p.armory?.case?.stage)&&
 nat(p.health)&&p.health>=1&&p.health<=100;
async function evidence(db,a,session){
 return db.prepare(`WITH e AS (${epochSQL})
 SELECT w.version,json_extract(w.body,'$.now') AS processed,json_extract(w.body,'$.works') AS works,p.body AS person,
 e.epoch,m.seq,m.receipt,m.topology,m.revision,m.x,m.y,m.motion_ms,m.world_ms
 FROM society_world w CROSS JOIN e
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE w.singleton=1 AND e.command='initial-national-world' AND m.lease IS NULL
 AND json_extract(w.body,'$.format')=2 AND json_type(w.body,'$.now')='integer' AND COALESCE(json_type(w.body,'$.works'),'object')='object'
 AND (SELECT count(*) FROM json_each(w.body,'$.works'))<=8192
 AND NOT EXISTS(SELECT 1 FROM json_each(w.body,'$.works') j WHERE j.type!='object'
  OR json_type(j.value,'$.slot') IS NOT 'integer' OR j.value->>'slot' NOT BETWEEN 0 AND 4
  OR json_type(j.value,'$.key') IS NOT 'integer' OR j.key IS NOT (j.value->>'key')||'-'||(j.value->>'slot'))
 AND ${emptyCivic}
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins) AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)
 AND NOT EXISTS(SELECT 1 FROM world63_bus_motion WHERE uid<>i.uid OR cid<>i.cid OR generation<>i.generation)`)
 .bind(a.domain,a.uid,a.cid,a.generation,session).first();
}
const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface'});
function clearPath(g,f,from,to){
 const tiles=new Map();
 for(const dx of [-320,0,320])for(const dy of [-320,0,320]){
  const t=g.world.at(to.x+dx,to.y+dy);if(!t)return false;tiles.set(t.key,t)
 }
 const buses=fleet(g.table,f.motionMs,g.world.busGroundRevision()).map(bodyOf);
 if(buses.length!==g.ids.length)return false;
 const ambient=[...tiles.values()].flatMap(t=>flows(t,f.motionMs));
 const lanes=createRoadClearance()(ambient,buses,f.motionMs,bodyOf,null,g.world);
 const bodies=buses.concat(ambient.map(bodyOf),lanes.map(bodyOf));
 if(!bodies.every(b=>[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0))return false;
 return !occupiedLanding(bodies,to.x,to.y)&&!pedestrianVehicleBlocked(bodies,from.x,from.y,to.x,to.y);
}
function stateFence(a,row,from,session){
 const c=a.clock,p=c.d1Proof;
 if(!p||p.domain!==a.domain||p.epoch!==a.worldEpoch||row.seq!==from.seq||row.receipt!==from.receipt||
   row.person!==from.person||row.x!==from.x||row.y!==from.y||
   row.motion_ms!==from.motion_ms||row.world_ms!==from.world_ms)return null;
 return {sql:` AND EXISTS(SELECT 1 FROM isolated_clock_physical_sample s JOIN isolated_clock_anchor k ON k.singleton=1
  AND s.domain=k.domain AND s.epoch=k.epoch AND s.revision=k.revision
  WHERE s.singleton=1 AND s.sample_id=? AND s.domain=? AND s.epoch=? AND s.revision=? AND s.wall_ms=?
  AND s.motion_ms=? AND s.world_ms=? AND s.motion_ms=k.anchor_motion_ms+s.wall_ms-k.anchor_wall_ms
  AND s.world_ms=k.anchor_world_ms+CAST((s.wall_ms-k.anchor_wall_ms)*k.rate AS INTEGER))
 AND EXISTS(SELECT 1 FROM society_world w CROSS JOIN isolated_motion_identity i CROSS JOIN (${epochSQL}) e
  WHERE w.singleton=1 AND i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
  AND e.epoch=? AND e.command='initial-national-world' AND w.version=? AND json_extract(w.body,'$.works') IS ?
  AND json_extract(w.body,'$.format')=2 AND json_type(w.body,'$.now')='integer'
  AND EXISTS(SELECT 1 FROM society_entities p WHERE p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version)
  AND ${emptyCivic}
  AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
  AND NOT EXISTS(SELECT 1 FROM shop_admins) AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)
  AND NOT EXISTS(SELECT 1 FROM world63_bus_motion WHERE uid<>i.uid OR cid<>i.cid OR generation<>i.generation))
 AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))`,
 args:[p.sampleId,p.domain,p.epoch,c.revision,c.serverMs,c.motionMs,c.worldMs,
 a.domain,a.uid,a.cid,a.generation,a.worldEpoch,from.version,from.works,session,a.uid]}
}
// Every mutation always uses the original writer-side age fence; only the
// post-failure SELECT uses the state predicates without the age predicate.
function commitFence(a,row,from,session){
 const state=stateFence(a,row,from,session);
 return state&&{sql:` AND ${wall} BETWEEN ? AND ?${state.sql}`,
  args:[a.clock.serverMs,a.clock.serverMs+100,...state.args]};
}
// D1 result metadata is optional. Distinguish service SQL execution time
// from the client-side end-to-end call, and never return rows/IDs/backend names.
function batchMeta(results){
 if(!Array.isArray(results)||!results.length)return null;
 const meta=results.map(r=>r?.meta);
 if(meta.some(m=>!m))return null;
 const sum=key=>meta.every(m=>Number.isFinite(m[key])&&m[key]>=0)?meta.reduce((n,m)=>n+m[key],0):null;
 const sql=meta.map(m=>m.timings?.sql_duration_ms??m.duration);
 return {sqlMs:sql.every(n=>Number.isFinite(n)&&n>=0)?Math.round(sql.reduce((a,b)=>a+b,0)*100)/100:null,
  rowsRead:sum('rows_read'),rowsWritten:sum('rows_written'),attempts:sum('total_attempts'),
  primary:meta.every(m=>typeof m.served_by_primary==='boolean')?meta.every(m=>m.served_by_primary):null}
}
export function withIndependentLake(Base=LatencyFencedExclusiveOwner){
 return class IndependentLakeOwner extends Base{
 constructor(ctx,env){super(ctx,env);this.lakeRun=null;this.lakeReason=null;this.lakeCatalog=null;this.lakeBusy=false;this.lakeReadBusy=false;this.lakeDiagnostic=null;this.lakeTiming=null;this.lakeRecovery=null}
 enabled(){return this.outer.WORLD63_ISOLATED_LAKE_ROLLOUT==='independent-d1-lake-v1'&&!!this.outer[isolatedD1ClockAuthority]}
 async prepareLake(session){
  if(!await this.init())return null;
  const a=this.a,db=this.outer.WORLD63_PRIVATE_SIM_DB,reg=this.outer.WORLD63_ISOLATED_SCENE_DB;
  const [from,manifest]=await Promise.all([evidence(db,a,session),
   reg.prepare(`SELECT roster,(SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN
    ('isolated_scene_manifest_update','isolated_scene_manifest_delete')) AS immutable FROM isolated_scene_manifest
    WHERE singleton=1 AND domain=? AND owner_id='apricot-north-exclusive-v1'`).bind(a.domain).first()]);
  const roads=from&&municipalRoadGroundFromCapturedWorks(from);
  if(!from||!roads||roads.epoch!==from.epoch||roads.version!==from.version||![from.seq,from.x,from.y,from.motion_ms,from.world_ms].every(nat))return null;
  const person=JSON.parse(from.person);
  if(!admitted(person)||person.cid!==a.cid||(person.generation??1)!==a.generation)return null;
  if(!this.lakeCatalog||roads.signature!==this.lakeCatalog.signature){
   // Base initialization may already have surveyed this exact road layer.
   // Reuse that server-built pure map, not a client snapshot or old works.
   const g=this.catalog?.signature===roads.signature?this.catalog:declaredIsolatedRoster(roads);if(!g)return null;
   this.lakeCatalog={...g,signature:roads.signature,digest:await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',g.world.busGroundRevision(),apricotLines,apricotTiming]))}
  }
  const g=this.lakeCatalog;
  if(manifest?.immutable!==2||manifest.roster!==JSON.stringify(g.roster)||g.digest!==from.topology)return null;
  return {a,db,from,person,g}
 }
 // Only a true physical D1 tick can alter life, foot or assistance state.
 // A gap is a frozen pose rebind, never retroactive water exposure.
 async tick(run){
  if(simulationIntentEnabled(this.outer)&&!placedLakeEnabled(this.outer))return {ok:false,code:'lake-control-placement-required'};
  if(placedLakeEnabled(this.outer)){
   const input=run.input,v=await sendPlacedLakeTick(this.outer,run);
   if(!v.result)return v;
   this.lakeDiagnostic=v.diagnostic;this.lakeTiming=v.timing;
   if(run.input===input&&Number.isSafeInteger(v.acceptedAt))run.input={...run.input,at:v.acceptedAt,fresh:false};
   return v.result
  }
  return this.localLakeTick(run)
 }
 async localLakeTick(run){
  // A successful prior atomic write supplies precisely the next expected
  // cursor and person bytes. It is scoped to this active run only. Reuse
  // avoids three network reads per frame, while the unchanged writer CAS
  // rejects any intervening world, identity, roster, seat, person or session
  // change. The clock still takes a fresh physical D1 sample every frame.
  const q=run.committed?.from.seq===run.sequence?run.committed:await this.prepareLake(run.session);
  if(!q||q.from.seq!==run.sequence||!inPark(q.g.world.at(q.from.x,q.from.y))&&!parkIngress(q.g.world,q.from.x,q.from.y))return {ok:false,code:'lake-foot-changed'};
  const {a,db,from,g}=q;
  const mailbox=simulationIntentEnabled(this.outer)?isolatedSimulationIntent(db,this.outer):null;
  const scope=mailbox?simulationIntentScope(q,run.session,run.runId):null;
  const control=mailbox&&run.writerId?await mailbox.read(scope,run.writerId):null;
  if(simulationIntentEnabled(this.outer)&&(!control||control.action==='disconnect'))return {ok:false,code:'lake-control-closed'};
  // A cold placed invocation may outlast the user's 1s steering intent.
  // On dry ground / shallow water, keep the authenticated command window
  // available without manufacturing stationary receipts or advancing the
  // exact foot sequence. A newly authenticated steer can then bind that
  // same actual foot. Never renew an old direction or suppress deep
  // exposure / an already required rescue.
  if(control?.action==='hold'){
   const water=lakeFooting(g.world.at(from.x,from.y),from.x,from.y),person=q.person;
   const condition=sceneCondition(person,from.world_ms,true);
   const rescue=water&&(condition.waterRescue==='assisted-return'||
    person.sceneHazard?.lakeAssist?.receipt===from.receipt||
    endurance(person,from.world_ms,{protocol:'world63-dual-phase-v1',motionMs:from.motion_ms,revision:from.revision}).winded);
   if(water?.kind!=='deep'&&!rescue)return {ok:true,skip:true,waitingControl:true};
  }
  const commandGate=control?mailbox.fence(scope,control.command_revision,control.action,run.writerId):null;
  if(control&&!commandGate)return {ok:false,code:'lake-control-closed'};
  const sampleStart=performance.now();
  const c=await this.outer[isolatedD1ClockAuthority].samplePhysical();
  const sampleReturn=performance.now();
  if(!c?.ok||c.d1Proof?.domain!==a.domain||c.d1Proof?.epoch!==from.epoch||c.revision!==from.revision||
    c.worldMs<from.processed)return {ok:false,code:'lake-clock-unavailable'};
  if(!control&&c.motionMs<run.input.at)return {ok:false,code:'lake-control-clock-regressed'};
  const dt=c.motionMs-from.motion_ms;
  if(dt<100)return dt<0?{ok:false,code:'clock-regressed'}:{ok:true,skip:true};
  const direction=dt>250?'resume':control?(control.action==='steer'?control.direction:control.action):run.help?'help':c.motionMs-run.input.at<=1000?run.input.direction:'hold';
  // The only permitted gap continuity is an unchanged, actual held
  // deep-water foot from this same live placed writer and command version.
  // A gap is still resume/no translation, and its duration earns zero
  // exposure credit. The exact SQL actor/foot/command/lease fence remains.
  const held=run.heldProof,waterAtFoot=lakeFooting(g.world.at(from.x,from.y),from.x,from.y);
  const preserveHeldExposure=dt>250&&dt<=1000&&control?.action==='hold'&&waterAtFoot?.kind==='deep'&&
   held?.seq===from.seq&&held.receipt===from.receipt&&held.x===from.x&&held.y===from.y&&
   held.commandRevision===control.command_revision&&held.writerId===run.writerId;
  const env={XILE_DB:db};
  const ticket={...a,ok:true,clock:c,epoch:from.epoch,worldEpoch:from.epoch,expectedVersion:from.version,
   lakeTick:{persistedAt:from.processed,evaluatedAt:c.worldMs,session:run.session,preserveHeldExposure,current:()=>this.lakeRun===run}};
  // Existing lake/patrol state machine, shore path and nonfatal algorithm
  // are reused unchanged. The extra atomic SQL fence is the only write
  // admission: same sample, identity, head, roster exclusivity, expiry.
  const timing=(batchStart,batchMs)=>({sampleRoundTripMs:Math.round(sampleReturn-sampleStart),
   prepareToSendMs:batchStart===null?null:Math.round(batchStart-sampleReturn),batchRoundTripMs:batchMs});
  const advance=createLakePatrol({trial:a,db,world:g.world,digest:g.digest,sessionActor:async()=>ticket,
   // The authoritative prepareLake read precedes the physical writer sample.
   // Reuse only that exact server-owned snapshot. The unchanged final SQL
   // transaction still compares the current person, foot, world and session.
   // Avoid an extra network read inside the 100 ms sample-to-commit fence.
   preparedFoot:t=>t===ticket?{...from,uid:a.uid,cid:a.cid,generation:a.generation,
    world_epoch:from.epoch,lease:null}:null,
   observeCommit:({batchStart,batchMs,batchResults,committedFoot})=>{
    if(this.lakeRun===run&&committedFoot.seq===from.seq+1&&committedFoot.version===from.version+1){
     const person=JSON.parse(committedFoot.person);
     run.committed={...q,from:{...from,...committedFoot},person};
     run.heldProof=control?.action==='hold'&&waterAtFoot?.kind==='deep'&&committedFoot.x===from.x&&committedFoot.y===from.y&&
      person.lakeExposure?.at===committedFoot.world_ms&&person.lakeExposure.zone==='deep-lake'?
      {seq:committedFoot.seq,receipt:committedFoot.receipt,x:committedFoot.x,y:committedFoot.y,commandRevision:control.command_revision,writerId:run.writerId}:null;
    }
    this.lakeTiming={...timing(batchStart,batchMs),committed:true,d1:batchMeta(batchResults)};
   },
   observeFailure:async({phase,category,sample,batchStart,batchMs})=>{
    this.lakeTiming={...timing(batchStart,batchMs),committed:false,d1:null};
    this.lakeDiagnostic={phase,category,batchMs,postFailureSampleAgeMs:null,postFailureStateMatches:null};
    const proof=sample?.d1Proof;
    const row=proof&&await db.prepare(`SELECT ${wall}-wall_ms AS age FROM isolated_clock_physical_sample
      WHERE singleton=1 AND sample_id=? AND domain=? AND epoch=? AND revision=?`)
      .bind(proof.sampleId,a.domain,from.epoch,from.revision).first();
    // Read-only comparison AFTER the transaction has failed; the real guard
    // is unchanged. This is not a historical claim about the writer instant.
    const gate=stateFence(ticket,from,from,run.session);
    const state=gate&&await db.prepare(`SELECT CASE WHEN
      EXISTS(SELECT 1 FROM world63_bus_motion WHERE uid=? AND cid=? AND generation=? AND world_epoch=?
       AND topology=? AND revision=? AND lease IS NULL AND seq=? AND receipt=? AND x=? AND y=? AND world_ms=? AND motion_ms=?)
      AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND body=?)
      AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?)${gate.sql}
      THEN 1 ELSE 0 END AS same`).bind(a.uid,a.cid,a.generation,from.epoch,from.topology,from.revision,
       from.seq,from.receipt,from.x,from.y,from.world_ms,from.motion_ms,a.uid,from.person,from.version,from.processed,...gate.args).first();
    this.lakeDiagnostic={phase,category,batchMs,postFailureSampleAgeMs:Number.isSafeInteger(row?.age)?row.age:null,
     postFailureStateMatches:state?.same===1?true:state?.same===0?false:null};
   },
   clearPath:async(f,b,e)=>clearPath(g,f.clock,b,e),allowAdjacent:m=>allowAdjacent(g.world,m),commitFence:({a,row})=>{
    const physical=commitFence(a,row,from,run.session);
    if(!physical)return null;
    return commandGate?{sql:physical.sql+commandGate.sql,args:[...physical.args,...commandGate.args]}:physical
   }});

  if(!advance)return {ok:false,code:'lake-surface-unavailable'};
  const outcome=await advance(ticket,env,{direction,sequence:from.seq+1});
  // If an authenticated command replaced this sample during the atomic
  // batch, it must be discarded. Only a newly sampled next tick may use
  // the newer control. A state/session loss or unknown commit is terminal.
  if(control&&!outcome.ok&&outcome.code==='unconfirmed'&&this.lakeDiagnostic?.postFailureStateMatches===true&&
     this.lakeDiagnostic?.category==='society-conflict'){
   const current=await mailbox.read(scope,run.writerId);
   if(!current||current.action==='disconnect')return {ok:false,code:'lake-control-closed'};
   if(current.command_revision!==control.command_revision||current.action!==control.action)
    return {ok:true,skip:true,controlChanged:true};
  }
  return outcome
 }
 async runLake(run){
  let reason='window-ended';
  run.nextStart??=performance.now()+130;
  try{
   for(let n=0;n<100&&this.lakeRun===run;n++){
    // Count the previous frame's I/O toward the cadence. Always yield for
    // controls; never replay intervals or use this timer as motion evidence.
    await pause(Math.max(10,run.nextStart-performance.now()));
    if(performance.now()>=run.deadline){reason='window-ended';break}
    run.nextStart=performance.now()+130;run.attempts=n+1;
    if(this.lakeRun!==run)return;
    if(this.lakeBusy||this.fencedBusy){
     // A short concurrent control read must not discard an entire frame.
     // Retry after yielding, never replay. Genuine long contention still
     // produces a >250ms stationary rebind; the attempt cap still applies.
     run.nextStart=performance.now()+15;continue
    }
    this.lakeBusy=true;
    let r;try{r=await this.tick(run)}finally{this.lakeBusy=false}
    if(run.mailboxScope){const until=performance.now()+3000;while(this.lakeReadBusy&&this.lakeRun===run&&performance.now()<until)await pause(15)}
    if(!r.ok){
     reason=r.code;
     // A failed writer transaction may be re-evaluated only when the
     // exact state/identity/session/sample proof still matches AFTER the
     // failure. Never replay the old physical sample or movement. The
     // next tick acquires a NEW writer-clock sample; a >250ms interval is
     // only a stationary rebind. Any state conflict or uncertain DB error
     // remains terminal. Budget persists across held-control windows.
     const d=this.lakeDiagnostic;
     if(r.code==='unconfirmed'&&d?.phase==='commit'&&d.category==='society-conflict'&&
        d.postFailureStateMatches===true&&d.postFailureSampleAgeMs>100&&
        (run.recoveries??0)<4&&(run.consecutiveRecoveries??0)<2&&
        performance.now()+30<run.deadline&&this.lakeRun===run){
      run.recoveries=(run.recoveries??0)+1;
      run.consecutiveRecoveries=(run.consecutiveRecoveries??0)+1;
      this.lakeRecovery={resampled:run.recoveries,recovered:run.recovered??0};
      this.lakeDiagnostic=null;run.nextStart=performance.now()+15;continue
     }
     break
    }
    if(r.skip)continue;
    if(run.consecutiveRecoveries){
     run.recovered=(run.recovered??0)+1;run.consecutiveRecoveries=0;
     this.lakeRecovery={resampled:run.recoveries,recovered:run.recovered};
    }
    if(!r.windowError)this.lakeDiagnostic=null;reason='window-ended';run.sequence=r.sequence;
    if(r.assist==='returning')run.help=true;
    if(r.assist==='ashore'||r.zone==='dry'&&run.wet){reason='ashore';break}
    if(r.zone!=='dry')run.wet=true;
    if(r.windowError){reason=r.windowError;break}
    if(placedLakeEnabled(this.outer)){
     // A placed request can be much longer than a local tick. Complete
     // one directional window on dry/shore so the next actual command
     // can immediately be accepted; deep-water hold/help remains live.
     if(!run.mailboxScope&&r.zone!=='deep'&&!run.help){reason='window-ended';break}
     run.nextStart=performance.now()+350;
    }
   }
  }catch{reason='lake-tick-unavailable'}
  finally{if(this.lakeRun===run){
   run.finishing=true;if(run.mailboxScope&&Number.isSafeInteger(run.commandRevision)){
    const box=isolatedSimulationIntent(this.outer.WORLD63_PRIVATE_SIM_DB,this.outer);
    await box?.finish(run.mailboxScope,run.commandRevision)
   }
   if(this.lakeRun===run){this.lakeRun=null;this.lakeReason=reason}
  }}
 }
 async fetch(req){
  if(!this.enabled())return super.fetch(req);
  const u=new URL(req.url);
  if(u.pathname!==lakePath){
   if(this.lakeRun||this.lakeBusy)return fail('lake-owner-active');
   return super.fetch(req)
  }
  if(u.origin!=='https://isolated-motion.internal'||u.search||req.headers.get('X-Xile-Map-Mode')!=='national-63')return fail('invalid-lake-intent',400);
  if(!['GET','POST'].includes(req.method))return fail('method',405);
  // A remote window does not use local mutable map/foot state; permit
  // a read-only authoritative snapshot while it is in flight without
  // unlocking or changing the mutating owner. All POSTs remain serialized.
  const placedBusy=placedLakeEnabled(this.outer)&&this.lakeBusy&&!!this.lakeRun&&!this.fencedBusy;
  const inFlightRead=placedBusy&&req.method==='GET';
  // A rescue request is high priority and only records intent, never a
  // coordinate or a life change. The current remote frame remains fenced.
  const queued=placedBusy&&req.method==='POST'?await intent(req.clone()):null;
  const inFlightHelp=queued?.op==='help'&&!!this.lakeRun;
  const inFlightCommand=!!queued&&!!this.lakeRun&&simulationIntentEnabled(this.outer);
  const inFlightAccess=inFlightRead||inFlightHelp||inFlightCommand;
  if(this.fencedBusy||this.lakeBusy&&!inFlightAccess||inFlightAccess&&this.lakeReadBusy)return fail('owner-busy');
  if(inFlightAccess)this.lakeReadBusy=true;else this.lakeBusy=true;
  try{
   const raw=token(req);if(!raw)return fail('session',403);
   const session=await hash(raw),q=await this.prepareLake(session);
   if(!q)return fail('lake-foot-unavailable');
   const {from,g,person}=q,tile=g.world.at(from.x,from.y);
   const approach=parkIngress(g.world,from.x,from.y);
   if(!inPark(tile)&&!approach)return fail('outside-park');
   const water=lakeFooting(tile,from.x,from.y);
   const res=await this.outer.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
   if(!res.ok)return fail('lake-clock-unavailable');
   let clock=await res.json();
   if(clock.revision!==from.revision||clock.motionMs<from.motion_ms||clock.worldMs<from.world_ms)return fail('lake-clock-regressed');
   const condition=sceneCondition(person,clock.worldMs,true);
   if(req.method==='GET'){
    const active=this.lakeRun;
    if(active?.session===session&&from.seq>=(active.observedSequence??active.sequence))active.observedSequence=from.seq;
    return reply({ok:true,sequence:from.seq,x:from.x,y:from.y,zone:water?.kind??'dry',condition,
     approach:approach?{direction:approach.direction,distance:approach.distance}:null,running:!!this.lakeRun,reason:this.lakeRun?null:this.lakeReason,diagnostic:this.lakeRun?null:this.lakeDiagnostic,timing:this.lakeRun&&!inFlightRead?null:this.lakeTiming,recovery:this.lakeRun?null:this.lakeRecovery,assisting:!!this.lakeRun?.help||
     !!water&&(person.sceneHazard?.lakeAssist?.receipt===from.receipt||condition.waterRescue==='assisted-return')});
   }
   const m=queued??await intent(req);if(!m)return fail('invalid-lake-intent',400);
   if(this.lakeRun?.finishing)return fail('lake-control-run-ended');
   // Rescue and stop are non-positional. Rescue requires a recent
   // genuinely observed foot still in water. Stop can use the last
   // genuinely observed sequence of this same authenticated active run,
   // regardless of how many more frames committed; it can only stop.
   // Steering always requires the exact current foot.
   const sameObserved=placedLakeEnabled(this.outer)&&this.lakeRun?.session===session&&
    this.lakeRun.observedSequence===m.sequence&&from.seq>=m.sequence;
   const observedControl=sameObserved&&(m.op==='help'&&!!water&&from.seq-m.sequence<=12||
    simulationIntentEnabled(this.outer)&&m.op==='disconnect');
   if(m.sequence!==from.seq&&!observedControl)return fail('stale-control');
   if(this.lakeRun&&(this.lakeRun.session!==session||(!inFlightHelp&&!inFlightCommand&&this.lakeRun.sequence!==from.seq)||((inFlightHelp||inFlightCommand)&&this.lakeRun.sequence>from.seq)))return fail('lake-owner-active');
   if(m.op==='disconnect'&&!simulationIntentEnabled(this.outer)){this.lakeRun=null;this.lakeReason='disconnected';return reply({ok:true,running:false})}
   if(m.op==='help'&&!water)return fail('not-in-water');
   if(approach&&m.op!=='disconnect'&&m.direction!==approach.direction)return fail('park-approach-direction-required');
   const prior=this.lakeRun;let runId=prior?.runId??crypto.randomUUID(),mailboxScope=null,commandRevision=null;
   const input={direction:m.direction??'hold',at:clock.motionMs,fresh:true};
   if(simulationIntentEnabled(this.outer)){
    if(!placedLakeEnabled(this.outer)||!this.outer.WORLD63_LAKE_WRITER_SELF?.fetch)return fail('lake-control-placement-required');
    const box=isolatedSimulationIntent(q.db,this.outer);if(!box)return fail('lake-control-unavailable');
    mailboxScope=simulationIntentScope(q,session,runId);
    let command=simulationIntentCommand(m,from.seq),saved;
    if(prior){
     if(!prior.mailboxScope||prior.mailboxScope.run!==runId||!nat(prior.commandRevision))return fail('lake-control-run-conflict');
     saved=m.op==='disconnect'?await box.stopAtCurrent(mailboxScope,m.sequence,prior.commandRevision):
      await box.update(mailboxScope,command,prior.commandRevision);
     if(m.op==='disconnect'&&saved)command={...command,footSeq:saved.foot_seq};
     // The only stale input accepted is the already validated observed
     // non-positional help. If a physical frame wins between our read and
     // its exact command CAS, re-read the real current foot once; never
     // bind the browser's old coordinate/sequence to SQL.
     if(!saved&&m.op==='help'&&this.lakeRun===prior){
      const fresh=await this.prepareLake(session);
      if(fresh&&fresh.from.epoch===from.epoch&&fresh.from.revision===from.revision&&
         fresh.from.seq>=m.sequence&&fresh.from.seq-m.sequence<=12&&
         (m.op==='disconnect'||lakeFooting(fresh.g.world.at(fresh.from.x,fresh.from.y),fresh.from.x,fresh.from.y))){
       command=simulationIntentCommand(m,fresh.from.seq);
       saved=await box.update(mailboxScope,command,prior.commandRevision)
      }
     }
    }else{
     const durable=await box.recover(mailboxScope);
     if(durable){runId=durable.run_id;mailboxScope=simulationIntentScope(q,session,runId);
      saved=await box.update(mailboxScope,command,durable.command_revision)
     }else if(m.op!=='disconnect')saved=await box.open(mailboxScope,command);
    }
    if(!saved)return fail('lake-control-command-conflict');
    commandRevision=saved.command_revision;
    if(prior&&(this.lakeRun!==prior||prior.finishing)){
     await box.finish(mailboxScope,commandRevision);
     return fail('lake-control-run-ended')
    }
    if(prior){prior.commandRevision=commandRevision;prior.input=input;if(m.op==='help')prior.help=true}
    if(m.op==='disconnect'){if(this.lakeRun===prior)this.lakeRun=null;this.lakeReason='disconnected';return reply({ok:true,running:false,commandRevision,sequence:command.footSeq})}
    if(inFlightAccess&&prior)return reply({ok:true,running:true,sequence:command.footSeq,commandRevision,queuedHelp:m.op==='help'},202);
   }
   if(inFlightHelp){
    if(!prior||prior.session!==session||!water)return fail('lake-owner-active');
    prior.input=input;prior.help=true;
    return reply({ok:true,running:true,sequence:from.seq,queuedHelp:true},202)
   }
   if(prior){prior.input=input;if(m.op==='help')prior.help=true}
   // Only a new, fully authenticated command matching the committed sequence
   // may carry the existing live run into another request's bounded window.
   // GET never renews; re-use the deadline and due time, not a replayed dt.
   if(!prior||!simulationIntentEnabled(this.outer)&&prior.attempts>=50&&performance.now()<prior.deadline){
    if(typeof this.ctx.waitUntil!=='function'){
     if(mailboxScope)await isolatedSimulationIntent(q.db,this.outer)?.finish(mailboxScope,commandRevision);
     return fail('no-scheduler',503)
    }
    const run={session,runId,sequence:from.seq,input,mailboxScope,commandRevision,help:prior?.help||m.op==='help'||condition.waterRescue==='assisted-return'||
     !!water&&person.sceneHazard?.lakeAssist?.receipt===from.receipt,wet:prior?.wet||!!water,
     attempts:0,nextStart:prior?.nextStart,deadline:prior?.deadline??performance.now()+300000,committed:q,
     recoveries:prior?.recoveries??0,consecutiveRecoveries:prior?.consecutiveRecoveries??0,recovered:prior?.recovered??0};
    this.lakeRun=run;this.lakeDiagnostic=null;this.lakeTiming=null;this.lakeRecovery=prior?this.lakeRecovery:null;
    try{this.ctx.waitUntil(this.runLake(run))}catch{this.lakeRun=prior;if(mailboxScope)await isolatedSimulationIntent(q.db,this.outer)?.finish(mailboxScope,commandRevision);return fail('no-scheduler',503)}
   }
   return reply({ok:true,running:true,sequence:from.seq},202)
  }catch{return fail('lake-unavailable',503)}
  finally{if(inFlightAccess)this.lakeReadBusy=false;else this.lakeBusy=false}
 }
}

}
export const IndependentLakeOwner=withIndependentLake();
