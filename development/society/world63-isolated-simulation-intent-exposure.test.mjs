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
test('accelerated isolated mailbox preserves only previously proven deep exposure across real held gap, then disconnects',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');t.after(()=>{db.close();reg.close()});
 const worldMs=1802480205842,seed=await buildIsolatedBootstrap({...shore,worldMs,revision:3,createdAt:'2026-12-23T00:00:00Z'});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene','world63-isolated-simulation-intent'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 const minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString(),sim=fixtureDB(db),registry=fixtureDB(reg);
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:worldMs+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:50,revision:3})},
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
  const r=await legacy.localLakeTick(run);assert.ok(r.ok,JSON.stringify({r,diagnostic:legacy.lakeDiagnostic,timing:legacy.lakeTiming}));if(r.skip)continue;
  run.sequence=r.sequence;if(r.zone==='deep'){deep=true;break}
 }
 assert.ok(deep&&cursor().y<initial.y,'real physical entry to deep');const deepFoot=cursor();
 legacy.lakeRun=null;
 // Real D1 clock samples at an isolated 50x world rate; no simulated wall jumps.
 let owner,previous=deepFoot,continuous=0,maxContinuous=0,commits=0,damage=null,stopped=null,gapBefore=null,gap=null,credited=0,observedStop=null;
 const origin='https://isolated-motion.internal',headers={origin,cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63','content-type':'application/json'};
 const post=(op,sequence,direction)=>owner.fetch(new Request(origin+lakePath,{method:'POST',headers,
  body:JSON.stringify({op,sequence,...(direction?{direction}:{})})}));
 const startingActor=JSON.parse(body());assert.equal(startingActor.health,100);assert.equal(startingActor.vitals.natural,30);
 const startingExposure=startingActor.lakeExposure?.exposure??0;
 const service=transport(sim,3,{after:async()=>{
  const cur=cursor(),actor=JSON.parse(body()),dt=cur.motion_ms-previous.motion_ms;
  assert.equal(cur.seq,previous.seq+1);
  assert.ok(dt>=100);const span=cur.world_ms-previous.world_ms;
  if(dt<=250&&actor.lakeExposure?.zone==='deep-lake'){continuous+=span;credited+=span}
  else{
   continuous=0;
   if(gapBefore&&!gap){
    assert.ok(dt>250&&dt<=1000,JSON.stringify({dt,span}));
    assert.equal(actor.lakeExposure?.at,cur.world_ms);
    assert.equal(actor.lakeExposure?.exposure,gapBefore.exposure,'actual unobserved duration earns ZERO new credit');
    assert.equal(actor.vitals.natural,gapBefore.shield);assert.equal(actor.health,gapBefore.health);
    assert.equal(cur.x,gapBefore.x);assert.equal(cur.y,gapBefore.y);
    gap={motionGapMs:dt,worldGapMs:span,preservedExposure:gapBefore.exposure,creditedBefore:credited};
   }else if(!gap)credited=0;
  }
  maxContinuous=Math.max(maxContinuous,continuous);previous=cur;commits++;
  if(observedStop===null&&actor.lakeExposure?.at===cur.world_ms&&actor.lakeExposure.exposure>20000){
   const r=await owner.fetch(new Request(origin+lakePath,{headers}));
   assert.equal(r.status,200);const shown=await r.json();assert.equal(shown.sequence,cur.seq);observedStop=shown.sequence;
  }
  if(!gapBefore&&actor.lakeExposure?.at===cur.world_ms&&actor.lakeExposure.exposure>40000){
   gapBefore={exposure:actor.lakeExposure.exposure,health:actor.health,shield:actor.vitals.natural,x:cur.x,y:cur.y};
   await pause(360);
  }
  if(actor.vitals.natural<30&&!damage){
   damage={seq:cur.seq,health:actor.health,shield:actor.vitals.natural,continuous,maxContinuous,credited,startingExposure,exposure:actor.lakeExposure?.exposure,elapsed:cur.motion_ms-deepFoot.motion_ms};
  }
 },before:async()=>{
  if(damage&&!stopped){
   const before=cursor();assert.ok(before.seq-observedStop>12);const response=await post('disconnect',observedStop);assert.equal(response.status,200,await response.clone().text());assert.equal((await response.json()).sequence,before.seq);stopped=before;
  }
 }});
 const env={...raw,WORLD63_ISOLATED_SCOPE_KEY:'private-test-'+crypto.randomUUID(),WORLD63_ISOLATED_LAKE_WRITER:'placed-d1-v1',
  WORLD63_ISOLATED_INTENT_ROLLOUT:'private-command-v1',WORLD63_PRIVATE_SIM_DB:service,WORLD63_ISOLATED_SCENE_DB:registry};
 const executor=createPlacedLakeExecutor((ctx,scoped)=>new IndependentLakeOwner(ctx,scoped),{mailboxWindowMs:16000});
 const binding={fetch:req=>acceptPlacedLakeTick(req,env,b=>executor(b,env,{}))};
 const jobs=[],ownerEnv=independentIsolatedClockEnv({...env,WORLD63_PRIVATE_SIM_DB:sim,WORLD63_LAKE_WRITER_SELF:binding});
 owner=new IndependentLakeOwner({waitUntil:p=>jobs.push(p)},ownerEnv);
 const begin=await post('steer',deepFoot.seq,'hold');assert.equal(begin.status,202,await begin.clone().text());await jobs.at(-1);
 assert.ok(damage,JSON.stringify({commits,maxContinuous,previous,reason:owner.lakeReason}));
 assert.equal(damage.health,100);assert.equal(damage.shield,18);assert.ok(gap,JSON.stringify({gapBefore,damage}));assert.ok(damage.credited>=300000,JSON.stringify(damage));
 assert.ok(damage.continuous<300000,'short gap did not credit missing time or restart earned exposure');
 assert.ok(stopped);assert.deepEqual(cursor(),stopped);
 t.diagnostic(JSON.stringify({rate:50,commits,gap,damage,observedStop,stoppedSeq:stopped.seq}));
});
