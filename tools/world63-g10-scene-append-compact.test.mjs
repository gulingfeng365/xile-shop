import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createPublicAppendSceneAdmissionReader} from '../development/society/world63-pop-formal-local-scene-append-compact.mjs';
import {reviewedAppendInsertion,sceneAnchor,sceneReplacement} from './world63-g10-scene-append-compact-compose.mjs';
import {makeR756AppendReference} from './fixtures/g10-r756-append-reference.mjs';
const E='national-initial-world.formal.v1',AT=1000,D='synthetic-district',plan='a'.repeat(64),tranche='b'.repeat(64),root='c'.repeat(64),approval='append-approval',activation='append-activation';
const epochSQL="SELECT request_id, world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const d={district:D,ordinalFirst:1,ordinalLast:32,population:32},districtInfo=new Map([[D,d]]),authority=Symbol('test scene'),memberAuthority=Symbol('test member');
const ranges=[[1,4],[21,24]],old={rs:ranges,total:8,planHash:plan,approvalId:'old-approval'},append={append:true,total:24,planHash:tranche,approvalId:approval,activationId:activation},scope={epochId:E,epochAt:AT,worldVersion:5};
const q=ordinal=>({epochId:E,epochAt:AT,ordinal});
const resolvePopulation=(ordinal,x)=>Number.isSafeInteger(ordinal)&&ordinal>=1&&ordinal<=32?
 {ordinal,baselineDistrict:D,populationReference:'synthetic-reference-'+ordinal,current:{model:true},household:{reference:'fixture-home'}}:null;
