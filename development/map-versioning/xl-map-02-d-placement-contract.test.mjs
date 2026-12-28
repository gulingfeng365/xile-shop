import test from 'node:test';
import assert from 'node:assert/strict';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {readFileSync} from 'node:fs';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {createFloorPlanCandidate} from './xl-map-02-d-floorplan.mjs';
import {deriveExpansionPlacement,reviewExpansionPlacement,resumeExpansionPlacement} from './xl-map-02-d-placement-contract.mjs';
const map=expand(region(simulate(0)),0,()=>{});
const survey=surveyNonresidential(map,JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8')));
const frame={mapRevision:'df9f7d64',rightsRevision:'synthetic-test-rights',roadRevision:'synthetic-test-road'};
const records=survey.districts.flatMap(d=>d.buildings);
const cases=records.map(r=>({record:r,request:deriveExpansionPlacement(map,r,createFloorPlanCandidate(r),frame)})).filter(x=>x.request?.originalEnvelopePreserved);
const chosen=cases.find(({request:q})=>q.proposedRectWorld[2]>q.originalRectWorld[2]||q.proposedRectWorld[3]>q.originalRectWorld[3]);
function readers(q){
 // Explicit disposable evidence, not a read of real legal rights. The test
 // covers geometry union and stale/recovery boundaries only.
 const pin={requestDigest:q.requestDigest,mapRevision:q.mapRevision,rightsRevision:q.rightsRevision,roadRevision:q.roadRevision};
 const [x,y,w,h]=q.proposedRectWorld,[ox,oy,ow,oh]=q.originalRectWorld;
 const pieces=[[x,y,ox-x,h],[ox+ow,y,x+w-ox-ow,h],[ox,y,ow,oy-y],[ox,oy+oh,ow,y+h-oy-oh]].filter(r=>r[2]>0&&r[3]>0);
 const rights={scope:'candidate-parcel-rights-review-v1',...pin,parcels:[{lotId:q.buildingId,rectWorld:q.originalRectWorld,operation:'existing-preserve',candidateRightsCleared:true,conflictingRights:false,receiptId:'fixture-original'},
  ...pieces.map((r,i)=>({lotId:'fixture-expansion-'+i,rectWorld:r,operation:'approved-expansion',candidateRightsCleared:true,conflictingRights:false,receiptId:'fixture-neighbour-'+i}))]};
 const access={scope:'candidate-road-and-geometry-review-v1',...pin,originalDoorPreserved:true,originalMarkerWorld:q.originalMarkerWorld,connectedWalkAccess:true,vehicleAndEmergencyAccess:true,geometryCoverageComplete:true,blockingRectsWorld:[],receiptId:'fixture-road'};
 return {rights,access,readParcelRights:()=>rights,readRoadAndGeometry:()=>access};
}
test('actual-map candidate anchor preserves original building and door, but missing owner readers fail closed',async()=>{
 assert.ok(chosen);const {record,request}=chosen;
 assert.equal(request.originalDoorId,record.id);assert.deepEqual(request.originalMarkerWorld,record.originalDoorWorld);
 assert.equal((await reviewExpansionPlacement(request)).reason,'original-owner-readers-required');
 assert.ok(cases.length>0);
});
test('isolated candidate coverage, rights and access evidence permit review, not construction, and JSON recovery re-reads the proof',async()=>{
 const q=chosen.request,r=readers(q),a=await reviewExpansionPlacement(q,r);
 assert.equal(a.status,'candidate-reviewed-only');assert.equal(a.constructionEligible,false);assert.equal(a.formalWriteAuthorized,false);
 const restored=await resumeExpansionPlacement(JSON.parse(JSON.stringify(q)),JSON.parse(JSON.stringify(a)),r);
 assert.deepEqual(restored,a);
 r.rights.parcels.pop();
 assert.equal((await resumeExpansionPlacement(q,a,r)).reason,'approved-contiguous-envelope-incomplete');
});
test('stale rights, occupied neighbour, forged door and road overlap cannot render a reviewed placement',async()=>{
 const q=chosen.request,r=readers(q);
 r.rights.rightsRevision='stale';assert.equal((await reviewExpansionPlacement(q,r)).reason,'rights-owner-unknown-or-stale');
 const denied=readers(q);denied.rights.parcels[1].conflictingRights=true;
 assert.equal((await reviewExpansionPlacement(q,denied)).reason,'parcel-rights-missing-or-conflicting');
 const road=readers(q);road.access.blockingRectsWorld=[q.proposedRectWorld];
 assert.equal((await reviewExpansionPlacement(q,road)).reason,'road-geometry-or-access-evidence-missing');
 assert.equal((await reviewExpansionPlacement({...q,originalMarkerWorld:[0,0]},readers(q))).reason,'invalid-request');
});
test('all unplaced national candidates explicitly distinguish anchorable preservation from unknown wall geometry',async()=>{
 let count=0,anchored=0,preserved=0;
 for(const record of records){
  const p=createFloorPlanCandidate(record);if(!p.unplacedAlternative)continue;
  count++;
  const q=deriveExpansionPlacement(map,record,p,frame);
  if(q){anchored++;preserved+=Number(q.originalEnvelopePreserved);assert.equal((await reviewExpansionPlacement(q)).constructionEligible,false)}
  else assert.ok(p.failures.some(f=>f.reason==='original-entrance-or-footprint-unknown'));
 }
 assert.equal(count,11722);assert.equal(anchored,11621);assert.equal(preserved,11621);
 console.log(JSON.stringify({unplaced:count,sameDoorAndFullEnvelopePreserved:preserved,unresolvedWallProjection:count-anchored,constructionEligible:0}));
});
