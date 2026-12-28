import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {specializedProgrammes,classifyVerifiedSpecialization,generateSpecializedDistrictPlans,summarizeSpecializedDistrictPlans} from './xl-map-02-d-specialized-programmes.mjs';
import {validateFloorGeometry,createExplicitProgrammeFloorPlan} from './xl-map-02-d-floorplan.mjs';
test('specialized templates generate geometry; unknown name or unverified registry cannot select one',()=>{
 for(const [key,specs] of Object.entries(specializedProgrammes)){
  const p=createExplicitProgrammeFloorPlan({id:'fixture-'+key,use:'education',doorMapped:false},{key,specs,logisticsCorridor:key.includes('logistics')||key.includes('workshop')});
  assert.ok(p?.unplacedAlternative,key);assert.ok(p.unplacedAlternative.levelPlans.every(validateFloorGeometry),key);
  assert.equal(p.actualOperatingCapacity,null);
 }
 assert.equal(classifyVerifiedSpecialization({id:'fixture',use:'education'}, {plotId:'fixture',use:'education',name:'幼儿园'}),null);
 assert.equal(classifyVerifiedSpecialization({id:'fixture',use:'civic'}, {plotId:'fixture',use:'civic',name:'消防站',branch:2,city:0}),null);
});
test('all 296 source districts, exact registry classification only, retain general fallback and no actual business capacity',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),design=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
 const survey=surveyNonresidential(map,design),result=generateSpecializedDistrictPlans(map,survey);
 assert.equal(result.districts.length,296);assert.equal(result.activationEligible,false);
 const specialized=result.districts.flatMap(d=>d.specialized),fallback=result.districts.flatMap(d=>d.fallback);
 assert.equal(specialized.length+fallback.length,survey.observedCount);
 assert.equal(new Set([...specialized,...fallback].map(x=>x.id)).size,survey.observedCount);
 const counts={};for(const s of specialized){const k=s.classification.key;counts[k]=(counts[k]??0)+1;
  assert.ok(s.classification.source);assert.equal(s.actualOperatingCapacity,null);
  const selected=s.plan.existingEnvelopeGeometryFits?s.plan.existingPlateFloorPlans:s.plan.unplacedAlternative?.levelPlans;
  assert.ok(selected?.every(validateFloorGeometry),s.id);
  const v=s.selectedCapacityScenario;
  assert.ok(Math.abs(v.candidateGrossM2-v.candidateFunctionalM2-v.candidateEquipmentAreaM2-v.candidateCirculationAndReserveM2)<1e-6,s.id);
 }
 for(const k of ['primary-school','lower-secondary-school','upper-secondary-school','university','masters-institute','doctoral-research-institute','municipal-service','community-police-service','judicial-public-service','finance-service','produce-market-agricultural-service','construction-service','media-cultural-service'])assert.ok(counts[k]>0,k);
 assert.equal(result.legacyInteractionObjects[0].id,'shop');assert.equal(result.legacyInteractionObjects[0].physicalFootprintM2,null);
 assert.equal(result.unresolvedSpecificKinds.length,2);
 const summary=summarizeSpecializedDistrictPlans(result);assert.equal(summary.districts.length,296);
 let rooms=0,gross=0,functional=0;
 for(const d of summary.districts)for(const v of Object.values(d.programmes)){
   assert.equal(v.actualOperatingCapacity,null);
   assert.ok(Math.abs(v.candidateGrossM2-v.candidateFunctionalM2-v.candidateCirculationAndReserveM2-v.candidateEquipmentAreaM2)<1e-5);
   rooms+=v.candidateRooms;gross+=v.candidateGrossM2;functional+=v.candidateFunctionalM2;
 }
 console.log(JSON.stringify({specializedCandidateRooms:rooms,specializedCandidateGrossM2:gross,specializedCandidateFunctionalM2:functional}));
 const supplemental=result.districts.flatMap(d=>d.supplementalSpecialized);
 for(const s of supplemental){assert.ok(s.plan.unplacedAlternative?.levelPlans.every(validateFloorGeometry)||s.plan.existingPlateFloorPlans.every(validateFloorGeometry));assert.equal(s.actualOperatingCapacity,null);}
 assert.equal(new Set(supplemental.map(x=>x.id)).size,supplemental.length);
 assert.ok(supplemental.every(s=>!specialized.some(x=>x.id===s.id)&&!fallback.some(x=>x.id===s.id)));
 assert.ok(supplemental.some(x=>x.classification.key==='fire-rescue-public-service'));
 console.log(JSON.stringify({districts:296,specialized:specialized.length,fallback:fallback.length,counts,supplemental:supplemental.length,
  fire:supplemental.filter(s=>s.classification.key==='fire-rescue-public-service').length,mall:supplemental.filter(s=>s.classification.key==='multi-tenant-shopping-centre').length,
  unmatchedSupplemental:result.unmatchedSupplemental,legacyInteractions:result.legacyInteractionObjects.length,eligible:0}));
});
