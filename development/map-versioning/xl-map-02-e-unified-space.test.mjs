import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDistrictCapacityPlanning} from './xl-map-02-e-district-capacity.mjs';
import {indexResidentialObservation,indexFacilityObservation,createUnifiedDistrictSpaceRollup} from './xl-map-02-e-unified-space.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',planning=buildDistrictCapacityPlanning(),d=planning.districts[0];
function homes(extra=0){
 const review={door:'synthetic-home',grossBuildingAreaM2:null,usableAreaM2:null,legacyRoomKeys:['one'],floors:[{mappedSleepingPlaces:2+extra},{mappedSleepingPlaces:null}],occupants:null,vacant:null,mayAllocate:false,mayRegister:false};
 const records=[{district:d.districtId,review}];
 const summary={coverage:'named-urban-and-explicit-rural-catalogue-only',actualAvailable:null,unmatched:[],districts:planning.districts.map(r=>({district:r.districtId,city:r.cityId,mappedBuildings:Number(r.districtId===d.districtId),legacyNumberedRooms:Number(r.districtId===d.districtId),knownRectangleSumM2:r.districtId===d.districtId?40:0,unknownAreaBuildings:0,actualAvailable:null,actualOccupants:null}))};
 const ruralShardSummary={districts:[{district:d.districtId,sourceDigest:'fixture-candidate',homes:10,roomCandidates:20,bedCandidates:40,currentMapVerified:false,actualTenure:null,actualOccupants:null}]};
 return indexResidentialObservation({revision,records,summary,ruralShardSummary});
}
function facilities(){
 const survey={scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',verifiedOperatingCapacity:null,orphan:[],
    districts:planning.districts.map(r=>({district:r.districtId,city:r.cityId,observedCount:Number(r.districtId===d.districtId),observedFootprintM2:r.districtId===d.districtId?50:0}))};
 const programmes=survey.districts.map(r=>({district:r.district,city:r.city,observedBuildings:r.observedCount,actualOperatingCapacity:null,
    programmeRows:r.observedCount?[{programme:'school',actualOperatingCapacity:null,actualFunctionalFit:null}]:[]}));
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
