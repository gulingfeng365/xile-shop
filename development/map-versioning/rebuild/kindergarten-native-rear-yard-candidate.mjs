// Unimplemented rear-yard and two rear doorway concepts on existing original
// kindergarten parcels only. The actual signed building/fence/door remain
// unchanged. Planar avatar clearance is not child safety, fire or land approval.
import assert from 'node:assert/strict';
import {metre,national} from '../../../site/city2d-grid.js';
import {fromFloor,toFloor,overlaps} from '../../../site/city2d-rebuild-block.js';
import {verifyLot} from '../../../site/city2d-map-contract.js';
import {floorClear,blockClear,clip} from '../../../site/city2d-rebuild-physics.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {createOriginalKindergartenReader} from './kindergarten-native-ground-support-candidate.mjs';
const noAuthority={actualYardPlacement:null,actualNewDoorIDs:null,actualFenceIDs:null,actualGateIDs:null,actualLandRights:null,actualChildSafety:null,actualFireEgress:null,actualStructuralApproval:null,actualAccessibility:null,actualFenceSafety:null,actualChildcareUseAuthority:null,actualChildAdmissions:null,actualNewChildPlaces:0,actualNewOutdoorAccess:null,formalWriteAuthorized:false,mayActivate:false};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);Object.freeze(o)}return o;};
const project=(lot,r)=>{const a=fromFloor(lot,[r[0],r[1]]),b=fromFloor(lot,[r[0]+r[2],r[1]+r[3]]);return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])]};
const inside=(a,b,margin=0)=>a[0]>=b[0]+margin&&a[1]>=b[1]+margin&&a[0]+a[2]<=b[0]+b[2]-margin&&a[1]+a[3]<=b[1]+b[3]-margin;
const area=r=>r[2]*r[3]/576;
const route=(spec,p,r)=>r.every((b,i)=>floorClear(spec,p,r[Math.max(0,i-1)],b));
const segments=(r,check)=>r.every((b,i)=>check(r[Math.max(0,i-1)],b));
const both=(r,check)=>segments(r,check)&&segments([...r].reverse(),check);
function concept(lot,source,view,districtSurface){
 if(!national||metre!==24)throw Error('national source frame required');verifyLot(lot);
 const {spec}=lot,old=source.originalGroundPlan,furnished=source.proposedGroundPlan;
 const base={schema:'original-kindergarten-rear-yard-unimplemented-geometry-v1',sourceId:lot.id,district:lot.district,sourceEvidence:source.sourceEvidence,originalFootprint:[...lot.rect],originalParcel:[...lot.parcel],originalStreetDoor:[...lot.point],originalStreetThreshold:[...lot.threshold],originalLevels:spec.levels,originalDesignChildPlaces:source.originalDesignChildPlaces,originalDesignWorkstations:source.originalDesignWorkstations,originalLevelPlanDigest:source.originalLevelPlanDigest,originalActualRearWallRetained:true,originalActualStreetDoorRetained:true,originalActualRoomsAndFixturesRetained:true,...noAuthority};
 if(source.state!=='unplaced-existing-kindergarten-ground-fixture-concept'||!furnished||spec.frontage!==556||spec.depth!==416)return deep({...base,state:'original-ground-support-frame-unavailable'});
 const [a,b]=[toFloor(lot,[lot.parcel[0],lot.parcel[1]]),toFloor(lot,[lot.parcel[0]+lot.parcel[2],lot.parcel[1]+lot.parcel[3]])],parcel=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])],rear=-parcel[1],W=spec.frontage;
 const originalWall=[0,0,W,6],doorXs=[116,440],gap=24;
 if(old.walls.filter(w=>same(w,originalWall)).length!==1||!same(old.walls,furnished.walls)||rear<=42)return deep({...base,state:'original-rear-wall-or-parcel-frame-unavailable'});
 const originalYard=[8,-rear+8,W-16,rear-16],worldYard=project(lot,originalYard);
 if(!inside(originalYard,parcel,0)||!inside(worldYard,lot.parcel,0)||!districtSurface.contains(worldYard))return deep({...base,state:'candidate-yard-outside-original-parcel-or-admin'});
 const blocks=view.around([worldYard[0]-24,worldYard[1]-24,worldYard[2]+48,worldYard[3]+48]),own=blocks.find(b=>b.lots.some(l=>l.id===lot.id));if(!own)throw Error('original owner block unavailable');
 const others=blocks.flatMap(b=>b.lots.filter(l=>l.id!==lot.id).map(l=>l.rect));
 const protectedGeometry={originalBuildings:[lot.rect,...others],originalOtherBuildings:others,originalParking:blocks.flatMap(b=>b.lots.flatMap(l=>l.bays)),originalApproaches:blocks.flatMap(b=>b.lots.map(l=>l.approach)),originalRoads:blocks.flatMap(b=>b.roads),originalWalks:blocks.flatMap(b=>b.walks),originalCrossings:blocks.flatMap(b=>b.crossings),originalAprons:blocks.flatMap(b=>b.aprons),originalStations:blocks.flatMap(b=>(b.stations??[]).map(s=>s.rect))};
 const positiveHits=Object.fromEntries(Object.entries(protectedGeometry).map(([k,rects])=>[k,rects.filter(r=>overlaps(worldYard,r)).length]));
 if(Object.values(positiveHits).some(n=>n))return deep({...base,state:'candidate-yard-conflicts-original-signed-geometry',worldYard,positiveHits});
 const rearWallProposal=[[0,0,doorXs[0]-gap,6],[doorXs[0]+gap,0,doorXs[1]-doorXs[0]-2*gap,6],[doorXs[1]+gap,0,W-doorXs[1]-gap,6]];
 function openRear(plan){const rooms=structuredClone(plan.rooms),fixtures=structuredClone(plan.fixtures),walls=plan.walls.flatMap(w=>same(w,originalWall)?rearWallProposal.map(q=>[...q]):[[...w]]);return {...structuredClone(plan),rooms,fixtures,walls};}
 const withOld=openRear(old),withSupport=openRear(furnished);
 const fy=-rear+8,fs=-12; // 4u enclosure inside original inset, south edge ends at -8.
 const fence=[[8,fy,W-16,4],[8,fy+4,4,fs-fy],[W-12,fy+4,4,fs-fy],
 [8,fs,doorXs[0]-gap-8,4],[doorXs[0]+gap,fs,doorXs[1]-doorXs[0]-2*gap,4],[doorXs[1]+gap,fs,W-8-doorXs[1]-gap,4]];
 if(fence.some(r=>!inside(r,originalYard)))throw Error('candidate enclosure outside original yard');
 const clearPlay=[21,-rear+21,W-42,rear-42],worldPlay=project(lot,clearPlay),center=[W/2,-rear/2];
 assert.ok(inside(clearPlay,originalYard,9)&&area(clearPlay)>0&&districtSurface.contains(worldPlay));
 const doorProposals=[];
 const fenceClear=(a,b)=>!fence.some(r=>clip(r,a,b,8));
 const groundClear=(a,b)=>blockClear(own,fromFloor(lot,a),fromFloor(lot,b),8)&&
  !Object.values(protectedGeometry).flat().some(r=>clip(r,fromFloor(lot,a),fromFloor(lot,b),8));
 // For the proposed new opening only, omit the original building rectangle
 // from the crossing segment's solid list. Never omit any other original
 // obstacle; the actual old wall/door still blocks this crossing in reality.
 const bridgeProtected=Object.entries(protectedGeometry).filter(([k])=>k!=='originalBuildings').flatMap(([,r])=>r);
 for(const x of doorXs){
  const room=old.rooms.find(r=>r.kind==='playroom'&&r.door[0]===x);if(!room)throw Error('original playroom alignment absent');
  const inner=[x,9],threshold=[x,0],marker=[x,-24],indoor=[room.door,inner],bridge=[inner,threshold,marker],outside=[marker,center];
  const interiorClear1=(a,b)=>floorClear(spec,withOld,a,b),interiorClear2=(a,b)=>floorClear(spec,withSupport,a,b);
  const bridgeClear=(a,b)=>![...withOld.walls,...withOld.fixtures.map(f=>f.rect),...withSupport.walls,...withSupport.fixtures.map(f=>f.rect)].some(r=>clip(r,a,b,8))&&fenceClear(a,b)&&
   !bridgeProtected.some(r=>clip(r,fromFloor(lot,a),fromFloor(lot,b),8));
  if(!both(indoor,interiorClear1)||!both(indoor,interiorClear2)||!both(bridge,bridgeClear)||!both(outside,(a,b)=>groundClear(a,b)&&fenceClear(a,b)))throw Error('candidate rear doorway/yard route blocked '+x);
  // The existing signed rear wall must still block the same doorway bridge.
  assert.ok(clip(originalWall,inner,threshold,8));
  doorProposals.push({originalPlayroomId:room.id,proposedDoorWidthU:2*gap,originalIndoorRoomDoor:[...room.door],proposedThresholdLocal:threshold,proposedThresholdWorld:fromFloor(lot,threshold),proposedExteriorMarkerLocal:marker,proposedExteriorMarkerWorld:fromFloor(lot,marker),insideOriginalRoomToProposedOpening:indoor,proposedBridge:bridge,proposedYardRoute:outside,
   reverseAllThreeSegmentsAlsoVerified:true,originalActualRearWallStillBlocks:true,actualNewDoorID:null,actualChildSafety:null,actualFireEgress:null,actualNewOutdoorAccess:null});
 }
 const corners=[[clearPlay[0],clearPlay[1]],[clearPlay[0]+clearPlay[2],clearPlay[1]],[clearPlay[0],clearPlay[1]+clearPlay[3]],[clearPlay[0]+clearPlay[2],clearPlay[1]+clearPlay[3]]];
 for(const q of corners)if(!both([center,q],(a,b)=>groundClear(a,b)&&fenceClear(a,b)))throw Error('candidate yard clear surface disconnected');
 for(const r of [...source.originalGroundRoomRoutes,...source.originalFixtureRoutesPreserved])assert.ok(route(spec,withOld,r)&&route(spec,withSupport,r));
 for(const r of source.proposedNewFixtureRoutes)assert.ok(route(spec,withSupport,r));
 assert.ok(same(withOld.rooms,old.rooms)&&same(withOld.fixtures,old.fixtures)&&same(withSupport.rooms,furnished.rooms)&&same(withSupport.fixtures,furnished.fixtures)&&same(withOld.entry,old.entry)&&same(withOld.core,old.core));
 assert.equal(measureFloor(spec,withOld).grossM2,source.originalGroundMetrics.grossM2);assert.equal(measureFloor(spec,withOld).usableM2,source.originalGroundMetrics.usableM2);
 return deep({...base,state:'unimplemented-original-parcel-rear-opening-and-enclosure-planar-concept',originalRearWall:originalWall,rearWallProposal,originalLocalParcel:parcel,rearSetbackU:rear,kindergartenGroundWithProposedRearWallAndOriginalFixtures:withOld,kindergartenGroundWithProposedRearWallAndSupportConcept:withSupport,
  originalYardInsetLocal:originalYard,originalYardInsetWorld:worldYard,originalYardInsetM2:area(originalYard),proposedFenceLocal:fence,proposedFenceWorld:fence.map(r=>project(lot,r)),proposedClearPlayLocal:clearPlay,proposedClearPlayWorld:worldPlay,proposedClearPlayM2:area(clearPlay),proposedClearPlayCenterRoutesLocal:corners.map(q=>[center,q]),doorProposals,positiveHits,actualPlaySurfaceCertification:null,actualFenceHeightOrGateSafety:null,notSafeChildYardOrEmergencyExit:true});
}
export function reviewOriginalKindergartenRearYards(mapRoot){
 const context=openVerifiedSchoolBoundaryContext(mapRoot),reader=createOriginalKindergartenReader(mapRoot),nationalSource=reader.national(),rows=[];
 for(const s of nationalSource.rows){const {view,districtSurface,adminDigest}=context.districtFor(s.district),lot=view.locate(s.sourceId);
  assert.ok(lot&&same(lot.rect,s.originalFootprint)&&same(lot.point,s.originalDoor)&&s.sourceEvidence.adminDigest===adminDigest);
  rows.push(concept(lot,s,view,districtSurface));
 }
 return {scope:'all-original-20-kindergarten-existing-parcel-rear-concept-static-only',pin:expectedSchoolSourcePin,districtsScanned:nationalSource.districts,originalKindergartens:rows.length,rows,...noAuthority};
}
