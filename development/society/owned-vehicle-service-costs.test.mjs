import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {readOwnedVehicleServiceCosts} from './owned-vehicle-service-costs.mjs';
const owner='fixture-driver',other='fixture-other',plate='测试·001',epoch=10,now=7*86400000+epoch+100;
const sqls=['schema','migrations/youdan-bank','migrations/city2d-society'];
const scope={actorUid:owner,worldVersion:5,processedWorldMs:now,epochVersion:1};
function fixture(t){
 const raw=new DatabaseSync(':memory:');t.after(()=>raw.close());
 for(const name of sqls)raw.exec(readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8'));
 for(const uid of [owner,other]){
  raw.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(uid,uid);
  raw.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(uid,10000,uid);
 }
 raw.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(epoch);
 const head=raw.prepare("INSERT OR REPLACE INTO society_world VALUES(1,?,?)");
 const receipt=raw.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)");
 const player=raw.prepare("INSERT OR REPLACE INTO society_entities VALUES('people',?,1,?)");
 const setCar=(value,generation=1)=>player.run(owner,JSON.stringify({generation,caravan:value}));
 setCar({plate});
 function add(version,actor,id,body,delta,at=now){
  raw.exec('BEGIN IMMEDIATE');
  try{
   head.run(version-1,JSON.stringify({now:at,format:2}));
   receipt.run(actor,id,JSON.stringify(body),delta,version,at);
   head.run(version,JSON.stringify({now:at,format:2}));
   raw.exec('COMMIT');
  }catch(e){raw.exec('ROLLBACK');throw e}
 }
 const plans=[];
 return {raw,setCar,add,plans,read:async (x=scope)=>{raw.exec('PRAGMA query_only=ON');
  try{return await readOwnedVehicleServiceCosts({prepare:sql=>({bind:(...args)=>({all:async()=>{
   plans.push(raw.prepare('EXPLAIN QUERY PLAN '+sql).all(...args).map(q=>q.detail));
   return {results:raw.prepare(sql).all(...args)}
  }})})},x)}
  finally{raw.exec('PRAGMA query_only=OFF')}
 }};
}
test('posted exact-plate maintenance is counted once, other owners, plates, time and refund kinds are not counted',async t=>{
 const f=fixture(t);
 f.add(2,owner,'older-own',{type:'serviceCar',plate,price:29},-29,now-7*86400000-1);
 f.add(3,owner,'wrong-vehicle',{type:'serviceCar',plate:'测试·009',price:13},-13);
 f.add(4,other,'foreign',{type:'serviceCar',plate,price:42},-42);
 f.add(5,owner,'service',{type:'serviceCar',plate,price:17},-17);
 assert.throws(()=>f.add(5,owner,'service',{type:'serviceCar',plate,price:17},-17),/UNIQUE constraint/);
 f.add(6,owner,'unlinked-refund',{type:'refund',plate,price:3},3);
 const current={...scope,worldVersion:6};
 const expected={ok:true,scope:'owned-vehicle-original-service-charges',worldVersion:6,
  sinceWorldMs:now-7*86400000,throughWorldMs:now,receiptCount:1,serviceCharges:17,
  refundNetting:false,companyAttribution:false};
 assert.deepEqual(await f.read(current),expected);
 assert.match(f.plans[0].join('\n'),/society_bank_history/);
 assert.deepEqual(await f.read(current),expected);
 assert.equal(f.raw.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(owner).deposit,9944);
 for(const changed of [{actorUid:other},{worldVersion:5},{processedWorldMs:now+1}]){
  assert.deepEqual(await f.read({...current,...changed}),{ok:false,code:'vehicle-scope-unavailable'});
 }
});
test('redacted total fails closed for rental, rollover of owner generation, excessive candidate receipts and mismatched actual amount',async t=>{
 const f=fixture(t);
 f.add(2,owner,'wrong-amount',{type:'serviceCar',plate,price:31},-30);
 const here={...scope,worldVersion:2};
 assert.equal((await f.read(here)).code,'service-receipt-ambiguous');
 f.setCar({plate,rentedUntil:now+1});
 assert.equal((await f.read(here)).code,'vehicle-scope-unavailable');
 f.setCar({plate},2);
 assert.equal((await f.read(here)).code,'vehicle-scope-unavailable');
 f.setCar({plate});
 for(let i=3;i<=130;i++)f.add(i,owner,'bound-'+i,{type:'other'},1);
 assert.equal((await f.read({...scope,worldVersion:130})).code,'receipt-budget-exceeded');
});
