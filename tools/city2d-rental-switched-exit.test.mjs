import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {blocker,streetStops}=await import('../site/city2d-geometry.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {rentalDoorAccess}=await import('../site/city2d-destination-search.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {homeLeaseTiming}=await import('../site/city2d-world-calendar.js');
const {shiftMs}=await import('../site/city2d-jobs.js');

test('same-character lease replacement preserves only the original one-way safe exit',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
 const first=apartment(0),other=apartment(1),room=first.id+':1';
 assert.notEqual(first.id,other.id);
 const scope='a'.repeat(64),point=[7903393,8332908],street=world.at(...point).stops;
 assert.equal(blocker('street',...street[first.id].slice(0,2),world,true),'metal');
 const canWalk=(x,y)=>!blocker('street',x,y,world,true);
 const data={tick:40,paused:false,me:{lease:{unit:0,city:first.city,until:44}},
  trafficClock:{protocol:'world63-dual-phase-v1',worldMs:40*shiftMs,motionMs:10,revision:2,rate:1.5,paused:false}};
 let currentScope=scope,active=room;
 const entry={id:first.id,scope,point};
 const ctx=createContext({world63OwnerPlay:true,indoor:()=>true,floor:1,inStore:()=>false,inMetro:()=>false,
  inDetention:()=>false,here:()=>active.slice(0,-2),roomKey:()=>active,apartment,wards,world,street,
  rentalEntryFoot:entry,walkable:canWalk,pedestrianRoadPlace,rentalDoorAccess,homeLeaseTiming,
  society:{sessionRejected:()=>false,visualReturnScope:()=>currentScope,tradeSnapshot:()=>data,live:()=>true}});
 const run=s=>runInContext(s,ctx);
 run(src.slice(src.indexOf('function officialHomeBinding(){'),src.indexOf('function sameOfficialHome(binding){')));
 assert.equal(run('officialHomeBinding().unit'),room);
 run('rememberRentedHomeEntrance()');
 assert.equal(entry.verifiedRoom,room);
 assert.deepEqual(run('officialRentalExit()'),point);
 data.trafficClock.worldMs=44*shiftMs;
 assert.equal(run('officialHomeBinding()'),null);
 assert.deepEqual(run('officialRentalExit()'),point);
 data.me.lease={unit:1,city:other.city,until:86};
 assert.equal(run('officialHomeBinding()'),null,'renewal outside this room does not return an editing binding');
 assert.deepEqual(run('officialRentalExit()'),point,'new-room record cannot send the old resident to their old lamp pole or foreign home');
 const fallback=rentalDoorAccess(world.at(...point),first.id,canWalk,(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y));
 ctx.walkable=(x,y)=>canWalk(x,y)&&(x!==point[0]||y!==point[1]);
 assert.deepEqual(Array.from(run('officialRentalExit()')),fallback.point,'blocked saved point chooses only the original door’s safe grid');
 ctx.walkable=()=>false;
 assert.equal(run('officialRentalExit()'),null,'if blocked stay inside instead of using raw coordinates');
 ctx.walkable=canWalk;currentScope='b'.repeat(64);
 assert.equal(run('officialRentalExit()'),null,'identity change cannot reuse the previous occupant entrance proof');
 currentScope=scope;ctx.rentalEntryFoot={id:first.id,scope,point};
 assert.equal(run('officialRentalExit()'),undefined,'without admitted tenure there is no old-lease exit privilege');
 run('rememberRentedHomeEntrance()');
 assert.equal(ctx.rentalEntryFoot.verifiedRoom,undefined,'no proof minting after another lease occupies the actor record');
 active=other.id+':2';
 ctx.rentalEntryFoot=entry;
 assert.equal(run('officialRentalExit()'),undefined,'the original door proof cannot be used from any other room');
 assert.match(src,/if\(world63OwnerPlay&&n===1&&lot.use==='residential'\)rememberRentedHomeEntrance\(\)/);
});
