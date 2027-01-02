import {test} from 'node:test';import assert from 'node:assert/strict';
import {reviewNpcChoiceBatch,npcChoiceReviewAuthority as auth} from './xl-choice-01-npc-bridge.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
const event=n=>({eventId:'evt-'+n,actorKey:'fixture-npc-'+n,domain:'shopping',trigger:'need-changed',epochId:'fixture',worldVersion:9,worldMs:100,revision:2});
const owner=e=>({...e,ownerVerified:true,roleKind:'npc',ownerReceipt:'r-'+e.actorKey,processedRevision:1,cooldownUntilWorldMs:90,needActive:true,regionId:'district',query:'sku',preferences:e.actorKey.endsWith('1')?{metres:1}:{totalCost:1},filters:{}});
function dependencies({read=async e=>owner(e),equal=false,complete=true}={}){
 let count=0;
 return {get count(){return count},readOwnedDecision:read,createAuthorizedReader:async p=>createChoiceReader({readSnapshot:async({scope,query})=>{
 count++;
 const o=(id,totalCost,metres)=>({id,version:'v1',source:'fixture-owner',label:id,availability:'available',scope,updatedAt:90,expiresAt:120,metrics:{totalCost,metres}});
 return {authorized:true,scope,query,complete,version:'v1',options:[o('cheap',5,100),o('near',equal?5:20,1)]};},readCurrentOption:async()=>null},choiceReadAuthority)};
}
test('existing owner event only: independently weighted preference, no automatic action',async()=>{
 const d=dependencies();const r=await reviewNpcChoiceBatch([event(1),event(2)],d,auth);
 assert.equal(r.writes,0);assert.equal(r.notEventAcknowledgement,true);assert.deepEqual(r.outcomes.map(o=>o.optionId),['near','cheap']);
 assert(r.outcomes.every(o=>o.status==='proposal-only'&&o.authorizesWrite===false&&o.authorizesDebit===false));assert.equal(d.count,2);
});
test('cooldown, durable owner replay, inactive demand, non-NPC and duplicate events: no search',async()=>{
 for(const patch of [{processedRevision:2},{cooldownUntilWorldMs:101},{needActive:false},{roleKind:'player'},{ownerVerified:false}]){
  const d=dependencies({read:async e=>({...owner(e),...patch})});
  const r=await reviewNpcChoiceBatch([event(1)],d,auth);
  assert.notEqual(r.outcomes[0].status,'proposal-only');assert.equal(d.count,0);
 }
 const d=dependencies();assert.equal((await reviewNpcChoiceBatch([event(1),event(1)],d,auth)).ok,false);assert.equal(d.count,0);
 assert.equal((await reviewNpcChoiceBatch(Array.from({length:33},(_,n)=>event(n)),d,auth)).ok,false);
});
test('stable per-NPC tie-break spreads equivalent choices and refuses incomplete source/changed owner',async()=>{
 const es=Array.from({length:32},(_,n)=>event(n+10)),d=dependencies({equal:true});
 const r=await reviewNpcChoiceBatch(es,d,auth);assert.equal(new Set(r.outcomes.map(x=>x.optionId)).size,2);
 assert.deepEqual((await reviewNpcChoiceBatch(es,d,auth)).outcomes,r.outcomes);
 const incomplete=await reviewNpcChoiceBatch([event(1)],dependencies({complete:false}),auth);assert.equal(incomplete.outcomes[0].status,'incomplete-bounded-candidate-scope');
 let count=0;const changed=await reviewNpcChoiceBatch([event(1)],dependencies({read:async e=>({...owner(e),ownerReceipt:'receipt-'+(++count)})}),auth);assert.equal(changed.outcomes[0].status,'owner-state-changed');
});

test('bounded burst coalesces duplicate envelopes and latest actor/domain revision; rejects conflict/regression before owner read',async()=>{
 const {reviewCoalescedNpcChoiceBatch}=await import('./xl-choice-01-npc-bridge.mjs');
 const latest={...event(1),eventId:'evt-latest',revision:3,worldMs:110},prior=event(1),d=dependencies(),rows=[latest,prior,{...latest,displayCalendar:'2009-01-01'},event(2)];
 const r=await reviewCoalescedNpcChoiceBatch(rows,d,auth);assert.equal(r.inputEventCount,4);assert.equal(r.distinctEventCount,3);assert.equal(r.coalescedActorDomainCount,2);assert.equal(d.count,2);assert(!r.outcomes.some(x=>x.eventId===prior.eventId));
 for(const batch of [[prior,{...prior,worldMs:101}],[prior,{...prior,eventId:'other-id'}],[prior,{...latest,worldMs:90}],Array.from({length:33},(_,n)=>event(n))]){
  const z=dependencies();assert.equal((await reviewCoalescedNpcChoiceBatch(batch,z,auth)).ok,false);assert.equal(z.count,0)
 }
});
