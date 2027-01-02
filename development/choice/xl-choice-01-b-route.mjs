import {metre} from '../../site/city2d-grid.js';
// Reuse B's exact original map source service. This is a private read-only
// join to current original position/business/map owners, not navigation,
// destination substitution, route simulation, fare or transaction creation.
export const choiceBRouteAuthority=Symbol('original B route and present owner evidence');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const pt=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const identical=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const unknown=(code)=>({ok:false,status:'unverified',code,staticRouteMetres:null,currentRouteMetres:null,currentDurationMs:null,formalArrival:false,authorizesNavigation:false,authorizesBusiness:false});
const pathLength=path=>Array.isArray(path)&&path.length>=2&&path.length<=8192&&path.every(point)?path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0)/metre:NaN;
const endpoint=(row,id,expected)=>row?.id===id&&row.districtId===expected.districtId&&row.buildingRecordDigest===expected.buildingRecordDigest&&row.entranceRecordDigest===expected.entranceRecordDigest&&(!expected.point||pt(row.point,expected.point));
const pinsMatch=(got,expected,field)=>Array.isArray(got)&&got.length>0&&new Set(got.map(x=>x.districtId)).size===got.length&&got.every(x=>expected.some(y=>y.districtId===x.districtId&&y[field]===(x[field]??x.digest)));
const validOwner=(r,scope)=>r?.authorityVerified===true&&same(r.scope,scope);
function validPins(p,scope,districts){
 return validOwner(p,scope)&&sha(p.candidateBaseDigest)&&sha(p.registryDigest)&&key(p.sourcePin?.sourceRevision)&&sha(p.sourcePin?.manifestDigest)&&
  Array.isArray(p.shardPins)&&Array.isArray(p.districtPagePins)&&districts.every(id=>p.shardPins.some(s=>s.districtId===id&&sha(s.shardDigest))&&p.districtPagePins.some(s=>s.districtId===id&&sha(s.districtDigest)));
}
const safePins=p=>[p.candidateBaseDigest,p.registryDigest,p.sourcePin,p.shardPins,p.districtPagePins,p.graphPins??null];
// Original scene shape used by world63-occupation-duty-scene/pilot-scene
// readers (source authoritative-scene, exact id/cid/generation and sample
// clocks). Scene room alone is NOT walking/vehicle authority; independently
// reviewed original footing and the exact original entrance are required.
export function projectBPositionFromOriginalScene({scope,actor,scene,footing,entrance}={},authority){
 if(authority!==choiceBRouteAuthority||actor?.authorized!==true||!same(actor.scope,scope)||!key(scope?.actorScope)||!key(scope.epochId)||!key(scope.regionId)||!nat(scope.worldVersion)||!nat(scope.worldMs)||!key(actor.id)||!key(actor.cid)||(!nat(actor.generation)||actor.generation===0)||
    scene?.source!=='authoritative-scene'||scene.id!==actor.id||scene.cid!==actor.cid||scene.generation!==actor.generation||scene.epochId!==scope.epochId||
    scene.worldVersion!==scope.worldVersion||scene.sampleWorldMs!==scope.worldMs||scope.motionMs!==undefined&&scene.motionMs!==scope.motionMs||
    (!nat(scene.sceneRevision)||scene.sceneRevision===0)||scene.room!=='street'||!point(scene.position)||
    !validOwner(footing,scope)||footing.id!==actor.id||footing.cid!==actor.cid||footing.generation!==actor.generation||footing.sceneRevision!==scene.sceneRevision||
    footing.mode!=='walk'||footing.vehicle!==false||footing.outdoorGroundVerified!==true||!pt(footing.position,scene.position)||
    entrance?.authorityVerified!==true||!key(entrance.id)||!key(entrance.districtId)||!sha(entrance.buildingRecordDigest)||!sha(entrance.entranceRecordDigest)||!pt(entrance.point,scene.position))return null;
 return {authorityVerified:true,scope,id:entrance.id,districtId:entrance.districtId,point:[...scene.position],buildingRecordDigest:entrance.buildingRecordDigest,
  entranceRecordDigest:entrance.entranceRecordDigest,room:'street',vehicle:false,sceneRevision:scene.sceneRevision,outdoorOriginalPositionVerified:true,originalDoorApproachMatched:true};
}
export function createBChoiceRouteReader({localService,crossService,graphService,readCurrentOriginalPosition,readCurrentOriginalDestination,readCurrentMapPins,readCurrentDynamicWalkingRoute}={},authority){
 if(authority!==choiceBRouteAuthority||typeof localService?.query!=='function'||typeof localService?.prove!=='function'||typeof localService?.verifyPrior!=='function'||
    [readCurrentOriginalPosition,readCurrentOriginalDestination,readCurrentMapPins].some(f=>typeof f!=='function'))throw Error('original B route and current owners required');
 return Object.freeze({
  async readRoute({scope,domain,optionId,optionVersion,originId,destinationId,edgeId=null,graphRequired=false}={},auth){
   if(auth!==authority||!key(scope?.actorScope)||!key(scope.epochId)||!key(scope.regionId)||!nat(scope.worldVersion)||!nat(scope.worldMs)||!['shopping','housing','jobs','transport'].includes(domain)||typeof graphRequired!=='boolean'||
      ![optionId,optionVersion,originId,destinationId].every(key)||originId===destinationId)return unknown('invalid-original-route-scope');
   const positionInput={scope,originId},destinationInput={scope,domain,optionId,optionVersion,destinationId};
   try{
    const [position,destination]=await Promise.all([readCurrentOriginalPosition(positionInput),readCurrentOriginalDestination(destinationInput)]);
    // Original B source starts at a specific exterior DOOR point. A person
    // anywhere else, indoors, vehicle, other home, guessed coordinate or
    // missing current actor/scene proof cannot inherit that static route.
    if(!validOwner(position,scope)||position.room!=='street'||position.vehicle!==false||position.outdoorOriginalPositionVerified!==true||position.originalDoorApproachMatched!==true||
       position.id!==originId||!point(position.point)||!key(position.districtId)||!nat(position.sceneRevision)||
       !sha(position.buildingRecordDigest)||!sha(position.entranceRecordDigest))return unknown('original-current-outdoor-origin-unverified');
    if(!validOwner(destination,scope)||destination.optionId!==optionId||destination.optionVersion!==optionVersion||destination.id!==destinationId||
       destination.districtId!==scope.regionId||!point(destination.point)||!sha(destination.buildingRecordDigest)||!sha(destination.entranceRecordDigest))return unknown('original-business-destination-unverified');
    const districts=[...new Set([position.districtId,destination.districtId])],pinsInput={scope,districtIds:districts},pins=await readCurrentMapPins(pinsInput);
    if(!validPins(pins,scope,districts))return unknown('original-A-route-pins-unverified');
    const across=districts.length>1;
    if(graphRequired&&(across||typeof graphService?.query!=='function'||typeof graphService?.prove!=='function'||!Array.isArray(pins.graphPins)))return unknown('original-exact-local-graph-unavailable');
    if(across&&(!key(edgeId)||typeof crossService?.query!=='function'||typeof crossService?.prove!=='function'))return unknown('original-cross-district-connector-missing');
    const service=across?crossService:graphRequired?graphService:localService,q=across?await service.query(originId,destinationId,edgeId):graphRequired?await service.query(originId,destinationId,position.districtId):await service.query(originId,destinationId);
    if(!q||q.from?.id!==originId||q.to?.id!==destinationId||q.from.buildingRecordDigest!==position.buildingRecordDigest||q.from.entranceRecordDigest!==position.entranceRecordDigest||
       q.to.buildingRecordDigest!==destination.buildingRecordDigest||q.to.entranceRecordDigest!==destination.entranceRecordDigest||
       q.registryDigest!==pins.registryDigest||q.expectedBaseDigest!==pins.candidateBaseDigest)return unknown('original-B-endpoint-or-base-pin-unverified');
    if(across&&(!sha(q.edgeDigest)||!sha(q.road?.recordDigest)||!pinsMatch(q.districtPagePins,pins.districtPagePins,'districtDigest')||!pinsMatch(q.edgeShardPins,pins.shardPins,'shardDigest')||
       districts.some(id=>!q.districtPagePins.some(p=>p.districtId===id)||!q.edgeShardPins.some(p=>p.districtId===id))))return unknown('original-cross-district-page-or-road-pin-unverified');
    if(graphRequired&&(!sha(q.graphDigest)||!sha(q.shardDigest)||!sha(q.districtPageDigest)||q.districtId!==position.districtId||
      !pins.graphPins.some(x=>x.districtId===q.districtId&&x.graphDigest===q.graphDigest)||!pins.shardPins.some(x=>x.districtId===q.districtId&&x.shardDigest===q.shardDigest)||
      !pins.districtPagePins.some(x=>x.districtId===q.districtId&&x.districtDigest===q.districtPageDigest)))return unknown('original-local-graph-shard-page-pin-unverified');
    const proof=await service.prove(q);
    const status=across?'complete-static-original-cross-district-candidate-only':graphRequired?'static-original-graph-commute-candidate':'static-original-commute-candidate';
    if(proof?.status!==status)return unknown(across?'original-cross-district-complete-path-unverified':graphRequired?'original-exact-graph-route-unverified':'original-local-walking-path-unverified');
    const from=across?proof.origin:proof.from,to=across?proof.destination:proof.to;
    if(!endpoint(from,originId,position)||!endpoint(to,destinationId,destination)||!identical(proof.sourcePin,pins.sourcePin)||proof.registryDigest!==pins.registryDigest||
       proof.candidateBaseDigest!==pins.candidateBaseDigest||proof.formalArrival!==false||proof.recommendationEligible!==false||proof.actualTravelTime!==null||
       !sha(proof.pathDigest)||!sha(proof.proofDigest)||!Array.isArray(proof.path)||!pt(proof.path[0],position.point)||!pt(proof.path.at(-1),destination.point))return unknown('B-route-endpoints-or-provenance-unverified');
    const {proofDigest,...body}=proof,metres=pathLength(proof.path);
    if(await hash(body)!==proofDigest||await hash(proof.path)!==proof.pathDigest||!Number.isFinite(metres)||metres<=0||Math.abs(metres-proof.distanceMetres)>1e-6)return unknown('B-route-path-or-distance-unverified');
    if(across){
     const e=proof.edgeEvidence,connectors=proof.connectors;
     if(e?.edgeId!==edgeId||e.edgeDigest!==q.edgeDigest||!identical(e.road,q.road)||!identical(e.districtPagePins,q.districtPagePins)||!identical(e.edgeShardPins,q.edgeShardPins)||
        !Array.isArray(e.sourceBoundaryPath)||e.sourceBoundaryPath.length<2||!Array.isArray(connectors)||connectors.length!==2||
        connectors[0].districtId!==position.districtId||connectors[1].districtId!==destination.districtId)return unknown('B-cross-district-connector-chain-unverified');
     for(const c of connectors){if(!Array.isArray(c.path)||c.path.length<2||!sha(c.pathDigest)||await hash(c.path)!==c.pathDigest||!Number.isFinite(pathLength(c.path)))return unknown('B-cross-district-connector-path-unverified')}
     if(!pt(connectors[0].path[0],position.point)||!pt(connectors[0].path.at(-1),e.sourceBoundaryPath[0])||!pt(connectors[1].path[0],e.sourceBoundaryPath.at(-1))||!pt(connectors[1].path.at(-1),destination.point)||
       !identical([connectors[0].path,e.sourceBoundaryPath,connectors[1].path].flatMap((p,i)=>i?p.slice(1):p),proof.path))return unknown('B-cross-district-discontinuous-path');
    }else if(graphRequired){
     if(proof.districtId!==q.districtId||proof.graphDigest!==q.graphDigest||proof.shardDigest!==q.shardDigest||proof.districtPageDigest!==q.districtPageDigest||!sha(proof.baseGraphDigest)||
       !Array.isArray(proof.nodeIds)||proof.nodeIds.length<2||proof.nodeIds.length>64||proof.nodeIds[0]!==originId||proof.nodeIds.at(-1)!==destinationId||
       new Set(proof.nodeIds).size!==proof.nodeIds.length||!Array.isArray(proof.edgeProofPins)||proof.edgeProofPins.length!==proof.nodeIds.length-1||
       proof.hopCount!==proof.edgeProofPins.length||proof.multihop!==(proof.hopCount>1)||!Array.isArray(proof.edgeKinds)||proof.edgeKinds.length!==proof.hopCount||
       proof.edgeProofPins.some((p,i)=>p.from!==proof.nodeIds[i]||p.to!==proof.nodeIds[i+1]||!['static-local-door-edge','static-walking-seam'].includes(p.kind)||p.kind!==proof.edgeKinds[i]||!sha(p.sourceEdgeDigest))||
       proof.crossBlockHops!==proof.edgeProofPins.filter(p=>p.kind==='static-walking-seam').length||proof.surfaceSamples?.unmarkedRoad!==0||proof.dynamicSignalCompliance!==null||proof.employmentVerified!==null||proof.serviceCapacity!==null||proof.rights!==null||proof.indoorAdmission!==null||
       !Array.isArray(proof.attachmentPins)||proof.attachmentPins.some(p=>!proof.nodeIds.includes(p.sourceId)||!sha(p.buildingRecordDigest)||!sha(p.entranceRecordDigest)||!sha(p.sourceEdgeDigest)))return unknown('B-original-graph-chain-unverified');
    }else if(!pinsMatch(proof.shardPins,pins.shardPins,'shardDigest')||!await localService.verifyPrior(proof))return unknown('B-local-path-current-pin-unverified');
    // Optional dynamic ORIGINAL owner; static source never establishes real
    // passability/ETA. Even verified current traversal is not arrival.
    let currentRouteMetres=null,currentDurationMs=null;
    if(typeof readCurrentDynamicWalkingRoute==='function'){
     try{const d=await readCurrentDynamicWalkingRoute({scope,originId,destinationId,proofDigest,pathDigest:proof.pathDigest,registryDigest:pins.registryDigest,sceneRevision:position.sceneRevision});
      if(validOwner(d,scope)&&d.originId===originId&&d.destinationId===destinationId&&d.proofDigest===proofDigest&&d.pathDigest===proof.pathDigest&&d.registryDigest===pins.registryDigest&&
       d.sceneRevision===position.sceneRevision&&d.currentTraversalVerified===true&&d.dynamicSignalCompliance===true&&Math.abs(d.routeMetres-metres)<=1e-6&&nat(d.estimatedDurationMs)&&d.estimatedDurationMs>0){
        currentRouteMetres=metres;currentDurationMs=d.estimatedDurationMs;
      }
     }catch{}
    }
    // Recheck all original current sources after route computation. A user
    // who moved or whose owner/pin changed cannot retain an old origin proof.
    const [afterPosition,afterDestination,afterPins]=await Promise.all([readCurrentOriginalPosition(positionInput),readCurrentOriginalDestination(destinationInput),readCurrentMapPins(pinsInput)]);
    if(!validOwner(afterPosition,scope)||!validOwner(afterDestination,scope)||!validPins(afterPins,scope,districts)||
       afterPosition.outdoorOriginalPositionVerified!==true||afterPosition.originalDoorApproachMatched!==true||afterPosition.room!=='street'||afterPosition.vehicle!==false||afterPosition.sceneRevision!==position.sceneRevision||
       !endpoint(afterPosition,originId,position)||!endpoint(afterDestination,destinationId,destination)||afterDestination.optionVersion!==optionVersion||afterDestination.optionId!==optionId||
       !identical(safePins(afterPins),safePins(pins)))return unknown('original-route-position-or-pin-changed');
    // No private coordinates, origin building ID, owner records or full
    // paths leave this adapter; only current role-scoped metrics/provenance.
    return {ok:true,scope,domain,optionId,optionVersion,status:currentRouteMetres===null?'static-only':'current-verified',staticRouteMetres:metres,currentRouteMetres,currentDurationMs,proofDigest,pathDigest:proof.pathDigest,registryDigest:pins.registryDigest,
      crossDistrict:across,proofKind:across?'cross-district-source':graphRequired?'same-district-graph':'same-district-source',hopCount:graphRequired?proof.hopCount:null,crossBlockHops:graphRequired?proof.crossBlockHops:null,formalArrival:false,authorizesNavigation:false,authorizesBusiness:false};
   }catch{return unknown('original-route-owner-unavailable')}
  }
 });
}
export function applyBRouteChoice({domain,option,route,routeRequired=true}={},authority){
 if(authority!==choiceBRouteAuthority||!option||typeof routeRequired!=='boolean'||!['shopping','housing','jobs','transport'].includes(domain))return null;
 // Consumer delivery/virtual fulfilment, and paid transit/multimodal ride
 // segments cannot inherit a residential-to-door walking route as their
 // commercial fee or actual complete journey. Leave original terms alone.
 if(domain==='shopping'&&['delivery','virtual-inventory'].includes(option.fulfillment)||domain==='transport'&&(option.source==='original-paid-bus-wait-offer'||option.metrics?.rideMetres!=null))return {...option};
 const metrics={...option.metrics,staticRouteMetres:null};
 // This adapter is for a walking door-to-door requirement only. Existing
 // separate original paid-bus fare or other business conditions stay intact.
 if(domain==='shopping'||domain==='housing')metrics.metres=null;
 if(domain==='jobs'){metrics.commuteMetres=null;metrics.commuteMs=null}
 if(domain==='transport'){metrics.walkingMetres=null;metrics.durationMs=null}
 const valid=route?.ok===true&&same(route.scope,option.scope)&&route.domain===domain&&route.optionId===option.id&&route.optionVersion===option.version&&route.formalArrival===false&&
    ['static-only','current-verified'].includes(route.status)&&typeof route.staticRouteMetres==='number'&&Number.isFinite(route.staticRouteMetres)&&route.staticRouteMetres>0;
 let routeProof=null,status='unverified',reason=route?.code==='original-cross-district-complete-path-unverified'||route?.code==='original-cross-district-connector-missing'?'b-cross-district-connector-unverified':/graph/i.test(route?.code??'')?'b-exact-graph-unverified':'b-original-route-unverified';
 if(valid){
  metrics.staticRouteMetres=route.staticRouteMetres;routeProof={kind:route.proofKind,proofDigest:route.proofDigest,pathDigest:route.pathDigest,registryDigest:route.registryDigest,hopCount:route.hopCount,crossBlockHops:route.crossBlockHops};status='static-only';reason='b-static-route-only-dynamic-unknown';
  if(route.status==='current-verified'&&route.currentRouteMetres===route.staticRouteMetres&&nat(route.currentDurationMs)&&route.currentDurationMs>0){
   status='current-verified';reason='b-current-route-proof';
   if(domain==='shopping'||domain==='housing')metrics.metres=route.currentRouteMetres;
   if(domain==='jobs'){metrics.commuteMetres=route.currentRouteMetres;metrics.commuteMs=route.currentDurationMs}
   if(domain==='transport'){metrics.walkingMetres=route.currentRouteMetres;metrics.durationMs=route.currentDurationMs}
  }
 }
 return {...option,metrics,routeStatus:status,routeProof,reason:routeRequired&&status!=='current-verified'&&option.availability==='available'?reason:option.reason??reason,
   availability:routeRequired&&status!=='current-verified'&&option.availability==='available'?'unknown':option.availability};
}
