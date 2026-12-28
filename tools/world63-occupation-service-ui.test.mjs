import test from 'node:test';import assert from 'node:assert/strict';
import {explicitOccupationServicePilot,servicePilotIdentity,normalizeServiceCareer,createOccupationServicePilotPanel} from '../site/city2d-occupation-service-pilot.js';
const id='local-10631-10691-0';
const raw=(kind='clinic')=>({ok:true,scope:'isolated-nonplayer-v1',formal:false,synthetic:true,kind,doctorSelection:id,
 career:{localId:id,name:'隔离医生',state:'eligible-offer',roleLabel:'医生',offer:{role:'医生',wagePerShift:12,currency:'联邦币'},actualWagesPaid:0},
 scene:null,clinic:null,capabilities:['seek-work']});
test('server marker plus matching unique explicit query required; neither cross-role nor old shared teacher route',()=>{
 assert.ok(explicitOccupationServicePilot('?pop-clinic-pilot=1','clinic'));assert.ok(explicitOccupationServicePilot('?pop-cleaning-pilot=1','cleaning'));
 for(const [q,m] of [['?pop-clinic-pilot=1',null],['?pop-clinic-pilot=1','cleaning'],['?pop-service-pilot=1','clinic'],['?pop-clinic-pilot=1&pop-cleaning-pilot=1','clinic'],['?pop-clinic-pilot=1&pop-clinic-pilot=1','clinic'],['?pop-clinic-pilot=1&pop-pilot=1','clinic'],['?pop-clinic-pilot=0','clinic'],['','clinic']])assert.equal(explicitOccupationServicePilot(q,m),false)
});
test('no mount or network without dual user/page admission',async()=>{
 let requests=0;for(const [a,q,m] of [[false,'?pop-clinic-pilot=1','clinic'],[true,'?pop-clinic-pilot=1',null],[true,'?pop-cleaning-pilot=1','clinic'],[true,'','clinic']]){
  const panel=createOccupationServicePilotPanel({admitted:()=>a,search:()=>q,marker:()=>m,send:async()=>{requests++;throw Error('unexpected fetch')}});
  assert.equal(await panel.mount({isConnected:true}),false)
 }
 assert.equal(requests,0)
});
test('fixed server kind/actor validated; mixed selection and unsupported capability rejected',()=>{
 assert.deepEqual(servicePilotIdentity(raw()),{kind:'clinic',id});
 for(const mutate of [x=>x.formal=true,x=>x.synthetic=false,x=>x.kind='unknown',x=>x.doctorSelection='forged',x=>x.workerSelection=id,x=>x.career.localId='local-1-2-3',x=>x.capabilities=['settle-wage'],x=>x.capabilities=['cleaning-start'],x=>x.career.roleLabel='教师']){
  const x=raw();mutate(x);assert.equal(servicePilotIdentity(x),null)
 }
});
test('adapter reuses exact existing career schema; no invented employment/paid wage; only existing allowed basic actions',()=>{
 const x=raw(),v=normalizeServiceCareer(x);assert.deepEqual(v.actors[0].actions,['seek-work']);assert.equal(v.actors[0].occupation,null);assert.equal(v.actors[0].actualWagesPaid,null);
 x.capabilities=[];assert.deepEqual(normalizeServiceCareer(x).actors[0].actions,[]);
 x.career.state='employed-in-pilot';x.career.offer=null;x.capabilities=['start-commute'];
 const a=normalizeServiceCareer(x).actors[0];assert.equal(a.occupation,'医生');assert.deepEqual(a.actions,['start-commute']);
});
test('actual scheduled scene required for readiness; unknown or spoofed scene may not open actions',()=>{
 const x=raw();x.career.state='employed-in-pilot';x.career.offer=null;x.capabilities=['wait-for-shift'];
 x.scene={phase:'arrived',room:'district-1-4:1',position:[420,250],walkedMetres:48,routeMetres:48,waitMs:0,seq:5,crossedDoors:2,sceneRevision:7,worldMs:1,motionMs:1,
 confirmedOnDuty:false,waitingForShift:true,scheduledNow:false,clock:'private-discrete-test-clock',formal:false,externalTrafficSimulated:false};
 assert.deepEqual(normalizeServiceCareer(x).actors[0].actions,['wait-for-shift']);
 x.scene.localId='local-1-2-3';assert.equal(normalizeServiceCareer(x),null);delete x.scene.localId;x.scene.scheduledNow=true;assert.deepEqual(normalizeServiceCareer(x).actors[0].actions,[])
});
test('transport cannot switch service kind from trusted page marker',async()=>{
 let calls=0;const panel=createOccupationServicePilotPanel({admitted:()=>true,search:()=>'?pop-cleaning-pilot=1',marker:()=>'cleaning',
 send:async(path)=>{calls++;assert.equal(path,'/api/world/world63/pop-service-pilot/cleaning');return Response.json(raw())}});
 assert.equal(await panel.mount({isConnected:true}),false);assert.equal(calls,1)
});
