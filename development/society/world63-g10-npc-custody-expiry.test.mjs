import test from 'node:test';
import assert from 'node:assert/strict';
import {freshArmory,progressLaw,npcCustodyExpiryAuthority as authority} from './armory-law.mjs';
import {seconds} from '../../site/city2d-armory.js';
import {rosterEntry} from './workforce.mjs';
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';

const epochAt=1_000_000,epochId='fixture-national-epoch',issued=epochAt+50_000;
const oldRecord=()=>({at:epochAt,label:'历史已办结',classification:'行政处置'});
function admin(cid='formal-fixture-001',generation=2){
 const history={at:issued,label:'行政拘留',classification:'行政处置'};
 return {cid,generation,lifeStatus:'active',health:72,energy:60,assignment:{firm:0,role:0,shift:'existing-fixture'},
  funds:237,inventory:{food:2},x:100,y:170,armory:{...freshArmory(),records:[history,oldRecord()],
   case:{stage:'custody',city:0,level:1,until:issued+18*seconds}}};
}
function sentence(){
 const p=admin();
 const judgment={at:issued,term:30,reviewSeconds:5,factors:[['既有合成裁定',30]]};
 p.armory.case={stage:'sentence',criminal:true,city:0,until:issued+25*seconds,judgment:structuredClone(judgment)};
 p.armory.records=[{at:issued+2*seconds,label:'法院复核后减轻 5 秒刑期',classification:'刑事判决'},
  {at:issued,label:'法院宣判 · 服刑 30 秒',classification:'刑事判决',judgment},oldRecord()];
 return p;
}
const fixture=(people={},p=admin(),rest=[])=>({now:p.armory.case.until,tick:12,people,npcs:[p,...rest],
 firms:[{open:true,sealed:false}],routines:{},courtCalls:[{subject:2,until:issued,number:12}],
 treasury:500,legalEvents:[{number:6,stage:'unchanged'}]});
function approval(s,index=0){
 const p=s.npcs[index],c=p.armory.case,h=p.armory.records.find(r=>r.at===issued);
 return {authority,verified:true,state:s,worldMs:s.now,epochId,epochAt,subjects:new Map([[index,{
  verified:true,source:'verified-existing-npc-custody',actor:p,caseRecord:c,slot:index,worldMs:s.now,
  epochId,epochAt,cid:p.cid,generation:p.generation,stage:c.stage,until:c.until,historyRecord:h,historyAt:issued
 }]])};
}
function unchanged(s,gate){
 const copy=structuredClone(s);
 assert.equal(progressLaw(s,gate),false);
 assert.deepEqual(s,copy);
}
function after(before,after){
 const expected=structuredClone(before);
 delete expected.npcs[0].armory.case;
 assert.deepEqual(after,expected);
}

test('scope is off by default and cannot affect an existing or visibly detained NPC',()=>{
 const s=fixture();const gate=approval(s);
 unchanged(s,undefined);unchanged(s,{...gate,authority:Symbol('separate task')});
 assert.equal(rosterEntry(s,0,0).detained,true);
});

test('same verified NPC on a canonical slot finishes an existing valid administrative window only after expiration',()=>{
 const s=fixture();const actor=s.npcs[0];const end=s.now;s.now=end-1;
 unchanged(s,approval(s));
 const beforeRoster=rosterEntry(s,0,0),life=world63LifeSnapshot(s);
 const before=structuredClone(s);before.now=end;
 s.now=end;
 const gate=approval(s);
 assert.equal(progressLaw(s,gate),true);
 after(before,s);
 assert.strictEqual(s.npcs[0],actor);
 assert.ok(world63LifeUnchanged(life,s));
 assert.equal(rosterEntry(s,0,0).detained,false);
 const {detained:beforeHeld,activity:beforeActivity,...oldRoster}=beforeRoster;
 const {detained:afterHeld,activity:afterActivity,...newRoster}=rosterEntry(s,0,0);
 assert.equal(beforeHeld,true); assert.equal(afterHeld,false);
 assert.deepEqual(newRoster,oldRoster); // No other job/roster field fabricated by release.
 unchanged(s,gate);
});

test('the exact existing verdict and its appeal are retained after the previously reviewed term elapses',()=>{
 const s=fixture({},sentence()),before=structuredClone(s);
 assert.equal(progressLaw(s,approval(s)),true);
 after(before,s);
 assert.equal(s.npcs[0].armory.records[1].judgment.reviewSeconds,5);
 assert.equal(s.npcs[0].armory.returnStation,undefined);
 assert.ok(world63LifeUnchanged(world63LifeSnapshot(before),s));
});

test('legacy NPCs without CID or generation stay unchanged, as do historical permanent states',()=>{
 for(const alter of [
  p=>delete p.cid,p=>delete p.generation,p=>p.generation=0,
  p=>p.deceased=true,p=>p.lifeStatus='deceased',p=>p.incident={stage:'dead'}
 ]){
  const p=admin();alter(p);const s=fixture({},p);unchanged(s,approval(s));
 }
});

test('role replacement, alternate world head and ambiguous registered identity are rejected',()=>{
 const s=fixture();const old=approval(s);
 s.npcs[0]={...s.npcs[0],generation:3};
 unchanged(s,old);
 const other=fixture();
 unchanged(other,{...old,state:other});
 const withClone=fixture({},admin(),[admin()]);
 unchanged(withClone,approval(withClone));
 const withPlayer=fixture({p:{cid:'formal-fixture-001',generation:2}},admin());
 unchanged(withPlayer,approval(withPlayer));
 const shifted=fixture();const stale=approval(shifted);
 shifted.now++;
 unchanged(shifted,stale);
 const wrongEpoch=fixture();const g=approval(wrongEpoch);
 g.subjects.get(0).epochId='different-fixture-epoch';
 unchanged(wrongEpoch,g);
});

test('future, malformed or stale original history will not get cleared',()=>{
 for(const mutate of [
  q=>q.until++,q=>q.stage='sentence',q=>q.caseRecord={...q.caseRecord},q=>q.slot=2,
  q=>q.historyRecord={...q.historyRecord},q=>q.historyAt++,q=>q.verified=false,q=>q.source='public-display'
 ]){
  const s=fixture();const a=approval(s);mutate(a.subjects.get(0));unchanged(s,a);
 }
 const s=fixture({},sentence());s.npcs[0].armory.records[1].judgment.reviewSeconds=0;unchanged(s,approval(s));
 const v=fixture();v.npcs[0].armory.case.until++;v.now++;unchanged(v,approval(v));
});

test('ordinary existing player releases and filing rules are identical without any NPC authority',()=>{
 const human=admin('existing-player-fixture',1),npc=admin();const s=fixture({player:human},npc);
 const maybe=structuredClone(npc);
 assert.equal(progressLaw(s),true);
 assert.equal(human.armory.case,undefined);
 assert.equal(human.armory.records[0].label,'行政拘留期满，自动离所');
 assert.deepEqual(s.npcs[0],maybe);
});

test('closing one specifically verified NPC does not create rights in another valid nearby NPC slot',()=>{
 const s=fixture({},admin(),[admin('formal-fixture-002')]),before=structuredClone(s);
 const proof=approval(s);
 assert.equal(progressLaw(s,proof),true);
 after(before,s);
 assert.ok(s.npcs[1].armory.case);
});

test('an empty or overbroad approval batch stays off and never manufactures claims',()=>{
 const s=fixture(),g=approval(s),p=g.subjects.get(0);
 unchanged(s,{...g,subjects:new Map()});
 unchanged(s,{...g,subjects:new Map(Array.from({length:65},(_,i)=>[i,p]))});
});
