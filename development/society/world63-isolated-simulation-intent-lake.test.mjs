import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentLakeOwner} from './world63-independent-lake-owner.mjs';
import {independentIsolatedClockEnv} from './world63-isolated-independent-clock.mjs';
import {shore,scheduledShoreStart,shoreSchedule} from './world63-isolated-shore-scene.mjs';
import {acceptPlacedLakeTick,createPlacedLakeExecutor} from './world63-placed-lake-writer.mjs';
import {lakePath} from './world63-regional-lake-owner.mjs';
import {hash} from './worker.mjs';
import {isolatedSimulationIntent} from './world63-isolated-simulation-intent.mjs';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function transport(raw,rtt,{before,after,rejected}={}){
 const native=new WeakMap();
 function wrap(statement){
  const s={first:async()=>{await pause(rtt);return statement.first()},all:async()=>{await pause(rtt);return statement.all()},run:async()=>{await pause(rtt);return statement.run()}};
  if(statement.bind)s.bind=(...a)=>wrap(statement.bind(...a));native.set(s,statement);return s
 }
 return {prepare:sql=>wrap(raw.prepare(sql)),batch:async list=>{
  await pause(rtt);await before?.();
  try{const r=raw.batch(list.map(x=>native.get(x)));await after?.();return r}
  catch(e){await rejected?.(e);throw e}
 }}
}
test('placed physical consumer rejects replaced command at fresh sample, then rescues using observed same-run help, and disconnect stops next receipt',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');t.after(()=>{db.close();reg.close()});
 const worldMs=1802480205842,seed=await buildIsolatedBootstrap({...shore,worldMs,revision:3,createdAt:'2026-12-23T00:00:00Z'});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene','world63-isolated-simulation-intent'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 const minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString(),sim=fixtureDB(db),registry=fixtureDB(reg);
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:worldMs+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_SHORE_SCENE:'lake-20261225-v1',
  WORLD63_ISOLATED_SHORE_ONCE:'owner-approved-shore-v1',WORLD63_ISOLATED_SHORE_START_UTC:minute};
 const setup=await scheduledShoreStart({scheduledTime:Date.parse(minute),cron:shoreSchedule(minute)},raw);assert.ok(setup.ok,JSON.stringify(setup));
 delete raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP;delete raw.WORLD63_ISOLATED_SHORE_ONCE;delete raw.WORLD63_ISOLATED_SHORE_START_UTC;
 const token=crypto.randomUUID(),session=await hash(token),issued=Date.now()-10;
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(session,shore.uid,'2099-01-01','');
 db.prepare('INSERT INTO isolated_login_grants(code_hash,domain,uid,cid,generation,issued_ms,expires_ms,consumed_ms,session_hash,session_expires_ms) VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(await hash(crypto.randomUUID()),shore.domain,shore.uid,shore.cid,1,issued,issued+120000,issued+1,session,issued+1800000);
 const cursor=()=>db.prepare('SELECT * FROM world63_bus_motion').get(),body=()=>db.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body;
 const initial=cursor();
 // Real previous scoped movement, not fixture teleport or forged timestamps:
 // use actual writer samples/receipts from the dry admission all the way in.
 const legacyEnv=independentIsolatedClockEnv(raw),legacy=new IndependentLakeOwner({},legacyEnv);
 const q=await legacy.prepareLake(session);assert.ok(q);
 const run={session,runId:crypto.randomUUID(),sequence:initial.seq,input:{direction:'north',at:initial.motion_ms},help:false,committed:q};
 legacy.lakeRun=run;
 let deep=false;
 for(let n=0;n<75;n++){
  await pause(130);
  const c=await (await legacyEnv.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'))).json();
  run.input={direction:'north',at:c.motionMs};
  const r=await legacy.localLakeTick(run);assert.ok(r.ok,JSON.stringify(r));if(r.skip)continue;
  run.sequence=r.sequence;if(r.zone==='deep'){deep=true;break}
 }
 assert.ok(deep&&cursor().y<initial.y,'real physical entry to deep');const deepFoot=cursor();
 legacy.lakeRun=null;
 // Use the same D1 and identity through the protected placed service. Inject
 // a real authenticated user command between old physical sample and SQL.
 let owner,mode='rescue',commits=0,observed=null,helpAccepted=false,disconnectAccepted=false,
  rejected=0,staleFoot=null,staleBody=null,rejectedAge=null,readProof=null,freshAge=null,freshRejected=false,lostBefore=null,lostRun=null;
 const origin='https://isolated-motion.internal',headers={origin,cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63','content-type':'application/json'};
 const get=()=>owner.fetch(new Request(origin+lakePath,{headers}));
 const post=(op,sequence,direction)=>owner.fetch(new Request(origin+lakePath,{method:'POST',headers,
  body:JSON.stringify({op,sequence,...(direction?{direction}:{})})}));
 const service=transport(sim,5,{
  after:async()=>{
   commits++;
   if(mode==='rescue'&&commits===1){const r=await get();assert.equal(r.status,200);const state=await r.json();assert.ok(state.running);observed=state.sequence;readProof=cursor().seq;assert.equal(observed,readProof)}
  },
  before:async()=>{
   if(mode==='rescue'&&commits===2&&!helpAccepted){
    assert.ok(cursor().seq>observed);
    staleFoot=cursor();staleBody=body();
    const r=await post('help',observed);assert.equal(r.status,202,await r.clone().text());
    const data=await r.json();assert.equal(data.queuedHelp,true);assert.equal(data.sequence,staleFoot.seq);helpAccepted=true
   }else if((mode==='disconnect'||mode==='restart-disconnect')&&!disconnectAccepted){
    staleFoot=cursor();staleBody=body();
    const r=await post('disconnect',staleFoot.seq);assert.equal(r.status,200,await r.clone().text());
    disconnectAccepted=true
   }else if(mode==='fresh'&&freshAge===null){
    // Deterministic independent gate proof: the same authenticated server
    // capability updates the command directly while a fresh sampled SQL
    // transaction is pending (no expensive HTTP read between steps).
    staleFoot=cursor();staleBody=body();
    const active=owner.lakeRun,box=isolatedSimulationIntent(sim,owner.outer);
    const changed=await box.update(active.mailboxScope,{action:'disconnect',direction:'none',footSeq:staleFoot.seq},active.commandRevision);
    assert.ok(changed);freshAge=db.prepare("SELECT CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-wall_ms AS age FROM isolated_clock_physical_sample").get().age;
   }
  },
  rejected:async()=>{
   if(staleFoot){assert.deepEqual(cursor(),staleFoot);assert.equal(body(),staleBody);
    rejectedAge=db.prepare("SELECT CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-wall_ms AS age FROM isolated_clock_physical_sample").get().age;
    rejected++;if(mode==='fresh')freshRejected=true;staleFoot=null;staleBody=null}
  }
 });
 const env={...raw,WORLD63_ISOLATED_SCOPE_KEY:'private-test-'+crypto.randomUUID(),WORLD63_ISOLATED_LAKE_WRITER:'placed-d1-v1',
  WORLD63_ISOLATED_INTENT_ROLLOUT:'private-command-v1',WORLD63_PRIVATE_SIM_DB:service,WORLD63_ISOLATED_SCENE_DB:registry};
 const renewed=new Set(),idleProof=new Map();let waitingFoot=null;
 const executor=createPlacedLakeExecutor((ctx,scoped)=>{
  const worker=new IndependentLakeOwner(ctx,scoped),tick=worker.localLakeTick.bind(worker);
  worker.localLakeTick=async run=>{
   const r=await tick(run);
   if(r.waitingControl&&mode!=='rescue'&&!renewed.has(mode)){
    assert.deepEqual(cursor(),waitingFoot,'expired direction cannot advance exact foot');
    const count=(idleProof.get(mode)??0)+1;idleProof.set(mode,count);
    if(count===3){
     renewed.add(mode);
     const read=await get();assert.equal(read.status,200);
     const foot=await read.json();assert.equal(foot.sequence,waitingFoot.seq);assert.ok(foot.running);
     const fresh=await post('steer',foot.sequence,'north');assert.equal(fresh.status,202,await fresh.clone().text());
    }
   }
   return r
  };
  return worker
 },{mailboxWindowMs:8000});
 const binding={fetch:async req=>{
  const r=await acceptPlacedLakeTick(req,env,async b=>{if(mode!=='rescue'&&!renewed.has(mode))await pause(1150);return executor(b,env,{})});
  if(mode==='lost'){
   assert.ok(cursor().seq>lostBefore.seq,'lost acknowledgment only after a real commit');
   lostRun=db.prepare('SELECT run_id FROM isolated_simulation_intent WHERE singleton=1').get().run_id;
   owner.lakeRun=null;throw Error('fixture drops response after actual commit/lease release')
  }
  return r
 }};
 const jobs=[],ownerEnv=independentIsolatedClockEnv({...env,WORLD63_PRIVATE_SIM_DB:sim,WORLD63_LAKE_WRITER_SELF:binding});
 owner=new IndependentLakeOwner({waitUntil:p=>jobs.push(p)},ownerEnv);
 const begin=await post('steer',deepFoot.seq,'hold');assert.equal(begin.status,202,await begin.clone().text());await jobs.at(-1);
 const result=await get();assert.equal(result.status,200,await result.clone().text());const dry=await result.json();
 assert.ok(helpAccepted&&rejected>=1,JSON.stringify({helpAccepted,rejected,reason:owner.lakeReason}));
 assert.equal(dry.zone,'dry',JSON.stringify(dry));assert.equal(dry.reason,'ashore');assert.equal(dry.assisting,false);
 assert.ok(dry.sequence>deepFoot.seq&&dry.y>deepFoot.y);
 t.diagnostic(JSON.stringify({deepSeq:deepFoot.seq,observed,readProof,rejectedAge,rescuedSeq:dry.sequence,reason:dry.reason,commits}));
 // A new user intent is accepted, then actual disconnect replaces it
 // before the first writer batch. No physical receipt can be committed.
 mode='disconnect';const beforeStop=cursor();waitingFoot=beforeStop;const begin2=await post('steer',beforeStop.seq,'north');
 assert.equal(begin2.status,202,await begin2.clone().text());await jobs.at(-1);
 assert.ok(disconnectAccepted);assert.deepEqual(cursor(),beforeStop);assert.equal(owner.lakeRun,null);
 assert.equal(db.prepare('SELECT action FROM isolated_simulation_intent WHERE singleton=1').get().action,'disconnect');
 assert.equal(db.prepare('SELECT writer_id FROM isolated_simulation_intent WHERE singleton=1').get().writer_id,null);
 t.diagnostic('active disconnect revoked in-flight writer without a new physical receipt');
 // Fresh independent command guard: the age fence, world/person/foot state
 // are still valid, but the versioned command has changed. Old write fails.
 mode='fresh';await pause(300);const freshStart=cursor();waitingFoot=freshStart;const begin3=await post('steer',freshStart.seq,'north');
 assert.equal(begin3.status,202,await begin3.clone().text());await jobs.at(-1);
 assert.ok(freshRejected&&freshAge>=0&&freshAge<100,JSON.stringify({freshAge,freshRejected}));
 assert.deepEqual(cursor(),freshStart);t.diagnostic('command fence alone vetoed fresh sample at '+freshAge+'ms');
 // Simulate loss of the already-committed placed result and DO restart.
 // The old acknowledged sequence cannot be replayed; an explicit fresh
 // user command recovers the same durable run after its writer lease cleared.
 mode='lost';await pause(300);lostBefore=cursor();waitingFoot=lostBefore;const begin4=await post('steer',lostBefore.seq,'north');
 assert.equal(begin4.status,202,await begin4.clone().text());await jobs.at(-1);
 const committed=cursor();assert.ok(committed.seq>lostBefore.seq&&lostRun);
 assert.equal(db.prepare('SELECT writer_id FROM isolated_simulation_intent WHERE singleton=1').get().writer_id,null);
 owner=new IndependentLakeOwner({waitUntil:p=>jobs.push(p)},ownerEnv);
 const stale=await post('steer',lostBefore.seq,'north');assert.equal(stale.status,409);assert.deepEqual(cursor(),committed);
 const read=await get();assert.equal((await read.json()).sequence,committed.seq);
 mode='restart-disconnect';disconnectAccepted=false;waitingFoot=committed;const begin5=await post('steer',committed.seq,'north');
 assert.equal(begin5.status,202,await begin5.clone().text());assert.equal(db.prepare('SELECT run_id FROM isolated_simulation_intent WHERE singleton=1').get().run_id,lostRun);
 await jobs.at(-1);assert.ok(disconnectAccepted);assert.deepEqual(cursor(),committed);
 assert.equal(idleProof.size,4);assert.ok([...idleProof.values()].every(n=>n===3));t.diagnostic('cold-expired dry/shore steering waited on unchanged foot, then each real fresh control accepted');
 t.diagnostic('lost acknowledgment recovered same durable run at actual committed seq '+committed.seq+'; old sequence rejected and no replay');
});
