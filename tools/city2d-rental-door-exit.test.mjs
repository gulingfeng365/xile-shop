import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {blocker,streetStops}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {historicalLamp}=await import('./city2d-apartment-lamp-fixture.mjs');
const {civicDestination,rentalDoorAccess}=await import('../site/city2d-destination-search.js');
const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const lookup=(i,j)=>world.at(i*width,originY(j));
const walkable=(u,v)=>!blocker('street',u,v,world,true);
const streetPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v);
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const section=(a,b)=>{
 const i=source.indexOf(a),j=source.indexOf(b,i);
 assert.ok(i>=0&&j>i);return source.slice(i,j);
};
const exitCode=section('function activeHousing(', 'function officialHomeBinding(')+
 section('function officialRentalExit(){','function sameOfficialHome(binding){');
const apartmentAt=n=>{
 const home=apartment(n),tile=lookup(home.i,home.j),door=tile.stops[home.id];
 const plan=()=>civicDestination({...home,kind:'rented-apartment'},{lookup,walkable,streetPlace});
 return {home,tile,door,plan}
};
const scope='a'.repeat(64);
const runExit=({id,tile,map=world},{prior=null,bound=true,open=walkable,floor=1,tick=5}={})=>
 runInNewContext(exitCode+'\nofficialRentalExit()',{world63OwnerPlay:true,indoor:()=>true,floor,
  inStore:()=>false,inMetro:()=>false,inDetention:()=>false,here:()=>id,roomKey:()=>id+':'+floor,
  society:{live:()=>false,sessionRejected:()=>false,visualReturnScope:()=>bound?scope:null,
   tradeSnapshot:()=>({tick,me:{lease:{city:0,unit:0,until:30}}})},apartment,wards,
  street:tile.stops,world:map,rentalEntryFoot:prior,walkable:open,pedestrianRoadPlace,rentalDoorAccess});
test('unit zero preserves the actual physical door approach or a valid equivalent, never the lamp-pole center',()=>{
 const sample=historicalLamp(world,0),{home,tile,door,map,walkable:open}=sample,{id}=home;
 const prior={id,scope,point:[door[0]+28,door[1]]};
 const plan=()=>civicDestination({...home,kind:'rented-apartment'},sample);
 const exit=options=>runExit({id,tile,map},{open,...options});
 assert.equal(blocker('street',door[0],door[1],map,true),'metal');
 assert.deepEqual(exit({prior}),prior.point);
 assert.deepEqual(exit(),plan().point);
 assert.deepEqual(exit({prior:{...prior,id:'another-room'}}),plan().point);
 assert.deepEqual(exit({prior:{...prior,scope:'c'.repeat(64)}}),plan().point);
 assert.deepEqual(exit({prior:{...prior,point:door}}),plan().point);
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
 // Exercise the real exit branch, including the intervening office
 // resolver. Its shape changed, but it must still keep a blocked room
 // intact and use the existing street fallback for an ordinary door.
 const action=section('   const origin=officialRentalExit();','   delete canvas.dataset.floor;');
 const operate=origin=>{
  const state={x:420,y:490,locationId:id,officialRentalExit:()=>origin,
   world63OwnerPlay:true,national:true,street:tile.stops,world:{...world,syncFronts(){}},
   inMetro:()=>false,companyList:[],lastSafeStreet:null,workplaceContinuity:{exit:()=>undefined},
   tell:message=>{state.message=message}};
  const ward=section('function wardShop(','function districtReturnLot(');
  runInNewContext(ward+'\n(function(){'+action+'})()',state);
  return state;
 };
 const blocked=operate(null);
 assert.equal(blocked.message,'公寓出口暂时受阻，请稍后再试。');
 assert.equal(blocked.locationId,id);assert.deepEqual([blocked.x,blocked.y],[420,490]);
 const restored=operate([11,12]);
 assert.deepEqual([restored.x,restored.y],[11,12]);assert.equal(restored.locationId,'street');
 const ordinary=operate(undefined);
 assert.deepEqual([ordinary.x,ordinary.y],tile.stops[id].slice(0,2));
 assert.equal(ordinary.locationId,'street');
 assert.match(source,/k==='exit'&&floor>1\)enterFloor/);
});

test('an expired but still occupied known unit retains its exact safe outward exit',()=>{
 const {home,tile,plan}=apartmentAt(0),{id}=home;
 assert.deepEqual(runExit({id,tile},{tick:30}),plan().point);
 assert.equal(runExit({id,tile},{tick:30,open:()=>false}),null);
});
