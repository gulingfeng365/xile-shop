// Official signed-source static preflight only. No alternate game runtime,
// no formal map/rights write. Counts public geometry conflicts, not owners.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {overlaps} from '../../../site/city2d-rebuild-block.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {readArtifact} from './artifact.mjs';
import {surface} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {schoolCampusCandidate,schoolCandidatesInView} from './school-campus-native-candidate.mjs';

export const expectedSchoolSourcePin=Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,
 revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
// Same original exact public map source as the official pinned manifest.
// Verify raw Git blob bytes, not only a plausible polygon or matching name.
// Original source identity: c8fab364ad3578ce7b1b39015c719ab1da1a7d11.
const originalAdminBlobs=Object.freeze({
 'design/world/regions.json':'55c96853a7944d40389a8454f7865b5970b4b9a4',
 'design/world/administrative-boundaries.geojson':'76a6775e60b72685b492929bee2d100516d9d8c0',
 'design/world/spatial-index.json':'0fc2adaeddefc8eebac34b35ffbd1abc86b8e891',
 'site/city2d-rural-shard-index.js':'2b0d2b4a392ac406b65ce399e8a44816d5209e47'
});
const verifiedSurfaces=new WeakMap();
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))deepFreeze(v);Object.freeze(o);}return o;};
function verifyOriginalAdminBlobs(){
 for(const [path,expected] of Object.entries(originalAdminBlobs)){
  const bytes=readFileSync(new URL('../../../'+path,import.meta.url));
  const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(hash!==expected)throw Error('original administrative source blob mismatch '+path);
 }
 return Object.freeze({...originalAdminBlobs});
}
// Read the same signed source generation, bind every district's adminDigest
// before any geometric review; never accept a caller-provided polygon.
export function openVerifiedSchoolBoundaryContext(mapRoot){
 assert.ok(national&&metre===24,'CITY_NATIONAL=1 required');
 const sourceBlobs=verifyOriginalAdminBlobs();
 const artifact=readArtifact(mapRoot,expectedSchoolSourcePin),m=deepFreeze(artifact.manifest),{base}=nationalIndex();
 deepFreeze(artifact.pin);Object.freeze(artifact);
 verifyOriginalAdminBlobs();
 if(m.sourceRevision!==base.sourceRevision||m.sourceManifestDigest!==base.manifestDigest||
  m.sourceGeometryVersion!==base.sourceGeometryVersion||m.seams!==base.seams.length||
  m.districts.length!==296||base.shards.length!==296)throw Error('original national administrative index differs');
 const refs=new Map(m.districts.map(row=>[row.id,row])),boundaries=new Map(base.shards.map(row=>[row.districtId,row]));
 if(refs.size!==296||boundaries.size!==296)throw Error('duplicate or missing original district boundary');
 for(const [id,ref] of refs){
  const original=boundaries.get(id);
  if(!original||original.digest!==ref.adminDigest||original.payload.districtId!==id||
    original.payload.cityId!==ref.city||original.payload.stateId!==ref.state)
   throw Error('original signed district adminDigest differs '+id);
 }
 const cache=new Map();
 function districtFor(id){
  const ref=refs.get(id),original=boundaries.get(id);
  if(!ref||!original)throw Error('unknown exact signed district '+id);
  let result=cache.get(id);
  if(result)return result;
  const view=openDistrict(deepFreeze(artifact.district(id)),{seal:deepFreeze});
  const districtSurface=deepFreeze(surface(original.payload.boundary));
  verifiedSurfaces.set(districtSurface,{id,adminDigest:ref.adminDigest,view});
  result=Object.freeze({view,districtSurface,adminDigest:ref.adminDigest});
  cache.set(id,result);
  if(cache.size>2)cache.delete(cache.keys().next().value);
  return result;
 }
 return Object.freeze({artifact,districtFor,surfaceFor:id=>districtFor(id).districtSurface,
  administrativeEvidence:Object.freeze({sourceBlobs,sourceRevision:base.sourceRevision,
   sourceManifestDigest:base.manifestDigest,sourceGeometryVersion:base.sourceGeometryVersion,
   districtAdminDigestsVerified:refs.size})});
}

