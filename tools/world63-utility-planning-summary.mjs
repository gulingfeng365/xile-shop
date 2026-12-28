// Model only. Reuse the preserved #993 native utility source and actual public design ledger.
// No formal population, water, electricity, staff, vehicles or dispatch data is written or guessed.
import {cities,shiftMs} from '../site/city2d-jobs.js';
import {utilityBaseline,utilityDemand} from '../development/society/world63-utility-operations.mjs';
import regions from '../design/world/regions.json' with {type:'json'};
import {pathToFileURL} from 'node:url';
const check=(x,m)=>{if(!x)throw Error(m)};
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function buildUtilityPlanningRows(ledger=regions){
 const ds=ledger.filter(r=>r.tier==='district');
 check(cities.length===63&&ds.length===296&&new Set(ds.map(r=>r.id)).size===296,'incomplete district planning ledger');
 const summaries=cities.map((c,city)=>{
  const bases=ds.filter(r=>r.cityId===c.id).map(utilityBaseline);
  check(bases.length>0&&bases.every(b=>b.city===city),'city planning scope mismatch');
  const q={city,cityName:c.name,baselineDistricts:bases.length,baselinePopulation:0,plannedBuildings:0,waterLDay:0,powerKWhDay:0,wasteKgDay:0,roadCrewMinutesDay:0,fireStandbyCrewsPerShift:0};
  for(const b of bases){
   q.baselinePopulation+=b.residents;q.plannedBuildings+=b.buildings;
   const demands=Array.from({length:6},(_,i)=>utilityDemand(b,i*shiftMs));
   q.fireStandbyCrewsPerShift+=demands[0].standbyCrews;
   check(demands.every(x=>x.roadBasis==='transport-land-proxy'&&x.storm===false&&x.heavyTrips===0&&x.standbyCrews===demands[0].standbyCrews),'not a dry baseline');
   for(const d of demands){q.waterLDay+=d.waterL;q.powerKWhDay+=d.powerKWh;q.wasteKgDay+=d.wasteKg;q.roadCrewMinutesDay+=d.roadMinutes;}
  }
  check(Object.entries(q).every(([k,v])=>k==='cityName'?typeof v==='string'&&v.length>0:count(v)),'invalid city summary');
  return q;
 });
 const sum=k=>summaries.reduce((n,r)=>n+r[k],0);
 check(sum('baselineDistricts')===296&&sum('baselinePopulation')===25000000&&sum('plannedBuildings')===3374342&&sum('waterLDay')===3964456450&&sum('powerKWhDay')===422132616,'national model pin differs; re-evaluate ledger before publishing');
 return summaries;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildUtilityPlanningRows(),null,2));
