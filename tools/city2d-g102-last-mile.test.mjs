import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {terminalFor} from '../site/city2d-hubs.js';
import {songzeTeaRoom,nearbySongzeRailLastMile} from '../site/city2d-g102-last-mile.js';

assert.equal(process.env.CITY_NATIONAL,'1');
test('only the verified 茶岭西路 retail door has an early G102 last-mile walk; physical city and manual mode stay explicit',()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const foot=(x,y)=>!blocker('street',x,y,world,true);
 const s0=terminalFor(0,'高铁'),s2=terminalFor(2,'高铁');
 const tile=s=>world.at(s.i*width,originY(s.j));
 const station=s=>{const t=tile(s),[x,y]=t.stops['metro-'+t.key];return {x,y}};
 const destination=songzeTeaRoom(world,foot);
 assert.deepEqual(destination.point,[7012967,7840760]);
 const target={x:destination.point[0],y:destination.point[1]};
 const info=nearbySongzeRailLastMile({world,here:station(s0),target,walkable:foot});
 assert.equal(info.fromCity,0);assert.equal(info.toCity,2);
 assert.deepEqual([info.manualLine,info.fromStation,info.toStation],['G102','喜乐西站','松泽湖站']);
 assert.equal(Math.round(info.walkUnits/24),37);
 const other=world.at((s2.i-1)*width,originY(s2.j)).stops['road-907301311'];
 assert.equal(other[2],'茶岭茶室');assert.notDeepEqual(other.slice(0,2),destination.point);
 assert.equal(nearbySongzeRailLastMile({world,here:station(s0),target:{x:other[0],y:other[1]},walkable:foot}),null);
 assert.equal(nearbySongzeRailLastMile({world,here:station(s2),target,walkable:foot}),null);
 assert.equal(nearbySongzeRailLastMile({world,here:station(s0),target,walkable:(x,y)=>foot(x,y)&&x!==target.x}),null);
});
