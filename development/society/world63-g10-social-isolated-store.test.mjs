import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createIsolatedSocialStore,isolatedSocialStoreAuthority} from './world63-g10-social-isolated-store.mjs';
const path=new URL('./world63-g10-social-isolated-candidate.sql',import.meta.url);
function fixture(t){
 const db=new DatabaseSync(':memory:'),formal=new DatabaseSync(':memory:');
 t.after(()=>{db.close();formal.close()});db.exec(readFileSync(path,'utf8'));
 formal.exec('CREATE TABLE untouched(id INTEGER PRIMARY KEY);INSERT INTO untouched VALUES(1)');
 let lose=false,writes=0;const wrap={prepare(sql){let args=[];return {bind(...a){args=a;return this},first:async()=>db.prepare(sql).get(...args),run:async()=>{
  writes++;const result=db.prepare(sql).run(...args);if(lose){lose=false;throw Error('fictional lost reply')}return {success:true,meta:{changes:result.changes}}
 }}}};
 const formalDb={prepare:()=>assert.fail('never touch formal binding')};
 const owner='a'.repeat(64),peer='b'.repeat(64),slot='c'.repeat(64),store=createIsolatedSocialStore({db:wrap,formalDb,slot},isolatedSocialStoreAuthority);
 return {db,formal,wrap,formalDb,owner,peer,slot,store,lose:()=>{lose=true},writes:()=>writes};
}
const empty={offer:null,revision:null,digest:null};
const next=(offer,revision,operation,request,side='from')=>({offer,revision,receipts:[{side,op:operation,request}]});
const savedHead=h=>({offer:h.offer,revision:h.revision,digest:h.digest});
const count=db=>db.prepare('SELECT count(*) n FROM g10_social_isolated_receipt_v1').get().n;
test('dedicated isolated single-receipt trigger is atomic, stale concurrent CAS fails, and lost commit response is recovered only once',async t=>{
 const f=fixture(t);
 assert.throws(()=>createIsolatedSocialStore({db:f.wrap,formalDb:f.wrap,slot:f.slot},isolatedSocialStoreAuthority));
 assert.throws(()=>createIsolatedSocialStore({db:f.wrap,formalDb:f.formalDb,slot:f.slot},Symbol()));
 assert.equal(await f.store.read(),null);
 const offer={actorKey:f.owner,request:'request-offer-01',operation:'offer',expected:empty,next:next('opaque-offer-01',1,'offer','request-offer-01')};
 f.lose();assert.equal((await f.store.commit(offer)).status,'committed');assert.equal(f.writes(),1);assert.equal(count(f.db),1);
 assert.equal((await f.store.commit(offer)).replayed,true);assert.equal(f.writes(),1);
 const head=savedHead(await f.store.read());
 const a={actorKey:f.peer,request:'request-accept-1',operation:'accept',expected:head,next:next(head.offer,2,'accept','request-accept-1','to')};
 const b={actorKey:f.owner,request:'request-withdraw-1',operation:'withdraw',expected:head,next:next(head.offer,2,'withdraw','request-withdraw-1')};
 const results=await Promise.all([f.store.commit(a),f.store.commit(b)]);
 assert.equal(results.filter(x=>x.status==='committed').length,1,JSON.stringify(results));
 assert.equal(results.filter(x=>x.status==='changed').length,1);assert.equal(count(f.db),2);
 assert.equal(f.formal.prepare('SELECT count(*) n FROM untouched').get().n,1);
});
test('a prior request cannot become a different action in a later cycle; original receipt immutable; head tamper fails safely',async t=>{
 const f=fixture(t),req='request-initial-1',offer='opaque-ticket-old';
 assert.equal((await f.store.commit({actorKey:f.owner,request:req,operation:'offer',expected:empty,next:next(offer,1,'offer',req)})).status,'committed');
 let h=savedHead(await f.store.read());
 const close='request-withdraw-2';assert.equal((await f.store.commit({actorKey:f.owner,request:close,operation:'withdraw',expected:h,next:next(offer,2,'withdraw',close)})).status,'committed');
 h=savedHead(await f.store.read());
 const another={actorKey:f.owner,request:req,operation:'offer',expected:h,next:next('opaque-ticket-new',1,'offer',req)};
 assert.equal((await f.store.commit(another)).status,'changed');assert.equal(count(f.db),2);assert.equal(await f.store.hasRequest(f.owner,req),true);
 assert.throws(()=>f.db.exec("DELETE FROM g10_social_isolated_receipt_v1"));
 assert.throws(()=>f.db.exec("UPDATE g10_social_isolated_receipt_v1 SET operation='stop'"));
 assert.throws(()=>f.db.exec("UPDATE g10_social_isolated_head_v1 SET payload=json_set(payload,'$.new','tampered')"),/head-without-current-receipt/);
 assert.throws(()=>f.db.exec("DELETE FROM g10_social_isolated_head_v1"),/head-immutable/);
 // A damaged fixture database that loses a guard still must fail on read.
 f.db.exec("DROP TRIGGER g10_social_isolated_head_update_guard_v1; UPDATE g10_social_isolated_head_v1 SET payload=json_set(payload,'$.new','tampered')");
 await assert.rejects(f.store.read(),/invalid-isolated-head/);
});
