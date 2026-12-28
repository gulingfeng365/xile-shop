// Original A persisted public source pages, original route record owner and
// B's exact painted boundary edges. An edge or two independent local door
// walks never become a complete route without exact connecting paths.
import {createHash} from 'node:crypto';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {inland} from '../../site/city2d-nation.js';
import {routes} from '../../site/city2d-nation-data.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {isOriginalPaintedFootway} from './xl-map-02-b-admin-road.mjs';
import {compileCrossDistrictCandidate} from './xl-map-02-b-cross-graph.mjs';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const bucket=id=>createHash('sha256').update(id).digest('hex').slice(0,2);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const eq=(a,b)=>{try{return a!==undefined&&b!==undefined&&hash(a)===hash(b)}catch{return false}};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const km=p=>p.map(x=>x/pixelsPerKm),district=p=>districtAtKm(km(p));
const roadById=new Map(routes.map(r=>[r[3],r[2]]));
const destinationCategories=new Set(['education','healthcare','office','retail','civic','industrial','freight-logistics','transport']);
const fail=(reason,extra={})=>({status:'unverified',reason,...extra,path:null,recommendationEligible:false,formalArrival:false,employmentVerified:null,serviceCapacity:null,operatingTransit:null,seat:null,fares:null,actualTravelTime:null,indoorAdmission:null,rights:null});
// Read the already generated A public registry pages and group record lookup
// by actual archive hash bucket, keeping the bounded reader cache effective.
// No source coordinates confer legal authority or a physical tile until the
// map and original owner source records are independently re-read.
export function collectOriginalBoundaryDoorSources({index,registry,registryPin}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest)throw Error('exact original A registry pages required');
 const ids=new Map(),districtPins=new Map(),unavailableDistricts=[];
 for(const s of index.shards){
  const pin=registry.readDistrictPin({...registryPin,districtId:s.districtId});if(!pin){unavailableDistricts.push(s.districtId);continue;}
  districtPins.set(s.districtId,pin);let offset=0;
  do{
   const p=registry.readDistrict({...registryPin,districtId:s.districtId,kind:'public-entrance',expectedDistrictDigest:pin.districtDigest,offset,limit:200});
   if(!p||p.districtDigest!==pin.districtDigest||!Array.isArray(p.records)){unavailableDistricts.push(s.districtId);break;}
   for(const r of p.records){if(r.kind!=='public-entrance'||r.status!=='source-record'||!sha(r.recordDigest))continue;if(ids.has(r.id)&&ids.get(r.id)!==r.recordDigest)throw Error('ambiguous original public entrance pin');ids.set(r.id,r.recordDigest);}
   offset=p.nextOffset;if(offset!==null&&(!Number.isSafeInteger(offset)||offset<=p.offset))throw Error('invalid original registry page cursor');
  }while(offset!==null);
 }
 const sourceIds=[...ids.keys()].map(id=>({id,bucket:bucket(id)})).sort((a,b)=>a.bucket.localeCompare(b.bucket)||a.id.localeCompare(b.id)).map(r=>r.id),homes=[],destinations=[];let unknown=0;
 for(const id of sourceIds){
  const r=registry.readObject({...registryPin,id,kind:'public-entrance',expectedRecordDigest:ids.get(id)});
  if(r?.status!=='source-record'||r.geometry?.type!=='Point'||r.geometry.frame!=='world-units'||!point(r.geometry.coordinates)||r.districtIds?.length!==1||!districtPins.has(r.districtIds[0])||unavailableDistricts.includes(r.districtIds[0])){unknown++;continue;}
  const publicRow={id:r.id,point:r.geometry.coordinates,districtId:r.districtIds[0],category:r.category,entranceRecordDigest:r.recordDigest,sourceClaims:r.claims.map(c=>({owner:c.owner,sourceCommit:c.sourceCommit}))};
  if(r.category==='residential'&&r.claims.some(c=>c.owner==='C-residential'))homes.push(publicRow);
  else if(destinationCategories.has(r.category)&&r.claims.some(c=>c.owner==='D-nonresidential'))destinations.push(publicRow);
 }
 return {scope:'original-A-public-source-pages-only',registryPin,districtPins:[...districtPins.values()],unavailableDistricts:[...new Set(unavailableDistricts)],publicEntranceRefs:ids.size,unknownEntranceRecords:unknown,homes,destinations,formalCompleteness:false};
}
export function readOriginalRoadRecordPin(registry,registryPin,id,expectedRecordDigest){
 const raw=roadById.get(id),r=raw&&registry.readObject({...registryPin,id,kind:'road-segment',...(expectedRecordDigest?{expectedRecordDigest}:{})});
 if(r?.status!=='source-record'||r.geometry?.type!=='LineString'||r.geometry.frame!=='XL-KM-SE-1'||!r.claims.some(c=>c.owner==='original-road-catalogue')||!eq(r.geometry.coordinates,raw))return null;
 return {id:r.id,recordDigest:r.recordDigest,geometryRevision:r.geometryRevision,sourceClaims:r.claims.map(c=>({owner:c.owner,sourceCommit:c.sourceCommit})),sourcePathDigest:hash(raw)};
}
function sweep(a,b,visit){const n=Math.max(1,Math.ceil(distance(a,b)));for(let k=0;k<=n;k++)if(!visit(a.map((v,i)=>v+(b[i]-v)*k/n)))return false;return true;}
export function proveOriginalLocalPaintedConnector(world,q,{maxUnits=8192,maxNodes=2400}={}){
 if(!Number.isSafeInteger(maxUnits)||maxUnits<1||maxUnits>8192||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)return null;
 const from=q?.from,to=q?.to;if(!from||!to)return null;const a=from.point,b=to.point,door=from.kind==='door'?from:to.kind==='door'?to:null;
 if(!door||!point(a)||!point(b)||distance(a,b)>maxUnits)return null;
 const doorTile=world.at(...door.point),other=door===from?to:from;
 if(!doorTile?.lots?.some(l=>l.plotId===door.id&&l.use)||!eq(doorTile.stops?.[door.id]?.slice(0,2),door.point)||district(door.point)!==q.districtId||district(other.point)!==q.districtId||!isOriginalPaintedFootway(world,other.point))return null;
 const pad=840,bounds=[Math.min(a[0],b[0])-pad,Math.min(a[1],b[1])-pad,Math.max(a[0],b[0])+pad,Math.max(a[1],b[1])+pad];
 function passable(x,y){
  const p=[x,y],t=world.at(x,y);
  if(x<bounds[0]||y<bounds[1]||x>bounds[2]||y>bounds[3]||distance(a,p)+distance(p,b)>maxUnits*1.15||district(p)!==q.districtId||!inland(...km(p))||!t||blocker('street',x,y,world,true)||pedestrianRoadPlace(t,x,y)==='road')return false;
  // Original short clear doorstep ground on the mapped door tile, then
  // actual painted original footway/marked crossings only. Empty terrain,
  // bare land and road-centre corridors are not a substitute connector.
  return isOriginalPaintedFootway(world,p)||t.key===doorTile?.key&&distance(p,door.point)<=160;
 }
 if(!passable(...a)||!passable(...b))return null;
 const verify=path=>{let n=0;for(let i=1;i<path.length;i++){n+=distance(path[i-1],path[i]);if(n>maxUnits||!sweep(path[i-1],path[i],p=>passable(...p)))return null;}return n>0?n:null;};
 let path=[a,b],length=verify(path);
 if(length===null){
  for(const cell of [12,8]){
   const guide=findFootPath(a,b,{width:world.w,cell,maxNodes,passable,edgePassable:(x,y,u,v)=>sweep([x,y],[u,v],p=>passable(...p)),costAt:(x,y)=>pedestrianWalkingPenalty(world.at(x,y),x,y)});
   if(!guide?.length)continue;
   path=[a,...guide,b].filter((p,i,all)=>!i||!eq(p,all[i-1]));length=verify(path);if(length!==null)break;
  }
 }
 if(length===null||path.length>1024)return null;
 return {...q,scope:'B-original-static-painted-footway-connector',path,pathDigest:hash(path),lengthUnits:length,ownerAuthorityVerified:false,formalArrival:false};
}
export function createCrossDistrictCommuteProof(world,{graph,index,registry,registryPin,localService,expectedBaseDigest,readCurrentPins,maxConnectorUnits=8192,maxNodes=2400}={}){
 if(!graph?.summary||index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||!localService?.query||typeof localService.sourceEndpoint!=='function'||!sha(expectedBaseDigest)||typeof readCurrentPins!=='function'||!Number.isSafeInteger(maxConnectorUnits)||maxConnectorUnits<1||maxConnectorUnits>8192||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)throw Error('exact A original registry, road and candidate pins required');
 const sourcePin={...index.pin};
 function current(q){try{const p=readCurrentPins();return q?.expectedBaseDigest===expectedBaseDigest&&q.registryDigest===registryPin.registryDigest&&p.baseDigest===expectedBaseDigest&&p.registryPin.registryDigest===registryPin.registryDigest&&eq(p.index.pin,sourcePin)?p:null}catch{return null}}
 function edgeSource(edgeId,edgeDigest){
  const edge=graph.readEdge(edgeId,index,edgeDigest??null),row=edge?.row?.footway,road=row&&readOriginalRoadRecordPin(registry,registryPin,row.routeId);
  if(!edge||!row||!road)return null;
  const districtPagePins=edge.row.districtIds.map(d=>registry.readDistrictPin({...registryPin,districtId:d}));if(districtPagePins.some(x=>!x))return null;
  return {edge,road,districtPagePins:districtPagePins.map(p=>({districtId:p.districtId,districtDigest:p.districtDigest}))};
 }
 function query(originId,destinationId,edgeId){
  const q=localService.query(originId,destinationId),source=edgeSource(edgeId);if(!q||!source)return null;
  return {...q,edgeId,edgeDigest:source.edge.digest,road:source.road,districtPagePins:source.districtPagePins,edgeShardPins:source.edge.pin.shards,expectedBaseDigest,registryDigest:registryPin.registryDigest};
 }
 function prove(q){
  if(!current(q)||!sha(q.edgeDigest)||!sha(q.road?.recordDigest))return fail('candidate-base-or-source-pin-unverified');
  if(q.originLocalProof&&(!localService.verifyPrior(q.originLocalProof)||q.originLocalProof.from.id!==q.from?.id))return fail('original-local-origin-proof-stale-or-foreign');
  const a=localService.sourceEndpoint(q.from,'home'),b=localService.sourceEndpoint(q.to,'destination'),source=edgeSource(q.edgeId,q.edgeDigest);
  if(!a||!b||a.id===b.id||!source||!eq(q.road,source.road)||!eq(q.districtPagePins,source.districtPagePins)||!eq(q.edgeShardPins,source.edge.pin.shards)||a.districtId===b.districtId||!source.edge.row.districtIds.includes(a.districtId)||!source.edge.row.districtIds.includes(b.districtId))return fail('original-home-destination-or-boundary-owner-pin-unverified');
  const original=source.edge.row.footway,edgePath=original.fromDistrict===a.districtId?original.path:[...original.path].reverse();
  const edgeEvidence={edgeId:source.edge.id,edgeDigest:source.edge.digest,road:source.road,districtPagePins:source.districtPagePins,edgeShardPins:q.edgeShardPins,sourceBoundaryPath:edgePath,formalArrival:false};
  const lowerBounds={originToBoundaryMetres:distance(a.point,edgePath[0])/metre,boundaryToDestinationMetres:distance(edgePath.at(-1),b.point)/metre};
  if(lowerBounds.originToBoundaryMetres*metre>maxConnectorUnits||lowerBounds.boundaryToDestinationMetres*metre>maxConnectorUnits)return fail('original-door-to-boundary-outside-bounded-connector',{edgeEvidence,straightLineLowerBounds:lowerBounds});
  if(!sweep(edgePath[0],edgePath.at(-1),p=>isOriginalPaintedFootway(world,p)&&inland(...km(p))))return fail('original-painted-boundary-ground-changed',{edgeEvidence});
  const connectors=[],from={kind:'door',id:a.id,point:a.point},to={kind:'door',id:b.id,point:b.point};
  const candidate=compileCrossDistrictCandidate(world,{graph,index,from,to,directEdge:{edgeId:q.edgeId,edgeDigest:q.edgeDigest},connectorMaxUnits:maxConnectorUnits,ownerRead:request=>{
   const p=proveOriginalLocalPaintedConnector(world,request,{maxUnits:maxConnectorUnits,maxNodes});if(p)connectors.push(p);return p;
  }});
  const now=current(q);if(!now||source.edge.pin.shards.some(p=>now.index.shards.find(s=>s.districtId===p.districtId)?.digest!==p.digest)||!edgeSource(q.edgeId,q.edgeDigest))return fail('original-boundary-or-shard-pin-changed');
  if(candidate.status!=='complete-static-candidate-only'||!Array.isArray(candidate.path)||connectors.length!==2||!eq(candidate.path[0],a.point)||!eq(candidate.path.at(-1),b.point))return fail(candidate.reason??'complete-original-connector-unverified',{edgeEvidence,straightLineLowerBounds:lowerBounds,partialConnectorEvidence:connectors.map(c=>({districtId:c.districtId,from:c.from,to:c.to,pathDigest:c.pathDigest,lengthUnits:c.lengthUnits})),failedGap:candidate.failedGap??null});
  const result={status:'complete-static-original-cross-district-candidate-only',originLocalProofRef:q.originLocalProof?{proofDigest:q.originLocalProof.proofDigest,pathDigest:q.originLocalProof.pathDigest,usedAsOriginIdentityOnly:true}:null,sourcePin,registryDigest:registryPin.registryDigest,candidateBaseDigest:expectedBaseDigest,origin:a,destination:b,edgeEvidence,connectors,path:candidate.path,pathDigest:hash(candidate.path),distanceMetres:candidate.path.slice(1).reduce((n,p,i)=>n+distance(candidate.path[i],p),0)/metre,
   ownerAuthorityVerified:false,recommendationEligible:false,formalArrival:false,employmentVerified:null,serviceCapacity:null,operatingTransit:null,seat:null,fares:null,actualTravelTime:null,indoorAdmission:null,rights:null};return {...result,proofDigest:hash(result)};
 }
 function queryFromLocalProof(p,destinationId,edgeId){
  if(!localService.verifyPrior?.(p))return null;const q=query(p.from.id,destinationId,edgeId);return q?{...q,originLocalProof:structuredClone(p)}:null;
 }
 function readBoundaryChain(q){
  if(!current(q))return fail('candidate-base-or-source-pin-unverified');
  if(q.originLocalProof&&(!localService.verifyPrior(q.originLocalProof)||q.originLocalProof.from.id!==q.from?.id))return fail('original-local-origin-proof-stale-or-foreign');
  const a=localService.sourceEndpoint(q.from,'home'),b=localService.sourceEndpoint(q.to,'destination');if(!a||!b||a.id===b.id||a.districtId===b.districtId)return fail('original-cross-district-origin-or-destination-unverified');
  const chain=graph.chain(a.districtId,b.districtId,'footway',index);if(chain.status!=='boundary-evidence-only')return fail(chain.reason??'no-original-boundary-chain');
  const edges=[];for(const e of chain.edges){const s=edgeSource(e.edgeId,e.edgeDigest);if(!s)return fail('original-road-or-persistent-page-pin-unverified');edges.push({...e,road:s.road,districtPagePins:s.districtPagePins,edgeShardPins:s.edge.pin.shards});}
  const now=current(q);if(!now||edges.some(e=>e.edgeShardPins.some(p=>now.index.shards.find(s=>s.districtId===p.districtId)?.digest!==p.digest)))return fail('original-boundary-or-shard-pin-changed');
  return {...fail('source-boundary-gaps-not-proved'),status:'source-boundary-edge-chain-only',origin:a,destination:b,edges,missingConnectors:chain.gaps,path:null,completeRoute:false,registryDigest:registryPin.registryDigest,candidateBaseDigest:expectedBaseDigest};
 }
 return Object.freeze({query,prove,queryFromLocalProof,readBoundaryChain,edgeSource,maxConnectorUnits,destinationCategory:(id,fallback)=>localService.sourceDestinationCategory(id,fallback)});
}
export function scanOriginalBoundaryCommuteCoverage({graph,index,sourceDirectory,service,maxPairsPerDirection=3}={}){
 if(index?.shards?.length!==296||!graph?.summary||sourceDirectory?.scope!=='original-A-public-source-pages-only'||!service?.prove||!Number.isSafeInteger(maxPairsPerDirection)||maxPairsPerDirection<1||maxPairsPerDirection>8)throw Error('bounded original source boundary scan required');
 const homes=new Map(),destinations=new Map();for(const [rows,groups] of [[sourceDirectory.homes,homes],[sourceDirectory.destinations,destinations]])for(const r of rows){const a=groups.get(r.districtId)??[];a.push(r);groups.set(r.districtId,a);}
 const nearest=(rows,p)=>rows.map(r=>({...r,lowerBoundUnits:distance(r.point,p)})).sort((a,b)=>a.lowerBoundUnits-b.lowerBoundUnits||a.id.localeCompare(b.id));
 return graph.summary(index).rows.map(row=>{
  const pinned=graph.readEdge(row.id,index,row.digest);const base={edgeId:row.id,edgeDigest:row.digest,districtIds:pinned?.row?.districtIds??[],originalStaticFootway:row.footway,formalArrival:false,recommendationEligible:false};
  if(!row.footway)return {...base,status:'unverified',reason:row.reason??'no-original-painted-boundary',directions:[]};
  const s=service.edgeSource(row.id,row.digest);if(!s)return {...base,status:'unverified',reason:'original-road-or-persistent-page-pin-unverified',directions:[]};
  const m=s.edge.row.footway,directions=[];
  for(const [originDistrict,destinationDistrict,from,to] of [[m.fromDistrict,m.toDistrict,m.path[0],m.path.at(-1)],[m.toDistrict,m.fromDistrict,m.path.at(-1),m.path[0]]]){
   const a=nearest(homes.get(originDistrict)??[],from),b=nearest((destinations.get(destinationDistrict)??[]).map(r=>({...r,category:service.destinationCategory(r.id,r.category)})),to),nearA=a.filter(x=>x.lowerBoundUnits<=service.maxConnectorUnits),nearB=b.filter(x=>x.lowerBoundUnits<=service.maxConnectorUnits),attempts=[];let proof=null;
   const categoryNearest=[...new Set(b.map(r=>r.category))].sort().map(category=>{const all=b.filter(r=>r.category===category);return {category,nearestOriginalDoorId:all[0]?.id,distanceLowerBoundMetres:all[0]?.lowerBoundUnits/metre,destinationsWithinBound:all.filter(r=>r.lowerBoundUnits<=service.maxConnectorUnits).length};});
   const pairs=nearA.slice(0,3).flatMap(h=>nearB.slice(0,5).map(d=>({h,d,total:h.lowerBoundUnits+d.lowerBoundUnits}))).sort((x,y)=>x.total-y.total||x.h.id.localeCompare(y.h.id)||x.d.id.localeCompare(y.d.id));
   for(const p of pairs.slice(0,maxPairsPerDirection)){const q=service.query(p.h.id,p.d.id,row.id),result=q?service.prove(q):fail('original-door-registry-pin-unverified');attempts.push({originId:p.h.id,destinationId:p.d.id,category:p.d.category,status:result.status,reason:result.reason??null});if(result.proofDigest){proof=result;break;}}
   directions.push({originDistrict,destinationDistrict,nearestOrigin:a[0]?{id:a[0].id,distanceLowerBoundMetres:a[0].lowerBoundUnits/metre}:null,nearestDestination:b[0]?{id:b[0].id,category:b[0].category,distanceLowerBoundMetres:b[0].lowerBoundUnits/metre}:null,originsWithinBound:nearA.length,destinationsWithinBound:nearB.length,categoryNearest,attempts,proof,status:proof?'complete-static-source-candidate-only':'unverified',reason:proof?null:sourceDirectory.unavailableDistricts.includes(originDistrict)||sourceDirectory.unavailableDistricts.includes(destinationDistrict)?'original-registry-district-page-unavailable':!nearA.length||!nearB.length?'original-source-door-outside-bounded-connector':'complete-original-connector-unverified',formalArrival:false});
  }
  return {...base,status:directions.some(d=>d.proof)?'complete-static-source-candidate-only':'original-boundary-edge-only',road:s.road,districtPagePins:s.districtPagePins,edgeShardPins:s.edge.pin.shards,directions};
 });
}

export function summarizeBoundaryCommuteDistricts(index,rows){
 if(index?.shards?.length!==296||!Array.isArray(rows))throw Error('complete original district index required');
 const by=new Map(index.shards.map(s=>[s.districtId,{districtId:s.districtId,cityId:s.cityId,stateId:s.stateId,declaredEdges:0,originalPaintedEdges:0,directionsWithExactCompleteProof:0,unknownDirections:0}]));
 for(const r of rows){for(const id of r.districtIds??[]){const d=by.get(id);if(!d)throw Error('unknown original district edge');d.declaredEdges++;if(r.originalStaticFootway)d.originalPaintedEdges++;}for(const p of r.directions??[]){const d=by.get(p.originDistrict);if(!d)throw Error('unknown original route district');if(p.proof)d.directionsWithExactCompleteProof++;else d.unknownDirections++;}}
 return [...by.values()].map(d=>({...d,status:d.directionsWithExactCompleteProof?'complete-static-source-sample-only':d.originalPaintedEdges?'original-boundary-connection-only':'original-cross-district-path-unverified',completeDistrictCoverage:false,formalArrival:false,recommendationEligible:false}));
}
