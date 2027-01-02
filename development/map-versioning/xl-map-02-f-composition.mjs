// Source-only reader for A shadow admin shards + B per-door road-edge proofs.
// A admin index IDs and F physical block IDs are distinct namespaces.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const base='df9f7d64ef055fa51ee71226381734b749f8b79e';
const km=(x,y)=>[x/pixelsPerKm,y/pixelsPerKm];
const tileId=([x,y])=>Math.floor(x/16)+'/'+Math.floor(y/16);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=s=>{throw Error(s)};
export function composeQinglanRead({a=null,b=null,revision=base}={}){
 const plan=buildQinglanPlan();
 if(revision!==base)fail('F source baseline must be re-pinned before use');
 const haveA=!!a&&['createMapManifest','readMapShard','createShadowMapStore'].every(k=>typeof a[k]==='function');
 const haveB=!!b&&['createAccessMap','localDoorAccess'].every(k=>typeof b[k]==='function');
 const manifest=haveA?a.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),
   spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision}):null;
 const pin=manifest?{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}:null;
 const shadow=haveA?a.createShadowMapStore(manifest,{expectedBase:pin}):null;
 const ref=shadow?shadow.readReference(shadow.baseReferenceId):null;
 if(haveA&&(!ref||ref.shards.length!==296||!same(pin,ref.pin)))fail('A: invalid base shadow reference');
 const world=haveB?b.createAccessMap():null;
 const rows=plan.rows.map(row=>{
  const district=row.districtId;
  const shard=manifest?.shards.find(s=>s.shardId===district);
  const payload=shard?a.readMapShard(manifest,district,shard.digest):null;
  const shadowPayload=shard?shadow.readStagedShard(shadow.baseReferenceId,district,shard.digest):null;
  if(haveA&&(!payload||payload.districtId!==district||payload.cityId!==plan.cityId||
     !same(payload,shadowPayload)||payload.shardId!==district))fail('A: invalid district shard '+district);
  const blockKeys=new Set(row.localNeighborhood.blocks.map(x=>x.geometry.key));
  const blocks=row.localNeighborhood.blocks.map(({geometry:g,geometryDigest})=>{
    if(sha(g)!==geometryDigest)fail('F: geometry digest mismatch');
    const points=[[1,1],[839,1],[1,719],[839,719],[420,220]].map(([x,y])=>km(g.x+x,g.y+y));
    const ownership=points.every(p=>districtAtKm(p)===district);
    const usedTiles=[...new Set(points.map(tileId))];
    const indexed=payload?usedTiles.every(t=>payload.tileIds.includes(t)&&
      payload.tiles.some(x=>x.tile===t&&x.areas.includes(district))):null;
    if(!ownership||indexed===false)fail('F block district/index mismatch '+g.key);
    const t=world?.at(g.x+420,g.y+220);
    if(haveB&&t?.key!==g.key)fail('B: map block mismatch '+g.key);
    const doors=g.lots.map(q=>{
      const evidence=haveB?b.localDoorAccess(world,t,q.id):null;
      if(evidence&&(!same(evidence.origin,q.door)||evidence.id!==q.id))fail('B: door evidence mismatch '+q.id);
      if(haveB&&!evidence)fail('B: missing evidence '+q.id);
      return {id:q.id,origin:q.door,status:evidence?.status??'unknown-b-owner-unavailable',
        evidence,formalArrivalVerified:false,boardingVerified:false};
    });
    return {blockKey:g.key,geometryDigest,districtId:district,geographicSampleMatch:ownership,
      tileIds:usedTiles,shadowIndexMatch:indexed,doors};
  });
  const seams=row.localNeighborhood.edges.map(e=>{
    if(!e.blocks.every(k=>blockKeys.has(k)))fail('F: cross-window seam mismatch');
    if(e.witness&&!e.witness.every(p=>districtAtKm(km(...p))===district))fail('F: seam outside sampled district');
    return {...e,scope:'f-local-geometric-sample-only',bRoadEdgeEvidenceDoesNotCertifySeam:true};
  });
  return {districtId:district,shardId:payload?.shardId??null,shardDigest:shard?.digest??null,
    navRevision:shard?.navRevision??null,blocks,seams};
 });
 const all=rows.flatMap(r=>r.blocks),doors=all.flatMap(q=>q.doors),edges=rows.flatMap(r=>r.seams);
 return {schema:'xl-map-02-f-ab-read-v1',sourceRevision:revision,shadowReferenceId:shadow?.baseReferenceId??null,
    manifestDigest:manifest?.manifestDigest??null,ownerStatus:{a:haveA?'shadow-index-read':'unknown',b:haveB?'bounded-local-road-edge':'unknown'},
    coverage:{districts:rows.length,blockSamples:all.length,verifiedAIndexBlocks:all.filter(q=>q.shadowIndexMatch===true).length,
      mappedDoors:doors.length,bLocalRoadEdgeDoors:doors.filter(q=>q.status==='local-road-edge').length,
      bUnknownDoors:doors.filter(q=>q.status!=='local-road-edge').length,fGeometrySeams:edges.filter(e=>e.roadGeometryContinuous).length},
    rows,formalValidationComplete:false,activationEligible:false,formalCapacity:null};
}
