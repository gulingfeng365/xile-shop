import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {ruralHousingSites} from '../../site/city2d-rural-housing-manifest.js';
import {ruralFeederSites} from '../../site/city2d-rural-feeder-manifest.js';
import {existingRuralHomes} from '../../site/city2d-rural-existing-manifest.js';
import {reviewResidentialLot,reviewFloorProposal,summarizeDistricts} from './xl-map-02-c-residential.mjs';
const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
test('national actual named residential catalogue, rural mounted facts and all district planning rows',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),records=[],cities=new Set();
 for(const i of wards.keys()){
  const home=apartment(i),t=map.at(home.i*width+420,originY(home.j)+220),l=t.lots.find(l=>l.plotId===home.id);
  const review=reviewResidentialLot(l);assert.ok(review,home.id);cities.add(home.city);
  const p=t.stops[home.id];records.push({district:p?districtAtKm(project(...p.slice(0,2))):null,review});
  assert.equal(review.registered,null);assert.equal(review.mayRegister,false);
  assert.equal(review.grossBuildingAreaM2,null);
 }
 for(const s of ruralHousingSites){
  const t=map.at(s.spec.i*width+width/2,originY(s.spec.j)+220);
  for(const r of t.ruralHousingCandidate?.receipts??[]){
   const review=reviewResidentialLot(map.venues.get(r.door));assert.ok(review);
   assert.equal(review.kind,'rural');records.push({district:s.spec.district,review});
  }
 }
 let unavailableFeeders=0;
 for(const s of ruralFeederSites){
  const t=map.at(...s.proof.path[0].point);
  if(!t.ruralFeeder){unavailableFeeders++;continue;}
  for(const r of t.ruralHousingCandidate?.receipts??[]){
   const review=reviewResidentialLot(map.venues.get(r.door));assert.ok(review);
   records.push({district:s.spec.district,review});
  }
 }
 for(const r of existingRuralHomes){map.at(...r.point);const review=reviewResidentialLot(map.venues.get(r.door));assert.ok(review);records.push({district:r.district,review});}
 const result=summarizeDistricts(regions,records);
 assert.equal(cities.size,63);assert.equal(result.districts.length,296);assert.equal(new Set(result.districts.map(r=>r.state)).size,12);assert.equal(result.districts.reduce((n,r)=>n+r.planningPopulation,0),25000000);
 assert.ok(records.filter(r=>r.review.kind==='rural').length>15);
 assert.equal(result.actualAvailable,null);
 assert.equal(result.districts.reduce((n,r)=>n+r.mappedBuildings,0)+result.unmatched.length,result.mappedBuildings);
 console.log(JSON.stringify({cities:cities.size,states:12,districts:296,urban:wards.length,rural:records.filter(r=>r.review.kind==='rural').length,unavailableFeeders,unmatched:result.unmatched.length,districtsWithMapped:result.districts.filter(r=>r.mappedBuildings).length,rightsWrites:0}));
});
test('area conservation and exact old-room preservation; proposal never authorizes activation',()=>{
 const floor={floor:1,floorKey:'road-10:1',legacyRoomKeys:['road-10#101','road-10#102']};
 const p={floorKey:floor.floorKey,grossAreaM2:80,commonAreaM2:20,rooms:floor.legacyRoomKeys.map(homeId=>({homeId,usableAreaM2:30}))};
 assert.deepEqual(reviewFloorProposal(floor,p),{ok:true,unallocatedM2:0,geometryVerified:false,rightsVerified:false,mayActivate:false});
 assert.equal(reviewFloorProposal(floor,{...p,grossAreaM2:79}).reason,'area-overflow');
 assert.equal(reviewFloorProposal(floor,{...p,rooms:[p.rooms[0]]}).reason,'legacy-address-mapping');
 assert.equal(reviewFloorProposal(floor,{...p,rooms:[p.rooms[0],p.rooms[0]]}).reason,'legacy-address-mapping');
});
