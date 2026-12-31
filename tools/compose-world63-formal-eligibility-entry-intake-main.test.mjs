import test from 'node:test';import assert from 'node:assert/strict';
import {composeFormalEligibilityEntryIntakeMain as compose,formalEligibilityEntryComposerAnchors as A} from './compose-world63-formal-eligibility-entry-intake-main.mjs';
const base=A.factory+'\n'+A.oldRoute,host='https://xn--fjqs1p.shop',P='/api/world/world63/society/formal-entry-employer';
const fake=Object.freeze({verified:true,verifiedFormalDatabase:true,pilotId:'synthetic-only',scopeDigest:'1'.repeat(64),dispatchApprovalReceipt:'synthetic-dispatch',migrationApprovalReceipt:'synthetic-migration',entryScopeDigest:'2'.repeat(64),formalDatabaseHash:'3'.repeat(64),issuedRealMs:1,expiresRealMs:2});
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
function route(source){const start='if(i.pathname==="'+A.path+'")';return new AsyncFunction('r','o','XileFormalEligibilityEntryIntake','XileFormalEntryEmployer','const i=new URL(r.url);'+source.slice(source.indexOf(start))+'return new Response("no match",{status:404});')}
test('exact composed route fragment: hard OFF, existing public old owner closed while intake ON; scope ordinal 1–512 only',async()=>{
 assert.throws(()=>compose(base,{...fake}));assert.throws(()=>compose(base,Object.freeze({...fake,dispatchApprovalReceipt:fake.migrationApprovalReceipt})));assert.throws(()=>compose(base,Object.freeze({...fake,expiresRealMs:1800002})));assert.throws(()=>compose(base+A.oldRoute));
 const closed=compose(base),open=compose(base,fake);assert.throws(()=>compose(closed));assert.ok(closed.includes(A.oldRoute));assert.ok(open.includes(A.oldRoute.replace('{if(![','{if(true||![')));assert.equal(closed.split(A.path).length,2);
 let newLoads=0,oldLoads=0;const newHandler=async()=>{newLoads++;return async()=>new Response('synthetic route ingress',{status:200})},oldHandler=async()=>{oldLoads++;return async()=>new Response('synthetic old ingress',{status:200})};
 const req=p=>new Request(host+p,{method:'POST'}),call=(r,p,o)=>r(req(p),o,newHandler,oldHandler),off=route(closed),on=route(open),e=o=>({WORLD63_POP_ELIGIBILITY_ENTRY_SCOPE:JSON.stringify({ordinal:o})});
 assert.equal((await call(off,A.path,e(1))).status,404);assert.equal(newLoads,0);assert.equal((await call(off,P,{})).status,404);assert.equal(oldLoads,0);
 for(const p of [P,P+'/control'])assert.equal((await call(on,p,{WORLD63_NPC_ENTRY_ACTIVE:'owner-approved-entry-v1'})).status,404);assert.equal(oldLoads,0);
 for(const ordinal of [0,513,1.2,'1',null])assert.equal((await call(on,A.path,e(ordinal))).status,404);assert.equal(newLoads,0);
 assert.equal((await call(on,A.path,e(1))).status,200);assert.equal((await call(on,A.path,e(512))).status,200);assert.equal(newLoads,2);
 assert.equal((await call(on,A.path,{})).status,404);assert.equal((await call(on,A.path,{WORLD63_POP_ELIGIBILITY_ENTRY_SCOPE:'bad JSON'})).status,503);assert.equal(newLoads,2);
 // Returning to OFF restores exact pre-existing original route gate, not a new permission.
 assert.equal((await call(off,P,{WORLD63_NPC_ENTRY_ACTIVE:'owner-approved-entry-v1'})).status,200);assert.equal(oldLoads,1);
});
