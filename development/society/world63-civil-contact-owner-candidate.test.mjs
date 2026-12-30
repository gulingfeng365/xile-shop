import test from 'node:test';
import assert from 'node:assert/strict';
import {civilContactOwnerCandidateAuthority as owner,prepareCivilContactOwnerCandidate as prepare} from './world63-civil-contact-owner-candidate.mjs';
import {parkingMotionKey} from './world63-vehicle-parking.mjs';
import {collisionDurabilityLoss} from '../../site/city2d-vehicle-durability.js';

// SYNTHETIC ONLY: test members of an isolated state and intended contract.
// Neither these IDs nor the invented proof structure are live receipts,
// verified real contact, permission, or official-account acceptance.
const piece=(key,durability,max=30)=>({key,durability,max});
function setup(){
 const clock={paused:false,rate:50,worldMs:1805046630409},frame={epochId:'isolated-epoch',epochAt:1802479753842,
  topologyHash:'a'.repeat(64),worldVersion:10,motionMs:5001,worldMs:clock.worldMs};
 const driver={cid:'isolated-d',generation:1,health:100,wallet:77,caravan:{vehicleInstanceId:'isolated-title',
  plate:'杏·00001',purchased:clock.worldMs-5000,model:0,city:0,condition:93,insuredUntil:clock.worldMs+10000,
  vehicleParking:{revision:5,status:'driving',at:clock.worldMs-200,pose:{x:100,y:100,angle:0}}}};
 const victim={cid:'isolated-v',generation:1,health:98,fitness:50,wallet:5,
  vitals:{natural:15,armor:{head:piece('head',27),torso:piece('torso',5),legs:piece('legs',10)},
  protection:{...piece('legacy-head',11),slot:'head'},riotShield:piece('held',17)}};
 const driverSource={kind:'player',room:'street',cid:driver.cid,generation:1,revision:6,sourceReceiptId:'isolated-driver-source'},
 victimSource={kind:'registered-npc',room:'street',cid:victim.cid,generation:1,revision:8,sourceReceiptId:'isolated-victim-source'};
 const vehicleSource={...driver.caravan,parkingRevision:5,sourceReceiptId:'isolated-title-source',
  motionTitleKey:parkingMotionKey(driver.caravan,driver)};
 delete vehicleSource.vehicleParking;delete vehicleSource.insuredUntil;
 const state={frame,driver,victim,driverSource,victimSource,vehicleSource,eventConsumed:false};
 const event={source:'server-owned-civil-road-contact-v1',kind:'accepted-ordinary-road-contact',verified:true,
  id:'b'.repeat(64),sequence:11,load:'heavy',impactUnits:100,frame:{...frame},driver:{...driverSource},
  victim:{...victimSource},vehicle:{...vehicleSource}};
 return {state,event,clock};
}
const run=f=>prepare(f.state,f.event,f.clock,owner);
const deny=(fix,reason)=>{
 const f=setup();fix(f);const snapshot=structuredClone(f.state),r=run(f);
 assert.equal(r.ok,false,reason);assert.equal(r.writes,0);assert.equal(r.formalMutationEligible,false);
 assert.equal(r.reason,reason);assert.deepEqual(f.state,snapshot);
};
test('isolated candidate composes exactly one original condition integer and one original formal torso-shield-HP state',()=>{
 const f=setup(),before=structuredClone(f.state),r=run(f);
 assert.equal(r.ok,true);assert.equal(r.writes,0);assert.equal(r.formalMutationEligible,false);
 assert.equal(r.requiresAtomicOriginalOwnerCommit,true);assert.equal(r.expected.eventId,f.event.id);
 assert.equal(r.nextDriver.caravan.condition,93-Math.ceil(collisionDurabilityLoss(100)));
 assert.equal(r.nextDriver.wallet,77);assert.deepEqual(r.nextDriver.caravan.vehicleParking,before.driver.caravan.vehicleParking);
 assert.equal('durability' in r.nextDriver.caravan,false);
 // Existing trusted formal heavy-contact policy is 27 total: modern
 // torso absorbs 5, natural 15, and remaining 7 enters existing HP.
 assert.equal(r.nextVictim.health,91);assert.equal(r.nextVictim.vitals.natural,0);
 assert.equal(r.nextVictim.vitals.armor.torso.durability,0);
 for(const k of ['head','legs'])assert.deepEqual(r.nextVictim.vitals.armor[k],before.victim.vitals.armor[k]);
 for(const k of ['protection','riotShield'])assert.deepEqual(r.nextVictim.vitals[k],before.victim.vitals[k]);
 assert.equal(r.nextVictim.sceneHazard.contact.sequence,f.event.sequence);
 assert.deepEqual(f.state,before);
 // An identical computation is only a candidate again, not an actual
 // debit. The owner must conditionally consume ONE event for both records.
 assert.deepEqual(run(f),r);
});
test('legacy torso coverage is worn, a different valid slot and held shield are not silently reassigned',()=>{
 let f=setup();delete f.state.victim.vitals.armor;
 f.state.victim.vitals.protection=piece('legacy-torso',12);let r=run(f);
 assert.ok(r.ok);assert.equal(r.nextVictim.vitals.protection.durability,0);
 assert.equal(r.nextVictim.vitals.natural,0);assert.equal(r.nextVictim.health,98);
 f=setup();delete f.state.victim.vitals.armor;
 r=run(f);assert.ok(r.ok);assert.deepEqual(r.nextVictim.vitals.protection,f.state.victim.vitals.protection);
 assert.equal(r.nextVictim.health,86);assert.equal(r.nextVictim.vitals.natural,0);
 assert.deepEqual(r.nextVictim.vitals.riotShield,f.state.victim.vitals.riotShield);
});
test('anonymous and third-life, expired or mismatched owner evidence cannot be a formal event',()=>{
 const f=setup();
 for(const a of [undefined,Symbol('external capability'),{}])assert.equal(prepare(f.state,f.event,f.clock,a).reason,'owner-required');
 deny(x=>{x.event.source='browser-vehicle-contact';},'verified-event-required');
 deny(x=>{x.state.victim.modelOnly=true;},'subject-changed');
 deny(x=>{x.state.victim.formalPresence=false;},'subject-changed');
 deny(x=>{x.state.victimSource.kind='anonymous-model';x.event.victim.kind='anonymous-model';},'subject-changed');
 deny(x=>{x.state.victim.generation=2;},'subject-changed');
 deny(x=>{x.event.victim.sourceReceiptId='other-receipt';},'subject-changed');
 deny(x=>{x.state.driverSource.room='indoor';x.event.driver.room='indoor';},'subject-changed');
 deny(x=>{x.state.driver.caravan.vehicleInstanceId='other-title';},'title-changed');
 deny(x=>{x.state.driver.caravan.vehicleParking.revision++;},'title-changed');
 deny(x=>{x.state.driver.caravan.condition--;},'title-changed');
 deny(x=>{x.state.driver.caravan.insuredUntil=x.clock.worldMs;},'title-changed');
 deny(x=>{x.event.frame.topologyHash='b'.repeat(64);},'frame-changed');
 deny(x=>{x.clock.worldMs++;},'frame-changed');
 deny(x=>{x.clock.paused=true;},'frame-changed');
 deny(x=>{x.state.eventConsumed=true;},'event-replayed');
 deny(x=>{delete x.state.eventConsumed;},'event-replayed');
 deny(x=>{x.state.acceptedEventId=x.event.id;},'event-replayed');
});
test('successful candidate at low HP preserves life and no replay of its original contact sequence',()=>{
 const f=setup();f.state.victim.health=3;f.state.victim.vitals.natural=0;f.event.load='severe';
 const r=run(f);assert.ok(r.ok);assert.equal(r.nextVictim.health,1);assert.equal(r.injury,'requires-care');
 assert.equal(r.nextVictim.cid,f.state.victim.cid);assert.equal(r.nextVictim.generation,f.state.victim.generation);
 assert.equal(r.nextVictim.deceased,undefined);
 const after={...f.state,victim:r.nextVictim,driver:r.nextDriver,vehicleSource:{...f.state.vehicleSource,condition:r.nextDriver.caravan.condition}};
 const laterEvent={...f.event,vehicle:{...after.vehicleSource}};
 // Even without the required future atomic owner consumption stamp, the
 // existing victim contact cursor independently rejects reuse.
 assert.equal(prepare(after,laterEvent,f.clock,owner).reason,'contact-not-applicable');
 assert.equal(prepare({...f.state,victim:{...f.state.victim,health:0}},f.event,f.clock,owner).reason,'subject-changed');
});
