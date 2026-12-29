import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat} from '../../site/city2d-map-contract.js';
import {serviceShell,serviceFloor} from '../../site/city2d-rebuild-services.js';
import {floorClear} from '../../site/city2d-rebuild-physics.js';
import {projectSealedShopThreshold as at} from '../../site/city2d-sealed-shop-threshold.js';
import {inspectSealedTravelWindow as travel,inspectSealedShopWindow as shop} from './world63-current-anonymous-phase-window.mjs';
const min=60000;
const clock={epoch:0,openingWorldMs:min};
function findVisit(){
 for(let i=1;i<25;i++){
  const base={...clock,ordinal:i,flag:0,sector:255,route:null};
  for(let m=960;m<1300;m+=7){
   const v=shop({...base,phase:10,target:m*min});
   if(v)return {base,v};
  }
 }
 throw Error('missing fixture retail interval');
}
const {base,v}=findVisit(),{enteredWorldMs:a,leftWorldMs:b}=v;
test('actual model policy recognizes only the continuous shopping interval with exact travel flanks',()=>{
 assert.equal(shop({...base,phase:10,target:a-1}),null);assert.equal(shop({...base,phase:10,target:b}),null);
 assert.deepEqual(shop({...base,phase:1,target:a-1}),v);assert.deepEqual(shop({...base,phase:3,target:b}),v);
 assert.equal(travel({...base,phase:1,target:a-1}).endWorldMs,a);
 assert.equal(travel({...base,phase:3,target:b}).startWorldMs,b);
 assert.equal(travel({...base,phase:10,target:a}),null);
});
function setup(t=a,seal=a,kind='stay'){
 const pin={...mapFormat,revision:'r',manifestDigest:'1'.repeat(64)};
 const scope={epochId:'e',epochAt:0,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)};
 const id='anon-model-'+'a'.repeat(64),spec=serviceShell('shop'),lot={id:'store',district:'D',spec,point:[35,55],sidewalk:[35,65]};
 const floor={level:1,spec,plan:serviceFloor(spec,1)};
 const common={modelId:id,district:'D',city:0,modelOnly:true,formalPresence:false,formalPurchase:false,retailWindow:v};
 const stay={...common,...scope,sealSequence:2,sealAsOfWorldMs:seal,source:'anonymous-sealed-retail-stay-v1',venue:lot.id,sidewalk:lot.sidewalk,door:lot.point,confirmedVisit:false};
 const walk={...common,...scope,source:'anonymous-current-sealed-street-plan-v1',mode:'live-v1',sealAsOfWorldMs:seal,
 sealSequence:2,samplingPartition:'public-only-v1',direction:'outbound',intent:'shopping',startWorldMs:a-15*min,endWorldMs:a,
 formalResidence:false,formalAssignment:false,interactable:false,solid:false,routeProof:'verified-public-walk-no-car-lane-v1',
 destination:{confirmedVisit:false,venue:'store',name:'店'},origin:{confirmedHome:false},pathPoints:[[0,65],lot.sidewalk,lot.point]};
 const plan=kind==='stay'?stay:walk,packet={ok:true,available:true,source:'anonymous-current-street-scene-v1',mode:'live-v1',
 modelOnly:true,formalPresence:false,formalWrites:0,modelPopulation:25000000,actualAttendance:null,actualPositions:null,pin,scope,viewerScope:'private-test',district:'D',sealSequence:2,
 sealAsOfWorldMs:seal,worldMs:seal,plans:kind==='walk'?[walk]:[],retailStays:kind==='stay'?[stay]:[],samplingPolicy:'public-only-v1'};
 const view={active:true,mode:'live-v1',scene:'floor',viewerScope:'private-test',district:'D',city:0,venue:'store',
 pin,level:1,worldMs:t,sealSequence:2,sealAsOfWorldMs:seal,...scope};
 return {packet,plan,lot,floor,view};
}
test('outdoor end and independently refreshed phase-10 foyer use the same identity/threshold; departure has no ghost',()=>{
 const inbound=at(setup(a,a-1,'walk')),middle=at(setup(a+80000,a+10,'stay'));
 const last=at(setup(b-1,b-20000)),out=at(setup(b,b-20000));
 assert.equal(at(setup(a-1,a-2,'walk')),null);assert.equal(out,null);
 assert.ok(inbound&&middle&&last);assert.equal(inbound.phase,'entering');assert.equal(last.phase,'leaving');
 assert.equal(inbound.id,middle.id);assert.equal(middle.id,last.id);assert.ok(middle.y<inbound.y);
 assert.ok(Math.abs(last.y-inbound.y)<.01);const {floor}=setup();
 for(const q of [inbound,middle,last]){
  assert.ok(floorClear(floor.spec,floor.plan,[q.x,q.y]));assert.equal(q.formalPresence,false);assert.equal(q.confirmedVisit,false);
  assert.equal(q.formalPurchase,false);assert.equal(q.solid,false);assert.equal(q.interactable,false);
 }
});
test('reject expired seal, wrong room/door, local tenant mismatch, cross account, private dwelling, stale revisions or blocked foyer',()=>{
 const cases=[o=>o.view.worldMs+=300001,o=>o.view.venue='other',o=>o.view.level=2,o=>o.view.mode='historical-v1',
  o=>o.view.viewerScope='another',o=>o.view.sealSequence++,o=>o.view.pin={...o.view.pin,revision:'old'},
  o=>o.plan.cid='unexpected',o=>o.plan.formalPresence=true,o=>o.plan.retailWindow={...v,confirmedVisit:true},
  o=>o.lot.point=[30,55],o=>o.lot.sidewalk=[35,65.1],o=>o.lot.spec={...o.lot.spec,kind:'housing'},
  o=>o.floor.plan.walls.push([o.floor.plan.entry[0]-8,o.floor.plan.entry[1]-8,16,16])];
 for(const change of cases){const state=setup();change(state);assert.equal(at(state),null)}
});
