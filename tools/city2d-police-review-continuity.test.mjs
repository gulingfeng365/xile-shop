import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act} from '../development/society/model.mjs';
import {legalAction} from '../development/society/legal.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {address} from '../site/city2d-jobs.js';

const base=1700000000000,scene={room:'street',x:7893670,y:8352920};
const report=kind=>({type:'legal',op:'call',kind,request:crypto.randomUUID()});
const workOp=(op,number)=>({type:'legal',op,number,request:crypto.randomUUID()});

test('late scoped review protects its original call past caller cooldown and releases at exact expiry',async t=>{
 const env=sandbox(),clock={worldMs:base,motionMs:1900,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 t.after(()=>env.db.close());
 const [caller,officer,other]=await Promise.all(Array.from({length:3},()=>guest(env.db)));
 const s=create(base);
 for(const [i,u] of [caller,officer,other].entries()){
  act(s,u.id,{type:'shop',firm:6,price:18});
  Object.assign(s.people[u.id],{generation:2,cid:'synthetic-review-continuity-'+i});
 }
 Object.assign(s.people[officer.id],{firm:1,role:0});s.firms[1].staff.push(officer.id);
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const owner=world63OwnerEntry({}),origin='https://police-review-continuity.invalid',path='/api/world/world63/society';
 const req=(u,body,trail='')=>owner.fetch(new Request(origin+path+trail,{
  method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
   Cookie:'__Host-xile_session='+u.token},...(body?{body:JSON.stringify(body)}:{})}),env);
 const call=async(u,body,trail='',status=200)=>{const r=await req(u,body,trail),data=await r.json();assert.equal(r.status,status,data.error??data.message??'unexpected HTTP status');return data};
 const desk=u=>call(u,null,'?feed=police');
 const lobby={room:address(0,1).id+':1',x:420,y:250};
 const to=worldOffset=>{clock.worldMs=base+worldOffset;clock.motionMs=1900+Math.floor(worldOffset/1.5)};
 const persist=async()=>{
  const q=await readState(env.XILE_DB);
  return {record:q.state.people[caller.id].policeCall,sequence:q.state.policeDeskSeq,version:q.version,
   receipts:env.db.prepare('SELECT count(*) n FROM society_receipts').get().n};
 };
 await call(officer,lobby,'/presence');await call(officer,{type:'start',request:crypto.randomUUID()});
 await call(caller,scene,'/presence');await call(caller,report('help'));
 const first=await persist(),number=first.record.number;
 to(120000);await call(officer,lobby,'/presence');
 await call(officer,workOp('reviewCall',number));
 const held=await persist();
 assert.equal(held.record.review.until,base+300000);
 assert.equal((await desk(caller)).call.status,'review-assigned');
 to(180000); // The initial caller cooldown has ended; this review is not expired.
 await call(caller,scene,'/presence');
 const result=await call(caller,report('property'),'',409);
 assert.match(result.error,/正在核实/);
 assert.deepEqual(await persist(),held,'denial never replaces the call or allocates a number/receipt');
 await call(officer,lobby,'/presence');
 const item=(await desk(officer)).reviewQueue[0];
 assert.deepEqual(item,{number,at:base,reason:'请求协助',mine:true});
 assert.equal((await desk(other)).call,undefined);
 to(300000); // Exactly the owner review expiry, not a grace period.
 await call(caller,scene,'/presence');
 await call(caller,report('property'));
 const next=await persist();
 assert.equal(next.record.number,number+1);
 assert.equal(next.record.review,undefined);
 assert.equal((await desk(caller)).call.reason,'财物纠纷');
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
 t.diagnostic('current CID and reviewed event survive 409, fresh call allocates exactly one next number after expiry');
});

test('completed, legacy unscoped, invalid or foreign-generation reviews cannot lock out a fresh call',()=>{
 const old={at:base,kind:'help',number:6,location:scene,status:'awaiting-review',subjectScope:[2,'caller-v2'],
  review:{actor:'officer',at:base+120000,until:base+300000,actorScope:[2,'officer-v2']}};
 for(const [label,change] of [
  ['completed initial review',s=>s.people.caller.policeCall.review.finishedAt=base+121000],
  ['completed field dispatch',s=>s.people.caller.policeCall.dispatch={resolvedAt:base+150000}],
  ['legacy review without ID proof',s=>delete s.people.caller.policeCall.review.actorScope],
  ['legacy unscoped report',s=>{delete s.people.caller.policeCall.subjectScope;delete s.people.caller.generation;delete s.people.caller.cid}],
  ['officer generation changed',s=>s.people.officer.generation++],
  ['confirmed end of shift',s=>s.people.officer.work.done=true],
  ['officer moved off-site',s=>s.people.officer.work.offSite=true],
  ['now a former caller role',s=>s.people.caller.generation++],
  ['wrong city, currently a different police employer',s=>s.people.officer.firm=13],
  ['self-review cannot claim a caller slot',s=>{const r=s.people.caller.policeCall.review;r.actor='caller';r.actorScope=[2,'caller-v2'];s.people.caller.firm=1;s.people.caller.role=0;s.people.caller.work={...s.people.officer.work};s.firms[1].staff.push('caller')}],
 ]){
  const s={now:base+181000,policeDeskSeq:6,firms:{1:{sector:1,city:0,open:true,staff:['officer']},13:{sector:1,city:1,open:true,staff:['officer']}},
   people:{caller:{generation:2,cid:'caller-v2',policeCall:structuredClone(old)},
    officer:{generation:2,cid:'officer-v2',firm:1,role:0,work:{done:false,offSite:false,elapsed:120000,last:base+120000}}}};
  change(s);
  const msg=legalAction(s,'caller',s.people.caller,report('hazard'),scene,[],(ok,text)=>assert.ok(ok,label+': '+text),()=>{},true);
  assert.match(msg,/已记录/);assert.equal(s.people.caller.policeCall.kind,'hazard',label);assert.equal(s.policeDeskSeq,7,label);
 }
});
