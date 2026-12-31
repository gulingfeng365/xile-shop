// Native closed integration candidate. Existing current legal selectors and
// original accepted reducer are evaluated exactly; only geometry is a synthetic
// station dependency here, not claimed as actual current map or official QA.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readState,writeState} from './storage.mjs';
import {createPoliceReturnV2,policeReturnV2Authority as A,policeReturnV2Enabled} from './world63-g10-police-return-v2.mjs';
const src=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const legal=src('./legal.mjs');
const legalStart=legal.indexOf('// A call is not evidence of an offence.'),legalEnd=legal.indexOf('// Presence scopes visible scene notices;');
const help=legal.split('\n').find(l=>l.startsWith('const helpKinds='));
const jobs=src('../../site/city2d-jobs.js'),shiftMs=Number(jobs.match(/export const shiftMs=(\d+)\*3600000;/)[1])*3600000;
const station={room:'district-0-1:1',door:{x:100,y:120},landing:{x:420,y:490}};
const address=(city,sector)=>({i:0,j:0,id:'district-'+city+'-'+sector});
const inCustody=c=>['custody','criminalHold','sentence'].includes(c?.stage);
const gates=new Function('national','column','row','coreI','coreJ','areaAt','urbanFootprint','inCustody','shiftMs','address',
 legal.slice(legalStart,legalEnd).replace(/^export /gm,'')+'\n'+help+'\nreturn {policeEmployee,fieldFor,sameIdentity,handleField,handleReview}')(
 true,()=>0,()=>0,0,0,()=>null,()=>null,inCustody,shiftMs,address);
const walk=src('./world63-public-safety-return-walk.mjs');
const motionClockStart=walk.indexOf('export function motionClock('),motionClockEnd=walk.indexOf('export function onReturnStreet(');
const motion=new Function('dualPhaseV1','natural',walk.slice(motionClockStart,motionClockEnd).replace(/^export /gm,'')+'\nreturn {motionClock,sameDispatch}')(
 'world63-dual-phase-v1',n=>Number.isSafeInteger(n)&&n>=0);
const original=src('./world63-public-safety-return.mjs').replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
const legacy=new Function('motionClock','sameDispatch','policeStation','onReturnStreet',original+
 '\nreturn {beginPoliceReturn,returningOnFoot,acceptPoliceReturn,guardedReturnPulse,policeReturnView}')(
 motion.motionClock,motion.sameDispatch,city=>city===0?station:null,(_r,p)=>p.room==='street');
