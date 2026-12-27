import {developmentOutput} from './national-output.mjs';
// Verify every available rural address against the same terrain modules as
// city2d-roam. No synthetic occupant, entitlement, unverified bed, or inferred
// extra flat for a house with an internal upstairs.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {ruralDistrictShards} from '../site/city2d-rural-shard-index.js';
import {ruralHousingSites} from '../site/city2d-rural-housing-manifest.js';
import {ruralFeederSites} from '../site/city2d-rural-feeder-manifest.js';
import {createRuralDistrictShardLoader} from '../site/city2d-rural-district-shard-loader.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {national,blockCoords} from '../site/city2d-grid.js';
import {seats} from '../site/city2d-nation-data.js';
const target=process.argv[2];
assert.ok(national&&target,'CITY_NATIONAL=1 node tools/national-rural-index.mjs PATH');
developmentOutput(target);
const matches=readFileSync('site/city2d-roam.js','utf8').match(/from '(\.\/city2d-rural-parcel-mount\.js[^']*)'/);
assert.ok(matches,'Cannot resolve map parcel component');
const {configureRuralParcelShards,prepareRuralParcelDistrict,readVerifiedRuralPhysicalAddress}=
  await import('../site/'+matches[1].slice(2));
const loader=createRuralDistrictShardLoader(ruralDistrictShards,{
 origin:'https://local.invalid',
 fetchImpl:async url=>new Response(readFileSync('site/'+url.pathname.split('/').at(-1)))
});
configureRuralParcelShards(loader);
const map=expand(region(simulate(0)),0,()=>{});
const cityList=seats.map(({id},city)=>({city,id,rows:[],beds:0,unknownBeds:0}));
const sites=new Map(JSON.parse(readFileSync('design/world/settlements.json')).map(s=>[s.id,s]));
const seen=new Set();
function record(r) {
 const site=sites.get(r.settlement);
 assert.equal(site?.districtId,r.district);
 const c=cityList.find(c=>c.id===site.cityId);
 assert.ok(c);
 assert.ok(!seen.has(r.home));
 assert.equal(r.door+'#101',r.home);
 seen.add(r.home);
 c.rows.push([+r.door.slice(5),r.settlement,r.actualBedPlaces??null,r.actualRooms??null,...r.doorPoint]);
 if(r.actualBedPlaces)c.beds+=r.actualBedPlaces;
 else c.unknownBeds++;
}
for(const {receipts} of [...ruralHousingSites,...ruralFeederSites]){
 const {i,j}=blockCoords(Math.floor(+receipts[0][0].slice(5)/4));
 const t=map.at(i*840+420,originY(j)+220);
 for(const [door] of receipts){
   const r=t.ruralHousingCandidate?.receipts.find(x=>x.door===door);
   assert.ok(r,door);
   record(r);
 }
}
for(const {district} of ruralDistrictShards){
 const {rows}=await loader.load(district);
 await prepareRuralParcelDistrict(district);
 for(const row of rows)for(const [key,,proof] of row.parcels){
   for(const sig of proof){
     const door=row.format===2?'road-'+(key*4+sig[0]):sig[0];
     const r=readVerifiedRuralPhysicalAddress(map,door+'#101');
     assert.ok(r?.physicalAddressVerified,door);
     record(r);
   }
 }
 console.log(district,seen.size);
}
assert.equal(seen.size,43582);
const result=cityList.map(({city,rows,beds,unknownBeds})=>({
 city,units:rows.length,beds,unknownBeds,
 rows:gzipSync(JSON.stringify(rows.sort((a,b)=>a[0]-b[0])),{level:9}).toString('base64')
}));
writeFileSync(target,JSON.stringify(result));
