import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {schools}=await import('../site/city2d-schools.js');
const {post:workplacePost}=await import('../site/city2d-service.js');
const {byDoor,builds}=await import('../site/city2d-development.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const section=(start,end)=>{
 const i=src.indexOf(start),j=src.indexOf(end,i);
 assert.ok(i>=0&&j>i);return src.slice(i,j);
};
// Run the actual competing workplace and retail resolvers. Neither owns
// a district ID. No active construction site is present in this map.
const restore=Function('c','saved','with(c){'+
 section('function workplaceDoorApproach(', 'function resumeStreetView(')+
 section('function communityContinuity(', 'const workplaceContinuity=')+
 'const workplaceContinuity=communityContinuity({resume:resumeWorkplace,byDoor,builds,active:()=>false});'+
 'return applySavedPose(saved)}');
function city(){
 const world=region(simulate(0));expand(world,0,()=>{});
 return {world,width,originY,address,schools,workplacePost,byDoor,builds,development:{},blocker,pedestrianRoadPlace,
  national:true,world63OwnerPlay:true,visualChanged:false,lastPaint:'',lastSafeStreet:null,x:0,y:0,
  destinations(){},refresh(){},enterFloor(lot,n){this.id=lot.plotId;this.floor=n;this.x=420;this.y=490},
  walkable(x,y,i){return !blocker(i===0?'street':this.id+':'+this.floor,x,y,world,true)}}
}
const source=city();
function saved(t,s){
 const {id,i,j}=address(t,s);
 const tile=source.world.at(i*width,originY(j)),[streetX,streetY]=tile.stops[id];
 return {scene:'indoor',locationId:id,streetX,streetY,floor:1,x:166,y:236}
}
test('cold city hall counter survives two page starts, retaining the street anchor',()=>{
 let pose=saved(0,0);
 for(let i=0;i<2;i++){
  const c=city();assert.ok(!c.world.venues.has(pose.locationId));
  assert.equal(restore(c,pose),true);assert.equal(c.id,pose.locationId);
  assert.deepEqual([c.x,c.y,c.floor],[166,236,1]);
  pose={...pose,streetX:c.lastSafeStreet.x,streetY:c.lastSafeStreet.y}
 }
});
test('all 63 city hall addresses and existing floors',()=>{
 const c=city();
 for(let i=0;i<63;i++){
  const p=saved(i,0);
  for(const floor of [1,2,3]){
   c.id=null;restore(c,{...p,floor});assert.equal(c.id,p.locationId);assert.equal(c.floor,floor);
  }
 }
});
for(const [name,patch] of Object.entries({invalid:{floor:4},fraction:{floor:1.5},missing:{streetX:undefined},other:{locationId:'district-62-0'},overflow:{locationId:'district-63-0'},sector:{locationId:'district-0-12'}})){
 test(name+' refused',()=>{const c=city();restore(c,{...saved(0,0),...patch});assert.ok(!c.id)})
}
test('closed door on a warm map does not reopen',()=>{
 const c=city(),p=saved(0,0);c.world.at(p.streetX,p.streetY);
 c.world.venues.get(p.locationId).closed=true;restore(c,p);assert.ok(!c.id);assert.equal(c.x,p.streetX)
});
test('furniture position does not override the lobby entrance',()=>{
 const c=city();restore(c,{...saved(0,0),x:150,y:170});assert.deepEqual([c.x,c.y],[420,490])
});
