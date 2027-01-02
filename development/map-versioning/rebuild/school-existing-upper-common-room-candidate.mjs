// Non-destructive existing upper-school common-room support geometry.
// All original source rooms, walls, fixtures, workstations and rights remain.
// No new floor/room, no conversion of records/office/sanitary, no pupil use.
import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);Object.freeze(o)}return o};
const intersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
const authority={formalWriteAuthorized:false,mayActivate:false,actualPlacement:null,actualNewFloorIDs:null,actualNewRoomIDs:null,actualNewFixtureIDs:null,
 actualOperatingCapacity:null,actualCommonRoomUseAuthority:null,actualPupilMealService:null,actualStructuralLoadCapacity:null,actualVerticalAccess:null,actualFireEgress:null,actualAccessibility:null,actualLandRights:null,actualOutdoorField:null,actualOutdoorCourt:null,actualNewAcademicSeats:0};
function build(lot,sourceEvidence){
 if(!national||metre!==24)throw Error('national school frame required');
 const native=schoolCampusCandidate(lot);if(!native)return null;
 const {spec}=lot,base={schema:'school-existing-upper-common-room-support-concept-v1',source:native.source,sourceEvidence,
  originalAcademicSeats:native.existingAcademicSeats,originalDesignWorkstations:spec.workstations??null,originalLevels:spec.levels,originalRoomIdentitiesUnchanged:true,
  originalFootprint:[...lot.rect],originalBuildingDoor:[...lot.point],proposedLevel:null,proposedGeometry:null,actualNewIndoorHall:null,outdoorSpaceStillUnresolved:true,...authority};
 if(spec.type!=='school'||spec.levels<5||spec.programLevels!==4)return deep({...base,state:'existing-ordinary-upper-floor-not-available'});
 const source=serviceFloor(spec,5),old=source.rooms.filter(r=>r.kind==='staff');
 if(old.length!==1)return deep({...base,state:'original-staff-common-room-not-unique'});
 const room=old[0];if(!same(room.rect,[6,266,584,192])||!same(room.door,[298,264])||!same(room.point,[298,362])||!same(source.core,[642,174])||!same(source.corridor,[642,232]))
  return deep({...base,state:'original-room-frame-unsupported'});
 const benches=source.fixtures.filter(f=>inside(f.rect,room.rect));
 if(benches.length!==4||benches.some(f=>f.kind!=='bench')||!same(benches.map(f=>f.rect),[[131,318,26,15],[439,318,26,15],[131,406,26,15],[439,406,26,15]]))
  return deep({...base,state:'original-staff-fixture-frame-unsupported'});
 const routes=[[source.entry,source.corridor,source.core],[source.core,source.corridor,[298,232],room.door,[298,288],room.point]];
 // Preserve every native bench and an original approach to each.
 for(const b of benches){const x=b.rect[0]<298?b.rect[0]+b.rect[2]+12:b.rect[0]-12,y=b.rect[1]+b.rect[3]/2;
  routes.push([room.door,[298,288],[x,288],[x,y]]);}
 const routeClear=(plan,r)=>r.every((b,i)=>floorClear(spec,plan,r[Math.max(0,i-1)],b));
 if(!routes.every(r=>routeClear(source,r)))return deep({...base,state:'original-native-room-approaches-not-proven'});
 const fixtures=[],candidateRoutes=[];
 function add(kind,r,table){if(!inside(r,room.rect)||[...source.fixtures,...fixtures].some(f=>intersects(f.rect,r)))throw Error('candidate fixture not disjoint');fixtures.push({kind,rect:r,originalRoomId:room.id,proposedTable:table,actualFixtureID:null})}
 try{
  let table=0;for(const x of [30,210,345,501])for(const y of [326,398]){
   add('common-room-table-envelope',[x,y-12,34,24],table);
   for(const dx of [2,18])for(const dy of [-27,14]){
    add('common-room-chair-envelope',[x+dx,y+dy,13,13],table);
    const ax=dx===2?x-12:x+46,ay=y+dy+6.5;
    candidateRoutes.push([room.door,[298,288],[ax,288],[ax,ay]]);
   }table++;
  }
  const plan={...structuredClone(source),fixtures:[...structuredClone(source.fixtures),...fixtures]};
  // The body of every original room, partition, fixture, marker and common
  // route stays identical. Proposed furniture does not claim actual use.
  if(!same(source.rooms,plan.rooms)||!same(source.walls,plan.walls)||!same(source.fixtures,plan.fixtures.slice(0,source.fixtures.length))||
   !same(source.entry,plan.entry)||!same(source.core,plan.core)||!same(source.corridor,plan.corridor)||
   !routes.every(r=>routeClear(plan,r))||!candidateRoutes.every(r=>routeClear(plan,r)))throw Error('candidate displaces original geometry or verified approach');
  const originalMetrics=measureFloor(spec,source),proposedMetrics=measureFloor(spec,plan);
  if(originalMetrics.grossM2!==proposedMetrics.grossM2||originalMetrics.usableM2!==proposedMetrics.usableM2)throw Error('original room/footprint area changed');
  return deep({...base,state:'unplaced-existing-room-planar-fixture-concept',proposedLevel:5,originalLevelPlan:source,originalMetrics,proposedGeometry:plan,proposedMetrics,
   originalVerifiedRoutes:routes,newFixtureApproachRoutes:candidateRoutes,originalRetainedFixtureCount:source.fixtures.length,
   designCommonRoomTableCount:fixtures.filter(f=>f.kind==='common-room-table-envelope').length,designCommonRoomChairCount:fixtures.filter(f=>f.kind==='common-room-chair-envelope').length,
   originalStaffRoomId:room.id,actualOriginalUseChange:null,notPupilDiningCapacity:true,notGymOrOutdoorReplacement:true});
 }catch(e){return deep({...base,state:'planar-non-destructive-concept-unresolved',reason:e.message})}
}
export function createExistingUpperSchoolCommonRoomReader(mapRoot){
 const context=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(context.artifact.manifest.districts.map(r=>[r.id,r]));
 return Object.freeze({pin:expectedSchoolSourcePin,read(district,sourceId){
  if(typeof sourceId!=='string'||!sourceId)throw Error('original school identity required');
  const {view,adminDigest}=context.districtFor(district),lot=view.locate(sourceId),ref=refs.get(district);
  if(!lot||lot.id!==sourceId||lot.district!==district||!ref)return null;
  return build(lot,{pin:expectedSchoolSourcePin,district,sourceId,adminDigest,sourceDigest:ref.digest});
 }});
}

