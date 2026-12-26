import test from 'node:test';import assert from 'node:assert/strict';import {createFormalEntryEmployerControl,formalEntryEmployerControlPath} from './world63-formal-entry-employer-control.mjs';
const apiPath='/api/world/world63/society/formal-entry-employer',origin='https://xn--fjqs1p.shop',env={WORLD63_NPC_ENTRY_ACTIVE:'owner-approved-entry-v1'};
test('control delegates once and returns only fixed error stage without leaking data',async()=>{
 const cases=[
  [async()=>{throw Error('fixture private exception')},'operation-delegate-failed',503],
  [async()=>new Response('fixture private raw result',{status:503}),'operation-response-unreadable',503],
  [async()=>Response.json({ok:true,unrecognized:'fixture private'}),'operation-response-invalid',503],
  [async()=>Response.json({error:'scope-verification-unavailable',private:'fixture secret'},{status:503}),'scope-verification-unavailable',503],
  [async()=>Response.json({error:'auth-unavailable',private:'fixture secret'},{status:503}),'auth-unavailable',503]
 ];
 for(const [api,error,status] of cases){let calls=0;const h=createFormalEntryEmployerControl({authorize:async()=> 'fixture-owner',enabled:()=>true,apiPath,api:async(...a)=>{calls++;return api(...a)}}),r=await h(new Request(origin+formalEntryEmployerControlPath,{method:'POST',headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63'},body:'{"op":"run"}'}),env);assert.equal(calls,1);assert.equal(r.status,status);assert.deepEqual(await r.json(),{error});}
});
