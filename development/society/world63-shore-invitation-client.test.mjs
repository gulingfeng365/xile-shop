import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createIsolatedShoreInvitation} from './world63-shore-invitation-client.mjs';
const packet=(offerId='opaque-fixture-a',expiresInMs=10_000)=>({practiceOffer:{offerId,expiresInMs}});
const fixture=()=>{
 let state={active:true,sessionEpoch:'session-a',scope:'a'.repeat(64),cid:'fake-role-a',generation:1,visit:2,
  foot:{kind:'shore',lake:'registered-lake-fixture',x:30,y:20}}, clock=100;
 const calls=[],gate=createIsolatedShoreInvitation({readCurrent:()=>state,now:()=>clock,consume:body=>{calls.push(body);return true}});
 return {gate,calls,set:change=>{state={...state,...change}},time:t=>{clock=t},
  show:p=>{const read=gate.beginRead();assert.ok(read);assert.ok(gate.accept(read,p));return gate.current()}};
};
test('default off with absent invitation; only intentional action burns original ID once',()=>{
 const f=fixture(),g=f.gate;
 assert.equal(g.accept(g.beginRead(),{me:{sceneCondition:{swimTrained:true}}}),false);
 assert.equal(g.current(),null);
 const a=f.show(packet());
 assert.deepEqual(f.calls,[]);
 assert.equal(a.open(),true);assert.equal(a.open(),false);
 assert.deepEqual(f.calls,[{action:'open',offerId:'opaque-fixture-a'}]);
 assert.equal(g.accept(g.beginRead(),packet()),false);
});
test('committed movement out and back to identical coordinates rejects old render and late GET',()=>{
 const f=fixture(),g=f.gate;
 const a=f.show(packet()),late=g.beginRead();
 f.set({visit:4}); // two accepted moves, original coordinate again
 assert.equal(a.open(),false);assert.equal(g.accept(late,packet()),false);assert.equal(g.current(),null);
 assert.equal(g.accept(g.beginRead(),packet()),false);assert.deepEqual(f.calls,[]);
});
test('close or old session retires the bound callback; late response cannot replace it',()=>{
 const f=fixture(),g=f.gate;
 const a=f.show(packet()),late=g.beginRead();
 g.invalidate();
 assert.equal(a.open(),false);assert.equal(g.accept(late,packet()),false);
 const b=f.show(packet('opaque-fixture-b')),previous=g.beginRead();
 f.set({sessionEpoch:'session-b'}); // same public role scope does not identify login
 assert.equal(b.open(),false);assert.equal(g.accept(previous,packet('opaque-fixture-b')),false);
 assert.equal(g.current(),null);assert.deepEqual(f.calls,[]);
});
test('old button cannot consume a replacement invite; deep and expired remain closed',()=>{
 const f=fixture(),g=f.gate;
 const a=f.show(packet('old',200)),b=f.show(packet('replacement',200));
 assert.equal(a.open(),false);assert.equal(g.current(),b);
 f.time(301);assert.equal(b.open(),false);
 f.set({foot:{kind:'deep',lake:'registered-lake-fixture',x:30,y:20}});
 assert.equal(g.beginRead(),null);assert.equal(g.current(),null);assert.deepEqual(f.calls,[]);
});
