// Optional read-only adapter for the existing two marked team pilots.
// The caller separately authorizes the employer, catchment, head, role
// whitelist, staffing budget and bounded actual room slices. No URL hook.
import {academicScope,academicMarker,academicDistrict,academicEmployer,academicSite,faculty}
 from './world63-academic-service-plan.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope,occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {planServiceRound} from './world63-academic-service-capacity.mjs';

const ensure=x=>{if(!x)throw Error('unavailable capacity source')};
const match=(s,t)=>s?.pilotId===t?.pilotId&&s?.epoch===t?.epoch&&s?.mode===t?.mode;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const SQL=(medical,marker)=>`SELECT h.world_version worldVersion,h.scene_rev sceneRevision,h.world_ms worldMs,
 h.motion_ms motionMs,e.revision economyRevision,json_extract(e.body,'$.employers[0].balance') budget,
 json_extract(e.body,'$.employers[0].revision') employerRevision,json_extract(e.body,'$.employers[0].capacity') capacity,
 v.revision resourceRevision,${medical?'v.forms,v.nursing_kits nursingKits,v.lab_packs labPacks,u.stock':
 "v.seats,v.notebooks,v.placements,json_extract(v.body,'$.admission.age') age"}
 FROM ${medical?'pop_pilot_health_visit v JOIN pop_pilot_clinic_unit u USING(pilot_id,epoch)':
 'pop_pilot_academic_course v JOIN pop_pilot_academic_student s ON s.pilot_id=v.pilot_id AND s.epoch=v.epoch AND s.cid=v.student_cid'}
 JOIN pop_pilot_duty_head h ON h.epoch_id=v.epoch AND h.scope='private-pop-duty-d1-v1'
 JOIN pop_pilot_economy_head e ON e.pilot_id=v.pilot_id AND e.epoch=v.epoch
 WHERE v.pilot_id=? AND v.epoch=? AND json_array_length(e.body,'$.employers')=1
 AND json_extract(e.body,'$.employers[0].id')=? AND json_extract(e.body,'$.employers[0].open')=1
 AND json_extract(e.body,'$.employers[0].worksite.plotId')=? AND ${marker}`;

export async function readTeamCapacity({scope,db,map,coverage,workplaces,health,readApproval}={}){
 try{
  const medical=match(scope,health?.healthScope);
  ensure(scope?.mode==='isolated-nonplayer-v1'&&typeof readApproval==='function'&&
   (medical?scope.epoch==='synthetic.pop.health.city1.v2':match(scope,academicScope)));
  const {pilotId,epoch}=scope;
  const {plotId,sector,city}=medical?health.healthSite:academicSite;
  const employerId=medical?health.healthEmployer:academicEmployer,districtId=medical?health.healthDistrict:academicDistrict;
  const staff=medical?health.healthTeam:faculty;
  const sql=SQL(medical,medical?health.healthMarker:academicMarker);
  const gate=()=>db.prepare(sql).bind(pilotId,epoch,employerId,plotId).first();
  const row=await gate();
  ensure(row&&natural(row.budget)&&row.capacity===staff.length);
  const {worldVersion,sceneRevision,worldMs,motionMs,economyRevision}=row;
  const head={epochId:epoch,worldVersion,sceneRevision,worldMs,motionMs,paused:false};
  const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,
   serverPrincipal:'server:'+pilotId,additionalRoles:roleCatalogForSector(sector),readAuthority:()=>null});
  const snapshot=await economy.careerSnapshot(),g=snapshot?.population(city,districtId);
  ensure(g&&snapshot.revision===economyRevision);
  const query={epochId:epoch,pilotId,city,districtId,employerId,worldVersion,sceneRevision,sampleWorldMs:worldMs,
   economyRevision,groupRevision:g.revision};
  const a=await readApproval(Object.freeze({...query}));
  ensure(a?.approved===true&&a.jurisdictionApproved===true&&a.syntheticOnly===true&&a.formal===false&&
   Object.keys(query).every(k=>a[k]===query[k])&&natural(a.shiftBudget)&&a.shiftBudget<=row.budget&&
   a.currency===occupationCurrency&&Array.isArray(a.approvedRoles)&&new Set(a.approvedRoles).size===a.approvedRoles.length);
  const posts=[],seekers=[];
  let assigned=0;
  for(const p of staff){
   const localId=p.localId,roleKey=medical?p.roleKey:p.key;
   const person=await readPilotLocalIdentity(db,{pilotId,epoch,localId});
   ensure(person?.ok&&person.synthetic===true&&person.formal===false&&person.principalKind==='npc'&&
    person.homePlotId===p.homePlotId&&person.districtId===districtId&&person.city===city);
   const assignment=await economy.readAssignmentForSubject(person);
   if(assignment){
    ensure(assignment.active===true&&assignment.economyRevision===economyRevision&&
     assignment.employerId===employerId&&assignment.roleKey===roleKey);
    assigned++;
   }else if(person.employmentStatus==='unemployed'){
    seekers.push({id:'pilot:'+person.localId,revision:person.identityRevision,status:'unemployed',job:null,
     count:1,city,districtId,age:person.age,education:person.education,experience:person.experience,
     certificates:person.certificates,preferences:person.preferences,minWage:person.minWage,qualificationVerified:true,
     approvedFor:{employerId,roleKey}});
   }
   if(!a.approvedRoles.includes(roleKey))continue;
   // The original teacher signs in downstairs, then actually teaches on 2F.
   const floor=medical?1:roleKey==='base:0'?2:Number(p.room.split(':')[1]);
   const point=medical?p.xy:p.point;
   const space=workplaces.workplaceSpace(map,plotId,floor);
   const station=space?.stations.find(s=>s.roles.includes(roleKey)&&s.position.every((n,i)=>n===point[i]));
   ensure(station);
   posts.push({approved:true,roleKey,plotId,floor,stationId:station.id});
  }
  ensure(posts.length===a.approvedRoles.length);
  const unit={approved:true,jurisdictionApproved:true,city,districtId,employerId,plotId,sector,posts,
   revision:row.employerRevision,capacity:row.capacity,shiftBudget:a.shiftBudget,catchment:a.catchment};
  if(medical){
   const {stock,forms,nursingKits,labPacks}=row;
   Object.assign(unit,{kind:'hospital',demand:a.demand,visitCapacity:a.visitCapacity,
    supplies:{stock,forms,nursingKits,labPacks}});
  }else{
   const {seats,notebooks,placements,age}=row;
   Object.assign(unit,{kind:'university',seats,notebooks,placements,
    intake:[{id:'trial:visiting-learner',age,count:1,entryQualified:a.entryQualified===true}]});
  }
  const approval={...a,workingAge:18,retirementAge:65,units:[unit],seekers};
  const plan=planServiceRound({head,snapshot,coverage,approval,scope,map,workplaces,health});
  const after=await gate();
  ensure(plan.ok&&after&&Object.keys(row).every(k=>after[k]===row[k]));
  return {...plan,trialAssignments:assigned};
 }catch{return {ok:false,formal:false,reason:'capacity-source-unavailable'}}
}
