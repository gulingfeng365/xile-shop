// Isolated actual-map sample; 99 is the car's configured cap with a verified clear one-second sweep, not an online driving result.
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {compilePhysicalBus,compiledPhysicalBusAt,silverRightBus} from '../../site/city2d-physical-bus.js';
import {driveSurface,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {createWorldSceneClock} from '../../site/city2d-world-calendar.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet} from '../../site/city2d-fleet.js';
import {kmh} from '../../site/city2d-grid.js';
import assert from 'node:assert/strict';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const compiled=compilePhysicalBus(world,silverRightBus);assert.ok(compiled);
const q=createWorldSceneClock(),at=1802479754000;
const diff=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const speed=fleet[0][1];assert.equal(fleet[0][4],'sedan');
let match;
for(let n=10000;n<compiled.legs[0].travel+8000;n+=53){
 const x=compiledPhysicalBusAt(n,compiled),y=compiledPhysicalBusAt(n+1000,compiled);
 const tile=world.at(x.x,x.y);
 if(x.stopped||y.stopped||world.at(y.x,y.y)!==tile||Math.abs(diff(x,y)-180)>.01||Math.abs(x.angle-y.angle)>1e-8)continue;
 const dx=speed*Math.cos(x.angle),dy=speed*Math.sin(x.angle);
 let ok=true;
 for(let d=0;d<=660;d+=3){const u=x.x+dx*d/660,v=x.y+dy*d/660;if(driveSurface(world.at(u,v),u,v)!=='paved'||!clearDriveHull(world,models.sedan,u,v,x.angle)){ok=false;break}}
 if(!ok)continue;
 match={phase:n,first:x,last:y,tile:tile.key,road:tile.avenue?.road??tile.area,sedanEnd:[x.x+dx,x.y+dy]};
 break;
}
assert.ok(match);
const clock={protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:8,worldMs:at,motionMs:match.phase};
assert.ok(q.observe(clock,null,0));
assert.equal(q.worldMs(1000)-q.worldMs(0),1500);
assert.ok(q.observe({...clock,worldMs:at+1500,motionMs:match.phase+1000},null,1000));
assert.equal(diff(compiledPhysicalBusAt(0,compiled),compiledPhysicalBusAt(8999,compiled)),0);
console.log(JSON.stringify({match,busSpeed:kmh(diff(match.first,match.last)),sedanSpeed:kmh(speed),simulationClockDelta:1500,phaseDelta:1000}));
