import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {localLane,metresFor} from '../site/city2d-grid.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {layout,localFootwaySpan,pedestrianRoadPlace,streetZebraOffset,throughLane} from '../site/city2d-streets.js';
import {roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';

// Scope: one existing Silver Ginkgo road block. Stationary collision geometry
// only; no moving player, vehicle, impact, fare, ticket or multiplayer action.
test('real Silver Ginkgo curb remains traversable beside a sedan; its marked zebra is not an empty passage',()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const tile=world.at(9337*width,originY(11592));
 assert.equal(tile.key,241469105);
 assert.equal(tile.area,'银杏路');
 assert.ok(!tile.avenue&&!tile.lake&&!tile.network?.spine&&!tile.network?.tunnel);
 const {cx,signal}=layout(tile);
 assert.equal(signal,true);
 assert.equal(localLane,72);
 const markerU=cx-streetZebraOffset,pedU=markerU-64;
 const markerX=tile.x+markerU,roadX=tile.x+pedU,roadY=tile.y+throughLane(tile,markerU,1);
 assert.deepEqual([markerX,roadX,roadY],[7843394,7843330,8346716]);
 assert.equal(pedestrianRoadPlace(tile,markerX,roadY),'zebra');
 assert.equal(pedestrianRoadPlace(tile,roadX,roadY),'road');
 assert.ok(clearDriveHull(world,models.sedan,markerX,roadY,0));
 const sedan=roadVehicleFootprint({x:markerX,y:roadY,shape:'sedan',angle:0});
 assert.deepEqual([sedan.halfLength,sedan.halfWidth],[43,18]);
 const curbSpan=localFootwaySpan(tile,'horizontal',pedU,1);
 assert.deepEqual(curbSpan,[516,536]);
 const curbY=tile.y+(curbSpan[0]+curbSpan[1])/2;
 assert.equal(curbY,8346766);
 assert.equal(curbY-roadY-sedan.halfWidth-7,25);
 assert.ok(Math.abs(metresFor(curbY-roadY)-25/12)<1e-9);
 const side=[roadX-16,curbY,roadX+16,curbY],crossing=[markerX,curbY,markerX,roadY-16];
 function staticClear([x,y,u,v]){
  const n=Math.ceil(Math.hypot(u-x,v-y)/2);
  for(let i=0;i<=n;i++){
   if(blocker('street',x+(u-x)*i/n,y+(v-y)*i/n,world,true))return false;
  }
  return true;
 }
 assert.ok(staticClear(side)&&staticClear(crossing),'both segments exist before accounting for the car');
 assert.equal(pedestrianVehicleBlocked([sedan],...side),false);
 assert.equal(pedestrianVehicleBlocked([sedan],...crossing),true);
});