const cidProposal=async q=>'synthetic-cid-'+q.ordinal;
const readMember=async(db,x,token)=>{
 if(token!==memberAuthority)return null;
 const row=await db.prepare('SELECT cid,generation,source_kind,population_ref FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?').bind(x.epochId,x.epochAt,x.ordinal).first();
 return row?{materialized:true,registeredCid:row.cid,registeredGeneration:row.generation,sourceKind:row.source_kind,populationReference:row.population_ref,overlayRevision:1,current:{materialized:true}}:null;
};
const original=makeR756AppendReference({baselineImports:{resolveGeneratedPopulation:resolvePopulation,populationIndexInfo:()=>({districts:[d]})},durable:{generatedFormalCidProposal:cidProposal,readFormalPopMember:readMember,formalPopDurableAuthority:memberAuthority},epochSQL});
const compact=createPublicAppendSceneAdmissionReader({resolvePopulation,cidProposal,districtInfo,sceneAuthority:authority,epochSQL});
const injected=new Function('l2','S5','R2','D2','C9',reviewedAppendInsertion()+'\nreturn g10ReadAppendVisual;')(resolvePopulation,cidProposal,districtInfo,authority,epochSQL);
const projected=x=>x?.formalRangeAdmitted&&x.materializationOpen&&x.admissionSource==='append-only-tranche-v1'&&x.originDistrict===D&&x.rangeApprovalId===approval&&x.rangeId.startsWith(tranche+':')&&!x.materialized?x:null;
function fixture(change=()=>{}){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(`CREATE TABLE society_world(singleton,version,body);
 CREATE TABLE society_receipts(actor,command,delta,request_id,world_ms,version);
 CREATE TABLE society_pop_generated_ranges(epoch_id,epoch_at,origin_district,ranges_json);
 CREATE TABLE society_pop_generated_policy(epoch_id,epoch_at,approval_id,plan_hash,world_version,generated_count,linked_old_count);
 CREATE TABLE society_pop_members(epoch_id,epoch_at,ordinal,cid,source_kind,generation,source_revision,source_key,population_ref);
 CREATE TABLE society_entities(kind,body);
 CREATE TABLE society_pop_legacy_identity(epoch_id,epoch_at,cid);
 CREATE TABLE world63_c38_alias_index(formal_cid,formal_ordinal,generation);
 CREATE TABLE world63_c38_allocation_manifest(manifest_id,epoch_id,epoch_at,range_plan_hash,allocation_hash);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id);
 CREATE TABLE society_pop_append_tranche_scope(tranche_id,epoch_id,epoch_at,old_range_plan_hash,old_allocation_hash,bitmap_root,selected_count,total_admitted,scope_kind,c38_manifest_id);
 CREATE TABLE society_pop_append_tranche_shards(tranche_id,origin_district,ordinal_first,ordinal_last,selected_count,bitmap_blob);
 CREATE TABLE society_pop_append_tranche_approvals(approval_id);
 CREATE TABLE society_pop_append_tranche_activations(tranche_id,epoch_id,epoch_at,approval_id,activation_id,world_version);
 CREATE TABLE society_pop_append_tranche_revocations(approval_id,revocation_id);
 CREATE INDEX society_pop_append_tranche_ordinal ON society_pop_append_tranche_shards(tranche_id,ordinal_first);
 CREATE VIEW society_pop_append_identity_snapshot_v1 AS SELECT 1;
 `);
 for(const name of ['scope','shard','approval','activation','revocation'])sqlite.exec('CREATE TRIGGER society_pop_append_'+name+'_insert AFTER INSERT ON society_pop_append_tranche_scope BEGIN SELECT 1; END;');
 for(const name of ['scope','shards','approvals','activations','revocations'])for(const a of ['update','delete'])sqlite.exec('CREATE TRIGGER society_pop_append_'+name+'_immutable_'+a+' AFTER '+a.toUpperCase()+' ON society_pop_append_tranche_'+name+' BEGIN SELECT 1; END;');
 const put=(sql,...p)=>sqlite.prepare(sql).run(...p);
 put('INSERT INTO society_world VALUES(1,5,?)','{"format":2}');
 put('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','initial-national-world',0,E,AT,1);
 put('INSERT INTO society_pop_generated_ranges VALUES(?,?,?,?)',E,AT,D,JSON.stringify(ranges));
 put('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?,?)',E,AT,'old-approval',plan,3,600000,0);
 put('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?)','manifest',E,AT,plan,'old-allocation');
 put('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',tranche,E,AT,plan,'old-allocation',root,24400000,25000000,'all-complement','manifest');
 put('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?,?,?)',tranche,D,1,32,24,Buffer.from([0xf0,0xff,0x0f,0xff]));
 put('INSERT INTO society_pop_append_tranche_approvals VALUES(?)',approval);
 put('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,?,?)',tranche,E,AT,approval,activation,4);
 change(sqlite,put);
 let reads=0,roundTrips=0,fail=false;
 const take=()=>{reads++;if(fail)throw Error('synthetic read failed')};
 const db={prepare(sql){assert.match(sql,/^\s*(SELECT|WITH)\b/i);return{bind(...params){const stmt=sqlite.prepare(sql);return{
  first:async()=>{roundTrips++;take();const r=stmt.get(...params);return r?{...r}:null},
  all:async()=>{roundTrips++;take();return {results:stmt.all(...params).map(x=>({...x}))}},
  // Test-only D1-style prepared read, executed in one native transaction.
  batchRows:()=>{take();return {success:true,results:stmt.all(...params).map(x=>({...x})),meta:{changes:0,changed_db:false}}}
 }}}},async batch(statements){
  roundTrips++;sqlite.exec('BEGIN');try{const result=statements.map(s=>s.batchRows());sqlite.exec('COMMIT');return result}catch(e){sqlite.exec('ROLLBACK');throw e}
 }};
 return {db,close:()=>sqlite.close(),count:()=>reads,roundTrips:()=>roundTrips,fail:()=>{fail=true}};
}
const oldCall=(db,ordinal)=>original.readUnifiedGeneratedAdmission(db,q(ordinal),original.unifiedGeneratedAdmissionAuthority);
const newCall=(db,ordinal,opts={})=>compact.read(db,q(ordinal),opts.scope??scope,opts.old??old,opts.append??append,opts.token??authority);
test('12 eligible append candidates, exact original DTOs and native read counts',async t=>{
 const f=fixture();t.after(f.close);
 let a=0,b=0,c=0;
 for(let ordinal=5;ordinal<=16;ordinal++){
  let n=f.count();const ref=await oldCall(f.db,ordinal);a+=f.count()-n;
  n=f.count();const got=await newCall(f.db,ordinal);b+=f.count()-n;
  n=f.count();const wire=await injected(f.db,q(ordinal),scope,old,append);c+=f.count()-n;
  assert.ok(projected(ref),'reference candidate must project');assert.deepEqual(got,ref);assert.deepEqual(wire,got);
 }
 assert.equal(a,144);assert.equal(b,12);assert.equal(c,12);
 t.diagnostic('actual reference D1-style SELECT calls 144→12; no production latency assertion');
});
test('complete schema, epoch, bitmap, revocation and namespace collision barriers',async t=>{
 const cases=[
  ['old range',()=>{},1],['bit missing',(db,put)=>put('UPDATE society_pop_append_tranche_shards SET bitmap_blob=?',Buffer.from([0,255,15,255]))],
  ['schema incomplete',db=>db.exec('DROP TRIGGER society_pop_append_scope_immutable_delete')],
  ['schema wrong type',db=>db.exec('DROP VIEW society_pop_append_identity_snapshot_v1;CREATE TABLE society_pop_append_identity_snapshot_v1(id)')],
  ['malformed range',(db,put)=>put('UPDATE society_pop_generated_ranges SET ranges_json=?','[[1,4],[2,3]]')],
  ['wrong original policy',db=>db.exec('UPDATE society_pop_generated_policy SET generated_count=599999')],
  ['world obsolete',db=>db.exec('UPDATE society_world SET version=2')],
  ['wrong latest initial epoch',(db,put)=>put('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','initial-national-world',0,'other-initial',2000,9)],
  ['no current epoch',db=>db.exec('DELETE FROM society_receipts')],
  ['wrong world format',(db,put)=>put('UPDATE society_world SET body=?','{"format":1}')],
  ['activation later than world',db=>db.exec('UPDATE society_pop_append_tranche_activations SET world_version=6')],
  ['revocation',(db,put)=>put('INSERT INTO society_pop_append_tranche_revocations VALUES(?,?)',approval,'revoked')],
  ['actual person CID',(db,put)=>put('INSERT INTO society_entities VALUES(?,?)','people','{"cid":"synthetic-cid-5"}')],
  ['actual NPC CID',(db,put)=>put('INSERT INTO society_entities VALUES(?,?)','npcs','{"cid":"synthetic-cid-5"}')],
  ['legacy CID even other epoch',(db,put)=>put('INSERT INTO society_pop_legacy_identity VALUES(?,?,?)','old-epoch',0,'synthetic-cid-5')],
  ['ordinal collision',(db,put)=>put('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?)',E,AT,5,'other-cid','generated-npc',1,0,'other','other')],
  ['global CID collision',(db,put)=>put('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?)','other-epoch',0,6,'synthetic-cid-5','generated-npc',1,0,'other','other')],
  ['C38 wrong generation',(db,put)=>put('INSERT INTO world63_c38_alias_index VALUES(?,?,?)','synthetic-cid-5',5,2)],
  ['C38 ordinal collision',(db,put)=>put('INSERT INTO world63_c38_alias_index VALUES(?,?,?)','other-cid',5,1)],
  ['C38 CID collision',(db,put)=>put('INSERT INTO world63_c38_alias_index VALUES(?,?,?)','synthetic-cid-5',6,1)]
 ];
 for(const [name,change,ordinal=5] of cases){
  const f=fixture(change);try{assert.equal(projected(await oldCall(f.db,ordinal)),null,name+' reference');assert.equal(await newCall(f.db,ordinal),null,name+' compact')}finally{f.close()}
 }
 t.diagnostic(cases.length+' actual negative paired cases');
});
test('materialized member is still not projected; valid C38 alias remains permitted',async t=>{
 const f=fixture((db,put)=>{put('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?)',E,AT,5,'synthetic-cid-5','generated-npc',1,0,'synthetic-reference-5','synthetic-reference-5');put('INSERT INTO world63_c38_alias_index VALUES(?,?,?)','synthetic-cid-6',6,1);});t.after(f.close);
 const member=await oldCall(f.db,5);assert.equal(member?.materialized,true);assert.equal(projected(member),null);assert.equal(await newCall(f.db,5),null);
 const originalAlias=await oldCall(f.db,6);assert.ok(projected(originalAlias));assert.deepEqual(await newCall(f.db,6),originalAlias);
});
test('snapshot and caller fences reject stale shard, C38 revocation, failed DB, wrong authority and preserve routing',async t=>{
 for(const [label,change] of [
  ['C38 revoked',(db,put)=>put('INSERT INTO world63_c38_allocation_revocations VALUES(?)','manifest')],
  ['manifest wrong allocation',db=>db.exec("UPDATE world63_c38_allocation_manifest SET allocation_hash='mismatch'")],
  ['district selected count mismatch',db=>db.exec('UPDATE society_pop_append_tranche_shards SET selected_count=23')],
  ['range changed without old cap update',db=>db.exec("UPDATE society_pop_generated_ranges SET ranges_json='[[1,4],[22,25]]'")]
 ]){
  const f=fixture(change);try{assert.equal(await newCall(f.db,5),null,label)}finally{f.close()}
 }
 const f=fixture();t.after(f.close);
 const before=f.count();assert.equal(await newCall(f.db,5,{token:Symbol('unauthorized')}),null);assert.equal(f.count(),before);
 assert.equal(await newCall(f.db,5,{scope:{...scope,worldVersion:6}}),null);
 assert.equal(await newCall(f.db,5,{append:{...append,activationId:'stale-other'}}),null);
 f.fail();assert.equal(await newCall(f.db,5),null);
 // Real packed candidate connection: extra owners/injected readers and
 // existing legacy compact path unchanged, no public-route mutation.
 assert.match(sceneAnchor,/appendScene\.readAdmission\(t,m\)/);
 const run=new Function('publicVisual','A','s','B','appendScene','t','m','r','oldShard','f2','D0','g10ReadSceneAdmission','g10ReadAppendVisual','return (async()=>{let g;'+sceneReplacement+'return g})()');
 const fallback={readAdmission:async()=>'originalAppend'},legacy=async()=>'existingCompact',ordinary=async()=>'oldOwner',candidate=async()=>'newAppend';
 const call=(p,A,s,B)=>run(p,A,s,B,fallback,null,null,null,null,null,ordinary,legacy,candidate);
 assert.equal(await call(true,null,null,{append:true}),'newAppend');assert.equal(await call(false,null,null,{append:true}),'originalAppend');
 assert.equal(await call(true,()=>{},null,{append:true}),'originalAppend');assert.equal(await call(true,null,()=>{}, {append:true}),'originalAppend');
 assert.equal(await call(true,null,null,{append:false}),'existingCompact');assert.equal(await call(false,null,null,{append:false}),'oldOwner');
 assert.equal(await call(true,null,async()=>'injected',{append:false}),'injected');
});

// Shared synthetic fixture for the subsequent bounded admission batch test.
export {fixture,scope,old,append,q,resolvePopulation,cidProposal,readMember,memberAuthority,authority,districtInfo,epochSQL,compact};
