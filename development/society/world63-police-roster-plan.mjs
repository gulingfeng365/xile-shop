// Police is a policy/adapter of the shared occupation roster, not a second
// database or a separate population generator. The original #430 was never
// deployed; an existing isolated v1 sqlite file is rejected, not migrated.
import {occupationScope,occupationCapacityPlan,occupationShiftWindow,isolatedOccupationRoster} from './world63-occupation-roster.mjs';
export const scope='isolated-police-roster-v1';
const shifts=[{startMinute:0,durationMinutes:480},{startMinute:480,durationMinutes:480},{startMinute:960,durationMinutes:480}];
export function policeCapacityPlan({per100k=200,minimumDistrict=10}={}){
 const genericPlan=occupationCapacityPlan({policies:{1:{mode:'population',per100k,minimumDistrict}}});
 const cities=genericPlan.cities.map(c=>{
  const r=c.occupations[1];
  return {city:c.city,name:c.name,population:c.population,districts:r.districts.map(d=>({id:d.id,name:d.name,population:d.modelPopulation,modeledPublicSafetyJobs:d.modeledJobs,modeledPublicSafetyWorkers:d.modeledWorkers,target:d.target})),
   modeledPublicSafetyJobs:r.modeledJobs,modeledPublicSafetyWorkers:r.modeledWorkers,target:r.target,reservedExistingFixed:r.reservedExistingFixedSlots,maximumAdditional:r.maximumAdditional};
 });
 return {scope,per100k,minimumDistrict,cities,totalPopulation:genericPlan.totalPopulation,target:cities.reduce((n,c)=>n+c.target,0),newRosterRecords:0,formal:false,genericPlan};
}
export const policeShiftWindow=(group,worldMs)=>occupationShiftWindow(shifts,group,worldMs);
function assignment(r){
 if(!r||r.scope!==scope||r.assignment!=='police')return null;
 return {...r,scope:occupationScope,assignment:'occupation',sector:1};
}
export function isolatedPoliceRoster(db,{requestedScope,readIdentity,readEmployer,plan=policeCapacityPlan()}={}){
 if(requestedScope!==scope||plan.scope!==scope||typeof readIdentity!=='function'||typeof readEmployer!=='function')throw new Error('explicit isolated police identity and employer authority required');
 const roster=isolatedOccupationRoster(db,{requestedScope:occupationScope,plan:plan.genericPlan,readIdentity:id=>assignment(readIdentity(id)),
  readEmployer:id=>{const e=readEmployer(id);return e?.scope===scope&&e.sector===1?{...e,scope:occupationScope}:null;}});
 return {
  enroll(record){return roster.enroll(assignment(record))},
  district(districtId,worldMs,options={}){
   const city=plan.cities.find(c=>c.districts.some(d=>d.id===districtId))?.city;
   return roster.district({city,districtId,sector:1,worldMs,limit:options?.limit,offset:options?.offset,afterId:options?.afterId});
  },
  get(id){const row=roster.get(id);return row?.sector===1?row:undefined;}
 };
}
