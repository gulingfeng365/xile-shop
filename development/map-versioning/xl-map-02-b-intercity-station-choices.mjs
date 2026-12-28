// Existing passenger source line and exact original public station markers,
// plus independently proved walking ends. A source polyline is never a
// vehicle-service/route continuity/boarding proof or an arrival permission.
import {createHash} from 'node:crypto';
import {width} from '../../site/city2d-region.js';
import {crossCitySourceCatalogue} from './xl-map-02-b-transit-dependencies.mjs';
import {proveOriginalDoorToMappedStation} from './xl-map-02-b-door-bus-composition.mjs';
import {readOriginalRoadRecordPin} from './xl-map-02-b-cross-district-commute.mjs';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const eq=(a,b)=>{try{return a!==undefined&&b!==undefined&&hash(a)===hash(b)}catch{return false}};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const railModes=new Set(['高铁','普通铁路']),roadModes=new Set(['大巴','城际','公交']);
const failure=(reason,fields={})=>({status:'unverified',reason,...fields,path:null,sourceTransitTraversabilityVerified:false,recommendationEligible:false,formalArrival:false,boardingPermission:null,operatingTransit:null,fares:null,seatAvailability:null,actualDeparture:null,actualTravelTime:null,serviceCapacity:null,employmentVerified:null,indoorAdmission:null});
function linePin(l){return {lineId:l.lineId,name:l.name,mode:l.mode,physicalId:l.physicalId,source:l.source,pathDigest:l.pathDigest,stationDigest:l.stationDigest,ownerDependencyDigest:hash([l.source,l.physicalId,l.cityIds,l.pathDigest,l.stationDigest,l.shardPins,l.seamPins,l.transitions,l.unknown])};}
function markerKind(l){return railModes.has(l.mode)?'rail-station':roadModes.has(l.mode)?'bus-stop':null;}
function adjacent(a,b){return a?.key===b?.key||a&&b&&(Math.abs(a.x-b.x)===width&&a.y===b.y||a.x===b.x&&[560,720,880].includes(Math.abs(a.y-b.y)));}
export function createIntercityStationChoices(world,{index,registry,registryPin,transit,localService,expectedBaseDigest,readCurrentPins,maxNodes=1800,maxCachedApproaches=256}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||transit?.lines?.length!==199||!eq(transit.snapshot,index.pin)||!localService?.sourceEndpoint||!sha(expectedBaseDigest)||typeof readCurrentPins!=='function'||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000||!Number.isSafeInteger(maxCachedApproaches)||maxCachedApproaches<1||maxCachedApproaches>256)throw Error('explicit original A registry and B passenger source pins required');
 const sourcePin={...index.pin},lines=new Map(transit.lines.map(l=>[l.lineId,l])),sources=new Map(crossCitySourceCatalogue().lines.map(l=>[l.lineId,l])),approaches=new Map();
 if(lines.size!==199||sources.size!==199||[...lines.values()].some(l=>sources.get(l.lineId)?.pathDigest!==l.pathDigest))throw Error('original B source line pin mismatch');
 function current(q){try{const p=readCurrentPins();return q?.expectedBaseDigest===expectedBaseDigest&&q.registryDigest===registryPin.registryDigest&&p.baseDigest===expectedBaseDigest&&p.registryPin.registryDigest===registryPin.registryDigest&&eq(p.index.pin,sourcePin)&&eq(p.transit.snapshot,sourcePin)?p:null}catch{return null}}
 function marker(l,i,expectedDigest){
  const source=l?.stops?.[i],kind=markerKind(l??{});if(!source||!kind||!point(source.point)||!source.id||!source.districtId)return null;
  const record=registry.readObject({...registryPin,id:source.id,kind,...(expectedDigest?{expectedRecordDigest:expectedDigest}:{})}),tile=world.at(...source.point),actual=tile?.stops?.[source.id];
  if(record?.status!=='source-record'||!record.claims.some(c=>c.owner==='original-transit-marker-catalogue')||!eq(record.geometry.coordinates,source.point)||!eq(actual?.slice(0,2),source.point)||!record.districtIds.includes(source.districtId))return null;
  return {...source,tileKey:tile.key,kind,recordDigest:record.recordDigest,geometryRevision:record.geometryRevision,sourceMarkerAction:actual[3],sourceClaims:record.claims.map(c=>({owner:c.owner,sourceCommit:c.sourceCommit})),boardingPermission:null};
 }
 function query(originId,destinationId,lineId,fromStopIndex,toStopIndex){
  const local=localService.query(originId,destinationId),l=lines.get(lineId);if(!local||!l||!l.pathDigest||!Number.isSafeInteger(fromStopIndex)||!Number.isSafeInteger(toStopIndex)||fromStopIndex<0||fromStopIndex>=toStopIndex||toStopIndex>=l.stops.length)return null;
  const a=marker(l,fromStopIndex),b=marker(l,toStopIndex);if(!a||!b||a.cityId===b.cityId)return null;
  const road=roadModes.has(l.mode)?readOriginalRoadRecordPin(registry,registryPin,l.physicalId):null;if(roadModes.has(l.mode)&&(!road||road.sourcePathDigest!==l.pathDigest))return null;
  const stationPagePins=[...new Set([a.districtId,b.districtId])].map(d=>registry.readDistrictPin({...registryPin,districtId:d}));if(stationPagePins.some(p=>!p))return null;
  return {...local,line:linePin(l),fromStopIndex,toStopIndex,fromStation:{id:a.id,name:a.name,recordDigest:a.recordDigest},toStation:{id:b.id,name:b.name,recordDigest:b.recordDigest},road,stationPagePins:stationPagePins.map(p=>({districtId:p.districtId,districtDigest:p.districtDigest})),lineShardPins:l.shardPins,expectedBaseDigest,registryDigest:registryPin.registryDigest};
 }
 function walkingEnd(door,station){
  if(door.id===station.id||eq(door.point,station.point)||door.districtId!==station.districtId||!adjacent(world.at(...door.point),world.at(...station.point)))return null;
  const key=hash([door.id,door.entranceRecordDigest,station.id,station.recordDigest,sourcePin,registryPin.registryDigest]);
  if(!approaches.has(key)){while(approaches.size>=maxCachedApproaches)approaches.delete(approaches.keys().next().value);approaches.set(key,proveOriginalDoorToMappedStation(world,{station,door,cityId:station.cityId,maxNodes,allowAdjacent:true}));}
  return approaches.get(key);
 }
 function prove(q){
  const now=current(q);if(!now||!sha(q.line?.pathDigest)||!sha(q.line?.stationDigest))return failure('candidate-base-or-original-line-pin-unverified');
  const l=lines.get(q.line.lineId),fresh=now.transit.lines.find(x=>x.lineId===q.line.lineId),src=sources.get(q.line.lineId);
  if(!l||!fresh||!src||!src.path||!l.pathDigest||!eq(q.line,linePin(l))||!eq(q.line,linePin(fresh))||!eq(q.lineShardPins,l.shardPins)||l.pathDigest!==src.pathDigest||!markerKind(l))return failure('original-passenger-line-source-unverified');
  if(!Number.isSafeInteger(q.fromStopIndex)||!Number.isSafeInteger(q.toStopIndex)||q.fromStopIndex<0||q.fromStopIndex>=q.toStopIndex||q.toStopIndex>=l.stops.length)return failure('original-station-order-unverified');
  const a=marker(l,q.fromStopIndex,q.fromStation?.recordDigest),b=marker(l,q.toStopIndex,q.toStation?.recordDigest),home=localService.sourceEndpoint(q.from,'home'),destination=localService.sourceEndpoint(q.to,'destination');
  if(!sha(q.fromStation?.recordDigest)||!sha(q.toStation?.recordDigest)||!a||!b||a.cityId===b.cityId||a.id===b.id||q.fromStation.id!==a.id||q.fromStation.name!==a.name||q.toStation.id!==b.id||q.toStation.name!==b.name||!home||!destination||home.id===destination.id||home.districtId!==a.districtId||destination.districtId!==b.districtId)return failure('original-home-destination-or-station-owner-pin-unverified');
  const pagePins=[...new Set([a.districtId,b.districtId])].map(d=>registry.readDistrictPin({...registryPin,districtId:d}));if(pagePins.some(p=>!p)||!eq(q.stationPagePins,pagePins.map(p=>({districtId:p.districtId,districtDigest:p.districtDigest}))))return failure('original-station-page-pin-unverified');
  const road=roadModes.has(l.mode)?readOriginalRoadRecordPin(registry,registryPin,l.physicalId,q.road?.recordDigest):null;
  if(roadModes.has(l.mode)&&(!road||road.sourcePathDigest!==l.pathDigest||!eq(q.road,road))||railModes.has(l.mode)&&q.road!==null)return failure('original-road-owner-pin-unverified');
  if(l.shardPins.some(p=>now.index.shards.find(s=>s.districtId===p.districtId)?.digest!==p.digest)||l.seamPins.some(p=>JSON.parse(p.seamId).some(id=>!now.index.shards.find(s=>s.districtId===id)?.seamDependencies?.some(s=>s.seamId===p.seamId&&s.revision===p.revision))))return failure('original-line-local-dependency-pin-changed');
  const fromWalk=walkingEnd(home,a),toWalk=walkingEnd(destination,b);
  const sourceLine={...q.line,passengerSourceCatalogue:true,stationOrderOnly:true,completePhysicalRouteVerified:false,originalTransitionCount:l.transitions.length,unverifiedTransitionCount:l.unverifiedTransitionCount??null,unknownSourceSegments:l.unknown.length,roadOwnerPin:road,railAlignmentSourceOnly:railModes.has(l.mode),operationAuthority:null};
  const sourceStations={origin:a,destination:b};
  if(!fromWalk||!toWalk||!(fromWalk.distanceMetres>0)||!(toWalk.distanceMetres>0))return failure('original-door-to-station-marker-connection-unverified',{originWalkVerified:!!fromWalk,destinationWalkVerified:!!toWalk,sourceLine,sourceStations});
  const end=current(q),latest=end?.transit.lines.find(x=>x.lineId===q.line.lineId);
  if(!end||!latest||!eq(linePin(latest),q.line)||l.shardPins.some(p=>end.index.shards.find(s=>s.districtId===p.districtId)?.digest!==p.digest))return failure('original-line-or-candidate-base-pin-changed');
  const reverse=[...toWalk.path].reverse();
  const result={status:'original-station-walks-and-line-source-review-only',sourcePin,registryDigest:registryPin.registryDigest,candidateBaseDigest:expectedBaseDigest,from:home,to:destination,sourceLine,sourceStations,stationPagePins:q.stationPagePins,lineShardPins:q.lineShardPins,lineSeamPins:l.seamPins,
   originWalk:fromWalk,destinationWalk:{...toWalk,path:reverse,pathDigest:hash(reverse)},localWalkingMetres:fromWalk.distanceMetres+toWalk.distanceMetres,sourceTransitTraversabilityVerified:false,sourceTransitLengthBetweenStations:null,completeJourneyPath:null,path:null,recommendationEligible:false,formalArrival:false,boardingPermission:null,operatingTransit:null,fares:null,seatAvailability:null,actualDeparture:null,actualTravelTime:null,serviceCapacity:null,employmentVerified:null,indoorAdmission:null};
  return {...result,proofDigest:hash(result)};
 }
 function walkForSource(lineId,i,doorId,role){
  const now=current({expectedBaseDigest,registryDigest:registryPin.registryDigest}),l=lines.get(lineId),fresh=now?.transit.lines.find(x=>x.lineId===lineId),station=l&&marker(l,i);
  if(!now||!l||!fresh||!station||!l.pathDigest||!eq(linePin(l),linePin(fresh)))return null;
  const b=registry.readObject({...registryPin,id:doorId,kind:'building'}),p=registry.readObject({...registryPin,id:doorId,kind:'public-entrance'}),door=b&&p&&localService.sourceEndpoint({id:doorId,buildingRecordDigest:b.recordDigest,entranceRecordDigest:p.recordDigest},role);
  if(!door||door.districtId!==station.districtId||now.index.shards.find(s=>s.districtId===door.districtId)?.digest!==index.shards.find(s=>s.districtId===door.districtId)?.digest)return null;
  return walkingEnd(door,station);
 }
 return Object.freeze({query,prove,walkForSource,marker(lineId,i){const l=lines.get(lineId);return l?marker(l,i):null},doorGround(r){const t=world.at(...r.point);return localService.originalEndpointGround(r.id,r.point,t?.key)}});
}
export function scanIntercityStationChoices(world,{transit,sourceDirectory,service,maxPairsPerLine=4,onProgress=null}={}){
 if(transit?.lines?.length!==199||sourceDirectory?.scope!=='original-A-public-source-pages-only'||!service?.query||!Number.isSafeInteger(maxPairsPerLine)||maxPairsPerLine<1||maxPairsPerLine>8)throw Error('national original passenger source sample required');
 const homes=new Map(),destinations=new Map();for(const [rows,g] of [[sourceDirectory.homes,homes],[sourceDirectory.destinations,destinations]])for(const r of rows){const a=g.get(r.districtId)??[];a.push(r);g.set(r.districtId,a)}
 function nearby(rows,station){const t=world.at(...station.point);return rows.map(r=>({...r,lowerBound:dist(r.point,station.point)})).sort((a,b)=>a.lowerBound-b.lowerBound||a.id.localeCompare(b.id)).filter(r=>r.id!==station.id&&!eq(r.point,station.point)&&r.lowerBound<=1800&&adjacent(world.at(...r.point),t)&&service.doorGround(r));}
 const chosen=new Map();function choose(l,i,station,role,rows){
  const key=station.id+'\0'+station.recordDigest+'\0'+role;
  if(chosen.has(key))return chosen.get(key);
  const list=nearby(rows,station),attempts=[],proved=[];
  for(const r of list.slice(0,6)){const p=service.walkForSource(l.lineId,i,r.id,role);attempts.push({doorId:r.id,walkVerified:!!p});if(p)proved.push({door:r,walk:p});}
  proved.sort((a,b)=>a.walk.distanceMetres-b.walk.distanceMetres||a.door.id.localeCompare(b.door.id));const result={sourceCandidates:list.length,attempts,proved};chosen.set(key,result);return result;
 }
 return transit.lines.map((l,i)=>{
  if(typeof onProgress==='function')onProgress(i,transit.lines.length);
  const base={lineId:l.lineId,name:l.name,mode:l.mode,pathDigest:l.pathDigest,formalArrival:false,recommendationEligible:false,sourceTransitTraversabilityVerified:false};
  if(!l.pathDigest)return {...base,status:'unverified',reason:'original-line-source-path-unknown',attempts:[],proof:null};
  // Original first/last catalogue endpoints only; never substitute a new route.
  const fromIndex=0,toIndex=l.stops.length-1,a=service.marker(l.lineId,fromIndex),b=service.marker(l.lineId,toIndex);
  if(!a||!b||a.cityId===b.cityId)return {...base,status:'unverified',reason:'original-line-endpoint-source-unknown',attempts:[],proof:null};
  const h=choose(l,fromIndex,a,'home',homes.get(a.districtId)??[]),d=choose(l,toIndex,b,'destination',destinations.get(b.districtId)??[]),pairs=h.proved.flatMap(x=>d.proved.map(y=>({x:x.door,y:y.door,s:x.walk.distanceMetres+y.walk.distanceMetres}))).sort((u,v)=>u.s-v.s||u.x.id.localeCompare(v.x.id)||u.y.id.localeCompare(v.y.id));
  const attempts=[];let proof=null;for(const p of pairs.slice(0,maxPairsPerLine)){const q=service.query(p.x.id,p.y.id,l.lineId,fromIndex,toIndex),r=q?service.prove(q):failure('original-line-or-source-registry-unverified');attempts.push({originId:p.x.id,destinationId:p.y.id,status:r.status,reason:r.reason??null,originWalkVerified:r.originWalkVerified??!!r.originWalk,destinationWalkVerified:r.destinationWalkVerified??!!r.destinationWalk});if(r.proofDigest){proof=r;break;}}
  return {...base,originStation:{id:a.id,name:a.name,cityId:a.cityId},destinationStation:{id:b.id,name:b.name,cityId:b.cityId},originCandidates:h.sourceCandidates,destinationCandidates:d.sourceCandidates,originWalkAttempts:h.attempts,destinationWalkAttempts:d.attempts,originVerifiedApproaches:h.proved.length,destinationVerifiedApproaches:d.proved.length,attempts,proof,status:proof?'source-station-walks-only':'unverified',reason:proof?null:!h.sourceCandidates||!d.sourceCandidates?'no-nearby-original-door-source':'original-station-walking-connection-unverified'};
 });
}
// Actual generated static candidate review; no production route or booking UI.
const descriptions={'original-line-source-path-unknown':'原线路几何来源缺失','original-line-endpoint-source-unknown':'原起终站标识未证','no-nearby-original-door-source':'未找到近邻可核实原门','original-station-walking-connection-unverified':'至少一端原门至站点步行连接未证'};
const esc=v=>String(v??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderIntercityStationReview(rows){
 if(!Array.isArray(rows))throw Error('original source review rows required');
 const examples=[rows.find(r=>r.proof),rows.find(r=>!r.proof&&r.pathDigest),rows.find(r=>!r.pathDigest)].filter(Boolean);
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>跨城原线来源接驳审阅</title><style>body{max-width:760px;padding:12px;margin:auto;background:#edf2f4;font:16px system-ui;color:#17333d}details{background:white;padding:12px;margin:12px 0;border-radius:8px;overflow-wrap:anywhere}summary{font-weight:bold}dt{font-weight:bold}dd{margin:4px 0 12px}</style><h1>原线来源接驳审阅</h1><p>静态原站、步行与线路源证据。原车次、票价、座位、乘车与实际到场均未知；非正式推荐。</p>'+examples.map(r=>'<details open><summary>'+esc(r.name)+' · '+(r.proof?'原两端步行源证据，仅候选':'未证完整')+'</summary><dl><dt>原线路ID</dt><dd>'+esc(r.lineId)+'</dd><dt>原站</dt><dd>'+esc(r.originStation?.name)+' → '+esc(r.destinationStation?.name)+'</dd><dt>原门</dt><dd>'+esc(r.proof?.from.id)+' → '+esc(r.proof?.to.id)+'</dd><dt>两端原静态步行米数（非完整路线）</dt><dd>'+esc(r.proof?.localWalkingMetres?.toFixed(2))+'</dd><dt>原线路源路径</dt><dd>'+esc(r.pathDigest??'未知')+'</dd><dt>完整原线通行、车次、票价、座位、到场</dt><dd>未知 · 不推荐为正式可到</dd><dt>说明</dt><dd>'+esc(r.reason?(descriptions[r.reason]??'原来源未证')+'（'+r.reason+'）':'两端原站步行已证，原线路源几何不是乘车证明；原站牌/候车厅入口未证授权')+'</dd></dl></details>').join('')+'</html>';
}
