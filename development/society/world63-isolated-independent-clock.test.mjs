import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority,isolatedClockDomain} from './world63-isolated-independent-clock.mjs';
import {hash} from './worker.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
const config={domain:'qa-isolated-independent-clock',uid:'qa-isolated-independent-user',cid:'qa-isolated-independent-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const phase=apricotTiming[6].offset+apricotTiming[6].period+766901-75000;
function delayed(base,delay){
 return {prepare(q){const wrap=s=>({first:async()=>{await pause(delay(q));return s.first()},all:async()=>{await pause(delay(q));return s.all()},
   run:async()=>{await pause(delay(q));return s.run()},bind:(...a)=>wrap(s.bind(...a))});return wrap(base.prepare(q))},batch:items=>base.batch(items)}
}
test('real independent writer-clock anchor tolerates unrelated public wall +377ms, preserves actual foot and single sample; restart/retry and late SQLite commit strictly fail',async t=>{
 const seed=await buildIsolatedBootstrap(config),db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()});db.exec(seed.simulation);reg.exec(seed.registry);
 db.exec(readFileSync(new URL('./world63-exclusive-latency-step.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('./world63-isolated-independent-clock.sql',import.meta.url),'utf8'));
 const token=crypto.randomUUID();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),config.uid,'2099-01-01','');
 let active=false,late=false,clockReads=0,skew=0,motion=phase,referenceDisabled=false;
 const publicClock={fetch:async()=>{clockReads++;if(referenceDisabled)throw Error('public reference should not be reread');
  const serverMs=Date.now()+skew;return Response.json({protocol:'world63-dual-phase-v1',
  worldMs:config.worldMs+Math.floor(motion*1.5),motionMs:motion,serverMs,paused:false,rate:1.5,revision:3})}};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:delayed(fixtureDB(db),q=>active?(late&&q.includes('INSERT INTO isolated_fast_step_receipts')?140:20):0),
  WORLD63_ISOLATED_SCENE_DB:delayed(fixtureDB(reg),()=>active?20:0),WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD_CLOCK:publicClock};
 const ctx={waitUntil(){},storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 let owner=new LatencyFencedExclusiveOwner(ctx,raw);const url='https://isolated-motion.internal/api/world/world63/society/private-motion-pilot';
 const headers={cookie:'__Host-xile_session='+token,origin:'https://isolated-motion.internal','content-type':'application/json','X-Xile-Map-Mode':'national-63'};
 const call=(msg=null,path=url)=>owner.fetch(new Request(path,{headers,...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}));
 const first=await (await call({op:'place'})).json();assert.equal(first.ok,true,JSON.stringify(first));
 const prior=db.prepare('SELECT * FROM world63_bus_motion').get();assert.equal(prior.revision,3);
 // Activate separate domain at a verified newer public world/motion
 // value, with intentionally unrelated source wall (+377ms).
 active=true;skew=377;motion=phase+500;
 Object.assign(raw,{WORLD63_EXCLUSIVE_FAST_WALK:'latency-fenced-v1',WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1'});
 const before=clockReads;let independent=independentIsolatedClockEnv(raw);
 owner=new LatencyFencedExclusiveOwner(ctx,independent);
 const read=await (await call()).json();assert.equal(read.state,'walking',JSON.stringify(read));
 const anchor=db.prepare('SELECT * FROM isolated_clock_anchor').get();assert.equal(anchor.revision,3);
 assert.equal(anchor.anchor_motion_ms,motion);assert.equal(anchor.anchor_world_ms,config.worldMs+Math.floor(motion*1.5));
 assert.ok(anchor.public_server_ms-anchor.anchor_wall_ms>200);assert.equal(clockReads-before,1);
 referenceDisabled=true;
 // The physical source is now the private D1 writer clock, not remote public wall.
 const placed=await (await call({op:'step',direction:'east',sequence:1})).json();assert.equal(placed.ok,true,JSON.stringify(placed));
 assert.equal(placed.x,prior.x+12);const receipt=db.prepare('SELECT sampled_server_ms,committed_server_ms FROM isolated_fast_step_receipts').get();
 assert.ok(receipt.committed_server_ms>=receipt.sampled_server_ms&&receipt.committed_server_ms-receipt.sampled_server_ms<=100);
 const cursor=db.prepare('SELECT seq,x,y FROM world63_bus_motion').get();
 assert.equal((await call({op:'step',direction:'east',sequence:1})).status,409);assert.deepEqual(db.prepare('SELECT seq,x,y FROM world63_bus_motion').get(),cursor);
 // Restart without bootstrap permission or reachable reference. Anchor
 // remains immutable and local D1 elapsed time advances monotonically.
 raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP='';
 independent=independentIsolatedClockEnv(raw);owner=new LatencyFencedExclusiveOwner(ctx,independent);
 await pause(350);const current=await (await call()).json();assert.equal(current.seq,1);
 const c0=await independent[isolatedD1ClockAuthority].samplePhysical();await pause(25);const c1=await independent[isolatedD1ClockAuthority].samplePhysical();
 assert.equal(c1.clockDomain,isolatedClockDomain);assert.ok(c1.motionMs>c0.motionMs);assert.equal(clockReads-before,1);
 assert.throws(()=>db.exec('UPDATE isolated_clock_anchor SET revision=4'),/immutable/);
 assert.equal((await (await call({op:'wait',route:'apricot-city-v2/7/5',sequence:2})).json()).code,'isolated-independent-clock-walk-only');
 assert.equal((await (await call(null,'https://isolated-motion.internal/api/world/world63/lake')).json()).code,'isolated-independent-clock-walk-only');
 late=true;const aged=await (await call({op:'step',direction:'east',sequence:2})).json();
 assert.equal(aged.code,'isolated-step-deadline-or-race');assert.equal(db.prepare('SELECT seq FROM world63_bus_motion').get().seq,1);
 late=false;const moved=await (await call({op:'step',direction:'east',sequence:2})).json();assert.equal(moved.ok,true,JSON.stringify(moved));
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_fast_step_receipts').get().n,2);
});
test('anchor accepts verified public snapshot with -377ms unrelated wall and independently advances; existing anchor cannot be overwritten by a changed source',async t=>{
 const seed=await buildIsolatedBootstrap(config),db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec(seed.simulation);
 db.exec(readFileSync(new URL('./world63-isolated-independent-clock.sql',import.meta.url),'utf8'));
 let calls=0;const ref={fetch:()=>{calls++;return Response.json({protocol:'world63-dual-phase-v1',worldMs:config.worldMs+1500,motionMs:1000,
   serverMs:Date.now()-377,paused:false,rate:1.5,revision:3})}};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:fixtureDB(db),
  WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD_CLOCK:ref,WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1'};
 const one=independentIsolatedClockEnv(raw),a=await one[isolatedD1ClockAuthority].samplePhysical();
 assert.ok(a?.ok);assert.equal(a.clockDomain,isolatedClockDomain);
 const anchor=db.prepare('SELECT * FROM isolated_clock_anchor').get();assert.ok(anchor.anchor_wall_ms-anchor.public_server_ms>200);
 const again=independentIsolatedClockEnv({...raw,WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'',WORLD_CLOCK:{fetch:()=>{throw Error('no reference after init')}}});
 const b=await again[isolatedD1ClockAuthority].samplePhysical();assert.ok(b.worldMs>=a.worldMs&&b.motionMs>=a.motionMs);assert.equal(calls,1);
 // A durable foot time in the future of the isolated D1 wall is rejected
 // rather than moving the clock or manufacturing missing history.
 db.exec(`UPDATE isolated_clock_physical_sample SET wall_ms=wall_ms+100000 WHERE singleton=1`);
 assert.equal(await again[isolatedD1ClockAuthority].samplePhysical(),null);
});
