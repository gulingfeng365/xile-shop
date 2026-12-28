import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildDistrictCapacityPlanning} from './xl-map-02-e-district-capacity.mjs';
import {createUnifiedDistrictSpaceRollup} from './xl-map-02-e-unified-space.mjs';
import {createSpecializedObservationSource,createSpecializedSpaceProjection} from './xl-map-02-e-specialized-overlay.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',sha=s=>createHash('sha256').update(s).digest('hex'),planning=buildDistrictCapacityPlanning(),target=planning.districts[0];
const base=createUnifiedDistrictSpaceRollup({planning,revision});
const proof=JSON.stringify({revision,national:base.readNational(),districts:planning.districts.map(d=>base.readDistrict(d.districtId))});
function sources(extra=0){
 const archive=new Map(),refs=[],rows=[];
 for(const d of planning.districts){
  const match=d.districtId===target.districtId,key='primary-school',rooms=1+extra;
  const plan={id:'isolated-building',sourceDistrictId:d.districtId,sourceKind:'baseline-specialization',classification:{key},programme:key,actualOperatingCapacity:null,actualFunctionalFit:null,constructionEligible:false,
    existingEnvelopeGeometryFits:false,existingPlateFloorPlans:[],unplacedAlternative:{levelPlans:[{grossM2:100,roomM2:60,commonM2:30,equipmentM2:10,rooms:Array.from({length:rooms},()=>({use:'classroom'}))}]}};
  const a={scope:'isolated-architecture-plan-archive-v1',archiveKind:'specialized-additive',mapRevision:revision,districtId:d.districtId,cityId:d.cityId,plans:match?[plan]:[],formalWriteAuthorized:false};
  const json=JSON.stringify(a),digest=sha(json);archive.set(d.districtId,json);
  refs.push({districtId:d.districtId,cityId:d.cityId,buildingCount:match?1:0,baselineSampledBuildings:match?1:0,specializedBaselineBuildings:match?1:0,supplementalSourceBuildings:0,genericFallbackBuildings:0,legacyInteractionCount:0,digest});
  rows.push({districtId:d.districtId,cityId:d.cityId,baselineSampledBuildings:match?1:0,specializedBaselineBuildings:match?1:0,genericFallbackBuildings:0,supplementalSpecializedBuildings:0,
    programmes:match?{[key]:{baselineSourceBuildings:1,supplementalSourceBuildings:0,existingEnvelopeCandidateFits:0,unplacedCandidatePlans:1,candidateGrossM2:100,candidateFunctionalM2:60,
      candidateCirculationAndReserveM2:30,candidateEquipmentAreaM2:10,candidateRooms:rooms,actualStaff:null,actualEquipment:null,actualOperatingCapacity:null}}:{},actualOperatingCapacity:null});
 }
 const manifestJson=JSON.stringify({scope:'isolated-architecture-archive-manifest-v1',archiveKind:'specialized-additive',mapRevision:revision,completeNationalScope:true,districtCount:296,districts:refs,formalWriteAuthorized:false});
 return {manifestJson,manifestDigest:sha(manifestJson),summary:{scope:'specialized-programme-district-summary-v1',districts:rows,legacyInteractionObjects:[],activationEligible:false},
  readArchive:q=>archive.get(q.districtId),decodeDistrictArchive:(s,d)=>sha(s)===d?JSON.parse(s):null};
}
test('overlay on existing exact proof reads only changed specialty district; base and unaffected district digests unchanged',async()=>{
 const source=createSpecializedObservationSource(sources()),r=createSpecializedSpaceProjection({baseProofJson:proof,baseProofDigest:sha(proof),revision});
 const initial=await r.refresh({sourceRevision:revision,refs:source.listReferences(),readDistrictObservation:source.readDistrictObservation});
 assert.equal(initial.changed.length,296);assert.equal(initial.sourceReads,296);
 const before=r.readNational();assert.equal(before.specialized.metrics.specializedCandidateRooms.knownSubtotal,1);assert.equal(before.specialized.metrics.specializedCandidateRooms.completeDistrictTotal,null);
 assert.equal(before.base.metrics.modelPopulation.completeDistrictTotal,25000000);
 const again=await r.refresh({sourceRevision:revision,refs:source.listReferences(),readDistrictObservation:source.readDistrictObservation});
 assert.equal(again.unchanged.length,296);assert.equal(again.sourceReads,0);
 const updated=createSpecializedObservationSource(sources(1)),delta=await r.refresh({sourceRevision:revision,refs:updated.listReferences(),readDistrictObservation:updated.readDistrictObservation});
 assert.equal(delta.sourceReads,1);assert.equal(delta.changed.length,1);assert.deepEqual(delta.changed[0].groups,[target.cityId,target.stateId,'YD']);
 const next=r.readNational();assert.equal(next.base.digest,before.base.digest);assert.equal(next.specialized.metrics.specializedCandidateRooms.knownSubtotal,2);
 assert.equal(r.readDistrict(target.districtId).formalActualCapacity,null);
});
test('wrong base pin, forged summary and wrong district read fail closed; no duplicate source',async()=>{
 assert.throws(()=>createSpecializedSpaceProjection({baseProofJson:proof,baseProofDigest:sha('wrong'),revision}),/pin/);
 const f=sources();f.summary.districts[0].programmes['primary-school'].candidateRooms=9;
 const source=createSpecializedObservationSource(f),refs=source.listReferences(),ref=refs.find(r=>r.districtId===target.districtId);
 assert.equal(await source.readDistrictObservation({districtId:ref.districtId,revision,digest:ref.specializedDigest}),null);
 const r=createSpecializedSpaceProjection({baseProofJson:proof,baseProofDigest:sha(proof),revision});
 await assert.rejects(()=>r.refresh({sourceRevision:revision,refs:[ref,ref],readDistrictObservation:source.readDistrictObservation}),/refs/);
 const result=await r.refresh({sourceRevision:revision,refs:[ref],readDistrictObservation:source.readDistrictObservation});assert.equal(result.blocked.length,1);
 assert.equal(r.readDistrict(target.districtId).specialized,null);
});
