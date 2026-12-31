// Offline adapter. It deliberately has no database, session or migration imports.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {RATE,generateCity} from '../../site/city-lab-engine.mjs';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {territories} from '../../site/city2d-territories.js';

const read=name=>JSON.parse(readFileSync(new URL('../../design/world/'+name+'.json',import.meta.url),'utf8'));
export const rules=read('city-scale-rules');
assert.equal(rules.status,'candidate');
assert.equal(rules.clockRate,RATE);
assert.equal(rules.unitsPerKm,pixelsPerKm);
assert.deepEqual(read('territories'),territories);
const regions=read('regions');
const byId=new Map(regions.map(q=>[q.id,q]));
export const toMap=km=>km.map(v=>Math.round(v*pixelsPerKm));
export const toKm=xy=>xy.map(v=>v/pixelsPerKm);
export function districtBaseline(){
 return regions.filter(q=>q.tier==='district').map(({id,population,housingUnits,jobs,employed,medianRent})=>
  ({id,population,housingUnits,jobs,employed,medianRent}));
}
export function cityPlan(id){
 const c=byId.get(id);
 if(c?.tier!=='city')throw new RangeError('unknown administrative city');
 const data=read('cities/'+id);
 assert.deepEqual(c,data.city);
 const at=Object.fromEntries(data.settlements.filter(row=>row[3]==='main').map(row=>
  [row[0],Object.fromEntries(row.map((value,i)=>[data.settlementColumns[i],value]))]));
 const main=Object.values(at)[0];
 return {version:rules.version,status:rules.status,city:c,origin:toMap(c.center),main,districts:data.districts,
  expansion:data.expansion,routeIds:c.routeIds};
}
// The lab renders a sample neighborhood. Its own parcel counts never enter
// the national census or determine the number of households.
export function labSample(id){
 const plan=cityPlan(id);
 const {city,main,districts}=plan;
 const d=districts.find(q=>q.id===main.districtId);
 const requiredUnits=Math.ceil(main.population/main.household/main.occupancy);
 assert.ok(Number.isSafeInteger(requiredUnits)&&requiredUnits>0);
 const sample=generateCity({cityId:id,scope:'urban-core',seed:rules.version+'/'+id,
  scenario:{name:city.industry,housingBias:requiredUnits/main.housingUnits,
   officeBias:d.jobs/d.employed,transitInvestment:d.economy.costIndex}});
 return {plan,sample};
}
if(import.meta.main){
 const baseline=districtBaseline();
 assert.equal(baseline.length,296);
 assert.equal(baseline.reduce((s,q)=>s+q.population,0),25000000);
 for(const q of regions.filter(q=>q.tier==='city')){
  const {plan,sample}=labSample(q.id);
  assert.equal(plan.main.population,q.main);
  assert.ok(sample.plots.length&&sample.cityId===q.id);
 }
 console.log('63 city profiles → city lab, 296 macro rows, 25,000,000 NPC residents (planning only)');
 if(process.argv[2]){
  const registry=await import(pathToFileURL(resolve(process.argv[2])));
  const regions=registry.createDistrictRegions({baseline});
  assert.equal(regions.reduce((s,q)=>s+q.population,0),25000000);
  console.log('macro registry accepted',regions.length);
 }
}
