import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {pathToFileURL} from 'node:url';
const {readLocalFormalPopScene,formalPopSceneAuthority}=process.env.COMMITTED_SCENE_EXACT_RUNTIME?await import(pathToFileURL(process.env.COMMITTED_SCENE_EXACT_RUNTIME).href):await import('./world63-pop-formal-local-scene.mjs');
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {createAppendSceneReadRuntime} from './pop-formal-append-scene-runtime.mjs';
import {committedSceneOrdinals} from './world63-pop-committed-local-scene.mjs';
test('actual surveyed 喜乐城 map geometry: dense route cache grows only proven distinct public visual plans without cold-path burst',{timeout:100000},async t=>{
 const day=86400000,worldMs=20000*day-28800000+12*3600000+300000,scope={epochId:'national-initial-world.formal.v2',epochAt:worldMs-day,worldVersion:7,worldMs,sceneRevision:4,topologyRevision:2};
 const map=expand(region(simulate(0)),0,()=>{}),position=[7899440,8330401],district=formalDistrictAtScene(...position,0),d=populationIndexInfo().districts.find(q=>q.district===district);assert.ok(d);
 const lookup={rs:[[d.ordinalFirst,d.ordinalLast]],prefix:[d.population],total:d.population,approvalId:'synthetic-append',planHash:'synthetic-plan',append:true},helper=createAppendSceneReadRuntime(()=>null),appendScene={...helper,readShard:async(_,__,id)=>id===district?lookup:null,stillActive:async()=>true,readAdmission:async()=>null};
 // Synthetic receipt proof provider only for route integration. Actual native
 // D1 proof and revocation checks are tested separately with real persisted rows.
 const reader={dense:true,ordinals:o=>committedSceneOrdinals(o,8),prepare:async()=>{},find:async(ordinal,o)=>({ordinal,cid:await generatedFormalCidProposal({...scope,ordinal}),generation:1,originDistrict:o.district,stateId:'a'.repeat(64),receiptId:'b'.repeat(64),stateHash:'c'.repeat(64),tickHash:'d'.repeat(64),asOfWorldMs:worldMs,activity:'social',label:'模拟社会活动（非实际到访）',formalPresence:false,rightsAuthority:false}),stillActiveMany:async p=>new Set(p.map(x=>x.ordinal))};
 const db={prepare(sql){return {bind(...args){return {first:async()=>sql.includes('ranges_json')?{ranges_json:JSON.stringify([[d.ordinalFirst,d.ordinalFirst]]),plan_hash:'fixture-prior',approval_id:'fixture-prior',world_version:7}:null}},first:async()=>({version:7,request_id:scope.epochId,world_ms:scope.epochAt})}}};
 const visibleTiles=[];for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)visibleTiles.push(map.at((column(position[0])+u)*width+width/2,originY(row(position[1])+v)+220));
 const input={map,observer:{room:'street',city:0,position,worldVersion:7,worldMs,sceneRevision:4},visibleTiles,scope,readAdmission:async()=>null,appendScene,committedScene:reader,publicVisual:true};
 let max=0,counts=[],last;for(let i=0;i<8;i++){const p=await readLocalFormalPopScene(db,input,formalPopSceneAuthority);assert.equal(p.ok,true,JSON.stringify(p));assert.ok(p.committedColdRouteComputations<=6);assert.ok(p.modelPlans.length<=48);assert.equal(new Set(p.modelPlans.map(x=>x.registeredCid)).size,p.modelPlans.length);assert.ok(p.modelPlans.every(x=>x.committedRoutine?.simulationOnly&&x.formalPresence===false));counts.push({plans:p.modelPlans.length,visible:p.entities.length,cold:p.committedColdRouteComputations});max=Math.max(max,p.modelPlans.length);last=p;if(p.committedColdRouteComputations===0)break}
 assert.ok(max>12,'dense ready plans must actually grow beyond legacy cap');
 for(const p of last.modelPlans)for(const [x,y]of p.pathPoints){const tile=map.at(x,y);assert.ok(!tile.water&&!tile.lake&&!tile.network?.tunnel);assert.equal(pedestrianRoadPlace(tile,x,y),null);assert.equal(!!blocker('street',x,y,map,true),false)}
 t.diagnostic(JSON.stringify({actualMap:true,viewport:position,district,counts,actualLegalPublicPaths:true,syntheticProofProvider:true,exactPackedRuntime:!!process.env.COMMITTED_SCENE_EXACT_RUNTIME,productionWrites:0}));
});
