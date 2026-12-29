import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDistrictCapacityPlanning} from './xl-map-02-e-district-capacity.mjs';
import {indexResidentialObservation,indexFacilityObservation,createUnifiedDistrictSpaceRollup} from './xl-map-02-e-unified-space.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',planning=buildDistrictCapacityPlanning(),d=planning.districts[0];
function homes(extra=0){
 const review={door:'synthetic-home',grossBuildingAreaM2:null,usableAreaM2:null,legacyRoomKeys:['one'],dwellingFloorRectangleSumM2:40,floors:[{mappedSleepingPlaces:2+extra},{mappedSleepingPlaces:null}],occupants:null,vacant:null,mayAllocate:false,mayRegister:false};
 const records=[{district:d.districtId,review}];
 const summary={coverage:'named-urban-and-explicit-rural-catalogue-only',actualAvailable:null,unmatched:[],districts:planning.districts.map(r=>({district:r.districtId,city:r.cityId,mappedBuildings:Number(r.districtId===d.districtId),legacyNumberedRooms:Number(r.districtId===d.districtId),knownRectangleSumM2:r.districtId===d.districtId?40:0,unknownAreaBuildings:0,actualAvailable:null,actualOccupants:null}))};
 const ruralShardSummary={districts:[{district:d.districtId,sourceDigest:'fixture-candidate',homes:10,roomCandidates:20,bedCandidates:40,currentMapVerified:false,actualTenure:null,actualOccupants:null}]};
 return indexResidentialObservation({revision,records,summary,ruralShardSummary});
}
function facilities(){
 const survey={scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',verifiedOperatingCapacity:null,orphan:[],
    districts:planning.districts.map(r=>({district:r.districtId,city:r.cityId,observedCount:Number(r.districtId===d.districtId),observedFootprintM2:r.districtId===d.districtId?50:null,buildings:r.districtId===d.districtId?[{id:'sample-school',footprintM2:50}]:[]}))};
 const programmes=survey.districts.map(r=>({district:r.district,city:r.city,observedBuildings:r.observedCount,actualOperatingCapacity:null,
    programmeRows:r.observedCount?[{id:'sample-school',programme:'school',actualOperatingCapacity:null,actualFunctionalFit:null}]:[]}));
 return indexFacilityObservation({revision,survey,programmeDistricts:programmes});
}
test('296 districts, 63 cities and 12 states preserve distinct model, mapped and candidate counts; actual gaps unknown',()=>{
 const h=homes(),f=facilities(),r=createUnifiedDistrictSpaceRollup({planning,revision});
 for(const d of planning.districts)r.applyDistrict({districtId:d.districtId,home:h.get(d.districtId),facilities:f.get(d.districtId)});
 const n=r.readNational(),x=r.readDistrict(d.districtId);
 assert.equal(n.districtCount,296);assert.equal(n.metrics.modelPopulation.completeDistrictTotal,25000000);
 assert.equal(n.metrics.mappedResidentialBuildings.completeDistrictTotal,1);
 assert.equal(n.metrics.mappedSleepingPlacesLowerBound.knownSubtotal,2);assert.equal(n.metrics.mappedSleepingPlacesLowerBound.completeDistrictTotal,null);
 assert.equal(n.metrics.ruralShardCandidateBeds.knownSubtotal,40);assert.equal(x.metrics.mappedSleepingPlacesLowerBound,2);
 assert.equal(x.metrics.ruralShardCandidateBeds,40);assert.equal(x.metrics.formalHousingGap,null);assert.equal(n.metrics.formalDistrictJobs.completeDistrictTotal,null);
 assert.equal(n.metrics.candidateSchoolProgrammeBuildings.completeDistrictTotal,1);assert.equal(n.metrics.formalStaffedSchoolSeats.completeDistrictTotal,null);
});
test('updating one observed district preserves unrelated district and city digests; omitted source stays unchanged',()=>{
 const h=homes(),f=facilities(),r=createUnifiedDistrictSpaceRollup({planning,revision});
 for(const d of planning.districts)r.applyDistrict({districtId:d.districtId,home:h.get(d.districtId),facilities:f.get(d.districtId)});
 const other=planning.districts.find(x=>x.cityId!==d.cityId),before=r.readCity(other.cityId).digest,old=r.readDistrict(d.districtId),beforeN=r.readNational().digest;
 const same=r.applyDistrict({districtId:d.districtId,home:h.get(d.districtId)});assert.equal(same.changed,false);
 const changed=r.applyDistrict({districtId:d.districtId,home:homes(1).get(d.districtId)});
 assert.equal(changed.changed,true);assert.deepEqual(changed.changedGroups,[d.cityId,d.stateId,'YD']);
 assert.equal(r.readCity(other.cityId).digest,before);assert.notEqual(r.readNational().digest,beforeN);
 assert.equal(r.readDistrict(d.districtId).facilityDigest,old.facilityDigest);
 assert.equal(r.readNational().metrics.mappedSleepingPlacesLowerBound.knownSubtotal,3);
 assert.equal(r.stats().changedDistricts,297);
 assert.throws(()=>r.applyDistrict({districtId:other.districtId,home:h.get(d.districtId)}),/scope\/digest/);
});
test('lightweight source ref refresh reads only changed payloads, fails atomically on wrong digest and preserves scope',async()=>{
 const h=homes(),f=facilities(),r=createUnifiedDistrictSpaceRollup({planning,revision});
 const refs=planning.districts.map(d=>({districtId:d.districtId,housingDigest:h.get(d.districtId).sourceDigest,facilityDigest:f.get(d.districtId).sourceDigest}));
 const readHome=q=>h.get(q.districtId),readFacility=q=>f.get(q.districtId);
 const initial=await r.refreshDistrictObservations({sourceRevision:revision,refs,readHome,readFacility});
 assert.equal(initial.changed.length,296);assert.equal(initial.homeReads,296);assert.equal(initial.facilityReads,296);
 const replay=await r.refreshDistrictObservations({sourceRevision:revision,refs,readHome,readFacility});
 assert.equal(replay.unchanged.length,296);assert.equal(replay.homeReads,0);assert.equal(replay.facilityReads,0);
 const newer=homes(1),delta={districtId:d.districtId,housingDigest:newer.get(d.districtId).sourceDigest,facilityDigest:f.get(d.districtId).sourceDigest};
 const old=r.readDistrict(d.districtId).digest;
 const stale=await r.refreshDistrictObservations({sourceRevision:revision,refs:[delta],readHome,readFacility});
 assert.equal(stale.blocked.length,1);assert.equal(r.readDistrict(d.districtId).digest,old);
 const updated=await r.refreshDistrictObservations({sourceRevision:revision,refs:[delta],readHome:q=>newer.get(q.districtId),readFacility});
 assert.equal(updated.homeReads,1);assert.equal(updated.facilityReads,0);assert.equal(updated.changed.length,1);
 assert.equal(r.readDistrict(d.districtId).metrics.mappedSleepingPlacesLowerBound,3);
 assert.equal(r.readLightweightIndex().districts.length,296);
 await assert.rejects(()=>r.refreshDistrictObservations({sourceRevision:'stale',refs}),/invalid lightweight/);
});
import {createHash} from 'node:crypto';
import {readResidentialExpansionSummary} from './xl-map-02-e-unified-space.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('C candidate archive summaries use exact per-district source digest, cannot promote a candidate bed or forged row',()=>{
 const rows=planning.districts.map(d=>({district:d.districtId,city:d.cityId,state:d.stateId,reviewOnlyCandidateFloors:1,candidateOldAddressCount:4,candidateBedPlaces:4,actualAvailable:null}));
 const data=new Map(rows.map(r=>[r.district,{...r,buildings:[]}]));
 const refs=rows.map(r=>({district:r.district,digest:hash(data.get(r.district))}));
 const core={schema:'xl-map-02-c-candidate-archive-v1',sourcePins:{mapRevision:revision},districts:refs,actualAvailable:null,constructionEligible:false,mayActivate:false};
 const manifest={...core,digest:hash(core)};
 const read=(district,digest)=>({schema:core.schema,sourcePins:core.sourcePins,districtId:district,digest,data:data.get(district),actualAvailable:null,mayActivate:false});
 const x=readResidentialExpansionSummary({manifest,rows,readDistrictArchive:read});
 assert.equal(x.districts.length,296);
 assert.equal(x.districts[0].candidateBedPlaces,4);
 assert.equal(x.districts[0].actualAvailable,null);
 rows[0].candidateBedPlaces=100;
 assert.throws(()=>readResidentialExpansionSummary({manifest,rows,readDistrictArchive:read}),/content mismatch/);
});
test('recomputed source footprint, room and policy aggregate arithmetic rejects inconsistent evidence',()=>{
 const rows=planning.districts.map(r=>({district:r.districtId,city:r.cityId,observedCount:Number(r.districtId===d.districtId),observedFootprintM2:r.districtId===d.districtId?51:null,buildings:r.districtId===d.districtId?[{id:'sample',footprintM2:50}]:[]}));
 const p=rows.map(r=>({district:r.district,city:r.city,observedBuildings:r.observedCount,actualOperatingCapacity:null,programmeRows:r.observedCount?[{id:'sample',programme:'school',actualOperatingCapacity:null,actualFunctionalFit:null}]:[]}));
 const s={scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',verifiedOperatingCapacity:null,orphan:[],districts:rows};
 assert.throws(()=>indexFacilityObservation({revision,survey:s,programmeDistricts:p}),/footprint sum/);
 rows.find(r=>r.district===d.districtId).observedFootprintM2=50;
 const bad={scope:'district-candidate-capacity-read-v1',districtId:d.districtId,revision,formalCapacity:null,staffedCapacity:null,availableCapacity:null,formalWriteAuthorized:false,programme:'school',policyId:'scenario',unit:'scenario-pupil-places',areaScenarioUnits:9,sourceSampleTargetCount:1,rows:[{buildingId:'sample',areaScenarioUnits:8}]};
 assert.throws(()=>indexFacilityObservation({revision,survey:s,programmeDistricts:p,districtCapacityReports:[bad]}),/aggregate mismatch/);
});
