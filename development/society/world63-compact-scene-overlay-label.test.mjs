import test from 'node:test';
import assert from 'node:assert/strict';
import {createFormalLocalSceneOverlay,formatFormalLocalSceneStatus} from '../../site/city2d-formal-local-scene-1132-single-layer.js';
test('single-layer valid model activity label and unknown count, same pose and no rights',async()=>{const DAY=86400000,depart=12*3600000,wm=20000*DAY-28800000+depart+2500,scope={worldVersion:3,worldMs:wm,epochAt:wm-10000,epochId:'test',sceneRevision:1,topologyRevision:2,scheduleOffsetMs:0};const evidence={source:'formal-compact-model-activity-evidence-v1',status:'committed-at-processed-cursor',modelIntent:'livelihood_planning',asOfWorldMs:wm-1000,simulationOnly:true,actualPresence:false,rightsAuthority:false};const plan={source:'admitted-npc-model-scene-v1',formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,registeredCid:'npc-cid-'+'a'.repeat(64),registeredGeneration:1,ordinal:1,epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:3,sceneRevision:1,topologyRevision:2,calendarDay:20000,scheduleOffsetMs:0,pathPoints:[[0,0],[100,0]],routeUnits:100,travelMs:5000,pace:20,publicWaitMs:120000,departureLocalMs:depart,returnLocalMs:depart+250000,originAnchor:{type:'街区公共步行点'},destination:{type:'public-visit',name:'公共入口'},phase:'场景计划',originCity:0,originDistrict:'fixture',admissionRange:'append',compactActivityEvidence:evidence};
const forged={...plan,ordinal:2,registeredCid:'npc-cid-'+'b'.repeat(64),compactActivityEvidence:{...evidence,actualPresence:true}},packet={ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,actualAttendanceAdded:0,addedPopulation:0,viewerScope:'viewer',viewerCid:'player',viewerGeneration:1,scope,viewport:{x:0,y:0},modelPlans:[plan,forged]};const overlay=createFormalLocalSceneOverlay({fetcher:async()=>Response.json(packet),now:()=>0,schedule:()=>1,cancel:()=>{}}),input={active:true,actorScope:'viewer',cid:'player',generation:1,readScope:'viewer',worldVersion:3,worldMs:wm,x:0,y:0,topology:'fixture'};overlay.update(input);await new Promise(r=>setImmediate(r));const out=overlay.update(input),status=overlay.status();assert.equal(out.length,2);assert.equal(out[0].x,50);assert.equal(out[0].y,0);assert.equal(out[0].formalPresence,false);assert.equal(out[0].solid,false);assert.equal(out[0].interactable,false);assert.match(out[0].activity,/已提交模型：生计筹划（非就业）/);assert.equal(out[1].compactActivityEvidence,undefined);assert.equal(status.compactActivityPlans,1);assert.equal(status.compactActivityUnknown,1);assert.match(formatFormalLocalSceneStatus(status,2),/已提交模型活动 1 \/ 2（未知 1）/);const moved=overlay.update({...input,worldVersion:4});assert.equal(moved[0].compactActivityEvidence.status,'committed-historical');overlay.update({...input,actorScope:'other',readScope:'other',cid:'other'});assert.equal(overlay.status().compactActivityPlans,0);});

test('workday sample is anonymous, expires from request start and grants no interaction',async()=>{
 const scope={worldVersion:7,worldMs:8000,epochId:'fixture',epochAt:1,sceneRevision:2,topologyRevision:3};
 const input={active:true,actorScope:'viewer',cid:'player',generation:1,readScope:'viewer',worldVersion:7,
  worldMs:8000,x:500,y:600,topology:'map'};
 const packet={ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,
  actualAttendanceAdded:0,addedPopulation:0,viewerScope:'viewer',viewerCid:'player',viewerGeneration:1,
  scope,viewport:{x:500,y:600},modelPlans:[]};
 for(const [change,expected] of [[{},1],[{ttl:2501},0],[{x:2100},0],[{dir:0},0]]){
  let time=10;
  const overlay=createFormalLocalSceneOverlay({now:()=>time,fetcher:async()=>Response.json({...packet,
   workdayWalk:{x:540,y:620,dir:-1,ttl:2000,cid:'private',...change}})});
  overlay.update(input);
  await new Promise(resolve=>setImmediate(resolve));
  const people=overlay.update(input);
  assert.equal(people.length,expected);
  if(expected){
   assert.equal(people[0].interactable,false);
   assert.equal(people[0].formalPresence,false);
   assert.ok(!JSON.stringify(people).includes('private'));
  }
  time=2010;
  assert.deepEqual(overlay.update(input),[]);
  overlay.clear();
 }
});
