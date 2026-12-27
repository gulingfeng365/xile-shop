import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sceneCondition} from './player-scene-condition.mjs';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {performFormalClinicCare} from './world63-formal-clinic.mjs';
import {recover} from './habits.mjs';

const minute=60_000;
const firstAt=5*minute,careAt=6*minute,contactAt=7*minute;
const id='fixture-player',firm=4,arrival={room:'district-0-4:1',x:100,y:200};
const before=()=>({cid:'fixture-cid',generation:2,health:12,energy:40,vitals:{natural:0}});
function effect(actor,proof){
 const result=applyWorld63SceneVitals(actor,{cid:actor.cid,generation:actor.generation,...proof},
  {paused:false,rate:50,worldMs:proof.at},world63LifePolicy);
 assert.equal(result.applied,true,result.reason);
 assert.notEqual(result.actor.lifeStatus,'deceased');
 return result.actor;
}
function initialRescue(){
 return effect(before(),{kind:'water',sequence:1,at:firstAt,from:0,depth:'deep'});
}
function clinic(actor,at=careAt){
 const state={now:at,tick:1,people:{[id]:actor},firms:[]};
 state.firms[firm]={city:0,sector:4,open:true,cash:0,stock:2};
 const result=performFormalClinicCare(state,id,firm,'fixture-clinic',{recover,serverSpot:arrival,
  atHospital:(hospital,spot)=>spot.room.split(':')[0]==='district-'+hospital.city+'-'+hospital.sector});
 assert.equal(result.ok,true,result.reason);
 assert.equal(result.receipt.healthAfter,36);
 assert.equal(result.receipt.hospitalPresenceVerified,true);
 return actor;
}
function contact(actor,at=contactAt) {
 return effect(actor,{kind:'contact',sequence:1,at,load:'severe'});
}

test('the committed clinic improvement prevents the old shore-assist notice from resurfacing on unrelated injury',()=>{
 const wounded=initialRescue();
 assert.equal(sceneCondition(wounded,firstAt,true).waterRescue,'assisted-return');
 const saved=JSON.parse(JSON.stringify(clinic(wounded)));
 assert.equal(sceneCondition(saved,careAt,true).health.value,36);
 assert.equal(sceneCondition(saved,careAt,true).waterRescue,undefined);
 const unrelated=contact(saved);
 const bytes=JSON.stringify(unrelated);
 const view=sceneCondition(unrelated,contactAt,true);
 assert.equal(view.health.value,1);
 assert.equal(view.injury,'requires-care');
 assert.equal(view.waterRescue,undefined);
 assert.equal(JSON.stringify(unrelated),bytes,'read projection cannot write health or a receipt');
 for(const field of ['sceneHazard','formalClinicReceipts','cid','generation','requestId','worldMs'])
  assert.equal(Object.hasOwn(view,field),false);
});

test('an earlier, future, cross-life, unverified or malformed receipt cannot dismiss a real own water rescue',()=>{
 const withCare=clinic(initialRescue()),receipt=withCare.formalClinicReceipts[0];
 const committed=initialRescue();
 assert.equal(sceneCondition(committed,contactAt,false).waterRescue,undefined);
 for(const copy of [
  {...receipt,cid:'another-actor'},
  {...receipt,generation:1},
  {...receipt,worldMs:firstAt-1},
  {...receipt,worldMs:firstAt},
  {...receipt,worldMs:contactAt+1},
  {...receipt,formal:false},
  {...receipt,hospitalPresenceVerified:false},
  {...receipt,healthAfter:1},
  {...receipt,healthAfter:'36'},
  {...receipt,schema:'diagnostic'}
 ]) assert.equal(sceneCondition({...committed,formalClinicReceipts:[copy]},contactAt,true).waterRescue,'assisted-return');
});

test('subsequent verified water injury shows its own new shore-assist status',()=>{
 const actor=clinic(initialRescue());
 // Verified water exposure from this separate pool of intervals starts after care.
 const start=careAt+minute;
 let next=actor;
 for(let i=0;i<3;i++) next=effect(next,{kind:'water',sequence:i+2,from:start+i*5*minute,
  at:start+(i+1)*5*minute,depth:'deep'});
 assert.equal(next.health,1);
 assert.ok(next.sceneHazard.rescue.at>careAt);
 assert.equal(sceneCondition(next,next.sceneHazard.rescue.at,true).waterRescue,'assisted-return');
});
