import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as impacts from '../site/city2d-vehicle-impact.js';

const script=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const resolve=script.slice(script.indexOf('function resolveVehicleImpacts('),script.indexOf('const keepRoadClear='));
function exercise(seat){
 const hits=[];
 const ctx={...impacts,world63OwnerPlay:true,indoor:()=>false,car:false,world:{at:()=>({})},
  x:1,y:1,crowd:[{id:'walker',x:2,y:2}],roadBodies:[{route:'bus',x:0,y:0,c:1,s:0,halfLength:40,halfWidth:12}],
  lastVehiclePose:new Map([['bus',{x:-4,y:0}]]),pedestrianRoadPlace:()=> 'road',sidewalkSafeFromTraffic:()=>false,
  impactTracker:{allow:(_,id)=>{hits.push(id);return true}},walkable:()=>true,society:null,playerImpact:null,tell:()=>{},
  impactOffsets:new Map(),impactActors:new Map(),streetCombat:{ensure:()=>({}),float:()=>{}},
  silverRide:null,streetTramRide:null,trainRide:null,coastRide:null,cab:null,bridgeRide:null,passage:null,
  ...(seat?{[seat]:{key:'bus'}}:{})};
 runInNewContext(resolve+';resolveVehicleImpacts(1000)',ctx);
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
