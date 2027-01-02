// Separate original paid-owner isolated formal-role fixture. Never mix its
// current authorized CID/generation with the legacy native preview actor.
import test from 'node:test';import assert from 'node:assert/strict';
import {playerBusWaitingFixture} from './xl-choice-01-player-bus-waiting-fixture.mjs';
import {playerBusWaitingQuery} from './xl-choice-01-player-bus-waiting.mjs';
import {sessionActor} from '../society/world63-shared-confirmed-bus-seat.mjs';
import {F} from './xl-choice-01-original-transit-fixture.mjs';
import {createUnifiedPlayerChoiceRouter,unifiedPlayerChoiceAuthority as U} from './xl-choice-01-unified-player-router.mjs';
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
test('actual current separate original registered role authorizes only its original wait/offer, no legacy role substitution',async t=>{
 const f=await playerBusWaitingFixture(t);await f.door();const expected=await f.scope(),before=f.totals(),offers=f.count('bus_wait_offer');let bindings=0;
 const readPrincipal=async()=>{const a=await sessionActor(F.req(f.a.token),f.env),scope=await f.scope();if(!a.ok||!scope)return null;
  const roleBindingDigest=await hash([a.uid,a.cid,a.generation,a.worldEpoch]);assert.equal(scope.actorScope,'role:'+roleBindingDigest);
  assert.equal(a.expectedVersion,scope.worldVersion);assert.equal(a.clock.worldMs,scope.worldMs);assert.equal(a.clock.motionMs,scope.motionMs);assert.equal(a.clock.revision,scope.clockRevision);
  return {source:'authenticated-original-player-context-v1',authorized:true,kind:'formal-original-role',receipt:'isolated-original-registered-bus-session',roleEvidence:'original-session-registered-role',roleBindingDigest,generation:a.generation,sessionVerified:true,registeredRoleVerified:true,previewVerified:false,scope};
 };
 const transport={principalKinds:['formal-original-role'],readBinding:async({principal,regionId})=>{bindings++;const s=await f.scope();if(principal.scope.actorScope!==s?.actorScope||regionId!==null&&regionId!==s.regionId)return {authorized:false};
  return {authorized:true,scope:s,ownerReceipt:'isolated-original-bus-owner',principalKind:principal.kind,principalReceipt:principal.receipt}},readerFor:async()=>f.adapter.reader,prepare:f.api.preparePaidWaitingSelection,confirm:f.api.confirmPaidWaitingSelection,readReceipt:f.api.readPaidWaitingReceipt};
 const router=createUnifiedPlayerChoiceRouter({readPrincipal,owners:{transport}},U),scope=await router.readScope('transport');
 assert.deepEqual(scope,expected);const query=playerBusWaitingQuery,r=await router.searchOptions({domain:'transport',scope,query});assert(r.ok);assert.equal(r.matched,5);assert.equal(r.lowestTotalCost,null);const paid=r.options.find(o=>o.availability==='available');assert.equal(paid.source,'original-player-paid-waiting-choice-v1');assert.equal(paid.metrics.totalCost,2);
 const ready=await router.preparePaidWaitingSelection({domain:'transport',scope,query,id:paid.id,version:paid.version});assert(ready.readyToConfirm);assert(!Object.hasOwn(ready,'originalCommand'));assert.equal(ready.authorizesWrite,false);
 assert.equal((await router.readScope('shopping')).code,'original-domain-owner-unavailable');const wrong=await router.searchOptions({domain:'transport',scope:{...scope,actorScope:'unified-role:legacy-preview'},query});assert.equal(wrong.code,'original-player-scope-changed');
 assert.equal((await router.confirmNativeHousingSelection({domain:'transport',scope,query,id:paid.id,version:paid.version,review:ready.review})).status,'owner-declined');
 assert.equal(f.count('bus_wait_offer'),offers);assert.deepEqual(f.totals(),before);assert.equal(f.attempts.length,0);
 console.log(JSON.stringify({actualRegisteredOriginalRole:true,currentOriginalWaitRoutes:1,surveyStaticAlternatives:4,originalCurrentOfferPrice:2,legacyRoleSubstitutionDenied:true,unrelatedNativeOwnerUnavailable:true,actualOriginalOfferCountUnchanged:true,originalTicketWrites:0,originalFareDebits:0,bindings,formalProductionWrites:0}));
});
