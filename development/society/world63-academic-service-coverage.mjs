// Planning data only. Read the XL-GEO district once, join the original
// occupation model by its exact district key and retain no residents.
// Do not infer a campus jurisdiction from a nearby road or a city name.
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';

const fields=['population','pupilDemand','clinicDemand','schoolSeats','clinicVisitsDay','sharedSchools','sharedClinics'];
const facilities=['school','college','vocational','research','hospital','clinic'];
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const ensure=ok=>{if(!ok)throw Error('invalid XL-GEO service district')};
const gap=(g,k)=>g.jobs[k]-g.counts['employed:'+k];
const aggregates=rows=>Object.freeze(Object.fromEntries([...fields,...facilities,'healthVacancies','educationVacancies']
 .map(k=>[k,sum(rows,k)])));

export function serviceCoverage(sources){
 const plan=occupationCapacityPlan();
 ensure(Array.isArray(sources)&&sources.length===plan.cities.length);
 const cities=[],districts=[],byId=new Map();
 for(const source of sources){
  const {city:c,districts:areas}=source??{},i=c?.ordinal,model=plan.cities[i];
  ensure(source?.version==='XL-GEO-1.0-rc1'&&source.status==='candidate'&&natural(i)&&model&&
   !cities[i]&&model.name===c.name&&model.population===c.population&&Array.isArray(areas)&&
   areas.length===model.occupations[0].districts.length&&fields.every(k=>natural(c[k])&&sum(areas,k)===c[k]));
  const rows=[];
  for(const r of areas){
   const g=populationGroup(plan,i,r?.id);
   ensure(g&&g.population===r.population&&r.tier==='district'&&r.cityId===c.id&&r.parentId===c.id&&
    !byId.has(r.id)&&fields.every(k=>natural(r[k]))&&facilities.every(k=>natural(r.facilities?.[k]))&&
    r.pupilDemand<=r.population&&r.schoolSeats===(r.facilities.school+r.sharedSchools)*850&&
    r.clinicVisitsDay===(r.facilities.clinic+r.sharedClinics)*60);
   // Shared facilities are already in the XL-GEO seat/visit totals. Their
   // count never becomes a second set of physical map points.
   const row=Object.freeze({city:i,cityId:c.id,districtId:r.id,
    ...Object.fromEntries(fields.map(k=>[k,r[k]])),...Object.fromEntries(facilities.map(k=>[k,r.facilities[k]])),
    healthVacancies:gap(g,4),educationVacancies:gap(g,5),formal:false});
   byId.set(r.id,row);rows.push(row);districts.push(row);
  }
  cities[i]=Object.freeze({city:i,cityId:c.id,name:c.name,...aggregates(rows),formal:false});
 }
 ensure(sum(districts,'population')===plan.totalPopulation);
 return Object.freeze({source:'XL-GEO-1.0-rc1',formal:false,registered:null,actualAttendance:null,
  sceneEntities:0,totals:aggregates(districts),cities:Object.freeze(cities),
  districts:Object.freeze(districts.sort((a,b)=>a.city-b.city||a.districtId.localeCompare(b.districtId))),
  area:(city,id)=>byId.get(id)?.city===city?byId.get(id):null});
}
