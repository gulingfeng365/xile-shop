import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coachBerthBasis} from './coach-berth-basis.mjs';
// Contract fixture only, not a real T0064 grant or actual new berth.
const input={routeId:'test-only-coach',stopId:'test-only-stop',worldNowMs:300};
const approval={id:'verified-fixture',verified:true,routeId:input.routeId,stopId:input.stopId,
 revision:'fixture-rev',fromMs:100,untilMs:500,revokedAt:null};
const survey={routeId:input.routeId,stopId:input.stopId,revision:'fixture-rev',
 berthKind:'off-road-coach-bay',passengerDoorSide:'vehicle-right',
 coachPose:{position:[100,0],heading:0},passengerDoor:[100,30],
 pedestrianPath:[[25,80],[70,50],[100,30]],guardrail:[[0,50],[70,50]],guardrailOpening:[70,50]};
const call=(grant=approval,ground=survey,params=input)=>coachBerthBasis({...params,approval:grant,survey:ground});
test('no approval, revoked/expired approval or cross-line grant fails closed',()=>{
 assert.equal(call(null).status,'approval-missing');
 assert.equal(call({...approval,verified:false}).status,'approval-invalid');
 assert.equal(call({...approval,routeId:'another-line'}).status,'approval-invalid');
 assert.equal(call({...approval,revokedAt:300}).status,'approval-inactive');
 assert.equal(call(approval,survey,{...input,worldNowMs:500}).status,'approval-inactive');
});
test('missing surveyed path or guarded access fails, as do a stale revision or ordinary road curb',()=>{
 for(const field of ['coachPose','passengerDoor','pedestrianPath','guardrail','guardrailOpening']){
  const partial={...survey};delete partial[field];
  assert.equal(call(approval,partial).status,'survey-incomplete',field);
 }
 assert.equal(call(approval,{...survey,guardrailOpening:[70,45]}).status,'survey-incomplete');
 for(const partial of [{revision:'new-survey'},{berthKind:'street-curb'},{passengerDoorSide:'vehicle-left'},{stopId:'different-stop'}])
  assert.equal(call(approval,{...survey,...partial}).status,'survey-unbound');
});
test('complete basis only qualifies for a geometry check, not boarding, release or fare',()=>{
 assert.deepEqual(call(),{status:'verified-basis',eligibleForPhysicalCheck:true});
});
