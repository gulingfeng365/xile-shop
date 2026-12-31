import assert from 'node:assert/strict';
import test from 'node:test';
import {batchPublicVisualAdmissionReads} from '../development/society/world63-pop-formal-local-scene-admission-batch.mjs';
import {createLegacySceneAdmissionReader} from '../development/society/world63-pop-formal-local-scene-admission-compact.mjs';
import {originalState,batchState,originalRead,batchRead,originalTail,batchTail} from './world63-g10-scene-admission-batch-compose.mjs';
import {sceneLoopReference} from './fixtures/g10-r757-scene-loop-reference.mjs';
import {fixture,scope,old,append,q,resolvePopulation,cidProposal,readMember,memberAuthority,authority,epochSQL,compact} from './world63-g10-scene-append-compact.test.mjs';

const legacy=createLegacySceneAdmissionReader({resolvePopulation,cidProposal,readMember,admissionAuthority:authority,durableAuthority:memberAuthority,epochSQL});
const job=(n,isAppend)=>({B:isAppend?append:old,m:q(n),oldShard:old});
const read=(db,j)=>j.B.append?compact.read(db,j.m,scope,j.oldShard,j.B,authority):legacy(db,j.m,authority);
const model=x=>x?.materialized?null:x;
test('12 mixed actual compact SELECTs: one batch transaction, same ordered DTOs',async t=>{
 const f=fixture();t.after(f.close);
 const jobs=[job(1,false),job(5,true),job(2,false),job(6,true),job(3,false),job(7,true),job(4,false),job(8,true),job(21,false),job(9,true),job(22,false),job(10,true)];
 const expected=[];for(const j of jobs)expected.push(await read(f.db,j));
 assert.ok(expected.every(Boolean));
 assert.equal(f.count(),12);assert.equal(f.roundTrips(),12);
 const actual=await batchPublicVisualAdmissionReads(f.db,jobs,read);
 assert.deepEqual(actual,expected);assert.equal(f.count(),24);assert.equal(f.roundTrips(),13);
 t.diagnostic('native D1-style SELECT count unchanged 12; read round trips 12→1; one SQLite read transaction');
});
test('legitimate noneligible row and materialized member omit individually, without losing valid neighbors',async t=>{
 const f=fixture((db,put)=>{
  put('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?)',scope.epochId,scope.epochAt,1,'synthetic-cid-1','generated-npc',1,0,'synthetic-reference-1','synthetic-reference-1');
  put('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?)',scope.epochId,scope.epochAt,5,'synthetic-cid-5','generated-npc',1,0,'synthetic-reference-5','synthetic-reference-5');
  put('INSERT INTO society_entities VALUES(?,?)','people','{"cid":"synthetic-cid-6"}');
 });t.after(f.close);
 const jobs=[job(1,false),job(5,true),job(6,true),job(2,false),job(7,true)];
 const expected=[];for(const j of jobs)expected.push(model(await read(f.db,j)));
 const before=f.count(),trips=f.roundTrips(),actual=await batchPublicVisualAdmissionReads(f.db,jobs,read);
 assert.deepEqual(actual,expected);assert.deepEqual(actual.map(x=>x?.ordinal??null),[null,null,null,2,7]);
 assert.equal(f.count()-before,5);assert.equal(f.roundTrips()-trips,1);
});
test('batch or individual response failure is explicit unavailable, never verified empty or partial retry',async t=>{
 const f=fixture();t.after(f.close);const jobs=[job(1,false),job(5,true)];
 const clean=f.db.batch.bind(f.db);
 for(const mutate of [
  ()=>{throw Error('D1 unavailable')},
  a=>a.slice(0,1),
  a=>[a[0],{success:false,results:[]}],
  a=>[a[0],{success:true,results:null}],
  a=>[a[0],{success:true,results:[null]}],
  a=>[a[0],{success:true,results:[{},{}]}],
  a=>[a[0],{success:true,results:[],meta:{changed_db:true}}]
 ]){
  const db={prepare:f.db.prepare.bind(f.db),batch:async statements=>mutate(await clean(statements))};
  const before=f.roundTrips();await assert.rejects(batchPublicVisualAdmissionReads(db,jobs,read),/visual-admission-batch-unavailable/);
  assert.equal(f.roundTrips()-before,1,'no serial retry');
 }
 const missing={prepare:f.db.prepare.bind(f.db)};await assert.rejects(batchPublicVisualAdmissionReads(missing,jobs,read));
 assert.deepEqual(await batchPublicVisualAdmissionReads(f.db,[],read),[]);
 await assert.rejects(batchPublicVisualAdmissionReads(f.db,Array(13).fill(jobs[0]),read));
 await assert.rejects(batchPublicVisualAdmissionReads(f.db,[jobs[0]],db=>db.prepare('UPDATE forbidden SET x=1').bind().first()));
 const before=f.roundTrips();
 await assert.rejects(batchPublicVisualAdmissionReads(f.db,[jobs[0]],async(db,j)=>{await read(db,j);return db.prepare('SELECT unexpected').bind().first()}));
 assert.equal(f.roundTrips()-before,1,'blocked second query');
});

