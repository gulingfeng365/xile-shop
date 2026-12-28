// Offline bounded local graph. Only proven no-unmarked-road paths are edges;
// the graph cannot authorize a character arrival, ticket, seat, or movement.
import {scanWalkingSeams,proveWithinBlock} from './xl-map-02-b-seams.mjs';
import {reviewSeamAlternatives} from './xl-map-02-b-seam-alternatives.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {width,originY} from '../../site/city2d-region.js';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function graphFor(world,row,alternatives,maxNodes){
  const nodes=new Map(),edges=[],blocked=[];
  function addNode(d){
    const old=nodes.get(d.id);
    if(old&&(old.tileKey!==d.tileKey||old.districtId!==d.districtId||distance(old.point,d.point)!==0))throw new Error('ambiguous graph door');
    nodes.set(d.id,d);
  }
  function addEdge(p){
    if(!['static-local-door-edge','static-walking-seam'].includes(p.status)||p.unmarkedRoadSamples!==0||p.formalArrival!==false||!Array.isArray(p.path))throw new Error('unverified graph edge');
    addNode(p.from);addNode(p.to);
    if(!edges.some(e=>e.from===p.from.id&&e.to===p.to.id||e.to===p.from.id&&e.from===p.to.id))edges.push({from:p.from.id,to:p.to.id,kind:p.status,path:p.path,distanceMetres:p.distanceMetres});
  }
  for(const e of row.edges){
    if(e.status==='static-walking-seam')addEdge(e);
    else blocked.push({direction:e.direction,status:e.status,reason:e.reason??'unmarked-road-needs-real-traffic-approval',from:e.from?.id??null,to:e.to?.id??null});
  }
  // Alternative pairs are separate exact nodes; never silently substitute
  // for the blocked route to its original door destination.
  for(const a of alternatives)if(a.status==='alternate-door-pair-review-required')addEdge(a.alternative);
  const center=[...nodes.values()].filter(d=>d.tileKey===row.sample.key);
  for(let i=0;i<center.length;i++)for(let j=i+1;j<center.length;j++){
    const p=proveWithinBlock(world,{from:center[i],to:center[j],maxNodes});
    if(p.status==='static-local-door-edge')addEdge(p);
    else blocked.push({from:center[i].id,to:center[j].id,status:p.status,reason:p.reason});
  }
  const tiles=new Map([[row.sample.key,world.at(row.sample.i*width+300,originY(row.sample.j)+200)]]);
  for(const d of nodes.values())if(!tiles.has(d.tileKey))tiles.set(d.tileKey,world.at(...d.point));
  // Preserve the original station/stop marker namespace separately. A map
  // sign can be present but does not prove a boarding curb, ride, or route.
  const stationReferences=[];
  for(const [tileKey,tile] of tiles)for(const [id,s] of Object.entries(tile?.stops??{})){
    if(!/^(?:stop|metro-)/.test(id)||!Array.isArray(s)||s.length<2||!s.slice(0,2).every(Number.isFinite))continue;
    const point=s.slice(0,2);
    stationReferences.push({id,tileKey,point,staticOffRoad:world.at(...point)?.key===tileKey&&!blocker('street',...point,world,true)&&pedestrianRoadPlace(tile,...point)!=='road',
      boardingCurbVerified:null,operatingTransit:null});
  }
  return {districtId:row.districtId,cityId:row.cityId,stateId:row.stateId,centerTile:row.sample.key,nodes:[...nodes.values()],edges,blocked,alternativeReviews:alternatives,stationReferences,formalArrival:false,operatingTransit:null};
}
// Pure shortest-path graph traversal across already verified static edges.
// Path contains exact node IDs and proven waypoints; unknown never connects.
export function routeGraph(graph,startId,endId){
  if(startId===endId||!Array.isArray(graph?.nodes)||!Array.isArray(graph?.edges)||graph.nodes.length>64||graph.edges.length>512)return null;
  const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
  if(nodes.size!==graph.nodes.length||!nodes.has(startId)||!nodes.has(endId))return null;
  const best=new Map([[startId,0]]),previous=new Map(),queue=[[startId,0]];
  while(queue.length){
    queue.sort((a,b)=>b[1]-a[1]||b[0].localeCompare(a[0]));
    const [id,cost]=queue.pop();
    if(cost!==best.get(id))continue;
    if(id===endId)break;
    for(const edge of graph.edges){
      if(edge.kind!=='static-local-door-edge'&&edge.kind!=='static-walking-seam'||!Number.isFinite(edge.distanceMetres)||edge.distanceMetres<=0||!Array.isArray(edge.path)||edge.path.length<2)continue;
      const next=edge.from===id?edge.to:edge.to===id?edge.from:null;
      if(!next||!nodes.has(next))continue;
      const n=cost+edge.distanceMetres;
      if(n>=(best.get(next)??Infinity))continue;
      best.set(next,n);previous.set(next,{id,edge});queue.push([next,n]);
    }
  }
  if(!previous.has(endId))return null;
  const ids=[endId],segments=[],edges=[];
  for(let id=endId;id!==startId;){
    const p=previous.get(id),segment=p.edge.from===p.id?p.edge.path:[...p.edge.path].reverse();
    segments.push(segment);edges.push(p.edge.kind);id=p.id;ids.push(id);
  }
  const path=segments.reverse().flatMap((s,i)=>i?s.slice(1):s);
  return {nodeIds:ids.reverse(),edgeKinds:edges.reverse(),path,distanceMetres:best.get(endId),formalArrival:false,operatingTransit:null};
}
export function scanDistrictWalkingGraphs(world,{maxNodes=1600,maxPairs=12}={}){
  const rows=scanWalkingSeams(world,{maxNodes});
  const alt=reviewSeamAlternatives(world,rows,{maxPairs,maxNodes});
  const byDistrict=new Map();
  for(const a of alt){if(!byDistrict.has(a.districtId))byDistrict.set(a.districtId,[]);byDistrict.get(a.districtId).push(a)}
  return rows.map(row=>{
    if(!row.sample)return {districtId:row.districtId,status:'unverified',reason:'no-sample',graph:null,route:null};
    const graph=graphFor(world,row,byDistrict.get(row.districtId)??[],maxNodes);
    const leaves=graph.nodes.filter(d=>d.tileKey!==graph.centerTile);
    const pairs=[];
    for(let i=0;i<leaves.length;i++)for(let j=i+1;j<leaves.length;j++)if(leaves[i].tileKey!==leaves[j].tileKey)pairs.push([leaves[i],leaves[j]]);
    const route=pairs.map(([a,b])=>routeGraph(graph,a.id,b.id)).filter(r=>r&&r.edgeKinds.filter(k=>k==='static-walking-seam').length>=2)
      .sort((a,b)=>a.distanceMetres-b.distanceMetres)[0]??null;
    return {districtId:row.districtId,cityId:row.cityId,stateId:row.stateId,status:route?'static-multihop':'unverified',reason:route?null:'no-proved-multihop-under-budget',graph,route};
  });
}
