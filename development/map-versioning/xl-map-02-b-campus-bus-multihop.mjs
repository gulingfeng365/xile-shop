// Candidate-only source walking expansion from actual D original exterior
// doors to authored original A/B bus marker. Original public-door edges use
// the existing B planner and exact adjacent original tile geometry only.
import {createHash} from 'node:crypto';
import {blockCoords,metre,pixelsPerKm} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {proveWithinBlock,proveWalkingSeam} from './xl-map-02-b-seams.mjs';
import {proveOriginalDoorToMappedStation,proveOriginalDoorToMappedStationAcrossBlocks} from './xl-map-02-b-door-bus-composition.mjs';
import {summarizeCampusExternalDistrictEvidence} from './xl-map-02-b-campus-external-review.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
const auth={sourceOnly:true,candidateOnly:true,formalArrival:false,formalWriteAuthorized:false,recommendationEligible:false,actualBoardingPermission:null,actualOperatingTransit:null,actualFare:null,actualSeatAvailability:null,actualTravelTime:null,actualCampusPlacement:null,actualEmergencyAccess:null};
const adjacent=(a,b)=>a.key===b.key||Math.abs(a.x-b.x)===width&&a.y===b.y||a.x===b.x&&[560,720,880].includes(Math.abs(a.y-b.y));
export function createCampusBusMultihopReview(world,{index,registry,registryPin,busService,busReviews,campusSummary,campusDistricts,expectedCampusSummaryDigest,readCurrentPins,maxEdgeChecks=36,maxVisited=12,maxDoorHops=4}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||!busService?.markerCatalogue||busService.revision.registryDigest!==registryPin.registryDigest||!Array.isArray(campusDistricts)||campusSummary?.revision?.registryDigest!==registryPin.registryDigest||hash(campusSummary)!==expectedCampusSummaryDigest||!eq(summarizeCampusExternalDistrictEvidence(campusDistricts,campusSummary.revision),campusSummary)||typeof readCurrentPins!=='function'||![maxEdgeChecks,maxVisited,maxDoorHops].every(Number.isSafeInteger)||maxEdgeChecks<1||maxEdgeChecks>72||maxVisited<1||maxVisited>20||maxDoorHops<1||maxDoorHops>6)throw Error('exact current candidate registry and D/B original source pins required');
 const catalogue=busService.markerCatalogue(busReviews,{sourceCommit:index.pin.sourceRevision}),shards=new Map(index.shards.map(s=>[s.districtId,s.digest])),routes=new Map(),markersByDistrict=new Map(),markerById=new Map(),districtRows=new Map(campusDistricts.map(r=>[r.districtId,r])),edgeCache=new Map(),tileCache=new Map(),doorCache=new Map();
 if(catalogue.records.length!==161||busReviews.some(r=>!r.bothAOriginalMarkersPinned))throw Error('current full original bus marker source pins required');
 const revision={...busService.revision,dManifestDigest:campusSummary.revision.dManifestDigest,campusSummaryDigest:expectedCampusSummaryDigest};
 for(const r of busReviews)for(const e of r.endpoints){
  if(e.status!=='original-source-marker-A-pinned')throw Error('unverified current original bus marker');
  const a=markerById.get(e.id);if(a){if(!eq(a.point,e.point)||a.originalRegistryDigest!==e.originalRegistryDigest)throw Error('ambiguous original bus marker');}
  else {const marker={id:e.id,point:e.point,tileKey:e.tileKey,districtId:e.districtId,cityId:r.cityId,originalRegistryDigest:e.originalRegistryDigest};markerById.set(e.id,marker);const l=markersByDistrict.get(e.districtId)??[];l.push(marker);markersByDistrict.set(e.districtId,l)}
  const l=routes.get(e.id)??[];l.push({routeKey:r.routeKey,routeSourceDigest:r.routeSourceDigest,routeReviewDigest:r.routeReviewDigest});routes.set(e.id,l);
 }
 function fresh(id){try{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&p.dManifestDigest===revision.dManifestDigest&&p.shardDigests?.[id]===shards.get(id)}catch{return false}}
 function publicDoor(tile,id,expectedDistrict){
  const key=expectedDistrict+'\0'+id;if(doorCache.has(key))return doorCache.get(key);
  const lot=tile?.lots?.find(l=>l.plotId===id&&l.use&&!l.site),p=tile?.stops?.[id]?.slice(0,2);
  if(!lot||!pt(p)||world.at(...p)?.key!==tile.key||district(p)!==expectedDistrict||blocker('street',...p,world,true)||pedestrianRoadPlace(tile,...p)==='road'){doorCache.set(key,null);return null;}
  const b=registry.readObject({...registryPin,id,kind:'building'}),e=registry.readObject({...registryPin,id,kind:'public-entrance'});
  if(b?.status!=='source-record'||e?.status!=='source-record'||!b.districtIds.includes(expectedDistrict)||!e.districtIds.includes(expectedDistrict)||!eq(b.geometry.coordinates,[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint])||!eq(e.geometry.coordinates,p)){doorCache.set(key,null);return null}
  const v={id,point:p,tileKey:tile.key,districtId:expectedDistrict,buildingRecordDigest:b.recordDigest,entranceRecordDigest:e.recordDigest};doorCache.set(key,v);return v;
 }
 function doors(tile,id){const key=id+'\0'+tile.key;if(!tileCache.has(key))tileCache.set(key,(tile.lots??[]).map(l=>publicDoor(tile,l.plotId,id)).filter(Boolean));return tileCache.get(key);}
 function tileCorridor(origin,target,expectedDistrict){
  const a=blockCoords(origin.tileKey),b=blockCoords(target.tileKey),tiles=new Map();
  if(!a||!b)return {tiles:[],reason:'original-source-tile-frame-unverified'};
  const x0=Math.min(a.i,b.i),x1=Math.max(a.i,b.i),y0=Math.min(a.j,b.j),y1=Math.max(a.j,b.j);
  if((x1-x0+1)*(y1-y0+1)>12)return {tiles:[],reason:'original-cardinal-tile-corridor-budget'};
  // One adjacent-lane detour ring only when the bounded corridor fits.
  const pad=(x1-x0+3)*(y1-y0+3)<=16?1:0;
  for(let i=x0-pad;i<=x1+pad;i++)for(let j=y0-pad;j<=y1+pad;j++){const tile=world.at(i*width+420,originY(j)+200);if(tile&&tile.key!==undefined){const ns=doors(tile,expectedDistrict);if(ns.length)tiles.set(tile.key,{tile,nodes:ns})}}
  return {tiles:[...tiles.values()],reason:null};
 }
 function edge(a,b){
  const key=a.id+'\0'+b.id;if(edgeCache.has(key))return edgeCache.get(key);
  const p=a.tileKey===b.tileKey?proveWithinBlock(world,{from:a,to:b,maxNodes:1600,cell:12}):proveWalkingSeam(world,{from:a,to:b,maxNodes:1600,cell:12,allowRoadFallback:false});
  const valid=['static-local-door-edge','static-walking-seam'].includes(p.status)&&p.unmarkedRoadSamples===0&&p.distanceMetres>0&&eq(p.path[0],a.point)&&eq(p.path.at(-1),b.point)&&p.districtTrace.every(d=>d===a.districtId);
  const proof=valid?{from:a,to:b,status:p.status,path:p.path,pathDigest:hash(p.path),distanceMetres:p.distanceMetres,tileTrace:p.tileTrace,districtTrace:p.districtTrace,unmarkedRoadSamples:0}:null;
  if(edgeCache.size>=3000)edgeCache.clear();edgeCache.set(key,proof);return proof;
 }
 function stationWalk(a,m){return proveOriginalDoorToMappedStation(world,{station:m,door:a,cityId:m.cityId,maxNodes:1600,allowAdjacent:true});}
 function search(origin,target){
  const sourceTile=world.at(...origin.point),targetTile=world.at(...target.point),directEligible=adjacent(sourceTile,targetTile),direct=directEligible?stationWalk(origin,target):null;
  if(direct?.distanceMetres>0)return {status:'original-direct-door-marker-static-only',segments:[],finalWalk:direct,directEligible,edgeChecks:0,visited:1,sourceNodes:1};
  const corridor=tileCorridor(origin,target,origin.districtId);if(corridor.reason)return {status:'unverified',reason:corridor.reason,directEligible};
  const all=corridor.tiles,sourceNodes=all.reduce((n,t)=>n+t.nodes.length,0),open=[{node:origin,segments:[],distance:0}],visited=new Map(),best=new Map([[origin.id,0]]);
  let edgeChecks=0,successfulEdges=0,finalAttempts=0;
  while(open.length&&visited.size<maxVisited&&edgeChecks<maxEdgeChecks){
   open.sort((a,b)=>a.distance+dist(a.node.point,target.point)/metre-b.distance-dist(b.node.point,target.point)/metre||a.node.id.localeCompare(b.node.id));const v=open.shift();
   if(visited.has(v.node.id))continue;visited.set(v.node.id,v.distance);
   if(v.segments.length&&adjacent(world.at(...v.node.point),targetTile)){finalAttempts++;const f=stationWalk(v.node,target);if(f?.distanceMetres>0)return {status:'original-multihop-door-marker-static-only',segments:v.segments,finalWalk:f,directEligible,edgeChecks,successfulEdges,visited:visited.size,sourceNodes,finalAttempts};}
   if(v.segments.length>=maxDoorHops)continue;
   const neighbors=all.filter(g=>adjacent(world.at(...v.node.point),g.tile)).flatMap(g=>g.nodes.filter(n=>n.id!==v.node.id&&!visited.has(n.id)&&!v.segments.some(e=>e.from.id===n.id)).sort((a,b)=>dist(v.node.point,a.point)+dist(a.point,target.point)-dist(v.node.point,b.point)-dist(b.point,target.point)||a.id.localeCompare(b.id)).slice(0,2));
   neighbors.sort((a,b)=>dist(v.node.point,a.point)+dist(a.point,target.point)-dist(v.node.point,b.point)-dist(b.point,target.point)||a.id.localeCompare(b.id));
   for(const n of neighbors){if(edgeChecks>=maxEdgeChecks)break;edgeChecks++;const p=edge(v.node,n);if(!p)continue;successfulEdges++;const cost=v.distance+p.distanceMetres;if(cost>=(best.get(n.id)??Infinity))continue;best.set(n.id,cost);open.push({node:n,segments:[...v.segments,p],distance:cost});}
  }
  // Public source door graph can be sparse. Try the same original source
  // ground/apron planner through a bounded, actually cardinal-connected
  // original tile corridor (no fabricated intermediate public door nodes).
  const a=blockCoords(origin.tileKey),b=blockCoords(target.tileKey),x0=Math.min(a.i,b.i),x1=Math.max(a.i,b.i),y0=Math.min(a.j,b.j),y1=Math.max(a.j,b.j);
  let corridorAttempts=0;
  for(const pad of [0,1]){
   if((x1-x0+1+2*pad)*(y1-y0+1+2*pad)>9)continue;
   const keys=[],frames=[];for(let i=x0-pad;i<=x1+pad;i++)for(let j=y0-pad;j<=y1+pad;j++){const tile=world.at(i*width+300,originY(j)+200);if(tile?.key!==undefined){keys.push(tile.key);frames.push({i,j,tileKey:tile.key});}}
   if(keys.length!==(x1-x0+1+2*pad)*(y1-y0+1+2*pad))continue;
   corridorAttempts++;const f=proveOriginalDoorToMappedStationAcrossBlocks(world,{station:target,door:origin,cityId:target.cityId,corridorTileKeys:keys,corridorTileFrames:frames,maxNodes:5000,maxAprons:3});
   if(f?.distanceMetres>0)return {status:'original-bounded-corridor-door-marker-static-only',segments:[],finalWalk:f,directEligible,edgeChecks,successfulEdges,visited:visited.size,sourceNodes,finalAttempts,corridorAttempts};
  }
  return {status:'unverified',reason:edgeChecks>=maxEdgeChecks||visited.size>=maxVisited?'bounded-original-door-graph-and-corridor-unknown':'original-connected-public-door-or-ground-corridor-marker-path-unverified',directEligible,edgeChecks,successfulEdges,visited:visited.size,sourceNodes,finalAttempts,corridorAttempts};
 }
 function sourceQuery(source){
  const id=source?.sourceBuildingId,districtId=source?.sourceDistrictId,known=districtRows.get(districtId)?.rows.find(r=>r.sourceEvidence?.sourceBuildingId===id)?.sourceEvidence;
  if(!fresh(districtId)||!known||!eq(known,source)||!source.originalPublicRegistryVerified)return null;
  const origin=publicDoor(world.at(...source.originalMarker),id,districtId);
  if(!origin||origin.buildingRecordDigest!==source.sourcePin.buildingRecordDigest||origin.entranceRecordDigest!==source.sourcePin.entranceRecordDigest)return null;
  const markers=(markersByDistrict.get(districtId)??[]).filter(m=>m.id!==origin.id&&dist(m.point,origin.point)>0).map(m=>({m,d:dist(m.point,origin.point)})).sort((a,b)=>a.d-b.d||a.m.id.localeCompare(b.m.id));
  const nearest=markers[0]??null;
  return {sourceBuildingId:id,districtId,sourceEvidenceDigest:source.sourceEvidenceDigest,origin,nearestMarker:nearest?.m??null,nearestDistanceWorldUnits:nearest?.d??null,revision,shardDigest:shards.get(districtId),priorOriginalBusProof:source.originalBusConnection.proof??null};
 }
 function review(q){
  const base={sourceBuildingId:q?.sourceBuildingId??null,districtId:q?.districtId??null,...auth};
  const source=districtRows.get(q?.districtId)?.rows.find(r=>r.sourceEvidence?.sourceBuildingId===q?.sourceBuildingId)?.sourceEvidence,actual=source&&sourceQuery(source);
  if(!actual||!eq(actual,q))return {...base,status:'original-current-campus-bus-source-pin-unverified',proof:null};
  const lower=q.nearestDistanceWorldUnits,band=lower===null?'no-source-marker-in-district':lower<=720?'0-720':lower<=2000?'720-2000':lower<=4000?'2000-4000':'over-4000',d={...base,band,nearestDistanceWorldUnits:lower,nearestMarkerId:q.nearestMarker?.id??null,sourceEvidenceDigest:q.sourceEvidenceDigest,revision,shardDigest:q.shardDigest};
  if(q.priorOriginalBusProof)return {...d,status:'prior-current-A32-source-marker-proof-retained',proof:q.priorOriginalBusProof,actualTravelTime:null};
  if(!q.nearestMarker||band==='2000-4000'||band==='over-4000')return {...d,status:'unverified',reason:'outside-current-bounded-source-expansion',proof:null};
  const found=search(q.origin,q.nearestMarker);
  if(!fresh(q.districtId))return {...d,status:'original-current-campus-bus-source-pin-stale',proof:null};
  if(!found.finalWalk)return {...d,...found,proof:null};
  const segments=found.segments,final=found.finalWalk,nodes=[q.origin,...segments.map(s=>s.to)],paths=[...segments.map(s=>s.path),final.path];
  if(!eq(paths[0][0],q.origin.point)||!eq(paths.at(-1).at(-1),q.nearestMarker.point)||paths.slice(1).some((p,i)=>!eq(paths[i].at(-1),p[0])))throw Error('original marker source path not continuous');
  const proof={originalSourceDoor:q.origin,originalStationMarker:q.nearestMarker,originalRoutePins:routes.get(q.nearestMarker.id),originalDoorNodes:nodes,segments,finalMarkerWalk:final,path:paths.flatMap((p,i)=>i?p.slice(1):p),staticDistanceMetres:segments.reduce((n,s)=>n+s.distanceMetres,0)+final.distanceMetres,actualRoadLipSamples:final.apronRoadSamples,staticOriginalDoorSegmentsUnmarkedRoadSamples:0,actualBoardingPermission:null,actualTravelTime:null,formalArrival:false};
  return {...d,status:found.status,directEligible:found.directEligible,edgeChecks:found.edgeChecks,successfulEdges:found.successfulEdges??0,visited:found.visited,sourceNodes:found.sourceNodes,finalAttempts:found.finalAttempts??0,corridorAttempts:found.corridorAttempts??0,proof:{...proof,proofDigest:hash(proof)}};
 }
 function reviewDistrict(id){
  if(!fresh(id))throw Error('current district source pins unverified');const d=districtRows.get(id),rows=d.rows.map(r=>{
   const q=sourceQuery(r.sourceEvidence);if(q)return review(q);
   const s=r.sourceEvidence,nearest=s&&pt(s.originalMarker)?(markersByDistrict.get(id)??[]).map(m=>({m,d:dist(m.point,s.originalMarker)})).sort((a,b)=>a.d-b.d||a.m.id.localeCompare(b.m.id))[0]:null,lower=nearest?.d??null,band=lower===null?'no-source-marker-in-district':lower<=720?'0-720':lower<=2000?'720-2000':lower<=4000?'2000-4000':'over-4000';
   return {sourceBuildingId:s?.sourceBuildingId??null,districtId:id,band,nearestDistanceWorldUnits:lower,nearestMarkerId:nearest?.m.id??null,status:'original-current-campus-bus-source-pin-unverified',proof:null,...auth};
  });
  const result={scope:'current-original-campus-bus-multihop-corridor-district-v2',districtId:id,cityId:d.cityId,revision,shardDigest:shards.get(id),sourceDistrictEvidenceDigest:hash(d),sourceCandidates:d.candidates,rows,...auth};
  return {...result,districtReviewDigest:hash(result)};
 }
 function validateCheckpoint(r){if(!r||!districtRows.has(r.districtId)||!fresh(r.districtId)||!eq(r.revision,revision)||r.shardDigest!==shards.get(r.districtId)||r.sourceDistrictEvidenceDigest!==hash(districtRows.get(r.districtId))||r.sourceCandidates!==districtRows.get(r.districtId).candidates||r.rows?.length!==r.sourceCandidates||r.scope!=='current-original-campus-bus-multihop-corridor-district-v2')return false;const {districtReviewDigest,...body}=r;return hash(body)===districtReviewDigest;}
 return Object.freeze({revision,districtIds:[...districtRows.keys()],sourceQuery,review,reviewDistrict,validateCheckpoint});
}

