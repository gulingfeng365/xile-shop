import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address} from '../../site/city2d-jobs.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {planHomeRoute,onFootbridge,clearHomeFooting,sweptFeet,walkToDoor} from './world63-national-home-route.mjs';
import {returnSurface} from './world63-national-home-surface.mjs';
import {homeReturnRequest} from './world63-national-home-return.mjs';

const active=process.env.CITY_NATIONAL==='1';
const map=active?expand(region(simulate(0)),0,()=>{}):null;
map?.syncWorks({});map?.syncSites({});
function scope(city,doorId,door,access,floor){
 const unitRoom=floor+'01',homeId=doorId+'#'+unitRoom;
 const residence={verified:true,proofId:'public-assignment',city,doorId,door,access,floor,unitRoom,homeId,
  entryRoom:doorId+':1',room:doorId+':'+floor,floorKey:doorId+':'+floor,entry:[420,490],inside:[420,490],
  topologyHash:'4'.repeat(64)};
 return {epochId:'isolated',epochAt:900,worldVersion:135,worldMs:500001,memberRevision:3,approvalDigest:'5'.repeat(64),
  choiceId:'choice',siteId:address(city,6).id+':1/base-0',subjectHash:'7'.repeat(64),budgetApprovalId:'reserved',
  ordinal:400,cid:'actor',generation:1,principalKey:'actor-1',reservationId:'budget',assignmentId:'employed',
  firmKey:String(city*12+6),homeId,landing:{x:420,y:490},residence};
}
const fast=()=>scope(33,'road-622310925',[14078276,5377228],'elevator',5);
const stairs=()=>scope(34,'road-565232501',[12615836,4884028],'stairs',2);

test('walks both sides of a divided boulevard via the surveyed stairs and raised deck',{skip:!active},async()=>{
 for(const q of [fast(),stairs()]){
  const r=q.residence,plan=planHomeRoute(map,q);
  const place=workplaceSpace(map,address(r.city,6).id,1);
  assert.deepEqual(plan[0].position,place.entrance.position);
  const door=plan.findIndex(s=>s.phase==='door');
  assert.deepEqual(plan[door].position,r.door);
  assert.equal(plan[door+1].phase,'lobby');
  assert.deepEqual(plan[door+1].position,r.entry);
  assert.equal(plan.at(-2).action,r.access);
  assert.equal(plan.at(-1).phase,'inside');
  assert.equal(plan.at(-1).room,r.room);
  const bridge=plan.filter(x=>x.bridge);
  assert.equal(bridge[0].bridge.before,0);
  assert.equal(bridge.at(-1).bridge.offset,bridge.at(-1).bridge.span);
  assert.ok(bridge.some(x=>x.bridge.lift===64));
  for(let i=1;i<plan.length;i++){
   const p=plan[i-1],s=plan[i];
   if(s.action==='bridge'){
    assert.equal(onFootbridge(map,r.city,p.position,s),true);
    assert.equal(onFootbridge(map,r.city,p.position,{...s,position:s.position.map(x=>x+1)}),false);
   }
   if(s.action==='walk')assert.equal(clearHomeFooting(map,r.city,s.room,sweptFeet(p.position,s.position)),true);
  }
  const req=await homeReturnRequest(q,plan);
  assert.notEqual(req.routeDigest,(await homeReturnRequest(q,plan.slice(1))).routeDigest);
  assert.notEqual(req.residenceHash,(await homeReturnRequest({...q,residence:{...r,proofId:'changed'}},plan)).residenceHash);
  for(const edit of [{city:0},{access:'none'},{door:[r.door[0]+2,r.door[1]]},{floor:4},{unitRoom:'801'},{verified:false}]){
   assert.equal(planHomeRoute(map,{...q,residence:{...r,...edit}}),null);
  }
  assert.equal(planHomeRoute(map,{...q,landing:{x:420,y:390}}),null);
 }
});
test('walls, lanes, out-of-bounds steps and diagonal shortcuts do not become routes',()=>{
 assert.equal(sweptFeet([1,1],[2,2]),null);
 assert.equal(sweptFeet([1,1],[1,34]),null);
 assert.equal(sweptFeet([1,1],[1,2.5]),null);
 const tile={key:1,x:0,y:0,place:{city:1},boxes:[[66,0,12,185]]};
 const map={at:()=>tile,w:180,h:180,top:0};
 assert.equal(walkToDoor(map,1,[45,55],[135,55]),null);
 assert.equal(walkToDoor(map,2,[45,55],[48,55]),null);
 tile.water=[1,1,1,1];
 assert.equal(walkToDoor(map,1,[45,55],[48,55]),null);
});

test('swept obstacle, stale lease, wrong rider and wrong floor veto indoor / raised steps',{skip:!active},async()=>{
 const q=fast(),r=q.residence,plan=planHomeRoute(map,q);
 for(const i of [plan.findIndex(s=>s.bridge?.lift===64),plan.findIndex(s=>s.action==='elevator'),plan.length-1]){
  const prev={...plan[i-1],receiptId:'last',realMs:8000};
  q.journey={steps:[prev],head:{real_ms:7500}};
  const s={...plan[i],worldMs:q.worldMs,realMs:9000,from:prev.position,grantDigest:'3'.repeat(64),topologyHash:r.topologyHash};
  let now=9000,body;
  const surface=await returnSurface({now:()=>now,env:{},
   readInteriorSurface:async (_,request)=>body={request,verified:true,clear:true,complete:true,receiptId:'room',
    bodies:[],lease:{exclusive:true,fencesAllCoveredWrites:true,id:'lock',expiresRealMs:10000},
    ride:{carId:'cab',boardingReceipt:'entry',arrivalReceipt:'exit',fromFloor:1,toFloor:5,
     principalKey:q.principalKey,doorId:r.doorId,admitted:true,doorsAligned:true,boardedAt:8000,arrivedAt:9000}},
   verifyInteriorSurface:async (_,original)=>original===body},q,s,map);
  assert.ok(await surface.current());
  const a=body.request.spaces[0],[x,y]=a.feet[0];
  body.bodies=[{room:a.room,from:[x-40,y],to:[x+40,y],radius:6}];
  assert.equal(await surface.current(),false);
  body.bodies=[];
  if(s.action==='elevator'){
   for(const patch of [{toFloor:6},{boardedAt:7500},{principalKey:'somebody'},{admitted:false},{doorsAligned:false}]){
    const old=body.ride;
    body.ride={...old,...patch};
    assert.equal(await surface.current(),false);
    body.ride=old;
   }
  }
  now=10000;
  assert.equal(await surface.current(),false);
 }
});
