import assert from 'node:assert/strict';
import test from 'node:test';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
const actor={cid:'fixture-regular-character',generation:2,fitness:50,health:100,vitals:{natural:12,
 protection:{key:'abstract-protective-item',max:10,durability:10}}};
const testEffect={kind:'contact',cid:actor.cid,generation:actor.generation,sequence:1,eventNonce:'fixture-ordinary-one',at:1000,load:'heavy'};
const priorClock={paused:false,rate:50,worldMs:1000};
const run=(a,p,c=priorClock)=>applyWorld63SceneVitals(a,p,c,world63LifePolicy);
test('fictional units consume worn durability and natural shield before residual life',()=>{
 const changed=run(actor,testEffect);
 assert.equal(changed.applied,true);
 assert.deepEqual([changed.actor.vitals.protection.durability,changed.actor.vitals.natural,changed.actor.health],[0,0,95]);
 assert.deepEqual([actor.vitals.protection.durability,actor.vitals.natural,actor.health],[10,12,100]);
 assert.equal(changed.actor.cid,actor.cid);assert.equal(changed.actor.generation,actor.generation);
});
test('old same-life sequence guard works, but the prototype does not bind the immutable event nonce',()=>{
 const changed=run(actor,testEffect).actor;
 assert.equal(run(changed,testEffect).reason,'stale-or-replayed');
 assert.equal(run(changed,{...testEffect,cid:'fixture-another-character',sequence:2}).reason,'invalid-proof');
 assert.equal(run(changed,{...testEffect,generation:1,sequence:2}).reason,'invalid-proof');
 const nextPrivateEnvelope={...testEffect,sequence:2,at:1025};
 const contradicted=run(changed,nextPrivateEnvelope,{...priorClock,worldMs:1025});
 assert.equal(contradicted.applied,true,'diagnostic: old module ignores an independently duplicated event nonce');
 assert.equal(contradicted.actor.health,68);
});
test('modern motion clock and signed same-character equipped slots remain separate from the old reducer',()=>{
 const modern={paused:false,rate:1.5,worldMs:1000,motionMs:670,protocol:'world63-dual-phase-v1'};
 assert.equal(run(actor,testEffect,modern).reason,'clock-or-policy');
 const worn={cid:actor.cid,generation:actor.generation,slots:{vest:{id:'vest-grade-1',instanceId:'fixture-worn-one',durability:10}}};
 const equipped={...actor,vitals:{natural:12,protectionSlots:worn}};
 const out=run(equipped,testEffect);
 assert.equal(out.applied,true);
 assert.equal(out.actor.vitals.protectionSlots,worn,'diagnostic: validated two-slot format is not the old reducer input');
 assert.equal(out.actor.vitals.protectionSlots.slots.vest.durability,10);
 assert.deepEqual([out.actor.vitals.natural,out.actor.health],[0,85]);
});
