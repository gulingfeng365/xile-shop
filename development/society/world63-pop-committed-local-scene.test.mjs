import {test} from 'node:test';
import assert from 'node:assert/strict';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {makeNationalQualificationRanges,previousWindows} from './world63-pop-national-600k-ranges.mjs';
import {committedSceneOrdinals,annotateCommittedScenePlan} from './world63-pop-committed-local-scene.mjs';
import {sampleFormalVisualPlan} from '../../site/city2d-formal-local-scene-render.js';
import {createFormalLocalSceneOverlay,formatFormalLocalSceneStatus} from '../../site/city2d-formal-local-scene-overlay.js';
test('stable fixed nationwide rank slices do not duplicate a CID across tile origins',()=>{
 const ds=populationIndexInfo().districts,seen=new Set(),ranges=[...previousWindows.map(([originDistrict,firstOrdinal,lastOrdinal])=>({originDistrict,firstOrdinal,lastOrdinal})),...makeNationalQualificationRanges()];
 let checked=0;
 for(const d of ds){for(let i=0;i<7;i++)for(let s=0;s<3;s++){
  const o={district:d.district,city:d.city,index:i,count:7,slot:s,slots:3,anchorKey:'fixed-'+d.district},ids=committedSceneOrdinals(o);
  assert.deepEqual(committedSceneOrdinals(o),ids);assert.ok(ids.length<=4);
  for(const id of ids){assert.ok(!seen.has(id));seen.add(id);assert.ok(ranges.some(r=>r.originDistrict===d.district&&id>=r.firstOrdinal&&id<=r.lastOrdinal));checked++}
 }}
 assert.equal(ds.length,296);assert.ok(checked>18000);assert.deepEqual(committedSceneOrdinals({district:'forged',index:0,count:1}),[]);
});
test('existing visual sampler renders only scoped committed model state; stale or forged claims disappear',async()=>{
 const day=86400000,worldMs=20000*day-28800000+12*3600000,epochAt=worldMs-day,scope={epochId:'fixture',epochAt,worldVersion:2,worldMs,sceneRevision:1,topologyRevision:1},ordinal=2000,cid='npc-cid-fixture',district='fixture-district';
 const plan={source:'admitted-npc-model-scene-v1',ordinal,registeredCid:cid,registeredGeneration:1,admissionRange:'append',originDistrict:district,originCity:1,...scope,calendarDay:20000,formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,departureLocalMs:12*3600000,returnLocalMs:12*3600000+360000,travelMs:10000,publicWaitMs:120000,routeUnits:280,pace:28,phase:'公共步行',pathPoints:[[0,0],[280,0]],originAnchor:{type:'街区公共步行点',confirmedHome:false},destination:{type:'public-visit',name:'公共入口',confirmedAssignment:false,confirmedEnrollment:false,confirmedPurchase:false}};
 const proof={ordinal,cid,generation:1,originDistrict:district,activity:'social',label:'模拟社会活动（非实际到访）',asOfWorldMs:worldMs,tickHash:'e'.repeat(64),formalPresence:false,rightsAuthority:false};
 const dto=annotateCommittedScenePlan(plan,proof);assert.ok(dto);assert.equal(annotateCommittedScenePlan(plan,{...proof,cid:'wrong'}),null);
 const p=sampleFormalVisualPlan(dto,{...scope,worldMs:worldMs+5000});assert.equal(p.x,140);assert.equal(p.formalPresence,false);assert.equal(p.interactable,false);assert.equal(p.home,null);assert.equal(p.job,null);assert.equal(p.committedRoutine.activity,'social');
 assert.equal(sampleFormalVisualPlan({...dto,committedRoutine:{...dto.committedRoutine,actualLocation:true}},scope),null);
 assert.equal(sampleFormalVisualPlan({...dto,committedRoutine:{...dto.committedRoutine,asOfWorldMs:worldMs-day-1}},scope),null);
 const reply={ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,actualAttendanceAdded:0,scope,viewerScope:'fixture-viewer-scope',viewerCid:'fixture-viewer',viewerGeneration:1,viewport:{x:0,y:0},modelPlans:[dto]};
 let calls=0;const overlay=createFormalLocalSceneOverlay({fetcher:async()=>{calls++;return Response.json(reply)},now:()=>0}),ctx={active:true,actorScope:reply.viewerScope,readScope:reply.viewerScope,cid:reply.viewerCid,generation:1,worldVersion:2,worldMs:worldMs+5000,x:0,y:0,topology:1};
 overlay.update(ctx);await new Promise(r=>setImmediate(r));assert.equal(overlay.update(ctx)[0].registeredCid,cid);assert.equal(calls,1);assert.equal(overlay.status().committedPlans,1);assert.match(formatFormalLocalSceneStatus(overlay.status(),1,1,1),/已提交日程可见 1/);
});

test('actual mapped settlement has a bounded fixed nonempty committed candidate set, unlike encompassing geographic rectangle',async()=>{
 const {region,simulate,width,originY,column,row}=await import('../../site/city2d-region.js');
 const {expand}=await import('../../site/city2d-roam.js'),{formalLocalSceneTileOrigin}=await import('./world63-pop-formal-local-scene.mjs');
 const m=expand(region(simulate(0)),0,()=>{}),x=7899440,y=8330401,seen=new Set();
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
  const tile=m.at((column(x)+u)*width+width/2,originY(row(y)+v)+220),o=formalLocalSceneTileOrigin(tile);assert.ok(o);
  const ids=committedSceneOrdinals(o);assert.ok(ids.length>0&&ids.length<=4);
  for(const id of ids){assert.ok(!seen.has(id));seen.add(id)}
 }
 assert.equal(seen.size,36);
});

test('graduated renderer keeps unique cap, normal legacy shape, and sheds overload',async()=>{
 const {createCommittedSceneDensityBudget}=await import('../../site/city2d-committed-scene-density.js'),budget=createCommittedSceneDensityBudget();
 const plans=Array.from({length:48},(_,i)=>({registeredCid:'fixture-'+i,x:i,y:i,formalPresence:false,solid:false,interactable:false,committedRoutine:{}}));
 const get=(stamp,width=1280,height=800,dense=true)=>budget.select([...plans,plans[0]],{stamp,viewportWidth:width,viewportHeight:height,x:0,y:0,dense});
 assert.equal(get(0).length,12);for(let i=1;i<160;i++)get(i*16.7);assert.equal(get(160*16.7).length,48);
 assert.equal(get(161*16.7,390,844).length,24);
 for(let i=162;i<220;i++)get(161*16.7+(i-161)*72,390,844);assert.equal(get(161*16.7+59*72,390,844).length,12);
 assert.equal(get(0,1280,800,false).length,12);
 assert.equal(new Set(get(0).map(x=>x.registeredCid)).size,get(0).length);
});
