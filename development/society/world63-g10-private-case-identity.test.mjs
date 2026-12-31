import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,view} from './model.mjs';
import {observeCase} from './statutes.mjs';
import {guest,sandbox} from './preview.mjs';
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readState,writeState} from './storage.mjs';
import {privateCaseIdentityAuthority as authority,preparePrivateVisualCaseIdentity as prepare,readPrivateVisualCaseIdentity as read}
 from './world63-g10-private-case-identity.mjs';

const now=1700000000000,spot={room:'street',x:10000,y:300,alias:'fixture-witness'};
const existing={receipt:{status:'fixture-preserved',value:17}};
const setup=async env=>{
 const [subject,witness]=await Promise.all([guest(env.db),guest(env.db)]);
 const s=create(now);
 for(const p of [subject,witness])act(s,p.id,{type:'shop',firm:6,price:18});
 Object.assign(s.people[subject.id],{cid:'fixture-subject-cid',generation:2,privatePoliceService:structuredClone(existing)});
 const number=observeCase(s,subject.id,{...spot,alias:'fixture-other'},'redLight','合成交通事件');
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 return {subject,witness,number};
};
async function transition(env,{subject,witness,number}){
 const request='fixture-new-case-1',command={type:'legal',op:'report',number,request};
 const signed=new Request('https://fictional-case.invalid/api/world/world63/society',{
  method:'POST',headers:{Origin:'https://fictional-case.invalid','Content-Type':'application/json',Cookie:'__Host-xile_session='+witness.token},body:JSON.stringify(command)});
 const actor=await authorizeWorld63(signed,env);
 assert.equal(actor,witness.id);
 const row=await readState(env.XILE_DB),s=row.state;
 const before=structuredClone(s.people[subject.id]),priorEvent=structuredClone(s.legalEvents.find(e=>e.number===number));
 act(s,actor,command,null,spot);
 const after=s.people[subject.id],acceptedEvent=s.legalEvents.find(e=>e.number===number);
 assert.equal(after.armory.case.stage,'dispatch');
 const receipt={newlyAccepted:true,actor,request,command,version:row.version+1,delta:0};
 const context={worldKey:'fixture-world-epoch',subjectUid:subject.id,cid:before.cid,generation:before.generation,
  before,after,priorEvent,acceptedEvent,priorVersion:row.version,receipt};
 return {s,row,context,receipt};
}

test('actual authorized synthetic subject, accepted rule transition and existing native CAS/receipt commit keep one private ID',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:50,paused:false})}});
 const ids=await setup(env),{s,row,context,receipt}=await transition(env,ids);
 const a=await prepare(context,authority),again=await prepare(context,authority);
 assert.equal(a.status,'prepared');assert.deepEqual(a,again);
 assert.deepEqual(a.privatePoliceService.receipt,existing.receipt);
 assert.deepEqual(context.after.privatePoliceService,existing);
 const id=a.privatePoliceService.visualCaseIdentity.eventId;
 // Identical batch shape and real original triggers; no new tables, ledger
 // or action endpoint. This is an isolated candidate, not a live wrapper.
 context.after.privatePoliceService=a.privatePoliceService;
 const post=()=>env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(receipt.actor,receipt.request,JSON.stringify(receipt.command),0,receipt.version,now);
 await env.XILE_DB.batch([post(),...writeState(env.XILE_DB,s,receipt.version,row.previous)]);
 const committed=await readState(env.XILE_DB);
 const p=committed.state.people[ids.subject.id];
 assert.equal(committed.version,2);
 assert.equal(read(p,context,authority).eventId,id);
 assert.ok(!JSON.stringify(view(committed.state,ids.subject.id,[1])).includes(id));
 assert.ok(!JSON.stringify(view(committed.state,ids.witness.id,[1])).includes(id));
 const count=()=>env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(receipt.actor).n;
 assert.equal(count(),1);
 const beforeReplay=JSON.stringify(p);
 assert.throws(()=>env.XILE_DB.batch([post(),...writeState(env.XILE_DB,s,receipt.version,row.previous)]),/society_conflict|UNIQUE/);
 const replay=await prepare({...context,before:p,after:p,receipt:{...receipt,newlyAccepted:false}},authority);
 assert.equal(replay.status,'unknown');
 assert.equal(count(),1);
 assert.equal(JSON.stringify((await readState(env.XILE_DB)).state.people[ids.subject.id]),beforeReplay);
});

test('no ID for old/unproven case, absent authority, malformed old private container or conflicting identity',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:50,paused:false})}});
 const ids=await setup(env),{context}=await transition(env,ids);
 const deny=async x=>assert.equal((await prepare(x,authority)).status,'unknown');
 assert.equal((await prepare(context,null)).status,'unknown');
 for(const invalid of [
  {...context,priorEvent:null},{...context,acceptedEvent:null},
  {...context,before:{...context.before,armory:context.after.armory}},
  {...context,after:{...context.after,generation:3}},
  {...context,receipt:{...context.receipt,version:99}},
  {...context,receipt:{...context.receipt,newlyAccepted:false}},
  {...context,before:{...context.before,privatePoliceService:false}},
  {...context,after:{...context.after,privatePoliceService:{visualCaseIdentity:'reserved'}}}
 ])await deny(invalid);
 const answer=await prepare(context,authority);
 const p={...context.after,privatePoliceService:answer.privatePoliceService};
 assert.equal(read(p,context,authority).status,'known');
 for(const x of [{...context,generation:3},{...context,cid:'other'},{...context,worldKey:'other'}])
  assert.equal(read(p,x,authority).status,'unknown');
 const rotated={...p,armory:{...p.armory,case:{...p.armory.case,offences:[]}}};
 assert.equal(read(rotated,context,authority).status,'unknown');
});

test('the same authoritative inputs agree; distinct real source event/character transactions cannot share a private number',async t=>{
 const one=sandbox(),two=sandbox();t.after(()=>{one.db.close();two.db.close()});
 for(const env of [one,two])Object.assign(env,{SOCIETY:'enabled',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:50,paused:false})}});
 const ids=await setup(one),a=(await transition(one,ids)).context,b=(await transition(two,await setup(two))).context;
 const identity=async ctx=>(await prepare(ctx,authority)).privatePoliceService?.visualCaseIdentity?.eventId;
 const av=await identity(a),bv=await identity(b);
 assert.ok(av);assert.ok(bv);assert.notEqual(av,bv);
 assert.equal(await identity(a),av);
 assert.notEqual(await identity({...a,worldKey:'fixture-other-epoch'}),av);
 // A separate real observation in the same untouched synthetic role/base
 // produces a separate authorized command transition, not a reused slot.
 const row=await readState(one.XILE_DB),number=observeCase(row.state,ids.subject.id,{...spot,alias:'another-fixture'},'redLight','另一合成交通事件');
 await one.XILE_DB.batch(writeState(one.XILE_DB,row.state,1,row.previous));
 const other=(await transition(one,{...ids,number})).context;
 assert.equal(other.subjectUid,a.subjectUid);assert.equal(other.cid,a.cid);
 assert.notEqual(await identity(other),av);
});
