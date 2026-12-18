import assert from 'node:assert/strict';
import test from 'node:test';
import {ordinaryRoadTitle,transitionVehicleControl,vehicleControlStatus} from './vehicle-control-dispute.mjs';
import {fleetPlate} from '../../site/city2d-fleet.js';

const actor='world-fictional-alex',other='world-fictional-jules',scope='a'.repeat(64),otherScope='b'.repeat(64);
function fake(){
 const contract={model:0,city:0,plate:fleetPlate(0,9),purchased:900,rentedUntil:9000,condition:100};
 const state={now:1000,people:{[actor]:{caravan:contract},[other]:{}},firms:[]};
 const title=ordinaryRoadTitle(state,actor,scope),vehicle={mode:'road-private',key:title.key,revision:3,
  stationary:true,activeService:false,occupants:0,npcCurrentDriver:true};
 const checked={title,actorScope:scope,vehicle,atVehicle:true,now:state.now,paused:false,newCaseId:'game-cas-0001'};
 return {contract,state,title,checked}
}
const start=f=>transitionVehicleControl(null,{op:'open'},f.checked);
const review=(record,phase='approved')=>({caseId:record.caseId,actorScope:record.actorScope,vehicleKey:record.vehicleKey,
 vehicleRevision:record.vehicleRevision,at:record.updatedAt+5,phase});
const resolve=(record,checked)=>transitionVehicleControl(record,{op:'resolve',caseId:record.caseId,revision:record.revision},checked);

test('canonical formal sedan title is current and only the same owner or renter may establish it',()=>{
 const f=fake();
 assert.notEqual(f.title,null);
 assert.equal(ordinaryRoadTitle(f.state,other,otherScope),null);
 f.state.now=f.contract.rentedUntil;
 assert.equal(ordinaryRoadTitle(f.state,actor,scope),null);
 f.state.now=1000;f.state.people[actor].ride={number:1};
 assert.equal(ordinaryRoadTitle(f.state,actor,scope),null);
});
test('valid fictional operator review is required; possession and queued requests never grant control',()=>{
 const f=fake(),snapshot=structuredClone(f.state),opened=start(f);
 assert.equal(opened.code,'pending');
 assert.equal(vehicleControlStatus(opened.record,f.checked).active,false);
 assert.equal(resolve(opened.record,f.checked).code,'awaiting-operator');
 const confirmed={...f.checked,now:1005,review:review(opened.record)};
 const completed=resolve(opened.record,confirmed);
 assert.equal(completed.code,'controlled');
 assert.deepEqual(completed.record.history,[{phase:'pending',at:1000},{phase:'controlled',at:1005}]);
 assert.deepEqual(f.state,snapshot);
 assert.deepEqual(vehicleControlStatus(completed.record,confirmed),
  {caseId:opened.record.caseId,phase:'controlled',reaction:'operator-approved-handoff',active:true});
 assert.equal(vehicleControlStatus(completed.record,{...confirmed,now:f.title.expires}).active,false);
});
test('another actor, changed vehicle, new occupants and ordinary service cannot gain control',()=>{
 const f=fake(),opened=start(f).record,verified={...f.checked,now:1005,review:review(opened)};
 assert.equal(resolve(opened,{...verified,actorScope:otherScope}).record,null);
 assert.equal(resolve(opened,null).record,null);
 assert.equal(resolve(opened,{...verified,paused:true}).record,null);
 assert.equal(vehicleControlStatus(opened,{...verified,actorScope:otherScope}),null);
 assert.equal(resolve(opened,{...verified,vehicle:{...verified.vehicle,revision:4}}).code,'declined');
 assert.equal(resolve(opened,{...verified,atVehicle:false}).code,'awaiting-operator');
 assert.equal(resolve(opened,{...verified,review:{...review(opened,'declined'),at:999}}).code,'awaiting-operator');
 for(const unsafe of [{occupants:1},{activeService:true},{stationary:false},{npcCurrentDriver:false}]){
  assert.equal(resolve(opened,{...verified,vehicle:{...verified.vehicle,...unsafe}}).code,'awaiting-operator');
 }
});
test('public modes can record the abstract refusal but cannot borrow private-road control',()=>{
 const f=fake();
 for(const mode of ['road-taxi','road-bus','coach','tram','metro','rail','boat','air']){
  const checked={...f.checked,vehicle:{...f.checked.vehicle,mode}};
  const result=transitionVehicleControl(null,{op:'open'},checked);
  assert.equal(result.code,'declined');
  assert.equal(vehicleControlStatus(result.record,checked).active,false);
 }
});
test('explicit simulated refusal and release leave only a private neutral record',()=>{
 const f=fake(),opened=start(f).record;
 const refused=resolve(opened,{...f.checked,now:1005,review:review(opened,'declined')});
 assert.equal(refused.code,'declined');assert.equal(refused.record.reaction,'driver-declined');
 assert.equal(transitionVehicleControl(opened,{op:'release',caseId:opened.caseId,revision:0},f.checked).changed,false);
 const released=transitionVehicleControl(opened,{op:'release',caseId:opened.caseId,revision:1},f.checked);
 assert.equal(released.code,'released');
 assert.equal(Object.hasOwn(vehicleControlStatus(released.record,f.checked),'actorScope'),false);
});
