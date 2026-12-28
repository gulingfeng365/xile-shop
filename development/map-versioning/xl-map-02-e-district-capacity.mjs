// District planning model only. Explicit model fields are not registered people,
// jobs, housing, staffed seats or paid services. Owners must supply formal evidence.
import {readFileSync} from 'node:fs';
import {territories} from '../../site/city2d-territories.js';
const dimensions={
 housingResidents:{demand:'population',supply:'capacity',unit:'residents'},
 employment:{demand:'employed',supply:'jobs',unit:'jobs-vs-modeled-employed'},
 primaryAndOtherEducation:{demand:'pupilDemand',supply:'schoolSeats',unit:'modeled-pupils'},
 clinicVisits:{demand:'clinicDemand',supply:'clinicVisitsDay',unit:'modeled-visits-per-day'}
};
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const number=n=>valid(n)?n:null;
const deficit=(d,s)=>d===null||s===null?null:Math.max(0,d-s);
const total=nums=>nums.every(valid)?nums.reduce((a,b)=>a+b,0):null;
export function districtCapacityPlanning(regions){
 if(!Array.isArray(regions))throw Error('missing-planning-source');
 const official=territories.filter(t=>t.tier==='district');
 const source=regions.filter(r=>r.tier==='district');
 const byId=new Map(source.map(r=>[r.id,r]));
 if(source.length!==296||byId.size!==296||official.length!==296)throw Error('district-scope-mismatch');
 const districts=official.map(d=>{
   const r=byId.get(d.id);
   const city=territories.find(t=>t.id===d.parentId&&t.tier==='city');
   if(!r||!city||r.cityId!==city.id||r.stateId!==city.parentId||r.parentId!==city.id)throw Error('district-hierarchy-mismatch');
   const indicators=Object.fromEntries(Object.entries(dimensions).map(([k,m])=>{
     const demand=number(r[m.demand]),supply=number(r[m.supply]);
     return [k,{unit:m.unit,modelDemand:demand,modelSupply:supply,modelShortfall:deficit(demand,supply),formalDemand:null,formalCapacity:null,formalShortfall:null}];
   }));
   return {districtId:d.id,cityId:city.id,stateId:city.parentId,modelPopulation:number(r.population),modelHousingUnits:number(r.housingUnits),modelFacilityCounts:Object.fromEntries(['shop','supermarket','mall','school','college','vocational','research','clinic','hospital','civic','office','workshop','railStation'].map(k=>[k,number(r.facilities?.[k])])),indicators};
 });
 const aggregate=(id,members)=>({id,districtCount:members.length,modelPopulation:total(members.map(d=>d.modelPopulation)),
   modelFacilityCounts:Object.fromEntries(Object.keys(members[0].modelFacilityCounts).map(k=>[k,total(members.map(d=>d.modelFacilityCounts[k]))])),
   indicators:Object.fromEntries(Object.entries(dimensions).map(([key,m])=>{
     const rows=members.map(d=>d.indicators[key]),demand=total(rows.map(i=>i.modelDemand)),supply=total(rows.map(i=>i.modelSupply));
     return [key,{unit:m.unit,modelDemand:demand,modelSupply:supply,modelNetShortfall:deficit(demand,supply),districtGrossShortfall:total(rows.map(i=>i.modelShortfall)),formalDemand:null,formalCapacity:null,formalShortfall:null}];
   }))});
 return {scope:'design-world-regions-planning-model-only',districts,
  cities:territories.filter(t=>t.tier==='city').map(c=>aggregate(c.id,districts.filter(d=>d.cityId===c.id))),
  states:territories.filter(t=>t.tier==='state').map(s=>aggregate(s.id,districts.filter(d=>d.stateId===s.id))),
  national:aggregate('YD',districts),authorizesFormalWrite:false};
}
export const buildDistrictCapacityPlanning=()=>districtCapacityPlanning(JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url),'utf8')));
// D and C reports are physical evidence only; keep them separate from the
// model numbers. No import across unmerged branches or fabricated capacity.
export function attachNonresidentialGeometry(planning,survey){
 if(planning?.scope!=='design-world-regions-planning-model-only'||
    survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||
    !Array.isArray(survey.districts)||survey.districts.length!==296)return null;
 const indexed=new Map(survey.districts.map(d=>[d.district,d]));
 if(indexed.size!==296)return null;
 const geometry=planning.districts.map(d=>{
  const row=indexed.get(d.districtId);
  if(!row||row.city!==d.cityId||!valid(row.observedCount)||!Array.isArray(row.buildings)||
      row.observedCount!==row.buildings.length||
      (row.observedFootprintM2!==null&&(!Number.isFinite(row.observedFootprintM2)||row.observedFootprintM2<0)))return null;
  return {districtId:d.districtId,observedMappedBuildings:row.observedCount,observedFootprintM2:row.observedFootprintM2,
   scope:'sampled-map-geometry-only',formalCapacity:null};
 });
 return geometry.includes(null)?null:geometry;
}
// Direct use of original workforce getter remains with the owner. Its city
// result is not downallocated to districts or inferred from modeled jobs.
export function projectOwnerWorkforceCity(snapshot,expected){
 if(snapshot?.ok!==true||snapshot.scope!=='world63-formal-workforce-capacity-v1'||
   !expected||expected.epochId!==snapshot.epochId||expected.worldVersion!==snapshot.worldVersion||
   expected.worldMs!==snapshot.worldMs||snapshot.writes!==0||!Array.isArray(snapshot.cities)||snapshot.cities.length!==63)return null;
 const cities=territories.filter(t=>t.tier==='city');
 return snapshot.cities.map((c,index)=>({
   cityId:cities[index].id,worldVersion:snapshot.worldVersion,
   observedExplicitCapacity:number(c?.explicitCapacityTotal),
   observedConfiguredRoleQuotes:number(c?.configuredRoleQuotes),
   observedCurrentReceiptLinkedAppointments:number(c?.currentReceiptLinkedAppointments),
   actualVacancy:null,actualOnDuty:null,districtAllocation:null,authorizesEmployment:false
 }));
}
// Eggregate D's purely conditional building programme checks at district/city
// scale, keeping the planning catalogue and physical sample counts separate.
export function summarizeCandidateProgrammes(planning,programmeDistricts){
 if(planning?.scope!=='design-world-regions-planning-model-only'||!Array.isArray(programmeDistricts)||programmeDistricts.length!==296)return null;
 const map=new Map(programmeDistricts.map(r=>[r.district,r]));
 if(map.size!==296)return null;
 const rows=planning.districts.map(d=>{
   const r=map.get(d.districtId);
   if(!r||r.city!==d.cityId||!Array.isArray(r.programmeRows)||!valid(r.observedBuildings)||r.programmeRows.length>r.observedBuildings)return null;
   const counts={};
   for(const p of r.programmeRows){
     if(p.scope!=='candidate-space-programme-only'||p.actualOperatingCapacity!==null||p.actualFunctionalFit!==null||
         typeof p.programme!=='string'||!['boolean','object'].includes(typeof p.candidateGroundEnvelopeInsufficient)||
         (p.candidateGroundEnvelopeInsufficient!==null&&typeof p.candidateGroundEnvelopeInsufficient!=='boolean'))return null;
     const c=counts[p.programme]??={sampled:0,scenarioEnvelopeShortfall:0,unknownGeometry:0};
     c.sampled++;c.scenarioEnvelopeShortfall+=Number(p.candidateGroundEnvelopeInsufficient===true);
     c.unknownGeometry+=Number(p.candidateGroundEnvelopeInsufficient===null);
   }
   return {...d,observedMappedBuildings:r.observedBuildings,candidateProgrammeCounts:counts};
 });
 if(rows.includes(null))return null;
 const aggregate=(id,rs)=>{
  const counts={};
  for(const r of rs)for(const [k,v] of Object.entries(r.candidateProgrammeCounts)){
   const c=counts[k]??={sampled:0,scenarioEnvelopeShortfall:0,unknownGeometry:0};
   for(const key of Object.keys(c))c[key]+=v[key];
  }
  return {id,observedMappedBuildings:total(rs.map(r=>r.observedMappedBuildings)),candidateProgrammeCounts:counts,actualCapacity:null,actualShortfall:null};
 };
 return {scope:'candidate-programme-sample-summary-with-model-context',districts:rows,
 cities:planning.cities.map(c=>aggregate(c.id,rows.filter(d=>d.cityId===c.id))),
 states:planning.states.map(s=>aggregate(s.id,rows.filter(d=>d.stateId===s.id))),
 national:aggregate('YD',rows),formalWriteAuthorized:false};
}
