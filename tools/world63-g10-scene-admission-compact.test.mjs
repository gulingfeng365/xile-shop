import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createLegacySceneAdmissionReader} from '../development/society/world63-pop-formal-local-scene-admission-compact.mjs';
import {originalAdmission,epochSQL,reviewedLegacySceneInsertion} from './world63-g10-scene-admission-compact-compose.mjs';

// Synthetic native SQLite fixtures with the real deployed D0 SQL and
// the combined SQL. No local or production file, remote endpoint or real ID.
const admissionAuthority=Symbol('synthetic admission'),durableAuthority=Symbol('synthetic member');
const E='national-initial-world.formal.v1',AT=1000;
const q=(ordinal,patch={})=>({epochId:E,epochAt:AT,ordinal,...patch});
const resolvePopulation=(ordinal,x)=>Number.isSafeInteger(ordinal)&&ordinal>=1&&ordinal<=100?
 {ordinal,baselineDistrict:'synthetic-district',populationReference:'synthetic-source-'+ordinal,current:{model:true}}:null;
const cidProposal=async x=>'synthetic-cid-'+x.ordinal;
const readMember=async(db,x,authority)=>{
 if(authority!==durableAuthority)return null;
 const row=await db.prepare('SELECT source_kind,fixture_valid FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?').bind(x.epochId,x.epochAt,x.ordinal).first();
 return row?.fixture_valid===1?{sourceKind:row.source_kind,overlayRevision:7,current:{materialized:true}}:null;
};
const f2=admissionAuthority,d1=durableAuthority,l2=resolvePopulation,S5=cidProposal,E5=readMember,C9=epochSQL;
const M5=(db,sql,...params)=>db.prepare(sql).bind(...params).first();
const oldRead=new Function('f2','d1','l2','S5','E5','C9','M5',originalAdmission+'\nreturn D0;')(f2,d1,l2,S5,E5,C9,M5);
const compact=createLegacySceneAdmissionReader({resolvePopulation,cidProposal,readMember,admissionAuthority,durableAuthority,epochSQL});
const injected=new Function('f2','d1','l2','S5','E5','C9',reviewedLegacySceneInsertion()+'\nreturn g10ReadSceneAdmission;')(f2,d1,l2,S5,E5,C9);
function fixture(change=()=>{}){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec('CREATE TABLE society_pop_generated_ranges(epoch_id,epoch_at,origin_district,ranges_json);'+
 'CREATE TABLE society_pop_generated_policy(epoch_id,epoch_at,approval_id,plan_hash,world_version);'+
 'CREATE TABLE society_pop_members(epoch_id,epoch_at,ordinal,cid,source_kind,generation,source_key,fixture_valid);'+
 'CREATE TABLE society_receipts(actor,command,delta,request_id,world_ms,version);'+
 'CREATE TABLE society_world(singleton,version,body);CREATE TABLE society_entities(kind,body);'+
 'CREATE TABLE society_pop_legacy_identity(epoch_id,epoch_at,cid);');
 const put=(sql,...p)=>sqlite.prepare(sql).run(...p);
 put('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?)',E,AT,'synthetic-approval','synthetic-hash',3);
 put('INSERT INTO society_pop_generated_ranges VALUES(?,?,?,?)',E,AT,'synthetic-district',JSON.stringify([[1,6],[9,16]]));
 put('INSERT INTO society_world VALUES(?,?,?)',1,5,JSON.stringify({format:2}));
 put('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','initial-national-world',0,E,AT,1);
 change(sqlite,put);
 let reads=0,fail=false;
 const db={prepare(sql){assert.match(sql,/^\s*SELECT\b/i);return{bind(...params){return{first:async()=>{
  reads++;
  if(fail)throw Error('synthetic read failed');
  return sqlite.prepare(sql).get(...params)??null;
 }}}}}};
 return {db,count:()=>reads,fail:()=>{fail=true},close:()=>sqlite.close()};
}
async function read(f,reader,x,authority=admissionAuthority){
 const begin=f.count(),result=await reader(f.db,x,authority);
 return {result,reads:f.count()-begin};
}
function putMember(put,{ordinal=1,cid='synthetic-cid-'+ordinal,kind='generated-npc',generation=1,source='synthetic-source-'+ordinal,valid=1}={}){
 put('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',E,AT,ordinal,cid,kind,generation,source,valid);
}
test('12 eligible visual candidates: native SQLite same DTOs, 24 to 12 reads with no write',async t=>{
 const f=fixture();t.after(f.close);
 const ordinals=[1,2,3,4,5,6,9,10,11,12,13,14],old=[],next=[];
 let a=0,b=0,c=0;
 for(const ordinal of ordinals){
  const left=await read(f,oldRead,q(ordinal)),right=await read(f,compact,q(ordinal)),wired=await read(f,injected,q(ordinal));
  assert.ok(left.result);assert.deepEqual(right.result,left.result);assert.deepEqual(wired.result,right.result);
  assert.equal(right.result.formalRangeAdmitted,true);assert.equal(right.result.materialized,false);
  old.push(left.result);next.push(right.result);a+=left.reads;b+=right.reads;c+=wired.reads;
 }
 assert.deepEqual(next,old);assert.equal(a,24);assert.equal(b,12);assert.equal(c,12);
 t.diagnostic('legacy public scene exact admission round trips 24→12 (not a production latency measurement)');
});
test('all admission policy, epoch, interval, membership collision and legacy CID guards stay identical',async t=>{
 const cases=[
  ['interval gap',()=>{},q(7)],['wrong epoch',()=>{},q(1,{epochId:'synthetic-wrong'})],
  ['no policy',db=>db.exec('DELETE FROM society_pop_generated_policy'),q(1)],
  ['no shard',db=>db.exec('DELETE FROM society_pop_generated_ranges'),q(1)],
  ['bad ranges',(db,put)=>put('UPDATE society_pop_generated_ranges SET ranges_json=?','corrupt'),q(1)],
  ['wrong epoch receipt',db=>db.exec('DELETE FROM society_receipts'),q(1)],
  ['world version old',db=>db.exec('UPDATE society_world SET version=2'),q(1)],
  ['world format wrong',(db,put)=>put('UPDATE society_world SET body=?','{"format":1}'),q(1)],
  ['existing actor CID',(db,put)=>put('INSERT INTO society_entities VALUES(?,?)','people','{"cid":"synthetic-cid-1"}'),q(1)],
  ['old NPC CID',(db,put)=>put('INSERT INTO society_entities VALUES(?,?)','npcs','{"cid":"synthetic-cid-1"}'),q(1)],
  ['legacy identity CID',(db,put)=>put('INSERT INTO society_pop_legacy_identity VALUES(?,?,?)',E,AT,'synthetic-cid-1'),q(1)],
  ['same ordinal other CID',(db,put)=>putMember(put,{cid:'synthetic-other'}),q(1)],
  ['same CID different ordinal',(db,put)=>putMember(put,{ordinal:2,cid:'synthetic-cid-1'}),q(1)],
  ['wrong source kind',(db,put)=>putMember(put,{kind:'legacy-npc'}),q(1)],
  ['wrong generation',(db,put)=>putMember(put,{generation:2}),q(1)],
  ['wrong source reference',(db,put)=>putMember(put,{source:'synthetic-other-source'}),q(1)],
  ['invalid resolver',()=>{},q(0)]
 ];
 for(const [name,change,x] of cases){
  const f=fixture(change);try{
   const a=await read(f,oldRead,x),b=await read(f,compact,x),c=await read(f,injected,x);
   assert.equal(a.result,null,name);assert.equal(b.result,null,name);assert.equal(c.result,null,name);
   assert.ok(b.reads<=a.reads,name);assert.equal(c.reads,b.reads,name);
  }finally{f.close();}
 }
});
test('materialized membership remains an independent read and a missing valid member never becomes a model',async t=>{
 for(const valid of [1,0]){
  const f=fixture((db,put)=>putMember(put,{valid}));try{
   const a=await read(f,oldRead,q(1)),b=await read(f,compact,q(1)),c=await read(f,injected,q(1));
   assert.deepEqual(b.result,a.result);assert.deepEqual(c.result,b.result);
   if(valid)assert.deepEqual(b.result.current,{materialized:true});else assert.equal(b.result,null);
   assert.equal(a.reads,3);assert.equal(b.reads,2);assert.equal(c.reads,2);
  }finally{f.close();}
 }
});
test('wrong owner and rejected SQLite read fail closed; no accidental read for unapproved capability',async t=>{
 const f=fixture();t.after(f.close);
 for(const reader of [oldRead,compact,injected]){
  const x=await read(f,reader,q(1),Symbol('unauthorized'));assert.equal(x.result,null);assert.equal(x.reads,0);
 }
 f.fail();
 for(const reader of [oldRead,compact,injected]){
  const x=await read(f,reader,q(1));assert.equal(x.result,null);assert.equal(x.reads,1);
 }
});