const v2=createPoliceReturnV2({...gates,legacy});
const base=1700000000000,worldKey='synthetic-world',id='fixture-officer',caller='fixture-caller',second='fixture-caller-2',peer='fixture-peer',cid='fixture-officer-cid';
const privateSibling={receipt:{status:'kept',value:17},visualCaseIdentity:{privateEvent:'fixture-private-event'},legacy:{number:100}};
const initialClock={worldMs:base,motionMs:2000,revision:2,protocol:'world63-dual-phase-v1',paused:false},settleClock={...initialClock,worldMs:base+300,motionMs:2700};
const command={type:'legal',op:'resolveCall',number:7,request:'fixture-resolve-0007'};
const pulse={type:'pulse',request:'fixture-return-0007'};
const resolveSpot={room:'street',x:200,y:120};
const wall=1800000000000;
const chk=(ok,msg)=>{if(!ok)throw Error(msg??'old legal refused')};
function initial(){
 const people={
  [id]:{cid,generation:2,firm:1,role:2,work:{elapsed:500,last:base-100,offSite:false,done:false,policeDispatch:{caller,number:7,at:base-800}},privatePoliceService:structuredClone(privateSibling)},
  [caller]:{cid:'fixture-caller-cid',generation:1,policeCall:{number:7,at:base-1000,kind:'help',subjectScope:[1,'fixture-caller-cid'],location:resolveSpot,
   dispatch:{actor:id,actorScope:[2,cid],dispatchAt:base-800,until:base-800+1800000,departedAt:base-600,arrivedAt:base-200,departure:{x:100,y:120,motionMs:1000,revision:2}}}},
  [peer]:{cid:'fixture-peer-cid',generation:2,firm:1,role:1,work:{elapsed:500,last:base-100,done:false,offSite:false}},
  [second]:{cid:'fixture-second-cid',generation:1,policeCall:{number:9,at:base-200,kind:'help',subjectScope:[1,'fixture-second-cid'],location:{room:'street',x:150,y:120},
   review:{actor:id,actorScope:[2,cid],at:base-100,until:base-100+180000}}}
 };
 return {now:base,format:2,tick:3,people,firms:[{}, {sector:1,city:0,owner:null,open:true,staff:[id,peer]}],npcs:[],cases:[],projects:[]};
}
const args=(s,extra={})=>({s,id,worldKey,command,clock:{...initialClock},spot:{...resolveSpot},...extra});
function open(s,apply=true){
 const in1=args(s),cap=v2.capture(in1,A);assert.ok(cap.ok);
 if(apply)gates.handleField(s,id,command,resolveSpot,chk,true,initialClock);
 const out=v2.afterResolve({...in1,token:cap.token},A);
 if(apply){assert.ok(out.ok,JSON.stringify(out));s.people[id].work.policeReturn=out.anchor}
 return {out,cap,in1};
}
function sample(s,extra={}){
 const r=s.people[id].work.policeReturn;
 const t={number:r.number,resolvedAt:r.resolvedAt,start:r.motionMs,revision:r.revision,seen:wall,
  room:station.room,x:420,y:490,worldMs:base+250,motionMs:2600,samples:2,units:22,enteredAt:base+200,streetMs:400,...extra};
 return {room:t.room,x:t.x,y:t.y,seen:t.seen,vehicle:0,policeTrace:JSON.stringify(t)};
}
const finish=(s,spot=sample(s),extra={})=>({s,id,worldKey,command:pulse,clock:{...settleClock},spot,realNow:wall+100,...extra});
function dbFixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);');
 db.exec(src('../../database/migrations/city2d-society.sql'));
 for(const key of [id,caller,peer,second]){db.prepare('INSERT INTO users VALUES(?)').run(key);db.prepare('INSERT INTO bank_accounts VALUES(?,1000,0)').run(key)}
 const D={prepare(sql){const stmt=db.prepare(sql);return {bind(...a){return{first:()=>stmt.get(...a),all:()=>({results:stmt.all(...a)}),run:()=>stmt.run(...a)}},first:()=>stmt.get(),all:()=>({results:stmt.all()})}}};
 const batch=(all)=>{db.exec('BEGIN IMMEDIATE');try{for(const x of all)x.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}};
 const record=(cmd,version,now)=>D.prepare('INSERT INTO society_receipts VALUES(?,?,?,0,?,?)').bind(id,cmd.request,JSON.stringify(cmd),version,now);
 const presence=o=>{db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'fixture-alias',o.room,o.x,o.y,o.vehicle,o.seen);
  db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(id,JSON.stringify({policeTrace:JSON.parse(o.policeTrace)}));};
 return {db,D,batch,record,presence};
}
async function setup(t){
 const f=dbFixture(t),s=initial();f.batch(writeState(f.D,s,1));const row=await readState(f.D);
 open(row.state);
 f.batch([f.record(command,2,base),...writeState(f.D,row.state,2,row.previous)]);
 const ready=await readState(f.D);ready.state.now=base+300;
 return {...f,row:ready,s:ready.state};
}
test('default closed, existing actual role/field gate and accepted original resolution are required; no synthetic case or duplicate capture',()=>{
 assert.equal(policeReturnV2Enabled,false);
 const s=initial();assert.equal(v2.capture(args(s),undefined).ok,false);
 assert.equal(open(s,false).out.ok,false);
 const valid=initial(),{out,cap,in1}=open(valid);
 assert.equal(out.anchor.number,7);assert.equal(out.anchor.contract,'world63-police-return-v2');
 assert.deepEqual(out.anchor.scope,[2,cid]);assert.equal(valid.people[caller].policeCall.dispatch.resolvedAt,base);
 assert.equal(Object.hasOwn(valid.people[id].work,'policeDispatch'),false);
 assert.equal(v2.afterResolve({...in1,token:cap.token},A).ok,false);
 for(const edit of [s=>{s.people[id].generation=3},s=>{s.people[id].cid='other'},s=>{s.people[id].role=5},
  s=>{s.people[id].work.last=base-700000},s=>{s.people[id].suspended=true},s=>{s.firms[1].staff=[]},
  s=>{s.people[id].work.policeDispatch.number=99},s=>{s.people[caller].generation=2},s=>{s.people[id].cid=null}]){
  const a=initial();edit(a);assert.equal(v2.capture(args(a),A).ok,false);
 }
});
test('native current society_guard/writeState: original zero-delta resolution, exact return proof once, refresh receipt, private sibling data and bank unchanged',async t=>{
 const f=await setup(t),initialPrivate=structuredClone(f.s.people[id].privatePoliceService);
 const o=sample(f.s);f.presence(o);
 const oldCopy=structuredClone(f.s.people[id]);legacy.acceptPoliceReturn(oldCopy,0,f.s.now,o,settleClock,pulse.request,gates.sameIdentity);
 assert.equal(oldCopy.privatePoliceService.number,7);assert.equal(oldCopy.privatePoliceService.visualCaseIdentity,undefined);
 const got=v2.prepareCompletion(finish(f.s,o),A);assert.equal(got.ok,true,JSON.stringify(got));
 assert.deepEqual(f.s.people[id].privatePoliceService,privateSibling);
 assert.deepEqual(Object.fromEntries(Object.entries(got.nextPrivate).filter(([k])=>k!=='lastReturnV2')),initialPrivate);
 const pending=await v2.view(f.D,{s:f.s,id,worldKey,version:2},A);assert.deepEqual(pending.returnAssignment,{number:7,city:0,resolvedAt:base,stage:'returning'});
 const guard=v2.guardedPulse(f.D,{...finish(f.s,o),token:got.token,version:3},A);assert.ok(guard);
 assert.equal(v2.guardedPulse(f.D,{...finish(f.s,o),token:got.token,version:3},A),null);
 delete f.s.people[id].work.policeReturn;f.s.people[id].privatePoliceService=got.nextPrivate;
 f.batch([guard,...writeState(f.D,f.s,3,f.row.previous)]);
 const restored=await readState(f.D);assert.equal(restored.version,3);
 assert.deepEqual(restored.state.people[id].privatePoliceService.visualCaseIdentity,privateSibling.visualCaseIdentity);
 assert.deepEqual(restored.state.people[id].privatePoliceService.receipt,privateSibling.receipt);
 const view=await v2.view(f.D,{s:restored.state,id,worldKey,version:3},A);
 assert.equal(view.returnReceipt.stage,'returned');assert.equal(view.returnReceipt.floor,1);assert.equal(view.returnReceipt.payable,false);
 assert.equal(view.returnReceipt.number,7);assert.equal(view.returnReceipt.streetSamples,2);
 assert.doesNotMatch(JSON.stringify(view),/fixture-|privateEvent|scope|resolution|proof|policeTrace|motionMs|privatePoliceService/);
 assert.deepEqual(await v2.view(f.D,{s:restored.state,id:peer,worldKey,version:3},A),{});
 assert.deepEqual(await v2.view(f.D,{s:restored.state,id,worldKey:'other-world',version:3},A),{});
 assert.equal(v2.prepareCompletion(finish(restored.state,o),A).ok,false);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n,2);
 assert.equal(f.db.prepare('SELECT sum(delta) n FROM society_receipts WHERE actor=?').get(id).n,0);
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1000);
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE kind='people' AND entity_id=?").run(id);
 assert.deepEqual(await v2.view(f.D,{s:restored.state,id,worldKey,version:3},A),{});
});
test('stale presence, wrong shift/role/world/clock/identity, wrong station or in-progress other dispatch never creates return',async t=>{
 const f=await setup(t),spot=sample(f.s);
 for(const edit of [s=>{s.people[id].generation=3},s=>{s.people[id].cid='other'},s=>{s.people[id].role=3},
  s=>{s.people[id].work={elapsed:0,last:s.now,done:false}},s=>{s.people[id].work.elapsed=0},
  s=>{s.people[id].incident=true},s=>{s.firms[1].staff=[]},s=>{s.people[id].work.policeDispatch={number:9}}]){
  const s=structuredClone(f.s);edit(s);assert.equal(v2.prepareCompletion(finish(s,spot),A).ok,false);
 }
 for(const change of [{worldKey:'new-world'},{clock:{...settleClock,paused:true}},{clock:{...settleClock,revision:3}},{realNow:wall+6000},
  {spot:sample(f.s,{room:'district-1-1:1'})},{spot:sample(f.s,{samples:1})},{spot:sample(f.s,{units:2})},
  {spot:sample(f.s,{start:1900})},{spot:{...spot,vehicle:1}}]){
  assert.equal(v2.prepareCompletion(finish(f.s,spot,change),A).ok,false);
 }
 const street=sample(f.s,{room:'street',x:150,y:120,enteredAt:undefined,streetMs:undefined});
 assert.equal(v2.attendance(finish(f.s,street),A),true);
 assert.equal(v2.attendance(finish(f.s,street,{realNow:wall+6000}),A),false);
 assert.equal(v2.attendance(finish(f.s,street,{clock:{...settleClock,revision:3}}),A),false);
});
test('actual native CAS rejects changed presence, role/body or missing resolution receipt before writing; no new receipt or wallet changes',async t=>{
 const f=await setup(t),o=sample(f.s);f.presence(o);const got=v2.prepareCompletion(finish(f.s,o),A);assert.ok(got.ok);
 const guard=v2.guardedPulse(f.D,{...finish(f.s,o),token:got.token,version:3},A);assert.ok(guard);
 const old=JSON.stringify(f.s.people[id].work.policeReturn),before=f.db.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get('people',id).body;
 f.db.prepare('UPDATE society_presence SET seen=? WHERE actor=?').run(wall+10,id);
 assert.throws(()=>f.batch([guard,...writeState(f.D,f.s,3,f.row.previous)]),/society_conflict/);
 assert.equal(f.db.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get('people',id).body,before);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 f.presence(o);
 const second=v2.prepareCompletion(finish(f.s,o),A);assert.ok(second.ok);
 const secondGuard=v2.guardedPulse(f.D,{...finish(f.s,o),token:second.token,version:3},A);
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE kind='people' AND entity_id=?").run(id);
 assert.throws(()=>f.batch([secondGuard,...writeState(f.D,f.s,3,f.row.previous)]),/society_conflict/);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 assert.equal(JSON.parse(f.db.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get('people',id).body).generation,3);
 // In this synthetic fixture return the stored role to the original state,
 // then remove the original resolution receipt to test that specific fence.
 f.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(before,id);
 const third=v2.prepareCompletion(finish(f.s,o),A);assert.ok(third.ok);
 const thirdGuard=v2.guardedPulse(f.D,{...finish(f.s,o),token:third.token,version:3},A);
 f.db.prepare('DELETE FROM society_receipts WHERE actor=? AND request_id=?').run(id,command.request);
 assert.throws(()=>f.batch([thirdGuard,...writeState(f.D,f.s,3,f.row.previous)]),/society_conflict/);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts').get().n,0);
 assert.equal(f.db.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get('people',id).body,before);
 assert.equal(JSON.stringify(f.s.people[id].work.policeReturn),old);
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1000);
});
test('only existing newly accepted original case dispatch supersedes pending return; no new person, case, money or permission',()=>{
 const s=initial();open(s);s.now=base+300;
 const next={type:'legal',op:'dispatchCall',number:9,request:'fixture-next-dispatch'};
 assert.equal(v2.supersedeAfterDispatch(args(s,{command:next}),A).ok,false);
 const before=Object.keys(s.people).length;
 gates.handleReview(s,id,next,{room:station.room,x:420,y:490},chk,true);
 const result=v2.supersedeAfterDispatch(args(s,{command:next}),A);
 assert.ok(result.ok,JSON.stringify(result));
 assert.equal(result.removePoliceReturn,true);
 delete s.people[id].work.policeReturn;
 assert.equal(s.people[id].work.policeDispatch.number,9);
 assert.equal(s.people[second].policeCall.dispatch.actor,id);
 assert.equal(s.people[caller].policeCall.dispatch.resolvedAt,base);
 assert.equal(Object.keys(s.people).length,before);
 assert.deepEqual(s.people[id].privatePoliceService,privateSibling);
});
