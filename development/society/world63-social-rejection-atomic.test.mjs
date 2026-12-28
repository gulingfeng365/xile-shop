import test from 'node:test';
import assert from 'node:assert/strict';
import {exchange} from './social.mjs';

const now=1700000000000;
const participant=(id,actor={})=>({id,name:id,actor,spot:{room:'street',x:10,y:20}});
const requireRule=(ok,message)=>{if(!ok)throw Error(message)};
const invoke=(a,b,cmd,at=now)=>exchange(at,a,b,cmd,requireRule);
const oldLinks=(prefix,until)=>Object.fromEntries(Array.from({length:32},(_,i)=>[
 prefix+i,{at:now-1000-i,until,affinity:3}]));
function rejectsUnchanged(a,b,cmd,message,at=now){
 const before=structuredClone([a.actor,b.actor]);
 assert.throws(()=>invoke(a,b,cmd,at),message);
 assert.deepEqual([a.actor,b.actor],before,'a declined/caught action must not create or evict relationship entries');
}

test('invalid invitation and replying to a nonexistent invitation leave both fictional characters unchanged',()=>{
 const a=participant('civic-0'),b=participant('civic-1');
 rejectsUnchanged(a,b,{op:'invite',index:-1},/请选择活动/);
 rejectsUnchanged(a,b,{op:'accept',until:now+1},/邀约已结束/);
 rejectsUnchanged(b,a,{op:'decline',until:now+1},/邀约已结束/);
 rejectsUnchanged(a,b,{op:'unknown'},/邀约已结束/);
 assert.equal(Object.hasOwn(a.actor,'social'),false);
 assert.equal(Object.hasOwn(b.actor,'social'),false);
});
test('when either side has no free relationship slot, an unsuccessful NPC invitation cannot evict the other side',()=>{
 const a=participant('civic-0',{social:oldLinks('old-',0)});
 const b=participant('civic-1',{social:oldLinks('active-',now+100000)});
 rejectsUnchanged(a,b,{op:'invite',index:0},/邀约过多/);
 rejectsUnchanged(b,a,{op:'invite',index:0},/邀约过多/);
 assert.equal(Object.keys(a.actor.social).length,32);
 assert.equal(Object.keys(b.actor.social).length,32);
});
test('legitimate invite, consent, decline and daily activity retain their original behavior',()=>{
 const a=participant('a',{social:oldLinks('old-',0)}),b=participant('b');
 const beforeKeys=Object.keys(a.actor.social);
 assert.match(invoke(a,b,{op:'invite',index:0}),/等候回复/);
 assert.equal(Object.keys(a.actor.social).length,beforeKeys.length);
 const until=a.actor.social.b.until;
 assert.equal(b.actor.social.a.until,until);
 rejectsUnchanged(a,b,{op:'invite',index:0},/已有邀约/);
 rejectsUnchanged(a,b,{op:'accept',until},/自己决定/);
 rejectsUnchanged(b,a,{op:'accept',until:until+1},/邀约已结束/);
 assert.match(invoke(b,a,{op:'decline',until}),/今天不方便/);
 assert.equal(a.actor.leisure,undefined);
 assert.equal(b.actor.leisure,undefined);
 rejectsUnchanged(b,a,{op:'accept',until},/邀约已结束/);
 const later=now+16*50000;
 invoke(b,a,{op:'invite',index:0},later);
 const nextUntil=a.actor.social.b.until;
 invoke(a,b,{op:'accept',until:nextUntil},later);
 assert.equal(a.actor.social.b.affinity,1);
 assert.equal(b.actor.social.a.affinity,1);
 assert.equal(a.actor.leisure.skills[0].together,1);
 assert.equal(b.actor.leisure.skills[0].together,1);
});
