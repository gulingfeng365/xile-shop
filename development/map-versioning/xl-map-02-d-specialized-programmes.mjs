// Specialized functional programmes are additive candidates. Existing eleven
// broad programmes and archived geometry remain unchanged. Specific use is
// resolved only through original source identifiers/catalogues, never names.
import {schools} from '../../site/city2d-schools.js';
import {address} from '../../site/city2d-jobs.js';
import {post} from '../../site/city2d-service.js';
import {sunnyMallId,sunnyMallFloor} from '../../site/city2d-enterprise.js';
import {coreX,coreY,blockCoords} from '../../site/city2d-grid.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {originY,width} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {measureNonresidential} from './xl-map-02-d-survey.mjs';
import {programmeFor,programmes} from './xl-map-02-d-programme.mjs';
import {createExplicitProgrammeFloorPlan} from './xl-map-02-d-floorplan.mjs';
const BB103='https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf';
const room=(use,areaM2,reference=null)=>({use,areaM2,basis:reference?'published-example-not-local-standard':'game-planning-assumption',reference});
const floor=(level,spaces,commonM2,equipmentM2)=>({level,spaces,commonM2,equipmentM2,grossM2:spaces.reduce((n,s)=>n+s.areaM2,0)+commonM2+equipmentM2});
const classroom=()=>room('classroom',62,BB103);
// Only the school/early years source sizes below are reference-inspired.
// All office, retail, civic, specialist labs, staff and loading areas are
// explicitly game assumptions, not real building codes or approvals.
export const specializedProgrammes={
 kindergarten:[floor(1,[room('early-years-teaching-and-resources',55.2,BB103),room('rest-and-care',30),room('child-sanitary',18),room('family-reception',20),room('staff-and-preparation',18)],45,16)],
 'primary-school':[floor(1,[classroom(),classroom(),room('reception-guardian',24),room('sanitary',20)],50,18),floor(2,[classroom(),classroom(),room('library-learning',45),room('teacher-preparation',22)],50,18)],
 'lower-secondary-school':[floor(1,[classroom(),classroom(),room('administration',26),room('sanitary',20)],56,22),floor(2,[classroom(),room('general-science-lab',80),room('learning-resource',46),room('staff-preparation',24)],58,25)],
 'vocational-school':[floor(1,[room('technical-teaching-workshop',104,BB103),room('general-classroom',62,BB103),room('equipment-preparation',30),room('student-services',25)],70,40),floor(2,[room('general-classroom',62,BB103),room('digital-learning',60),room('staff-preparation',30)],50,20)],
 'upper-secondary-school':[floor(1,[classroom(),classroom(),room('student-services',28),room('sanitary',22)],58,24),floor(2,[classroom(),room('science-lab',90),room('technical-classroom',85),room('teacher-preparation',24)],65,30)],
 university:[floor(1,[room('teaching-seminar',62),room('library',100),room('student-services',40)],64,28),floor(2,[room('teaching-lab',105),room('seminar',62),room('academic-office',55)],75,30),floor(3,[room('seminar',70),room('academic-office',70),room('student-collaboration',80)],65,25)],
 'masters-institute':[floor(1,[room('graduate-seminar',55),room('research-resource',70),room('graduate-support',30)],55,20),floor(2,[room('research-laboratory',100),room('graduate-workroom',70),room('research-office',45)],72,28)],
 'doctoral-research-institute':[floor(1,[room('research-seminar',55),room('archive-reading',80),room('research-administration',35)],55,25),floor(2,[room('research-laboratory',120),room('research-workroom',85),room('research-office',48)],78,32)],
 'municipal-service':[floor(1,[room('public-service-windows',45),room('visitor-waiting',35),room('records',24),room('accessible-sanitary',12)],28,14),floor(2,[room('administrative-office',65),room('meeting',28),room('archive',26)],30,14)],
 'community-police-service':[floor(1,[room('public-reception',30),room('public-waiting',25),room('private-interview',18),room('community-administration',42)],32,16)],
 'judicial-public-service':[floor(1,[room('public-reception',30),room('legal-consultation',30),room('public-hearing',75),room('records',25)],40,16)],
 'finance-service':[floor(1,[room('public-customer-area',55),room('service-desks',32),room('private-advice',20),room('records',18)],35,15),floor(2,[room('office',60),room('meeting',30),room('staff-support',20)],30,12)],
 'food-retail-production':[floor(1,[room('retail-counter',30),room('customer-area',35),room('food-preparation',45),room('stock',28),room('staff-sanitary',12)],35,16)],
 supermarket:[floor(1,[room('sales',220),room('checkout',60),room('ambient-stock',80),room('cold-stock',45),room('receiving',55)],100,45)],
 'multi-tenant-shopping-centre':[floor(1,[room('tenant-sales-A',120),room('tenant-sales-B',120),room('public-customer-services',50),room('delivery-and-stock',70)],130,50),
 floor(2,[room('tenant-sales-A',120),room('tenant-sales-B',120),room('food-and-seating',90),room('public-sanitary',45)],130,45)],
 'fire-rescue-public-service':[floor(1,[room('public-reception',25),room('crew-common',42),room('vehicle-garage-reserve',110),room('general-equipment-storage',40),room('staff-sanitary',15)],55,25)],
 'construction-service':[floor(1,[room('public-project-desk',28),room('design-workroom',55),room('material-and-sample-storage',45),room('staff-support',18)],30,16)],
 'produce-market-agricultural-service':[floor(1,[room('produce-hall',105),room('service-and-weighing',28),room('produce-storage',55),room('wash-and-preparation',30),room('agricultural-service-office',25)],70,25)],
 'media-cultural-service':[floor(1,[room('editorial-office',65),room('recording-or-production-studio',55),room('visitor-reception',20),room('archive',22)],40,18)],
 'manufacturing-workshop':programmes.industrial,
 'freight-logistics-terminal':programmes.logistics,
 'hospital-outpatient-and-ward':programmes.hospital
};
const schoolKeys=['primary-school','lower-secondary-school','upper-secondary-school','university','masters-institute','doctoral-research-institute'];
const sectorKeys={0:'municipal-service',1:'community-police-service',2:'judicial-public-service',3:'finance-service',4:'hospital-outpatient-and-ward',5:'university',6:'food-retail-production',7:'manufacturing-workshop',8:'freight-logistics-terminal',9:'construction-service',10:'produce-market-agricultural-service',11:'media-cultural-service'};
export function classifyVerifiedSpecialization(record,lot){
 if(!record||!lot||record.id!==lot.plotId||lot.use!==record.use)return null;
 const school=schools[lot.schoolIndex];
 if(school&&school.id===record.id&&school.stage===record.schoolStage)return {key:schoolKeys[school.stage],source:'original-schools-registry',schoolStage:school.stage,registryIndex:school.index};
 if(Number.isSafeInteger(lot.city)&&Number.isSafeInteger(lot.branch)&&lot.branch>=0&&lot.branch<=2&&post(lot.city,lot.branch).id===record.id){
  if(lot.branch===2)return {key:'fire-rescue-public-service',source:'original-public-service-post-registry',branch:2};
  if(lot.branch===0)return {key:'community-police-service',source:'original-public-service-post-registry',branch:0};
  // Military post retained broad civic candidate; no inferred specialized use.
  return null;
 }
 if(Number.isSafeInteger(lot.city)&&Number.isSafeInteger(lot.sector)&&sectorKeys[lot.sector]&&address(lot.city,lot.sector).id===record.id){
  return {key:sectorKeys[lot.sector],source:'original-fixed-worksite-sector-registry',sector:lot.sector};
 }
 if(record.id===sunnyMallId&&sunnyMallFloor(lot,1))return {key:'multi-tenant-shopping-centre',source:'original-sunny-mall-id'};
 return null;
}
const logistics=key=>['manufacturing-workshop','freight-logistics-terminal'].includes(key);
const totals=p=>({candidateGrossM2:p.reduce((n,f)=>n+f.grossM2,0),candidateFunctionalM2:p.reduce((n,f)=>n+f.roomM2,0),candidateCirculationAndReserveM2:p.reduce((n,f)=>n+f.commonM2,0),candidateEquipmentAreaM2:p.reduce((n,f)=>n+f.equipmentM2,0),
 candidateRooms:p.reduce((n,f)=>n+f.rooms.filter(r=>r.use!=='equipment').length,0),actualPersons:null,actualEquipment:null,actualStaff:null,actualOperatingCapacity:null});
