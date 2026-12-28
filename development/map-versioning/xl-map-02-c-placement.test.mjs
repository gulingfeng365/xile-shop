import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {anchorExpansionEnvelope,reviewResidentialExpansionPlacement,surveyExpansionPlacements,pinResidentialPlacementForOwner,reviewResidentialOwnerPlacement} from './xl-map-02-c-placement.mjs';
const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
test('front face cannot move; no original footprint shrink',()=>{
 const b=[100,200,100,80];
 assert.deepEqual(anchorExpansionEnvelope(b,'N',140,100),[80,200,140,100]);
 assert.deepEqual(anchorExpansionEnvelope(b,'S',140,100),[80,180,140,100]);
 assert.deepEqual(anchorExpansionEnvelope(b,'E',140,100),[60,190,140,100]);
 assert.deepEqual(anchorExpansionEnvelope(b,'W',140,100),[100,190,140,100]);
 assert.deepEqual(anchorExpansionEnvelope(b,'W',50,50),b);
 assert.equal(anchorExpansionEnvelope(b,'?',140,100),null);
});
test('actual nationwide source expansion candidates pin original door and review ground read-only',async()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 let D;try{D=await import('./xl-map-02-d-survey.mjs')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!String(e.message).includes('xl-map-02-d-survey.mjs'))throw e;}
 const samples=D?D.enumerateSurveySampleTiles(designRows).samples:wards.flatMap((w,i)=>[w,apartment(i)]);
 const {records}=collectResidentialSurveyRecords(map,regions,samples);
 const result=surveyExpansionPlacements(map,regions,records,{sampleStep:12});
 assert.equal(result.districts.length,296);
 if(D)assert.equal(result.districts.filter(d=>d.buildings>0).length,296);
 const total={};for(const d of result.districts)for(const [k,v] of Object.entries(d))if(typeof v==='number')total[k]=(total[k]??0)+v;
 assert.ok(total.placedCandidates>0);assert.equal(total.placedCandidates,total.rightsUnknown);
 assert.equal(total.placedCandidates,total.observedConflict+total.sampledNoConflict+total.unknown);
 assert.equal(total.examinedBudgetFloors,total.placedCandidates+total.notPlaced);
 assert.ok(total.observedConflict>0);assert.equal(result.mayActivate,false);
 for(const p of Object.values(result.witnesses)){
  assert.equal(p.originalDoorId,p.door);assert.ok(p.originalDoorPoint.every(Number.isFinite));
  assert.equal(p.actualLandRights,null);assert.equal(p.cadastralBoundaryVerified,false);assert.equal(p.completeRoadGeometryVerified,false);assert.equal(p.mayActivate,false);
  assert.match(p.candidateFloorDigest,/^[a-f0-9]{64}$/);assert.equal(p.floorWorld.outline.type,'Polygon');
  assert.ok(p.floorWorld.parts.filter(q=>q.homeId).every(q=>p.oldKeys.includes(q.homeId)));
  assert.equal(p.floorWorld.actualEntryVerified,false);assert.equal(p.floorWorld.verticalRouteVerified,false);
  assert.equal(p.sourceGeometry.type,'Polygon');assert.equal(p.candidateGeometry.type,'Polygon');
  const row=records.find(r=>r.review.door===p.door);
  assert.deepEqual(reviewResidentialExpansionPlacement(map,row.review,p.floor),p);
 }
 console.log(JSON.stringify({source:D?'shared-national':'independent-atlas',...total,districtsWithRecords:result.districts.filter(d=>d.buildings>0).length,districtsWithPlacement:result.districts.filter(d=>d.placedCandidates>0).length}));
});

test('D shared owner handshake: exact pinned synthetic rectangle only; real observed conflict never reaches readers',async t=>{
 let D;try{D=await import('./xl-map-02-d-placement-contract.mjs')}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&String(e.message).includes('xl-map-02-d-placement-contract.mjs'))return t.skip('D contract not composed');throw e;}
 const frame={mapRevision:'isolated-map',rightsRevision:'isolated-rights',roadRevision:'isolated-road'};
 // This is a disposable contract fixture, not a real mapped parcel approval.
 const p={door:'road-1',originalDoorId:'road-1',originalDistrict:'isolated-district',facing:'N',originalDoorPoint:[50,-10],sourceRect:[0,0,100,80],candidateRect:[0,0,120,100],candidateFloorDigest:'fixture-floor',geometryConflicts:false};
 const q=pinResidentialPlacementForOwner(p,frame,D.pinExpansionRequest);
 assert.ok(q?.originalEnvelopePreserved);
 const scope=q=>({requestDigest:q.requestDigest,...frame});
 let calls=0;
 const rights=q=>{calls++;return {scope:'candidate-parcel-rights-review-v1',...scope(q),parcels:[
  {lotId:'road-1',rectWorld:p.sourceRect,operation:'existing-preserve',candidateRightsCleared:true,conflictingRights:false,receiptId:'fixture-original'},
  {lotId:'fixture-east',rectWorld:[100,0,20,80],operation:'approved-expansion',candidateRightsCleared:true,conflictingRights:false,receiptId:'fixture-east'},
  {lotId:'fixture-south',rectWorld:[0,80,120,20],operation:'approved-expansion',candidateRightsCleared:true,conflictingRights:false,receiptId:'fixture-south'}]}};
 const road=q=>{calls++;return {scope:'candidate-road-and-geometry-review-v1',...scope(q),originalDoorPreserved:true,originalMarkerWorld:p.originalDoorPoint,connectedWalkAccess:true,vehicleAndEmergencyAccess:true,geometryCoverageComplete:true,blockingRectsWorld:[],receiptId:'fixture-road'}};
 const readers={pinExpansionRequest:D.pinExpansionRequest,reviewExpansionPlacement:D.reviewExpansionPlacement,readParcelRights:rights,readRoadAndGeometry:road};
 const accepted=await reviewResidentialOwnerPlacement(p,frame,readers);
 assert.equal(accepted.status,'candidate-reviewed-only');assert.equal(accepted.constructionEligible,false);assert.equal(accepted.formalWriteAuthorized,false);
 const rejected=await reviewResidentialOwnerPlacement({...p,geometryConflicts:true},frame,readers);
 assert.equal(rejected.reason,'observed-original-map-conflict');assert.equal(calls,2);
 assert.equal((await reviewResidentialOwnerPlacement(p,frame,{...readers,readParcelRights:undefined})).status,'blocked');
 assert.equal((await reviewResidentialOwnerPlacement(p,frame,{...readers,readParcelRights:q=>({...rights(q),rightsRevision:'stale'})})).status,'blocked');
 assert.equal((await reviewResidentialOwnerPlacement(p,frame,{...readers,readParcelRights:q=>{const r=rights(q);return {...r,parcels:r.parcels.slice(0,2)}}})).reason,'approved-contiguous-envelope-incomplete');
});
