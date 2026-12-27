// Build-time join of anonymous aggregates only. Never export NPC IDs, source
// ordinals, ledgers, membership flags or unprocessed identity/age records.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {verifiedEconomicCohorts as census} from '../development/society/world63-formal-economic-cohorts.mjs';
import {cities} from '../site/city2d-jobs.js';
import {buildNationalHomes,summarizeHomes} from './national-homes-build.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const regions=JSON.parse(read('design/world/regions.json'));
const source=JSON.parse(read('development/society/world63-c38-income-source-audit.json')).archive;
const raw=gunzipSync(Buffer.from(read('development/society/world63-c38-income-projection.json.gz.b64'),'base64'));
const incomeCheck=JSON.parse(read('development/society/world63-c38-income-projection-proof.json')).sourceScan;
assert.equal(createHash('sha256').update(raw).digest('hex'),incomeCheck.rawSha);
const income=JSON.parse(raw);
const {distribution:archive,pins}=census;
assert.equal(archive.verified,true);
assert.equal(archive.source,'c38-verified-allocation-aggregate-v1');
assert.equal(source.allocationHash,archive.allocationHash);
assert.equal(source.catalogManifest,pins.catalog);
assert.equal(source.sourceCutoff,archive.cutoffWorldMs);
assert.equal(archive.cutoffWorldMs,pins.cutoff);
assert.equal(archive.identityRoot,pins.identityRoot);

const homes=buildNationalHomes();
const summary=summarizeHomes(homes.map(h=>h.summary));
const pick=(row,keys)=>Object.fromEntries(keys.map(k=>[k,row[k]]));
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const index=(rows,field,size)=>{
  const entries=new Map(rows.map(r=>[r[field],r]));
  assert.equal(entries.size,rows.length);
  assert.equal(entries.size,size);
  return entries;
};
const historic=index(archive.rows,'originDistrict',296);
const earnings=index(income.districts,'district',296);
const districts=index(regions.filter(d=>d.tier==='district'),'id',296);
const citiesById=index(regions.filter(r=>r.tier==='city'),'id',63);

// C38 archive age bands end in 23–59 and 60+. The *same cutoff* income
// archive counts 65+ separately (world63-c38-income-distribution-audit.mjs).
// This gives 60–64 exactly. No 600k rescaling or synthetic ages.
function historicalAge(r,p){
 const [a,b,c,d,e,f,g]=r.ages;
 assert.equal(r.ages.length,7);
 assert.equal(r.persons,p.people);
 assert.equal(r.households,p.households);
 assert.equal(a+b+c+d,r.minors);
 assert.equal(r.minors,p.minor);
 assert.equal(e+f,r.workingAge);
 assert.equal(g,r.retirementAge);
 const age={age0to5:a,age6to11:b,age12to14:c,age15to17:d,
   age18to22:e,age23to64:f+g-p.retired,age65plus:p.retired};
 assert.ok(g>=p.retired);
 assert.equal(age.age18to22+age.age23to64,p.workingAge);
 assert.ok(Object.values(age).every(n=>Number.isSafeInteger(n)&&n>=0));
 assert.equal(sum(Object.values(age),n=>n),r.persons);
 return age;
}
function locality(p,h){
 for(const k of ['people','households','singleHouseholds','multiHouseholds'])assert.equal(p[k],h[k]);
 assert.equal(p.households,h.tenantTarget+h.ownerTarget);
 assert.equal(p.groups.length,6);
 const groups=p.groups.map(g=>({
   people:g.people,households:g.households,householdTotal:Math.round(g.householdTotal*1000)/1000
 }));
 for(const k of ['people','households'])assert.equal(sum(groups,g=>g[k]),p[k]);
 return {...pick(h,['people','households','singleHouseholds','multiHouseholds','tenantTarget']),groups};
}
const cityData=cities.map(({id,name},city)=>{
 const r=citiesById.get(id),h=homes[city];
 const cityDesign=JSON.parse(read('design/world/cities/'+id+'.json'));
 assert.equal(cityDesign.city.id,id);
 const {type,coordinates}=cityDesign.boundary;
 assert.ok(['Polygon','MultiPolygon'].includes(type));
 const outline=(type==='Polygon'?[coordinates]:coordinates).flat().map(ring=>
    ring.map(([x,y])=>[Math.round(x*100)/100,Math.round(y*100)/100]));
 assert.equal(h.cityId,id);
 assert.equal(r.ordinal,city);
 assert.equal(h.summary.people,r.population);
 assert.equal(h.urban.people,r.urban);
 assert.equal(h.rural.people,r.rural);
 const region=pick(r,['id','population','consumption','farmJobs','passengerTrips']);
 region.facilities=pick(r.facilities,['shop','supermarket','mall','workshop']);
 const rows=h.districts.map(t=>{
   const {district}=t;
   const d=districts.get(district),history=historic.get(district),p=earnings.get(district);
   assert.equal(d.cityId,id);
   assert.equal(history.city,city);
   assert.equal(p.city,city);
   assert.equal(d.population,p.all.people);
   assert.equal(d.urban,p.urban.people);
   assert.equal(d.rural,p.rural.people);
   assert.equal(d.schoolSeats,(d.sharedSchools+d.facilities.school)*850);
   assert.equal(d.clinicVisitsDay,(d.sharedClinics+d.facilities.clinic)*60);
   return {district,city,name:d.name,medianRent:d.medianRent,landValue:d.economy.landValue,population:d.population,age:historicalAge(history.all,p.all),
     urban:locality(p.urban,t.urban),rural:locality(p.rural,t.rural),
     ...pick(d,['center','schoolSeats','clinicVisitsDay','sharedSchools','sharedClinics','serviceHub']),
     facilities:pick(d.facilities,['clinic','hospital','school'])};
 });
 assert.equal(sum(rows,d=>d.population),r.population);
 return {city,id,name,region,outline,center:r.center,industry:r.industry,province:r.parentId,
   districts:rows,homes:h};
});
const rows=cityData.flatMap(c=>c.districts);
index(rows,'district',296);
const age=Object.fromEntries(Object.keys(rows[0].age).map(k=>[k,sum(rows,r=>r.age[k])]));
assert.equal(summary.people,25000000);
assert.equal(summary.households,13227834);
assert.equal(sum(rows,r=>r.urban.people),19289129);
assert.equal(sum(rows,r=>r.rural.people),5710871);
assert.equal(sum(Object.values(age),n=>n),summary.people);
assert.equal(age.age6to11+age.age12to14+age.age15to17,3434040);
assert.equal(age.age65plus,2761857);
const snapshot={format:'xile-national-life-v4',cutoffWorldMs:archive.cutoffWorldMs,
  cities:cityData,age,summary,urban:summarizeHomes(homes.map(h=>h.urban)),
  rural:summarizeHomes(homes.map(h=>h.rural)),settlements:sum(homes,h=>h.rows.length),
  formal:false,writes:0};
export default snapshot;
