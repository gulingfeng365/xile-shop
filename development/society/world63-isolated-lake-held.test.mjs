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
// Opt in to the full five-world-minute hazard check with the real 1.5× clock.
const longRun=process.env.LAKE_REAL_EXPOSURE==='1';
test('authenticated control renews a bounded live lake window without a gap; silent owners still stop',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()});
 const worldMs=1802480205842,seed=await buildIsolatedBootstrap({...shore,worldMs,revision:3,createdAt:'2026-12-23T00:00:00Z'});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 const sim=fixtureDB(db);
 const minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString();
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:fixtureDB(reg),WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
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
 const cursor=()=>db.prepare('SELECT x,y,seq,motion_ms,world_ms FROM world63_bus_motion').get();
 const person=()=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body);
 const origin='https://isolated-motion.internal';const control=async m=>owner.fetch(new Request(origin+lakePath,{method:'POST',
  headers:{origin,cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63','content-type':'application/json'},
  body:JSON.stringify({...m,sequence:cursor().seq})}));
 const tick=owner.tick.bind(owner);let firstDeep=null,lastDeep=null,gaps=0,maxDt=0,ended=false;
 let lastGapMotion=null,witnessedDamage=null,previousRun=null,renewedGaps=0,shortReadChecked=false,shortReadFrame=null,ledgerError=null;
 owner.tick=async run=>{const before=cursor(),old=person(),r=await tick(run);
  if(r.ok&&!r.skip&&r.zone==='deep'){
   const now=cursor(),dt=now.motion_ms-before.motion_ms;
   const current=person(),changedRun=!!previousRun&&previousRun!==run;
   // Keep assertions outside the owner's error boundary, so diagnostics
   // identify a ledger mismatch instead of masking it as owner failure.
   try{
    if(shortReadFrame===before.seq){assert.ok(dt<=250,'30ms contention discarded a whole frame');shortReadFrame=null}
    if(firstDeep&&dt>250){
     gaps++;if(changedRun)renewedGaps++;lastGapMotion=now.motion_ms;
     assert.deepEqual([now.x,now.y,current.vitals.natural,current.health,current.lakeExposure],
      [before.x,before.y,old.vitals.natural,old.health,old.lakeExposure],'a missing frame must be inert')
    }else if(firstDeep&&old.lakeExposure&&current.lakeExposure?.at===now.world_ms){
     const carried=old.lakeExposure.at===before.world_ms?old.lakeExposure.exposure:0;
     const span=carried+now.world_ms-before.world_ms;
     assert.equal(current.lakeExposure.exposure,span%300000,'stale deep time must not carry forward');
     assert.equal(current.vitals.natural,Math.max(0,old.vitals.natural-12*Math.floor(span/300000)));
     if(current.vitals.natural<old.vitals.natural)witnessedDamage=now.motion_ms-(lastGapMotion??firstDeep.motion_ms);
    }
   }catch(e){ledgerError??=e}
   firstDeep??=now;lastDeep=now;maxDt=Math.max(maxDt,dt);previousRun=run
  }
  // Deliberately collide one short read lock with a deep frame due time.
  // No clock, sample, row or position is altered by this contention.
  if(firstDeep&&!shortReadChecked&&lastDeep.seq-firstDeep.seq>=8){
   shortReadChecked=true;shortReadFrame=lastDeep.seq;const due=run.nextStart;
   setTimeout(()=>{owner.fencedBusy=true;setTimeout(()=>{owner.fencedBusy=false},30)},Math.max(0,due-performance.now()-10))
  }
  return r};
 // Launch once from the real, authorized shore. Never restart a stopped run.
 const start=await control({op:'steer',direction:'north'});assert.equal(start.status,202,await start.text());
 const began=performance.now(),deadline=owner.lakeRun.deadline;let lastInput=began,renewals=0;
 assert.ok(deadline>began&&deadline<=began+300000);
 try{
  for(;;){
   await pause(40);
   assert.ok(owner.lakeRun,'owner stopped despite explicit control: '+owner.lakeReason);
   assert.equal(owner.lakeRun.deadline,deadline,'renewal cannot extend the five-minute hard maximum');
   assert.ok(performance.now()-began<(longRun?270000:45000),'natural runtime deadline exceeded');
   const p=person(),dir=firstDeep?'hold':'north';
   if(longRun?p.vitals?.natural<30:lastDeep?.seq>110)break;
   // Keep the original steering live until the deep foot is witnessed. Then
   // a genuine same-session hold every two seconds (not a GET) authorizes
   // continuation. A busy reply is retried with a freshly read sequence.
   if(performance.now()-lastInput>(firstDeep?2000:370)){
    const res=await control({op:'steer',direction:dir});
    if(res.status===202){lastInput=performance.now();renewals++}
    else assert.ok([409].includes(res.status),await res.text())
   }
  }
  assert.ok(firstDeep&&lastDeep&&lastDeep.seq>100);assert.ok(jobs.length>=2,'no fresh authorized execution window');
  assert.ok(shortReadChecked);assert.equal(shortReadFrame,null);assert.equal(ledgerError,null);assert.equal(renewedGaps,0,'window handoff discarded a physical frame');
  const p=person(),exposure=p.sceneHazard.water.exposure;
  t.diagnostic(JSON.stringify({naturalMs:Math.round(performance.now()-began),windows:jobs.length,renewals,
   maxDeepDt:maxDt,gaps,renewedGaps,witnessedDamage,seq:lastDeep.seq,exposure,shield:p.vitals.natural,life:p.health}));
  if(longRun){
   // Settlement stores only the remainder after consuming each 5-world-minute dose.
   assert.ok(witnessedDamage>=200000,'a charge requires 200 full witnessed real seconds at 1.5×');
   assert.ok(exposure>=0&&exposure<1000);assert.equal(p.vitals.natural,18);assert.equal(p.health,100)
  }
  // No further controls: remaining authorized window expires without an
  // autonomous restart. Passive observation is not an intent.
  const seq=cursor().seq,authorizedWindows=jobs.length;
  while(owner.lakeRun){
   await pause(435);
   const read=await owner.fetch(new Request(origin+lakePath,{headers:{
    cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63'}}));
   assert.ok([200,409].includes(read.status));assert.equal(jobs.length,authorizedWindows)
  }
  await Promise.all(jobs);ended=true;
  assert.equal(owner.lakeReason,'window-ended');assert.equal(owner.lakeRun,null);
  assert.ok(cursor().seq<=seq+100);
  const more=await control({op:'steer',direction:'hold'});assert.equal(more.status,202,await more.text());
  const prior=cursor();db.prepare('DELETE FROM sessions WHERE user_id=?').run(shore.uid);
  await jobs.at(-1);assert.deepEqual(cursor(),prior);assert.equal(owner.lakeReason,'lake-foot-changed');
 }finally{if(!ended){owner.lakeRun=null;await Promise.allSettled(jobs)}}
});
