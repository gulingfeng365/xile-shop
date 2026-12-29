// Scoped on-demand projection of the existing model, D candidate geometry
// and original owner observations. No database login, route, allocation,
// payment, school enrollment or formal capacity issuance.
import {districtCapacityPlanning} from './xl-map-02-e-district-capacity.mjs';
import {evaluateCandidateCapacity} from './xl-map-02-e-candidate-capacity.mjs';
import {readNamedPrimarySchoolMappedCapacity,primarySchoolPlot} from '../society/world63-g07-school-capacity-read.mjs';
import {schools} from '../../site/city2d-schools.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {width,originY} from '../../site/city2d-region.js';
const nonempty=x=>typeof x==='string'&&x.length>0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const total=rows=>rows.length&&rows.every(nat)?rows.reduce((a,b)=>a+b,0):null;
// Uses original school registry and named-school mapped-capacity owner,
// only if requester scoped to the correct source district. No roster or
// enrollment records are requested or inferred.
export function createScopedNamedSchoolObservation({map,sourceRevision}={}){
 if(!map||!nonempty(sourceRevision))throw Error('missing owner map pin');
 const s=schools.find(s=>s.id===primarySchoolPlot);
 const district=s?districtAtKm(project(s.i*width+300,originY(s.j)+200)):null;
 return async query=>{
  if(query?.revision!==sourceRevision||!district||query.districtId!==district)return null;
  const v=readNamedPrimarySchoolMappedCapacity(map);
  if(!v?.ok||v.scope!=='formal-map-read-only'||v.school?.plotId!==primarySchoolPlot||v.formalEnrollment!==false||
    !Array.isArray(v.school.entrance)||districtAtKm(project(...v.school.entrance))!==district||
    v.mapped?.coverage!=='one-verified-floor'||!nat(v.mapped.verifiedClassroomsLowerBound)||!nat(v.mapped.verifiedSeatsLowerBound))return null;
  return {scope:'original-owner-named-school-map-observation',districtId:district,revision:sourceRevision,
   schoolId:v.school.plotId,verifiedFloor:v.school.floor,mappedClassroomsLowerBound:v.mapped.verifiedClassroomsLowerBound,
   mappedSeatsLowerBound:v.mapped.verifiedSeatsLowerBound,formalTotalSeats:null,formalStaffedSeats:null,
   formalEnrollment:null,availableSeats:null,authorizesFormalWrite:false};
 };
}
export function createDistrictCandidateCapacityReader({regions,readDistrictIndex,readBuildingPlan,readDistrictEvidence=null,readNamedSchoolObservation=null}={}){
 if(typeof readDistrictIndex!=='function'||typeof readBuildingPlan!=='function')throw Error('missing district plan reader');
 const p=districtCapacityPlanning(regions),model=new Map(p.districts.map(d=>[d.districtId,d]));
 return Object.freeze({
  async readDistrictCapacity(query,policy){
   if(!nonempty(query?.districtId)||!model.has(query.districtId)||!nonempty(policy?.policyId)||!nonempty(policy?.programme))return null;
   try{
    const index=await readDistrictIndex(query);
    if(index?.scope!=='isolated-plan-index-v1'||index.districtId!==query.districtId||index.revision!==query.revision||
      !nonempty(index.archiveDigest)||index.formalWriteAuthorized!==false||!Array.isArray(index.buildings))return null;
    if(new Set(index.buildings.map(b=>b.buildingId)).size!==index.buildings.length)return null;
    const targets=index.buildings.filter(b=>b.programme===policy.programme);
    const queries=targets.map(b=>({buildingId:b.buildingId,placement:b.existingLevels?.length?'existing-envelope':b.unplacedLevels?.length?'unplaced-alternative':null}));
    let evidenceStatus='not-provided',evidenceByBuilding=new Map();
    if(typeof readDistrictEvidence==='function'){
     const e=await readDistrictEvidence({districtId:query.districtId,revision:query.revision,archiveDigest:index.archiveDigest,
       policyId:policy.policyId,buildings:queries.filter(q=>q.placement)});
     if(e?.scope==='candidate-district-evidence-v1'&&e.districtId===query.districtId&&e.revision===query.revision&&
      e.archiveDigest===index.archiveDigest&&e.policyId===policy.policyId&&Array.isArray(e.records)&&
      e.records.every(r=>queries.some(q=>q.buildingId===r?.buildingId&&q.placement===r.placement)&&Array.isArray(r.evidence))&&
      new Set(e.records.map(r=>r.buildingId)).size===e.records.length){
       evidenceStatus='scoped-candidate-evidence';evidenceByBuilding=new Map(e.records.map(r=>[r.buildingId,r.evidence]));
     }else evidenceStatus='rejected-unknown';
    }
    const rows=[];
    for(const q of queries){
     if(!q.placement){rows.push({buildingId:q.buildingId,status:'candidate-plan-unavailable',areaScenarioUnits:null,equipmentScenarioUnits:null,complianceScenarioUnits:null,fullyCheckedScenarioUnits:null});continue}
     const v=await readBuildingPlan({...query,...q});
     if(v?.scope!=='isolated-plan-building-v1'||v.districtId!==query.districtId||v.revision!==query.revision||v.archiveDigest!==index.archiveDigest||
       v.buildingId!==q.buildingId||v.placement!==q.placement||v.formalWriteAuthorized!==false){
      rows.push({buildingId:q.buildingId,status:'candidate-plan-unavailable',areaScenarioUnits:null,equipmentScenarioUnits:null,complianceScenarioUnits:null,fullyCheckedScenarioUnits:null});continue;
     }
     const evidence=evidenceByBuilding.get(q.buildingId)??[];
     const result=evaluateCandidateCapacity(v.plan,q.placement,policy,evidence);
     const fallback=result??evaluateCandidateCapacity(v.plan,q.placement,policy,[]);
     if(!fallback){rows.push({buildingId:q.buildingId,status:'candidate-geometry-or-policy-invalid',areaScenarioUnits:null,equipmentScenarioUnits:null,complianceScenarioUnits:null,fullyCheckedScenarioUnits:null});continue}
     rows.push({...fallback,status:result?'candidate-evaluated':'candidate-evidence-rejected'});
    }
    let originalMappedObservation=null;
    if(policy.programme==='school'&&typeof readNamedSchoolObservation==='function'){
     const o=await readNamedSchoolObservation({districtId:query.districtId,revision:query.revision});
     if(o?.scope==='original-owner-named-school-map-observation'&&o.districtId===query.districtId&&o.revision===query.revision&&
       o.formalTotalSeats===null&&o.formalStaffedSeats===null&&o.formalEnrollment===null&&o.availableSeats===null&&o.authorizesFormalWrite===false)originalMappedObservation=o;
    }
    return {scope:'district-candidate-capacity-read-v1',districtId:query.districtId,revision:query.revision,archiveDigest:index.archiveDigest,
     model:structuredClone(model.get(query.districtId)),policyId:policy.policyId,programme:policy.programme,unit:policy.unit,
     sourceSampleTargetCount:targets.length,rows,excludedBoundaryBuildings:index.excludedBoundaryBuildings,
     areaScenarioUnits:total(rows.map(r=>r.areaScenarioUnits)),equipmentScenarioUnits:total(rows.map(r=>r.equipmentScenarioUnits)),
     complianceScenarioUnits:total(rows.map(r=>r.complianceScenarioUnits)),fullyCheckedScenarioUnits:total(rows.map(r=>r.fullyCheckedScenarioUnits)),
     evidenceStatus,originalMappedObservation,formalCapacity:null,availableCapacity:null,staffedCapacity:null,formalWriteAuthorized:false};
   }catch{return null}
  }
 });
}
