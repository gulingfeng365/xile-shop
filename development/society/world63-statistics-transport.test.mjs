import test from 'node:test';
import assert from 'node:assert/strict';
import {readOfflineEventMatrix} from './world63-statistics-events-offline.mjs';
import {readStatisticsBatch} from './world63-statistics-batches.mjs';
import {createStatisticsCounter} from './world63-statistics-counter.mjs';
import {statisticsFixture} from './world63-statistics-fixture.mjs';
import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
import {readStatisticsEvents,readStatisticsEventGroups} from './world63-statistics-events.mjs';
import {transportDDL,transportAuthority,appendVerifiedTransport} from './world63-statistics-transport-owner.mjs';

async function setup(t){
  const f=await statisticsFixture();
  const {sqlite,db,get}=f;
  t.after(()=>sqlite.close());
  const {scope}=await readStatisticsCohort(db);
  const {epochId,epochAt,worldMs,worldVersion}=scope;
  sqlite.exec(transportDDL.join(';'));
  const leg=(mode,ordinal,receipt,extra={})=>({
    source:'formal-npc-transport-v1',committed:true,receipt,mode,purpose:'personal',subject:'generated-npc',
    ordinal,cid:get(ordinal).cid,generation:1,epochId,epochAt,worldMs,worldVersion,startMs:worldMs-1000,
    passengerProof:'person-'+receipt,motionProof:'step-'+receipt,passengerVerified:true,pathVerified:true,
    moving:true,origin:'station-a',destination:'station-b',...extra
  });
  const work=i=>({purpose:'work',choiceId:'j'+i,assignmentId:'job-'+i,siteId:'station-'+i,worksiteVerified:true});
  const add=r=>appendVerifiedTransport(db,r.receipt,{resolveCommittedLeg:async()=>r},transportAuthority);
  const read=()=>readStatisticsEvents(db,scope);
  const setTime=ms=>sqlite.prepare("UPDATE society_world SET body=json_set(body,'$.now',?)").run(ms);
  return {...f,scope,worldMs,leg,work,add,read,setTime};
}

async function placeJob(f,ordinal,sector,start){
  const {get,event,insert,scope:{epochId,epochAt,worldVersion,worldMs}}=f;
  const m=get(ordinal),employerId='firm-'+sector,roleKey='base:0';
  insert('world63_formal_job_choice_receipts',epochId,epochAt,'j'+ordinal,ordinal,m.cid,1,m.revision,
    'first-batch-range-v1','range',worldVersion,worldMs-5400000,String(sector),worldVersion,0,sector,0,
    roleKey,employerId,'post'+ordinal,'station-'+ordinal,start,start+14400000,'choice'+ordinal,
    'apply','candidate-selected',12,100,'q','w','b','1'.repeat(64));
  await event(ordinal,'appointment',{assignmentId:'job-'+ordinal,employerId,roleKey,sector},worldMs-5300000);
}

test('an actual passenger is counted once across transfers, and once in each observed mode',async t=>{
  const f=await setup(t);
  const {leg,work,add,read,setTime,db,scope,worldMs,sqlite,queries}=f;
  await placeJob(f,4,5,worldMs+300000);
  const early=worldMs-3600000;
  setTime(early);
  assert.ok((await add(leg('car',5,'before',{worldMs:early,startMs:early-1000}))).ok);
  setTime(worldMs-5000);
  assert.ok((await add(leg('bus',5,'transfer',{worldMs:worldMs-5000,startMs:worldMs-6000}))).ok);
  setTime(worldMs);
  assert.ok((await add(leg('tram',5,'now',{moving:false}))).ok);
  assert.equal((await add(leg('car',1,'already-on-duty',work(1)))).ok,false);
  assert.ok((await add(leg('car',4,'commute',work(4)))).ok);
  assert.ok((await add(leg('bus',3000,'other-cohort'))).ok);
  assert.ok((await add(leg('walk',2,'foot',{...work(2),motionProof:'motion-2-2'}))).ok);
  sqlite.exec('PRAGMA query_only=ON');
  const a=await read();
  assert.deepEqual([a.walked,a.car,a.bus,a.tram,a.travelled],[2,1,1,1,3]);
  assert.deepEqual([a.commuted,a.commuteWalk,a.commuteCar,a.commuteBus,a.commuteTram],[2,1,1,0,0]);
  assert.deepEqual([a.moving,a.commuting],[2,2]);
  assert.deepEqual(await readStatisticsEvents(db,scope,'hour',{exact:true}),a);
  const day=await readStatisticsEvents(db,scope,'day');
  assert.deepEqual([day.car,day.travelled],[2,4]);
  const matrix=await readStatisticsEventGroups(db,scope,'day',{offline:true,both:true});
  const row=matrix.get(scope.windows[0][2]);
  assert.deepEqual([row.walkedHour,row.carHour,row.busHour,row.tramHour,row.travelledHour],[2,1,1,1,3]);
  const plan=sqlite.prepare('EXPLAIN QUERY PLAN '+queries.at(-1))
    .all(scope.epochId,scope.epochAt,scope.worldVersion,worldMs,worldMs-86400000,JSON.stringify(scope.windows))
    .map(x=>x.detail).join('\n');
  assert.match(plan,/SEARCH v USING INDEX .*ordinal>\? AND ordinal<\?/);
  assert.doesNotMatch(plan,/SCAN v\b/);
  const q={section:'population',area:'YD',population:'scheduled',period:'hour'};
  const part=await readStatisticsBatch(db,{...q,batch:'1'},{clock:{worldMs}});
  assert.ok(part.ok,part.code);
  assert.deepEqual(createStatisticsCounter(q)(part.body,part.tag).events,a);
  sqlite.exec('BEGIN');
  const offline=await readOfflineEventMatrix(db,scope,scope);
  assert.equal(offline.scheduled.hour.get(scope.windows[0][2]).car,1);
  assert.equal(offline.scheduled.day.get(scope.windows[0][2]).car,2);
  assert.equal(offline.index.hour.get(scope.windows[0][2]).bus,2);
  sqlite.exec('ROLLBACK');
});

