// Make the authoritative legalAction path produce the synthetic records.
// The same format-2 split storage and a native SQLite snapshot are exercised.
// Never connect this suite to an actual game account or production database.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
process.env.CITY_NATIONAL='1';
const {legalAction}=await import('./legal.mjs');
const {writeState}=await import('./storage.mjs');
const {address}=await import('../../site/city2d-jobs.js');
const {streetTop}=await import('../../site/city2d-grid.js');
const {publicSafetyStatisticsAuthority:A,readPublicSafetyStatistics:read}=await import('./world63-g10-public-safety-statistics.mjs');

const MIN=60000,epoch=1700000000000,base=epoch+10*MIN,count5={lower:5,upper:9};
const unknown={status:'unknown',value:null,reason:'no-authorized-satisfaction-series'};
const fail=(condition,msg)=>{if(!condition)throw new Error(msg??'denied')};

function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT NOT NULL,entity_id TEXT NOT NULL,revision INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT NOT NULL,request_id TEXT NOT NULL,command TEXT NOT NULL,version INTEGER NOT NULL,delta INTEGER NOT NULL,world_ms INTEGER NOT NULL,PRIMARY KEY(actor,request_id));
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',2,0,${epoch});`);
 let reads=0,version=2,lastStatement='';
 const writeDb={prepare(source){
  const st=sql.prepare(source);
  return {bind:(...params)=>()=>st.run(...params),run:(...params)=>st.run(...params)};
 }};
 const db={prepare(source){
  reads++;lastStatement=source;
  // Only the single, read-only production SQL is allowed through this test seam.
  assert.match(source,/^\s*WITH RECURSIVE/);
  assert.doesNotMatch(source,/\b(?:INSERT|DELETE|UPDATE|ALTER|DROP|REPLACE|ATTACH|PRAGMA)\b/i);
  return {all:async()=>({success:true,results:sql.prepare(source).all()})};
 }};
 const s={format:2,now:base,people:Object.create(null),firms:[],npcs:[],cases:[],projects:[]};
 function save(){
  const batch=writeState(writeDb,s,++version);
  sql.exec('BEGIN');
  try{for(const f of batch)f();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}
 }
 return {s,sql,db,save,reads:()=>reads,statement:()=>lastStatement,read:city=>read(db,{city},A)};
}

function officers(s,city,n){
 const unit={city,sector:1,open:true,owner:null,staff:[]};
 s.firms[city*12+1]=unit;
 return Array.from({length:n},(_,i)=>{
  const id='synthetic-officer-'+city+'-'+i;
  unit.staff.push(id);
  s.people[id]={firm:city*12+1,role:i,generation:1,cid:i===0?null:'fictional-employee-'+id,
   work:{done:false,elapsed:1000,last:s.now,offSite:false},privatePoliceService:{proof:'PRIVATE_DUTY_SENTINEL'}};
  return id;
 });
}
function street(city){
 const a=address(city,1);
 return {room:'street',x:a.i*840+40,y:streetTop(a.j)+40};
}
const station=city=>({room:address(city,1).id+':1'});
function legal(s,id,op,at,city,number){
 const p=s.people[id];
 if(p.work)p.work.last=s.now;
 const req={op,number,kind:'help'};
 const clock={protocol:'world63-dual-phase-v1',revision:1,motionMs:s.now-epoch};
 return legalAction(s,id,p,req,at,[],fail,()=>{},true,clock);
}
function callers(s,city,n){
 return Array.from({length:n},(_,i)=>{
  const id='synthetic-reporter-'+city+'-'+i;
  s.people[id]={generation:1,cid:i===0?null:'fictional-caller-'+id,policeDeskSeq:987,privatePoliceService:{proof:'PRIVATE_REPORT_SENTINEL'}};
  legal(s,id,'call',street(city),city);
  const q=s.people[id].policeCall;
  assert.ok(Number.isSafeInteger(q.number)&&q.number>0,'existing desk must number the case in this jurisdiction');
  q.narrative='PRIVATE_NARRATIVE_SENTINEL';
  return id;
 });
}
const cases=(s,ids)=>ids.map(id=>s.people[id].policeCall);
const expectedCount=(v,n)=>assert.deepEqual(v,{lower:n,upper:n+4});
const arrayStorage=f=>f.sql.prepare('SELECT kind,entity_id,revision,body FROM society_entities ORDER BY kind,entity_id').all();

