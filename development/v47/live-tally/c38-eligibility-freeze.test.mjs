import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {loadPinnedC38PrivateSource} from '../voting-model/private-profile-source.mjs';
import {newC38EligibilityFreezeReader,ageAtWorldTime,bornC38Cid} from './c38-eligibility-freeze.mjs';
const file=new URL('./c38-eligibility-freeze.sql',import.meta.url);
const source=await loadPinnedC38PrivateSource(process.env.C38_WORKER_SOURCE_PATH??new URL('../../../site/_worker.js',import.meta.url));
const day=(y,m,d)=>Date.UTC(y,m-1,d)-28_800_000;
const H='a'.repeat(64),commitment='b'.repeat(64);
const all=[0,1,2,3,4,5,6,7];
const create=()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(file,'utf8'));
 let now=day(2046,2,28)+18*3600000,rev=4;
 const p={prepare(query){return{bind(...args){return{
  first:async()=>sql.prepare(query).get(...args),
  all:async()=>({success:true,results:sql.prepare(query).all(...args)}),
 };}};},withSession(){return this;}};
 const service=newC38EligibilityFreezeReader({db:p,source,readClock:async()=>({source:'xile_world_now',worldMs:now,revision:rev,rate:50})});
 const freeze=async(id,districts=all)=>service.freeze({contestId:id,districts});
 const report=(fence,part=0)=>service.readPart({fence,expectedBasis:fence.basisDigest,part,commitment});
 const event=(id,ordinal,cid,world,kind,district=null,station=null)=>sql.prepare(
  'INSERT INTO xile_c38_civic_events(event_id,ordinal,cid,world_ms,clock_revision,kind,district,station,source_root) VALUES(?,?,?,?,?,?,?,?,?)'
 ).run(id,ordinal,cid,world,rev,kind,district,station,H);
 const birth=(id,born,d=1,s=17)=>sql.prepare(
  'INSERT INTO xile_c38_civic_births(birth_event_id,birth_world_ms,clock_revision,district,station,source_root) VALUES(?,?,?,?,?,?)'
 ).run(id,born,rev,d,s,H);
 return {sql,freeze,report,event,birth,moveTo:t=>now=t};
};
test('real signed C38 identities freeze a 50,000-person shard and reject out-of-scope residents',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const climate=await f.freeze('qa-all'), report=await f.report(climate);
 assert.equal(report.count,50000);
 assert.equal(report.registered,report.districts.reduce((a,b)=>a+b,0));
 assert(report.districts.every(x=>x>0));
 const district=await f.freeze('qa-district-only',[2]),regional=await f.report(district);
 assert.equal(regional.registered,report.districts[2]);
 assert(regional.districts.every((x,i)=>i===2||x===0));
});
test('past freezes remain unchanged when a new adult or verified death appears',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const civicBirth=day(2028,3,1)+3*3600000;
 f.birth('civic-birth-a',civicBirth);
 const old=await f.freeze('qa-old-poll');
 assert.equal(old.population,25_000_001);
 const newborn=await f.report(old,500);
 assert.equal(newborn.count,1);
 assert.equal(newborn.registered,0);
 f.moveTo(day(2046,3,1)); // age changes at local midnight, not clock tick or polling.
 const adult=await f.freeze('qa-adult-poll');
 const adultResult=await f.report(adult,500);
 assert.equal(adultResult.registered,1);
 assert.equal(adultResult.districts[1],1);
 assert.deepEqual(await f.report(old,500),newborn);
 f.event('deceased-a',25_000_001,bornC38Cid(1),day(2046,3,1),'deceased');
 const deceased=await f.freeze('qa-post-death');
 assert.equal((await f.report(deceased,500)).registered,0);
 assert.deepEqual(await f.report(adult,500),adultResult);
 assert.throws(()=>f.event('return-after-death',25_000_001,bornC38Cid(1),day(2046,3,2),'residence',1,17),/deceased/);
});
test('birth added after a freeze never gets backdated into that frozen roll',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const before=await f.freeze('qa-before-registration');
 f.birth('late-recorded-birth',day(2027,7,1),2,34);
 assert.equal(before.population,25_000_000);
 await assert.rejects(()=>f.report(before,500),/unapproved/);
 const after=await f.freeze('qa-after-registration');
 assert.equal((await f.report(after,500)).registered,1);
 const wrong={...after,population:25_000_002};
 await assert.rejects(()=>f.report(wrong,500),/invalid-frozen-fence/);
 assert.throws(()=>f.event('invalid-unborn',25_000_002,bornC38Cid(2),day(2046,2,28),'deceased'),/registered birth/);
});
test('movement after cutoff or after approval cannot rewrite previous eligibility',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const current=day(2046,2,28)+18*3600000;
 const identity=[...source.range(1,300,current)].find(x=>x.profile.adult&&x.profile.aliveInBaseline);
 const base=await f.freeze('qa-original');
 const original=await f.report(base);
 f.event('fenced-residence',identity.ordinal,identity.uid,current,'outside');
 const newer=await f.freeze('qa-newer');
 assert.equal((await f.report(newer)).registered,original.registered-1);
 assert.deepEqual(await f.report(base),original);
});
test('UTC+8 calendar and non-leap March 1 are identical to C38 age convention',()=>{
 const born=day(2028,2,29)+8*3600000;
 assert.equal(ageAtWorldTime(born,day(2046,2,28)+86399999),17);
 assert.equal(ageAtWorldTime(born,day(2046,3,1)),18);
 assert.equal(ageAtWorldTime(born,day(2060,2,29)),32);
 assert.notEqual(bornC38Cid(1),'PN037881356');
});
