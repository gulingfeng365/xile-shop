import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {layout,localFootwaySpan,pedestrianRoadPlace,streetSurface,streetZebraOffset} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {pickupDoorPoint,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {sunnyMallId} from '../../site/city2d-enterprise.js';
function swept(a,b,p){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2));
 for(let i=0;i<=n;i++)if(!p(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;
 return true
}
test('three sunny mall parking markings use crossings rather than direct unsafe cuts',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const map=region(simulate(0));expand(map,0,()=>{});
 const [tx,ty]=map.at(7842040,8347160).stops[sunnyMallId],target=[tx,ty],spec=models.sedan;
 assert.deepEqual(target,[7842040,8347160]);
 const foot=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
 for(const [x,y,heading] of [[7842885,8346594,Math.PI],[7842901,8347326,0],[7843022.5,8347326,0]]){
  const bay={x,y,heading},door=pickupDoorPoint(bay,...target,{halfWidth:spec[1],walkable:foot,
    clear:(u,v,a)=>clearDriveHull(map,spec,u,v,a)});
  assert.ok(door,'there is a locally valid side door');
  const start=[door.x,door.y];
  assert.equal(swept(start,target,foot),false,'straight crossing is not a valid path');
  const route=findFootPath(start,target,{width:map.w,passable:foot,cell:6,maxNodes:30000,
   edgePassable:(x,y,u,v)=>swept([x,y],[u,v],foot)});
  assert.ok(route.length,'actual stripe predicate must connect the walk');
  assert.ok(swept(start,route[0],foot));assert.ok(swept(route.at(-1),target,foot));
 }
});

test('existing junctions can reach both footways with longitudinal zebra joins only',()=>{
 const map=region(simulate(0));expand(map,0,()=>{});
 const north=map.at(7842564,8346608.5),south=map.at(7842774,8347311.5);
 assert.deepEqual([north.key,south.key],[241469104,241489933]);
 for(const [tile,axis,side] of [[north,'horizontal',-1],[north,'vertical',-1],[south,'horizontal',1],[south,'vertical',-1]]){
  const {cx,cy}=layout(tile),horizontal=axis==='horizontal';
  const along=(horizontal?cx:cy)+side*streetZebraOffset;
  const across=horizontal?cy:cx;
  for(const sign of [-1,1]){
   const span=localFootwaySpan(tile,axis,along,sign);
   assert.ok(span,'continuing paved footway exists on both sides');
   const near=sign<0?span[1]:span[0];
   assert.ok(Math.abs(near-across)<=76);
   const end=sign*(Math.abs(near-across))+across;
   const at=(a,z)=>horizontal?[tile.x+a,tile.y+z]:[tile.x+z,tile.y+a];
   assert.ok(swept(at(along,across+sign*65),at(along,end),(x,y)=>!blocker('street',x,y,map,true)));
  }
  assert.equal(streetZebraOffset,106); // painted stop bars are at 128; stripe half-width 12, gap 10.
  assert.equal(128-(streetZebraOffset+12),10)
 }
 for(const [tile,dx,dy] of [[north,106,-70],[south,-106,-70],[north,0,0],[south,0,0]]){
  const {cx,cy}=layout(tile),x=tile.x+cx+dx,y=tile.y+cy+dy;
  assert.equal(pedestrianRoadPlace(tile,x,y),'road','no new broad pedestrian right or unsurveyed stripe end');
 }
});

test('differential painting adds only four end caps per junction, and no stop-line movement',()=>{
 const map=region(simulate(0));expand(map,0,()=>{});
 for(const tile of [map.at(7842564,8346608.5),map.at(7842774,8347311.5)]){
  const {cx,cy}=layout(tile);
  function trace(tile){
   const caps=[],bars=[];
   const ctx=new Proxy({lineWidth:0}, {get(target,key){
    if(key in target)return target[key];
    if(key==='beginPath')return ()=>{target.from=null;target.to=null};
    if(key==='moveTo')return (x,y)=>{target.from=[x,y]};
    if(key==='lineTo')return (x,y)=>{target.to=[x,y]};
    if(key==='stroke')return ()=>{if(target.lineWidth===3.5&&target.from&&target.to)bars.push([target.from,target.to])};
    if(key==='roundRect')return (x,y,w,h)=>{if(w===4&&h===24||w===24&&h===4)caps.push([x,y,w,h])};
    return ()=>{}
   }});
   streetSurface(ctx,tile);return {caps,bars};
  }
  const found=trace(tile),baseline=trace({...tile,key:1});
  assert.deepEqual(found.bars,baseline.bars);
  for(const stop of [cx-128,cx+128])assert.ok(found.bars.some(([a,b])=>a[0]===stop&&b[0]===stop));
  for(const stop of [cy-128,cy+128])assert.ok(found.bars.some(([a,b])=>a[1]===stop&&b[1]===stop));
  assert.equal(found.caps.length-baseline.caps.length,4)
 }
});

test('nearby public markings admit differently sized private cars without claiming oversize spaces',()=>{
 const map=region(simulate(0));expand(map,0,()=>{});
 const target=[7842040,8347160];
 const foot=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
 let cases=0;
 for(const [x,y,heading,length] of [[7842885,8346594,Math.PI,122],[7842901,8347326,0,126],[7843022.5,8347361-35,0,105]]){
  for(const style of ['compact','sedan','suv','truck','v-coach']){
   const bay={x,y,heading},spec=models[style];
   // Public markings are 44 units wide; no candidate when body or margin does not fit.
   if(2*spec[0]+8>length||2*spec[1]>44)continue;
   assert.notEqual(style,'v-coach');
   const door=pickupDoorPoint(bay,...target,{halfWidth:spec[1],walkable:foot,
     clear:(u,v,a)=>clearDriveHull(map,spec,u,v,a)});
   assert.ok(door,style);
   const start=[door.x,door.y];
   const path=findFootPath(start,target,{width:map.w,passable:foot,cell:6,maxNodes:30000,
     edgePassable:(x,y,u,v)=>swept([x,y],[u,v],foot)});
   assert.ok(path.length,style);
   assert.ok(swept(start,path[0],foot)&&swept(path.at(-1),target,foot),style);cases++;
  }
 }
 assert.equal(cases,11);
});
