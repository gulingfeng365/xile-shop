import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneCondition} from './player-scene-condition.mjs';
import {world63LifePolicy,world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';

const person={cid:'person-fixture',generation:2,health:100,fitness:50};
const minute=60_000;
function apply(actor,proof,clock={paused:false,rate:50,worldMs:proof.at},policy=world63LifePolicy){
 return applyWorld63SceneVitals(actor,{cid:actor.cid,generation:actor.generation,...proof},clock,policy);
}
const contact=(sequence,at,load='heavy')=>({kind:'contact',sequence,at,load});
const water=(sequence,from,at,depth='deep')=>({kind:'water',sequence,from,at,depth});

test('gear absorbs a verified contact, shield absorbs the rest, and severe events produce no death',()=>{
 const original={...person,vitals:{natural:30,protection:{key:'owner-gear-fixture',max:12,durability:12}}};
 const one=apply(original,contact(1,100));
 assert.deepEqual(sceneCondition(one.actor,100),{health:{value:100,max:100},shield:{value:15,max:42},swimTrained:false,protection:{value:0,max:12}});
 assert.equal(one.actor.vitals.protection.durability,0);
 assert.equal(original.vitals.protection.durability,12);
 const two=apply(one.actor,contact(2,200,'severe'));
 assert.equal(two.injury,'minor');
 assert.equal(two.actor.health,49);
 const three=apply(two.actor,contact(3,300,'severe'));
 assert.equal(three.injury,'requires-care');
 assert.equal(three.actor.health,1);
 const snapshot=world63LifeSnapshot({people:{p:original}});
 assert.equal(world63LifeUnchanged(snapshot,{people:{p:three.actor}}),true);
 assert.equal(three.actor.cid,original.cid);
 assert.equal(three.actor.generation,original.generation);
 assert.equal(three.actor.deceased,undefined);
 const oldDead={...person,health:0,incident:{stage:'dead'}};
 assert.equal(apply(oldDead,contact(1,100)).actor,oldDead);
});

test('verified contiguous deep water affects untrained people; effective same-life training matters',()=>{
 const gear={key:'protective-layer',max:25,durability:25};
 const current={...person,vitals:{natural:0,protection:gear}};
 const trained={...current,swimming:{actorCid:current.cid,generation:2,trained:true,certifiedAt:0}};
 const splits=[water(1,0,2*minute),water(2,2*minute,5*minute)];
 const swim=(a,samples)=>samples.reduce((b,e)=>apply(b,e).actor,a);
 const a=swim(current,splits),b=swim(trained,splits);
 assert.equal(a.health,88);
 assert.equal(a.vitals.protection.durability,25);
 assert.equal(b.health,100);
 assert.equal(swim({...trained,swimming:{...trained.swimming,generation:1}},splits).health,88);
 const recovered=apply(a,{kind:'care',sequence:1,at:6*minute,care:'assisted-recovery'});
 assert.equal(recovered.injury,'none');
 assert.equal(recovered.actor.health,100);
 assert.equal(recovered.actor.vitals.natural,10);
 assert.equal(recovered.actor.vitals.protection.durability,25);
});

test('dry or missing intervals do not cause catch-up harm; overlapping, replayed and late proofs do not apply',()=>{
 const first=apply(person,water(1,0,4*minute));
 assert.equal(first.actor.vitals.natural,30);
 for(const proof of [water(1,0,4*minute),water(2,3*minute,5*minute),water(2,4*minute,90*minute)]){
  assert.equal(apply(first.actor,proof).actor,first.actor);
 }
 const dry=apply(first.actor,water(2,4*minute,5*minute,'shore')).actor;
 assert.equal(apply(dry,water(3,5*minute,9*minute)).actor.vitals.natural,30);
 assert.equal(apply(first.actor,water(2,9*minute,11*minute)).actor.vitals.natural,30);
 const care=apply(dry,{kind:'care',sequence:1,at:9*minute,care:'assisted-recovery'}).actor;
 assert.equal(apply(care,contact(1,8*minute)).reason,'stale-or-replayed');
});

test('paused, client-shaped, cross-life and invalid proof markers leave state untouched',()=>{
 const proof=contact(1,100);
 for(const [p,c,policy] of [
  [proof,{paused:true,rate:50,worldMs:100},world63LifePolicy],
  [proof,{paused:false,rate:50,worldMs:99},world63LifePolicy],
  [proof,{paused:false,rate:1,worldMs:100},world63LifePolicy],
  [proof,{paused:false,rate:50,worldMs:100},{...world63LifePolicy}],
  [{...proof,cid:'different'},undefined,world63LifePolicy],
  [{...proof,generation:1},undefined,world63LifePolicy],
  [{kind:'contact',at:100},undefined,world63LifePolicy],
  [contact(1,100,{load:66}),undefined,world63LifePolicy],
  [{...proof,kind:'care'},undefined,world63LifePolicy]
 ]){
  const candidate=apply(person,p,c,policy);
  assert.equal(candidate.applied,false);
  assert.equal(candidate.actor,person);
 }
});