test('the exact legal desk advances five reports through review, assignment, travel, arrival and closure',async t=>{
 const f=fixture(t),s=f.s,city=0,ids=callers(s,city,5),staff=officers(s,city,5);
 callers(s,1,5); // second, real authored jurisdiction
 const qs=cases(s,ids),run=(op,point)=>staff.forEach((id,i)=>legal(s,id,op,point,city,qs[i].number));
 const assertStage=async stage=>{
  f.save();
  const r=await f.read(0);
  assert.equal(r.ok,true,JSON.stringify(r));assert.deepEqual(r.reports.countBand,count5);
  assert.deepEqual(r.reports.progress[stage],count5);
  assert.deepEqual(Object.values(r.reports.progress).filter(Boolean),[count5]);
  return r;
 };
 await assertStage('awaitingReview');
 s.now=base+20000;run('reviewCall',station(city));await assertStage('underReview');
 s.now=base+MIN;run('dispatchCall',station(city));await assertStage('dispatchAssigned');
 s.now=base+3*MIN;run('departCall',street(city));await assertStage('departed');
 s.now=base+6*MIN;run('arriveCall',street(city));
 const onScene=await assertStage('arrived');
 assert.deepEqual(onScene.reports.response.arrivalsSampleBand,count5);
 assert.deepEqual(onScene.reports.response.medianCallToArrival,{lowerGameMinutes:5,upperExclusiveGameMinutes:10});
 assert.deepEqual(onScene.reports.response.medianDispatchToArrival,{lowerGameMinutes:5,upperExclusiveGameMinutes:10});
 s.now=base+7*MIN;run('resolveCall',street(city));await assertStage('fieldCompleted');
 // Closed historical state is still a result at the same snapshot, not a
 // claim that the resolving officer remains at the scene.
 s.now=base+45*MIN;await assertStage('fieldCompleted');
 const other=await f.read(1),nation=await f.read(null);
 assert.deepEqual(other.reports.progress.awaitingReview,count5);assert.equal(other.reports.response.medianCallToArrival,null);
 expectedCount(nation.reports.countBand,10);
 assert.deepEqual(nation.satisfaction,unknown);assert.equal(nation.attendance.status,'unknown');assert.equal(nation.judiciary.status,'unknown');
});

test('case release and stale or changed officer proof do not count as arrivals or completed work',async t=>{
 const f=fixture(t),s=f.s,ids=callers(s,0,5),staff=officers(s,0,5),qs=cases(s,ids);
 s.now+=5000;staff.forEach((p,i)=>legal(s,p,'reviewCall',station(0),0,qs[i].number));
 s.now+=MIN;staff.forEach((p,i)=>legal(s,p,'dispatchCall',station(0),0,qs[i].number));
 s.now+=MIN;staff.forEach((p,i)=>legal(s,p,'releaseCall',street(0),0,qs[i].number));
 f.save();
 let r=await f.read(0);
 assert.equal(r.ok,true);assert.deepEqual(r.reports.progress.needsReassignment,count5);assert.equal(r.reports.progress.fieldCompleted,null);
 for(let i=0;i<staff.length;i++){
  const p=s.people[staff[i]],d=qs[i].dispatch;
  delete d.interruptedAt;
  p.work.policeDispatch={caller:ids[i],number:qs[i].number,at:d.dispatchAt};
  p.generation++; // detached assignment from an earlier incarnation
 }
 f.save();
 r=await f.read(0);assert.deepEqual(r.reports.progress.needsReassignment,count5);assert.equal(r.reports.response.arrivalsSampleBand,null);
 for(let i=0;i<staff.length;i++){const p=s.people[staff[i]];p.generation--}
 s.now=qs[0].dispatch.until+1;
 f.save();r=await f.read(0);
 assert.deepEqual(r.reports.progress.needsReassignment,count5);assert.equal(r.reports.progress.arrived,null);
});

