// England Appendix D floor-space factors are a design/risk-screen reference,
// not Xile legal occupancy, customer throughput, staffing or fire approval.
import {createHash} from 'node:crypto';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
import {validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),hash=x=>sha(JSON.stringify(x)),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),close=(a,b)=>Math.abs(a-b)<1e-6;
const PDF='5724190158131e0fa5fb8e732fb4190317f4160cf494fb19f0321719bf7e1d22';
export const fireAreaReference=()=>({source:'England Approved Document B volume 2 (2019 edition incorporating 2020/2022, collated 2025/2026/2029 amendments)',officialPublicationUrl:'https://www.gov.uk/government/publications/fire-safety-approved-document-b',documentUrl:'https://assets.publishing.service.gov.uk/media/67d022edf5520788b54eeeda/Approved_Document_B_volume_2_-_Buildings_other_than_dwellings_2019_edition_incorporating_2020_and_2022_amendments_collated_with_2025_2026_and_2029_amendments.pdf',pdfSha256:PDF,pdfPages:248,checkedPdfPages:[206,207,208],location:'Appendix D, D1–D2 and Table D1, printed pp194–195, items 7, 8, 14; notes 6/7',ordinaryShopSalesM2PerPerson:2,factoryProductionM2PerPerson:5,storageWarehouseM2PerPerson:30,bulkyGoodsOutsideCoveredComplexM2PerPerson:7,referenceOnly:true,notLocalFireCodeOrOccupancyApproval:true,areaExclusionEvidenceRequired:true});
export function verifyFireAreaReferencePdf(pdf,tableText){
 if(!Buffer.isBuffer(pdf)||sha(pdf)!==PDF||typeof tableText!=='string')return null;
 if(!/D1 The number of occupants/.test(tableText)||!/D2 Counters and display units should be included/.test(tableText)||!/7\. Shop sales area[^\n]*\n\s*2\.0/.test(tableText)||!/8\. Art gallery, dormitory, factory production area, museum or workshop\s+5\.0/.test(tableText)||!/14\. Storage and warehousing\s+30\.0/.test(tableText)||!/10\. Shop sales area\(7\)\s+7\.0/.test(tableText))return null;
 const r=fireAreaReference();return {...r,referenceDigest:hash(r)};
}
const selected=p=>p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative?.levelPlans;
const types={
 'multi-tenant-shopping-centre':{'tenant-sales-A':['ordinary-shop-sales',2,7],'tenant-sales-B':['ordinary-shop-sales',2,7]},
 'manufacturing-workshop':{production:['factory-production',5,8],warehouse:['storage-warehousing',30,14]},
 'freight-logistics-terminal':{stock:['storage-warehousing',30,14]}
};
function inspect(p,reference){
 const floors=selected(p),classes=types[p.programme];if(!floors?.length||floors.some(f=>!validateFloorGeometry(f)))return null;
 const rooms=[],unresolvedUses=[];
 for(const f of floors)for(const r of f.rooms.filter(x=>x.use!=='equipment')){
  const m=classes[r.use];
  if(!m){unresolvedUses.push(r.use);continue}
  const [classification,m2PerPerson,tableItem]=m;
  if(!close(r.areaM2,r.rect.w*r.rect.h))throw Error('candidate area disagreement');
  rooms.push({sourceCandidateRoomId:r.candidateRoomId,level:f.level,sourceUse:r.use,candidateFunctionalRect:r.rect,candidateFunctionalAreaM2:r.areaM2,referenceClassification:classification,tableItem,referenceM2PerPerson:m2PerPerson,referenceAreaOnlyPersons:r.areaM2/m2PerPerson,assumesEntireCandidateFunctionalRectangle:true,actualFixedStructureExcludedAreaM2:null,actualExitWidth:null,actualEgressPathCapacity:null,actualFireCompartmentCompliance:null,actualOccupancy:null,actualOperatingCapacity:null});
 }
 if(!rooms.length)return null;
 return {sourceBuildingId:p.id,sourceProgramme:p.programme,sourcePlacement:p.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',sourceClassification:p.classification,referenceDigest:reference.referenceDigest,rooms,unresolvedUses:[...new Set(unresolvedUses)].sort(),referenceAreaOnlyNotWholeBuildingOccupancy:true,actualLegalFireCompliance:null,actualOccupancy:null,actualEmployment:null,actualStorageCapacity:null,actualCustomerCapacity:null,formalWriteAuthorized:false};
}
export async function buildFireAreaReferenceScreen({manifestJson,expectedManifestDigest,reference,readArchive,writeDistrict}={}){
 const {referenceDigest,...r}=reference??{};
 if(!hex(referenceDigest)||hash(r)!==referenceDigest||hash(fireAreaReference())!==referenceDigest||typeof manifestJson!=='string'||sha(manifestJson)!==expectedManifestDigest||typeof readArchive!=='function')throw Error('reference and source pins required');
 const m=JSON.parse(manifestJson);if(m.archiveKind!=='specialized-additive'||m.completeNationalScope!==true||m.districts?.length!==296||new Set(m.districts.map(d=>d.districtId)).size!==296)throw Error('national specialized scope required');
 const districts=[];
 for(const ref of m.districts){
  const d=readDistrictArchive(await readArchive({districtId:ref.districtId,digest:ref.digest}),ref.digest);
  if(!d||d.districtId!==ref.districtId||d.mapRevision!==m.mapRevision||d.plans.length!==ref.buildingCount+(ref.legacyInteractionCount??0))throw Error('source district pin invalid');
  const rows=d.plans.filter(p=>types[p.programme]&&p.sourceKind!=='legacy-interaction-box-only').map(p=>inspect(p,reference));
  if(rows.some(x=>!x))throw Error('missing explicit named room evidence');
  const core={scope:'candidate-fire-area-reference-district-v1',districtId:d.districtId,cityId:d.cityId,sourceRevision:m.mapRevision,sourceDistrictDigest:ref.digest,referenceDigest,rows,legacyInteractionExcluded:d.plans.filter(p=>p.sourceKind==='legacy-interaction-box-only').length,actualOccupancy:null,actualLegalFireCompliance:null,formalWriteAuthorized:false};
  const digest=hash(core);await writeDistrict?.({...core,digest});
  districts.push({districtId:d.districtId,cityId:d.cityId,sourceDistrictDigest:ref.digest,digest,sourceFacilities:rows.length,sourceRooms:rows.reduce((n,p)=>n+p.rooms.length,0),actualOccupancy:null});
 }
 const core={scope:'candidate-fire-area-reference-national-index-v1',revision:m.mapRevision,sourceArchiveManifestDigest:expectedManifestDigest,reference,districts,actualOccupancy:null,actualLegalFireCompliance:null,formalWriteAuthorized:false};
 return {...core,digest:hash(core)};
}
export function readFireAreaReferenceDistrict({manifest,expectedManifestDigest,districtId,json}={}){
 const {digest,...m}=manifest??{};
 if(!hex(digest)||digest!==expectedManifestDigest||hash(m)!==digest||m.scope!=='candidate-fire-area-reference-national-index-v1'||m.formalWriteAuthorized!==false||m.actualOccupancy!==null||m.actualLegalFireCompliance!==null||m.districts?.length!==296)return null;
 const ref=m.districts.find(r=>r.districtId===districtId);
 try{
  const {digest:dd,...d}=JSON.parse(json);
  if(!ref||hash(d)!==dd||ref.digest!==dd||d.districtId!==districtId||d.sourceDistrictDigest!==ref.sourceDistrictDigest||d.sourceRevision!==m.revision||d.referenceDigest!==m.reference.referenceDigest||d.actualOccupancy!==null||d.actualLegalFireCompliance!==null||d.formalWriteAuthorized!==false||d.rows.length!==ref.sourceFacilities)return null;
  return {...d,digest:dd};
 }catch{return null}
}
