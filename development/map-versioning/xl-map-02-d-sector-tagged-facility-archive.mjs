// Additive, explicitly typed original map-sector tags on non-canonical lots.
// These are not formal firms, named branches or standalone institutions.
// Existing D base and 22 canonical specialized archives remain unchanged.
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {territories} from '../../site/city2d-territories.js';
import {mapCities} from '../../site/city2d-cities.js';
import {address,industries} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
import {classifyVerifiedSpecialization} from './xl-map-02-d-specialized-programmes.mjs';
import {createExplicitProgrammeFloorPlan,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const room=(use,areaM2)=>({use,areaM2,basis:'game-planning-assumption',reference:null});
const floor=(level,spaces,commonM2,equipmentM2)=>({level,spaces,commonM2,equipmentM2,grossM2:spaces.reduce((n,r)=>n+r.areaM2,0)+commonM2+equipmentM2});
export const sectorTaggedProgrammes={
 '6:retail':{key:'atlas-retail-service',specs:[floor(1,[room('sales-floor',55),room('retail-counter',10),room('receiving-stock',18),room('staff-preparation',10)],26,12)]},
 '10:retail':{key:'atlas-agricultural-retail',specs:[floor(1,[room('produce-display',55),room('service-weighing',12),room('cold-storage-reserve',20),room('wash-stock',14)],32,18)]},
 '7:office':{key:'atlas-industrial-support',logisticsCorridor:true,specs:[floor(1,[room('repair-workroom',50),room('tool-storage',20),room('dispatch-workroom',16),room('staff-support',10)],34,22)]},
 '8:office':{key:'atlas-logistics-stock-support',logisticsCorridor:true,specs:[floor(1,[room('stock-handling',54),room('stock-reserve',50),room('dispatch-desk',18),room('loading-transition',25)],58,26)]},
 '8:civic':{key:'atlas-logistics-dispatch-service',specs:[floor(1,[room('public-dispatch-counter',24),room('visitor-waiting',28),room('parcel-sorting',45),room('staff-support',12)],36,16)]},
 '3:office':{key:'atlas-finance-public-service',specs:[floor(1,[room('public-service-desks',30),room('private-advice',18),room('records',15),room('office-workroom',24)],28,14)]},
 '4:healthcare':{key:'atlas-local-care-service',specs:[floor(1,[room('consulting-examination',16),room('waiting',24),room('clean-utility',12),room('dirty-utility',10),room('staff-preparation',12)],32,16)]},
 '5:education':{key:'atlas-learning-service',specs:[floor(1,[room('learning-room',62),room('learning-resource',20),room('teacher-preparation',20),room('sanitary',16)],38,18)]},
 '5:civic':{key:'atlas-educational-civic-service',specs:[floor(1,[room('public-reading-room',40),room('service-counter',18),room('shared-resources',22),room('staff-preparation',12)],30,12)]},
 '11:civic':{key:'atlas-cultural-public-service',specs:[floor(1,[room('public-multipurpose-room',55),room('preparation-workroom',18),room('visitor-reception',24),room('records',15)],38,18)]}
};
const originalDistricts=territories.filter(t=>t.tier==='district');
export function buildSectorTaggedFacilityArchives(map,survey,{revision}={}){
 if(!map?.at||typeof revision!=='string'||survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.districts?.length!==296)throw Error('wrong D source scope');
 const original=new Map(survey.districts.map(d=>[d.district,d])),dirs=[],refs=[],summary=[],seen=new Set();
 for(const d of originalDistricts){
  const source=original.get(d.id);if(!source||source.city!==d.parentId)throw Error('wrong survey district');
  const plans=[],unresolved=[];
  for(const r of source.buildings){
   const tile=map.at(r.i*width+300,originY(r.j)+200),lot=tile?.lots?.find(l=>l.plotId===r.id);
   if(!lot||!Number.isSafeInteger(lot.sector)||lot.sector<0||lot.sector>=industries.length||classifyVerifiedSpecialization(r,lot)||lot.firm!=null||lot.branch!=null||lot.schoolIndex!=null||lot.officeCode||lot.site)continue;
   // Explicit source metadata only; a label/name, profession or financial
   // owner aggregate is never accepted as an entity classification.
   if(!Number.isSafeInteger(lot.city)||mapCities[lot.city]?.id!==d.parentId||lot.sector!==r.sector||lot.use!==r.use||address(lot.city,lot.sector).id===r.id){unresolved.push({id:r.id,reason:'noncanonical-map-sector-owner-or-scope-unverified'});continue}
   const spec=sectorTaggedProgrammes[lot.sector+':'+lot.use],door=tile.stops?.[r.id],rect=[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint];
   if(!spec||!Array.isArray(door)||!eq(door.slice(0,2),r.originalDoorWorld)||!eq(rect,r.footprintRectWorld)||seen.has(r.id)){unresolved.push({id:r.id,reason:'specific-typed-map-programme-or-original-geometry-unverified'});continue}
   seen.add(r.id);const plan=createExplicitProgrammeFloorPlan(r,spec);if(!plan||plan.originalDoorId!==r.id)throw Error('invalid sector-tagged candidate');
   const selected=plan.existingEnvelopeGeometryFits?plan.existingPlateFloorPlans:plan.unplacedAlternative?.levelPlans;
   if(!selected?.length||selected.some(f=>!validateFloorGeometry(f)))throw Error('invalid sector-tagged floor geometry');
   plans.push({...plan,sourceKind:'noncanonical-explicit-map-sector-tag',classification:{key:spec.key,source:'original-noncanonical-map-sector-tag',sector:lot.sector,mapUse:lot.use,sourceCityIndex:lot.city,originalFirmVerified:false},
    sourceDistrictId:d.id,sourceTileKey:tile.key,sourceFootprintRectWorld:rect,originalMarkerWorld:r.originalDoorWorld,actualWalkabilityVerified:false,actualFirm:null,actualBusinessOperation:null});
  }
  const archive={scope:'isolated-architecture-archive-district-sector-v1',archiveKind:'sector-tagged-additive',mapRevision:revision,districtId:d.id,cityId:d.parentId,plans,formalWriteAuthorized:false};
  const json=JSON.stringify(archive),digest=sha(json);dirs.push({districtId:d.id,json,digest});
  refs.push({districtId:d.id,cityId:d.parentId,digest,buildingCount:plans.length,legacyInteractionCount:0});
  summary.push({districtId:d.id,cityId:d.parentId,sourceSampledBuildings:source.buildings.length,explicitSectorTaggedCandidateBuildings:plans.length,originalFirmVerified:false,unresolved,
   existingEnvelopeCandidateFits:plans.filter(x=>x.existingEnvelopeGeometryFits).length,unplacedCandidates:plans.filter(x=>x.unplacedAlternative).length,
   candidateGrossM2:plans.length?plans.flatMap(p=>p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative.levelPlans).reduce((n,f)=>n+f.grossM2,0):null,actualOperatingCapacity:null,actualBusinessOperation:null});
 }
 const manifest={scope:'isolated-architecture-archive-manifest-v1',archiveKind:'sector-tagged-additive',mapRevision:revision,completeNationalScope:true,districtCount:296,districts:refs,formalWriteAuthorized:false};
 const manifestJson=JSON.stringify(manifest),manifestDigest=sha(manifestJson);
 return {manifest,manifestJson,manifestDigest,dirs,summary:{scope:'noncanonical-map-sector-candidate-summary-v1',districts:summary,realFirmOrOperationAuthorized:false,formalWriteAuthorized:false}};
}
export function readSectorTaggedDistrictArchive(json,expectedDigest){
 if(typeof json!=='string'||sha(json)!==expectedDigest)return null;
 try{
  const a=JSON.parse(json);
  if(a.scope!=='isolated-architecture-archive-district-sector-v1'||a.archiveKind!=='sector-tagged-additive'||a.formalWriteAuthorized!==false||!Array.isArray(a.plans)||new Set(a.plans.map(p=>p.id)).size!==a.plans.length)return null;
  if(a.plans.some(p=>p.sourceDistrictId!==a.districtId||p.sourceKind!=='noncanonical-explicit-map-sector-tag'||p.classification?.source!=='original-noncanonical-map-sector-tag'||p.classification.originalFirmVerified!==false||p.actualFirm!==null||p.actualBusinessOperation!==null||p.actualOperatingCapacity!==null||p.actualFunctionalFit!==null||p.constructionEligible!==false||[...p.existingPlateFloorPlans,...p.unplacedAlternative?.levelPlans??[]].some(f=>!validateFloorGeometry(f))))return null;
  return a;
 }catch{return null}
}
export function exportSectorTaggedFacilityArchives(map,survey,options){
 const result=buildSectorTaggedFacilityArchives(map,survey,options),dir=options?.outputDir;if(typeof dir!=='string'||!dir)throw Error('local candidate export directory required');
 mkdirSync(dir,{recursive:true});for(const r of result.dirs)writeFileSync(join(dir,r.districtId+'.json'),r.json);writeFileSync(join(dir,'manifest.json'),result.manifestJson);writeFileSync(join(dir,'summary.json'),JSON.stringify(result.summary));return result;
}