test('desk-only review is not police deployment; stale engagement returns to waiting',async t=>{
 const f=fixture(t),s=f.s,ids=callers(s,0,5),staff=officers(s,0,5),qs=cases(s,ids);
 s.now+=20000;staff.forEach((p,i)=>legal(s,p,'reviewCall',station(0),0,qs[i].number));
 s.now+=MIN;staff.forEach((p,i)=>legal(s,p,'finishCallReview',station(0),0,qs[i].number));
 f.save();
 let r=await f.read(0);assert.deepEqual(r.reports.progress.deskReviewCompleted,count5);
 assert.equal(r.reports.progress.fieldCompleted,null);assert.equal(r.reports.response.arrivalsSampleBand,null);
 for(const q of qs)delete q.review.finishedAt;
 s.now=qs[0].review.until+1;
 f.save();r=await f.read(0);
 assert.deepEqual(r.reports.progress.awaitingReview,count5);assert.equal(r.reports.progress.underReview,null);
});

test('cohorts under five and their timing are suppressed, without leaking identities, private receipts, or locations',async t=>{
 const f=fixture(t),s=f.s,ids=callers(s,0,4),staff=officers(s,0,4),qs=cases(s,ids);
 s.now+=15000;staff.forEach((p,i)=>legal(s,p,'reviewCall',station(0),0,qs[i].number));
 s.now+=MIN;staff.forEach((p,i)=>legal(s,p,'dispatchCall',station(0),0,qs[i].number));
 s.now+=MIN;staff.forEach((p,i)=>legal(s,p,'departCall',street(0),0,qs[i].number));
 s.now+=MIN;staff.forEach((p,i)=>legal(s,p,'arriveCall',street(0),0,qs[i].number));
 for(const q of qs){
  q.dispatch.departure.privateReceipt='PRIVATE_POSITION_SENTINEL';
  q.dispatchHistory=[{actor:'private-only-history',returnReceipt:'PRIVATE_HISTORY_SENTINEL'}];
 }
 f.save();const before=arrayStorage(f),receipts=f.sql.prepare('SELECT * FROM society_receipts').all(),changes=f.sql.prepare('SELECT total_changes() n').get().n;
 const output=await f.read(0);assert.equal(output.ok,true,JSON.stringify(output));assert.equal(f.reads(),1);
 assert.equal(output.reports.countBand,null);assert.ok(Object.values(output.reports.progress).every(n=>n===null));
 assert.equal(output.reports.response.arrivalsSampleBand,null);assert.equal(output.reports.response.medianCallToArrival,null);
 assert.equal(output.reports.response.medianDispatchToArrival,null);
 const content=JSON.stringify(output);
 for(const forbidden of [...ids,...staff,'PRIVATE_','privatePoliceService','private-only-history','returnReceipt','dispatchHistory','subjectScope','actorScope','"room"','"x"','"y"','"number"','"cid"','"generation"','"location"','"caseStage"'])
  assert.ok(!content.includes(forbidden),forbidden);
 assert.doesNotMatch(f.statement(),/privatePoliceService|policeTrace|policeReturn|receipt(?!s)|dispatchHistory|departure/i);
 assert.deepEqual(arrayStorage(f),before);assert.deepEqual(f.sql.prepare('SELECT * FROM society_receipts').all(),receipts);
 assert.equal(f.sql.prepare('SELECT total_changes() n').get().n,changes);
});

test('wrong generations, unverifiable location, and duplicated call numbers are not credited',async t=>{
 const f=fixture(t),s=f.s,ids=callers(s,0,8),other=callers(s,1,5),qs=cases(s,ids);
 s.people[ids[0]].generation=2;
 qs[1].location.x=12;qs[1].location.y=-1000000;
 qs[2].at=s.now+1; // future
 s.people[other[0]].policeCall.number=qs[3].number; // excludes both jurisdictions
 f.save();
 const r=await f.read(0),o=await f.read(1);
 assert.equal(r.ok,true);assert.equal(r.reports.progress.awaitingReview,null);
 assert.equal(r.source.recordsWithUnverifiedIdentityOrJurisdictionExcluded,true);
 assert.equal(o.reports.countBand,null);
});

