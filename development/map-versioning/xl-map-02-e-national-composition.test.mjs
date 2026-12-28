// Optional joint C/D/A source candidate test. Run only in coordinated checkout
// containing their exact reviewed modules; ordinary E tests remain independent.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {districtCapacityPlanning} from './xl-map-02-e-district-capacity.mjs';
import {createDistrictCandidateCapacityReader,createScopedNamedSchoolObservation} from './xl-map-02-e-district-capacity-reader.mjs';
import {indexResidentialObservation,indexFacilityObservation,createUnifiedDistrictSpaceRollup,readResidentialExpansionSummary} from './xl-map-02-e-unified-space.mjs';
import {collectMappedWorkplaceObservation} from './xl-map-02-e-mapped-workplace.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e';
test('coordinated original-map C/D/A/E nationwide candidate read, digest refresh and actual owner-map evidence',
 {skip:process.env.XL_MAP_E_FULL_COMPOSITION!=='1',timeout:240000},async()=>{
 const [{expand},{simulate,region},{enumerateSurveySampleTiles,surveyNonresidential},{assessDistrictProgrammes},
  {collectResidentialSurveyRecords},{summarizeDistricts},{surveyFloorLayouts},{censusRuralShardCandidates},
  {createResidentialCandidateArchive,candidateCapacityRows,readDistrictCandidateArchive},{createRuralDistrictShardLoader},{ruralDistrictShards},
  {createMapManifest,createMapManifestReader},{createCandidateBoundaryLocator},{createCandidatePlanReader},{exportNationalPlanArchives}]=await Promise.all([
  import('../../site/city2d-roam.js'),import('../../site/city2d-region.js'),import('./xl-map-02-d-survey.mjs'),import('./xl-map-02-d-programme.mjs'),
  import('./xl-map-02-c-national-source.mjs'),import('./xl-map-02-c-residential.mjs'),import('./xl-map-02-c-floor-layout.mjs'),import('./xl-map-02-c-rural-shards.mjs'),
  import('./xl-map-02-c-candidate-archive.mjs'),import('../../site/city2d-rural-district-shard-loader.js'),import('../../site/city2d-rural-shard-index.js'),
  import('./xl-map-02-a-manifest.mjs'),import('./xl-map-02-a-boundary.mjs'),import('./xl-map-02-d-plan-reader.mjs'),import('./xl-map-02-d-plan-archive.mjs')]);
 const j=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url))),regions=j('regions.json'),planning=districtCapacityPlanning(regions),
  design=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
 const map=expand(region(simulate(0)),0,()=>{}),samples=enumerateSurveySampleTiles(design).samples;
 const physical=surveyNonresidential(map,design),programmeDistricts=assessDistrictProgrammes(physical),{records}=collectResidentialSurveyRecords(map,regions,samples);
 const summary=summarizeDistricts(regions,records),layoutSummary=surveyFloorLayouts(map,regions,records);
 const allowed=new Set(ruralDistrictShards.map(s=>s.asset));
 const loader=createRuralDistrictShardLoader(ruralDistrictShards,{origin:'https://isolated.example',maxResident:2,fetchImpl:async u=>{
  assert.ok(allowed.has(u.pathname));return new Response(readFileSync(new URL('../../site/'+u.pathname.split('/').at(-1),import.meta.url)));
 }});
 const ruralShardSummary=await censusRuralShardCandidates(loader,ruralDistrictShards);
 const candidate=createResidentialCandidateArchive(map,regions,records,{sourcePins:{mapRevision:revision,candidateInput:'coordinated-checkout-only'}});
 const expansionSummary=readResidentialExpansionSummary({manifest:candidate.manifest,rows:candidateCapacityRows(candidate),readDistrictArchive:(district,digest)=>readDistrictCandidateArchive(candidate,district,digest)});
 const home=indexResidentialObservation({revision,records,summary,layoutSummary,ruralShardSummary,expansionSummary});
 const manifest=createMapManifest({regions,boundaries:j('administrative-boundaries.geojson'),spatialIndex:j('spatial-index.json'),ruralIndex:ruralDistrictShards,revision}),
  a=createMapManifestReader(manifest),boundaryLocator=createCandidateBoundaryLocator(manifest),dir=mkdtempSync(join(tmpdir(),'xl-e-national-composition-'));
 const policies=[
  {programme:'school',roomUse:'classroom',unit:'scenario-pupil-places',minimumAreaM2PerUnit:62/30,maxUnitsPerRoom:30,requiredEquipmentKinds:['desks','chairs']},
  {programme:'clinic',roomUse:'consulting-examination',unit:'scenario-consult-rooms',minimumAreaM2PerUnit:16,maxUnitsPerRoom:1,requiredEquipmentKinds:['examination-equipment']},
  {programme:'office',roomUse:'workstations',unit:'scenario-workstations',minimumAreaM2PerUnit:6,maxUnitsPerRoom:10,requiredEquipmentKinds:['desk','chair']}
 ].map(p=>({...p,scope:'candidate-capacity-policy-v1',policyId:'explicit-model-'+p.programme,source:'conditional geometry-only plan scenario, not actual staffing or capacity'}));
 try{
  const archives=exportNationalPlanArchives({map,survey:physical,mapRevision:revision,outputDir:dir});
  const archiveManifestJson=readFileSync(join(dir,'manifest.json'),'utf8'),reader=createCandidatePlanReader({archiveManifestJson,archiveManifestDigest:archives.digest,
   readMapManifest:a.readMapManifest,readMapShard:a.readMapShard,boundaryLocator,readArchive:({districtId})=>readFileSync(join(dir,districtId+'.json'),'utf8'),maxCachedDistricts:2});
  const e=createDistrictCandidateCapacityReader({regions,readDistrictIndex:reader.readDistrictIndex,readBuildingPlan:reader.readBuildingPlan,
   readNamedSchoolObservation:createScopedNamedSchoolObservation({map,sourceRevision:revision})});
  const reports=[],start=performance.now();
  for(const s of manifest.shards){
   const q={world:'YD',revision,manifestDigest:manifest.manifestDigest,archiveManifestDigest:archives.digest,mapShardDigest:s.digest,districtId:s.districtId};
   for(const policy of policies){const r=await e.readDistrictCapacity(q,policy);assert.ok(r,s.districtId);reports.push(r)}
  }
  const workplaceObservation=collectMappedWorkplaceObservation(map,{revision});
  const facilities=indexFacilityObservation({revision,survey:physical,programmeDistricts,districtCapacityReports:reports,workplaceObservation});
  const rollup=createUnifiedDistrictSpaceRollup({planning,revision});
  const refs=planning.districts.map(d=>({districtId:d.districtId,housingDigest:home.get(d.districtId).sourceDigest,facilityDigest:facilities.get(d.districtId).sourceDigest}));
  const readHome=q=>home.get(q.districtId),readFacility=q=>facilities.get(q.districtId);
  const initial=await rollup.refreshDistrictObservations({sourceRevision:revision,refs,readHome,readFacility});
  assert.equal(initial.changed.length,296);assert.equal(initial.blocked.length,0);
  const result=rollup.readNational(),m=result.metrics,before=result.digest;
  const repeat=await rollup.refreshDistrictObservations({sourceRevision:revision,refs,readHome,readFacility});
  assert.equal(repeat.unchanged.length,296);assert.equal(repeat.homeReads,0);assert.equal(repeat.facilityReads,0);
  assert.equal(rollup.readNational().digest,before);
  assert.equal(m.modelPopulation.completeDistrictTotal,25000000);
  assert.equal(m.mappedResidentialBuildings.completeDistrictTotal,11898);
  assert.equal(m.legacyNumberedRoomKeys.completeDistrictTotal,110276);
  assert.equal(m.mappedSleepingPlacesLowerBound.knownSubtotal,980);assert.equal(m.mappedSleepingPlacesLowerBound.completeDistrictTotal,null);
  assert.equal(m.candidateExpansionOldAddressCount.completeDistrictTotal,6864);assert.equal(m.candidateExpansionBedPlaces.completeDistrictTotal,6864);
  assert.equal(m.ruralShardCandidateBeds.knownSubtotal,134870);assert.equal(m.ruralShardCandidateBeds.completeDistrictTotal,null);
  assert.equal(m.mappedNonresidentialBuildings.completeDistrictTotal,12262);
  assert.equal(m.candidateSchoolAreaPlaces.knownSubtotal,160920);assert.equal(m.candidateClinicAreaConsultRooms.knownSubtotal,1502);assert.equal(m.candidateOfficeAreaWorkstations.knownSubtotal,38510);
  assert.equal(m.mappedFixedWorksitesVerified.completeDistrictTotal,756);assert.equal(m.mappedRoleStationsLowerBound.knownSubtotal,4977);
  assert.equal(m.mappedClinicWaitingStationsLowerBound.knownSubtotal,252);assert.equal(m.mappedClinicProviderStationsLowerBound.knownSubtotal,630);
  assert.equal(m.namedSchoolMappedSeatsLowerBound.knownSubtotal,1);
  for(const [key,v] of Object.entries(m))if(key.startsWith('formal'))assert.equal(v.completeDistrictTotal,null,key);
  const report={revision,national:result,CArchiveDigest:candidate.manifest.digest,DArchiveDigest:archives.digest,
   mapManifestDigest:manifest.manifestDigest,cache:reader.stats(),initialSourceReads:[initial.homeReads,initial.facilityReads],
   unchangedSourceReads:[repeat.homeReads,repeat.facilityReads],isolatedElapsedMs:performance.now()-start};
  if(process.env.XL_MAP_E_UNIFIED_REPORT_PATH)writeFileSync(process.env.XL_MAP_E_UNIFIED_REPORT_PATH,JSON.stringify({...report,districts:planning.districts.map(d=>rollup.readDistrict(d.districtId))}),{flag:'wx'});
  console.log(JSON.stringify(report));
 }finally{rmSync(dir,{recursive:true,force:true})}
});
