// Existing rural map house preview. Preserve the whole-house old address;
// upper floors/bedrooms are never additional units or legal occupancy.
import {createHash} from 'node:crypto';
import {blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {planVerifiedResidentialFloor,renderResidentialFloorSvg} from './xl-map-02-c-floor-layout.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,onRoad} from '../../site/city2d-streets.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const auth={candidateOnly:true,mayEnter:false,mayActivate:false,formalRestoreAuthorized:false,formalArrivalVerified:false,actualTenure:null,actualOccupants:null,actualCapacity:null};
const deny=reason=>({status:'blocked',reason,...auth});
const key=p=>p.join(',');
function located(map,door){
 const m=/^road-(0|[1-9]\d*)$/.exec(door??''),n=m&&Number(m[1]);if(!Number.isSafeInteger(n))return null;
 const c=blockCoords(Math.floor(n/4));if(!c)return null;
 const tile=map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===door);
 return lot?{tile,lot}:null;
}
function samples(a,b){const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));return Array.from({length:count+1},(_,i)=>[a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count]);}
function paths(plan,entry){
 if(!point(entry)||!plan.canWalk(...entry))return null;
 const seen=new Map([[key(entry),null]]),points=new Map([[key(entry),entry]]),q=[entry];
 for(let i=0;i<q.length&&i<10000;i++){const a=q[i];for(const [dx,dy] of [[10,0],[-10,0],[0,10],[0,-10]]){
  const b=[a[0]+dx,a[1]+dy],k=key(b);if(seen.has(k)||!samples(a,b).every(v=>plan.canWalk(...v)))continue;seen.set(k,key(a));points.set(k,b);q.push(b);
 }}
 return target=>{if(!point(target)||!seen.has(key(target)))return null;const out=[];for(let k=key(target);k!==null;k=seen.get(k))out.push(points.get(k));return out.reverse();};
}
export function buildRuralCandidateHouse(map,review){
 if(review?.kind!=='rural')return deny('rural-source-required');
 const found=located(map,review.door);if(!found)return deny('rural-current-map-unavailable');
 const {tile,lot}=found,actual=reviewResidentialLot(lot);
 if(!actual||actual.kind!=='rural'||!eq(actual.legacyRoomKeys,review.legacyRoomKeys)||!eq(actual.floors,review.floors))return deny('rural-source-changed');
 if(actual.legacyRoomKeys.length!==1||actual.legacyRoomKeys[0]!==actual.door+'#101')return deny('rural-whole-house-old-address-unverified');
 const marker=tile.stops?.[lot.plotId]?.slice(0,2);
 const exterior=point(marker)&&map.at(...marker)===tile&&!blocker('street',...marker,map,true)&&!onRoad(tile,...marker)&&pedestrianRoadPlace(tile,...marker)!=='road';
 const nodes=[],edges=[],verifiedFloors=[],unverifiedFloors=[],floorEvidence=[];
 for(const f of actual.floors){
  const plan=ruralInteriorPlan(lot,f.floor),entry=plan?.entry??plan?.stops.exit?.slice(0,2),walk=plan&&paths(plan,entry);
  if(!walk){unverifiedFloors.push({floor:f.floor,reason:'rural-original-layout-or-entry-unverified'});continue;}
  const eId=actual.door+':'+f.floor+':entry',stops=[];
  nodes.push({id:eId,kind:'floor-entry',floor:f.floor,point:entry});
  for(const [stop,value] of Object.entries(plan.stops)){
   const target=value.slice(0,2),route=walk(target);if(!route)continue;
   const id=actual.door+':'+f.floor+':'+stop,kind=stop==='exit'?'exit':stop.includes('stairs')?'stairs':stop.includes('bedroom')?'bedroom':stop.includes('bed-')?'bed':'fixture';
   nodes.push({id,kind,floor:f.floor,point:target,label:value[2]});
   edges.push({a:eId,b:id,kind:'candidate-original-rural-horizontal',path:route});stops.push(stop);
  }
  verifiedFloors.push(f.floor);floorEvidence.push({floor:f.floor,width:lot.w,depth:lot.footprint,box:plan.box,wallRects:plan.walls,itemRects:plan.items.map(i=>[i.id,i.kind,i.box]),stops:Object.entries(plan.stops).map(([k,v])=>[k,v.slice(0,2),v[2]]),reachableStops:stops,physicalBeds:plan.sleepingCapacity,oldWholeHouseKey:actual.legacyRoomKeys[0]});
 }
 const originalExit=nodes.find(n=>n.floor===1&&n.kind==='exit');
 if(exterior&&originalExit){const id=actual.door+':0:outside';nodes.push({id,kind:'original-outdoor-marker',floor:0,point:marker,label:'原户外门'});edges.push({a:id,b:originalExit.id,kind:'candidate-original-rural-entry-not-formal',actualEntryVerified:false});}
 for(const floor of verifiedFloors){const up=nodes.find(n=>n.id===actual.door+':'+floor+':rural-stairs-up'),down=nodes.find(n=>n.id===actual.door+':'+(floor+1)+':rural-stairs-down');
  if(up&&down)edges.push({a:up.id,b:down.id,kind:'candidate-original-rural-adjacent-floor',actualVerticalRouteVerified:false});
 }
 const result={scope:'isolated-original-rural-house-preview-v1',status:'rural-candidate-house-only',door:actual.door,oldWholeHouseKey:actual.legacyRoomKeys[0],sourceDwellingFloors:actual.floors.map(f=>f.floor),verifiedFloors,unverifiedFloors,floorEvidence,nodes,edges,originalDoorPoint:exterior?marker:null,originalExteriorVerified:!!exterior,...auth};
 return {...result,graphDigest:hash(result)};
}
export function routeRuralCandidateHouse(graph,{from,to}={}){
 if(!graph?.graphDigest)return deny('rural-preview-graph-unavailable');const {graphDigest,...body}=graph;if(hash(body)!==graphDigest)return deny('rural-preview-source-changed');
 if(!graph.nodes.some(n=>n.id===from)||!graph.nodes.some(n=>n.id===to))return deny('rural-preview-target-unverified');
 const q=[from],prev=new Map([[from,null]]);
 for(let i=0;i<q.length;i++){const a=q[i];if(a===to)break;for(const e of graph.edges){const b=e.a===a?e.b:e.b===a?e.a:null;if(!b||prev.has(b))continue;prev.set(b,{a,e});q.push(b);}}
 if(!prev.has(to))return deny('rural-preview-route-unavailable');
 const steps=[];for(let n=to;n!==from;){const {a,e}=prev.get(n);steps.push({from:a,to:n,kind:e.kind,path:e.path?(e.a===a?e.path:e.path.slice().reverse()):null});n=a;}steps.reverse();
 const result={status:'rural-candidate-route-only',graphDigest,door:graph.door,from,to,steps,...auth};return {...result,routeDigest:hash(result)};
}
export function ruralCandidateCursor(graph,route,cursor){
 if(!graph?.graphDigest)return deny('rural-preview-graph-unavailable');const {graphDigest,...graphBody}=graph;if(hash(graphBody)!==graphDigest)return deny('rural-preview-source-changed');
 if(!route?.routeDigest||route.graphDigest!==graph?.graphDigest||!Number.isSafeInteger(cursor)||cursor<0||cursor>route.steps.length)return deny('rural-preview-cursor-unverified');
 const {routeDigest,...rest}=route;if(hash(rest)!==routeDigest)return deny('rural-preview-cursor-changed');
 const current=graph.nodes.find(n=>n.id===(cursor?route.steps[cursor-1].to:route.from));if(!current)return deny('rural-preview-cursor-unverified');
 return {status:'rural-candidate-cursor-only',cursor,complete:cursor===route.steps.length,current,nextKind:route.steps[cursor]?.kind??null,routeDigest,...auth};
}
export function readRuralCandidateFloorSvg(map,review,graph,floor){
 const current=buildRuralCandidateHouse(map,review);if(current.graphDigest!==graph.graphDigest||!current.verifiedFloors.includes(floor))return null;
 const p=planVerifiedResidentialFloor(map,review,floor);if(p.kind!=='rural-original')return null;
 return renderResidentialFloorSvg(p);
}
export function surveyRuralCandidateHouses(map,regions,records,shardDescriptors=[]){
 const rows=new Map(regions.filter(x=>x.tier==='district').map(d=>[d.id,{district:d.id,city:d.cityId,state:d.stateId,sourceRuralHouses:0,sourceRuralFloors:0,localGeometryFloors:0,unknownFloors:0,sourceBedStops:0,reachableBedStopsFromOriginalDoor:0,sourceBedroomStops:0,unknownHouseGraphs:0,linkedAdjacentFloors:0,lazyShardCandidateHomes:null,actualTenure:null,actualCapacity:null}]));
 for(const d of shardDescriptors){const r=rows.get(d.district);if(r)r.lazyShardCandidateHomes=d.homes;}
 const seen=new Set();let witness=null;
 for(const {district,review} of records){if(review.kind!=='rural')continue;if(seen.has(review.door))throw Error('duplicate rural source');seen.add(review.door);
  const r=rows.get(district);if(!r)throw Error('rural source district unavailable');r.sourceRuralHouses++;r.sourceRuralFloors+=review.floors.length;
  const g=buildRuralCandidateHouse(map,review);if(!g.graphDigest){r.unknownHouseGraphs++;r.unknownFloors+=review.floors.length;continue;}
  r.localGeometryFloors+=g.verifiedFloors.length;r.unknownFloors+=g.unverifiedFloors.length;
  const outside=g.nodes.find(n=>n.kind==='original-outdoor-marker');r.linkedAdjacentFloors+=g.edges.filter(e=>e.kind==='candidate-original-rural-adjacent-floor').length;
  for(const n of g.nodes){if(n.kind==='bedroom')r.sourceBedroomStops++;if(n.kind==='bed'){r.sourceBedStops++;if(outside&&routeRuralCandidateHouse(g,{from:outside.id,to:n.id}).routeDigest)r.reachableBedStopsFromOriginalDoor++;}}
  if(!witness&&outside&&g.verifiedFloors.length===2&&g.nodes.some(n=>n.floor===2&&n.kind==='bed'))witness={district,door:review.door,graph:g};
 }
 return {districts:[...rows.values()],witness,...auth};
}
