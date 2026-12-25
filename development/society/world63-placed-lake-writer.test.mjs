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
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function transport(raw,rtt,beforeBatch){
 const native=new WeakMap();
 function wrap(statement){
  const s={first:async()=>{await pause(rtt());return statement.first()},
   all:async()=>{await pause(rtt());return statement.all()},run:async()=>{await pause(rtt());return statement.run()}};
  if(statement.bind)s.bind=(...a)=>wrap(statement.bind(...a));native.set(s,statement);return s
 }
 return {prepare:sql=>wrap(raw.prepare(sql)),batch:async list=>{await pause(rtt());beforeBatch?.();return raw.batch(list.map(x=>native.get(x)))}}
}
test('private placed service executes actual writer clock and motion near SQLite; denies changed or replayed intent',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');t.after(()=>{db.close();reg.close()});
 const worldMs=1802480205842,seed=await buildIsolatedBootstrap({...shore,worldMs,revision:3,createdAt:'2026-12-23T00:00:00Z'});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 const minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString();
 const local=fixtureDB(db),registry=fixtureDB(reg),key='test-only-'+crypto.randomUUID();
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:local,
  WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:worldMs+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_SHORE_SCENE:'lake-20261225-v1',
  WORLD63_ISOLATED_SHORE_ONCE:'owner-approved-shore-v1',WORLD63_ISOLATED_SHORE_START_UTC:minute};
 const setup=await scheduledShoreStart({scheduledTime:Date.parse(minute),cron:shoreSchedule(minute)},raw);
 assert.ok(setup.ok,JSON.stringify(setup));delete raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP;delete raw.WORLD63_ISOLATED_SHORE_ONCE;delete raw.WORLD63_ISOLATED_SHORE_START_UTC;
 const token=crypto.randomUUID();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),shore.uid,'2099-01-01','');
 const ages=[],samples=[],frames=[],timings=[];const service=transport(local,()=>8,()=>{
  const x=db.prepare("SELECT CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-wall_ms AS age,sample_id FROM isolated_clock_physical_sample").get();
  ages.push(x.age);samples.push(x.sample_id)
 });
 const env={...raw,WORLD63_ISOLATED_SCOPE_KEY:key,WORLD63_ISOLATED_LAKE_WRITER:'placed-d1-v1',WORLD63_PRIVATE_SIM_DB:service,WORLD63_ISOLATED_SCENE_DB:transport(registry,()=>8)};
 const executor=createPlacedLakeExecutor((ctx,scoped)=>new IndependentLakeOwner(ctx,scoped));
 let saved=null,calls=0,liveRead=false,queueNext=false,queuedHelp=false,sawHelp=false;const binding={fetch:async req=>{
  await pause(40);saved=req.clone();
  if(!liveRead){
   const origin='https://isolated-motion.internal',headers={origin,cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63'};
   const get=await owner.fetch(new Request(origin+lakePath,{headers}));
   assert.equal(get.status,200,await get.clone().text());assert.equal((await get.json()).running,true);
   assert.equal(owner.lakeBusy,true,'read must not unlock active placed writer');
   const post=await owner.fetch(new Request(origin+lakePath,{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({op:'steer',direction:'north',sequence:cursor().seq})}));
   assert.equal(post.status,409);liveRead=true;
  }
  let observation=null,helpHeaders=null;
  if(queueNext&&!queuedHelp){
   const origin='https://isolated-motion.internal';helpHeaders={origin,cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63','content-type':'application/json'};
   const get=await owner.fetch(new Request(origin+lakePath,{headers:helpHeaders}));
   assert.equal(get.status,200);observation=(await get.json()).sequence;
  }
  const res=await acceptPlacedLakeTick(req,env,b=>{calls++;if(b.help)sawHelp=true;return executor(b,env,{})});
  if(observation!==null){
   assert.ok(cursor().seq>observation&&cursor().seq-observation<=12,'real intervening physical commits');
   const help=await owner.fetch(new Request(helpHeaders.origin+lakePath,{method:'POST',headers:helpHeaders,body:JSON.stringify({op:'help',sequence:observation})}));
   assert.equal(help.status,202,await help.clone().text());
   assert.equal((await help.json()).queuedHelp,true);assert.equal(owner.lakeBusy,true);
   queuedHelp=true;
  }
  await pause(40);return res
 }};
 const ownerEnv=independentIsolatedClockEnv({...env,WORLD63_PRIVATE_SIM_DB:transport(local,()=>90),
  WORLD63_ISOLATED_SCENE_DB:transport(registry,()=>90),WORLD63_LAKE_WRITER_SELF:binding});
 const jobs=[],owner=new IndependentLakeOwner({waitUntil:p=>jobs.push(p)},ownerEnv);
 const cursor=()=>db.prepare('SELECT x,y,seq,motion_ms FROM world63_bus_motion').get();
 const initial=cursor(),tick=owner.tick.bind(owner);
 owner.tick=async run=>{
  const before=cursor(),result=await tick(run),after=cursor();
  if(result.ok&&!result.skip){frames.push({steps:result.steps,dt:after.motion_ms-before.motion_ms,moved:after.y<before.y});timings.push(owner.lakeTiming);if(result.zone==='deep'&&!queueNext||queueNext&&sawHelp)owner.lakeRun=null}
  return result
 };
 const rogue=await acceptPlacedLakeTick(new Request('https://isolated-lake-writer.internal/v1/tick',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),env,()=>{throw Error('must not execute')});
 assert.equal(rogue.status,403);assert.deepEqual(cursor(),initial);
 await pause(300);const origin='https://isolated-motion.internal';
 const request=new Request(origin+lakePath,{method:'POST',headers:{origin,cookie:'__Host-xile_session='+token,
  'X-Xile-Map-Mode':'national-63','content-type':'application/json'},body:JSON.stringify({op:'steer',direction:'north',sequence:initial.seq})});
 const response=await owner.fetch(request);assert.equal(response.status,202,await response.text());await jobs.at(-1);
 t.diagnostic(JSON.stringify({frames,ages,timings,calls}));
 assert.equal(frames.length,1);assert.ok(frames[0].steps>=4&&frames[0].steps<=6);
 assert.equal(cursor().seq,initial.seq+frames[0].steps);assert.ok(frames[0].moved&&cursor().y<initial.y);
 const receipts=db.prepare("SELECT world_ms FROM society_receipts WHERE request_id LIKE 'lake:%' ORDER BY version").all();
 assert.equal(receipts.length,frames[0].steps);
 assert.ok(receipts.slice(1).every((r,i)=>r.world_ms-receipts[i].world_ms>=150&&r.world_ms-receipts[i].world_ms<=375));
 assert.equal(calls,1,'one placed request commits the whole bounded window');assert.equal(liveRead,true);assert.ok(ages.every(a=>a>=0&&a<=100));assert.equal(new Set(samples).size,samples.length);
 assert.ok(timings.every(t=>t.serviceRoundTripMs>=80&&t.sampleRoundTripMs<100&&t.batchRoundTripMs<100));
 const after=cursor(),last=saved.clone(),oldCalls=calls;
 const tampered=new Request(last.url,{method:'POST',headers:last.headers,body:(await last.text()).replace('"direction":"north"','"direction":"south"')});
 assert.equal((await acceptPlacedLakeTick(tampered,env,()=>{calls++;throw Error('must not execute')})).status,403);
 assert.equal(calls,oldCalls);assert.deepEqual(cursor(),after);
 const replay=await acceptPlacedLakeTick(saved,env,b=>executor(b,env,{}));
 const v=await replay.json();assert.equal(v.result.ok,false);assert.deepEqual(cursor(),after);
 const ordinary=await acceptPlacedLakeTick(new Request('https://isolated-lake-writer.internal/v1/tick',{method:'POST',body:'{}'}),{...env,XILE_DB:db},()=>{throw Error('not allowed')});
 assert.equal(ordinary.status,404);
 // Under an actual in-flight placed write, a tightly scoped help request
 // is queued without unlocking it. Its new input must survive response
 // handling; the next signed placed window receives help:true.
 queueNext=true;const again=new Request(origin+lakePath,{method:'POST',headers:{origin,cookie:'__Host-xile_session='+token,
  'X-Xile-Map-Mode':'national-63','content-type':'application/json'},body:JSON.stringify({op:'steer',direction:'north',sequence:cursor().seq})});
 const started=await owner.fetch(again);assert.equal(started.status,202,await started.text());await jobs.at(-1);
 assert.equal(queuedHelp,true);assert.equal(sawHelp,true);
 t.diagnostic('authenticated in-flight help at a previously observed sequence was accepted after real commits and forwarded to the next physical placed window');
});
