// Cross-district dependency graph; it describes short proven boundary edges,
// NOT a continuous public route. No use of a candidate graph as authorization.
import {createHash} from 'node:crypto';
import {inland,roadTier} from '../../site/city2d-nation.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {readTransferEndpoints} from './xl-map-02-b-transit-transfer.mjs';
import {pinCrossBoundaryDependency} from './xl-map-02-b-admin-road.mjs';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a[0]===b[0]&&a[1]===b[1];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
const unavailable=reason=>({status:'unverified',reason,recommendationEligible:false,formalArrival:false,path:null});
const pairKey=(seamId,segmentIndex)=>JSON.stringify([seamId,segmentIndex]);
function pins(index){
 if(index?.world!=='YD'||!index.pin||typeof index.pin.sourceRevision!=='string'||typeof index.pin.manifestDigest!=='string'||!Array.isArray(index.shards))throw new Error('invalid A index');
 const by=new Map(index.shards.map(s=>[s.districtId,s]));
 if(by.size!==index.shards.length||by.size!==296)throw new Error('incomplete district pins');
 return {snapshot:{sourceRevision:index.pin.sourceRevision,manifestDigest:index.pin.manifestDigest},by};
}
function samePin(a,b){
 return a&&b&&a.sourceRevision===b.sourceRevision&&a.manifestDigest===b.manifestDigest;
}
export function createCrossDistrictGraph(rows,index){
 const {snapshot,by}=pins(index),edges=new Map(),adj=new Map([...by.keys()].map(id=>[id,{road:[],footway:[]}]));
 const declared=new Map(),provided=new Map();
 for(const shard of by.values())for(const seam of shard.seamDependencies??[]){
  const d=declared.get(seam.seamId)??{revision:seam.revision,ids:new Set()};
  if(d.revision!==seam.revision||d.ids.has(shard.districtId))throw new Error('ambiguous A seam dependency');
  d.ids.add(shard.districtId);declared.set(seam.seamId,d);
 }
 for(const row of rows){
  const list=provided.get(row.seamId)??[];
  list.push(row);provided.set(row.seamId,list);
 }
 if(provided.size!==declared.size)throw new Error('incomplete declared boundary coverage');
 for(const [id,d] of declared){
  const list=provided.get(id)?.sort((a,b)=>a.segmentIndex-b.segmentIndex);
  if(d.ids.size!==2||id!==JSON.stringify([...d.ids].sort())||!list||list.some((r,i)=>r.segmentIndex!==i||r.boundaryRevision!==d.revision)||
     digest(list.map(r=>r.segment))!==d.revision)throw new Error('incomplete or stale declared boundary segments');
 }
 for(const row of rows){
  const pin=pinCrossBoundaryDependency(row,index),id=pairKey(row.seamId,row.segmentIndex);
  if(!pin||edges.has(id))throw new Error('duplicate or stale A edge');
  const edge={id,row:structuredClone(row),pin,digest:digest([pin,row])};
  edges.set(id,edge);
  for(const mode of ['road','footway'])if(row[mode]&&row.status==='static-crossing-dependency-review-required'){
   const p=row[mode];
   if(!row.districtIds.includes(p.fromDistrict)||!row.districtIds.includes(p.toDistrict)||p.fromDistrict===p.toDistrict||p.activationEligible!==false)throw new Error('invalid static edge proof');
   adj.get(p.fromDistrict)[mode].push({edgeId:id,to:p.toDistrict});
   adj.get(p.toDistrict)[mode].push({edgeId:id,to:p.fromDistrict});
  }
 }
 function current(index){
  try{return samePin(snapshot,pins(index).snapshot)}catch{return false}
 }
 function readEdge(id,index,expectedDigest=null){
  if(!current(index))return null;
  const e=edges.get(id);
  if(!e||expectedDigest!==null&&e.digest!==expectedDigest)return null;
  const pin=pinCrossBoundaryDependency(e.row,index);
  return pin&&digest([pin,e.row])===e.digest?structuredClone(e):null;
 }
 function chain(fromDistrict,toDistrict,mode,index){
  if(!current(index)||!['road','footway'].includes(mode)||!adj.has(fromDistrict)||!adj.has(toDistrict)||fromDistrict===toDistrict)return unavailable('invalid-or-stale-snapshot');
  const seen=new Set([fromDistrict]),queue=[fromDistrict],previous=new Map();
  for(let i=0;i<queue.length&&!seen.has(toDistrict);i++){
   const from=queue[i];
   for(const edge of adj.get(from)[mode]){
    if(seen.has(edge.to)||!readEdge(edge.edgeId,index))continue;
    seen.add(edge.to);queue.push(edge.to);previous.set(edge.to,{from,edgeId:edge.edgeId});
   }
  }
  if(!previous.has(toDistrict))return unavailable('no-proved-boundary-chain');
  const result=[];
  for(let to=toDistrict;to!==fromDistrict;){
   const prev=previous.get(to),e=readEdge(prev.edgeId,index);
   const p=e.row[mode],path=p.fromDistrict===prev.from?p.path:[...p.path].reverse();
   result.push({edgeId:e.id,edgeDigest:e.digest,fromDistrict:prev.from,toDistrict:to,path,pin:e.pin});
   to=prev.from;
  }
  result.reverse();
  const gaps=[{districtId:fromDistrict,from:null,to:result[0].path[0],kind:'origin-door-to-seam'},...result.slice(1).map((edge,i)=>({districtId:edge.fromDistrict,from:result[i].path.at(-1),to:edge.path[0],kind:'same-district-seam-to-seam'})),{districtId:toDistrict,from:result.at(-1).path.at(-1),to:null,kind:'seam-to-destination-door'}];
  return {status:'boundary-evidence-only',snapshot:structuredClone(snapshot),mode,edges:result,gaps,recommendationEligible:false,formalArrival:false,path:null};
 }
 function summary(index){
  if(!current(index))return null;
  const components={};
  for(const mode of ['road','footway']){
   const seen=new Set(),sizes=[];
   for(const start of adj.keys()){
    if(seen.has(start))continue;
    const q=[start];seen.add(start);
    for(let i=0;i<q.length;i++)for(const link of adj.get(q[i])[mode])if(!seen.has(link.to)&&readEdge(link.edgeId,index)){seen.add(link.to);q.push(link.to)}
    sizes.push(q.length);
   }
   components[mode]=sizes.sort((a,b)=>b-a);
  }
  return {districtCount:adj.size,edgeCount:edges.size,components,rows:[...edges.values()].map(e=>({id:e.id,digest:e.digest,status:e.row.status,reason:e.row.reason,road:!!e.row.road,footway:!!e.row.footway}))};
 }
 return Object.freeze({readEdge,chain,summary,snapshot:Object.freeze({...snapshot})});
}
// Verify exact same-district connector evidence on current geometry. Source
// ownership and live movement still unavailable in this isolated module.
// Actual original house/enterprise door and existing bus/metro endpoints are
// resolved from world or the prior B station adapter, never caller labels.
function exactEndpoint(world,e){
 if(!point(e?.point))return false;
 if(e.kind==='seam')return true; // bound to exact chain gap by caller below
 if(e.kind==='door'){
  const t=world.at(...e.point);
  return t?.lots?.some(l=>l.plotId===e.id&&l.use)&&same(t.stops?.[e.id]?.slice(0,2),e.point);
 }
 if(e.kind==='bus'||e.kind==='metro'){
  const actual=readTransferEndpoints(world,e.city,e.routeKey,e.stopName,e.metroName);
  return actual&&same(actual[e.kind].point,e.point);
 }
 return false;
}
export function verifySameDistrictConnector(world,{from,to,districtId,evidence,shard,snapshot,maxUnits=4096}){
 if(!Number.isSafeInteger(maxUnits)||maxUnits<1||maxUnits>8192)throw new RangeError('connector budget');
 if(!exactEndpoint(world,from)||!exactEndpoint(world,to)||district(from.point)!==districtId||district(to.point)!==districtId)return unavailable('unverified-original-endpoint');
 if(!shard||shard.districtId!==districtId||!samePin(snapshot,evidence)||evidence.districtId!==districtId||evidence.geometryRevision!==shard.geometryRevision||
    evidence.navRevision!==shard.navRevision)return unavailable('connector-version-mismatch');
 const path=evidence.path;
 if(!Array.isArray(path)||path.length<2||path.length>1024||!path.every(point)||!same(path[0],from.point)||!same(path.at(-1),to.point))return unavailable('connector-path-missing-or-wrong-endpoint');
 let length=0;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
  length+=d;if(length>maxUnits)return unavailable('connector-budget-exceeded');
  const n=Math.max(1,Math.ceil(d));
  for(let k=0;k<=n;k++){
   const p=a.map((v,j)=>v+(b[j]-v)*k/n),tile=world.at(...p);
   if(district(p)!==districtId||!tile||blocker('street',...p,world,true)||pedestrianRoadPlace(tile,...p)==='road')return unavailable('connector-ground-unverified');
  }
 }
 return {status:'static-same-district-connector',path:structuredClone(path),lengthUnits:length,ownerAuthorityVerified:false,recommendationEligible:false,formalArrival:false};
}
function directBoundaryChain(graph,index,start,end,requested){
 if(typeof requested?.edgeId!=='string'||!(/^[a-f0-9]{64}$/.test(requested?.edgeDigest??'')))return unavailable('requested-original-boundary-edge-pin-required');
 const e=graph.readEdge(requested?.edgeId,index,requested?.edgeDigest),m=e?.row?.footway;
 if(!e||!m||e.row.status!=='static-crossing-dependency-review-required'||!e.row.districtIds.includes(start)||!e.row.districtIds.includes(end)||start===end)return unavailable('requested-original-boundary-edge-unverified');
 const path=m.fromDistrict===start?m.path:[...m.path].reverse();
 if(district(path[0])!==start||district(path.at(-1))!==end)return unavailable('requested-original-boundary-edge-orientation-unverified');
 return {status:'boundary-evidence-only',snapshot:{...index.pin},mode:'footway',edges:[{edgeId:e.id,edgeDigest:e.digest,fromDistrict:start,toDistrict:end,path,pin:e.pin}],gaps:[{districtId:start,from:null,to:path[0],kind:'origin-door-to-seam'},{districtId:end,from:path.at(-1),to:null,kind:'seam-to-destination-door'}],recommendationEligible:false,formalArrival:false,path:null};
}
export function compileCrossDistrictCandidate(world,{graph,index,from,to,ownerRead=null,directEdge=null,connectorMaxUnits=4096}){
 if(!Number.isSafeInteger(connectorMaxUnits)||connectorMaxUnits<1||connectorMaxUnits>8192)return unavailable('invalid-connector-budget');
 if(!exactEndpoint(world,from)||!exactEndpoint(world,to)||from.kind==='seam'||to.kind==='seam')return unavailable('unverified-original-door-or-station');
 const start=district(from.point),end=district(to.point),chain=directEdge?directBoundaryChain(graph,index,start,end,directEdge):graph.chain(start,end,'footway',index);
 if(chain.status!=='boundary-evidence-only')return chain;
 if(typeof ownerRead!=='function')return {...chain,reason:'original-route-owner-connection-missing'};
 // The cached boundary proofs must still match actual current static ground.
 for(const edge of chain.edges){
  if(!graph.readEdge(edge.edgeId,index,edge.edgeDigest))return unavailable('boundary-pin-changed');
  const [a,b]=edge.path;
  if(!point(a)||!point(b)||district(a)!==edge.fromDistrict||district(b)!==edge.toDistrict)return unavailable('boundary-endpoints-changed');
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));
  if(n>144+1||!n)return unavailable('boundary-path-invalid');
  for(let k=0;k<=n;k++){
   const p=a.map((v,i)=>v+(b[i]-v)*k/n),d=district(p),q=p.map(v=>v/pixelsPerKm),tile=world.at(...p);
   if(d!==null&&d!==edge.fromDistrict&&d!==edge.toDistrict||!inland(...q)||roadTier(...q)<0||!tile||blocker('street',...p,world,true)||pedestrianRoadPlace(tile,...p)==='road')
    return unavailable('boundary-ground-changed');
  }
 }
 const {by,snapshot}=pins(index),segments=[];
 for(let i=0;i<chain.gaps.length;i++){
  const gap=chain.gaps[i],a=gap.from?{kind:'seam',point:gap.from}:from,b=gap.to?{kind:'seam',point:gap.to}:to,shard=by.get(gap.districtId);
  const q={from:a,to:b,districtId:gap.districtId,sourceRevision:snapshot.sourceRevision,manifestDigest:snapshot.manifestDigest,geometryRevision:shard.geometryRevision,navRevision:shard.navRevision};
  let evidence;try{evidence=ownerRead(structuredClone(q));}catch{return {...chain,reason:'original-connector-owner-read-failed',failedGap:i,path:null};}
  const verified=verifySameDistrictConnector(world,{from:a,to:b,districtId:gap.districtId,shard,snapshot,evidence,maxUnits:connectorMaxUnits});
  if(verified.status!=='static-same-district-connector')return {...chain,reason:verified.reason,failedGap:i,path:null};
  segments.push(verified.path);
  if(i<chain.edges.length)segments.push(chain.edges[i].path);
 }
 // Even all static segments do not supply a real nav/traffic owner receipt.
 return {...chain,status:'complete-static-candidate-only',path:segments.flatMap((s,i)=>i?s.slice(1):s),reason:'formal-navigation-and-dynamic-traffic-approval-required',recommendationEligible:false,formalArrival:false};
}
