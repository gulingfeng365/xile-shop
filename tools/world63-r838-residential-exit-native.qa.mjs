// Actual public nationwide geometry (same loader as #1130). No user records.
import assert from 'node:assert/strict';import test from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {apartment,wards} from '../site/city2d-atlas.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {rentalDoorAccess} from '../site/city2d-destination-search.js';
import {historicalLamp} from './city2d-apartment-lamp-fixture.mjs';
import {oldExitCode,newExitCode} from './world63-r838-residential-exit-slot.mjs';
const scope='a'.repeat(64),world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const walkable=(u,v)=>!blocker('street',u,v,world,true),streetPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v);
const lookup=(i,j)=>world.at(i*width,originY(j)),run=(code,home,tile,{me={},tick=30,floor=1,bound=true,map=world,open=walkable,prior=null,street=tile.stops}={})=>
 new Function('ctx','with(ctx){'+code+'\nreturn officialRentalExit()}')({world63OwnerPlay:true,indoor:()=>true,floor,inStore:()=>false,inMetro:()=>false,inDetention:()=>false,here:()=>home.id,roomKey:()=>home.id+':'+floor,society:{sessionRejected:()=>false,visualReturnScope:()=>bound?scope:null,tradeSnapshot:()=>({tick,me})},apartment,wards,street,world:map,rentalEntryFoot:prior,walkable:open,pedestrianRoadPlace,rentalDoorAccess});
test('all current real apartment doors use the same verified exit even when personal right record is absent',()=>{
 let resolved=0,blocked=0,notResidential=0,oldUndefined=0,unsafeMarker=0,firstUnsafe=null;
 for(let n=0;n<wards.length;n++){
  const home=apartment(n),tile=lookup(home.i,home.j),door=tile.stops[home.id],lot=world.venues.get(home.id);
  assert.ok(door,home.id);const old=run(oldExitCode,home,tile),next=run(newExitCode,home,tile);
  assert.equal(old,undefined,home.id);oldUndefined++;
  if(!lot||lot.use!=='residential'){assert.equal(next,undefined,home.id);notResidential++;continue}
  const expected=!lot.site&&!lot.closed&&tile.lots.filter(q=>q.plotId===home.id).length===1&&tile.lots.includes(lot)?rentalDoorAccess(tile,home.id,walkable,streetPlace)?.point??null:null;
  assert.deepEqual(next,expected,home.id);
  if(expected){resolved++;assert.ok(walkable(...next));assert.equal(streetPlace(...next),null);assert(Math.hypot(next[0]-door[0],next[1]-door[1])<29)}
  else blocked++;
  if(!walkable(door[0],door[1])||streetPlace(...door.slice(0,2))!==null){unsafeMarker++;if(!firstUnsafe)firstUnsafe={unit:n,door:home.id}}
  const lease={city:home.city,unit:n,until:30};assert.deepEqual(run(newExitCode,home,tile,{me:{lease}}),run(oldExitCode,home,tile,{me:{lease}}),home.id+' old expired record');
 }
 assert.equal(wards.length,1890);assert.equal(resolved+blocked+notResidential,1890);assert(resolved>0);
 console.log(JSON.stringify({actualMap:true,doors:wards.length,resolved,blocked,notResidential,oldUndefined,unsafeMarker,firstUnsafe,productionWrites:0}));
});
test('historical actual blocked doorstep, sold/replaced right, role change and no alternative safe exit',()=>{
 const sample=historicalLamp(world,0),{home,tile,door,map,walkable:open}=sample;const expected=rentalDoorAccess(tile,home.id,open,sample.streetPlace).point;
 assert.equal(open(door[0],door[1]),false);assert.equal(run(oldExitCode,home,tile,{map,open}),undefined);assert.deepEqual(run(newExitCode,home,tile,{map,open}),expected);
 const nextHome=apartment(30),otherLease={city:nextHome.city,unit:30,until:45};assert.deepEqual(run(newExitCode,home,tile,{map,open,me:{lease:otherLease}}),expected);
 assert.equal(run(newExitCode,home,tile,{map,open:()=>false}),null);
 assert.equal(run(newExitCode,home,tile,{map,open,bound:false}),undefined);
 assert.equal(run(newExitCode,home,tile,{map,open,floor:2}),undefined);
 const prior={id:home.id,scope,point:expected};assert.deepEqual(run(newExitCode,home,tile,{map,open,prior}),expected);
 assert.deepEqual(run(newExitCode,home,tile,{map,open,prior:{...prior,scope:'b'.repeat(64)}}),expected);
 // No new right: fake foreign current door/marker cannot be used.
 assert.equal(run(newExitCode,home,tile,{map,open,street:{...tile.stops,[home.id]:[...door]}}),null);
 const different={...world,venues:new Map(world.venues)};different.venues.set(home.id,{...world.venues.get(home.id),use:'retail'});assert.equal(run(newExitCode,home,tile,{map:different,open}),undefined);
});