const COVERAGE_SHA='e6c9ecdd3a0601177ed9c2a7b8ca063e539d469a4f150de83cdd8de370f4834f',COVERAGE_BLOB='1b27fd82a43ca9b685acc7a82baaaaba8b33c7b0';
const digest=(x)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function auditExistingUpperSchoolCommonRooms(mapRoot,coverageText){
 if(typeof coverageText!=='string'||createHash('sha256').update(coverageText).digest('hex')!==COVERAGE_SHA||
  createHash('sha1').update('blob '+Buffer.byteLength(coverageText)+'\0').update(coverageText).digest('hex')!==COVERAGE_BLOB)throw Error('exact original national school coverage required');
 const coverage=JSON.parse(coverageText),ctx=openVerifiedSchoolBoundaryContext(mapRoot),reader=createExistingUpperSchoolCommonRoomReader(mapRoot),rows=[],seen=new Set();
 for(const d of coverage.districts){const ids=[...d.priorityNoComplete,...d.fullyOccupiedWholeCampusNoComplete];if(!ids.length)continue;const {view}=ctx.districtFor(d.district);
  for(const id of ids){const identity=d.district+'/'+id;if(seen.has(identity))throw Error('duplicate original school');seen.add(identity);const lot=view.locate(id);if(!lot||lot.spec.capacity?.unit!=='pupil-seats'||lot.spec.capacity.amount!==850)throw Error('not an original ordinary school');
   if(lot.spec.levels===4)continue;
   const r=reader.read(d.district,id);if(!r||r.originalAcademicSeats!==850||r.originalLevels!==lot.spec.levels||r.originalDesignWorkstations!==lot.spec.workstations)throw Error('original identity mismatch');
   rows.push({district:d.district,sourceId:id,sourceEvidence:r.sourceEvidence,originalFootprint:r.originalFootprint,originalBuildingDoor:r.originalBuildingDoor,
    originalLevels:r.originalLevels,programLevels:lot.spec.programLevels,originalAcademicSeats:r.originalAcademicSeats,originalDesignWorkstations:r.originalDesignWorkstations,
    state:r.state,originalStaffRoomId:r.originalStaffRoomId??null,existingLevel:r.proposedLevel,originalLevelPlanDigest:r.originalLevelPlan?digest(r.originalLevelPlan):null,
    proposedLevelPlanDigest:r.proposedGeometry?digest(r.proposedGeometry):null,originalLevelMetrics:r.originalMetrics??null,proposedLevelMetrics:r.proposedMetrics??null,
    retainedOriginalFixtures:r.originalRetainedFixtureCount??null,originalVerifiedRoutes:r.originalVerifiedRoutes?.length??0,newFixtureApproachRoutes:r.newFixtureApproachRoutes?.length??0,
    designTableEnvelopes:r.designCommonRoomTableCount??null,designChairEnvelopes:r.designCommonRoomChairCount??null,
    originalRoomIdentitiesUnchanged:true,actualOriginalUseChange:null,notPupilDiningCapacity:true,notGymOrOutdoorReplacement:true,...authority});
  }
 }
 if(seen.size!==3009||rows.length!==83)throw Error('original upper school cohort differs');
 const okay=rows.filter(r=>r.state==='unplaced-existing-room-planar-fixture-concept'),sum=(k,set=rows)=>set.reduce((n,x)=>n+(x[k]??0),0);
 return {scope:'actual-original-upper-ordinary-school-common-room-static-nondestructive-concept-v1',pin:expectedSchoolSourcePin,
  sourceCoverageBlob:COVERAGE_BLOB,sourceCoverageRawSHA256:COVERAGE_SHA,originalIdentitiesScreened:seen.size,actualUpperSchoolIdentities:rows.length,
  originalUpperLevels:rows.reduce((n,r)=>n+r.originalLevels-r.programLevels,0),originalAcademicSeats:sum('originalAcademicSeats'),originalDesignWorkstations:sum('originalDesignWorkstations'),
  actualConceptGeometriesGenerated:okay.length,originalLevelFixturesRetained:sum('retainedOriginalFixtures',okay),originalVerifiedRoutesRetained:sum('originalVerifiedRoutes',okay),
  newFixtureApproachRoutesVerified:sum('newFixtureApproachRoutes',okay),designTableEnvelopes:sum('designTableEnvelopes',okay),designChairEnvelopes:sum('designChairEnvelopes',okay),
  actualOriginalRoomsConverted:0,actualNewFloors:0,actualNewRooms:0,actualNewFixtures:0,actualPupilDiningSeats:null,actualGymReplacement:null,allOutdoorUnresolved:true,rows,...authority};
}
