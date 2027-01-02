// Original signed three civic worksite programmes; source-only placement review.
// No legal authority, police operations, employment, or actual public access.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {readArtifact} from './artifact.mjs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {measureServiceRoomAccess} from '../../../site/city2d-rebuild-floor.js';
import {specializedProgrammes,classifyVerifiedSpecialization} from '../xl-map-02-d-specialized-programmes.mjs';
import {cities,address} from '../../../site/city2d-jobs.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),check=(b,m)=>{if(!b)throw Error(m)},near=(a,b)=>Math.abs(a-b)<1e-6;
const types=['municipal-service','community-police-service','judicial-public-service'];
const expectedPin='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27';
const area=r=>r.rect[2]*r.rect[3]/576;
const tuple=r=>[r.id,r.kind,r.label,r.door,r.point,r.capacity??null];
const contains=(a,b)=>b[0]>=a[0]&&b[1]>=a[1]&&b[0]+b[2]<=a[0]+a[2]&&b[1]+b[3]<=a[1]+a[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const nulls={actualLegalRights:null,actualPublicAccess:null,actualEmployment:null,actualOperatingCapacity:null,actualClinicalOrLawEnforcementCapacity:null,actualAuthority:null,authorizesWrite:false,mayActivate:false};
const room=(p,id)=>{const q=p.rooms.filter(r=>r.id===id);check(q.length===1,'native room missing/ambiguous');return q[0]};
const ref=(type,level,use)=>{const q=specializedProgrammes[type].find(f=>f.level===level)?.spaces.filter(r=>r.use===use);check(q?.length===1&&q[0].basis==='game-planning-assumption'&&q[0].reference===null,'original D programme reference differs');return q[0].areaM2;};
function roomRoute(spec,plan,level,r){
 const from=level===1?plan.entry:plan.core,pts=[from,plan.corridor,[r.door[0],plan.corridor[1]],r.door,r.point];
 const clear=pts.slice(1).every((v,i)=>floorClear(spec,plan,pts[i],v)&&floorClear(spec,plan,v,pts[i]));
 return {roomId:r.id,points:pts,clearBothDirections:clear};
}
function originalPlans(spec){
 check(spec.kind==='service'&&types.includes(spec.type)&&spec.frontage===604&&spec.depth===368&&spec.levels===3&&spec.programLevels===1&&spec.capacity?.unit==='service-counters'&&spec.capacity.amount===5&&spec.workstations===22&&spec.operatingCapacity===null,'unexpected actual native civic profile');
 return Array.from({length:spec.levels},(_,i)=>serviceFloor(spec,i+1));
}
function profileMeasures(spec,plans){const sums={grossM2:0,usableM2:0,freeM2:0,walkableM2:0,serviceCounters:0,workstations:0};
 for(const p of plans){const z=measureFloor(spec,p);for(const k of Object.keys(z))sums[k]+=z[k];sums.serviceCounters+=p.rooms.reduce((n,r)=>n+(r.capacity??0),0);sums.workstations+=p.fixtures.filter(f=>f.kind==='workstation').length+p.rooms.filter(r=>['production','handling','counter'].includes(r.kind)).reduce((n,r)=>n+(r.capacity??0),0);}
 return sums;
}
function originalRouteProof(spec,plans){
 return plans.flatMap((p,i)=>{const native=measureServiceRoomAccess(spec,i+1);check(native.every(r=>r.reachable),'native original room route unavailable');return p.rooms.map(r=>({...roomRoute(spec,p,i+1,r),nativeDoorReachable:true}));});
}
function municipalWaitingInteriorProposal(lot){
 check(lot?.spec?.type==='municipal-service','wrong original type');
 const spec=lot.spec,plans=originalPlans(spec),old=plans[0],next=structuredClone(old),w=room(next,'1-3-0'),s=room(next,'1-3-1');
 check(w.kind==='waiting'&&s.kind==='sanitary'&&same(w.rect,[354,218,120,144])&&same(s.rect,[478,218,120,144])&&same(w.door,[414,216])&&same(s.door,[538,216]),'wrong old native room shape');
 const walls=next.walls.filter(r=>same(r,[474,218,4,144])),basins=next.fixtures.filter(f=>f.room===s.id&&f.kind==='washbasin'&&same(f.rect,[489,290,22,15])),benches=next.fixtures.filter(f=>f.room===w.id&&f.kind==='bench'&&f.rect[0]===439);
 check(walls.length===1&&basins.length===1&&benches.length===2,'wrong original partition/fixture geometry');
 // Native 20u partition shift; old apertures/walls/rooms preserve numbering,
 // old entry, room points, all fixture dimensions/counts. Only three movable
 // furniture objects shift within the same original rooms.
 w.rect[2]+=20;s.rect[0]+=20;s.rect[2]-=20;walls[0][0]+=20;basins[0].rect[0]=498;for(const f of benches)f.rect[0]+=15;
 check(same(next.rooms.map(tuple),old.rooms.map(tuple))&&same(next.entry,old.entry)&&same(next.core,old.core)&&same(next.corridor,old.corridor),'original room/door/point/core changed');
 check(same(next.fixtures.map(f=>[f.kind,f.room??null,f.rect.slice(2)]),old.fixtures.map(f=>[f.kind,f.room??null,f.rect.slice(2)])),'original fixture quantity/dimensions changed');
 for(const f of next.fixtures.filter(f=>f.room)){const q=room(next,f.room);check(contains(q.rect,f.rect),'fixture outside original-owned room');}
 check(next.fixtures.every((f,i)=>next.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect))),'fixture overlap');
 check(near(area(w),ref(spec.type,1,'visitor-waiting'))&&area(s)>=ref(spec.type,1,'accessible-sanitary'),'D area not met');
 const routes=next.rooms.map(r=>roomRoute(spec,next,1,r));check(routes.every(r=>r.clearBothDirections),'new original room route obstructed');
 const oldRoute=originalRouteProof(spec,plans),candidate=[next,...plans.slice(1)],a=profileMeasures(spec,plans),b=profileMeasures(spec,candidate);
 check(near(a.grossM2,b.grossM2)&&near(a.usableM2,b.usableM2)&&near(a.freeM2,b.freeM2)&&b.walkableM2+1e-6>=a.walkableM2&&a.serviceCounters===b.serviceCounters&&a.workstations===b.workstations&&a.serviceCounters===spec.capacity.amount&&a.workstations===spec.workstations,'candidate area or capacity regression');
 check(['grossM2','usableM2','freeM2','walkableM2'].every(k=>near(a[k],spec[k])),'signed native measurement changed');
 return {scope:'municipal-original-interior-proposal-only-v1',sourceBuildingID:lot.id,sourceSpec:spec,oldGroundFloor:old,proposedGroundFloor:next,oldRouteProof:oldRoute,newGroundRouteProof:routes,oldMeasures:a,proposedMeasures:b,waitingRoomM2:{old:30,proposed:35},sanitaryRoomM2:{old:30,proposed:25,sourceDMinimum:12,actualAccessibilityVerified:null},changedWalls:1,changedFixtures:3,changedOriginalRoomRectangles:2,unchangedOriginalDoorPoints:true,unchangedOriginalRoomIdentity:true,unchangedOuterFootprint:true,unchangedExistingDesignCapacity:true,remainingOriginalDProgrammeGaps:['administrative-office','new meeting function not assigned'],...nulls};
}
function matchProgramme(type,spec,plans,waiting){
 const map=type===types[0]?[['public-service-windows',1,'1-2-0'],['visitor-waiting',1,'1-3-0'],['records',1,'1-1-1'],['accessible-sanitary',1,'1-3-1'],['administrative-office',2,'2-1-0'],['meeting',2,null],['archive',2,'2-0-0']]:
  type===types[1]?[['public-reception',1,'1-2-0'],['public-waiting',1,'1-3-0'],['private-interview',1,'1-0-0'],['community-administration',1,'1-1-0']]:
  [['public-reception',1,'1-2-0'],['legal-consultation',1,'1-1-0'],['public-hearing',1,'1-0-0'],['records',1,'1-1-1']];
 return map.map(([use,level,id])=>{
  const r=id?room(plans[level-1],id):null,target=ref(type,level,use),oldM2=r?area(r):null;
  const proposal=r&&type===types[0]&&level===1?room(waiting.proposedGroundFloor,id):r;
  return {use,sourceDLevel:level,sourceDGameAreaM2:target,originalNativeRoomId:id,originalNativeKind:r?.kind??null,originalM2:oldM2,originalSourceRoomDoor:r?.door??null,
   originalAreaGapM2:r?Math.max(0,target-oldM2):null,proposedSameRoomM2:proposal?area(proposal):null,proposalAreaGapM2:proposal?Math.max(0,target-area(proposal)):null,
   interpretationIsPlanningOnly:true,actualFunctionRegistered:null,actualAccess:null};
 });
}
function constraints(type,spec,plans){
 const a=plans[0],u=plans[1];
 if(type===types[1]){
  const office=room(a,'1-1-0'),records=room(a,'1-1-1'),up=room(u,'2-1-0'),target=ref(type,1,'community-administration');
  const originalDoorHalfOpening=18,partitionWidth=4,recordDoorStart=records.door[0]-originalDoorHalfOpening,maximumOfficeWidth=recordDoorStart-partitionWidth-office.rect[0];
  const neededWidth=Math.ceil(target*576/office.rect[3]),leftEdge=recordDoorStart-partitionWidth-neededWidth,shiftedWall=[leftEdge-partitionWidth,office.rect[1],partitionWidth,office.rect[3]+4],lift=a.fixtures.find(f=>f.kind==='lift');
  check(maximumOfficeWidth===162&&office.rect[3]===144&&area(up)>=target&&neededWidth===168&&leftEdge===348&&lift&&overlap(shiftedWall,lift.rect),'original split reserve/lift constraint differs');
  return {groundOfficeRequiredWidth:neededWidth,groundOfficeAlternativeLeftWall:shiftedWall,intersectsOriginalNativeLift:lift.rect,sameGroundRoomTargetM2:target,maximumGroundOfficeM2WithOriginalPartitionDepthDoorOpening:maximumOfficeWidth*office.rect[3]/576,remainingGroundGapM2:target-maximumOfficeWidth*office.rect[3]/576,originalGroundRecordDoorOpeningM:1.5,
   alternativeExistingUpstairsStaffAdministration:{roomId:up.id,level:2,areaM2:area(up),originalRoomKind:up.kind,oldGroundOfficeRemains:true,sourceDFirstFloorProgrammeChanged:true,designAreaMet:true,originalGroundPublicReceptionWaitingInterviewRemain:true,actualVerticalAccessVerified:null,actualAssignment:null},...nulls};
 }
 const r=type===types[2]?room(a,'1-0-0'):room(u,'2-1-0'),target=ref(type,type===types[2]?1:2,type===types[2]?'public-hearing':'administrative-office');
 check(r.rect[2]===244&&r.rect[3]===144,'native full bay differs');
 const largest=Math.max(...plans.flatMap(p=>p.rooms.map(area))),neededWidth=Math.ceil(target*576/r.rect[3]),neededDepth=Math.ceil(target*576/r.rect[2]);
 check(largest===61&&neededWidth>r.rect[2]&&neededDepth>r.rect[3],'original complete room maximum changed');
 const adjacentCore=type===types[2]?a.fixtures.find(f=>f.kind==='stairs'):u.fixtures.find(f=>f.kind==='lift');
 const attempted=type===types[2]?[r.rect[0],r.rect[1],neededWidth,r.rect[3]]:[r.rect[0]+r.rect[2]-neededWidth,r.rect[1],neededWidth,r.rect[3]];
 check(adjacentCore&&overlap(attempted,adjacentCore.rect),'original stair/lift obstruction changed');
 return {unsatisfiedNativeRoomId:r.id,sourceDTargetM2:target,originalM2:area(r),gapM2:target-area(r),maximumExistingSingleNativeRoomM2:largest,requiredWidthAtOldDepth:neededWidth,requiredDepthAtOldWidth:neededDepth,attemptedWidthExpansionAtExteriorEdge:attempted,intersectsOriginalNativeCoreType:adjacentCore.kind,intersectsOriginalNativeCoreRect:adjacentCore.rect,originalWholeBayAlreadyUsed:true,adjacentExteriorWallOrMainSpineAndHall:true,retainedOriginalDoorAndFullBayConstraint:true,notClaimedGloballyImpossible:true,actualAlternativeRoomOrLand:null,...nulls};
}
export function reviewThreeCivicWorksiteProgrammes({parentRoot}={}){
 const artifact=readArtifact(parentRoot);check(artifact.pin.manifestDigest===expectedPin&&cities.length===63,'wrong original signed map');
 const reports=new Map(),rows=[];
 for(const [cityIndex,city] of cities.entries()){
  const district=city.id==='YD-XL-XLC'?'YD-XL-XLC-YX':city.id+'-D01',manifestRef=artifact.manifest.districts.find(r=>r.id===district&&r.city===city.id);
  check(manifestRef,'missing original fixed-worksite district');const shard=artifact.district(district),view=openDistrict(shard);
  for(const [sector,type] of types.entries()){
   const id=address(cityIndex,sector).id,lot=view.locate(id);
   check(lot&&lot.id===id&&lot.district===district&&lot.source?.city===cityIndex&&lot.source?.sector===sector&&lot.spec.type===type&&classifyVerifiedSpecialization({id,use:lot.spec.use},{...lot.source,plotId:id,use:lot.spec.use})?.key===type,'original native worksite mismatch');
   let prior=reports.get(type);if(!prior){const plans=originalPlans(lot.spec),oldMeasures=profileMeasures(lot.spec,plans),oldRoutes=originalRouteProof(lot.spec,plans),wait=type===types[0]?municipalWaitingInteriorProposal(lot):null;
    check(oldRoutes.every(r=>r.clearBothDirections),'original conservative route endpoint proof unavailable');
    check(['grossM2','usableM2','freeM2','walkableM2'].every(k=>near(oldMeasures[k],lot.spec[k]))&&oldMeasures.workstations===lot.spec.workstations&&oldMeasures.serviceCounters===lot.spec.capacity.amount,'native source measured totals differ');
    // The one exact physical arrangement is reusable only with the same signed
    // spec and original source programme, never a generic name/other type.
    prior={type,originalSpec:lot.spec,oldMeasures,oldRoutes,originalDProgrammeReference:specializedProgrammes[type],roomMappings:matchProgramme(type,lot.spec,plans,wait),constraints:constraints(type,lot.spec,plans),municipalWaitingProposal:wait?{...wait,sourceBuildingID:null}:null,...nulls};reports.set(type,prior);
   }
   check(same(prior.originalSpec,lot.spec),'actual original profile differs by city; separate redesign required');
   rows.push({city:city.id,district,originalBuildingID:id,sourceDigest:manifestRef.digest,originalDoor:lot.point,originalThreshold:lot.threshold,originalFacing:lot.facing,originalFootprint:lot.rect,originalParcel:lot.parcel,originalParking:lot.bays,sourceSector:sector,type,originalServiceCounters:lot.spec.capacity.amount,originalWorkstations:lot.spec.workstations,originalLevels:lot.spec.levels,sourceOnly:true,proposalKind:type===types[0]?'waiting-room-internal-improvement-only':type===types[1]?'upstairs-administration-design-alternative-no-geometry-change':'hearing-room-static-shortfall',...nulls});
  }
 }
 check(rows.length===189&&new Set(rows.map(r=>r.originalBuildingID)).size===189,'incomplete fixed civic original identities');
 return {scope:'three-original-civic-worksite-D-programme-exact-source-review-v1',sourcePin:artifact.pin,sourceDProgrammeGitBlob:'bcdcfbb20fccb13801b5026ad74b12fea30c1856',counts:{cities:63,originalBuildings:189,municipalWaitingRoomCandidate:63,policeUpstairsAdministrationAlternative:63,judicialHearingShortfall:63,completeOriginalDProgrammeCertified:0,originalDesignServiceCounters:rows.reduce((n,r)=>n+r.originalServiceCounters,0),originalDesignWorkstations:rows.reduce((n,r)=>n+r.originalWorkstations,0),originalDesignOfficeFixtureWorkstations:rows.reduce((n,r)=>n+r.originalWorkstations-r.originalServiceCounters,0),originalRoomGeometryProofs:189*14,municipalCandidateSameOldGroundRoomRouteProofs:63*6},profiles:[...reports.values()],rows,...nulls};
}
if(import.meta.main)console.log(JSON.stringify(reviewThreeCivicWorksiteProgrammes({parentRoot:process.argv[2]})));