function specialize(record,lot){
 const classification=classifyVerifiedSpecialization(record,lot);
 if(!classification)return null;
 const key=classification.key,plan=createExplicitProgrammeFloorPlan(record,{key,specs:specializedProgrammes[key],logisticsCorridor:logistics(key)});
 if(!plan)throw Error('specialized template invalid '+record.id);
 const selected=plan.existingEnvelopeGeometryFits?plan.existingPlateFloorPlans:plan.unplacedAlternative?.levelPlans;
 return {id:record.id,classification,baseProgramme:programmeFor(record),plan,
   sourceFootprintRectWorld:record.footprintRectWorld,sourceTileKey:record.tileKey??null,originalDoorWorld:record.originalDoorWorld,sourceDistrictId:record.district,
   selectedCapacityScenario:selected?totals(selected):null,usesOriginalFootprint:plan.existingEnvelopeGeometryFits===true,
   realOccupationVerified:false,actualOperatingCapacity:null};
}
function readSupplementalRecord(map,q){
 const tile=map.at(q.i*width+300,originY(q.j)+200),lot=tile?.lots?.find(l=>l.plotId===q.id),door=tile?.stops?.[q.id];
 const r=measureNonresidential(lot);
 if(!r||!Array.isArray(door)||!door.slice(0,2).every(Number.isFinite))return null;
 const district=districtAtKm(project(tile.x+lot.u,tile.y+lot.v-lot.footprint/2));
 return {lot,record:{...r,district,footprintRectWorld:[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],
   originalFacing:lot.facing,originalDoorWorld:door.slice(0,2),doorMapped:true,tileKey:tile.key,i:q.i,j:q.j}};
}
export function generateSpecializedDistrictPlans(map,survey){
 if(survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.districts.length!==296)throw Error('wrong survey');
 const districts=survey.districts.map(d=>{
  const specialized=[],fallback=[];
  for(const record of d.buildings){
   const tile=map.at(record.i*width+300,originY(record.j)+200),lot=tile?.lots?.find(l=>l.plotId===record.id);
   const p=specialize(record,lot);
   if(!p){fallback.push({id:record.id,baseProgramme:programmeFor(record),reason:'no-independent-specific-source'});continue;}
   specialized.push(p);
  }
  return {districtId:d.district,cityId:d.city,sampledBuildings:d.buildings.length,specialized,fallback,supplementalSpecialized:[],actualOperatingCapacity:null};
 });
 // Exact extra catalogs not in the baseline atlas samples. Keep them
 // separately counted; do not silently change legacy sample denominators.
 const baselineIds=new Set(survey.districts.flatMap(d=>d.buildings.map(b=>b.id))),unmatchedSupplemental=[];
 const supplemental=Array.from({length:63},(_,city)=>post(city,2));
 const mall=blockCoords(Math.floor(Number(sunnyMallId.slice(5))/4));
 if(mall)supplemental.push({...mall,id:sunnyMallId});
 for(const q of supplemental){
  if(baselineIds.has(q.id))continue;
  const found=readSupplementalRecord(map,q);
  const p=found&&specialize(found.record,found.lot),d=found&&districts.find(d=>d.districtId===found.record.district);
  if(!p||!d){unmatchedSupplemental.push({id:q.id,reason:'specialized-source-map-unverified'});continue}
  d.supplementalSpecialized.push(p);
 }
 // Legacy core supermarket is an original interaction object, not one of the
 // sampled lot envelopes. Never turn its collision rectangle into floor area.
 const core=map.at(coreX+640,coreY+200),shop=streetStops.shop,legacies=[];
 if(core?.key===0&&Array.isArray(shop)&&shop.slice(0,2).every(Number.isFinite)){
  const districtId=districtAtKm(project(...shop.slice(0,2)));
  const record={id:'shop',use:'retail',originalDoorWorld:shop.slice(0,2),doorMapped:true,mappedLevels:null};
  const plan=createExplicitProgrammeFloorPlan(record,{key:'supermarket',specs:specializedProgrammes.supermarket});
  legacies.push({id:'shop',districtId,classification:{key:'supermarket',source:'original-core-streetStops.shop'},originalMarkerWorld:shop.slice(0,2),physicalFootprintM2:null,collisionBoxIsNotFootprint:true,plan,actualOperatingCapacity:null});
 }
 return {scope:'additive-specialized-candidate-programmes-v1',districts,legacyInteractionObjects:legacies,unmatchedSupplemental,
  unresolvedSpecificKinds:['kindergarten-independent-mapped-identifier-not-verified','vocational-school-independent-mapped-identifier-not-verified'],
  activationEligible:false};
}

