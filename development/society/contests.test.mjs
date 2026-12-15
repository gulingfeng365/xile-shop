import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,view} from './model.mjs';
import {contestAct} from './contests.mjs';
import {duel} from '../../site/city2d-body.js';
const athlete={fitness:95,energy:100,health:100},novice={fitness:12,energy:21,health:45};
test('All contests compare two bodies and drain reserves, never trust a posted result',()=>{
 for(const kind of ['steering','scuffle','tug','race','seize']){
  assert.ok(duel(athlete,novice,kind,0,()=>.999).won);
  assert.ok(!duel(novice,athlete,kind,0,()=>0).won);
  assert.ok(!duel(athlete,athlete,kind,0,()=>.5).won)
 }
 const s=create(0);
 act(s,'me',{type:'stride',run:false});
 const p=s.people.me;
 Object.assign(p,athlete);
 const stock=s.firms[6].stock;
 const check=(ok,reason)=>assert.ok(ok,reason);
 contestAct(s,p,{type:'compete',kind:'seize',npc:32,won:false},check,()=>{},()=>0);
 assert.equal(p.bag[6],1);assert.equal(s.firms[6].stock,stock-1);
 assert.ok(p.energy<100&&s.npcs[32].energy<70);
 assert.throws(()=>act(s,'me',{type:'compete',kind:'race',npc:33}));
 const number=p.disputed.number;
 act(s,'me',{type:'returnParcel',number});
 assert.equal(p.bag[6],0);assert.equal(s.firms[6].stock,stock);
 assert.throws(()=>act(s,'me',{type:'returnParcel',number}))
});
test('Named street contests require an open offer, a challenger and final consent',()=>{
 const s=create(0);
 for(const name of ['a','b','c']){
  act(s,name,{type:'stride',run:false});
  s.people[name].bag[6]=1
 }
 act(s,'a',{type:'issueChallenge',city:0,kind:'seize',item:6});
 const offer=view(s,'b').challenges[0];
 const q={...offer,type:'joinChallenge'};
 assert.throws(()=>act(s,'a',q));
 assert.throws(()=>act(s,'b',{...q,item:7}));
 act(s,'b',q);
 assert.throws(()=>act(s,'c',q));
 assert.equal(s.people.a.bag[6],1);
 act(s,'b',{...q,type:'declineChallenge'});
 act(s,'c',q);
 const go={type:'acceptChallenge',number:q.number};
 assert.throws(()=>act(s,'b',go));act(s,'a',go);
 assert.throws(()=>act(s,'a',go));
 assert.equal(s.people.a.bag[6]+s.people.c.bag[6],2);
 assert.notEqual(s.people.c.contests[0].won,s.people.a.contests[0].won);
 assert.equal(view(s,'b').challenges.length,0)
});
