// Demand and paper posts only. No ID creation, license issuance, vacancy or pay.
import {occupationRole} from './world63-occupation-roster.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {address} from '../../site/city2d-jobs.js';

const sector=4,catalog=roleCatalogForSector(sector);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
// Synthetic shift policies. Capacities are the team's service volumes, not a
// claim about real medicine. The original clinic owner is the only clinician
// who can perform the game's billable action.
const roles=[
 // occupation key, shift service volume, qualification years, experience, offer, duty
 ['base:0',12,16,2,12,'核对到院和协作凭证，执行既有门诊服务'],
 ['base:1',20,12,1,14,'登记候诊，核对护理物资'],
 ['extra:medical-receptionist',30,9,0,12,'按到院记录发候诊号'],
 ['base:2',30,14,2,16,'核对药房存量与本次领用凭据'],
 ['extra:family-doctor',20,16,2,18,'复核全科预约和接诊资料'],
 ['base:3',20,12,1,18,'核对院内转运通道是否畅通'],
 ['extra:lab-technician',24,14,1,16,'登记送检单与检验耗材，不生成结果'],
 ['extra:dentist',24,16,2,18,'复核口腔门诊工位和接待空间'],
 ['extra:pediatrician',24,16,2,18,'核对儿科家庭预约席位'],
 ['extra:physiotherapist',24,14,1,16,'登记康复服务预约与设备可用性'],
 ['base:4',60,16,5,20,'复核结算凭证和服务记录']
];
export function healthPolicies(){
 return roles.map(([key,volume,education,experience,wage,duty])=>{
  const r=occupationRole({sector},key,catalog);
  if(!r)throw Error('health role unavailable');
  return {key,title:r.title,duty,volume,wage,currency:occupationCurrency,proposed:!r.modelRole,
   policy:{minAge:18,minEducation:education,minExperience:experience,certificates:['pilot-health-'+key.replace(':','-')],rank:1,openings:1,capacity:1}};
 });
}
// Caller allocates a *non-overlapping* catchment and supplies the staffed
// floor's verified work points, shift budget and district vacancy ceiling.
// XL-GEO uses 60 visits per clinic per day. Hospitals supply their own cap.
export function planHealthUnit({population,clinicDemand,kind,capacity,workplaces,shiftBudget,
 districtVacancies,authorizedRoleKeys=[],roleDemand={}}={}){
 if(![population,clinicDemand,capacity,workplaces,shiftBudget,districtVacancies].every(natural)
  ||!['clinic','hospital'].includes(kind)||!Array.isArray(authorizedRoleKeys)
  ||new Set(authorizedRoleKeys).size!==authorizedRoleKeys.length||roleDemand===null||Array.isArray(roleDemand)
  ||typeof roleDemand!=='object')return null;
 const policies=healthPolicies(),known=new Set(policies.map(r=>r.key));
 if(authorizedRoleKeys.some(k=>!known.has(k))||
  Object.entries(roleDemand).some(([k,n])=>!known.has(k)||!natural(n)||n>clinicDemand))return null;
 const visits=population===0?0:Math.min(clinicDemand,capacity,kind==='clinic'?60:capacity);
 let budget=shiftBudget,free=Math.min(workplaces,districtVacancies);
 const posts=policies.map(({key,title,duty,wage,currency,volume,policy,proposed})=>{
  const load=Math.min(visits,roleDemand[key]??(proposed&&kind==='clinic'?0:visits));
  const demand=Math.ceil(load/volume),approved=authorizedRoleKeys.includes(key);
  // Reserve one space per required discipline before considering a second
  // person. No vacancy, budget or license can be inferred from the catalog.
  const count=approved&&demand&&free&&budget>=wage?1:0;
  free-=count;budget-=count*wage;
  return {key,title,duty,policy,wage,currency,approved,demand,count};
 });
 for(const p of posts){
  if(!p.count)continue;
  const extra=Math.min(free,p.demand-p.count,Math.floor(budget/p.wage));
  p.count+=extra;free-=extra;budget-=extra*p.wage;
 }
 for(const p of posts){p.shortfall=p.demand-p.count;p.policy={...p.policy,openings:p.count,capacity:p.count};}
 return {kind,population,requestedVisits:clinicDemand,volumeCeiling:visits,capacityGap:clinicDemand-visits,
  allocatedPosts:posts.reduce((n,p)=>n+p.count,0),plannedCost:shiftBudget-budget,posts,
  registered:0,employed:0,confirmedOnDuty:0,paid:0,formal:false};
}