const directLoop=sceneLoopReference.slice(sceneLoopReference.indexOf(originalState),-1);
function makeLoop(isBatch){
 let source=directLoop;
 if(isBatch)source=source.replace(originalState,batchState).replace(originalRead,batchRead).replace(originalTail,batchTail);
 // Actual subtree after verified origin selection, not a second algorithm.
 return new Function('d','return (async()=>{const {t,e,o,r,A,s,publicVisual,appendScene,u,c,j5,_9,g0,z5,R2,F9,Q9,N9,p1,g10ReadAppendVisual,g10ReadSceneAdmission,D0,f2,z4,i4,U9,J2,Z5,O9,d4,f1,z9,K9,$9,J4,Y1,g10BatchSceneVisual}=d;let '+source+'})()');
}
function loopFixture({publicVisual=true,injected=false,failBatch=false,failFence=false}={}){
 const base={planHash:'old',approvalId:'old-a'},more={append:true,planHash:'new',approvalId:'new-a'};
 const makes=(a,b)=>({district:'district',legacyOrigin:{legacy:a},publicOrigin:{extra:b}});
 const origins=[makes([1,2,3,4],[5,6,7,8]),makes([2,9,10],[5,11,12]),makes([13],[14])];
 const seen=[],batchCalls=[],fences=[];
 const identity=(ordinal,shard)=>ordinal===7?null:{formalRangeAdmitted:true,materializationOpen:!!shard.append,admissionSource:shard.append?'append-only-tranche-v1':'first-range',originDistrict:'district',rangeApprovalId:shard.approvalId,rangeId:shard.planHash+':1',registeredCid:'cid-'+ordinal,registeredGeneration:1,ordinal,materialized:false,sourceKind:'generated-npc',household:{reference:'home'}};
 const inspect=(m,B)=>{seen.push(m.ordinal);return identity(m.ordinal,B)};
 const d={
  t:{batch(){}},e:{at:()=>({key:'tile'})},o:{},r:{epochId:'verified',epochAt:1,worldVersion:2,worldMs:3,sceneRevision:4},A:null,s:injected?async(t,m)=>inspect(m,base):null,
  publicVisual,u:origins,c:new Set(['tile']),j5:12,_9:4,appendScene:{
   readShard:async()=>more,publicOrdinals:(shard,origin)=>origin.extra,readAdmission:async(t,m)=>inspect(m,more),publicPlan:()=>({ok:true}),
   stillActive:async()=>{fences.push('append');return !failFence}
  },
  g0:async()=>{fences.push('head');return true},z5:async()=>base,R2:new Map(),F9:()=>{},Q9:(shard,origin)=>shard.append?origin.publicOrigin?.extra??[]:origin.legacy??[],N9:()=>{},p1:()=>1,
  g10ReadAppendVisual:async(t,m)=>inspect(m,more),g10ReadSceneAdmission:async(t,m)=>inspect(m,base),D0:async(t,m)=>inspect(m,base),f2:Symbol(),
  z4:v=>typeof v==='string'&&!!v,i4:Number.isSafeInteger,U9:()=>null,J2:new Map(),Z5:()=>null,O9:()=>null,d4:()=>0,f1:()=>1,z9:()=>({ok:true}),K9:(E,G,g)=>({ordinal:g.ordinal}),$9:(e,G,r,b)=>({x:1,y:1,ordinal:b.ordinal,formalPresence:false}),J4:code=>({ok:false,code}),Y1:'fixture',
  g10BatchSceneVisual:async(t,jobs)=>{batchCalls.push(jobs.map(j=>j.S));if(failBatch)throw Error('batch failed');return jobs.map(j=>inspect(j.m,j.B))}
 };
 return {d,seen,batchCalls,fences};
}
test('actual R757 origin loop: one ordered batch across origins, same deduplication, cap and model projection',async()=>{
 const a=loopFixture(),b=loopFixture(),direct=await makeLoop(false)(a.d),batched=await makeLoop(true)(b.d);
 assert.ok(direct.ok);assert.deepEqual(batched,direct);
 assert.deepEqual(b.seen,a.seen);assert.equal(batched.checkedIdentities,12);assert.equal(batched.modelPlans.length,11);
 assert.deepEqual(b.batchCalls,[[1,5,2,6,3,7,4,8,9,11,10,12]]);
 assert.deepEqual(b.fences,a.fences);assert.deepEqual(b.fences,['head','head','append']);
});
test('actual loop retains final append fence, explicit batch failure and other readers unchanged',async()=>{
 const failure=loopFixture({failBatch:true});assert.deepEqual(await makeLoop(true)(failure.d),{ok:false,code:'scene-read-unavailable'});
 const stale=loopFixture({failFence:true});assert.deepEqual(await makeLoop(true)(stale.d),{ok:false,code:'scene-changed-during-read'});
 for(const opts of [{publicVisual:false},{injected:true}]){
  const a=loopFixture(opts),b=loopFixture(opts);assert.deepEqual(await makeLoop(true)(b.d),await makeLoop(false)(a.d));assert.deepEqual(b.batchCalls,[]);
 }
 const a=loopFixture(),b=loopFixture();delete b.d.t.batch;assert.deepEqual(await makeLoop(true)(b.d),await makeLoop(false)(a.d));assert.deepEqual(b.batchCalls,[]);
});