// Area/room *scenario* totals per type and district; mapped core interactions
// and supplemental registry reads remain distinguishable from baseline.
export function summarizeSpecializedDistrictPlans(result){
 if(result?.scope!=='additive-specialized-candidate-programmes-v1'||result.activationEligible!==false||result.districts.length!==296)throw Error('wrong specialization scope');
 const keys=Object.keys(specializedProgrammes),count=(row,field)=>row[field]??0;
 const rows=result.districts.map(d=>{
  const programmes={};
  for(const key of keys){
   const base=d.specialized.filter(p=>p.classification.key===key),extra=d.supplementalSpecialized.filter(p=>p.classification.key===key),all=[...base,...extra];
   if(!all.length)continue;
   const a=all.map(p=>p.selectedCapacityScenario);
   if(all.some(p=>p.actualOperatingCapacity!==null||p.realOccupationVerified!==false||p.plan.constructionEligible!==false))throw Error('formal capacity not permitted');
   const sum=k=>a.every(Boolean)?a.reduce((n,p)=>n+count(p,k),0):null;
   programmes[key]={baselineSourceBuildings:base.length,supplementalSourceBuildings:extra.length,
     existingEnvelopeCandidateFits:all.filter(p=>p.usesOriginalFootprint).length,
     unplacedCandidatePlans:all.filter(p=>!!p.plan.unplacedAlternative).length,
     candidateGrossM2:sum('candidateGrossM2'),candidateFunctionalM2:sum('candidateFunctionalM2'),
     candidateCirculationAndReserveM2:sum('candidateCirculationAndReserveM2'),candidateEquipmentAreaM2:sum('candidateEquipmentAreaM2'),candidateRooms:sum('candidateRooms'),
     actualStaff:null,actualEquipment:null,actualOperatingCapacity:null};
  }
  return {districtId:d.districtId,cityId:d.cityId,baselineSampledBuildings:d.sampledBuildings,
   specializedBaselineBuildings:d.specialized.length,genericFallbackBuildings:d.fallback.length,supplementalSpecializedBuildings:d.supplementalSpecialized.length,programmes,actualOperatingCapacity:null};
 });
 return {scope:'specialized-programme-district-summary-v1',districts:rows,legacyInteractionObjects:result.legacyInteractionObjects.map(o=>({id:o.id,districtId:o.districtId,classification:o.classification,physicalFootprintM2:null,actualOperatingCapacity:null})),
  unresolvedSpecificKinds:result.unresolvedSpecificKinds,activationEligible:false};
}
