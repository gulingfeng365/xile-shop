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

