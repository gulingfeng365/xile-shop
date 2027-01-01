// Public design-reference calibration, not local legal requirements. Preserve
// all existing candidate IDs, source geometry and original E policies. New
// reference alternatives are mutually exclusive and remain unplaced.
import {createHash} from 'node:crypto';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
import {createExplicitProgrammeFloorPlan,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
import {specializedProgrammes} from './xl-map-02-d-specialized-programmes.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const eps=1e-6,close=(a,b)=>Math.abs(a-b)<eps,area=r=>r.w*r.h,sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const BOX=(x,y,w,h)=>({x,y,w,h});
export const referenceCatalog=()=>({
 hbnAdultWard:{publisher:'Department of Health / NHS England',title:'Health Building Note 04-01: Adult in-patient facilities',year:2009,documentUrl:'https://www.england.nhs.uk/wp-content/uploads/2021/05/HBN_04-01_Final.pdf',officialPublicationUrl:'https://www.england.nhs.uk/publication/adult-in-patient-facilities-planning-and-design-hbn-04-01/',location:'Section 3, tables on printed pages 3–4; sections 4.28 and 5.6, adult wards',singleBedroomWithSupportM2:19,singleEnsuiteShowerM2:4.5,singleSuiteM2:23.5,fourBedRoomM2:64,fourBedAssistedShowerM2:6.5,fourBedSeparateWcM2:2,fourBedSuiteM2:72.5,referenceOnly:true},
 bb103:{publisher:'Department for Education (England)',title:'Building Bulletin 103: Area guidelines for mainstream schools',year:2014,documentUrl:'https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf',officialPublicationUrl:'https://www.gov.uk/government/publications/area-guidelines-and-net-capacity/notes-on-area-guidelines-for-mainstream-schools-bb103',location:'Part A p6 gross/net definitions; figures 7 and 10, pp14–17; figure 11 p18, SCI05/SCI11 and p19 science preparation',primaryStandardClassroomRangeM2:[55,62],primaryExtensiveClassroomRangeM2:[62,69],secondaryGeneralClassroomM2:55,secondaryExtensiveClassroomM2:62,roomReferencePupils:30,generalScienceLabM2:83,specialistScienceLabM2:90,primaryGrossToNetRange:[1.42,1.45],secondaryGrossToNetRange:[1.40,1.45],referenceOnly:true}
});
const selected=p=>p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative?.levelPlans;
const inside=(r,b)=>r.x>=b.x-eps&&r.y>=b.y-eps&&r.x+r.w<=b.x+b.w+eps&&r.y+r.h<=b.y+b.h+eps;
const overlap=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>eps&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>eps;
// Area-only bathroom reserve on the far side of a true archived room. A
// candidate internal opening is a geometric route, not installed plumbing,
// accessible turning diameter, certified healthcare corridor or a bed.
export function createSingleBedSuiteReference(room){
 const r=room?.rect,d=room?.door;
 if(room?.use!=='patient-room'||!r||!d||!close(area(r),room.areaM2)||room.areaM2<23.5||!close(d.x,r.x)&&!close(d.x,r.x+r.w))return null;
 const left=close(d.x,r.x),bedW=19/r.h,serviceW=r.w-bedW,bathH=4.5/serviceW,extraH=r.h-bathH;
 // 1.5 m is explicitly a game design screen, not a purported HBN minimum.
 if(Math.min(bedW,r.h,serviceW,bathH,extraH)<1.5)return null;
 const bed=BOX(left?r.x:r.x+serviceW,r.y,bedW,r.h),bath=BOX(left?r.x+bedW:r.x,r.y,serviceW,bathH),reserve=BOX(bath.x,r.y+bathH,serviceW,extraH);
 const boxes=[bed,bath,reserve];
 if(boxes.some(b=>!inside(b,r))||boxes.some((a,i)=>boxes.slice(i+1).some(b=>overlap(a,b)))||!close(sum(boxes,area),area(r)))return null;
 const wallX=left?bath.x:bath.x+bath.w,doorY=bath.y+bath.h/2,bedCenter=[bed.x+bed.w/2,d.y];
 const route=[[d.x,d.y],bedCenter,[bedCenter[0],doorY],[wallX,doorY],[bath.x+bath.w/2,doorY]];
 if(!route.every(p=>p[0]>=r.x-eps&&p[0]<=r.x+r.w+eps&&p[1]>=r.y-eps&&p[1]<=r.y+r.h+eps))return null;
 const core={scope:'single-bed-suite-reference-overlay-v1',sourceCandidateRoomId:room.candidateRoomId,sourceRoomRect:r,sourceDoor:d,reference:'hbnAdultWard',referenceBedRoomM2:19,referenceEnsuiteReserveM2:4.5,unallocatedM2:area(reserve),parts:[{use:'single-bedroom-support-reference',rect:bed},{use:'ensuite-shower-reserve-reference',rect:bath},{use:'unallocated-reserve',rect:reserve}],candidateInternalOpening:{x:wallX,y:doorY,widthM:.9},localRoute:route,referenceSinglePlaces:1,areaConserved:true,actualBedEquipment:null,actualPlumbing:null,actualAccessibleSanitaryClearances:null,actualClinicalCompliance:null,actualStaff:null,actualOperatingCapacity:null,constructionEligible:false,formalWriteAuthorized:false};
 return {...core,digest:hash(core)};
}
function calibrateHospital(p){
 const floors=selected(p),rooms=floors.flatMap(f=>f.rooms.filter(r=>r.use==='patient-room')),suites=rooms.map(createSingleBedSuiteReference);
 return {sourceBuildingId:p.id,sourceProgramme:p.programme,sourcePlacement:p.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',sourceCandidateRooms:rooms.length,sourceRoomAreaM2:sum(rooms,r=>r.areaM2),referenceSuites:suites.filter(Boolean),unresolvedRoomCount:suites.filter(x=>!x).length,referenceFourBedSuiteFitsSourceRoomCount:rooms.filter(r=>r.areaM2>=72.5).length,threeBedAreaPolicyIsComparableToHbn:false,sourceWardTypeVerified:false,missingEvidence:['actual-beds-and-clinical-equipment','sanitary-plumbing-and-accessibility','ventilation-isolation-and-evacuation','staffing-and-ward-support-completeness'],referenceAlternativeMutuallyExclusive:true,actualOperatingCapacity:null,formalWriteAuthorized:false};
}
function calibrateSchool(p){
 const floors=selected(p),rooms=floors.flatMap(f=>f.rooms),classrooms=rooms.filter(r=>r.use==='classroom'),generalLab=rooms.find(r=>r.use==='general-science-lab'),specialLab=rooms.find(r=>r.use==='science-lab');
 const reference=referenceCatalog().bb103,primary=p.programme==='primary-school';
 // Classroom area match is not curriculum evidence; room programmes omit
 // full dining/PE, central science prep, kitchens/storage and fire reviews.
 const common={sourceBuildingId:p.id,sourceProgramme:p.programme,sourcePlacement:p.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',classroomCount:classrooms.length,classroomAreaM2:sum(classrooms,r=>r.areaM2),classroomsWithinAreaReference:classrooms.filter(r=>primary?r.areaM2>=55&&r.areaM2<=69:r.areaM2===55||r.areaM2===62).length,classroomReferencePupilsPerRoom:30,sourceGrossM2:sum(floors,f=>f.grossM2),sourceCandidateFunctionalM2:sum(floors,f=>f.roomM2),grossToNetReference:primary?reference.primaryGrossToNetRange:reference.secondaryGrossToNetRange,sourceNetAreaDefinitionMatchesReference:false,completeSchoolGrossNetComparison:null,actualOperatingCapacity:null,formalWriteAuthorized:false,missingEvidence:['actual-pupil-and-curriculum-programme','central-preparation-equipment-and-sanitary-space','whole-school-halls-dining-PE-kitchen-storage','fire-accessibility-staffing-and-legal-rights']};
 if(generalLab){
  const sourceSpecs=specializedProgrammes[p.programme],specs=structuredClone(sourceSpecs),old=generalLab.areaM2;
  for(const f of specs)for(const r of f.spaces)if(r.use==='general-science-lab'){f.grossM2+=reference.generalScienceLabM2-r.areaM2;r.areaM2=reference.generalScienceLabM2;r.basis='published-example-not-local-standard';r.reference=reference.documentUrl}
  const alt=createExplicitProgrammeFloorPlan({id:'xl-cand-reference:'+p.id+':science-lab',doorMapped:false},{key:'lower-secondary-school-reference-lab',specs});
  const alternative=alt?.unplacedAlternative,lab=alternative?.levelPlans.flatMap(f=>f.rooms).find(r=>r.use==='general-science-lab');
  if(!alternative||!lab||lab.areaM2!==83||alternative.levelPlans.some(f=>!validateFloorGeometry(f))||!close(sum(alternative.levelPlans,f=>f.roomM2)-common.sourceCandidateFunctionalM2,83-old)||!close(sum(alternative.levelPlans,f=>f.equipmentM2),sum(floors,f=>f.equipmentM2)))return {...common,generalLabReferenceM2:83,sourceGeneralLabM2:old,referenceAlternative:null,referenceAlternativeUnresolved:true};
  return {...common,generalLabReferenceM2:83,sourceGeneralLabM2:old,additionalGeneralLabM2:83-old,referenceAlternative:{id:alt.id,placement:null,levelPlans:alternative.levelPlans,candidateGrossM2:sum(alternative.levelPlans,f=>f.grossM2),candidateFunctionalM2:sum(alternative.levelPlans,f=>f.roomM2),candidateEquipmentM2:sum(alternative.levelPlans,f=>f.equipmentM2),actualOperatingCapacity:null,constructionEligible:false},referenceAlternativeMutuallyExclusive:true};
 }
 return {...common,specialistLabAreaExampleM2:specialLab?90:null,sourceUnspecifiedScienceLabM2:specialLab?.areaM2??null,specialistUseVerified:false};
}
export async function buildReferenceCalibration({manifestJson,expectedManifestDigest,readArchive,writeDistrict}={}){
 if(typeof manifestJson!=='string'||!hex(expectedManifestDigest)||sha(manifestJson)!==expectedManifestDigest||typeof readArchive!=='function')throw Error('D specialized owner manifest pin missing');
 const m=JSON.parse(manifestJson);
 if(m.archiveKind!=='specialized-additive'||m.completeNationalScope!==true||m.districts?.length!==296||new Set(m.districts.map(r=>r.districtId)).size!==296)throw Error('national specialized scope required');
 const refs=referenceCatalog(),referenceDigest=hash(refs),districts=[];
 for(const r of m.districts){
  const d=readDistrictArchive(await readArchive({districtId:r.districtId,digest:r.digest}),r.digest);
  if(!d||d.districtId!==r.districtId||d.mapRevision!==m.mapRevision||d.plans.length!==r.buildingCount+(r.legacyInteractionCount??0))throw Error('D district archive pin mismatch');
  const hospital=[],school=[];
  for(const p of d.plans){
   if(p.programme==='hospital-outpatient-and-ward'&&p.sourceKind!=='legacy-interaction-box-only'&&selected(p)?.length)hospital.push(calibrateHospital(p));
   if(['primary-school','lower-secondary-school','upper-secondary-school'].includes(p.programme)&&selected(p)?.length)school.push(calibrateSchool(p));
  }
  const core={scope:'reference-calibration-district-v1',districtId:d.districtId,cityId:d.cityId,sourceDistrictDigest:r.digest,sourceRevision:m.mapRevision,referenceDigest,hospital,school,actualOperatingCapacity:null,formalWriteAuthorized:false};
  const digest=hash(core);await writeDistrict?.({...core,digest});
  districts.push({districtId:d.districtId,cityId:d.cityId,sourceDistrictDigest:r.digest,digest,hospitalSourceFacilities:hospital.length,hospitalSourceRooms:sum(hospital,x=>x.sourceCandidateRooms),singleSuiteAlternatives:sum(hospital,x=>x.referenceSuites.length),schoolSourceFacilities:school.length,schoolClassrooms:sum(school,x=>x.classroomCount),schoolClassroomsWithinAreaReference:sum(school,x=>x.classroomsWithinAreaReference),labSourceFacilities:school.filter(x=>x.sourceGeneralLabM2!==undefined).length,labAlternatives:school.filter(x=>x.referenceAlternative).length,actualOperatingCapacity:null});
 }
 const core={scope:'reference-calibration-national-index-v1',sourceRevision:m.mapRevision,sourceArchiveManifestDigest:expectedManifestDigest,referenceDigest,references:refs,districts,actualOperatingCapacity:null,formalWriteAuthorized:false};
 return {...core,digest:hash(core)};
}
// Portable district readback. The consumer pins the exact nationally
// exported index and obtains one district, not all candidate room data.
export function readReferenceCalibrationDistrict({manifest,expectedManifestDigest,districtId,json}={}){
 const {digest,...m}=manifest??{};
 if(!hex(digest)||digest!==expectedManifestDigest||hash(m)!==digest||m.scope!=='reference-calibration-national-index-v1'||m.formalWriteAuthorized!==false||m.actualOperatingCapacity!==null||m.districts?.length!==296||hash(m.references)!==m.referenceDigest)return null;
 const ref=m.districts.find(r=>r.districtId===districtId);
 try{
  const {digest:dd,...d}=JSON.parse(json);
  if(!ref||dd!==ref.digest||hash(d)!==dd||d.districtId!==districtId||d.sourceRevision!==m.sourceRevision||d.sourceDistrictDigest!==ref.sourceDistrictDigest||d.referenceDigest!==m.referenceDigest||d.actualOperatingCapacity!==null||d.formalWriteAuthorized!==false||d.hospital.length!==ref.hospitalSourceFacilities||d.school.length!==ref.schoolSourceFacilities)return null;
  for(const h of d.hospital)for(const s of h.referenceSuites){const {digest,...body}=s;if(hash(body)!==digest||s.actualOperatingCapacity!==null||s.actualClinicalCompliance!==null||s.constructionEligible!==false)return null}
  for(const s of d.school)if(s.referenceAlternative&&(s.referenceAlternative.placement!==null||s.referenceAlternative.actualOperatingCapacity!==null||s.referenceAlternative.levelPlans.some(f=>!validateFloorGeometry(f))))return null;
  return {...d,digest:dd};
 }catch{return null}
}
export function renderSingleSuiteReferenceSvg(s){
 const {digest,...core}=s??{};if(!hex(digest)||hash(core)!==digest||!s.areaConserved||s.actualClinicalCompliance!==null)return null;
 const b=s.sourceRoomRect,colors=['#d6e7ef','#f2d6c5','#eee'],rect=(r,i)=>'<rect x="'+r.x+'" y="'+r.y+'" width="'+r.w+'" height="'+r.h+'" fill="'+colors[i]+'" stroke="#24384c" stroke-width=".04"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Unplaced reference-only single-bed suite, clinical compliance unknown" viewBox="'+(b.x-.25)+' '+(b.y-.65)+' '+(b.w+.5)+' '+(b.h+.95)+'" style="width:100%;height:auto"><title>REFERENCE ONLY · not a hospital capacity approval</title>'+s.parts.map((p,i)=>rect(p.rect,i)).join('')+'<polyline points="'+s.localRoute.map(p=>p.join(',')).join(' ')+'" stroke="#43705a" fill="none" stroke-width=".06"/><text x="'+b.x+'" y="'+(b.y-.25)+'" font-size=".23">REFERENCE ONLY — one bed concept, no approval</text></svg>';
}