test('rejects user claims, missing proofs, stale identities, mismatched shifts and duplicate records',async t=>{
  const {leg,work,add,read,sqlite,db,worldMs}=await setup(t);
  const valid=leg('bus',2,'verified',work(2));
  assert.equal((await appendVerifiedTransport(db,valid.receipt,{resolveCommittedLeg:async()=>valid})).ok,false);
  for(const bad of [{subject:'player'},{committed:false},{pathVerified:false},{origin:'station-b'},
    {worldMs:worldMs-1},{generation:2},{ordinal:1},{choiceId:'j1'},{worksiteVerified:false},
    {siteId:'other'},{mode:'walk'},{passengerVerified:false},{passengerProof:''}]){
    assert.equal((await add({...valid,...bad})).ok,false,JSON.stringify(bad));
  }
  assert.equal((await add(valid)).ok,true);
  assert.equal((await add(valid)).ok,false);
  const a=await read();
  assert.deepEqual([a.travelled,a.bus,a.commuted,a.commuteBus],[2,1,1,1]);
  assert.throws(()=>sqlite.exec('DELETE FROM world63_npc_transport_steps_v1'),/immutable/);
  sqlite.exec("INSERT INTO society_entities VALUES('people','collision',1,(SELECT json_object('cid',cid) FROM society_pop_members WHERE ordinal=2))");
  const b=await read();
  assert.deepEqual([b.travelled,b.bus,b.commuted],[1,0,0]);
});

test('all twelve sectors require active appointments and station-matched duty',async t=>{
  const f=await statisticsFixture({sample:false,reserved:Array.from({length:12},(_,i)=>i+1)});
  t.after(()=>f.sqlite.close());
  const {scope}=await readStatisticsCohort(f.db);
  const {worldMs}=scope;
  for(let sector=0;sector<12;sector++){
    const n=sector+1;
    await f.event(n,'life-state',{lifeState:'active',age:31},worldMs-7200000);
    await placeJob(f,n,sector,worldMs-900000);
    await f.duty(n,'on-duty',worldMs-900000);
  }
  const before=await readStatisticsEvents(f.db,scope);
  assert.deepEqual([before.appointed,before.checkedIn,before.onDuty],[12,12,12]);
  await f.duty(10,'off-duty',worldMs);
  f.sqlite.exec("UPDATE world63_formal_job_choice_receipts SET site_id='wrong-site' WHERE sector=2");
  const after=await readStatisticsEvents(f.db,scope);
  assert.deepEqual([after.appointed,after.checkedIn,after.onDuty],[12,11,10]);
});

test('the transport reader and owner append run on isolated D1', {skip:!process.env.MINIFLARE_PACKAGE},async t=>{
  const {Miniflare,convertV4MiniflareOptions}=await import('miniflare');
  const {copyFixture}=await import('./world63-statistics-d1-fixture.mjs');
  const f=await setup(t);
  const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,
    compatibilityDate:'2025-04-01',script:'export default {fetch(){return new Response(null)}}',
    d1Databases:{DB:'stats-transport'},d1Persist:false};
  const mf=new Miniflare(convertV4MiniflareOptions?.(options)??options);
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database('DB');
  await copyFixture(f.sqlite,db);
  const proof=f.leg('tram',2,'observed',f.work(2));
  const result=await appendVerifiedTransport(db,proof.receipt,{resolveCommittedLeg:async()=>proof},transportAuthority);
  assert.ok(result.ok,result.code);
  const a=await readStatisticsEvents(db,f.scope,'hour',{exact:true});
  assert.deepEqual([a.walked,a.tram,a.commuteTram,a.travelled,a.commuted],[2,1,1,2,1]);
});
