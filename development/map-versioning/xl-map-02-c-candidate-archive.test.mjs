import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {reviewResidentialOwnerPlacement} from './xl-map-02-c-placement.mjs';
import {createResidentialCandidateArchive,readDistrictCandidateArchive,candidateCapacityRows,groupCompactBuildingCandidates,createCandidateCapacityExport,verifyCandidateCapacityExport} from './xl-map-02-c-candidate-archive.mjs';
import {surveyCandidateFurnitureFeasibility} from './xl-map-02-c-candidate-furniture-floor.mjs';
import {surveyCandidateRoomWalks,readExactCandidateRoomPlan} from './xl-map-02-c-candidate-room-journey.mjs';
import {surveyCandidateNavigation} from './xl-map-02-c-candidate-navigation.mjs';
import {publicResidentialBuildingDirectory} from './xl-map-02-c-public-directory.mjs';
import {createARegistryDistrictReader,createCandidateDemoIndex,createCandidateDemoHandler} from './xl-map-02-c-candidate-demo.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const regions=read('regions.json'),designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
async function optional(path){try{return await import(path)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&String(e.message).includes('xl-map-02-'))return null;throw e;}}
test('source archive groups original exterior and aligned vertical reserve, district digests and candidate-only capacity',async()=>{
 const D=await optional('./xl-map-02-d-survey.mjs'),P=await optional('./xl-map-02-d-placement-contract.mjs'),A=await optional('./xl-map-02-a-boundary.mjs'),AM=await optional('./xl-map-02-a-manifest.mjs'),B=await optional('./xl-map-02-b-access.mjs'),R=await optional('./xl-map-02-a-public-registry.mjs'),RS=await optional('./xl-map-02-a-registry-sources.mjs');
 const map=expand(region(simulate(0)),0,()=>{}),tiles=D?D.enumerateSurveySampleTiles(designRows).samples:wards.flatMap((w,i)=>[w,apartment(i)]);
 const {records}=collectResidentialSurveyRecords(map,regions,tiles);
 const sourcePins={mapRevision:'df9f7d64ef055fa51ee71226381734b749f8b79e',fixtureScope:D?'shared-national-source':'independent-atlas-source',...JSON.parse(process.env.XL_MAP_C_SOURCE_PINS??'{}')};
 const options={sourcePins};
 if(B)options.localDoorAccess=B.localDoorAccess;
 let manifest;if(A&&AM){manifest=AM.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:sourcePins.mapRevision});options.boundaryLocator=A.createCandidateBoundaryLocator(manifest);}
 const archive=createResidentialCandidateArchive(map,regions,records,options);
 assert.equal(archive.districts.length,296);assert.equal(archive.manifest.mayActivate,false);
 const publicDirectory=publicResidentialBuildingDirectory(map,records);
 assert.equal(publicDirectory.rows.length+publicDirectory.unverified.length,records.length);
 assert.equal(new Set(publicDirectory.rows.map(r=>r.id)).size,publicDirectory.rows.length);
 assert.ok(publicDirectory.rows.every(r=>r.id.startsWith('road-')&&!Object.hasOwn(r,'legacyRoomKeys')&&!Object.hasOwn(r,'floors')&&!r.activationEligible));
 let demoIndexStats=null;
 if(R&&RS&&manifest){
  const ownerCatalogue=RS.adaptResidentialPublicDirectory(publicDirectory,{sourceCommit:sourcePins.C??sourcePins.mapRevision,sourceRevision:sourcePins.mapRevision});
  // Identity verifier is the isolated composition harness, not a formal owner signature.
  const registry=R.createPublicMapRegistry({manifest,catalogues:[ownerCatalogue],verifyCatalogue:c=>c===ownerCatalogue});
  const index=createCandidateDemoIndex(archive,createARegistryDistrictReader(registry));
  let publicCount=0,candidateBuildings=0,candidateFloors=0,candidateEntryBuildings=0;const counts=[];
  for(const d of archive.districts){
   const r=await index.readPublicDistrict(d.district,sourcePins.mapRevision);assert.ok(r);
   publicCount+=r.rows.length;counts.push({district:d.district,count:r.rows.length});for(const b of r.rows){assert.deepEqual(Object.keys(b),['id','candidateGraphAvailable','candidateFloorCount','candidateEntryAvailable']);candidateBuildings+=Number(b.candidateGraphAvailable);candidateFloors+=b.candidateFloorCount;candidateEntryBuildings+=Number(b.candidateEntryAvailable);}
  }
  assert.equal(publicCount,publicDirectory.rows.length);
  assert.equal(await index.readPublicDistrict('YD-SY-02-D01','stale'),null);
  const sy=await index.readPublicDistrict('YD-SY-02-D01',sourcePins.mapRevision);
  assert.equal(index.readCandidateGroup('YD-SY-02-D01','road-947021813',sourcePins.mapRevision,sy.sourcePin)?.group?.door,D?'road-947021813':undefined);
  assert.equal(index.readCandidateGroup('YD-SY-02-D01','road-947021813#101',sourcePins.mapRevision,sy.sourcePin),null);
  assert.equal(index.readCandidateGroup('YD-SY-02-D01','road-947021813',sourcePins.mapRevision,{...sy.sourcePin,districtDigest:'wrong'}),null);
  // Real loopback HTTP over the exact nationwide A registry and C index.
  // This intentionally tests public cold/hot source reads, not production load.
  const perfIndex=createCandidateDemoIndex(archive,createARegistryDistrictReader(registry));
  const handler=createCandidateDemoHandler({revision:sourcePins.mapRevision,readPublicDistrict:perfIndex.readPublicDistrict,readCandidateGroup:perfIndex.readCandidateGroup,authorizeCandidate:()=>({allowed:false}),readFloorSvg:()=>null,clientSource:''});
  const server=createServer(async(req,res)=>{const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
  const measurements=[];
  try{
   counts.sort((a,b)=>b.count-a.count||a.district.localeCompare(b.district));
   for(const sample of [counts[0],counts.at(-1)]){
    const url=base+'/xl-map-02-c-demo/district?revision='+sourcePins.mapRevision+'&district='+sample.district;
    const start=performance.now(),cold=await fetch(url),body=await cold.text(),coldMs=performance.now()-start,parsed=JSON.parse(body);
    assert.equal(cold.status,200);assert.equal(parsed.rows.length,sample.count);assert.ok(!body.includes('roomNumber')&&!body.includes('homeId')&&!body.includes('worldGeometry'));
    const times=[];for(let i=0;i<20;i++){const begin=performance.now(),r=await fetch(url),value=await r.json();assert.equal(r.status,200);assert.equal(value.sourcePinDigest,parsed.sourcePinDigest);times.push(performance.now()-begin);}
    times.sort((a,b)=>a-b);measurements.push({...sample,bodyBytes:Buffer.byteLength(body),coldMs,hotP50Ms:times[9],hotP95Ms:times[18]});
   }
   assert.equal(perfIndex.metrics().misses,2);assert.equal(perfIndex.metrics().hits,40);assert.equal(perfIndex.metrics().residentDistricts,2);
   assert.equal((await fetch(base+'/xl-map-02-c-demo/district?revision=stale&district='+counts[0].district)).status,409);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  demoIndexStats={publicCount,candidateBuildings,candidateFloors,candidateEntryBuildings,districts:296,measurements,cache:perfIndex.metrics()};
 }
 const nav=surveyCandidateNavigation(archive,records),navStats=nav.districts.reduce((a,d)=>({sourceBuildings:a.sourceBuildings+d.sourceBuildings,graphBuildings:a.graphBuildings+d.candidateGraphBuildings,noCandidateBuildings:a.noCandidateBuildings+d.noCandidateBuildings,entryBuildings:a.entryBuildings+d.candidateOnlyEntryBuildings,reachableRoomDoors:a.reachableRoomDoors+d.candidateReachableRoomDoors,zeroObservedConflictRoomDoors:a.zeroObservedConflictRoomDoors+d.candidateReachableRoomDoorsZeroObservedConflict,adjacentLinks:a.adjacentLinks+d.candidateAdjacencyLinks,unverifiedSourceFloors:a.unverifiedSourceFloors+d.unverifiedSourceFloors}),{sourceBuildings:0,graphBuildings:0,noCandidateBuildings:0,entryBuildings:0,reachableRoomDoors:0,zeroObservedConflictRoomDoors:0,adjacentLinks:0,unverifiedSourceFloors:0});
 assert.equal(navStats.sourceBuildings,records.length);if(demoIndexStats){assert.equal(demoIndexStats.candidateBuildings,navStats.graphBuildings);assert.equal(demoIndexStats.candidateEntryBuildings,navStats.entryBuildings);}assert.equal(navStats.sourceBuildings,navStats.graphBuildings+navStats.noCandidateBuildings);
 assert.ok(navStats.reachableRoomDoors>0);assert.equal(nav.actualArrivalVerified,null);
 const rows=candidateCapacityRows(archive),totals=rows.reduce((a,d)=>({floors:a.floors+d.reviewOnlyCandidateFloors,rooms:a.rooms+d.candidateOldAddressCount,beds:a.beds+d.candidateBedPlaces,conflict:a.conflict+d.conflictFloors,zero:a.zero+d.zeroObservedConflictFloors,buildings:a.buildings+d.consistentBuildings,inconsistent:a.inconsistent+d.inconsistentBuildings}),{floors:0,rooms:0,beds:0,conflict:0,zero:0,buildings:0,inconsistent:0});
 let roomWalkStats=null;
 if(process.env.XL_MAP_C_ROOM_WALK_SURVEY==='1'){
  const survey=surveyCandidateRoomWalks(map,archive,records,{options});
  assert.equal(survey.districts.length,296);
  roomWalkStats=survey.districts.reduce((a,r)=>{for(const k of ['sourceBuildings','reviewOnlyCandidateFloors','candidateRoomDoors','verifiedLocalRoomWalks','blockedLocalRoomWalks','noObservedConflictRoomWalks'])a[k]=(a[k]??0)+r[k];return a;},{});
  assert.equal(roomWalkStats.sourceBuildings,records.length);assert.equal(roomWalkStats.candidateRoomDoors,totals.rooms);
  assert.equal(roomWalkStats.verifiedLocalRoomWalks+roomWalkStats.blockedLocalRoomWalks,totals.rooms);assert.equal(survey.actualRoomAccess,null);
 }
 let furnitureStats=null;
 if(process.env.XL_MAP_C_FURNITURE_SURVEY==='1'){
  const survey=surveyCandidateFurnitureFeasibility(map,archive,records,{options,readExact:readExactCandidateRoomPlan});
  assert.equal(survey.districts.length,296);
  furnitureStats=survey.districts.reduce((a,r)=>{for(const k of ['sourceBuildings','candidateFloors','candidateRooms','storageShadowFeasible','noFeasibleBoundedProbe','sourceUnverified'])a[k]=(a[k]??0)+r[k];return a;},{});
  assert.equal(furnitureStats.sourceBuildings,records.length);assert.equal(furnitureStats.candidateRooms,totals.rooms);
  assert.equal(furnitureStats.storageShadowFeasible+furnitureStats.noFeasibleBoundedProbe+furnitureStats.sourceUnverified,totals.rooms);assert.equal(survey.actualFurnitureTitle,null);
 }
 const capExport=createCandidateCapacityExport(archive);assert.equal(verifyCandidateCapacityExport(capExport),true);
 assert.deepEqual(capExport.rows.map(x=>x.summary),rows);
 const tamperedExport=structuredClone(capExport);tamperedExport.rows[0].summary.candidateBedPlaces++;
 assert.equal(verifyCandidateCapacityExport(tamperedExport),false);
 if(process.env.XL_MAP_C_CAPACITY_EXPORT_PATH)writeFileSync(process.env.XL_MAP_C_CAPACITY_EXPORT_PATH,JSON.stringify(capExport,null,2));
 if(process.env.XL_MAP_C_CAPACITY_ROWS_PATH)writeFileSync(process.env.XL_MAP_C_CAPACITY_ROWS_PATH,JSON.stringify({archiveDigest:archive.manifest.digest,sourcePins,rows},null,2));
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
 console.log(JSON.stringify({sourcePins,archiveDigest:archive.manifest.digest,capacityExportDigest:capExport.exportDigest,...totals,publicDirectory:{mapped:publicDirectory.rows.length,unverified:publicDirectory.unverified.length},demoIndexStats,navStats,roomWalkStats,furnitureStats,actualAvailable:null,witness:g?{door:g.door,floors:g.floors.map(f=>f.floor),core:g.commonCoreWorld,allDwellingFloorsCandidate:g.allDwellingFloorsCandidate,unreviewedDwellingFloors:g.unreviewedDwellingFloors,candidateRect:g.candidateRect}:null}));
});
