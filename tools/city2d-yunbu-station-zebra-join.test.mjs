import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const {layout,pedestrianRoadPlace,streetZebraOffset}=await import('../site/city2d-streets.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=i=>world.at(i*width,originY(10690));
const kind=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const station=tile(10642),destination=tile(10633);
const start=station.stops['metro-'+station.key].slice(0,2);
const finish=destination.stops['road-890730573'].slice(0,2);
const curb=[destination.x+506.000583362,destination.y+36];
const elbow=[destination.x+636.5,destination.y+36];

test('only the nine existing north crossings join both edges of the real paved road',()=>{
 for(let i=10633;i<=10643;i++){
  const q=tile(i),{cx,cy}=layout(q),inRange=i>=10634&&i<=10642;
  for(const dx of [-71,71]){
   assert.equal(kind(q.x+cx+dx,q.y+cy-streetZebraOffset+16),inRange?'zebra':'road');
   assert.equal(kind(q.x+cx+dx,q.y+cy+streetZebraOffset),'road');
   assert.equal(kind(q.x+cx+dx,q.y+cy-streetZebraOffset-20),'road');
  }
 }
});

test('station entrance and north door keep their locations and link without an unmarked road crossing',()=>{
 assert.deepEqual(start,[8939910,7697160]);
 assert.deepEqual(finish,[8932356.5,7696842]);
 const walkable=(x,y)=>x>=curb[0]-840&&x<=start[0]+840&&Math.abs(y-start[1])<=1440&&
  !blocker('street',x,y,world,true)&&kind(x,y)!=='road';
 const sweep=(x,y,a,b)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-y)/2));
  for(let i=0;i<=n;i++)if(!walkable(x+(a-x)*i/n,y+(b-y)*i/n))return false;
  return true;
 };
 for(const cell of [6,8,10,12,16]){
  const p=findFootPath(start,curb,{width:world.w,maxNodes:500000,passable:walkable,cell,edgePassable:sweep});
  assert.ok(p.length,'route on grid '+cell);
  const path=[start,...p,curb,elbow,finish];let distance=0;
  for(let i=1;i<path.length;i++){
   assert.ok(sweep(...path[i-1],...path[i]),'no ordinary carriageway or collision');
   distance+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])/24;
  }
  assert.ok(distance>315&&distance<400,'no unverified shortcut or arbitrary detour');
 }
});
