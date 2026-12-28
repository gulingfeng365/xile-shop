// 296-district coherent planning/observation projection. Owner scope and
// physical/candidate/registered facts remain separate. No formal data writes.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const finite=x=>Number.isFinite(x)&&x>=0;
const valid=x=>x===null||finite(x);
const id=x=>typeof x==='string'&&x.length>0;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const n=x=>nat(x)?x:null;
const area=x=>finite(x)?x:null;
const mapBy=(rows,key)=>{
 if(!Array.isArray(rows))throw Error('missing source rows');
 const m=new Map();for(const r of rows){const k=key(r);if(!id(k)||m.has(k))throw Error('duplicate source key');m.set(k,r)}
 return m;
};
const districtList=territories.filter(t=>t.tier==='district');
const districtIdSet=new Set(districtList.map(d=>d.id));
const modelMetrics={
 modelPopulation:d=>d.modelPopulation,
 modelHousingUnits:d=>d.modelHousingUnits,
 modelHousingResidentCapacity:d=>d.indicators.housingResidents.modelSupply,
 modelEmployed:d=>d.indicators.employment.modelDemand,
 modelJobs:d=>d.indicators.employment.modelSupply,
 modelPupilDemand:d=>d.indicators.primaryAndOtherEducation.modelDemand,
 modelSchoolSeats:d=>d.indicators.primaryAndOtherEducation.modelSupply,
 modelClinicDailyDemand:d=>d.indicators.clinicVisits.modelDemand,
 modelClinicDailyCapacity:d=>d.indicators.clinicVisits.modelSupply,
 modelHousingDistrictShortfall:d=>d.indicators.housingResidents.modelShortfall,
 modelEmploymentDistrictShortfall:d=>d.indicators.employment.modelShortfall,
 modelSchoolDistrictShortfall:d=>d.indicators.primaryAndOtherEducation.modelShortfall,
 modelClinicDistrictShortfall:d=>d.indicators.clinicVisits.modelShortfall
};
const housingKeys=['mappedResidentialBuildings','legacyNumberedRoomKeys','mappedResidentialKnownFloorRectangleM2','residentialUnknownAreaBuildings','mappedSleepingPlacesLowerBound','mappedSleepingKnownFloors','mappedSleepingUnknownFloors','candidateLayoutExactAddressFloors','candidateExpansionFloors','candidateExpansionOldAddressCount','candidateExpansionBedPlaces','ruralShardCandidateAddresses','ruralShardCandidateRooms','ruralShardCandidateBeds'];
const facilityKeys=['mappedNonresidentialBuildings','mappedNonresidentialFootprintM2','candidateSchoolProgrammeBuildings','candidateClinicProgrammeBuildings','candidateHospitalProgrammeBuildings','candidateOfficeProgrammeBuildings','candidateSchoolAreaPlaces','candidateClinicAreaConsultRooms','candidateOfficeAreaWorkstations','namedSchoolMappedClassroomsLowerBound','namedSchoolMappedSeatsLowerBound'];
const formalKeys=['formalResidents','formalOccupiedHomes','formalHousingAvailable','formalStaffedSchoolSeats','formalClinicDailyCapacity','formalDistrictJobs','formalHousingGap','formalSchoolGap','formalClinicGap','formalEmploymentGap'];
const keys=[...Object.keys(modelMetrics),...housingKeys,...facilityKeys,...formalKeys];
const nulls=xs=>Object.fromEntries(xs.map(k=>[k,null]));
const declared=(scope,revision,districtId,metrics,evidence)=>({scope,revision,districtId,metrics,evidence,sourceDigest:hash({scope,revision,districtId,metrics,evidence})});
function sourceVerify(s,scope,revision,districtId,expectedKeys){
 if(s==null)return null;
 if(s.scope!==scope||s.revision!==revision||s.districtId!==districtId||!hex(s.sourceDigest)||!s.metrics||
    Object.keys(s.metrics).length!==expectedKeys.length||expectedKeys.some(k=>!Object.hasOwn(s.metrics,k)||!valid(s.metrics[k]))||
    s.sourceDigest!==hash({scope:s.scope,revision:s.revision,districtId:s.districtId,metrics:s.metrics,evidence:s.evidence}))throw Error('source scope/digest mismatch');
 return s;
}
// C current physical record list + original source summary, with optional
// rural *candidate shard* counts and expansion archive counts. Those two
// candidate categories are intentionally not added to mapped sleeping places.
export function indexResidentialObservation({revision,records,summary,layoutSummary=null,ruralShardSummary=null,expansionSummary=null}={}){
 if(!id(revision)||summary?.actualAvailable!==null||!Array.isArray(records))throw Error('missing C observation');
 if(summary.coverage!=='named-urban-and-explicit-rural-catalogue-only'||summary.unmatched?.length)throw Error('C source coverage mismatch');
 const rows=mapBy(summary.districts,r=>r.district);
 const layouts=layoutSummary?mapBy(layoutSummary.districts,r=>r.district):null;
 const rural=ruralShardSummary?mapBy(ruralShardSummary.districts,r=>r.district):null;
 const expansions=expansionSummary?mapBy(expansionSummary.districts,r=>r.district):null;
 if(rows.size!==296||layouts&&layouts.size!==296)throw Error('incomplete C district rows');
 for(const m of [rows,layouts,rural,expansions].filter(Boolean))for(const d of m.keys())if(!districtIdSet.has(d))throw Error('unknown C district');
 const bucket=new Map(districtList.map(d=>[d.id,[]])),seen=new Set();
 for(const row of records){
  const r=row?.review;
  if(!bucket.has(row?.district)||!id(r?.door)||seen.has(r.door)||!Array.isArray(r.floors)||!Array.isArray(r.legacyRoomKeys)||
    r.grossBuildingAreaM2!==null||r.usableAreaM2!==null||r.occupants!==null||r.vacant!==null||r.mayAllocate!==false||r.mayRegister!==false)throw Error('invalid C physical row');
  seen.add(r.door);bucket.get(row.district).push(r);
 }
 return new Map(districtList.map(d=>{
  const r=rows.get(d.id),records=bucket.get(d.id),l=layouts?.get(d.id),u=rural?.get(d.id),e=expansions?.get(d.id);
  if(r.city!==d.parentId||r.actualAvailable!==null||r.actualOccupants!==null||r.mappedBuildings!==records.length||
   r.legacyNumberedRooms!==records.reduce((v,x)=>v+x.legacyRoomKeys.length,0))throw Error('C count/lineage mismatch');
  if(l&&l.actualAvailable!==null||u&&(u.currentMapVerified!==false||u.actualTenure!==null||u.actualOccupants!==null)||e&&(e.actualAvailable!==null||e.mayActivate!==false))throw Error('candidate status mismatch');
  let known=0,unknown=0,sleep=0;
  for(const row of records)for(const f of row.floors){if(nat(f.mappedSleepingPlaces)){known++;sleep+=f.mappedSleepingPlaces;}else unknown++;}
  const metrics={mappedResidentialBuildings:r.mappedBuildings,legacyNumberedRoomKeys:r.legacyNumberedRooms,
   mappedResidentialKnownFloorRectangleM2:area(r.knownRectangleSumM2),residentialUnknownAreaBuildings:n(r.unknownAreaBuildings),
   mappedSleepingPlacesLowerBound:known?sleep:null,mappedSleepingKnownFloors:known,mappedSleepingUnknownFloors:unknown,
   candidateLayoutExactAddressFloors:l?n(l.exactAddressMapping):null,candidateExpansionFloors:l?n(l.expansionCandidate):null,
   candidateExpansionOldAddressCount:e?n(e.candidateOldAddressCount):null,candidateExpansionBedPlaces:e?n(e.candidateBedPlaces):null,
   ruralShardCandidateAddresses:u?n(u.homes):null,ruralShardCandidateRooms:u?n(u.roomCandidates):null,ruralShardCandidateBeds:u?n(u.bedCandidates):null};
  const evidence={physicalRecordsDigest:hash(records),summaryDigest:hash(r),layoutDigest:l?hash(l):null,
    ruralShardDigest:u?.sourceDigest??null,expansionDigest:e?hash(e):null,
    mappedSleepingPlacesAreLowerBounds:true,ruralShardCandidateNotInPhysicalTotal:true};
  return [d.id,declared('residential-space-observation-v1',revision,d.id,metrics,evidence)];
 }));
}
// D observed source geometry/programmes plus optional E district candidate
// policies and original-school owner observation; missing evidence stays null.
export function indexFacilityObservation({revision,survey,programmeDistricts,districtCapacityReports=[]}={}){
 if(!id(revision)||survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.verifiedOperatingCapacity!==null||survey.orphan?.length||
    !Array.isArray(programmeDistricts)||!Array.isArray(districtCapacityReports))throw Error('missing D source evidence');
 const by=mapBy(survey.districts,r=>r.district),pr=mapBy(programmeDistricts,r=>r.district),reports=new Map();
 if(by.size!==296||pr.size!==296)throw Error('incomplete D source');
 for(const r of districtCapacityReports){
  if(r.scope!=='district-candidate-capacity-read-v1'||r.revision!==revision||!districtIdSet.has(r.districtId)||
    r.formalCapacity!==null||r.staffedCapacity!==null||r.availableCapacity!==null||r.formalWriteAuthorized!==false||
    !id(r.programme)||!id(r.policyId)||!id(r.unit))throw Error('invalid E capacity evidence');
  const key=r.districtId+':'+r.programme;if(reports.has(key))throw Error('duplicate district programme capacity report');reports.set(key,r);
 }
 return new Map(districtList.map(d=>{
  const r=by.get(d.id),p=pr.get(d.id);
  if(!r||!p||r.city!==d.parentId||p.city!==d.parentId||p.observedBuildings!==r.observedCount||
   !Array.isArray(p.programmeRows)||p.actualOperatingCapacity!==null||p.programmeRows.some(x=>x.actualOperatingCapacity!==null||x.actualFunctionalFit!==null))throw Error('D row mismatch');
  const c=key=>p.programmeRows.filter(x=>x.programme===key).length;
  const school=reports.get(d.id+':school'),clinic=reports.get(d.id+':clinic'),office=reports.get(d.id+':office');
  const named=school?.originalMappedObservation;
  if(named&&(named.scope!=='original-owner-named-school-map-observation'||named.districtId!==d.id||named.revision!==revision||
     named.formalTotalSeats!==null||named.formalStaffedSeats!==null||named.availableSeats!==null||named.formalEnrollment!==null))throw Error('wrong named school evidence');
  const metrics={mappedNonresidentialBuildings:n(r.observedCount),mappedNonresidentialFootprintM2:area(r.observedFootprintM2),
   candidateSchoolProgrammeBuildings:c('school'),candidateClinicProgrammeBuildings:c('clinic'),candidateHospitalProgrammeBuildings:c('hospital'),candidateOfficeProgrammeBuildings:c('office'),
   candidateSchoolAreaPlaces:school?.unit==='scenario-pupil-places'?n(school.areaScenarioUnits):null,
   candidateClinicAreaConsultRooms:clinic?.unit==='scenario-consult-rooms'?n(clinic.areaScenarioUnits):null,
   candidateOfficeAreaWorkstations:office?.unit==='scenario-workstations'?n(office.areaScenarioUnits):null,
   namedSchoolMappedClassroomsLowerBound:named?n(named.mappedClassroomsLowerBound):null,namedSchoolMappedSeatsLowerBound:named?n(named.mappedSeatsLowerBound):null};
  const evidence={physicalDigest:hash(r),programmeDigest:hash(p),schoolReportDigest:school?hash(school):null,
   clinicReportDigest:clinic?hash(clinic):null,officeReportDigest:office?hash(office):null,
   candidateProgrammesNotOperational:true};
  return [d.id,declared('nonresidential-space-observation-v1',revision,d.id,metrics,evidence)];
 }));
}
// The model is pinned once. Update only a district and its three ancestor
// counters/digests; unchanged observations do not recalculate other districts.
export function createUnifiedDistrictSpaceRollup({planning,revision}={}){
 if(planning?.scope!=='design-world-regions-planning-model-only'||!id(revision))throw Error('missing pinned model');
 const model=mapBy(planning.districts,r=>r.districtId);
 if(model.size!==296)throw Error('incomplete model');
 const rows=new Map(),groups=new Map(),groupIds=new Map(),sources=new Map(),updates={changedDistricts:0,unchangedDistricts:0};
 const states=territories.filter(t=>t.tier==='state'),cities=territories.filter(t=>t.tier==='city');
 for(const id of ['YD',...states.map(s=>s.id),...cities.map(c=>c.id)])groups.set(id,{members:0,counts:Object.fromEntries(keys.map(k=>[k,{known:0,sum:0}])),refs:new Map()});
 function make(d,home,facilities){
  const m=model.get(d.id);if(!m||m.cityId!==d.parentId)throw Error('model lineage');
  const housing=sourceVerify(home,'residential-space-observation-v1',revision,d.id,housingKeys),facility=sourceVerify(facilities,'nonresidential-space-observation-v1',revision,d.id,facilityKeys);
  const state=cities.find(c=>c.id===d.parentId)?.parentId;
  const metrics={...Object.fromEntries(Object.entries(modelMetrics).map(([k,get])=>[k,n(get(m))])),...nulls(housingKeys),...housing?.metrics,...nulls(facilityKeys),...facility?.metrics,...nulls(formalKeys)};
  const row={scope:'unified-district-space-v1',revision,districtId:d.id,cityId:d.parentId,stateId:state,metrics,
   modelDigest:hash(m),housingDigest:housing?.sourceDigest??null,facilityDigest:facility?.sourceDigest??null,formalWriteAuthorized:false};
  return {...row,digest:hash(row)};
 }
 function modify(g,row,sign){
  g.members+=sign;
  for(const k of keys){const v=row.metrics[k];if(v===null)continue;g.counts[k].known+=sign;g.counts[k].sum+=sign*v;}
  if(sign===1)g.refs.set(row.districtId,row.digest);else g.refs.delete(row.districtId);
 }
 function set(row,previous=null){
  const ids=[row.cityId,row.stateId,'YD'];groupIds.set(row.districtId,ids);
  for(const id of ids){
   const g=groups.get(id);if(!g)throw Error('group missing');
   if(previous)modify(g,previous,-1);modify(g,row,1);
  }
  rows.set(row.districtId,row);
 }
 for(const d of districtList)set(make(d,null,null));
 function report(id){
  const g=groups.get(id);if(!g)return null;
  const metrics=Object.fromEntries(keys.map(k=>{const c=g.counts[k];return [k,{knownDistrictCount:c.known,unknownDistrictCount:g.members-c.known,
    knownSubtotal:c.known?c.sum:null,completeDistrictTotal:c.known===g.members?c.sum:null}]}));
  const modelNetShortfalls=Object.fromEntries([['housing','modelPopulation','modelHousingResidentCapacity'],['employment','modelEmployed','modelJobs'],['school','modelPupilDemand','modelSchoolSeats'],['clinic','modelClinicDailyDemand','modelClinicDailyCapacity']].map(([k,d,s])=>[k,metrics[d].completeDistrictTotal===null||metrics[s].completeDistrictTotal===null?null:Math.max(0,metrics[d].completeDistrictTotal-metrics[s].completeDistrictTotal)]));
  return {scope:'unified-space-aggregate-v1',revision,id,districtCount:g.members,modelNetShortfalls,
    digest:hash([...g.refs.entries()].sort(([a],[b])=>a.localeCompare(b))),metrics,formalWriteAuthorized:false};
 }
 return Object.freeze({
  applyDistrict(input={}){
   const {districtId}=input,prior=sources.get(districtId)??{home:null,facilities:null};
   const home=Object.hasOwn(input,'home')?input.home:prior.home,facilities=Object.hasOwn(input,'facilities')?input.facilities:prior.facilities;
   const d=districtList.find(d=>d.id===districtId);if(!d)throw Error('unknown district');
   const next=make(d,home,facilities),previous=rows.get(districtId);
   if(previous.digest===next.digest){updates.unchangedDistricts++;return {changed:false,districtId,changedGroups:[],digest:next.digest}}
   set(next,previous);sources.set(districtId,structuredClone({home,facilities}));updates.changedDistricts++;
   return {changed:true,districtId,changedGroups:groupIds.get(districtId),digest:next.digest};
  },
  readDistrict:d=>rows.has(d)?structuredClone(rows.get(d)):null,
  readCity:id=>cities.some(c=>c.id===id)?report(id):null,
  readState:id=>states.some(s=>s.id===id)?report(id):null,
  readNational:()=>report('YD'),
  stats:()=>({...updates,districts:rows.size})
 });
}
