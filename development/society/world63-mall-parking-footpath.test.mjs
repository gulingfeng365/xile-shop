import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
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