// Durable national directory and exact additional original path evidence.
// Unknown layers stay in the denominator; historical prior current A32
// proofs are identified separately, not rebranded as new corridor routes.
export function compactCampusBusExpansionEvidence(summary,checkpoints){
 if(summary?.scope!=='current-original-campus-bus-multihop-summary-v1'||summary.districts?.length!==296||checkpoints?.length!==296)throw Error('complete original campus expansion summary required');
 const refs=new Map(summary.districts.map(r=>[r.districtId,r.districtReviewDigest])),seen=new Set(),proofs=[];
 if(refs.size!==296)throw Error('duplicate original district source summary');
 for(const d of checkpoints){
  const {districtReviewDigest,...body}=d;if(seen.has(d.districtId)||refs.get(d.districtId)!==districtReviewDigest||hash(body)!==districtReviewDigest||!eq(d.revision,summary.revision))throw Error('original district expansion checkpoint mismatch');seen.add(d.districtId);
  for(const r of d.rows)if(r.proof&&r.status!=='prior-current-A32-source-marker-proof-retained'){const {proofDigest,...p}=r.proof;if(hash(p)!==proofDigest||r.proof.formalArrival!==false||!eq(r.revision,summary.revision))throw Error('original new path proof digest mismatch');proofs.push(r);}
 }
 if(proofs.length!==summary.added)throw Error('original additional route source proof count mismatch');
 const {districts,...body}=summary,columns=['districtId','cityId','sourceCandidates','districtReviewDigest','prior','added'];
 return {summary:{...body,scope:'current-original-campus-bus-expansion-durable-summary-v1',sourceSummaryDigest:hash(summary),districtColumns:columns,districts:districts.map(d=>columns.map(k=>d[k]))},proofs:{scope:'current-original-campus-bus-expansion-durable-new-proofs-v1',revision:summary.revision,sourceSummaryDigest:hash(summary),proofs,...auth}};
}