export const healthScope=Object.freeze({pilotId:'trial-health-city1',epoch:'synthetic.pop.health.city1.v2',mode:'isolated-nonplayer-v1'});
export const healthEmployer='pilot:'+healthScope.pilotId+':hospital';
export const healthSite=Object.freeze({city:1,sector,plotId:address(1,4).id,floor:1});
export const healthRoom=healthSite.plotId+':1';
export const healthDistrict='YD-XL-02-D01';
export const healthDoctor='local-10631-10691-0';
export const healthPatient='local-10631-10692-0';
// Existing lobby and real local home IDs. All posts are 1F. 166,236 is
// city2d.js room.counter, 420,250 the existing desk. Four positions come
// from civilianWorkstation. Other slots lie alongside the same furniture,
// checked by actual pilotScenePath and occupied-body sweeps at each handoff.
// The furthest staff clear the check-in point first. The common employer
// assigns groups in order. These staggered private shifts start 07:30–08:00.
const intake=[
 ['base:1','local-10631-10690-0','road-890730565',[107,244]],
 ['base:3','local-10630-10691-0','road-890813877',[107,297]],
 ['base:4','local-10630-10690-0','road-890730561',[704,297]],
 ['extra:family-doctor','local-10632-10690-0','road-890730569',[704,244]],
 ['extra:dentist','local-10630-10692-0','road-890897193',[644,244]],
 ['base:2','local-10631-10693-0','road-890980513',[166,236]],
 ['extra:lab-technician','local-10633-10690-0','road-890730574',[640,297]],
 ['extra:physiotherapist','local-10631-10689-0','road-890647249',[170,297]],
 ['extra:pediatrician','local-10633-10689-0','road-890647258',[210,244]],
 ['extra:medical-receptionist','local-10634-10690-0','road-890730578',[396,250]],
 ['base:0',healthDoctor,'road-890813881',[420,250]]
];
export const healthTeam=Object.freeze(intake.map(([roleKey,localId,homePlotId,xy],slot)=>
 Object.freeze({roleKey,localId,homePlotId,slot,xy:Object.freeze(xy),startMinute:450+slot*3})));
// The managed D1 catalog may expose this reserved table on fresh databases.
// Never inspect its contents or allow unknown tables with a similar name.
export const managedHealthTable=`(type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')='CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID')`;
export const healthMarker=`(SELECT count(*) FROM pop_pilot_meta)=1
 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-health-city1'
 AND epoch='synthetic.pop.health.city1.v2' AND mode='isolated-nonplayer-v1')
 AND EXISTS(SELECT 1 FROM sqlite_master WHERE name='pop_pilot_health_frame' AND type='table')
 AND EXISTS(SELECT 1 FROM sqlite_master WHERE name='pop_pilot_health_capture' AND type='trigger')
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view')
 AND lower(name) NOT GLOB 'sqlite_*' AND lower(name)!='_cf_metadata' AND NOT ${managedHealthTable}
 AND lower(name) NOT IN ('pop_pilot_meta','pop_pilot_duty_head','pop_pilot_duty_binding','pop_pilot_duty_receipt',
 'pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_identity_attested',
 'pop_pilot_identity_employable','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_economy_assert',
 'pop_pilot_scene_state','pop_pilot_scene_receipts','pop_pilot_clinic_unit','pop_pilot_clinic_patient','pop_pilot_clinic_actions',
 'pop_pilot_health_post','pop_pilot_health_visit','pop_pilot_health_task','pop_pilot_health_active','pop_pilot_health_opening',
 'pop_pilot_health_frame',
 'pop_pilot_work_held','pop_pilot_work_desk','pop_pilot_work_interval','pop_pilot_work_classroom','pop_pilot_work_position',
 'pop_pilot_work_external_span','pop_pilot_work_academic_event','pop_pilot_work_verified_event','pop_pilot_work_span'))`;
