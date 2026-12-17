import {test} from 'node:test';
import assert from 'node:assert/strict';
import {national,coreX,coreY} from '../site/city2d-grid.js';
import {models} from '../site/city2d-vehicles.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nearestSeat} from '../site/city2d-nation.js';
import {routeEdges,motorway,verifiedRoadMouth} from '../site/city2d-highway.js';

test('正式喜乐城至云埠线路不把现有车位直线拼成匝道',{skip:!national},()=>{
 const x=coreX+270,y=coreY+529,from=nearestSeat(x,y),to=1;
 assert.equal(from,0);
 assert.ok(routeEdges(from,to).length>0);
 const old=motorway(x,y,to),route=motorway(x,y,to,{surveyOnly:true});
 assert.ok(old&&route);
 assert.ok(Math.hypot(old.point(0).x-x,old.point(0).y-y)<.001);
 const far=verifiedRoadMouth(route,{x,y,heading:0},()=>assert.fail('far does not claim a swept entrance'));
 assert.equal(far.state,'before-entry');
 assert.ok(Math.hypot(far.target.x-x,far.target.y-y)>64);
 const {heading}=far.target;
 const level={x:far.target.x-10*Math.cos(heading),y:far.target.y-10*Math.sin(heading),heading};
 assert.equal(verifiedRoadMouth(route,level,()=>false).state,'blocked-entry');
 assert.equal(verifiedRoadMouth(route,{...level,heading:heading+Math.PI},()=>assert.fail('reverse heading does not enter')).state,'blocked-entry');
 const map=expand(region(simulate(0)),0,()=>{});
 const clear=(a,b)=>{
  const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/4));
  for(let i=0;i<=count;i++){
   const x=a.x+(b.x-a.x)*i/count,y=a.y+(b.y-a.y)*i/count;
   if(driveSurface(map.at(x,y),x,y)!=='paved'||!clearDriveHull(map,models.sedan,x,y,b.heading))return false
  }
  return true
 };
 const validated=verifiedRoadMouth(route,level,clear);
 assert.equal(validated.state,'ready');
 assert.equal(validated.at,680);
 assert.equal(validated.target.edge.id,'T0087');
 assert.equal(verifiedRoadMouth(null,level,()=>true).state,'no-road');
 assert.ok(route.length<old.length);
 console.log(JSON.stringify({from,to,oldApproach:Math.round(Math.hypot(far.target.x-x,far.target.y-y)),oldLength:Math.round(old.length),surveyLength:Math.round(route.length)}));
});
