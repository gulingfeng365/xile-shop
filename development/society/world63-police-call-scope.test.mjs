// Scope-confined gameplay contract: synthetic roles and in-memory SQLite only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {address} from '../../site/city2d-jobs.js';
import {coreX,coreY,national} from '../../site/city2d-grid.js';
import {caseDesk,legalAction} from './legal.mjs';

const now=1700000000000,street={room:'street',x:coreX+20,y:coreY+20};
const station=city=>({room:address(city,1).id+':1',x:150,y:220});
const role=(cid=null,generation=1)=>({cid,generation});
const requireRule=(pass,message)=>{if(!pass)throw new Error(message)};

function fixture(t){
 assert.equal(national,true,'run with CITY_NATIONAL=1');
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE society_presence(actor TEXT PRIMARY KEY, room TEXT, x INTEGER, y INTEGER, alias TEXT, vehicle INTEGER, seen INTEGER)');
 const put=db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,0,?)');
 const reader={prepare(sql){const stmt=db.prepare(sql);return {bind(...v){return {first:async()=>stmt.get(...v)??null}}}}};
 const people={reporter:role('subject-one',4),bystander:role('visitor',1),officer:role('officer-one',2),
  teammate:role('officer-two',1),otherCity:role('outside-office',1)};
 const firms=[];
 for(const [city,staff] of [[0,['officer','teammate']],[1,['otherCity']]]){
  firms[city*12+1]={city,sector:1,owner:null,open:true,staff};
  for(const id of staff){
   Object.assign(people[id],{firm:city*12+1,role:0,work:{offSite:false,elapsed:100,last:now}});
   const p=station(city);put.run(id,p.room,p.x,p.y,id,Date.now());
  }
 }
 const s={people,firms,now};
 return {s,people,presenceRows:()=>db.prepare('SELECT * FROM society_presence ORDER BY actor').all(),
  read:(id,formal=true)=>caseDesk(reader,s,id,{worldMs:s.now,paused:false},formal),
  act:(id,a,spot=street,formal=true)=>legalAction(s,id,people[id],a,spot,[],requireRule,()=>{},formal)};
}
const reviewOp=(op,call)=>({op,number:call.number});

test('the own-call view follows the exact current character and keeps normal public reads immutable',async t=>{
 const {s,people,read,act,presenceRows}=fixture(t);
 act('reporter',{op:'call',kind:'property'});
 const call=people.reporter.policeCall;
 assert.deepEqual(call.subjectScope,[4,'subject-one']);
 assert.ok(Number.isSafeInteger(call.number));
 const state=structuredClone(s),presence=presenceRows();
 // Explicit projection, not a spread of the private call or its location.
 assert.deepEqual((await read('reporter')).call,{at:now,reason:'财物纠纷',status:'awaiting-review',locationAttached:true});
 for(const id of ['bystander','not-a-player']){
  const output=await read(id);
  assert.ok(!Object.hasOwn(output,'call'));
  assert.ok(!Object.hasOwn(output,'reviewQueue'));
  assert.ok(!Object.hasOwn(output,'fieldAssignment'));
 }
 assert.deepEqual(s,state);assert.deepEqual(presenceRows(),presence);
 for(const next of [role('next-character',4),role('subject-one',5)]){
  Object.assign(people.reporter,next);
  assert.ok(!Object.hasOwn(await read('reporter'),'call'));
  assert.ok(!Object.hasOwn(await read('reporter',false),'call'));
  assert.deepEqual((await read('officer')).reviewQueue,[]);
  assert.throws(()=>act('officer',reviewOp('reviewCall',call),station(0)),/不存在或未归属本市/);
  assert.deepEqual(people.reporter.policeCall,state.people.reporter.policeCall);
 }
 Object.assign(people.reporter,role('subject-one',4));
 assert.equal((await read('reporter')).call.reason,'财物纠纷');
 assert.deepEqual(presenceRows(),presence);
});

test('an unbound original no-CID summary does not provide review or assignment authority',async t=>{
 const {people,read}=fixture(t);
 const legacy={number:77,at:now,kind:'hazard',location:street,review:{actor:'officer',at:now,until:now+180000}};
 people.legacy={policeCall:legacy};
 assert.deepEqual((await read('legacy')).call,{at:now,reason:'现场险情',status:'awaiting-review',locationAttached:true});
 assert.deepEqual((await read('officer')).reviewQueue,[]);
 for(const next of [role('registered',1),role(null,2)]){
  Object.assign(people.legacy,next);
  assert.ok(!Object.hasOwn(await read('legacy'),'call'));
 }
 Object.assign(people.legacy,role());
 for(const scope of [null,[1],[1,null,'malformed']]){
  people.legacy.policeCall={...legacy,subjectScope:scope};
  assert.ok(!Object.hasOwn(await read('legacy'),'call'));
 }
});

