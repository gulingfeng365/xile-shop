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
test('REPLACE, sequence gaps, and inserting below the water mark cannot rewrite history',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const now=day(2046,2,28);
 f.birth('birth-original',day(2028,1,1),1,17);
 const x=[...source.range(1,300,now)].find(y=>y.profile.adult&&y.profile.aliveInBaseline);
 const y=[...source.range(1,300,now)].find(y=>y.ordinal!==x.ordinal&&y.profile.adult&&y.profile.aliveInBaseline);
 f.event('move-original',x.ordinal,x.uid,now,'residence',2,33);
 const old=await f.freeze('qa-replace-forbidden');
 const before=await f.report(old,0),bornBefore=await f.report(old,500);
 const b=f.sql.prepare('INSERT OR REPLACE INTO xile_c38_civic_births(seq,birth_event_id,birth_world_ms,clock_revision,district,station,source_root) VALUES(?,?,?,?,?,?,?)');
 assert.throws(()=>b.run(1,'birth-replacement',day(2027,1,1),4,2,33,H),/already exists/);
 assert.throws(()=>b.run(2,'birth-original',day(2028,1,1),4,2,33,H),/already exists/);
 const e=f.sql.prepare('INSERT OR REPLACE INTO xile_c38_civic_events(seq,event_id,ordinal,cid,world_ms,clock_revision,kind,district,station,source_root) VALUES(?,?,?,?,?,?,?,?,?,?)');
 assert.throws(()=>e.run(1,'other-event',x.ordinal,x.uid,now,4,'outside',null,null,H),/already exists/);
 assert.throws(()=>e.run(2,'move-original',y.ordinal,y.uid,now,4,'outside',null,null,H),/already exists/);
 assert.throws(()=>e.run(4,'jump-event',y.ordinal,y.uid,now,4,'outside',null,null,H),/sequence/);
 assert.throws(()=>e.run(-5,'negative-event',y.ordinal,y.uid,now,4,'outside',null,null,H),/sequence/);
 assert.throws(()=>e.run(4,'jump-again',y.ordinal,y.uid,now,4,'outside',null,null,H),/sequence/);
 assert.deepEqual(await f.report(old,0),before);
 assert.deepEqual(await f.report(old,500),bornBefore);
});
test('after async verification begins, caller changes cannot alter the captured fence',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const original=await f.freeze('qa-copy-fence');
 const stable=await f.report(original);
 const mutable={...original,districts:[...original.districts]};
 const pending=f.report(mutable);
 mutable.districts.splice(1);
 mutable.cutoffWorldMs++;
 assert.deepEqual(await pending,stable);
});
test('a verified living long-lived NPC is not rejected just for being older than 120',async ()=>{
 const {ISSUE_AXES,buildNpcPoliticalProfile}=await import('./npc-political-profile.mjs');
 const pin={scope:'fictional-npc-only',identityRoot:H,snapshotRoot:H,frozenWorldMs:day(2046,3,1)};
 const c={scope:pin.scope,identityRoot:H,snapshotRoot:H,cid:'PN000000003',age:121,occupation:'退休',educationLevel:3,incomeBand:2,
 trustBp:5000,serviceBp:5000,participationBp:5000,
 party:{scope:'fictional-party',identificationBp:0,affinity:Object.fromEntries(ISSUE_AXES.map(k=>[k,0]))},
 values:{scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000}};
 const aged=buildNpcPoliticalProfile({character:c,pin}), prior=buildNpcPoliticalProfile({character:{...c,age:120},pin});
 assert.deepEqual(aged,prior);
});
test('strict ledger and multiple keyset pages preserve exact projected residents',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const now=day(2046,2,28);
 const old=await f.freeze('qa-before-many-moves');
 const original=await f.report(old);
 const residents=[...source.range(1,1000,now)].filter(x=>x.profile.adult&&x.profile.aliveInBaseline).slice(0,600);
 assert.equal(residents.length,600);
 assert.throws(()=>f.event('fractional-event',residents[0].ordinal+.5,residents[0].uid,now,'outside'),/INTEGER/);
 f.sql.exec('BEGIN');
 try{for(const x of residents) f.event('departed-'+x.ordinal,x.ordinal,x.uid,now,'outside');f.sql.exec('COMMIT');}
 catch(e){f.sql.exec('ROLLBACK');throw e;}
 const curated=await f.freeze('qa-many-moves');
 assert.equal((await f.report(curated)).registered,original.registered-600);
 assert.deepEqual(await f.report(old),original);
});
test('historical moves cannot remap either side of the ordinal and CID identity',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const world=day(2046,2,28),a=source.read(1,world),b=source.read(2,world);
 f.event('first-binding',a.ordinal,a.uid,world,'residence',2,33);
 assert.throws(()=>f.event('second-binding',a.ordinal,b.uid,world+1,'outside'),/identity binding/);
 assert.throws(()=>f.event('third-binding',b.ordinal,a.uid,world+1,'outside'),/identity binding/);
});
test('discarded historical input cannot consume the next birth sequence',t=>{
 const f=create();t.after(()=>f.sql.close());
 const now=day(2045,5,10);
 f.sql.prepare("INSERT OR IGNORE INTO xile_c38_civic_births(birth_event_id,birth_world_ms,clock_revision,district,station,source_root) VALUES(?,?,?,?,?,?)")
   .run('invalid-source',now,4,1,17,'not-a-root');
 const first=f.birth('still-first',now);
 assert.equal(Number(first.lastInsertRowid),1);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM xile_c38_civic_births').get().n,1);
});
