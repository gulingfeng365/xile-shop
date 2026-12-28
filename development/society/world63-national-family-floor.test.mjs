import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {planUrbanFamilyOrStudios,urbanFamilyGeometryAuthority as G} from '../../site/city2d-urban-family-interiors.js';
import {openVerifiedResidentialGeometryCatalogue,residentialRegistrationAuthority} from './world63-residential-unit-registration.mjs';
import {describeFamilyFloor} from './world63-national-family-floor.mjs';

test('catalogue family floors are exclusive alternatives across the country and never add a registry entry',
 {skip:process.env.NATIONAL_FLOORS!=='1'},async t=>{
 const bytes=readFileSync(new URL('residential-registration/evidence/geometry-candidates.json.gz.b64',import.meta.url),'utf8');
 const raw=gunzipSync(Buffer.from(bytes,'base64')).toString();
 const catalogue=await openVerifiedResidentialGeometryCatalogue(raw,residentialRegistrationAuthority);
 const map=expand(region(simulate(0)),0,()=>{});
 map.syncWorks({});map.syncSites({});
 const live={map,geometryDigest:'1'.repeat(64),worldVersion:1,epochId:'geometry-only',epochAt:1};
 const counts=[0,0,0,0,0],cities=new Set(),districts=new Set(),large=new Set(),keys=new Set();
 for(const [door,,city,district,floor,entrance] of JSON.parse(raw).rows){
  const tile=map.at(...entrance),lot=tile.lots.find(l=>l.plotId===door);
  const plan=planUrbanFamilyOrStudios(map,tile,lot,floor,G);
  assert.equal(plan.mayAllocate,false);
  counts[plan.maxFamilyBeds]++;
  if(!plan.maxFamilyBeds)continue;
  const row=await catalogue.get(door+'#'+floor+'01');
  const choice=await describeFamilyFloor(live,row,plan.maxFamilyBeds);
  assert.equal(choice?.base.sleepingPlacesVerified,1,row.homeId);
  assert.equal(choice.shape.beds,plan.maxFamilyBeds);
  assert.equal(choice.selected.mayAllocate,false);
  assert.equal(choice.selected.consumesAllRoomKeys,true);
  for(const id of choice.selected.reservedRoomKeys){
   assert.equal(keys.has(id),false);
   keys.add(id);
  }
  cities.add(city);
  districts.add(district);
  if(plan.maxFamilyBeds===4)large.add(district);
 }
 assert.equal(cities.size,63);
 assert.deepEqual(counts,[74,0,4010,1366,296]);
 assert.equal(counts.reduce((s,x)=>s+x),catalogue.size);
 t.diagnostic(JSON.stringify({cities:cities.size,districts:districts.size,largeDistricts:large.size,byCapacity:counts,
  mutuallyExclusiveRooms:keys.size,verifiedTenure:0}));
});
