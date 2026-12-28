import {metre} from '../../site/city2d-grid.js';
// Public source line + actual B static two-end station-marker walks are NOT
// the vehicle segment, a complete journey, a berth, a ticket or an arrival.
// Original current actor, destination and map source owners supplied read-only.
export const choiceIntercityAuthority=Symbol('original B intercity source and endpoint owners');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=1024;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const pt=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const modes=new Set(['大巴','城际','公交','高铁','普通铁路']);
const rail=new Set(['高铁','普通铁路']);
const unknown=code=>({ok:false,status:'unverified',code,stationAccessMetres:null,originStationWalkMetres:null,destinationStationWalkMetres:null,completeJourneyPath:null,
 sourceTransitTraversabilityVerified:false,formalArrival:false,authorizesTravel:false,authorizesBusiness:false});
const len=p=>Array.isArray(p)&&p.length>=2&&p.length<=8192&&p.every(point)?p.slice(1).reduce((n,x,i)=>n+Math.hypot(x[0]-p[i][0],x[1]-p[i][1]),0)/metre:NaN;
const validOwner=(x,s)=>x?.authorityVerified===true&&same(x.scope,s);
const endpoint=(x,y)=>x?.id===y.id&&x.districtId===y.districtId&&x.buildingRecordDigest===y.buildingRecordDigest&&x.entranceRecordDigest===y.entranceRecordDigest&&pt(x.point,y.point);
const pinMatch=(list,expected,keyId,keyDigest)=>Array.isArray(list)&&new Set(list.map(x=>x[keyId])).size===list.length&&list.every(x=>expected.some(y=>y[keyId]===x[keyId]&&y[keyDigest]===(x[keyDigest]??x.digest)));
const validEndpoint=x=>key(x?.id)&&key(x.districtId)&&point(x.point)&&sha(x.buildingRecordDigest)&&sha(x.entranceRecordDigest);
const pinBody=p=>[p.candidateBaseDigest,p.registryDigest,p.sourcePin,p.districtPagePins,p.shardPins,p.seamPins];
function mapValid(p,s,ids){
 return validOwner(p,s)&&sha(p.candidateBaseDigest)&&sha(p.registryDigest)&&key(p.sourcePin?.sourceRevision)&&sha(p.sourcePin?.manifestDigest)&&
 Array.isArray(p.districtPagePins)&&Array.isArray(p.shardPins)&&Array.isArray(p.seamPins)&&ids.every(id=>p.districtPagePins.some(x=>x.districtId===id&&sha(x.districtDigest))&&p.shardPins.some(x=>x.districtId===id&&sha(x.shardDigest)));
}
function sameLine(q,p){return ['lineId','name','mode','physicalId','source','pathDigest','stationDigest','ownerDependencyDigest'].every(k=>p?.[k]===q?.[k])}
const lineValid=q=>key(q?.lineId)&&key(q.name)&&modes.has(q.mode)&&sha(q.pathDigest)&&sha(q.stationDigest)&&sha(q.ownerDependencyDigest);
const flags=p=>p?.status==='original-station-walks-and-line-source-review-only'&&p.path===null&&p.completeJourneyPath===null&&p.sourceTransitTraversabilityVerified===false&&p.sourceTransitLengthBetweenStations===null&&
 p.recommendationEligible===false&&p.formalArrival===false&&['boardingPermission','operatingTransit','fares','seatAvailability','actualDeparture','actualTravelTime','serviceCapacity','employmentVerified','indoorAdmission'].every(k=>p[k]===null);
