// Native physical walls for unplaced civic annex programmes, source only.
// No registered native building/room IDs, legal authority, operation or access.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {readFileSync} from 'node:fs';
import {serviceFloor,serviceShell} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {layoutBlock,streetRect,rowDepth,sideSetback,pitch} from '../../../site/city2d-rebuild-block.js';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';
import {createExplicitProgrammeFloorPlan,validateFloorGeometry} from '../xl-map-02-d-floorplan.mjs';
import {arrangeCandidateFixtures,validateFixtureLayout} from '../xl-map-02-d-teaching-office-fixtures.mjs';
const check=(b,m)=>{if(!b)throw Error(m)},h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),area=r=>r[2]*r[3]/576;
const bounds=(a,b)=>b[0]>=a[0]&&b[1]>=a[1]&&b[0]+b[2]<=a[0]+a[2]&&b[1]+b[3]<=a[1]+a[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const nulls={actualPlacement:null,actualLegalRights:null,actualRoomIdentityMapping:null,actualAccess:null,actualStaffAssignment:null,actualOperatingCapacity:null,actualAuthority:null,constructionEligible:false,authorizesWrite:false,mayActivate:false};
const dTypes=['municipal-service','judicial-public-service'];
function requirements(type){
 const level=type===dTypes[0]?2:1,uses=type===dTypes[0]?['administrative-office','meeting']:['public-hearing'];
 const d=specializedProgrammes[type].find(x=>x.level===level),spaces=d.spaces.filter(s=>uses.includes(s.use));
 check(spaces.length===uses.length&&spaces.every(s=>s.basis==='game-planning-assumption'&&s.reference===null),'D actual source programme differs');
 return {level:1,spaces,commonM2:d.commonM2,equipmentM2:d.equipmentM2,grossM2:spaces.reduce((n,r)=>n+r.areaM2,0)+d.commonM2+d.equipmentM2};
}
function copyFixture(fixtures,originalRoom,newRoom){
 return fixtures.filter(f=>f.room===originalRoom.id).map(f=>({kind:f.kind,room:newRoom.id,rect:[newRoom.rect[0]+f.rect[0]-originalRoom.rect[0],newRoom.rect[1]+f.rect[1]-originalRoom.rect[1],...f.rect.slice(2)],originalSourceRoomID:originalRoom.id}));
}
function actualRoom(plan,id,kind){const r=plan.rooms.find(r=>r.id===id&&r.kind===kind);check(r,'original source room missing');return r;}
const physicalRoom=(id,kind,rect,north,logical)=>({id,kind,rect,door:[rect[0]+rect[2]/2,north?rect[1]+rect[3]+2:rect[1]-2],point:[rect[0]+rect[2]/2,rect[1]+rect[3]/2],sourceLogicalRoomID:logical,actualRegisteredRoomID:null});
function roomDoorWall(walls,r,north){
 const [x,y,w,d]=r.rect,cy=north?y+d:y-4,cx=r.door[0];
 walls.push([x-4,north?y:cy,4,d+4],[x+w,north?y:cy,4,d+4],[x,cy,cx-18-x,4],[cx+18,cy,x+w-cx-18,4]);
}
const cleanWalls=(walls,W,H)=>walls.filter(r=>r[2]>0&&r[3]>0&&r[0]>=0&&r[1]>=0&&r[0]+r[2]<=W&&r[1]+r[3]<=H);
export function buildUnplacedCivicAnnexPhysicalProgramme(type,{compact=false}={}){
 check(dTypes.includes(type),'unreviewed civic type');
 const municipal=type===dTypes[0],d=requirements(type),id='xl-cand-civic-annex-'+type;
 const rawD=createExplicitProgrammeFloorPlan({id,doorMapped:false},{key:type+':unplaced-remaining-room-programme',specs:[d]}),alternative=rawD?.unplacedAlternative;
 check(alternative&&alternative.levelPlans.every(validateFloorGeometry),'original D unplaced programme geometry missing');
 const W=compact?(municipal?388:400):(municipal?320:312),H=compact?(municipal?272:276):404,outer=6,depth=144,hall=compact?(municipal?60:48):96,ySouth=outer+depth+4+hall+4,cx=W/2,cy=outer+depth+4+hall/2,entry=[cx,H-24];
 const spec={frontage:W,depth:H,levels:1,kind:'geometry-only-unregistered-civic-annex-shell'};
 const walls=[[0,0,W,outer],[0,outer,outer,H-2*outer],[W-outer,outer,outer,H-2*outer],[0,H-outer,cx-24,outer],[cx+24,H-outer,W-cx-24,outer]];
 const typeSpec=serviceShell(type,{levels:3,programLevels:1}),old=serviceFloor(typeSpec,municipal?2:1);
 const sourceRoom=actualRoom(old,municipal?'2-1-0':'1-0-0',municipal?'office':'hearing');
 const main=physicalRoom(id+':room:main',municipal?'administrative-office':'public-hearing',[outer,outer,municipal?260:300,depth],true,sourceRoom.id);
 const rooms=[main],fixtures=copyFixture(old.fixtures,sourceRoom,main);
 roomDoorWall(walls,main,true);
 if(municipal){
  const meeting=physicalRoom(id+':room:meeting','meeting',compact?[270,outer,112,depth]:[outer,ySouth,112,depth],compact,null);
  const equipment=physicalRoom(id+':room:equipment','equipment-reserve',compact?[outer,ySouth,168,48]:[W-outer-56,ySouth,56,depth],false,null);
  rooms.push(meeting,equipment);roomDoorWall(walls,meeting,compact);roomDoorWall(walls,equipment,false);
  const referenceSpec=serviceShell('office',{levels:2,programLevels:2}),reference=serviceFloor(referenceSpec,2),referenceRoom=actualRoom(reference,'2-2-0','meeting'),benches=reference.fixtures.filter(f=>f.room===referenceRoom.id);
  check(benches.length===4&&benches.every(f=>f.kind==='bench'&&same(f.rect.slice(2),[26,15])),'native meeting fixture reference differs');
  // Exact original native bench dimensions/type, no design seat or job
  // capacity. Place on two banks of the genuine proposed room.
  for(const [i,b] of benches.entries())fixtures.push({kind:b.kind,room:meeting.id,rect:[meeting.rect[0]+(i%2?74:12),meeting.rect[1]+(i<2?30:94),...b.rect.slice(2)],nativeReferenceRoomID:referenceRoom.id});
 }else{
  const equipment=physicalRoom(id+':room:equipment','equipment-reserve',compact?[outer,ySouth,144,64]:[outer,ySouth,64,depth],false,null);
  rooms.push(equipment);roomDoorWall(walls,equipment,false);
 }
 const plan={entry,core:null,corridor:[cx,cy],rooms,walls:cleanWalls(walls,W,H),fixtures};
 // Outer wall and room-side partitions coincide in places where they
 // overlap. Native floor measurement uses obstacle union, not summed walls.
 check(plan.walls.length===walls.length,'wall would be outside physical envelope');
 const metrics=measureFloor(spec,plan),functional=rooms.filter(r=>r.kind!=='equipment-reserve').reduce((n,r)=>n+area(r.rect),0),equipment=rooms.filter(r=>r.kind==='equipment-reserve').reduce((n,r)=>n+area(r.rect),0);
 const commonCorridor=[outer,outer+depth+4,W-2*outer,hall],commonArea=area(commonCorridor),entryPassage=compact&&!municipal?[154,ySouth,W-outer-154,64]:null,totalCommon=commonArea+(entryPassage?area(entryPassage):0);
 if(entryPassage)check(rooms.every(r=>!overlap(r.rect,entryPassage))&&fixtures.every(f=>!overlap(f.rect,entryPassage))&&plan.walls.every(w=>!overlap(w,entryPassage)),'compact entry passage not clear');
 check(d.spaces.every(x=>{const r=rooms.find(r=>r.kind===x.use);return r&&Math.abs(area(r.rect)-x.areaM2)<1e-6})&&equipment===d.equipmentM2&&totalCommon>=d.commonM2,'D programme minimum not conserved');
 check(fixtures.every(f=>{const r=rooms.find(r=>r.id===f.room);return r&&bounds(r.rect,f.rect)})&&fixtures.every((f,i)=>fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect))),'candidate fixtures overlap or are outside room');
 const roomsRoutes=rooms.map(r=>{const points=[entry,[cx,cy],[r.door[0],cy],r.door,r.point];const clear=points.slice(1).every((v,i)=>floorClear(spec,plan,points[i],v)&&floorClear(spec,plan,v,points[i]));check(clear,'candidate door/room path blocked');return {candidateRoomID:r.id,points,clearBothDirections:true};});
 const fixtureRoutes=fixtures.map(f=>{const r=rooms.find(r=>r.id===f.room),right=f.rect[0]>r.point[0],approach=[right?f.rect[0]-12:f.rect[0]+f.rect[2]+12,f.rect[1]+f.rect[3]/2],points=[r.point,[r.point[0],approach[1]],approach];const clear=points.slice(1).every((v,i)=>floorClear(spec,plan,points[i],v)&&floorClear(spec,plan,v,points[i]));check(clear,'candidate native fixture approach blocked');return {candidateRoomID:r.id,fixtureKind:f.kind,points,clearBothDirections:true};});
 if(compact){
  // Actual original allocator on a normal 1×1 grid template (not a claim
  // about any specific available real parcel). Both opposing N/S exposures.
  const env=streetRect(10000,10000,1,1);for(const side of [0,1]){
   const b={id:'geometry-only-unsigned-civic-compact',spec:{frontage:W,depth:H}},L=layoutBlock(env,false,side?[ ]:[b],side?[b]:[]);
   check(L.lots.length===1&&L.lots[0].facing===(side?'S':'N')&&bounds(L.lots[0].parcel,L.lots[0].rect),'native one-cell template cannot fit compact physical candidate');
  }
 }
 const officeCount=fixtures.filter(f=>f.kind==='workstation').length,oldOfficeCount=old.fixtures.filter(f=>f.room===sourceRoom.id&&f.kind==='workstation').length;
 check(officeCount===oldOfficeCount&&officeCount===(municipal?7:0),'candidate duplicate or changed original office design capacity');
 const oldPlanReference=municipal?{...alternative.levelPlans[0].rooms.find(r=>r.use==='administrative-office'),use:'workstations'}:null,fixtureReference=oldPlanReference?arrangeCandidateFixtures(oldPlanReference):null;
 if(municipal)check(fixtureReference&&validateFixtureLayout(fixtureReference)&&fixtureReference.fixtureCount>=officeCount,'D furniture reference cannot host original workstations');
 return {scope:'unsigned-native-civic-annex-physical-programme-v1',candidateBuildingID:id,originalType:type,sourceDProgramme:d,sourceDUnplacedAlternative:{widthM:alternative.widthM,depthM:alternative.depthM,grossM2:alternative.levelPlans[0].grossM2,geometryVerified:true},physicalEnvelope:spec,physicalPlan:plan,measured:metrics,exactFunctionalAreaM2:functional,exactEquipmentReserveM2:equipment,conservativeCommonHorizontalCorridorM2:commonArea,
  oldSourceLogicalRoomID:sourceRoom.id,oldSourceRoomRetirementRequiresOriginalOwner:true,actualOriginalRoomPreservedUntilOwnerApproval:true,selectedOriginalOfficeDesignFixtureEnvelopes:officeCount,additionalDesignWorkstations:0,additionalServiceCounters:0,additionalOccupancyCapacity:null,oldHearingBenchCount:municipal?null:old.fixtures.filter(f=>f.room===sourceRoom.id&&f.kind==='bench').length,
  sourceDFixtureReferenceEnvelopeCount:fixtureReference?.fixtureCount??null,newMeetingProgrammeCandidateOnly:municipal,roomRoutes:roomsRoutes,fixtureRoutes,...(compact?{compactNative1CellTemplate:true,conservativeCommonEntrancePassageM2:entryPassage?area(entryPassage):0,conservativeCommonTotalM2:totalCommon,nativeSingleCellPlanningDimensions:{frontage:W,depth:H,rowDepth:rowDepth(spec),oppositeRowRetreat:sideSetback,pitch:pitch(spec),minimumBlockDepth:rowDepth(spec)+sideSetback,minimumBlockFrontage:pitch(spec)+2*sideSetback},nativeSingleCellTemplateLayoutVerified:true}:{}),...nulls};
}
export function reviewCivicAnnexPhysicalProgrammes({originalCivicSummaryBytes,compact=false}={}){const sourceSummarySHA=createHash('sha256').update(originalCivicSummaryBytes).digest('hex');check(sourceSummarySHA==='04a10ea69fc99617591dad2581a925cfa21a993a2453cbce68bd27a8319bebe1','original civic source summary differs');const source=JSON.parse(originalCivicSummaryBytes);check(source.counts.originalBuildings===189&&source.counts.cities===63&&source.counts.completeOriginalDProgrammeCertified===0&&source.rawSHA==='ef9389b54b36e48f84e77ada0ec49229b8cc60c276152f532671bd5c2c209a59','actual original civic source scope differs');const profiles=dTypes.map(type=>{const p=buildUnplacedCivicAnnexPhysicalProgramme(type,{compact}),ref=source.profiles.find(x=>x.type===type);check(ref&&ref.constraints.unsatisfiedNativeRoomId===p.oldSourceLogicalRoomID&&ref.constraints.sourceDTargetM2===p.sourceDProgramme.spaces[0].areaM2,'actual original deficient room identity differs');return p});return {sourcePin:source.pin,sourceCivicSummarySHA:sourceSummarySHA,sourceCivicRawSHA:source.rawSHA,sourceExactFixedSites:126,scope:compact?'two-compact-unplaced-civic-annex-physical-programmes-v1':'two-unplaced-civic-annex-physical-programmes-v1',sourceDProgrammeGitBlob:'bcdcfbb20fccb13801b5026ad74b12fea30c1856',sourceNativeServiceGitBlob:'ae184dad9073965669532db7c244fff48dd12572',profiles,profileDigest:h(profiles),...nulls};}
if(import.meta.main)console.log(JSON.stringify(reviewCivicAnnexPhysicalProgrammes({originalCivicSummaryBytes:readFileSync(process.argv[2]),compact:process.argv[3]==='--compact'})));