test('unlocated new calls bind the role without creating a dispatchable report; legacy own summary is limited',async t=>{
 const {s,people,read,act}=fixture(t);
 for(const [formal,id] of [[true,'reporter'],[false,'bystander']]){
  act(id,{op:'call',kind:'help'},null,formal);
  const call=people[id].policeCall;
  assert.deepEqual(call.subjectScope,[people[id].generation,people[id].cid]);
  assert.equal(call.location,null);assert.ok(!Object.hasOwn(call,'number'));
  assert.deepEqual((await read(id,formal)).call,{at:now,reason:'请求协助',status:'awaiting-review',locationAttached:false});
  assert.throws(()=>act(id,{op:'call',kind:'help'},null,formal),/稍后再拨/);
 }
 assert.equal(s.policeDeskSeq,undefined);
 assert.deepEqual((await read('officer')).reviewQueue,[]);

 const legacy={number:77,at:now,kind:'hazard',location:street};
 people.legacy={policeCall:legacy};
 assert.throws(()=>act('officer',reviewOp('reviewCall',legacy),station(0)),/不存在或未归属本市/);
 // A newly made valid call for the next role is independently scoped.
 Object.assign(people.bystander,role('visitor-next',2));
 act('bystander',{op:'call',kind:'help'},null,true);
 assert.deepEqual(people.bystander.policeCall.subjectScope,[2,'visitor-next']);
 assert.equal((await read('bystander')).call.status,'awaiting-review');
});

test('a confirmed duty reviewer sees only the queue projection and cannot transfer a review across roles',async t=>{
 const {s,people,read,act}=fixture(t);
 act('reporter',{op:'call',kind:'hazard'});
 const call=people.reporter.policeCall,op=reviewOp('reviewCall',call),entry={number:call.number,at:now,reason:'现场险情'};
 assert.deepEqual((await read('otherCity')).reviewQueue,[]);
 assert.deepEqual((await read('officer')).reviewQueue,[entry]);
 act('officer',op,station(0));
 assert.deepEqual(call.review.actorScope,[2,'officer-one']);
 assert.deepEqual((await read('officer')).reviewQueue,[{...entry,mine:true}]);
 assert.deepEqual((await read('teammate')).reviewQueue,[]);
 assert.equal((await read('reporter')).call.status,'review-assigned');
 assert.throws(()=>act('officer',op,station(0)),/已经有人接手/);
 assert.throws(()=>act('teammate',reviewOp('finishCallReview',call),station(0)),/只有仍在本市值班台的接手人员/);

 for(const next of [role('new-officer',2),role('officer-one',3)]){
  Object.assign(people.officer,next);
  assert.equal((await read('reporter')).call.status,'awaiting-review');
  assert.deepEqual((await read('officer')).reviewQueue,[entry]);
  assert.throws(()=>act('officer',reviewOp('finishCallReview',call),station(0)),/只有仍在本市值班台的接手人员/);
  assert.throws(()=>act('officer',reviewOp('dispatchCall',call),station(0)),/当前接手核实人员/);
  assert.ok(!Object.hasOwn(call.review,'finishedAt'));assert.ok(!Object.hasOwn(call,'dispatch'));
 }
 s.now++;
 act('officer',op,station(0));
 assert.deepEqual(call.review.actorScope,[3,'officer-one']);
 act('officer',reviewOp('finishCallReview',call),station(0));
 assert.deepEqual((await read('reporter')).call,{at:now,reason:'现场险情',status:'review-completed',locationAttached:true,completedAt:s.now});
 assert.throws(()=>act('officer',reviewOp('finishCallReview',call),station(0)),/已处理完成/);
});

test('unknown or expired review claims do not authorize work; a valid same-role dispatch still works',async t=>{
 const {s,people,read,act}=fixture(t);
 // Scoped first-generation player without a CID still has the regular flow.
 people.reporter=role();
 act('reporter',{op:'call',kind:'help'});
 const call=people.reporter.policeCall;
 assert.deepEqual(call.subjectScope,[1,null]);
 call.review={actor:'officer',at:now,until:now+180000};
 assert.equal((await read('reporter')).call.status,'awaiting-review');
 assert.throws(()=>act('officer',reviewOp('finishCallReview',call),station(0)),/只有仍在本市值班台的接手人员/);
 act('officer',reviewOp('reviewCall',call),station(0));
 s.now+=180000;
 assert.throws(()=>act('officer',reviewOp('dispatchCall',call),station(0)),/当前接手核实人员/);
 act('teammate',reviewOp('reviewCall',call),station(0));
 act('teammate',reviewOp('dispatchCall',call),station(0));
 assert.deepEqual(call.dispatch.actorScope,[1,'officer-two']);
 assert.equal((await read('reporter')).call.status,'dispatch-assigned');
 const assigned=(await read('teammate')).fieldAssignment;
 assert.deepEqual(assigned,{number:call.number,at:now,reason:'请求协助',stage:'assigned',city:0,x:street.x,y:street.y,dispatchAt:s.now});
 assert.ok(!Object.hasOwn(await read('officer'),'fieldAssignment'));
 assert.ok(!Object.hasOwn(await read('bystander'),'fieldAssignment'));
});