async function walkValid(w,door,station,reverse){
 if(!w||!door||!station||door.id===station.id||pt(door.point,station.point)||w.doorId!==door.id||w.stationId!==station.id||!pt(w.doorPoint,door.point)||!pt(w.stationPoint,station.point)||w.formalArrival!==false||w.stationMarkerOnly!==true||w.boardingBerthVerified!==false||!nat(w.apronRoadSamples)||!sha(w.pathDigest)||
    !Array.isArray(w.path)||!pt(w.path[0],reverse?station.point:door.point)||!pt(w.path.at(-1),reverse?door.point:station.point)||await hash(w.path)!==w.pathDigest)return null;
 const m=len(w.path);return Number.isFinite(m)&&m>0&&Math.abs(m-w.distanceMetres)<=1e-6?m:null;
}
export function createBIntercitySourceReader({service,readCurrentOriginalPosition,readCurrentOriginalDestination,readCurrentMapPins}={},authority){
 if(authority!==choiceIntercityAuthority||typeof service?.query!=='function'||typeof service?.prove!=='function'||[readCurrentOriginalPosition,readCurrentOriginalDestination,readCurrentMapPins].some(f=>typeof f!=='function'))throw Error('original B intercity source owners required');
 return Object.freeze({
  async readIntercitySource({scope,optionId,optionVersion,originId,destinationId,lineId,fromStopIndex,toStopIndex}={},auth){
   if(auth!==authority||!key(scope?.actorScope)||!key(scope.epochId)||!key(scope.regionId)||!nat(scope.worldVersion)||!nat(scope.worldMs)||
      ![optionId,optionVersion,originId,destinationId,lineId].every(key)||originId===destinationId||!nat(fromStopIndex)||!nat(toStopIndex)||fromStopIndex>=toStopIndex)return unknown('invalid-intercity-source-scope');
   const op={scope,originId},dp={scope,domain:'transport',optionId,optionVersion,destinationId};
   try{
    const [o,d]=await Promise.all([readCurrentOriginalPosition(op),readCurrentOriginalDestination(dp)]);
    if(!validOwner(o,scope)||!validEndpoint(o)||o.id!==originId||o.room!=='street'||o.vehicle!==false||o.outdoorOriginalPositionVerified!==true||o.originalDoorApproachMatched!==true||!nat(o.sceneRevision))return unknown('original-current-outdoor-origin-unverified');
    if(!validOwner(d,scope)||!validEndpoint(d)||d.id!==destinationId||d.districtId!==scope.regionId||d.optionId!==optionId||d.optionVersion!==optionVersion)return unknown('original-business-destination-unverified');
    const q=await service.query(originId,destinationId,lineId,fromStopIndex,toStopIndex);
    if(!q||q.from?.id!==originId||q.to?.id!==destinationId||q.from.buildingRecordDigest!==o.buildingRecordDigest||q.from.entranceRecordDigest!==o.entranceRecordDigest||
       q.to.buildingRecordDigest!==d.buildingRecordDigest||q.to.entranceRecordDigest!==d.entranceRecordDigest||!lineValid(q.line)||q.line.lineId!==lineId||
       q.fromStopIndex!==fromStopIndex||q.toStopIndex!==toStopIndex||!Array.isArray(q.lineShardPins)||!q.lineShardPins.length||q.lineShardPins.length>296)return unknown('original-passenger-line-or-station-source-unverified');
    const ids=[...new Set([o.districtId,d.districtId,...q.lineShardPins.map(x=>x.districtId)])];if(ids.length>296||ids.some(x=>!key(x)))return unknown('original-line-scope-unverified');
    const mp={scope,districtIds:ids},pins=await readCurrentMapPins(mp);
    if(!mapValid(pins,scope,ids)||q.registryDigest!==pins.registryDigest||q.expectedBaseDigest!==pins.candidateBaseDigest||
       !pinMatch(q.stationPagePins,pins.districtPagePins,'districtId','districtDigest')||!pinMatch(q.lineShardPins,pins.shardPins,'districtId','shardDigest')||
       [o.districtId,d.districtId].some(id=>!q.stationPagePins.some(p=>p.districtId===id)))return unknown('original-line-or-station-page-pin-unverified');
    const p=await service.prove(q);
    if(!flags(p)){
     const safeReasons=new Set(['original-door-to-station-marker-connection-unverified','original-line-local-dependency-pin-changed','original-line-or-candidate-base-pin-changed','original-passenger-line-source-unverified','original-home-destination-or-station-owner-pin-unverified','original-station-page-pin-unverified','original-road-owner-pin-unverified']);
     const partial=p?.reason==='original-door-to-station-marker-connection-unverified'&&sameLine(q.line,p.sourceLine)&&p.sourceStations?.origin?.id===q.fromStation?.id&&p.sourceStations.origin.name===q.fromStation.name&&p.sourceStations.origin.recordDigest===q.fromStation.recordDigest&&p.sourceStations?.destination?.id===q.toStation?.id&&p.sourceStations.destination.name===q.toStation.name&&p.sourceStations.destination.recordDigest===q.toStation.recordDigest;
     const failure=unknown(safeReasons.has(p?.reason)?p.reason:'original-intercity-source-unverified');
     if(!partial)return failure;
     const [po,pd,pp,pq]=await Promise.all([readCurrentOriginalPosition(op),readCurrentOriginalDestination(dp),readCurrentMapPins(mp),service.query(originId,destinationId,lineId,fromStopIndex,toStopIndex)]);
     if(!validOwner(po,scope)||!validOwner(pd,scope)||po.room!=='street'||po.vehicle!==false||po.sceneRevision!==o.sceneRevision||po.outdoorOriginalPositionVerified!==true||po.originalDoorApproachMatched!==true||
        !endpoint(po,o)||!endpoint(pd,d)||pd.optionId!==optionId||pd.optionVersion!==optionVersion||!mapValid(pp,scope,ids)||!eq(pinBody(pp),pinBody(pins))||!eq(pq,q))return unknown('original-intercity-owner-or-source-changed');
     return {...failure,scope,optionId,optionVersion,partialStationSource:{lineName:q.line.name,mode:q.line.mode,originStationName:q.fromStation.name,destinationStationName:q.toStation.name,originWalkVerified:p.originWalkVerified===true&&point(p.sourceStations.origin.point)&&o.id!==p.sourceStations.origin.id&&!pt(o.point,p.sourceStations.origin.point),destinationWalkVerified:p.destinationWalkVerified===true&&point(p.sourceStations.destination.point)&&d.id!==p.sourceStations.destination.id&&!pt(d.point,p.sourceStations.destination.point)}};
    }
    if(!sameLine(q.line,p.sourceLine)||p.sourceLine.passengerSourceCatalogue!==true||p.sourceLine.stationOrderOnly!==true||p.sourceLine.completePhysicalRouteVerified!==false||p.sourceLine.operationAuthority!==null||
       !eq(p.sourceLine.roadOwnerPin,q.road)||p.registryDigest!==pins.registryDigest||p.candidateBaseDigest!==pins.candidateBaseDigest||!eq(p.sourcePin,pins.sourcePin)||
       !eq(p.stationPagePins,q.stationPagePins)||!eq(p.lineShardPins,q.lineShardPins)||!pinMatch(p.lineSeamPins,pins.seamPins,'seamId','revision')||!endpoint(p.from,o)||!endpoint(p.to,d))return unknown('original-intercity-proof-pin-unverified');
    const a=p.sourceStations?.origin,b=p.sourceStations?.destination,kind=rail.has(q.line.mode)?'rail-station':'bus-stop';
    if(!a||!b||a.id!==q.fromStation?.id||b.id!==q.toStation?.id||a.name!==q.fromStation.name||b.name!==q.toStation.name||
       a.recordDigest!==q.fromStation.recordDigest||b.recordDigest!==q.toStation.recordDigest||a.kind!==kind||b.kind!==kind||
       a.districtId!==o.districtId||b.districtId!==d.districtId||a.cityId===b.cityId||a.boardingPermission!==null||b.boardingPermission!==null||!point(a.point)||!point(b.point))return unknown('original-intercity-marker-unverified');
    const {proofDigest,...body}=p;
    if(!sha(proofDigest)||await hash(body)!==proofDigest)return unknown('original-intercity-proof-digest-unverified');
    const x=await walkValid(p.originWalk,o,a,false),y=await walkValid(p.destinationWalk,d,b,true);
    if(x===null||y===null||Math.abs(x+y-p.localWalkingMetres)>1e-6)return unknown('original-station-walking-metric-unverified');
    const [afterO,afterD,afterPins,afterQ]=await Promise.all([readCurrentOriginalPosition(op),readCurrentOriginalDestination(dp),readCurrentMapPins(mp),service.query(originId,destinationId,lineId,fromStopIndex,toStopIndex)]);
    if(!validOwner(afterO,scope)||!validOwner(afterD,scope)||afterO.outdoorOriginalPositionVerified!==true||afterO.originalDoorApproachMatched!==true||afterO.room!=='street'||afterO.vehicle!==false||
       afterO.sceneRevision!==o.sceneRevision||!endpoint(afterO,o)||!endpoint(afterD,d)||afterD.optionId!==optionId||afterD.optionVersion!==optionVersion||
       !mapValid(afterPins,scope,ids)||!eq(pinBody(afterPins),pinBody(pins))||!eq(afterQ,q))return unknown('original-intercity-owner-or-source-changed');
    // Only public station names/IDs and local static evidence metres; no
    // original home coordinates, role identity, full line geometry, prices
    // or current trip details. Never convert these to journey duration.
    return {ok:true,scope,optionId,optionVersion,status:'station-access-only',lineId,lineName:q.line.name,mode:q.line.mode,
     fromStation:{id:a.id,name:a.name},toStation:{id:b.id,name:b.name},originStationWalkMetres:x,destinationStationWalkMetres:y,stationAccessMetres:x+y,
     sourcePathDigest:q.line.pathDigest,proofDigest,originMarkerOnly:true,destinationMarkerOnly:true,originApronRoadSamples:p.originWalk.apronRoadSamples,destinationApronRoadSamples:p.destinationWalk.apronRoadSamples,boardingBerthVerified:false,completeJourneyPath:null,sourceTransitTraversabilityVerified:false,formalArrival:false,authorizesTravel:false,authorizesBusiness:false};
   }catch{return unknown('original-intercity-owner-unavailable')}
  }
 });
}
export function applyBIntercitySourceChoice({option,evidence}={},authority){
 if(authority!==choiceIntercityAuthority||!option)return null;
 // Existing actual original paid bus/seat/fare entry remains separate.
 if(option.source==='original-paid-bus-wait-offer')return {...option};
 const metrics={...option.metrics,stationAccessMetres:null,originStationWalkMetres:null,destinationStationWalkMetres:null,staticRouteMetres:null,walkingMetres:null,rideMetres:null,durationMs:null,totalCost:null,transfers:null};
 const verified=evidence?.ok===true&&same(evidence.scope,option.scope)&&evidence.optionId===option.id&&evidence.optionVersion===option.version&&evidence.status==='station-access-only'&&
    evidence.completeJourneyPath===null&&evidence.sourceTransitTraversabilityVerified===false&&evidence.formalArrival===false&&['stationAccessMetres','originStationWalkMetres','destinationStationWalkMetres'].every(k=>typeof evidence[k]==='number'&&Number.isFinite(evidence[k])&&evidence[k]>0)&&
    Math.abs(evidence.stationAccessMetres-evidence.originStationWalkMetres-evidence.destinationStationWalkMetres)<=1e-6;
 let stationSource=evidence?.partialStationSource&&same(evidence.scope,option.scope)&&evidence.optionId===option.id&&evidence.optionVersion===option.version?evidence.partialStationSource:null;
 if(verified){for(const k of ['stationAccessMetres','originStationWalkMetres','destinationStationWalkMetres'])metrics[k]=evidence[k];
  stationSource={lineName:evidence.lineName,mode:evidence.mode,originStationName:evidence.fromStation.name,destinationStationName:evidence.toStation.name,originWalkVerified:true,destinationWalkVerified:true,stationMarkerOnly:true,boardingBerthVerified:false};}
 return {...option,metrics,routeStatus:verified?'station-access-only':'unverified',stationSource,availability:option.availability==='unavailable'?'unavailable':'unknown',
  reason:verified?'b-intercity-station-walks-only':evidence?.code??'original-intercity-source-unverified'};
}

