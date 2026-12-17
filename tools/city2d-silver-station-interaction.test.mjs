import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {coreX,coreY,national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightBus,silverRightStationAt} from '../site/city2d-physical-bus.js';
const newWorld=()=>{
 const world=region(simulate(0));
 world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});return world
};

test('the existing on-foot action selects only real station legs, never starts boarding',{skip:!national},()=>{
 const world=newWorld(),route=compilePhysicalBus(world,silverRightBus);
 assert.ok(route);
 const [east,west]=route.stations;
 assert.deepEqual(silverRightStationAt(world,route,east.footX,east.footY),{from:east.name,to:west.name});
 assert.deepEqual(silverRightStationAt(world,route,west.footX,west.footY),{from:west.name,to:east.name});
 assert.equal(silverRightStationAt(world,route,...streetStops.bus.slice(0,2)),null);
 assert.equal(silverRightStationAt(world,route,east.footX+29,east.footY),null);
 assert.equal(silverRightStationAt(world,null,east.footX,east.footY),null);
 const tile=world.at(east.footX,east.footY);tile.boxes.push([541,518,10,12]);
 assert.equal(silverRightStationAt(world,route,east.footX,east.footY),null);
 assert.deepEqual(silverRightStationAt(world,route,west.footX,west.footY),{from:west.name,to:east.name});
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const action=source.slice(source.indexOf('  const k=near(),localService='),source.indexOf('  if(!k){\n   const scene=streetInspection();'));
 assert.match(action,/return silverService\.wait\(localService\)/);
 assert.doesNotMatch(action,/enterSilverBus|\.compete\(/);
 assert.match(source,/textContent='银杏 1 路候车'/);
 assert.match(source,/dataset\.silverPlatform&&!\$\('action'\)\.disabled\?'候车'/);
});
