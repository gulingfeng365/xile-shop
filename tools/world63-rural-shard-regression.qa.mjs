// Run with CITY_NATIONAL=1 node tools/world63-rural-shard-regression.qa.mjs [--all].
// The default checks one actual parcel per settlement plus every shard byte and
// every address key. --all additionally walks every recorded parcel and interior.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blockKey,blockCoords,national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {ruralFeederTileMid} from '../site/city2d-rural-feeder.js';
import {ruralFeederSites} from '../site/city2d-rural-feeder-manifest.js';
import {ruralHousingSites} from '../site/city2d-rural-housing-manifest.js';
import {existingRuralHomes} from '../site/city2d-rural-existing-manifest.js';
import {ruralDistrictShards} from '../site/city2d-rural-shard-index.js';
import {createRuralDistrictShardLoader} from '../site/city2d-rural-district-shard-loader.js';
import {ruralInteriorPlan} from '../site/city2d-rural-interior.js';
import {blocker} from '../site/city2d-geometry.js';
import {residentialUnits} from '../site/city2d-residential-units.js';
import {districtInfillSites} from '../site/city2d-district-infill-manifest.js';
import {roadPreservedHousingSites} from '../site/city2d-district-infill.js';

assert.ok(national, 'set CITY_NATIONAL=1 before starting Node');
const all=process.argv.includes('--all');
const site=new URL('../site/',import.meta.url);
// The real map imports a versioned ES module. Loading the unversioned module
// here would register shards on a different instance and bypass the real map.
const mountPath=readFileSync(new URL('city2d-roam.js',site),'utf8')
 .match(/from ['"](\.\/city2d-rural-parcel-mount\.js(?:\?[^'"]+)?)['"]/);
assert.ok(mountPath);
const parcels=await import(new URL(mountPath[1],site));
const origin='https://rural-map.invalid';
const loader=createRuralDistrictShardLoader(ruralDistrictShards,{origin,fetchImpl:async url=>{
 const request=new URL(url);
 assert.equal(request.origin,origin);
 const entry=ruralDistrictShards.find(d=>d.asset===request.pathname);
 assert.ok(entry);
 assert.equal(request.searchParams.get('v'),entry.sha256.slice(0,20));
 return new Response(readFileSync(new URL(entry.asset.split('/').at(-1),site)));
}});
parcels.configureRuralParcelShards(loader);
const map=expand(region(simulate(0)),0,()=>{});
const occupied=new Set(),keys=new Set(),doors=new Set(),sources=new Set();
for(const s of districtInfillSites)
 for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)occupied.add(blockKey(s.i+x,s.j+y));
for(const s of roadPreservedHousingSites())
 for(let y=0;y<=1;y++)for(let x=0;x<=1;x++)occupied.add(blockKey(s.i+x,s.j+y));
