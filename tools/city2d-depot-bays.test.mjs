import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chooseRegisteredDepotBay as pick,freightApron} from '../site/city2d-depot-bays.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {clearDriveHull,driveSurface} from '../site/city2d-drive-ground.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));expand(world,0,()=>{});
const depot=city=>{const a=address(city,8);return world.at(a.i*width,originY(a.j))};
const ordinary=fleet.findIndex(x=>x[4]==='sedan');
const coach=fleet.findIndex(x=>x[4]==='v-coach');
assert.ok(coach>=0);

test('actual 63-city ordinary-car pickup is deterministic and fits one verified road bay',()=>{
 const available=[];
 for(let city=0;city<63;city++){
  const vehicle={city,model:ordinary},o=pick(world,vehicle);
  assert.deepEqual(o,pick(world,vehicle));
  if(!o.ok){assert.equal(o.reason,'no-verified-bay');continue}
  available.push(city);
  assert.ok(['marked-street','freight-apron'].includes(o.pickup.source));
  assert.ok(clearDriveHull(world,models.sedan,o.pickup.x,o.pickup.y,o.pickup.heading));
 }
 assert.equal(available.length,63,JSON.stringify(available));
 assert.ok(available.includes(0));
});
test('capital and representative freight lots have visible off-road aprons and a drivable driveway',()=>{
 for(const city of [0,1,2,20,31,46,61]){
  const pad=freightApron(world,city);assert.ok(pad,JSON.stringify({city,pad}));
  const {x,y,heading,access}=pad,dx=access.x-x,dy=access.y-y;
  assert.equal(driveSurface(world.at(x,y),x,y),'green');
  assert.equal(driveSurface(world.at(access.x,access.y),access.x,access.y),'paved');
  for(let i=0;i<=12;i++)assert.ok(clearDriveHull(world,models.sedan,x+dx*i/12,y+dy*i/12,heading));
  assert.equal(pick(world,{city,model:ordinary}).pickup.source,'freight-apron');
 }
});
test('existing reservation excludes its physical bay even with another identifier',()=>{
 const first=pick(world,{city:2,model:ordinary});
 assert.ok(first.ok);
 const reserved=[{...first.reservedFootprint,key:'external-authored-alias'}];
 const second=pick(world,{city:2,model:ordinary},{reserved});
 if(second.ok)assert.notDeepEqual([second.pickup.x,second.pickup.y],[first.pickup.x,first.pickup.y]);
 else assert.equal(second.reason,'no-verified-bay');
 assert.equal(pick(world,{city:0,model:ordinary},{reserved:[{key:'lost-unknown-location'}]}).reason,'invalid-reservations');
});
test('large coach fits verified authored bay geometry but is unavailable without that bay',()=>{
 assert.deepEqual(pick(world,{city:0,model:coach}),{ok:false,reason:'no-verified-bay'});
 const tile=depot(0);
 // Test-only authored bay. This fixture does not add a bay to gameplay.
 const authored=[{city:0,id:'test-coach',x:tile.x+465,y:tile.y+390,heading:0,length:280,width:68}];
 // The former fixture at 375 clips an existing CCTV base. Retain the
 // same coach and candidate checks with the clear adjacent world pose.
 const overlapsCamera=authored.map(p=>({...p,y:tile.y+375}));
 assert.deepEqual(pick(world,{city:0,model:coach},{authored:overlapsCamera}),{ok:false,reason:'no-verified-bay'});
 const found=pick(world,{city:0,model:coach},{authored});
 assert.ok(found.ok,JSON.stringify(found));
 assert.equal(found.pickup.source,'authored-depot');
 assert.equal(found.pickup.key,'depot:0:test-coach');
 assert.ok(clearDriveHull(world,models['v-coach'],found.pickup.x,found.pickup.y,found.pickup.heading));
 assert.equal(pick(world,{city:0,model:coach},{authored:authored.map(p=>({...p,width:56}))}).ok,false);
 const bad=authored.map(p=>({...p,length:160}));
 assert.deepEqual(pick(world,{city:0,model:coach},{authored:bad}),{ok:false,reason:'no-verified-bay'});
});
test('invalid owner projection or missing freight depot never invents a location',()=>{
 assert.equal(pick(world,{city:63,model:ordinary}).reason,'invalid-input');
 assert.equal(pick(world,{city:0,model:-1}).reason,'invalid-input');
 assert.equal(pick({at:()=>undefined},{city:0,model:ordinary}).reason,'depot-unavailable');
});
