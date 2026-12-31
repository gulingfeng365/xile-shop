// Multi-target original source walking choices from the already existing B
// bounded multi-block graph. One actual C source home is never substituted
// for another; no new graph engine or formal route is created.
import {createHash} from 'node:crypto';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {routeGraph} from './xl-map-02-b-route-graph.mjs';
import {proveWithinBlock} from './xl-map-02-b-seams.mjs';
import {isOriginalPaintedFootway} from './xl-map-02-b-admin-road.mjs';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const eq=(a,b)=>{try{return a!==undefined&&b!==undefined&&hash(a)===hash(b)}catch{return false}};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const district=p=>districtAtKm(p.map(x=>x/pixelsPerKm));
const failure=reason=>({status:'unverified',reason,path:null,recommendationEligible:false,formalArrival:false,employmentVerified:null,serviceCapacity:null,indoorAdmission:null,rights:null,actualTravelTime:null});
export function originalWalkingGraphDigest(row){const g=row?.graph;return g&&g.districtId===row?.districtId&&Array.isArray(g.nodes)&&Array.isArray(g.edges)&&g.nodes.length<=64&&g.edges.length<=512?hash([g.districtId,g.centerTile,g.nodes,g.edges,row.baseGraphDigest??null,row.attachmentPins??[]]):null;}
export function createMultiHopCommuteChoices(world,{index,registry,registryPin,localService,graphRows,expectedBaseDigest,readCurrentPins,readCurrentGraph}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||!localService?.sourceEndpoint||!Array.isArray(graphRows)||graphRows.length!==296||!sha(expectedBaseDigest)||typeof readCurrentPins!=='function'||typeof readCurrentGraph!=='function')throw Error('exact original A source and B graph owner pins required');
 const rows=new Map(graphRows.map(r=>[r.districtId,r])),sourcePin={...index.pin},shards=new Map(index.shards.map(s=>[s.districtId,s]));if(rows.size!==296||shards.size!==296)throw Error('incomplete original district graph samples');
 function current(q){try{const p=readCurrentPins();return q?.expectedBaseDigest===expectedBaseDigest&&q.registryDigest===registryPin.registryDigest&&p.baseDigest===expectedBaseDigest&&p.registryPin.registryDigest===registryPin.registryDigest&&eq(p.index.pin,sourcePin)?p:null}catch{return null}}
 function query(originId,destinationId,districtId){
  const row=rows.get(districtId),graphDigest=originalWalkingGraphDigest(row),shard=shards.get(districtId),page=registry.readDistrictPin({...registryPin,districtId}),local=localService.query(originId,destinationId);
  if(!graphDigest||!page||!shard||!local||!row.graph.nodes.some(n=>n.id===originId)||!row.graph.nodes.some(n=>n.id===destinationId))return null;
  return {...local,districtId,graphDigest,shardDigest:shard.digest,districtPageDigest:page.districtDigest,expectedBaseDigest,registryDigest:registryPin.registryDigest};
 }
 function prove(q){
  const now=current(q);if(!now||!sha(q.graphDigest)||!sha(q.shardDigest)||!sha(q.districtPageDigest))return failure('candidate-base-or-original-graph-pin-unverified');
  const row=rows.get(q.districtId),g=row?.graph,localDigest=originalWalkingGraphDigest(row),oldShard=shards.get(q.districtId),page=registry.readDistrictPin({...registryPin,districtId:q.districtId,expectedDistrictDigest:q.districtPageDigest});
  let freshGraph;try{freshGraph=readCurrentGraph(q.districtId)}catch{}
  if(!g||localDigest!==q.graphDigest||originalWalkingGraphDigest(freshGraph)!==q.graphDigest||!oldShard||oldShard.digest!==q.shardDigest||now.index.shards.find(s=>s.districtId===q.districtId)?.digest!==q.shardDigest||!page)return failure('original-local-graph-shard-or-page-pin-changed');
  const from=localService.sourceEndpoint(q.from,'home'),to=localService.sourceEndpoint(q.to,'destination');
  if(!from||!to||from.id===to.id||dist(from.point,to.point)===0||from.districtId!==q.districtId||to.districtId!==q.districtId)return failure('original-home-or-destination-owner-pin-unverified');
  const path=routeGraph(g,from.id,to.id);if(!path||!eq(path.path[0],from.point)||!eq(path.path.at(-1),to.point)||!(path.distanceMetres>0))return failure('exact-original-graph-route-unverified');
  const nodes=new Map(g.nodes.map(n=>[n.id,n])),edgeProofPins=[];
  for(const id of path.nodeIds){const n=nodes.get(id),t=n&&world.at(...n.point);if(!n||n.districtId!==q.districtId||district(n.point)!==q.districtId||t?.key!==n.tileKey||!t.lots?.some(l=>l.plotId===id&&l.use)||!eq(t.stops?.[id]?.slice(0,2),n.point))return failure('original-graph-node-changed');}
  for(let i=1;i<path.nodeIds.length;i++){
   const a=path.nodeIds[i-1],b=path.nodeIds[i],e=g.edges.find(e=>e.from===a&&e.to===b||e.from===b&&e.to===a);
   if(!e||!['static-local-door-edge','static-walking-seam'].includes(e.kind)||!eq(e.path[0],nodes.get(e.from).point)||!eq(e.path.at(-1),nodes.get(e.to).point))return failure('original-graph-edge-unverified');
   edgeProofPins.push({from:a,to:b,kind:e.kind,sourceEdgeDigest:hash(e)});
  }
  let length=0,painted=0,zebras=0,clearOffRoad=0;
  for(let i=1;i<path.path.length;i++){
   const a=path.path[i-1],b=path.path[i],d=dist(a,b);length+=d;const n=Math.max(1,Math.ceil(d));
   for(let k=0;k<=n;k++){const p=a.map((v,j)=>v+(b[j]-v)*k/n),t=world.at(...p);if(!t||district(p)!==q.districtId||blocker('street',...p,world,true)||pedestrianRoadPlace(t,...p)==='road')return failure('original-graph-ground-or-domain-unverified');if(pedestrianRoadPlace(t,...p)==='zebra')zebras++;else if(isOriginalPaintedFootway(world,p))painted++;else clearOffRoad++;}
  }
  if(Math.abs(length/metre-path.distanceMetres)>1e-6)return failure('original-graph-distance-pin-mismatch');
  let endGraph;try{endGraph=readCurrentGraph(q.districtId)}catch{}const end=current(q);if(!end||originalWalkingGraphDigest(endGraph)!==q.graphDigest||end.index.shards.find(s=>s.districtId===q.districtId)?.digest!==q.shardDigest)return failure('local-graph-pin-changed-during-proof');
  const result={status:'static-original-graph-commute-candidate',baseGraphDigest:row.baseGraphDigest??q.graphDigest,attachmentPins:(row.attachmentPins??[]).filter(p=>path.nodeIds.includes(p.sourceId)),sourcePin,registryDigest:registryPin.registryDigest,candidateBaseDigest:expectedBaseDigest,districtId:q.districtId,districtPageDigest:q.districtPageDigest,shardDigest:q.shardDigest,graphDigest:q.graphDigest,from,to,nodeIds:path.nodeIds,edgeProofPins,edgeKinds:path.edgeKinds,hopCount:edgeProofPins.length,multihop:edgeProofPins.length>1,crossBlockHops:edgeProofPins.filter(e=>e.kind==='static-walking-seam').length,path:path.path,pathDigest:hash(path.path),distanceMetres:length/metre,surfaceSamples:{painted,markedZebra:zebras,clearOffRoad,unmarkedRoad:0},formalArrival:false,recommendationEligible:false,actualTravelTime:null,employmentVerified:null,serviceCapacity:null,rights:null,indoorAdmission:null,dynamicSignalCompliance:null};
  return {...result,proofDigest:hash(result)};
 }
 return Object.freeze({query,prove});
}
// Attach actual C/D original source doors (not nearest replacement homes) to
// the same original mapped block through the existing B exact local-door
// connector. The original graph and its proven inter-block edges are kept
// verbatim; attachments have their own source/edge pins and remain static.
export function attachOriginalOwnerDoorsToWalkingGraphs(world,{graphRows,sourceDirectory,registry,registryPin,localService,maxAttachmentsPerDistrict=16,maxAttemptsPerDoor=3,maxNodes=1600}={}){
 if(graphRows?.length!==296||sourceDirectory?.scope!=='original-A-public-source-pages-only'||!eq(sourceDirectory.registryPin,registryPin)||!registry?.summary(registryPin)||!localService?.sourceEndpoint||!Number.isSafeInteger(maxAttachmentsPerDistrict)||maxAttachmentsPerDistrict<1||maxAttachmentsPerDistrict>24||!Number.isSafeInteger(maxAttemptsPerDoor)||maxAttemptsPerDoor<1||maxAttemptsPerDoor>4||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)throw Error('bounded original owner-door graph attachment required');
 const homes=new Map(),destinations=new Map();for(const [rows,g] of [[sourceDirectory.homes,homes],[sourceDirectory.destinations,destinations]])for(const r of rows){const a=g.get(r.districtId)??[];a.push(r);g.set(r.districtId,a)}
 return graphRows.map(row=>{
  const baseGraphDigest=originalWalkingGraphDigest(row);if(!baseGraphDigest)return {...row,baseGraphDigest:null,attachmentPins:[],attachmentAttempts:[]};
  const g=row.graph,baseNodes=g.nodes.filter(n=>n.districtId===row.districtId),nodes=[...g.nodes],edges=[...g.edges],present=new Set(nodes.map(n=>n.id)),tiles=new Map();
  for(const n of baseNodes){const t=world.at(...n.point);if(t?.key===n.tileKey)tiles.set(t.key,t);}
  const byTile=new Map();for(const n of baseNodes){const a=byTile.get(n.tileKey)??[];a.push(n);byTile.set(n.tileKey,a)}
  function sourceCandidates(rows,role){const out=[];for(const r of rows){if(present.has(r.id)||!tiles.size)continue;
   if(![...tiles.values()].some(t=>r.point[0]>=t.x&&r.point[0]<=t.x+840&&r.point[1]>=t.y&&r.point[1]<=t.y+880))continue;
   const t=world.at(...r.point),near=byTile.get(t?.key);if(!near||!localService.originalEndpointGround(r.id,r.point,t.key))continue;
   const targets=near.map(n=>({n,d:dist(r.point,n.point)})).sort((a,b)=>a.d-b.d||a.n.id.localeCompare(b.n.id));out.push({r,role,targets,d:targets[0].d});
  }return out.sort((a,b)=>a.d-b.d||a.r.id.localeCompare(b.r.id));}
  const h=sourceCandidates(homes.get(row.districtId)??[],'home'),d=sourceCandidates(destinations.get(row.districtId)??[],'destination'),ordered=[];
  // Balanced real source roles; preserve explicitly bounded unknowns.
  for(let i=0;i<Math.max(h.length,d.length)&&ordered.length<maxAttachmentsPerDistrict;i++){if(h[i])ordered.push(h[i]);if(d[i]&&ordered.length<maxAttachmentsPerDistrict)ordered.push(d[i]);}
  const attachmentPins=[],attempts=[];
  for(const c of ordered){
   const b=registry.readObject({...registryPin,id:c.r.id,kind:'building'}),q=b&&{id:c.r.id,buildingRecordDigest:b.recordDigest,entranceRecordDigest:c.r.entranceRecordDigest},owner=q&&localService.sourceEndpoint(q,c.role);if(!owner||!eq(owner.point,c.r.point)||!byTile.has(owner.tileKey)||owner.districtId!==row.districtId){attempts.push({id:c.r.id,role:c.role,status:'unverified',reason:'original-owner-door-unverified'});continue;}
   const from={id:owner.id,point:owner.point,tileKey:owner.tileKey,districtId:owner.districtId};let proof=null;
   for(const {n} of c.targets.slice(0,maxAttemptsPerDoor)){
    if(eq(from.point,n.point))continue;const r=proveWithinBlock(world,{from,to:n,maxNodes});if(r.status==='static-local-door-edge'&&r.distanceMetres>0&&r.unmarkedRoadSamples===0){proof={r,n};break;}
   }
   if(!proof){attempts.push({id:owner.id,role:c.role,status:'unverified',reason:'original-local-attachment-unverified'});continue;}
   const e={from:from.id,to:proof.n.id,kind:'static-local-door-edge',path:proof.r.path,distanceMetres:proof.r.distanceMetres};nodes.push(from);edges.push(e);present.add(from.id);attachmentPins.push({sourceId:from.id,sourceRole:c.role,buildingRecordDigest:owner.buildingRecordDigest,entranceRecordDigest:owner.entranceRecordDigest,baseNodeId:proof.n.id,sourceEdgeDigest:hash(e)});attempts.push({id:owner.id,role:c.role,status:'static-original-local-attachment'});
  }
  return {...row,graph:{...g,nodes,edges},baseGraphDigest,attachmentPins,attachmentAttempts:attempts,unattemptedOwnerDoors:Math.max(0,h.length+d.length-ordered.length)};
 });
}
// Source graph nodes are intersected with the exact original C/D public
// source directory. No nearest/foreign home substitution. Return distinct
// real same-home destination options and unknown districts explicitly.
export function scanOriginalGraphCommuteChoices({index,graphRows,sourceDirectory,service,maxPairsPerDistrict=48}={}){
 if(index?.shards?.length!==296||graphRows?.length!==296||sourceDirectory?.scope!=='original-A-public-source-pages-only'||!service?.prove||!Number.isSafeInteger(maxPairsPerDistrict)||maxPairsPerDistrict<1||maxPairsPerDistrict>128)throw Error('bounded source graph scan required');
 const homes=new Map(sourceDirectory.homes.map(r=>[r.id,r])),destinations=new Map(sourceDirectory.destinations.map(r=>[r.id,r]));
 return graphRows.map(row=>{
  const g=row.graph,base={districtId:row.districtId,cityId:row.cityId,stateId:row.stateId,completeDistrictCoverage:false,formalArrival:false,recommendationEligible:false};
  if(!g)return {...base,status:'unverified',reason:'original-graph-missing',origins:[],attemptedPairs:0};
  const nodes=g.nodes.filter(n=>n.districtId===row.districtId);
  const sourceHomes=nodes.filter(n=>homes.get(n.id)?.districtId===row.districtId&&eq(homes.get(n.id).point,n.point)),sourceDestinations=nodes.filter(n=>destinations.get(n.id)?.districtId===row.districtId&&eq(destinations.get(n.id).point,n.point));
  const selected=sourceHomes.flatMap(h=>sourceDestinations.map(d=>({h,d,lowerBound:dist(h.point,d.point)}))).sort((a,b)=>a.lowerBound-b.lowerBound||a.h.id.localeCompare(b.h.id)||a.d.id.localeCompare(b.d.id));
  const byHome=new Map(sourceHomes.map(h=>[h.id,{originId:h.id,attempts:[],options:[]}])) ;
  for(const x of selected.slice(0,maxPairsPerDistrict)){const q=service.query(x.h.id,x.d.id,row.districtId),r=q?service.prove(q):failure('original-owner-source-pin-unverified'),home=byHome.get(x.h.id);home.attempts.push({destinationId:x.d.id,status:r.status,reason:r.reason??null});if(r.proofDigest&&!home.options.some(o=>o.pathDigest===r.pathDigest||o.to.id===r.to.id))home.options.push(r);}
  const origins=[...byHome.values()].map(h=>({...h,options:h.options.sort((a,b)=>a.distanceMetres-b.distanceMetres||a.to.id.localeCompare(b.to.id))}));
  return {...base,status:origins.some(h=>h.options.length)?'static-original-graph-source-samples-only':'unverified',reason:origins.some(h=>h.options.length)?null:!sourceHomes.length||!sourceDestinations.length?'no-exact-original-owner-graph-nodes':'no-proved-original-same-district-graph-route',sourceHomeNodes:sourceHomes.length,sourceDestinationNodes:sourceDestinations.length,sourcePairCount:selected.length,attemptedPairs:Math.min(selected.length,maxPairsPerDistrict),origins};
 });
}
export function readExactGraphOriginChoices({rows,service,originId,districtId,category,expectedBaseDigest,registryDigest,limit=4}={}){
 if(!Array.isArray(rows)||!service?.prove||typeof originId!=='string'||!sha(expectedBaseDigest)||!sha(registryDigest)||!Number.isSafeInteger(limit)||limit<1||limit>8)return {...failure('exact-original-home-query-required'),options:[]};
 const row=rows.find(r=>r.districtId===districtId),source=row?.origins.find(h=>h.originId===originId);
 if(!source)return {...failure('no-graph-sample-for-exact-original-home'),options:[]};
 const originals=source.options.filter(p=>category===undefined||(p.to.selectionCategory??p.to.category)===category),options=[];
 for(const p of originals){if(p.candidateBaseDigest!==expectedBaseDigest||p.registryDigest!==registryDigest)continue;const q=service.query(p.from.id,p.to.id,districtId),r=q&&service.prove(q);if(r?.proofDigest===p.proofDigest)options.push(r);}
 if(!options.length)return {...failure(originals.length?'original-graph-choice-source-stale':'no-original-target-proof-for-exact-home'),options:[]};
 options.sort((a,b)=>a.distanceMetres-b.distanceMetres||a.to.id.localeCompare(b.to.id));
 return {status:'static-original-graph-choices-only',originId,districtId,category:category??null,ranking:'verified-walking-length-among-exact-original-graph-target-samples',options:options.slice(0,limit).map((p,i)=>({rank:i+1,proof:p})),formalArrival:false,recommendationEligible:false,actualTravelTime:null,employmentVerified:null,serviceCapacity:null,rights:null,indoorAdmission:null};
}
