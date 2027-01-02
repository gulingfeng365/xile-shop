import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import path from 'node:path';
const ADir=process.env.XL_MAP_A_DIRECTORY,BDir=process.env.XL_MAP_B_DIRECTORY,archiveDirectory=process.env.XL_MAP_A_ARCHIVE_DIRECTORY,expectedArchiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
if(!ADir||!BDir||!archiveDirectory||!expectedArchiveDigest)throw Error('Exact original A/B archive and source required');
const load=(root,file)=>import(pathToFileURL(path.resolve(root,file)).href);
const [AM,AF,AA,BA,BW,BG,BC,BM,BR,BT,BI]=await Promise.all([
 load(ADir,'xl-map-02-a-manifest.mjs'),load(ADir,'xl-map-02-a-object-delta-fixture.mjs'),load(ADir,'xl-map-02-a-registry-archive.mjs'),
 load(BDir,'xl-map-02-b-access.mjs'),load(BDir,'xl-map-02-b-commute-walking.mjs'),load(BDir,'xl-map-02-b-route-graph.mjs'),load(BDir,'xl-map-02-b-cross-district-commute.mjs'),load(BDir,'xl-map-02-b-multihop-commute.mjs'),
 load(BDir,'xl-map-02-b-admin-road.mjs'),load(BDir,'xl-map-02-b-transit-dependencies.mjs'),load(BDir,'xl-map-02-b-intercity-station-choices.mjs')]);
export const world=BA.createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
const registry=AA.openPublicRegistryArchive({directory:archiveDirectory,expectedArchiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024}),registryPin=registry.pin(),baseDigest=AF.base.snapshotDigest;
const transit=BT.buildTransitDependencies(world,{boundaries:JSON.parse(readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url))),seams:manifest.seams,index,roadEvidence:BR.surveyAdministrativeRoads(world,manifest.seams)});
const pins={index,registry,registryPin,transit,expectedBaseDigest:baseDigest,readCurrentPins:()=>({index,registryPin,transit,baseDigest})};
const localService=BW.createCommuteWalkingProof(world,{...pins,seams:manifest.seams});export const intercityService=BI.createIntercityStationChoices(world,{...pins,localService});
const baseRows=BG.scanDistrictWalkingGraphs(world),sourceDirectory=BC.collectOriginalBoundaryDoorSources({index,registry,registryPin});
const rows=BM.attachOriginalOwnerDoorsToWalkingGraphs(world,{graphRows:baseRows,sourceDirectory,registry,registryPin,localService}),graphById=new Map(rows.map(r=>[r.districtId,r]));
const graphService=BM.createMultiHopCommuteChoices(world,{...pins,localService,graphRows:rows,readCurrentGraph:id=>graphById.get(id)});
export const readPins=districtIds=>{
 const shards=districtIds.map(id=>index.shards.find(s=>s.districtId===id)),seams=new Map();for(const s of shards)for(const dep of s.seamDependencies??[])seams.set(dep.seamId,dep);
 return {candidateBaseDigest:baseDigest,registryDigest:registryPin.registryDigest,sourcePin:index.pin,shardPins:shards.map(s=>({districtId:s.districtId,shardDigest:s.digest})),
  districtPagePins:districtIds.map(id=>({districtId:id,districtDigest:registry.readDistrictPin({...registryPin,districtId:id}).districtDigest})),graphPins:districtIds.map(id=>({districtId:id,graphDigest:BM.originalWalkingGraphDigest(graphById.get(id))})),seamPins:[...seams.values()].map(x=>({seamId:x.seamId,revision:x.revision}))};
};
export const originalHome='road-126379274',districtId='YD-HT-01-D01',ids=['road-126379275','road-126379273','road-126462589','road-126379272'];
export const proofs=ids.map(id=>graphService.prove(graphService.query(originalHome,id,districtId)));assert(proofs.every(p=>p.status==='static-original-graph-commute-candidate'&&p.from.id===originalHome));
const origin=proofs[0].from,targets=proofs.map(p=>p.to);export const args={map:world,origin,targets,proofs,localService,graphService,intercityService,readPins};