test('malformed progress does not turn an observation into a verified outcome',async t=>{
 const f=fixture(t),s=f.s,ids=callers(s,0,5),qs=cases(s,ids);
 for(const q of qs){
  q.dispatch={actor:'synthetic',actorScope:[1,null],dispatchAt:q.at,until:q.at+30*MIN,
   departedAt:q.at+10,arrivedAt:q.at+5,resolvedAt:q.at};
 }
 s.now+=MIN;f.save();
 const r=await f.read(0);
 assert.equal(r.ok,true);assert.deepEqual(r.reports.progress.unverifiedProgress,count5);
 assert.equal(r.reports.progress.fieldCompleted,null);assert.equal(r.reports.response.arrivalsSampleBand,null);
});

test('unauthorized caller and custom granular filters never enter the data source',async t=>{
 const f=fixture(t);
 assert.deepEqual(await read(f.db,{city:null},Symbol('verified government aggregate reader only')),{ok:false,code:'forbidden'});
 for(const selection of [null,[],{},0,{city:'0'},{city:-1},{city:63},{city:0,kind:'help'},{city:0,since:0},{city:0,actor:'x'},Object.create({city:null}),{get city(){throw Error('accessor must not be invoked')}}]){
  assert.deepEqual(await read(f.db,selection,A),{ok:false,code:'invalid-area'});
 }
 assert.equal(f.reads(),0);
});

test('an imported revision-zero character with the original null CID stays in its verified scope',async t=>{
 const f=fixture(t),ids=callers(f.s,0,5);f.save();
 f.sql.prepare("UPDATE society_entities SET revision=0 WHERE kind='people' AND entity_id=?").run(ids[0]);
 const result=await f.read(0);
 assert.equal(result.ok,true);
 assert.deepEqual(result.reports.progress.awaitingReview,count5);
});

test('no or inconsistent formal snapshot fails closed instead of showing a zero rate',async t=>{
 const f=fixture(t);f.save();
 f.sql.prepare('DELETE FROM society_receipts').run();
 assert.deepEqual(await f.read(0),{ok:false,code:'formal-world-unverified'});
 f.sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','not-authorized',2,0,epoch);
 assert.deepEqual(await f.read(0),{ok:false,code:'formal-world-unverified'});
 f.sql.prepare('UPDATE society_receipts SET command=?').run('initial-national-world');
 f.sql.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:1,now:base}));
 assert.deepEqual(await f.read(0),{ok:false,code:'formal-world-unverified'});
 f.sql.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:2,now:base}));
 f.sql.prepare("INSERT INTO society_entities VALUES('people','uncommitted',999,'{}')").run();
 assert.deepEqual(await f.read(0),{ok:false,code:'source-incoherent'});
 assert.deepEqual(await read({prepare(){throw Error('sensitive database error')}},{city:0},A),{ok:false,code:'source-unavailable'});
});

test('bounded reads never present a truncated player source as complete or scan unrelated NPC entity rows',async t=>{
 const f=fixture(t),s=f.s;
 for(let i=0;i<513;i++)s.people['fixture-person-'+i]={generation:1};
 for(let i=0;i<1000;i++)s.npcs.push({name:'unrelated'});
 f.save();
 assert.deepEqual(await f.read(null),{ok:false,code:'source-too-dense'});
 assert.equal(f.reads(),1);
 const plan=f.sql.prepare('EXPLAIN QUERY PLAN '+f.statement()).all().map(p=>p.detail);
 assert.ok(plan.some(p=>p.includes('SEARCH s USING INDEX')&&p.includes('(kind=?)')),plan.join('; '));
 assert.ok(!plan.some(p=>p==='SCAN s'),plan.join('; '));
});
