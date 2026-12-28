import test from 'node:test';
import assert from 'node:assert/strict';
import {createNationalScheduler,nationalSchedulerAuthority} from './world63-national-scheduler.mjs';
import {createIsolatedNationalScheduler,isolatedSchedulerAuthority as isolated} from './world63-national-scheduler-isolated.mjs';
import {setup,due,hash} from './world63-national-scheduler-fixture.mjs';
import {ACTIVITY_MAX_STEP_MS as STEP} from './world63-pop-national-daily-activity.mjs';
test('scheduler is disabled by default and no optional imports are required',()=>{
 assert.equal(createNationalScheduler({}, {},{},nationalSchedulerAuthority),null);
 assert.equal(createIsolatedNationalScheduler({}, {enabled:true},isolated),null);
 assert.equal(createNationalScheduler({XILE_DB:{}},{queue:{},directory:{}},{enabled:true}),null);
});

const integrated={skip:process.env.NATIONAL_SCHEDULER_UPSTREAM!=='1'};
test('native approved wave: only a current formal shift is due, retries never advance twice',integrated,async t=>{
 const f=await setup(t);
 const r=await f.scheduler.readDue();assert.ok(r.ok,r.code);assert.equal(r.hints.length,1);
 const p=await f.scheduler.prepareWave(r.hints[0]);assert.ok(p.ok,p.code);
 assert.equal((await f.scheduler.readCommitted(p.wave)).ok,false);
 const result=await f.advance(p.wave,isolated);assert.ok(result.ok,JSON.stringify(result));
 assert.equal(result.partitions[0].simulationOnlyCount,7);assert.deepEqual(result.dueWork.map(x=>x.ordinal),[25000000]);
 const again=await f.advance(p.wave,isolated);assert.equal(again.replayed,true);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM world63_pop_activity_queue_claim_v1').get().n,1);
 f.revoke();assert.equal((await f.scheduler.readCommitted(p.wave)).ok,false);
});
test('committed tick with failed plan read resumes from the receipt even after the hint disappears',integrated,async t=>{
 const f=await setup(t),{hints}=await f.scheduler.readDue(),{wave}=await f.scheduler.prepareWave(hints[0]);
 f.breakReview(true);
 const denied=await f.advance(wave,isolated);
 assert.equal(denied.ok,false);assert.equal(denied.confirmedDurableTicks,1);assert.equal(denied.dueWork,undefined);
 assert.deepEqual((await f.scheduler.readDue()).hints,[]);
 f.breakReview(false);
 const retry=await f.advance(structuredClone(wave),isolated);
 assert.ok(retry.ok);assert.equal(retry.replayed,true);assert.equal(retry.dueWork.length,1);
 assert.equal((await f.scheduler.readCommitted({...wave,slots:[{...wave.slots[0],hash:hash('stale')}]})).ok,false);
 f.move(6,due+STEP);
 assert.equal((await f.scheduler.readCommitted(wave)).ok,false);
 const next=await f.scheduler.prepareWave((await f.scheduler.readDue()).hints[0]);
 const second=await f.advance(next.wave,isolated);
 assert.ok(second.ok,JSON.stringify(second));assert.deepEqual(second.dueWork,[]);
 assert.equal(second.partitions[0].plans[0].status,'already-employed');
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1').get().n,2);
});
test('unconfirmed claim stays quarantined through retry and never yields any plans',integrated,async t=>{
 const f=await setup(t),{hints}=await f.scheduler.readDue(),{wave}=await f.scheduler.prepareWave(hints[0]);
 f.sql.exec("CREATE TRIGGER fail_tick BEFORE INSERT ON world63_pop_activity_tick_v1 BEGIN SELECT RAISE(ABORT,'fixture interruption'); END;");
 assert.equal((await f.advance(wave,isolated)).ok,false);
 f.sql.exec('DROP TRIGGER fail_tick');
 assert.equal((await f.advance(wave,isolated)).ok,false);
 assert.equal(f.sql.prepare('SELECT status FROM world63_pop_activity_queue_slot_v1').get().status,'claimed');
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1').get().n,1);
 assert.deepEqual((await f.scheduler.readDue()).hints,[]);
});
test('paused, wrong district, unapproved, revoked or old clock cannot claim',integrated,async t=>{
 const f=await setup(t),r=await f.scheduler.readDue(),h=r.hints[0],{wave}=await f.scheduler.prepareWave(h);
 assert.equal((await f.scheduler.prepareWave({...h,originDistrict:'wrong'})).ok,false);
 assert.equal((await f.scheduler.prepareWave({...h,scopeDigest:hash('wrong')})).ok,false);
 assert.equal((await f.advance(wave,Symbol())).ok,false);
 f.pause(true);
 assert.equal((await f.scheduler.readDue()).ok,false);assert.equal((await f.advance(wave,isolated)).ok,false);
 f.pause(false);f.move(6,due+1);
 assert.equal((await f.advance(wave,isolated)).ok,false);
 const fresh=await f.scheduler.readDue(r.cursor);assert.ok(fresh.reset);
 const next=await f.scheduler.prepareWave(fresh.hints[0]);
 f.revoke();
 assert.equal((await f.advance(next.wave,isolated)).ok,false);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1').get().n,0);
});
