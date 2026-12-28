import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as impacts from '../site/city2d-vehicle-impact.js';

const script=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const resolve=script.slice(script.indexOf('function resolveVehicleImpacts('),script.indexOf('const keepRoadClear='));
function exercise(seat,{ms=1000/60,speed=240,missing=false,stopped=false,duplicate=false}={}){
 const hits=[];
 const ctx={...impacts,world63OwnerPlay:true,indoor:()=>false,car:false,world:{at:()=>({})},
  x:1,y:1,crowd:[{id:'walker',x:2,y:2}],roadBodies:[{route:'bus',x:0,y:0,c:1,s:0,halfLength:40,halfWidth:12}],
  lastVehiclePose:new Map(),pedestrianRoadPlace:()=> 'road',sidewalkSafeFromTraffic:()=>false,
  impactTracker:{allow:(_,id)=>{hits.push(id);return true}},walkable:()=>true,society:null,playerImpact:null,tell:()=>{},
  impactOffsets:new Map(),impactActors:new Map(),streetCombat:{ensure:()=>({}),float:()=>{}},
  silverRide:null,streetTramRide:null,trainRide:null,coastRide:null,cab:null,bridgeRide:null,passage:null,
  ...(seat?{[seat]:{key:'bus'}}:{})};
 const body=ctx.roadBodies[0];
 const call=now=>runInNewContext(resolve+';resolveVehicleImpacts('+now+')',ctx);
 body.x=-speed*ms/1000;
 call(0);
 if(missing){ctx.roadBodies=[];call(ms/2);ctx.roadBodies=[body]}
 body.x=0;body.stopped=stopped;
 if(duplicate)ctx.roadBodies.push({...body,x:10});
 call(ms);
 return {hits,x:ctx.x,y:ctx.y,injury:ctx.playerImpact};
}
test('actual riders are not road pedestrians, adjacent walkers still collide',()=>{
 for(const seat of ['silverRide','streetTramRide','trainRide','coastRide','cab','bridgeRide','passage']){
  assert.deepEqual(exercise(seat),{hits:['walker'],x:1,y:1,injury:null},seat);
 }
});
test('after alighting the same person is vulnerable on the road again',()=>{
 const p=exercise(null);
 assert.deepEqual(p.hits,['player','walker']);
 assert.ok(p.injury);
 assert.ok(p.x!==1||p.y!==1);
});

test('a constant road speed has the same outcome at 15, 30, 60 and 120 fps',()=>{
 for(const fps of [15,30,60,120]){
  const ms=1000/fps;
  assert.equal(exercise(null,{ms,speed:20}).injury,null);
  for(const speed of [60,120,220]){
   const actual=exercise(null,{ms,speed});
   assert.deepEqual(actual.hits,['player','walker']);
   assert.equal(actual.injury.injury,impacts.impactDamage(speed).injury);
  }
 }
});
test('a stale, ambiguous, stopped or interrupted pose is not proof of an impact',()=>{
 for(const options of [{ms:0},{ms:1500},{stopped:true},{missing:true},{duplicate:true}]){
  assert.deepEqual(exercise(null,options).hits,[]);
 }
});
