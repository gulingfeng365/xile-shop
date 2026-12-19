import test from 'node:test';
import assert from 'node:assert/strict';
import {makeIsolatedHumanContinuation} from './world63-human-adoption-candidate-isolated.mjs';

const terminal={eventId:'life-a',state:'confirmed-death',actorKind:'human',ownerId:'uid-a',
 cid:'current-a',generation:4,worldId:'world-fixture',worldMs:1200};
const ownState={cid:'own-next',ownerId:'uid-a',reservedFor:'life-a',state:'available'};
const registry={registrar:'isolated-adoption-register-v1',worldId:'world-fixture',cid:'npc-next',
 kind:'npc',ownerId:null,controllerUid:null,custody:'unassigned',state:'available',allowsContinuation:true,
 reservation:{ownerId:'uid-a',eventId:'life-a',fromCid:'current-a',generation:4,until:2000}};
const choice=(method,cid)=>({method,eventId:'life-a',confirmed:true,currentCid:'current-a',nextCid:cid});
const args={terminal,authenticatedUid:'uid-a'};
const make=(overrides={})=>makeIsolatedHumanContinuation({scope:'human-lineage-ephemeral-v1',
 readOwnAvatar:async()=>ownState,readAdoptionRegistry:async()=>registry,
 authorityClock:()=>({worldId:'world-fixture',running:true,worldMs:1400}),...overrides});
test('both original choices only use the same authenticated UID owned avatar',async()=>{
 for(const method of ['create-own','select-own']){
  const selection=choice(method,'own-next');
  const real=await make()({...args,selection});
  assert.equal(real.status,'candidate');assert.equal(real.ownerId,'uid-a');assert.equal(real.source,method);
  assert.equal((await make({readOwnAvatar:async()=>({...ownState,ownerId:'another-owner'})})({...args,selection})).code,'avatar-unavailable');
  assert.equal((await make()({...args,selection,authenticatedUid:'another-owner'})).code,'wrong-owner');
 }
});
test('only explicit unattended NPC registry with same life reservation yields an adoption plan',async()=>{
 const selection=choice('select-unmanaged','npc-next'),before=structuredClone(registry);
 const g=await make()({...args,selection});
 assert.deepEqual(g,{status:'candidate',ownerId:'uid-a',eventId:'life-a',fromCid:'current-a',
  nextCid:'npc-next',generation:5,source:'select-unmanaged'});
 const replay=await make({readAdoptionRegistry:async()=>{throw Error('receipt should suffice')}})({...args,claim:g,selection});
 assert.equal(replay.status,'already-recorded');
 for(const changes of [{kind:'human'},{ownerId:'other-user'},{controllerUid:'npc-curator'},
  {ownerId:undefined},{controllerUid:undefined},{custody:'protected'},
  {state:'claimed'},{allowsContinuation:false},{worldId:'elsewhere'},{cid:'unrelated'},
  {reservation:{...registry.reservation,ownerId:'another-owner'}},{reservation:{...registry.reservation,generation:5}},
  {reservation:{...registry.reservation,until:1400}},{registrar:'client-selected'}]){
  const result=await make({readAdoptionRegistry:async()=>({...registry,...changes})})({...args,selection});
  assert.equal(result.code,'avatar-unavailable',JSON.stringify(changes));
 }
 let reads=0;const withoutRegistry=make({readAdoptionRegistry:async()=>{reads++;return null}});
 assert.equal((await withoutRegistry({...args,selection:{...selection,confirmed:false,avatar:registry}})).code,'awaiting-owner-choice');
 assert.equal(reads,0);
 assert.equal((await withoutRegistry({...args,selection:{...selection,avatar:registry}})).code,'avatar-unavailable');
 assert.deepEqual(registry,before);
 for(const k of ['balance','inventory','estate','wallet','lease','firm'])assert.equal(g[k],undefined);
});
test('an otherwise valid registry slot cannot be used after authority expires mid-read',async()=>{
 let calls=0;
 const run=make({authorityClock:()=>({worldId:'world-fixture',running:true,worldMs:++calls===1?1500:2000})});
 assert.equal((await run({...args,selection:choice('select-unmanaged','npc-next')})).code,'avatar-unavailable');
});
