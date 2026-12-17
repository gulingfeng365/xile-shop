import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {layout,localFootwaySpan,pedestrianRoadPlace,streetZebraOffset} from '../../site/city2d-streets.js';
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
test('three sunny mall parking markings do not certify pedestrian links',()=>{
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
  assert.deepEqual(findFootPath(start,target,{width:map.w,passable:foot,cell:6,maxNodes:30000,
   edgePassable:(x,y,u,v)=>swept([x,y],[u,v],foot)}),[],'known bounded search does not certify the walk');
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
 const a=[[7842885,8346559],[7842901,8347361],[7843022.5,8347361]],target=[7842040,8347160];
 const candidate=padding=>(x,y)=>{
  if(blocker('street',x,y,map,true))return false;
  const tile=map.at(x,y);
  if(pedestrianRoadPlace(tile,x,y)!=='road')return true;
  if(tile!==north&&tile!==south)return false;
  const {cx,cy}=layout(tile),u=x-tile.x,v=y-tile.y;
  return [-1,1].some(s=>
   Math.abs(u-(cx+s*streetZebraOffset))<=12&&v>=cy-68-padding&&v<=cy+67.8+padding||
   Math.abs(v-(cy+s*streetZebraOffset))<=12&&u>=cx-68-padding&&u<=cx+68.3+padding);
 };
 for(const from of a){
  const path=padding=>{const passable=candidate(padding);return findFootPath(from,target,
   {width:map.w,passable,cell:6,maxNodes:30000,edgePassable:(x,y,u,v)=>swept([x,y],[u,v],passable)})};
  assert.deepEqual(path(2),[]);
  const connected=path(4);assert.ok(connected.length);
  assert.ok(swept(connected.at(-1),target,candidate(4)));
 }
});