// Public source coverage only. An absent complete B walking scan does NOT
// become zero station connections; source path coverage never implies
// service/vehicles/passenger eligibility. No per-role data or source geometry.
export async function projectBIntercitySourceCoverage({transit,registryPin,sourcePin,rows=null}={},authority){
 const fail=()=>({ok:false,authorizesTravel:false,completeJourneyCount:null});
 if(authority!==choiceIntercityAuthority||!sha(registryPin?.registryDigest)||registryPin.revision!==sourcePin?.sourceRevision||registryPin.manifestDigest!==sourcePin.manifestDigest||
    !eq(transit?.snapshot,sourcePin)||!Array.isArray(transit.lines)||transit.lines.length!==199||new Set(transit.lines.map(l=>l.lineId)).size!==199)return fail();
 try{
  const lines=transit.lines.map(l=>{if(!key(l.lineId)||!key(l.name)||!modes.has(l.mode)||!(l.pathDigest===null||sha(l.pathDigest)))throw Error('original line source invalid');return {lineId:l.lineId,name:l.name,mode:l.mode,sourcePathKnown:l.pathDigest!==null}});
  let twoEndSourceVerifiedCount=null,unknownReasons=null;
  if(rows!==null){
   if(!Array.isArray(rows)||rows.length!==lines.length||new Set(rows.map(r=>r.lineId)).size!==lines.length)return fail();
   twoEndSourceVerifiedCount=0;unknownReasons={};
   for(const r of rows){
    const original=transit.lines.find(l=>l.lineId===r.lineId);
    if(!original||r.pathDigest!==original.pathDigest||r.formalArrival!==false||r.recommendationEligible!==false||r.sourceTransitTraversabilityVerified!==false)return fail();
    if(r.proof){const p=r.proof,{proofDigest,...body}=p;if(!flags(p)||p.registryDigest!==registryPin.registryDigest||!eq(p.sourcePin,sourcePin)||!sha(proofDigest)||await hash(body)!==proofDigest||
       p.sourceLine.lineId!==r.lineId||p.sourceLine.pathDigest!==r.pathDigest||p.sourceLine.stationDigest!==original.stationDigest||p.sourceLine.mode!==original.mode||!Number.isFinite(p.localWalkingMetres)||p.localWalkingMetres<=0)return fail();
     const a=await walkValid(p.originWalk,p.from,p.sourceStations?.origin,false),b=await walkValid(p.destinationWalk,p.to,p.sourceStations?.destination,true);if(a===null||b===null||Math.abs(a+b-p.localWalkingMetres)>1e-6)return fail();
     twoEndSourceVerifiedCount++
    }else{const reason=['original-line-source-path-unknown','original-line-endpoint-source-unknown','no-nearby-original-door-source','original-station-walking-connection-unverified'].includes(r.reason)?r.reason:'unverified-original-source';unknownReasons[reason]=(unknownReasons[reason]??0)+1}
   }
  }
  const known=lines.filter(x=>x.sourcePathKnown).length;
  return {ok:true,registryDigest:registryPin.registryDigest,sourceRevision:sourcePin.sourceRevision,sourceLineCount:lines.length,knownSourcePathCount:known,
   unknownSourcePathCount:lines.length-known,twoEndSourceVerifiedCount,unknownReasons,missingSourceLines:lines.filter(x=>!x.sourcePathKnown),
   completeJourneyCount:null,operatingTransitCount:null,fares:null,departure:null,seatAvailability:null,actualTravelTime:null,authorizesTravel:false};
 }catch{return fail()}
}