assert.equal(occupied.size,districtInfillSites.length*9+roadPreservedHousingSites().length*4);
function reserve(key){
 assert.ok(!occupied.has(key),'district infill and rural house overlap at '+key);
 assert.ok(!keys.has(key),'repeated rural parcel '+key);
 keys.add(key);
}
let beds=0,rooms=0,floors=0,interiorStops=0;
function verify(key,source,expected,type){
 const {i,j}=blockCoords(key),t=map.at(...ruralFeederTileMid(i,j));
 const label=source+' '+key;
 assert.equal(t.key,key,label);
 assert.equal(t.ruralHousingCandidate?.source,source,label);
 assert.equal(t.ruralHousingCandidate.rightsAssigned,false);
 if(type==='shard')assert.equal(t.ruralParcelCandidate?.existingSurface,true);
 if(type==='feeder')assert.equal(t.ruralFeeder?.existingSurface,true);
 const receipts=t.ruralHousingCandidate.receipts;
 assert.equal(receipts.length,expected,label);
 for(const r of receipts){
  assert.ok(!doors.has(r.door),r.door);
  doors.add(r.door);
  const lot=map.venues.get(r.door);
  assert.equal(lot?.residentialRegistrationPending,true);
  assert.deepEqual([...residentialUnits(lot)].map(u=>u.home),[r.door+'#101']);
  assert.deepEqual(t.stops[r.door].slice(0,2),r.doorPoint);
  for(const point of [r.doorPoint,r.landing])assert.equal(blocker('street',...point,map,true),undefined);
  if(type==='shard'){
   const address=parcels.readVerifiedRuralPhysicalAddress(map,r.home);
   assert.equal(address?.physicalAddressVerified,true);
   assert.equal(address.registrationPending,true);
   assert.equal(address.rightsAssigned,false);
   assert.equal(address.actualTenure,null);
   assert.equal(address.actualOccupants,null);
   assert.equal(address.rentalListing,null);
   assert.deepEqual(address.doorPoint,r.doorPoint);
   assert.equal(parcels.readVerifiedRuralPhysicalAddress(map,r.door+'#201'),null);
  }
  let bedCount=0,roomCount=0;
  for(let f=1;f<=lot.levels;f++){
   const plan=ruralInteriorPlan(lot,f);
   assert.equal(plan?.unassigned,true,r.door);
   if(f===1)assert.ok(plan.stops.exit);
   if(f<lot.levels)assert.ok(plan.stops['rural-stairs-up']);
   if(f>1)assert.ok(plan.stops['rural-stairs-down']);
   for(const stop of Object.values(plan.stops)){
    assert.ok(plan.canWalk(stop[0],stop[1]),r.door);
    interiorStops++;
   }
   assert.equal(plan.items.filter(s=>s.kind==='bed').length,plan.sleepingCapacity);
   bedCount+=plan.sleepingCapacity;
   roomCount+=plan.roomCount;
   floors++;
  }
  assert.equal(lot.ruralSleepingCapacity,bedCount);
  assert.equal(lot.ruralRoomCount,roomCount);
  beds+=bedCount;
  rooms+=roomCount;
 }
}
for(const s of ruralHousingSites){reserve(s.key);verify(s.key,s.spec.source,s.receipts.length,'initial')}
assert.equal(doors.size,362);
for(const s of ruralFeederSites){
 const key=s.proof.path[0].key;
 reserve(key);
 verify(key,s.spec.source,s.receipts.length,'feeder');
}
assert.equal(doors.size,476);
for(const s of existingRuralHomes){
 const t=map.at(...s.point);
 const converted=map.venues.get(s.door)?.ruralExistingResidential;
 assert.equal(converted?.existingGeometry,true);
 assert.equal(converted.formalOccupancyVerified,false);
 assert.deepEqual(t.stops[s.door].slice(0,2),s.point);
 assert.equal(doors.has(s.door),false);
}
assert.equal(existingRuralHomes.length,15);
let catalogue=doors.size,shardParcels=0;
for(const d of ruralDistrictShards){
 const ready=await parcels.prepareRuralParcelDistrict(d.district);
 assert.equal(ready.homes,d.homes);
 const loaded=loader.get(d.district);
 assert.equal(loaded.verifiedDigest,d.sha256);
 assert.ok(parcels.ruralParcelLoadedDistricts().length<=6);
 const before=doors.size;
 for(const s of loaded.rows){
  assert.ok(!sources.has(s.spec.source));
  sources.add(s.spec.source);
  for(const [k,,proof] of s.parcels){
   reserve(k);
   shardParcels++;
   catalogue+=proof.length;
   if(all||k===s.parcels[0][0])verify(k,s.spec.source,proof.length,'shard');
  }
 }
 if(all){
  assert.equal(doors.size-before,d.homes);
  console.log(d.district,doors.size);
 }
}
assert.equal(loader.metrics().requests,ruralDistrictShards.length);
assert.equal(shardParcels,33130);
assert.equal(catalogue,43582);
if(all)assert.equal(doors.size,catalogue);
assert.deepEqual(loader.metrics().pending,[]);
assert.equal(parcels.ruralParcelDistrictReady(ruralDistrictShards[0].district),false);
await parcels.prepareRuralParcelDistrict(ruralDistrictShards[0].district);
assert.equal(parcels.ruralParcelDistrictReady(ruralDistrictShards[0].district),true);
console.log(JSON.stringify({all,districtShards:ruralDistrictShards.length,settlements:sources.size,
 shardParcels,catalogue,existing:existingRuralHomes.length,checkedDoors:doors.size,beds,rooms,floors,interiorStops,
 resident:loader.metrics().resident.length,reloaded:true}));
