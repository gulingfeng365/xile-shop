import test from 'node:test';
import assert from 'node:assert/strict';
import {freshArmory} from './armory-law.mjs';
import {legalAction} from './legal.mjs';
import {act,create} from './model.mjs';
import {observeCase} from './statutes.mjs';

const check=(ok,message)=>{if(!ok)throw new Error(message)};
function fixture(){
 const now=1700000000000,spot={room:'street',x:10000,y:300,alias:'game-observer'};
 const people={subject:{armory:freshArmory()},reporter:{},rostered:{firm:1,role:0,work:{last:now,done:false}}};
 const s={now,people,npcs:[],firms:[]};
 const number=observeCase(s,'subject',{...spot,alias:'game-subject'},'theft','虚构的财物纠纷');
 const report=()=>legalAction(s,'reporter',people.reporter,{op:'report',number},spot,[],check,()=>{},true);
 return {s,people,report,number};
}
test('an accepted game incident receipt does not claim a verified officer action',()=>{
 const {s,people,report,number}=fixture(),rostered=structuredClone(people.rostered);
 assert.equal(report(),'游戏事件已受理；本回执不确认警员出勤或到场。');
 assert.equal(s.legalEvents[0].reported,'player');
 assert.equal(people.subject.armory.case.offences.length,1);
 assert.equal(people.subject.armory.case.offences[0].evidence,number);
 // Keep the existing fictional incident stages; this is not a formal dispatch.
 assert.equal(people.subject.armory.case.stage,'dispatch');
 assert.deepEqual(people.rostered,rostered);
 assert.equal(people.reporter.policeCall,undefined);
 assert.equal(s.policeDeskSeq,undefined);
 assert.throws(report,/已受理/);
 assert.equal(people.subject.armory.case.offences.length,1);
});
test('a pending game incident is not marked accepted by the receipt copy',()=>{
 const {s,people,report}=fixture();
 people.subject.armory.case={stage:'custody'};
 const before=structuredClone(s);
 assert.throws(report,/尚未受理/);
 assert.deepEqual(s,before);
});

test('ordinary model action history shows the scoped acknowledgement, not an attendance claim',()=>{
 const now=1700000000000,s=create(now);
 for(const id of ['subject','reporter'])act(s,id,{type:'shop',firm:6,price:18});
 const scene={room:'street',x:10000,y:300};
 const number=observeCase(s,'subject',{...scene,alias:'game-subject'},'theft','虚构的财物纠纷');
 act(s,'reporter',{type:'legal',op:'report',number},null,{...scene,alias:'game-reporter'});
 assert.equal(s.people.reporter.history[0],'游戏事件已受理；本回执不确认警员出勤或到场。');
 assert.equal(s.people.subject.armory.case.offences[0].evidence,number);
});
