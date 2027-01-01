// Official signed-source static preflight only. No alternate game runtime,
// no formal map/rights write. Counts public geometry conflicts, not owners.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metre,national} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {overlaps} from '../../../site/city2d-rebuild-block.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {readArtifact} from './artifact.mjs';
import {surface} from './land.mjs';
import {schoolCandidatesInView} from './school-campus-native-candidate.mjs';

export const expectedSchoolSourcePin=Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,
 revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
export function inspectSchoolCampusGeometry(view,candidate,districtSurface){
 const retained=view.locate(candidate.source.buildingId);
 if(!retained||retained.district!==candidate.source.district||
  retained.rect.some((n,i)=>n!==candidate.source.footprint[i])||
  retained.point.some((n,i)=>n!==candidate.source.point[i]))throw Error('actual school source binding changed');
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
  sourcePlacementUnchanged:true,shapeChecks:shapes,routeChecks:routes,
  state:blocked?'blocked-existing-signed-geometry-or-road':'pending-native-land-and-road-authority',
  actualLandRights:null,actualCampusAccess:null,actualNewPlacement:null,mayActivate:false};
}

export function reviewNationalSchoolCampuses(mapRoot,{progress}={}){
 assert.ok(national&&metre===24,'CITY_NATIONAL=1 required');
 const artifact=readArtifact(mapRoot,expectedSchoolSourcePin);
 const boundaries=JSON.parse(readFileSync(new URL('../../../design/world/administrative-boundaries.geojson',import.meta.url))).features;
 const districts=[];let observed=0,seats=0,sourceBlocked=0,geometryBlocked=0;
 for(const {id} of artifact.manifest.districts){
  const shard=artifact.district(id),view=openDistrict(shard),boundary=boundaries.find(f=>f.id===id);
  if(!boundary)throw Error('missing exact district boundary '+id);
  const districtSurface=surface(boundary.geometry),rows=[];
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
  observed,seats,sourceBlocked,geometryBlocked,districts,
  actualPlacedCount:0,actualEnrollmentCapacity:null,formalWriteAuthorized:false,mayActivate:false};
}
if(import.meta.main){
 if(process.argv.length!==3)throw Error('usage: CITY_NATIONAL=1 node school-campus-site-review.mjs SEALED_MAP');
 console.log(JSON.stringify(reviewNationalSchoolCampuses(process.argv[2])));
}
