import test from 'node:test';
import assert from 'node:assert/strict';
import {streetCar} from '../site/city2d-fleet.js';
import {areaAt,residentsAt,wards} from '../site/city2d-atlas.js';
import {national,streetTop} from '../site/city2d-grid.js';
import {npcHousehold,ownershipLabel} from '../site/city2d-vehicle-owner.js';
import {roadVehicleFootprint,inspectableRoadVehicle} from '../site/city2d-traffic.js';
import {sampleNpcStreetMobility} from '../site/city2d-npc-street-mobility.js';
import {streetReplay} from '../site/city2d-road-view.js';

test('the three categories resolve to real simulated households or employers',{skip:!national},()=>{
 const shown=new Set();
 for(let i=0;i<20000;i++){
  const v=streetCar(i),label=ownershipLabel(v);
  assert.ok(label&&!label.includes('undefined'),v.shape);
  if(v.owner)shown.add(label.split(' · ')[0]);
  else assert.ok(['特种车辆','公共交通'].includes(label))
 }
 assert.deepEqual(shown,new Set(['企业','事业单位','家庭']))
});
test('no made-up owner from bus, missing, mixed or inconsistent references',()=>{
 assert.equal(ownershipLabel({bus:true}),'公共交通');
 assert.equal(ownershipLabel({ownerId:'account'}),'');
 for(const owner of [{kind:'institution',city:0,firm:9},{kind:'enterprise',city:2,firm:8},{kind:'enterprise',city:0,firm:8,family:0},{kind:'household',city:0,i:0,j:1,family:9}])
  assert.equal(ownershipLabel({owner}),'')
});
test('households resolve to actual local residents across regions and outside the centre',{skip:!national},()=>{
 for(const [n,ward] of wards.entries()){
  for(const [i,j] of [[ward.i,ward.j],[-99999,-99999]]){
   const owner=npcHousehold(i,j,ward.city,n*7919);
   assert.equal(owner.city,ward.city);
   assert.ok(ownershipLabel({owner}).startsWith('家庭 · '));
   const people=residentsAt(areaAt(owner.i,owner.j),owner.i,owner.j,0);
   assert.equal(people.filter(p=>p.family===owner.family).length,3)
  }
 }
});
test('parking, driver changes and repeated cycles retain a single inspectable household',{skip:!national},()=>{
 const {tile}=streetReplay(0).next().value;
 const seen=new Set(),drivers=new Set();
 let owner;
 for(let ms=0;ms<=58000;ms+=500){
  const crowd=[{id:'driver-'+ms,x:tile.x+420,y:tile.y+280}];
  const v=sampleNpcStreetMobility({tiles:[tile],ms,crowd}).cars[0];
  assert.ok(v);seen.add(!!v.selfParked);drivers.add(v.driverId);
  owner??=v.owner;
  assert.deepEqual(v.owner,owner);
  assert.equal(v.ownerId,'local-'+owner.i+'-'+owner.j+'-'+(owner.family*3));
  const body={...roadVehicleFootprint({...v,angle:v.heading}),level:'surface'};
  const result=inspectableRoadVehicle([body],v.x,v.y);
  assert.deepEqual(result.vehicle.owner,owner);
  assert.equal(ownershipLabel(result.vehicle),ownershipLabel(v))
 }
 assert.equal(seen.size,2);assert.ok(drivers.size>1)
});
test('visible road traffic retains the owner after clearance and motion',{skip:!national},()=>{
 const run=streetReplay(0),cache=new Map();
 for(let i=0;i<750;i++){
  for(const v of run.next().value.cars){
   const text=ownershipLabel(v);
   assert.ok(text,v.route);
   if(cache.has(v.route))assert.equal(text,cache.get(v.route));
   cache.set(v.route,text)
  }
 }
 assert.ok(cache.size>30)
})
