// A capacity recommendation for one verified district service area. Nothing
// here can create a resident, a license, an appointment, a seat or a wage.
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {occupationRole} from './world63-occupation-roster.mjs';
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {schools,tracks} from '../../site/city2d-schools.js';
import {seat,desks} from '../../site/city2d-lesson.js';
import {address} from '../../site/city2d-jobs.js';

const types={
 kindergarten:['幼儿园','extra:kindergarten-teacher',12],
 primary:['小学','extra:primary-teacher',24],
 secondary:['中学','extra:secondary-teacher',28],
 university:['大学','base:0',28],
 vocational:['职业培训','extra:vocational-teacher',16],
 research:['研究院','base:1',10]
};
const helpers=['extra:assistant-teacher','base:3'];
export const academicCatalog=roleCatalogForSector(5);
const model=key=>occupationRole({sector:5},key,academicCatalog);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const offers={
 'base:0':[12,22,12,2,'pilot-teacher'],'base:1':[22,25,18,5,'pilot-professor'],
 'base:2':[20,23,16,4,'pilot-research'],'base:3':[14,20,12,2,'pilot-registry'],
 'extra:assistant-teacher':[12,18,12,0,'pilot-class-assistant'],
 'extra:kindergarten-teacher':[14,20,12,1,'pilot-preschool'],
 'extra:primary-teacher':[16,22,14,1,'pilot-primary'],
 'extra:secondary-teacher':[18,22,16,2,'pilot-secondary'],
 'extra:vocational-teacher':[18,22,12,3,'pilot-training']
};
function row(key,demand){
 const r=model(key),[wage,minAge,minEducation,minExperience,certificate]=offers[key];
 if(!r)throw Error('unknown education role');
 return {key,title:r.title,proposed:!r.modelRole,currency:occupationCurrency,wage,demand,count:0,
  policy:{minAge,minEducation,minExperience:Math.max(minExperience,r.requires??0),certificates:[certificate],rank:1}};
}
export function planAcademicUnit({kind,population,pupilDemand,eligibleLearners,studentSeats,trainingSeats,
 staffStations,shiftBudget,districtVacancies,approvedRoles=[]}={}){
 if(!Object.hasOwn(types,kind)||![population,pupilDemand,eligibleLearners,studentSeats,trainingSeats,
   staffStations,shiftBudget,districtVacancies].every(natural)||pupilDemand>population||eligibleLearners>population||
   !Array.isArray(approvedRoles)||new Set(approvedRoles).size!==approvedRoles.length)return null;
 const [label,instructor,ratio]=types[kind],schoolAge=['kindergarten','primary','secondary'].includes(kind);
 const requested=schoolAge?Math.min(pupilDemand,eligibleLearners):eligibleLearners;
 const applicants=Math.min(requested,studentSeats);
 const posts=[row(instructor,Math.ceil(applicants/ratio)),row(helpers[0],Math.ceil(applicants/(ratio*2))),
  row(helpers[1],Math.ceil(applicants/120))];
 if(!schoolAge)posts.push(row('base:2',Math.ceil(Math.min(trainingSeats,applicants)/10)));
 if(approvedRoles.some(k=>!posts.some(r=>r.key===k)))return null;
 let money=shiftBudget,free=Math.min(staffStations,districtVacancies);
 function assign(p,limit){
  if(!approvedRoles.includes(p.key))return;
  const n=Math.min(free,Math.floor(money/p.wage),p.demand-p.count,limit);
  p.count+=n;money-=n*p.wage;free-=n;
 }
 for(const p of posts)assign(p,1);
 for(const p of posts){
  assign(p,p.demand);p.policy={...p.policy,capacity:p.count,openings:p.count};p.shortfall=p.demand-p.count;
 }
 const plannedSeats=Math.min(applicants,posts[0].count*ratio,posts[2].count*120,
  kind==='kindergarten'?posts[1].count*ratio*2:studentSeats);
 return {kind,label,requested,plannedSeats,uncovered:requested-plannedSeats,
  internshipCapacity:schoolAge?0:Math.min(plannedSeats,trainingSeats,posts[3].count*10),
  cost:shiftBudget-money,posts,registered:0,admitted:0,employed:0,paid:0,formal:false};
}

export const academicScope=Object.freeze({pilotId:'trial-academic-city2',epoch:'synthetic.pop.academic.city2.v1',mode:'isolated-nonplayer-v1'});
export const academicEmployer='pilot:'+academicScope.pilotId+':university',academicDistrict='YD-XL-03-D04';
export const academicSite=Object.freeze({city:2,sector:5,plotId:address(2,5).id,floor:1});
export const office=academicSite.plotId+':1',hall=academicSite.plotId+':2';
export const teacher='local-8350-10885-0';
export const lectureSeat=Object.freeze([...seat]);
// The two aides stand beside the actual desks, never on existing classmates.
const intake=[
 ['base:3','local-8349-10886-0','road-907051372',office,[166,236]],
 ['base:2','local-8351-10885-0','road-906968065',hall,[desks[2][0],desks[2][1]+30]],
 ['extra:assistant-teacher','local-8351-10886-0','road-907051381',hall,[desks[0][0],desks[0][1]+28]],
 ['base:0',teacher,'road-906968061',office,[420,250]]
];
export const faculty=Object.freeze(intake.map(([key,localId,homePlotId,room,point],slot)=>Object.freeze({
 key,localId,homePlotId,room,point:Object.freeze(point),slot,startMinute:465+slot*5,title:model(key).title
})));
export const researchCampusId=51;
export function researchCampus(){
 const site=schools[researchCampusId];
 return site?.id==='road-907301348'&&site.city===2&&site.stage===5&&tracks[site.track]?.subjects.includes(7)?site:null;
}
// D04 is the approved copied model district, not a claim about the cadastral
// boundary of the university. Use separate locks and D1 from trial-city2.
// Remote D1 creates this precise system table. A similarly named user
// table, a view, or a different schema does not qualify as a fresh store.
export const managedAcademicTable=`(type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')='CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID')`;
export const academicMarker=`(SELECT count(*) FROM pop_pilot_meta)=1
 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-academic-city2'
 AND epoch='synthetic.pop.academic.city2.v1' AND mode='isolated-nonplayer-v1')
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view')
 AND lower(name) NOT GLOB 'sqlite_*' AND lower(name)!='_cf_metadata' AND NOT ${managedAcademicTable}
 AND lower(name) NOT IN ('pop_pilot_meta','pop_pilot_duty_head','pop_pilot_duty_binding','pop_pilot_duty_receipt',
 'pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_identity_attested',
 'pop_pilot_identity_employable','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_economy_assert',
 'pop_pilot_scene_state','pop_pilot_scene_receipts','pop_pilot_academic_student','pop_pilot_academic_actions',
 'pop_pilot_academic_lessons','pop_pilot_work_held','pop_pilot_work_desk','pop_pilot_work_interval',
 'pop_pilot_work_classroom','pop_pilot_work_position','pop_pilot_work_external_span','pop_pilot_work_academic_event',
 'pop_pilot_work_verified_event','pop_pilot_work_span','pop_pilot_academic_post','pop_pilot_academic_station',
 'pop_pilot_academic_course','pop_pilot_academic_log','pop_pilot_academic_review','pop_pilot_academic_frame'))`;
