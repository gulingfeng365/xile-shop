// Additive sidecar archive, byte-compatible with D's read-only plan archive
// transport. Base 11-programme archive files and source denominators stay intact.
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {generateSpecializedDistrictPlans,summarizeSpecializedDistrictPlans} from './xl-map-02-d-specialized-programmes.mjs';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
import {validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),validId=s=>typeof s==='string'&&/^YD-[A-Z0-9-]+$/.test(s);
export function createSpecializedArchiveDistrict(d,legacy,mapRevision){
 if(!d||!validId(d.districtId)||!Array.isArray(d.specialized)||!Array.isArray(d.supplementalSpecialized)||!mapRevision)return null;
 const plans=[];
 for(const [rows,sourceKind] of [[d.specialized,'baseline-specialization'],[d.supplementalSpecialized,'supplemental-original-registry']]){
  for(const r of rows){
   if(r.sourceDistrictId!==d.districtId||r.actualOperatingCapacity!==null||r.realOccupationVerified!==false||r.plan.constructionEligible!==false||
     !Array.isArray(r.sourceFootprintRectWorld)||r.sourceFootprintRectWorld.length!==4||!Array.isArray(r.originalDoorWorld))throw Error('invalid specialized source');
   plans.push({...r.plan,sourceKind,classification:r.classification,baseProgramme:r.baseProgramme,
    sourceDistrictId:d.districtId,sourceTileKey:r.sourceTileKey,sourceFootprintRectWorld:r.sourceFootprintRectWorld,
    originalMarkerWorld:r.originalDoorWorld,selectedCapacityScenario:r.selectedCapacityScenario,actualWalkabilityVerified:false});
  }
 }
 for(const r of legacy.filter(l=>l.districtId===d.districtId)){
  if(r.physicalFootprintM2!==null||r.collisionBoxIsNotFootprint!==true||!r.plan?.unplacedAlternative||r.plan.constructionEligible!==false)throw Error('invalid legacy interaction candidate');
  plans.push({...r.plan,sourceKind:'legacy-interaction-box-only',classification:r.classification,
   sourceDistrictId:d.districtId,sourceFootprintRectWorld:null,originalMarkerWorld:r.originalMarkerWorld,actualWalkabilityVerified:false,selectedCapacityScenario:null});
 }
 const ids=new Set();
 for(const p of plans){
  if(ids.has(p.id)||[...p.existingPlateFloorPlans,...p.unplacedAlternative?.levelPlans??[]].some(f=>!validateFloorGeometry(f)))throw Error('invalid specialized plan');
  ids.add(p.id);
 }
 const archive={scope:'isolated-architecture-plan-archive-v1',archiveKind:'specialized-additive',mapRevision,districtId:d.districtId,cityId:d.cityId,plans,formalWriteAuthorized:false};
 const json=JSON.stringify(archive),digest=sha(json);
 const summary={districtId:d.districtId,cityId:d.cityId,buildingCount:d.specialized.length+d.supplementalSpecialized.length,
   baselineSampledBuildings:d.sampledBuildings,specializedBaselineBuildings:d.specialized.length,supplementalSourceBuildings:d.supplementalSpecialized.length,
   genericFallbackBuildings:d.fallback.length,legacyInteractionCount:plans.filter(p=>p.sourceKind==='legacy-interaction-box-only').length,digest};
 return {archive,json,digest,summary};
}
export function exportSpecializedPlanArchives({result,mapRevision,outputDir,districtId=null}){
 if(result?.scope!=='additive-specialized-candidate-programmes-v1'||result.districts.length!==296||result.activationEligible!==false||
   typeof outputDir!=='string'||!outputDir||typeof mapRevision!=='string'||!mapRevision)throw Error('invalid specialized output');
 const selected=districtId?result.districts.filter(d=>d.districtId===districtId):result.districts;
 if(!selected.length)throw Error('unknown district');
 const root=resolve(outputDir);mkdirSync(root,{recursive:true});const summaries=[];
 for(const d of selected){const a=createSpecializedArchiveDistrict(d,result.legacyInteractionObjects,mapRevision);
  if(!a||!readDistrictArchive(a.json,a.digest))throw Error('bad specialized archive');
  writeFileSync(join(root,d.districtId+'.json'),a.json,{flag:'wx'});summaries.push(a.summary);}
 const manifest={scope:'isolated-architecture-archive-manifest-v1',archiveKind:'specialized-additive',mapRevision,completeNationalScope:!districtId,districtCount:summaries.length,districts:summaries,formalWriteAuthorized:false};
 const json=JSON.stringify(manifest);writeFileSync(join(root,'manifest.json'),json,{flag:'wx'});
 const summary=summarizeSpecializedDistrictPlans(result);
 writeFileSync(join(root,'specialized-summary.json'),JSON.stringify({...summary,districts:districtId?summary.districts.filter(d=>d.districtId===districtId):summary.districts}),{flag:'wx'});
 return {...manifest,digest:sha(json)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [out,mapRevision,districtId]=process.argv.slice(2);
 if(!out||!mapRevision)throw Error('usage: CITY_NATIONAL=1 node xl-map-02-d-specialized-archive.mjs <new-output-dir> <pinned-map-revision> [district-id]');
 const map=expand(region(simulate(0)),0,()=>{}),rows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
 const result=generateSpecializedDistrictPlans(map,surveyNonresidential(map,rows)),m=exportSpecializedPlanArchives({result,mapRevision,outputDir:out,districtId});
 console.log(JSON.stringify({districtCount:m.districtCount,buildingCount:m.districts.reduce((n,d)=>n+d.buildingCount,0),legacyInteractions:m.districts.reduce((n,d)=>n+d.legacyInteractionCount,0),digest:m.digest}));
}
