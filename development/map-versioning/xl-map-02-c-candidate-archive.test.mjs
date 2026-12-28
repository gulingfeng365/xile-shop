import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {reviewResidentialOwnerPlacement} from './xl-map-02-c-placement.mjs';
import {createResidentialCandidateArchive,readDistrictCandidateArchive,candidateCapacityRows,groupCompactBuildingCandidates} from './xl-map-02-c-candidate-archive.mjs';
import {surveyCandidateNavigation} from './xl-map-02-c-candidate-navigation.mjs';
import {publicResidentialBuildingDirectory} from './xl-map-02-c-public-directory.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const regions=read('regions.json'),designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
async function optional(path){try{return await import(path)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&String(e.message).includes('xl-map-02-'))return null;throw e;}}
test('source archive groups original exterior and aligned vertical reserve, district digests and candidate-only capacity',async()=>{
 const D=await optional('./xl-map-02-d-survey.mjs'),P=await optional('./xl-map-02-d-placement-contract.mjs'),A=await optional('./xl-map-02-a-boundary.mjs'),AM=await optional('./xl-map-02-a-manifest.mjs'),B=await optional('./xl-map-02-b-access.mjs');
 const map=expand(region(simulate(0)),0,()=>{}),tiles=D?D.enumerateSurveySampleTiles(designRows).samples:wards.flatMap((w,i)=>[w,apartment(i)]);
 const {records}=collectResidentialSurveyRecords(map,regions,tiles);
 const sourcePins={mapRevision:'df9f7d64ef055fa51ee71226381734b749f8b79e',fixtureScope:D?'shared-national-source':'independent-atlas-source',...JSON.parse(process.env.XL_MAP_C_SOURCE_PINS??'{}')};
 const options={sourcePins};
 if(B)options.localDoorAccess=B.localDoorAccess;
 if(A&&AM)options.boundaryLocator=A.createCandidateBoundaryLocator(AM.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:sourcePins.mapRevision}));
 const archive=createResidentialCandidateArchive(map,regions,records,options);
 assert.equal(archive.districts.length,296);assert.equal(archive.manifest.mayActivate,false);
 const publicDirectory=publicResidentialBuildingDirectory(map,records);
 assert.equal(publicDirectory.rows.length+publicDirectory.unverified.length,records.length);
 assert.equal(new Set(publicDirectory.rows.map(r=>r.id)).size,publicDirectory.rows.length);
 assert.ok(publicDirectory.rows.every(r=>r.id.startsWith('road-')&&!Object.hasOwn(r,'legacyRoomKeys')&&!Object.hasOwn(r,'floors')&&!r.activationEligible));
 const nav=surveyCandidateNavigation(archive,records),navStats=nav.districts.reduce((a,d)=>({sourceBuildings:a.sourceBuildings+d.sourceBuildings,graphBuildings:a.graphBuildings+d.candidateGraphBuildings,noCandidateBuildings:a.noCandidateBuildings+d.noCandidateBuildings,entryBuildings:a.entryBuildings+d.candidateOnlyEntryBuildings,reachableRoomDoors:a.reachableRoomDoors+d.candidateReachableRoomDoors,zeroObservedConflictRoomDoors:a.zeroObservedConflictRoomDoors+d.candidateReachableRoomDoorsZeroObservedConflict,adjacentLinks:a.adjacentLinks+d.candidateAdjacencyLinks,unverifiedSourceFloors:a.unverifiedSourceFloors+d.unverifiedSourceFloors}),{sourceBuildings:0,graphBuildings:0,noCandidateBuildings:0,entryBuildings:0,reachableRoomDoors:0,zeroObservedConflictRoomDoors:0,adjacentLinks:0,unverifiedSourceFloors:0});
 assert.equal(navStats.sourceBuildings,records.length);assert.equal(navStats.sourceBuildings,navStats.graphBuildings+navStats.noCandidateBuildings);
 assert.ok(navStats.reachableRoomDoors>0);assert.equal(nav.actualArrivalVerified,null);
 const rows=candidateCapacityRows(archive),totals=rows.reduce((a,d)=>({floors:a.floors+d.reviewOnlyCandidateFloors,rooms:a.rooms+d.candidateOldAddressCount,beds:a.beds+d.candidateBedPlaces,conflict:a.conflict+d.conflictFloors,zero:a.zero+d.zeroObservedConflictFloors,buildings:a.buildings+d.consistentBuildings,inconsistent:a.inconsistent+d.inconsistentBuildings}),{floors:0,rooms:0,beds:0,conflict:0,zero:0,buildings:0,inconsistent:0});
 assert.ok(totals.floors>0);assert.equal(totals.rooms,totals.beds);assert.equal(totals.floors,totals.conflict+totals.zero);assert.ok(rows.every(d=>d.actualAvailable===null));
 for(const d of archive.districts)for(const g of d.data.buildings){
  assert.equal(g.fireEgressVerified,false);assert.equal(g.verticalRouteVerified,false);assert.equal(g.actualLandRights,null);assert.equal(g.mayActivate,false);
  for(const f of g.floors){assert.deepEqual(f.coreWorld,g.commonCoreWorld);assert.equal(f.commonHallConnected,true);assert.equal(f.coreNonOverlapVerified,true);}
 }
 const target=archive.districts.find(d=>d.district==='YD-SY-02-D01');
 assert.ok(target);
 const readback=readDistrictCandidateArchive(archive,target.district,target.digest);assert.ok(readback);assert.equal(readback.actualAvailable,null);
 assert.equal(readDistrictCandidateArchive(archive,target.district,'wrong'),null);
 const original=target.data.candidateBedPlaces;target.data.candidateBedPlaces++;
 assert.equal(readDistrictCandidateArchive(archive,target.district,target.digest),null);target.data.candidateBedPlaces=original;
 const g=target.data.buildings.find(x=>x.door==='road-947021813');
 if(D&&A&&B){
  assert.ok(g);assert.equal(g.status,'consistent-envelope-and-core-reservation-only');assert.deepEqual(g.originalDoorPoint,[2553425.5,8183856]);
  assert.deepEqual(g.candidateRect,[2553291.5,8183510,268,316]);assert.deepEqual(g.floors.map(x=>x.floor),[1,2]);
  assert.ok(g.floors.every(f=>!f.observedGeometricConflict&&f.ownerReviewStatus==='blocked-owner-rights-and-complete-road-frame-required'&&!f.withinOriginalTileEnvelope&&f.administrativeBoundary.strictContainmentVerified&&f.originalRoadEdge.status==='local-road-edge'));
  const source=records.find(r=>r.review.door===g.door).review;
  const comparisons=g.floors.map(f=>compareDoubleBankPlacement(map,source,f.floor,options));
  assert.deepEqual(groupCompactBuildingCandidates(source,comparisons),g);
  // No actual rights/road revision or receipt available. The real source
  // case remains blocked when passed to the shared D adapter.
  if(P){const q=comparisons[0].alternatives.find(a=>a.placement.candidateFloorDigest===g.floors[0].candidateFloorDigest);assert.ok(q);const blocked=await reviewResidentialOwnerPlacement(q.placement,{mapRevision:sourcePins.mapRevision},P);assert.equal(blocked.status,'blocked');}
  const broken=structuredClone(comparisons);for(const a of broken[1].alternatives)a.placement.candidateRect[0]+=1;
  assert.equal(groupCompactBuildingCandidates(source,broken).status,'no-common-envelope-or-core');
  if(process.env.XL_MAP_C_DISTRICT_ARCHIVE_PATH)writeFileSync(process.env.XL_MAP_C_DISTRICT_ARCHIVE_PATH,JSON.stringify(readback,null,2));
 }
 console.log(JSON.stringify({sourcePins,archiveDigest:archive.manifest.digest,...totals,publicDirectory:{mapped:publicDirectory.rows.length,unverified:publicDirectory.unverified.length},navStats,actualAvailable:null,witness:g?{door:g.door,floors:g.floors.map(f=>f.floor),core:g.commonCoreWorld,allDwellingFloorsCandidate:g.allDwellingFloorsCandidate,unreviewedDwellingFloors:g.unreviewedDwellingFloors,candidateRect:g.candidateRect}:null}));
});
