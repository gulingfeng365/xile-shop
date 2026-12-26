import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {activeHousing}=await import('../site/city2d-housing-return.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {blocker,streetStops}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {civicDestination,rentalDoorAccess}=await import('../site/city2d-destination-search.js');
const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const lookup=(i,j)=>world.at(i*width,originY(j));
const walkable=(u,v)=>!blocker('street',u,v,world,true);
const streetPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v);
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const exitCode=source.slice(source.indexOf('function officialRentalExit(){'),source.indexOf('function sameOfficialHome(binding){'));
const apartmentAt=n=>{
 const home=apartment(n),tile=lookup(home.i,home.j),door=tile.stops[home.id];
 const plan=()=>civicDestination({...home,kind:'rented-apartment'},{lookup,walkable,streetPlace});
 return {home,tile,door,plan}
};
const scope='a'.repeat(64);
const runExit=({id,tile},{prior=null,bound=true,open=walkable,floor=1,tick=5}={})=>
 runInNewContext(exitCode+'\nofficialRentalExit()',{world63OwnerPlay:true,indoor:()=>true,floor,
  inStore:()=>false,inMetro:()=>false,inDetention:()=>false,here:()=>id,roomKey:()=>id+':'+floor,
  society:{live:()=>false,sessionRejected:()=>false,visualReturnScope:()=>bound?scope:null,
   tradeSnapshot:()=>({tick,me:{lease:{city:0,unit:0,until:30}}})},apartment,wards,
  street:tile.stops,world,rentalEntryFoot:prior,walkable:open,pedestrianRoadPlace,rentalDoorAccess,activeHousing});
test('杏花苑出口保留本人原落脚点，遮挡时另找可站立的门前位置',()=>{
 const {home,tile,door,plan}=apartmentAt(0),{id}=home,prior={id,scope,point:[door[0]-12,door[1]+4]};
 assert.ok(walkable(...door));assert.ok(walkable(...prior.point));assert.notDeepEqual(prior.point,plan().point);
 assert.deepEqual(runExit({id,tile},{prior}),prior.point);
 assert.deepEqual(runExit({id,tile}),plan().point);
 assert.deepEqual(runExit({id,tile},{prior:{...prior,id:'another-room'}}),plan().point);
 assert.deepEqual(runExit({id,tile},{prior:{...prior,scope:'c'.repeat(64)}}),plan().point);
 assert.deepEqual(runExit({id,tile},{prior:{...prior,point:door}}),door.slice(0,2));
 const open=(x,y)=>walkable(x,y)&&Math.hypot(x-door[0],y-door[1])>10;
 const safe=runExit({id,tile},{prior:{...prior,point:door},open});
 assert.ok(open(...safe));assert.equal(streetPlace(...safe),null);
 assert.ok(Math.hypot(safe[0]-door[0],safe[1]-door[1])<29);
});
test('the actual lease exit returns to the same usable location for all surveyed formal apartment doors',()=>{
 for(let n=0;n<wards.length;n++){
  const {home,tile,plan}=apartmentAt(n),{id}=home;
  const dest=plan();assert.ok(dest,id);
  const outside=rentalDoorAccess(tile,id,walkable,streetPlace,dest.point);
  assert.deepEqual(outside.point,dest.point,id);
 }
});
test('closed real leased-home exit never writes a bad point; other doors still take the legacy path',()=>{
 const {home,tile}=apartmentAt(0),{id}=home;
 assert.equal(runExit({id,tile},{open:()=>false}),null);
 assert.equal(runExit({id,tile},{bound:false}),undefined);
 assert.equal(runExit({id,tile},{floor:2}),undefined);
 assert.match(source,/if\(origin===null\)\{tell\('公寓出口暂时受阻，请稍后再试。'\);return\}[\s\S]{0,250}\[x,y\]=origin\?\?street\[locationId\]/);
 assert.match(source,/k==='exit'&&floor>1\)enterFloor/);
});

test('an expired but still occupied known unit retains its exact safe outward exit',()=>{
 const {home,tile,plan}=apartmentAt(0),{id}=home;
 assert.deepEqual(runExit({id,tile},{tick:30}),plan().point);
 assert.equal(runExit({id,tile},{tick:30,open:()=>false}),null);
});
