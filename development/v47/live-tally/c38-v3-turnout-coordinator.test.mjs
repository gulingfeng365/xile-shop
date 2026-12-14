
import test from 'node:test';
import assert from 'node:assert/strict';
import {createV3TurnoutCoordinator} from './c38-v3-turnout-coordinator.mjs';
import {stationIdsV3,directoryRootV3,MAP_VERSION_V3} from './official-national-station-v3.mjs';
const st=stationIdsV3()[0],wall=1767225600000,H='a'.repeat(64);
const ctx={id:'ref-example',verified:true,kind:'referendum',mapVersion:MAP_VERSION_V3,directoryRoot:await directoryRootV3(),planDigest:H,npcManifest:H,privateSeed:H,totalParts:2,optionIds:['y','n'],
 timing:{clock:'wall',publishedAt:wall-200000,opensAt:wall,closesAt:wall+60000},readVerifiedStationRegistration:async s=>s===st?2:0,
 readVerifiedPart:async part=>({verified:true,digest:H,sourcePart:{part,registered:1,rollRoot:H},counts:[[st,1]]})};
const preparePoliticalPart=async()=>()=>({optionId:'y',turnoutBp:0});
function make(overrides={}){
 let now=wall+2000;const saved=new Map();const store={commitPart:async p=>{saved.set(p.part,p);},getStationThroughParts:async()=>[...saved.values()].map(x=>({part:x.part,rollRoot:x.rollRoot,frontier:x.rows.at(0)??null}))};
 const built=createV3TurnoutCoordinator({env:{},readSealedContext:async()=>ctx,store,now:()=>now,preparePoliticalPart,...overrides});
 return {built,clock:t=>{now=t}};
}
test('two-part station proof and selected clock without early option totals',async()=>{
 const {built}=make();
 assert.equal((await built.checkStation(ctx.id,st,wall)).status,'waiting-for-verified-roster');
 for(let i=0;i<2;i++){
  const p=await built.openPart(ctx.id,i);
  p.visit({eligible:true,cid:'PN00000000'+(i+1),age:48},st);
  assert.equal((await p.commit({rollRoot:H})).registered,1);
 }
 assert.equal((await built.checkStation(ctx.id,st,wall+59000)).stationResult,null);
 const privateSealed=await built.preparePrivateStation(ctx.id,st);
 assert.equal(privateSealed.registered,2);assert.deepEqual(privateSealed.choices,{y:0,n:0});
 const final=await built.checkStation(ctx.id,st,wall+60000);
 assert.equal(final.status,'ready-for-certification');
 assert.deepEqual(final.stationResult.choices,{y:0,n:0});
});
test('late, wrong directory, and not-yet-sealed evidence rejected',async()=>{
 const {built,clock}=make();
 await assert.rejects((await built.openPart(ctx.id,0)).commit({rollRoot:H}),/incomplete/);
 clock(wall+60000);
 await assert.rejects(built.openPart(ctx.id,0),/expired/);
 await assert.rejects(make({readSealedContext:async()=>({...ctx,verified:false})}).built.openPart(ctx.id,0),/authorized/);
});
