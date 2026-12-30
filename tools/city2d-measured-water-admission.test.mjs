import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {settlementStreets} from '../site/city2d-rebuild-links.js';
import {streetRow} from '../site/city2d-grid.js';
import {onRoad} from '../site/city2d-streets.js';
import {driveWater,waterHullClear,waterSweepClear,clearDriveHull,clearManualWaterHull,clearWaterAdmissionHull,driveSurface,driveSurfaceSpeed,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {waterIncidentAction,permittedWaterPose} from '../development/society/world63-vehicle-water.mjs';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';

// The original three bridge records from YD-XL-XLC-YX sealed map
// xl-map-02-05f56dbbb7a3b6f9ac5af2f9, blob cbc9c02ff8d2277e121fac2c047f41e82fa23de3,
// and eight adjacent measured block records with real lot designs.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9560-11561-water.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()},footways:raw.footways};
const original=expand(region(simulate(0)),0,()=>{}),ground=streetGround(area,original),features=settlementStreets(raw.footways),tiles=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),key=i+','+j,q=ground.lookup(i,j);
 if(!q.changed)return q.tile;
 if(!tiles.has(key))tiles.set(key,measuredTile(ground,area,i,j));
 return tiles.get(key)
}});
const model=models.compact,pairs=[[9560,11561],[9561,11561],[9560,11562]];
const dry={x:8031139,y:8323926,angle:0},wet={x:8031143,y:8323926,angle:0};
test('all 94 actual surveyed wet bands classify as water, not a dry wall; ordinary traffic is never admitted',()=>{
 let count=0,unobstructed=0;
 for(const [i,j] of pairs){
  const f=features.surface(i,j),tile=world.at(streetX(i),streetY(j));
  for(const r of f.wet){
   const x=r[0]+r[2]/2,y=r[1]+r[3]/2;
   assert.equal(driveWater(tile,x,y),true);
   assert.equal(driveSurface(tile,x,y),null);
   assert.equal(onRoad(tile,x,y),false);
   assert.equal(waterHullClear(world,model,x,y,0),false);
   assert.equal(clearDriveHull(world,model,x,y,0),false);
   if(clearManualWaterHull(world,model,x,y,0)&&clearWaterAdmissionHull(world,model,x,y,0))unobstructed++;
   const npc={route:'h11561/9/1',axis:0,d:1,x,y,angle:0,shape:'compact'};
   assert.deepEqual(createAmbientMotion()([npc],0,{world,footprint:roadVehicleFootprint}),[]);
   count++
  }
 }
 assert.equal(count,94);
 assert.ok(unobstructed>0,'wet areas are not all made into physical walls');
 assert.equal(ground.clear([dry.x,dry.y],[8031209,8323926],24),false,'ordinary route cannot trace through unbridged water');
});
test('real signed bridge lanes remain driveable and their rails block both manual and owner hulls',()=>{
 for(const [from,to,angle] of [[[9559,11561],[9560,11561],0],[[9560,11561],[9561,11561],0],[[9560,11561],[9560,11562],Math.PI/2]]){
  const route=ground.drive(from,to,{limit:256});
  assert.ok(route?.points?.length>=2);
  for(let k=1;k<route.points.length;k++){
   const [x,y]=route.points[k],a=route.points[k-1];
   assert.equal(waterSweepClear(world,model,{x:a[0],y:a[1],angle},{x,y,angle}),true);
  }
 }
 let tested=0;
 for(const [i,j] of pairs)for(const r of features.surface(i,j).rails){
  const x=r[0]+r[2]/2,y=r[1]+r[3]/2;
  if(Math.floor(x/840)!==i||streetRow(y)!==j)continue;
  assert.equal(driveWater(world.at(x,y),x,y),false);
  assert.equal(clearManualWaterHull(world,model,x,y,0),false);
  assert.equal(clearWaterAdmissionHull(world,model,x,y,0),false);
  tested++
 }
 assert.ok(tested>=6);
});
test('actual measured roadside curb admits continuous ordinary manual pavement/sidewalk/grass movement at their own speeds',()=>{
 const x=8029600,y=8324360,heading=-Math.PI/2,seen=new Set();
 let prior={x,y,heading};
 for(let d=0;d<=132;d+=2){
  const p={x,y:y-d,heading},surface=driveSurface(world.at(p.x,p.y),p.x,p.y);
  assert.equal(clearDriveHull(world,model,p.x,p.y,heading),true);
  assert.equal(sweptDriveGround(prior,p,(a,b,h)=>clearDriveHull(world,model,a,b,h)),true);
  seen.add(surface);prior=p;
 }
 for(const s of ['paved','sidewalk','green'])assert.ok(seen.has(s));
 assert.ok(driveSurfaceSpeed('paved')>driveSurfaceSpeed('sidewalk')&&driveSurfaceSpeed('sidewalk')>driveSurfaceSpeed('green'));
 // Actual mapped sidewalk centroid, not a legacy approximation.
 assert.equal(driveSurface(world.at(8029824,8324000),8029824,8324000),'sidewalk');
});
test('actual server water owner requires current mapped geometry; admitted small steps produce the existing wading/stalled receipts only',()=>{
 assert.equal(waterHullClear(world,model,dry.x,dry.y,dry.angle),true);
 assert.equal(waterHullClear(world,model,wet.x,wet.y,wet.angle),false);
 assert.equal(clearDriveHull(world,model,dry.x,dry.y,dry.angle),true);
 assert.equal(clearDriveHull(world,model,wet.x,wet.y,wet.angle),false);
 assert.equal(clearManualWaterHull(world,model,wet.x,wet.y,wet.angle),true);
 assert.equal(clearWaterAdmissionHull(world,model,wet.x,wet.y,wet.angle),true);
 assert.equal(waterSweepClear(world,model,dry,wet),false);
 const state={now:100000,firms:[]},modelId=fleet.findIndex(row=>row[4]==='compact');
 const p={caravan:{model:modelId,plate:'TEST·10000',purchased:1,condition:100}};
 const check=(v,msg)=>{if(!v)throw Error(msg)},spot=q=>({room:'street',style:'compact',vehicle:true,...q}),
   cmd=(op,more={})=>({op,plate:p.caravan.plate,purchased:1,revision:p.caravan.waterIncident?.revision??0,...more});
 const enter=cmd('enter',{from:dry,to:wet}),before=JSON.stringify(p.caravan);
 assert.throws(()=>waterIncidentAction(state,p,enter,spot(dry),check,original),'legacy-only owner cannot create a measured incident');
 assert.equal(JSON.stringify(p.caravan),before);
 assert.throws(()=>waterIncidentAction(state,p,enter,{...spot(dry),vehicle:false},check,world));
 assert.equal(JSON.stringify(p.caravan),before);
 waterIncidentAction(state,p,enter,spot(dry),check,world);
 assert.equal(p.caravan.waterIncident.stage,'wading');assert.equal(p.caravan.condition,98);
 assert.ok(permittedWaterPose(p.caravan,'compact',wet));
 assert.equal(permittedWaterPose(p.caravan,'compact',{...wet,x:wet.x+40}),false);
 for(let n=0;n<2;n++){state.now+=200;const q=p.caravan.waterIncident.pose;
  waterIncidentAction(state,p,cmd('step',{to:{...q,x:q.x+20}}),spot(q),check,world);
 }
 assert.equal(p.caravan.waterIncident.stage,'stalled');assert.equal(p.caravan.condition,78);
 assert.deepEqual(p.caravan.waterIncident.pose,{x:8031183,y:8323926,angle:0});
 const saved=JSON.stringify(p.caravan);state.now+=500;
 assert.throws(()=>waterIncidentAction(state,p,cmd('step',{to:{...p.caravan.waterIncident.pose,x:8031203}}),spot(p.caravan.waterIncident.pose),check,world));
 assert.equal(JSON.stringify(p.caravan),saved,'stalled car has no unsolicited movement or deduction');
});
