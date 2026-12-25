import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentLakeOwner} from './world63-independent-lake-owner.mjs';
import {independentIsolatedClockEnv} from './world63-isolated-independent-clock.mjs';
import {shore,scheduledShoreStart,shoreSchedule} from './world63-isolated-shore-scene.mjs';
import {lakePath} from './world63-regional-lake-owner.mjs';
import {hash} from './worker.mjs';
const pause=ms=>new Promise(done=>setTimeout(done,ms));
// Delay calls before executing real SQLite operations. A batch still has one
// arrival and one atomic transaction; the physical writer uses SQLite 'now'.
function transport(raw,rtt,beforeBatch,extraRead=()=>0){
 const native=new WeakMap();
 function wrap(statement,extra=0){
  const s={first:async()=>{await pause(rtt()+extra);return statement.first()},
   all:async()=>{await pause(rtt());return statement.all()},
   run:async()=>{await pause(rtt());return statement.run()}};
  if(statement.bind)s.bind=(...args)=>wrap(statement.bind(...args),extra);
  native.set(s,statement);return s
 }
 return {prepare:sql=>wrap(raw.prepare(sql),extraRead(sql)),batch:async list=>{
  await pause(rtt());if(beforeBatch)await beforeBatch();
  return raw.batch(list.map(x=>native.get(x)))
 }}
}
test('isolated lake makes real shoreline steps over delayed SQLite without admitting stale writer samples',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()});
 const worldMs=1802480205842,seed=await buildIsolatedBootstrap({...shore,worldMs,revision:3,createdAt:'2026-12-23T00:00:00Z'});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 let delay=0,stall=false,stallOnce=false,conflict=false,duplicateFootReads=0,scopeReads=0;const ages=[],sampleIds=[];
 const sim=transport(fixtureDB(db),()=>delay,async()=>{
  if(stall||stallOnce){stallOnce=false;await pause(140)}
  const row=db.prepare("SELECT CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-wall_ms AS ms,sample_id FROM isolated_clock_physical_sample").get();
  ages.push(row.ms);sampleIds.push(row.sample_id);
  if(conflict)db.prepare("UPDATE society_entities SET body=json_set(body,'$.qaConflict',1) WHERE kind='people' AND entity_id=?").run(shore.uid);
 },sql=>{if(sql.includes("SELECT m.*,e.body AS person")){duplicateFootReads++;return 140}if(sql.includes("SELECT w.version,json_extract(w.body")){scopeReads++;return 120}return 0});
 const minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString();
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:transport(fixtureDB(reg),()=>delay),WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:worldMs+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_SHORE_SCENE:'lake-20261225-v1',
  WORLD63_ISOLATED_SHORE_ONCE:'owner-approved-shore-v1',WORLD63_ISOLATED_SHORE_START_UTC:minute};
 const setup=await scheduledShoreStart({scheduledTime:Date.parse(minute),cron:shoreSchedule(minute)},raw);
 assert.ok(setup.ok,JSON.stringify(setup));
 delete raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP;delete raw.WORLD63_ISOLATED_SHORE_ONCE;delete raw.WORLD63_ISOLATED_SHORE_START_UTC;
 const token=crypto.randomUUID();
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),shore.uid,'2099-01-01','');
 const jobs=[],env=independentIsolatedClockEnv(raw),owner=new IndependentLakeOwner({waitUntil:p=>jobs.push(p)},env);
 const cursor=()=>db.prepare('SELECT x,y,seq,motion_ms FROM world63_bus_motion').get();
 const start=cursor(),frames=[],tick=owner.tick.bind(owner);let cacheConflict=false,conflictCursor=null,recoveryStop=0,recoveryFrames=[];
 // Limit this finite test to five genuine commits and sample their intervals.
 owner.tick=async run=>{const before=cursor(),result=await tick(run),after=cursor();
  if(result.ok&&!result.skip){
   frames.push({dt:after.motion_ms-before.motion_ms,moved:after.y<before.y,writerAge:ages.at(-1)});
   if(frames.length===5)owner.lakeRun=null;
   if(recoveryStop){
    recoveryFrames.push({dt:after.motion_ms-before.motion_ms,moved:after.x!==before.x||after.y!==before.y});
    if(--recoveryStop===0)owner.lakeRun=null
   }
   if(cacheConflict&&!conflictCursor){
    conflictCursor=after;
    db.prepare("UPDATE society_entities SET body=json_set(body,'$.qaConflict',2) WHERE kind='people' AND entity_id=?").run(shore.uid)
   }
  }return result};
 const origin='https://isolated-motion.internal';const steer=async()=>owner.fetch(new Request(origin+lakePath,{method:'POST',
  headers:{origin,cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63','content-type':'application/json'},
  body:JSON.stringify({op:'steer',direction:'north',sequence:cursor().seq})}));
 // A real idle period must rebind at exactly the old foot, never catch up.
 await pause(300);delay=45;const scopeBefore=scopeReads;
 const admission=await steer();assert.equal(admission.status,202,await admission.text());await jobs.at(-1);
 t.diagnostic(JSON.stringify({rttMs:delay,frames,writerAges:ages}));
 assert.equal(duplicateFootReads,0,"no additional foot query after physical sample");
 assert.equal(scopeReads-scopeBefore,1,'only one scoped source read for the five committed frames');assert.equal(frames.length,5);assert.ok(frames[0].dt>250&&!frames[0].moved);
 assert.ok(frames.some(f=>f.moved&&f.dt>=100&&f.dt<=250),'no physical progress: '+JSON.stringify(frames));
 assert.ok(cursor().y<start.y);assert.ok(frames.every(f=>f.writerAge>=0&&f.writerAge<=100));
 assert.equal(owner.lakeTiming.committed,true);assert.ok(owner.lakeTiming.sampleRoundTripMs>=40);assert.equal(owner.lakeTiming.d1,null);
 const before=cursor();stall=true;const permanentStart=sampleIds.length;const second=await steer();assert.equal(second.status,202,await second.text());
 await jobs.at(-1);assert.equal(owner.lakeReason,'unconfirmed');assert.deepEqual(cursor(),before);
 assert.ok(ages.at(-1)>100);assert.ok(owner.lakeDiagnostic?.postFailureSampleAgeMs>=ages.at(-1));
 assert.equal(owner.lakeDiagnostic.phase,'commit');assert.ok(owner.lakeDiagnostic.batchMs>=140);
 assert.deepEqual(Object.keys(owner.lakeDiagnostic).sort(),['batchMs','category','phase','postFailureSampleAgeMs','postFailureStateMatches']);
 assert.equal(owner.lakeDiagnostic.postFailureStateMatches,true);
 assert.deepEqual(owner.lakeRecovery,{resampled:2,recovered:0});assert.equal(sampleIds.length-permanentStart,3);
 assert.equal(new Set(sampleIds.slice(permanentStart)).size,3,'failed physical sample never replayed');
 assert.equal(owner.lakeTiming.committed,false);assert.ok(owner.lakeTiming.sampleRoundTripMs>=40);
 assert.equal(owner.lakeTiming.batchRoundTripMs,owner.lakeDiagnostic.batchMs);
 t.diagnostic('stale sample rejected at '+ages.at(-1)+'ms; '+JSON.stringify({diagnostic:owner.lakeDiagnostic,timing:owner.lakeTiming}));
 // Deliberate concurrent person body change at a fresh writer sample, not
 // a fabricated timeout. The original exact body CAS must independently fail.
 stall=false;delay=34;conflict=true;
 const third=await steer();assert.equal(third.status,202,await third.text());await jobs.at(-1);
 assert.equal(owner.lakeReason,'unconfirmed');assert.deepEqual(cursor(),before);
 assert.ok(ages.at(-1)<100);assert.equal(owner.lakeDiagnostic.postFailureStateMatches,false);
 assert.equal(owner.lakeTiming.committed,false);assert.equal(owner.lakeRecovery,null);
 t.diagnostic('fresh writer state conflict at '+ages.at(-1)+'ms; '+JSON.stringify({diagnostic:owner.lakeDiagnostic,timing:owner.lakeTiming}));
 // Now inject a real competing person update between two frames. The next
 // frame uses the previous receipt, NOT a fresh evidence read. It must fail
 // closed rather than overwrite the new body or consume a stale snapshot.
 conflict=false;cacheConflict=true;const n=scopeReads;const fourth=await steer();
 assert.equal(fourth.status,202,await fourth.text());await jobs.at(-1);
 assert.ok(conflictCursor);assert.deepEqual(cursor(),conflictCursor);
 assert.equal(conflictCursor.seq,before.seq+1);assert.equal(owner.lakeReason,'unconfirmed');
 assert.equal(owner.lakeDiagnostic.postFailureStateMatches,false);assert.equal(scopeReads-n,1);
 assert.equal(db.prepare("SELECT json_extract(body,'$.qaConflict') AS value FROM society_entities WHERE kind='people' AND entity_id=?").get(shore.uid).value,2);
 t.diagnostic('cached receipt state conflict: previous successful frame retained, stale next frame refused');
 // A single real delayed write followed by a fresh sample must recover,
 // but its >250ms gap is stationary and does not replay the lost motion.
 cacheConflict=false;stallOnce=true;recoveryStop=2;const staleStart=sampleIds.length;
 const fifth=await steer();assert.equal(fifth.status,202,await fifth.text());await jobs.at(-1);
 assert.deepEqual(owner.lakeRecovery,{resampled:1,recovered:1});
 assert.equal(recoveryFrames.length,2);assert.ok(recoveryFrames[0].dt>250&&!recoveryFrames[0].moved);
 assert.ok(recoveryFrames[1].dt>=100&&recoveryFrames[1].dt<=250);
 assert.equal(new Set(sampleIds.slice(staleStart)).size,sampleIds.length-staleStart);
 assert.equal(cursor().seq,conflictCursor.seq+2);
 t.diagnostic('single delayed write recovered with a new sample; gap stationary '+JSON.stringify(recoveryFrames));
});
