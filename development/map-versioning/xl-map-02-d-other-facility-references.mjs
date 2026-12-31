// Distinct nonresidential usages not covered by the 22/195 prior cohorts.
// An authored exact map slot is evidence of a source envelope, not proof
// that an enterprise, hotel room or postal service actually operates.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {address} from '../../site/city2d-jobs.js';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
import {createExplicitProgrammeFloorPlan,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const s=(use,areaM2)=>({use,areaM2,basis:'game-planning-assumption-not-local-standard',reference:null});
const f=(level,spaces,commonM2,equipmentM2)=>({level,spaces,commonM2,equipmentM2,grossM2:spaces.reduce((n,x)=>n+x.areaM2,0)+commonM2+equipmentM2});
const programmes={
 'postal-public-and-parcel-reference':[f(1,[s('public-reception',24),s('public-service-counter',32),s('parcel-intake',30),s('sorting-room',50),s('secure-storage-reserve',28),s('accessible-sanitary-reserve',12)],60,20),f(2,[s('administration',40),s('staff-support',22),s('records',24)],35,12)],
 'lodging-labelled-frontage-reference':[f(1,[s('guest-reception',25),s('guest-waiting',24),s('housekeeping-storage',30),s('laundry-reserve',24),s('staff-support',16),s('accessible-sanitary-reserve',12)],52,18),f(2,[s('single-guest-suite-reference',18),s('single-guest-suite-reference',18),s('double-guest-suite-reference',23),s('double-guest-suite-reference',23),s('housekeeping-reserve',12)],45,14)],
 'karaoke-entertainment-reference':[f(1,[s('public-reception',25),s('private-entertainment-room',24),s('private-entertainment-room',24),s('private-entertainment-room',36),s('staff-support',20),s('sanitary-reserve',18)],60,20)],
 'cultural-exhibition-reference':[f(1,[s('public-reception',32),s('exhibition-gallery',120),s('exhibition-gallery',90),s('collection-preparation-reserve',40),s('staff-support',25),s('sanitary-reserve',18)],90,35)],
 'sports-training-hall-reference':[f(1,[s('indoor-training-hall-reference',288),s('participant-changing',50),s('equipment-storage',36),s('public-reception',25),s('sanitary-reserve',24)],100,40)],
 'religious-assembly-reference':[f(1,[s('assembly-space-reference',160),s('quiet-room',30),s('public-reception',20),s('support-storage',24),s('sanitary-reserve',18)],70,20)],
 'energy-utility-public-office-reference':[f(1,[s('public-service-desk',32),s('administrative-workroom',60),s('operations-room-reserve',45),s('equipment-space-reserve',80),s('staff-support',24)],70,35)],
 'water-utility-public-office-reference':[f(1,[s('public-service-desk',32),s('administrative-workroom',55),s('operations-room-reserve',45),s('equipment-space-reserve',75),s('staff-support',24)],70,35)],
 'vehicle-sales-service-reference':[f(1,[s('customer-reception',36),s('vehicle-display-reserve',120),s('vehicle-service-bay-reserve',80),s('parts-storage-reserve',50),s('staff-support',24),s('sanitary-reserve',16)],95,45)]
};
const boundKeys=['postal-public-and-parcel-reference','lodging-labelled-frontage-reference'];
const unboundKeys=Object.keys(programmes).filter(k=>!boundKeys.includes(k));
const logistics=new Set(['postal-public-and-parcel-reference','vehicle-sales-service-reference']);
const auth={actualOperatingCapacity:null,actualUse:null,actualLandRights:null,actualEquipment:null,actualStaff:null,actualVehicleAccess:null,actualNewEntranceAccess:null,constructionEligible:false,formalWriteAuthorized:false};
function entranceReference(plan){
 const floors=plan.existingEnvelopeGeometryFits?plan.existingPlateFloorPlans:plan.unplacedAlternative?.levelPlans;
 const first=floors?.[0];if(!first||!validateFloorGeometry(first))return null;
 // Rear opening reserve belongs only to an unplaced local alternative;
 // never add a world door or assert a cargo/vehicle route on the source plot.
 const rear=plan.existingEnvelopeGeometryFits?null:{localPointM:[first.entry.x,first.depthM],purpose:'service-opening-review-reserve',newOriginalMapDoorId:null,actualOpeningVerified:false,actualVehicleAccess:null};
 return {publicSourceDoorId:plan.originalDoorId,localPublicCandidateEntryM:[first.entry.x,0],localServiceOpeningReference:rear,actualPublicEntryPermission:null,actualExternalServiceRoute:null};
}
function boundSource(world,baseRegion,city,record,tile,lot,programme,evidence){
 if(!lot||lot.site||typeof lot.plotId!=='string'||lot.use!==record.use||lot.plotId!==record.id||!tile.stops?.[lot.plotId])throw Error('original authored facility slot missing');
 const rect=[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],marker=tile.stops[lot.plotId].slice(0,2),district=districtAtKm(project(rect[0]+rect[2]/2,rect[1]+rect[3]/2));
 if(!district||rect.some(v=>!Number.isFinite(v))||marker.some(v=>!Number.isFinite(v)))throw Error('original source geometry missing');
 const plan=createExplicitProgrammeFloorPlan({id:lot.plotId,doorMapped:true,mappedLevels:lot.levels??null,footprintRectWorld:rect,originalFacing:lot.facing,originalDoorWorld:marker},{key:programme,specs:programmes[programme],logisticsCorridor:logistics.has(programme)});
 if(!plan||!entranceReference(plan)||[...plan.existingPlateFloorPlans,...plan.unplacedAlternative?.levelPlans??[]].some(f=>!validateFloorGeometry(f)))throw Error('reference plan missing');
 return {id:lot.plotId,districtId:district,sourceTileKey:tile.key,sourceFootprintRectWorld:rect,sourceFootprintM2:rect[2]*rect[3]/576,originalMarkerWorld:marker,originalFacing:lot.facing,originalMappedUse:lot.use,originalMappedLevels:lot.levels??null,sourceAuthoredSlot:evidence,programme,plan,entranceReference:entranceReference(plan),...auth};
}
export function collectOtherFacilitySources({map,baseRegion,coreCity}={}){
 if(!map||!baseRegion?.tiles||coreCity?.plots?.[5]?.plotId!=='plot-ginkgo-006')throw Error('original core authored source inputs required');
 const rows=[];
 // Explicit city2d-region authored landmark index 5, not a search by name.
 const baseTile=[...baseRegion.tiles.values()].find(t=>t.lots.some(l=>l.id===5&&l.plotId===coreCity.plots[5].plotId)),tile=baseTile&&map.at(baseTile.x+300,baseTile.y+200),lot=tile?.lots.find(l=>l.id===5&&l.plotId===coreCity.plots[5].plotId);
 if(!baseTile||!lot||tile.key!==baseTile.key||lot.name!=='石桥邮局'||!eq(lot,baseTile.lots.find(l=>l.id===5)))throw Error('authored postal landmark mismatch');
 rows.push(boundSource(map,baseRegion,0,{id:lot.plotId,use:'civic'},tile,lot,boundKeys[0],{source:'city2d-region authored landmark index 5',authoredPlotIndex:5,originalPlotId:lot.plotId,sourceName:lot.name,sourceLabelOnly:false,actualPostalOperationsVerified:false}));
 // Six explicitly authored adjacent retail slots in city2d-roam's city 2
 // centre blocks. A repeated display label is not an operator or hotel license.
 for(let n=0;n<6;n++){
  const fixed=address(2,n*2),t=map.at(fixed.i*width+300,originY(fixed.j)+200),l=t?.lots?.[3];
  if(!l||t.lots[0]?.plotId!==fixed.id||l.plotId!=='road-'+(t.key*4+3)||l.name!=='松林民宿'||l.use!=='retail')throw Error('authored lodging-adjacent slot mismatch '+n);
  rows.push(boundSource(map,baseRegion,2,{id:l.plotId,use:'retail'},t,l,boundKeys[1],{source:'city2d-roam city2 fixed-centre slot3 authored lodging-labelled retail frontage',anchorFixedWorksiteId:fixed.id,centerBlockIndex:n,slot:3,sourceName:l.name,sourceLabelOnly:true,actualAccommodationOperationsVerified:false}));
 }
 if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('duplicate authored source');
 return rows;
}
const templateRef=k=>({id:'reference-template:'+k,doorMapped:false});
export function createUnboundOtherFacilityTemplates(){
 return unboundKeys.map(k=>{
  const p=createExplicitProgrammeFloorPlan(templateRef(k),{key:k,specs:programmes[k],logisticsCorridor:logistics.has(k)});
  if(!p?.unplacedAlternative||p.unplacedAlternative.levelPlans.some(f=>!validateFloorGeometry(f)))throw Error('reference template geometry unavailable '+k);
  const core={scope:'unbound-other-facility-reference-template-v1',referenceTemplateId:p.id,programme:k,sourceBuildingId:null,sourceDistrictId:null,sourceFootprintRectWorld:null,sourceDoorWorld:null,ownerBinding:null,plan:p,entranceReference:entranceReference(p),placement:null,referenceOnly:true,...auth};
  return {...core,digest:h(core)};
 });
}
export function reviewUnboundOtherFacilityBinding(template,{sourceReceipt,verifySourceReceipt}={}){
 const {digest,...t}=template??{};
 if(!hex(digest)||h(t)!==digest||t.sourceBuildingId!==null||t.ownerBinding!==null||t.placement!==null)return null;
 const reject=reason=>({scope:'other-facility-template-binding-review-only-v1',templateDigest:digest,status:'blocked',reason,sourceBuildingId:null,placement:null,...auth});
 if(!sourceReceipt||typeof verifySourceReceipt!=='function'||verifySourceReceipt(sourceReceipt,template)!==true)return reject('exact-original-facility-owner-receipt-required');
 if(sourceReceipt.templateDigest!==digest||sourceReceipt.programme!==t.programme||sourceReceipt.originalFacilityTypeVerified!==true||!sourceReceipt.originalBuildingId||!Array.isArray(sourceReceipt.originalFootprintRectWorld)||!Array.isArray(sourceReceipt.originalDoorWorld)||!hex(sourceReceipt.sourceRevisionDigest)||sourceReceipt.actualLandRights!==null)return reject('source-identity-or-geometry-unverified');
 return {...reject('independent-legal-land-and-physical-approval-still-required'),status:'original-source-identity-reviewed-only',sourceBuildingId:sourceReceipt.originalBuildingId};
}
export async function buildOtherFacilityIndex({map,baseRegion,coreCity,revision,baseManifestJson,expectedBaseManifestDigest,readBaseArchive,writeDistrict}={}){
 if(typeof baseManifestJson!=='string'||sha(baseManifestJson)!==expectedBaseManifestDigest||typeof readBaseArchive!=='function')throw Error('existing baseline scope pin required');
 const bm=JSON.parse(baseManifestJson);if(bm.mapRevision!==revision||bm.districts?.length!==296||!bm.completeNationalScope)throw Error('existing national baseline mismatch');
 const rows=collectOtherFacilitySources({map,baseRegion,coreCity}),templates=createUnboundOtherFacilityTemplates(),districts=[];
 for(const d of territories.filter(t=>t.tier==='district')){
  const native=rows.filter(r=>r.districtId===d.id),baseRef=bm.districts.find(r=>r.districtId===d.id);if(!baseRef)throw Error('original district missing');
  if(native.length){
   const archive=readDistrictArchive(await readBaseArchive({districtId:d.id,digest:baseRef.digest}),baseRef.digest);
   if(!archive||archive.districtId!==d.id||archive.mapRevision!==revision)throw Error('existing baseline district invalid');
   for(const r of native){const prior=archive.plans.find(p=>p.id===r.id);if(prior&&!eq(prior.sourceFootprintRectWorld,r.sourceFootprintRectWorld))throw Error('original footprint changed');r.priorBaseCohort=prior?{sourcePlanId:prior.id,sourceProgramme:prior.programme,districtDigest:baseRef.digest,alreadyCountedInBase:true}:null;r.additiveSourceReferenceNotNewFacility=true}
  }
  const core={scope:'other-facility-reference-district-v1',districtId:d.id,cityId:d.parentId,revision,sourceRows:native,unboundTemplateReferences:templates.map(t=>({referenceTemplateId:t.referenceTemplateId,templateDigest:t.digest,sourceBuildingId:null})),actualFacilityCount:null,actualOperatingCapacity:null,formalWriteAuthorized:false};
  const digest=h(core);await writeDistrict?.({...core,digest});
  districts.push({districtId:d.id,cityId:d.parentId,digest,authoredSourceCount:native.length,alreadyBaseCount:native.filter(r=>r.priorBaseCohort).length,additionalOriginalSourceCount:native.filter(r=>!r.priorBaseCohort).length,actualFacilityCount:null,actualOperatingCapacity:null});
 }
 const core={scope:'other-facility-reference-national-index-v1',revision,baseManifestDigest:expectedBaseManifestDigest,districts,templates,sourceGapNotes:{karaoke:'no independent verified original entity',sports:'procedural venue/occupation labels not independent facility identity',culture:'procedural thematic labels not independent facility',religion:'no independent verified original entity',energy:'industry/work labels not power installation',water:'industry/work labels not water installation',vehicleSalesService:'city business quote panel and freight depot not vehicle dealership/service physical entity'},actualFacilityCount:null,actualOperatingCapacity:null,formalWriteAuthorized:false};
 return {...core,digest:h(core)};
}
export function readOtherFacilityDistrict({manifest,expectedManifestDigest,districtId,json}={}){
 const {digest,...m}=manifest??{};
 if(!hex(digest)||digest!==expectedManifestDigest||h(m)!==digest||m.scope!=='other-facility-reference-national-index-v1'||m.formalWriteAuthorized!==false||m.actualFacilityCount!==null||m.actualOperatingCapacity!==null||m.districts?.length!==296)return null;
 const ref=m.districts.find(d=>d.districtId===districtId);
 try{const {digest:dd,...d}=JSON.parse(json);
  if(!ref||ref.digest!==dd||h(d)!==dd||d.districtId!==districtId||d.revision!==m.revision||d.actualOperatingCapacity!==null||d.actualFacilityCount!==null||d.formalWriteAuthorized!==false||d.sourceRows.length!==ref.authoredSourceCount)return null;
  for(const r of d.sourceRows)if(r.districtId!==districtId||r.actualUse!==null||r.actualOperatingCapacity!==null||r.actualLandRights!==null||r.formalWriteAuthorized!==false||r.plan.originalDoorId!==r.id||[...r.plan.existingPlateFloorPlans,...r.plan.unplacedAlternative?.levelPlans??[]].some(f=>!validateFloorGeometry(f)))return null;
  return {...d,digest:dd};
 }catch{return null}
}
