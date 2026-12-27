import {developmentOutput} from './national-output.mjs';
// Verify one complete generated package. Every selected address is round-tripped.
// Probe one door per city and pattern against the original geometry resolver.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {default:data}=await import('./national-snapshot.mjs');
const {openStreetCity,decodeBuildings}=await import('../development/society/national-life/city2d-national-streets.js');
const {resolveUrbanApartmentAddress,urbanApartmentCatalogueAuthority:authority}=await import('../site/city2d-urban-apartment-catalogue.js');
const {expand}=await import('../site/city2d-roam.js');
const {region,simulate}=await import('../site/city2d-region.js');
const map=expand(region(simulate(0)),0,()=>{});
const seen=new Set();
const rows=[];
const [directory='development/society/national-life/index',out]=process.argv.slice(2);
let count=0,probes=0;
for(const {city,homes} of data.cities){
 const shard=JSON.parse(readFileSync(join(directory,'urban/city-'+city+'.json')));
 const raw=gunzipSync(Buffer.from(shard.rows,'base64'));
 const index=decodeBuildings(shard,raw);
 assert.equal(index.city,city);
 assert.throws(()=>decodeBuildings(shard,raw.slice(1)));
 const model=openStreetCity(index,homes.urban);
 const {summary:s}=model;
 assert.equal(s.familyFloors+s.splitFloors,s.units);
 assert.equal(s.byBeds[0],s.splitFloors*2);
 assert.equal(s.rental+s.owned,s.units);
 assert.equal(model.at(-1),null);
 assert.equal(model.at(s.units),null);
 assert.equal(model.resolve('road-000001#101'),null);
 assert.equal(model.resolve('road-000001#101\n'),null);
 const checked=new Set(),beds=[0,0,0,0];
 let rentals=0,ordinal=0;
 for(let b=0;b<index.doors.length;b++){
   const door=index.doors[b];
   assert.ok(!seen.has(door),'duplicate door');
   seen.add(door);
   const units=model.building(b);
   for(const u of units){
     const match=model.resolve(u.homeId);
     if(u.ordinal!==ordinal++||match?.ordinal!==u.ordinal||match.beds!==u.beds||u.mayAllocate!==false||u.actualTenancy!==null)
       assert.fail('address mismatch: '+u.homeId);
     if(u.tenure==='rental')rentals++;
     beds[u.beds-1]++;
     const key=index.types[b]+'/'+u.layoutKind+'/'+u.room%100;
     if(!checked.has(key)||b===index.doors.length-1){
       checked.add(key);
       const real=await resolveUrbanApartmentAddress(map,u,authority,{includeGeometry:true});
       assert.equal(real?.city,city,u.homeId);
       assert.equal(real?.homeId,u.homeId);
       assert.equal(real?.verifiedIndependentBeds,u.beds);
       assert.ok(real?.previewGeometry);
       assert.deepEqual(model.at(u.ordinal),u);
       probes++;
     }
   }
 }
 assert.equal(ordinal,s.units);
 assert.equal(rentals,s.rental);
 assert.deepEqual(beds,s.byBeds);
 for(const pct of [0,100]){
   const alt=openStreetCity(index,homes.urban,pct);
   assert.equal(alt.summary.units,s.familyFloors+(pct?s.studioFloors:0));
   assert.equal(alt.resolve(alt.at(alt.summary.units-1).homeId).ordinal,alt.summary.units-1);
 }
 rows.push({city,...s});
 count+=s.units;
 console.log(city,count,probes);
}
const totals=Object.fromEntries(['eligibleBuildings','entrances','tiles','familyFloors','dwellingFloors','units','bedPlaces','additionalKeys','rental','owned','minimumShortage']
 .map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
assert.equal(totals.units,count);
if(out)writeFileSync(developmentOutput(out),JSON.stringify({scope:'static-city2d-map',probes,totals,rows},null,2)+'\n');
console.log('All city index checks passed',totals);
