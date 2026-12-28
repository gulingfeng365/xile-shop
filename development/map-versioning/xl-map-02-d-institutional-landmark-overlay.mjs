// Exact original institutional landmark codes only. Generic directory mandates,
// decorative atlas names and occupation titles are not physical facility proof.
// Supplemental candidate programme overrides are separate from both existing
// D archive cohorts and cannot be added to their sample/building counts.
import {createHash} from 'node:crypto';
import {landmarks,directory} from '../../site/city2d-institutions.js';
import {schools,stages} from '../../site/city2d-schools.js';
import {terminals} from '../../site/city2d-hubs.js';
import {territories} from '../../site/city2d-territories.js';
import {createExplicitProgrammeFloorPlan,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
import {renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
import {width,originY} from '../../site/city2d-region.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const room=(use,areaM2)=>({use,areaM2,basis:'game-planning-assumption',reference:null});
const level=(level,spaces,commonM2,equipmentM2)=>({level,spaces,commonM2,equipmentM2,grossM2:spaces.reduce((n,r)=>n+r.areaM2,0)+commonM2+equipmentM2});
// Public-facing functions only. Not existing indoor rooms, security design,
// statutory chamber capacity or governmental authority.
const programmes={
 assembly:{key:'institutional-assembly-public-service',specs:[
  level(1,[room('public-reception',48),room('public-hearing',100),room('citizen-petition',42),room('accessible-sanitary',24)],88,24),
  level(2,[room('committee-discussion',70),room('committee-discussion',70),room('public-document-reading',45),room('administrative-workroom',44)],80,24)
 ]},
 president:{key:'institutional-presidential-public-service',specs:[
  level(1,[room('public-correspondence',42),room('public-reception',65),room('ceremonial-public-hall',120),room('accessible-sanitary',25)],86,24),
  level(2,[room('administrative-workroom',60),room('public-document-reading',45),room('meeting',52)],72,20)
 ]},
 government:{key:'institutional-government-public-service',specs:[
  level(1,[room('public-service-windows',60),room('visitor-waiting',55),room('public-requests',40),room('accessible-sanitary',24)],76,24),
  level(2,[room('public-policy-meeting',90),room('administrative-workroom',70),room('document-reading',45)],78,24)
 ]}
};
const districtList=territories.filter(t=>t.tier==='district');
export function createInstitutionalLandmarkOverlay(map,survey,{revision}={}){
 if(!map?.at||typeof revision!=='string'||survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.districts?.length!==296)throw Error('wrong original D survey');
 const rows=new Map(districtList.map(d=>[d.id,{districtId:d.id,cityId:d.parentId,plans:[],unresolved:[]}]));
 const original=new Map(survey.districts.flatMap(d=>d.buildings.map(b=>[b.id,{districtId:d.district,record:b}])));
 const unresolved=[];
 for(const l of landmarks){
  const o=original.get(l.id),t=map.at(l.i*width+300,originY(l.j)+200),lot=t?.lots?.find(x=>x.plotId===l.id),door=t?.stops?.[l.id];
  const p=programmes[l.code];
  if(!o||!lot||lot.officeCode!==l.code||lot.use!=='civic'||!p||!Array.isArray(door)||!door.slice(0,2).every(Number.isFinite)||h(door.slice(0,2))!==h(o.record.originalDoorWorld)||h([t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint])!==h(o.record.footprintRectWorld)){
   unresolved.push({originalId:l.id,code:l.code,districtId:o?.districtId??null,reason:'landmark-source-geometry-or-code-unverified'});continue;
  }
  const plan=createExplicitProgrammeFloorPlan(o.record,p);
  if(!plan||plan.originalDoorId!==l.id)throw Error('landmark candidate invalid');
  const selected=plan.existingEnvelopeGeometryFits?plan.existingPlateFloorPlans:plan.unplacedAlternative?.levelPlans;
  if(!selected?.length||selected.some(f=>!validateFloorGeometry(f)))throw Error('landmark floor invalid');
  const r={...plan,sourceKind:'institutional-original-landmark-specialization',sourceCode:l.code,baseProgramme:'civic',sourceDistrictId:o.districtId,sourceTileKey:o.record.tileKey,sourceFootprintRectWorld:o.record.footprintRectWorld,originalMarkerWorld:o.record.originalDoorWorld,actualWalkabilityVerified:false};
  rows.get(o.districtId).plans.push(r);
 }
 const complete=[...rows.values()].map(r=>{
  const core={scope:'institutional-landmark-candidate-district-v1',revision,districtId:r.districtId,cityId:r.cityId,plans:r.plans,
   sourceBuildings:r.plans.length,existingEnvelopeCandidateFits:r.plans.filter(p=>p.existingEnvelopeGeometryFits).length,
   unplacedCandidates:r.plans.filter(p=>p.unplacedAlternative).length,actualCapacity:null,formalWriteAuthorized:false};
  return {...core,digest:h(core)};
 });
 const core={scope:'institutional-landmark-candidate-overlay-v1',revision,districts:complete,sourceCatalogLandmarks:landmarks.length,unresolvedSourceLandmarks:unresolved,formalWriteAuthorized:false};
 return {...core,digest:h(core)};
}
// Document source gaps without converting job titles, administrative mandates
// or label heuristics into a physical facility or a verified shortage.
export function summarizeFacilitySourceCoverage(survey,overlay){
 if(survey?.districts?.length!==296||overlay?.districts?.length!==296)throw Error('incomplete source scope');
 const schoolSource=new Map(schools.map(s=>[s.id,s.stage])),siteDistrict=new Map(survey.districts.flatMap(r=>r.buildings.map(b=>[b.id,r.district]))),counts=new Map(districtList.map(d=>[d.id,Array(stages.length).fill(0)]));
 for(const [id,stage] of schoolSource)if(counts.has(siteDistrict.get(id)))counts.get(siteDistrict.get(id))[stage]++;
 return {scope:'exact-public-facility-source-coverage-only-v1',revision:overlay.revision,schoolRegistryStages:stages,schoolRegistryRecords:schools.length,terminalRegistryRecords:terminals.length,institutionalLandmarkRecords:landmarks.length,
  districts:districtList.map(d=>({districtId:d.id,cityId:d.parentId,explicitSchoolRegistryCounts:counts.get(d.id),originalInstitutionalLandmarks:overlay.districts.find(r=>r.districtId===d.id).sourceBuildings,
   administrativeMandateCount:directory(d.id).length,mandatesArePhysicalSites:false,independentKindergartenFacilitySource:null,independentVocationalSchoolFacilitySource:null,independentLibraryFacilitySource:null,independentElderCareFacilitySource:null,independentSportsFacilitySource:null,actualFacilityShortfall:null})),
  formalWriteAuthorized:false};
}

// Validate the small immutable overlay once; subsequent requests only read
// the selected district/object/floor. No original D archive reload.
export function createInstitutionalLandmarkOverlayReader(overlay,expectedOverlayDigest){
 if(overlay?.scope!=='institutional-landmark-candidate-overlay-v1'||overlay.digest!==expectedOverlayDigest||overlay.formalWriteAuthorized!==false||overlay.districts.length!==296)throw Error('wrong overlay pin');
 const {digest,...body}=overlay;if(h(body)!==digest)throw Error('overlay digest mismatch');
 const rows=new Map(overlay.districts.map(r=>[r.districtId,structuredClone(r)]));if(rows.size!==296)throw Error('duplicate district');
 const read=q=>{
  const r=rows.get(q?.districtId);if(!r||q.revision!==overlay.revision||q.expectedOverlayDigest!==expectedOverlayDigest||q.expectedDistrictDigest!==r.digest)return null;
  const {digest,...c}=r;if(h(c)!==digest||r.actualCapacity!==null||r.formalWriteAuthorized!==false)return null;
  return structuredClone(r);
 };
 return Object.freeze({readDistrict:read,readFloor(q){const r=read(q),p=r?.plans.find(x=>x.id===q.buildingId);if(!p||!['existing-envelope','unplaced-alternative'].includes(q.placement)||!Number.isSafeInteger(q.level)||!['json','svg'].includes(q.format))return null;
  const f=(q.placement==='existing-envelope'&&p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:q.placement==='unplaced-alternative'?p.unplacedAlternative?.levelPlans:null)?.find(f=>f.level===q.level);
  if(!f)return null;return {scope:'institutional-landmark-candidate-floor-v1',originalId:p.id,districtId:r.districtId,revision:r.revision,sourceCode:p.sourceCode,placement:q.placement,level:q.level,format:q.format,payload:q.format==='svg'?renderCandidateFloorSVG(p,q.placement,q.level):structuredClone(f),actualCapacity:null,formalWriteAuthorized:false};
 }});
}
