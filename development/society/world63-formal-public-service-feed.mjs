// Read-only authenticated national-63 feed. Public output deliberately
// excludes identity, exact workstation, applicant and employer records.
import {readFormalPublicServiceCity,formalPublicServicesAuthority} from './world63-formal-public-service-planning.mjs';
import {readAuthorizedMunicipalDutyCoverage,municipalDutyReadAuthority,municipalDutyRequest} from './world63-municipal-duty-view.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readAuthority} from './authority-read.mjs';
import {towns,address,jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {identity,routinePhase,delayAt} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
// Internal shared geometry; not an HTTP endpoint or a business grant.
export function entryEmployerMapBindings(){return {region,simulate,expand,workplaceSpace,address,jobAt,shiftMs,towns,identity,routinePhase,delayAt}};
import aggregate from './evidence/world63-c38-public-service-age-cohort-world3591.json' with {type:'json'};
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const nat=n=>Number.isSafeInteger(n)&&n>=0, count=n=>nat(n)?n:null;
const response=(status,result)=>Response.json(result,{status,headers});
const records=r=>r?{playerSelf:count(r.playerSelf),playerChild:count(r.playerChild),legacyNPCSelf:count(r.legacyNPCSelf),legacyNPCChild:count(r.legacyNPCChild)}:null;
const facility=f=>({kind:f.kind,school:count(f.school),stage:count(f.stage),verifiedBuiltFacility:f.verifiedBuiltFacility===true,verifiedOpenFormalUnit:typeof f.verifiedOpenFormalUnit==='boolean'?f.verifiedOpenFormalUnit:null,physicalStaffWorkstations:count(f.physicalStaffWorkstations),explicitStaffCapacity:count(f.explicitStaffCapacity),visibleVisitorSeats:count(f.visibleVisitorSeats),actualInstitutionCapacity:count(f.actualInstitutionCapacity),currentSchoolingRecords:records(f.currentSchoolingRecords),actualOnDuty:count(f.actualOnDuty),geometryWindowCount:Array.isArray(f.windows)?f.windows.filter(x=>x.physicalWindowAvailable===true).length:null});
export function publicServiceSummary(p,duty){
 if(!p?.ok||p.scope!=='formal-public-service-planning-v1')return null;
 const a=p.population.processedAgeEvidence;
 const archive=a?{worldVersion:a.worldVersion,processedWorldMs:a.processedWorldMs,archived:a.worldVersion!==p.worldVersion,admitted:a.admitted,knownAge:a.knownAge,unknownAge:a.unknownAge,primary:a.potentialEducation.primary,lowerSecondary:a.potentialEducation.lowerSecondary,upperSecondary:a.potentialEducation.upperSecondary,tertiaryAgeBand:a.potentialEducation.optionalTertiaryAgeBand,potentialAdultResidents:a.potentialAdultResidents,notLiveClockReceipt:true,notEmploymentQualification:true}:null;
 return {definition:'formal-public-service-read-v1',readOnly:true,city:p.city,cityName:towns[p.city],worldVersion:p.worldVersion,processedMs:p.processedMs,authorityWorldMs:p.authorityWorldMs,paused:p.paused,
 population:{baselineDistricts:count(p.population.baselineDistricts),baselinePopulation:count(p.population.baselinePopulation),nationwideFormalAdmittedRange:count(p.population.nationwideFormalAdmittedRange),admittedWithinCity:count(p.population.admittedWithinCity),ageEvidence:archive},
 municipal:{actualPendingPlayerCaseRecords:count(p.municipal.actualPendingPlayerCaseRecords),facility:facility(p.municipal.facility),verifiedAtWorkstation:duty?.worldVersion===p.worldVersion&&duty?.processedMs===p.processedMs?count(duty.verifiedAtWorkstation):null,actualNpcOnDuty:null},
 education:{actualExistingSchoolingRecords:records(p.education.actualExistingSchoolingRecords),actualUniqueStudentPeople:null,actualGeneratedEnrollment:null,facilities:p.education.facilities.map(facility)},actualEmployment:null,authorizesEmployment:false,authorizesPay:false,authorizesDispatch:false,writes:0};
}
export async function readAuthorizedFormalPublicServices(env,user,authority,url){
 const q=municipalDutyRequest(url);
 if(url.searchParams.get('feed')!=='occupation-public-services'||!q)return response(400,{error:'无效公共服务城市查询。'});
 if(!authority?.ok||authority.uid!==user)return response(401,{error:'请先登录官网账号。'});
 const read=async(a)=>{
  const e=await readWorld63Epoch(env.XILE_DB);if(!e)return null;
  const input={uid:user,city:q.city,worldVersion:a.world.version,processedMs:a.world.processedMs,epochId:e.request_id,epochAt:e.world_ms};
  const p=await readFormalPublicServiceCity(env,input,{readProcessedAgeEvidence:async()=>aggregate},formalPublicServicesAuthority);
  if(!p.ok)return null;
  const duty=await readAuthorizedMunicipalDutyCoverage(env.XILE_DB,input,{},municipalDutyReadAuthority);
  return publicServiceSummary(p,duty);
 };
 try{let r=await read(authority);if(!r){const newer=await readAuthority(env,user);if(newer.ok&&newer.world.version>authority.world.version)r=await read(newer)}
 return r?response(200,{publicServices:r}):response(503,{error:'正式公共服务暂不可核验。'});
 }catch{return response(503,{error:'正式公共服务暂不可核验。'});}
}
