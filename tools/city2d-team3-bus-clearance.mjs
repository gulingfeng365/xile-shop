// CITY_NATIONAL=1 node tools/city2d-team3-bus-clearance.mjs [--all]
// Run on a copy with city2d-team3-bus-ground.patch. Compile the actual
// regional services, including both legs and the existing curb positions.
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {expand} from '../site/city2d-roam.js';
import {width,originY,region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {lines,stops} from '../site/city2d-transit.js';
import {regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {districtBusNetwork,regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';

assert.ok(national,'CITY_NATIONAL=1');
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const primary=regionalSeparatedRelease(regionalFirstRelease([federalAvenueBus,...northeastCivicBusSpecs,
 ...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs])).primary;
const pending=districtBusNetwork(lines,stops,width,originY);
const published=regionalSeparatedRelease({primary,pending},stops).primary;
const nearPlatforms=new Set(['潮生渔市社区接驳','云岭市云梁商街社区接驳','晨港市潮桥商街社区接驳',
 '远洋渔市 4 路','海门渔市 5 路','灯船渔市 4 路']);
const all=process.argv.includes('--all');
const size=transitSize['公交'].slice(0,2).map(x=>x/2);
assert.deepEqual(size,[120,30]);
assert.equal(published.length,1495);
const failures=[],seen=new Set(),pose=p=>({x:p.x,y:p.y,heading:p.angle});
let services=0,segments=0,probes=0;
for(const spec of published){
 const focus=nearPlatforms.has(spec.name);
 if(!all&&!focus)continue;
 const line=compilePhysicalBus(world,spec);
 if(!line){failures.push(spec.name);continue}
 assert.equal(line.key,spec.key);
 assert.equal(line.legs.length,2);
 assert.deepEqual(line.stations.map(s=>s.name),spec.stops.map(s=>s.name));
 for(const s of line.stations)assert.ok(!blocker('street',s.footX,s.footY,world,true),s.name);
 services++;
 if(!focus)continue;
 seen.add(spec.name);
 let crossed=false;
 for(const {poses} of line.legs)for(let i=1;i<poses.length;i++){
  const a=pose(poses[i-1]),b=pose(poses[i]);
  const tile=world.at(a.x,a.y);
  if(tile?.avenue?.tram&&Math.abs(Math.sin(a.heading))<.01&&Math.abs(a.y-tile.y-564)<.1)crossed=true;
  assert.ok(sweptDriveGround(a,b,(x,y,angle)=>{
   probes++;
   return clearDriveHull(world,size,x,y,angle);
  }),spec.name+' '+i+' '+a.x+','+a.y);
  segments++;
 }
 assert.ok(crossed,spec.name+' must use the real tram boulevard');
}
console.log({services,segments,probes,failures});
assert.deepEqual(failures,[]);
assert.deepEqual(seen,nearPlatforms);
