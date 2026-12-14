import test from 'node:test';
import assert from 'node:assert/strict';
import {buildOfficialReferendumHttp} from './official-referendum-http.mjs';
const origin='https://game.example.invalid',base=origin+'/api/governance/referendums/example/result';
const write=origin+'/api/admin/governance/referendums/example/publish';
const tally=(yes,no)=>({registered:yes+no+1,cast:yes+no,valid:yes+no,yes,no,invalid:0,blank:0,abstain:1});
const valid={id:'example',phase:'certified',source:'official',certified:true,player:tally(2,1),politicalNpc:tally(4,1),combined:{...tally(6,2),registered:10,abstain:2},outcome:'pass',signature:'sensitive-fixture'};
const confirmed={published:true,id:'example',opensAt:5,closesAt:6,privateProof:'hidden'};
const req=(headers={Origin:origin},extra={})=>new Request(write,{method:'POST',headers,...extra});
const service=(opts={})=>buildOfficialReferendumHttp({origin,loadOfficialStatus:async()=>valid,authenticateWrite:async()=>Symbol('session'),publisher:{publish:async()=>confirmed},...opts});
test('only complete signed-by-trusted-reader totals are projected; no evidence secret is exposed',async()=>{
 const r=await service()(new Request(base)),d=await r.json();
 assert.equal(r.status,200);assert.equal(d.outcome,'pass');assert.equal(d.combined.yes,6);
 assert.doesNotMatch(JSON.stringify(d),/signature|sensitive/);
});
test('counting and cancellation hide provisional vote direction',async()=>{
 for(const phase of ['counting','cancelled']){
  const r=await service({loadOfficialStatus:async()=>({...valid,phase,postedNpcBlocks:1,plannedNpcBlocks:2})})(new Request(base));
  const d=await r.json();assert.equal(r.status,200);assert.equal(d.phase,phase);assert.equal(d.postedNpcBlocks,undefined);assert.equal(d.plannedNpcBlocks,undefined);
  assert.equal(Object.hasOwn(d,'outcome'),false);assert.equal(Object.hasOwn(d,'combined'),false);
 }
});
test('synthetic results, mismatched certified totals and self-declared approvals are refused',async()=>{
 assert.equal((await service({loadOfficialStatus:async()=>({...valid,source:'test'})})(new Request(base))).status,404);
 assert.equal((await service({loadOfficialStatus:async()=>({...valid,outcome:'does-not-pass'})})(new Request(base))).status,503);
 assert.equal((await service({loadOfficialStatus:async()=>({...valid,combined:tally(6,2)})})(new Request(base))).status,503);
 assert.equal((await service({authenticateWrite:async()=>null})(req())).status,403);
});
test('no cross-origin, ambiguous parameters or client-supplied privilege reaches the commit',async()=>{
 let calls=0;const f=service({publisher:{publish:async()=>{calls++;return confirmed;}}});
 assert.equal((await f(req({Origin:'https://another.example.invalid'}))).status,403);
 assert.equal((await f(new Request(write))).status,405);
 assert.equal((await f(new Request(write+'?admin=true',{method:'POST',headers:{Origin:origin}}))).status,404);
 assert.equal((await f(req({Origin:origin},{body:'{"admin":true}'}))).status,400);
 assert.equal(calls,0);
 const out=await f(req());assert.equal(out.status,201);assert.equal(calls,1);
 assert.doesNotMatch(await out.text(),/privateProof/);
});