export function inspectSchoolCampusGeometry(view,candidate,districtSurface){
 const verified=verifiedSurfaces.get(districtSurface);
 if(!verified||verified.id!==candidate?.source?.district||view?.district!==verified.id)
  throw Error('exact signed school administrative boundary required');
 // Always inspect the authentic native view associated with the signed
 // boundary token, even when a caller supplies its own district view.
 view=verified.view;
 const retained=view.locate(candidate.source.buildingId);
 if(!retained||retained.district!==candidate.source.district||
  retained.rect.some((n,i)=>n!==candidate.source.footprint[i])||
  retained.point.some((n,i)=>n!==candidate.source.point[i]))throw Error('actual school source binding changed');
 // Binding the old door is insufficient: regenerate the complete canonical
 // geometry from the actual frozen signed lot, not caller-provided shapes,
 // routes or capacities. Keep the canonical result for the rest of review.
 const canonical=schoolCampusCandidate(retained);
 if(!canonical||JSON.stringify(canonical)!==JSON.stringify(candidate))
  throw Error('exact native school candidate differs from signed lot');
 candidate=canonical;
 const blocks=view.around(candidate.campus.worldEnvelopeProposal);
 const solids=[],roads=[],pedestrian=[],approaches=[],bays=[],station=[];
 for(const b of blocks){
  for(const l of b.lots){
   if(l.id!==retained.id)solids.push(l.rect);
   // Original school approach and every existing parking space remains
   // protected even where an adjacent candidate is physically unoccupied.
   approaches.push(l.approach);bays.push(...l.bays);
  }
  roads.push(...b.roads);pedestrian.push(...b.walks,...b.crossings,...b.aprons);
  station.push(...(b.stations??[]).map(s=>s.rect));
 }
 const groups={existingBuildings:solids,existingRoadStrips:roads,existingPedestrianStrips:pedestrian,
  existingApproaches:approaches,existingBays:bays,existingStationGeometry:station};
 const shapes=Object.entries(candidate.campus.spaces).filter(([k])=>k!=='main').map(([kind,r])=>{
   const rect=r.worldProposal,positiveHits=Object.fromEntries(Object.entries(groups).map(([key,values])=>[key,values.filter(q=>overlaps(rect,q)).length]));
   return {kind,insideOriginalDistrict:districtSurface.contains(rect),positiveHits};
 });
 const routes=candidate.campus.routes.map(q=>{
  const hits=Object.fromEntries(Object.entries(groups).map(([key,values])=>[key,values.filter(r=>q.worldProposal.some((p,i)=>i&&clip(r,q.worldProposal[i-1],p,8))).length]));
  return {kind:q.kind,positiveHits:hits,nativeRoadConnection:null};
 });
 const blocked=shapes.some(s=>!s.insideOriginalDistrict||Object.values(s.positiveHits).some(n=>n>0))||
  routes.some(r=>r.positiveHits.existingBuildings||r.positiveHits.existingRoadStrips||r.positiveHits.existingBays||r.positiveHits.existingStationGeometry);
 return {sourceId:retained.id,type:candidate.source.type,existingSeats:candidate.existingAcademicSeats,
  sourcePlacementUnchanged:true,sourceAdminDigest:verified.adminDigest,shapeChecks:shapes,routeChecks:routes,
  state:blocked?'blocked-existing-signed-geometry-or-road':'pending-native-land-and-road-authority',
  actualLandRights:null,actualCampusAccess:null,actualNewPlacement:null,mayActivate:false};
}

export function reviewNationalSchoolCampuses(mapRoot,{progress}={}){
 assert.ok(national&&metre===24,'CITY_NATIONAL=1 required');
 const context=openVerifiedSchoolBoundaryContext(mapRoot),{artifact}=context;
 const districts=[];let observed=0,seats=0,sourceBlocked=0,geometryBlocked=0;
 for(const {id} of artifact.manifest.districts){
  const {view,districtSurface}=context.districtFor(id),rows=[];
  for(const r of schoolCandidatesInView(view)){
   observed++;seats+=r.sourcePupilSeats;
   if(!r.candidate){sourceBlocked++;rows.push({sourceId:r.sourceId,existingSeats:r.sourcePupilSeats,state:r.status,reason:r.reason,mayActivate:false});continue;}
   const result=inspectSchoolCampusGeometry(view,r.candidate,districtSurface);
   if(result.state.startsWith('blocked'))geometryBlocked++;
   rows.push(result);
  }
  districts.push({id,count:rows.length,rows});progress?.(id,rows.length);
 }
 // Native source count and seat aggregate are separate from legal placement
 // and actual attendance. Any future signed map requires a new pinned audit.
 assert.equal(districts.length,296);assert.equal(observed,5214);
 assert.equal(seats,artifact.manifest.summary.services.schoolSeats);
 assert.equal(seats,4431900);
 readArtifact(mapRoot,expectedSchoolSourcePin);
 return {scope:'native-signed-school-campus-source-review-v1',sourcePin:expectedSchoolSourcePin,
  administrativeEvidence:context.administrativeEvidence,observed,seats,sourceBlocked,geometryBlocked,districts,
  actualPlacedCount:0,actualEnrollmentCapacity:null,formalWriteAuthorized:false,mayActivate:false};
}
if(import.meta.main){
 if(process.argv.length!==3)throw Error('usage: CITY_NATIONAL=1 node school-campus-site-review.mjs SEALED_MAP');
 console.log(JSON.stringify(reviewNationalSchoolCampuses(process.argv[2])));
}
