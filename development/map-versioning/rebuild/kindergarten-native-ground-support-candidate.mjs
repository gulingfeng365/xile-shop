// Non-operative original native kindergarten indoor fixture concept.
// Original signed footprint, all original levels/rooms/doors/fixtures and child
// design count are retained. No child state, admissions, use or rights changed.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {metre,national} from '../../../site/city2d-grid.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {verifyLot} from '../../../site/city2d-map-contract.js';
import {toFloor,fromFloor} from '../../../site/city2d-rebuild-block.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear,blockClear,clip} from '../../../site/city2d-rebuild-physics.js';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);Object.freeze(o)}return o};
const rights={actualChildAdmissions:null,actualChildcareOperatingCapacity:null,actualChildrenPresent:null,actualNewChildPlaces:0,actualNewFixtureIDs:null,actualNewRoomIDs:null,actualNewFloorIDs:null,actualChildUseAuthorization:null,actualFireSafety:null,actualAccessibility:null,actualStaffing:null,actualRestService:null,actualSanitaryApproval:null,actualLandRights:null,actualOutdoorPlayAccess:null,actualPlacement:null,formalWriteAuthorized:false,mayActivate:false};
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const close=(a,b)=>Math.abs(a-b)<1e-6;
const area=r=>r[2]*r[3]/576;
const route=(spec,p,r)=>r.every((b,i)=>floorClear(spec,p,r[Math.max(0,i-1)],b));
const refRows=specializedProgrammes.kindergarten.flatMap(f=>f.spaces);
const min=(key)=>{const r=refRows.find(x=>x.use===key);if(!r)throw Error('missing original D kindergarten reference');return r.areaM2};
function localParcel(lot,groundPlan,block){
 const q=lot.parcel,[a,b]=[toFloor(lot,[q[0],q[1]]),toFloor(lot,[q[0]+q[2],q[1]+q[3]])];
 const r=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])],spec=lot.spec;
 const west=0-r[0],east=r[0]+r[2]-spec.frontage,rear=-r[1],front=r[1]+r[3]-spec.depth,sidePaths=[];
 const localDoor=toFloor(lot,lot.point),insideInset=([x,y])=>x>r[0]+8&&y>r[1]+8&&x<r[0]+r[2]-8&&y<r[1]+r[3]-8;
 if(block&&rear>16&&front>32){for(const [side,space,x] of [['west',west,-west/2],['east',east,spec.frontage+east/2]])if(space>16){const y=-Math.min(rear/2,20),local=[localDoor,[x,localDoor[1]],[x,y],[spec.frontage/2,y]],world=local.map(q=>fromFloor(lot,q));const bays=block.lots.flatMap(b=>b.bays);if(local.every(insideInset)&&world.every((b,i)=>{const a=world[Math.max(0,i-1)];return blockClear(block,a,b,8)&&!bays.some(q=>clip(q,a,b,8));}))sidePaths.push({side,local,world,avatarRadiusU:8,staticOriginalParcelGeometryOnly:true,actualChildSafety:null,actualOutdoorAccess:null,notEmergencyExit:true});}}
 return {originalLocalParcel:r,originalSideClearanceU:{west,east},originalRearSetbackU:rear,originalFrontSetbackU:front,
  // A side gap at or below two actor radii cannot establish native clear
  // passage to the rear. No rear entry is present in the original floor.
  originalExistingRearDoor:groundPlan.walls.some(w=>same(w,[0,0,spec.frontage,6]))?false:null,originalFullRearWallPresent:groundPlan.walls.some(w=>same(w,[0,0,spec.frontage,6])),originalSideGapPotentialAt8U:west>16||east>16,originalExteriorSideWalkGeometryCandidates:sidePaths,
  outdoorPlaySurfaceProposed:null,actualOutdoorPlayAccess:null,actualLandRights:null,noNewOutdoorInferred:true};
}
function inspect(lot,evidence,block){
 if(!national||metre!==24)throw Error('national source frame required');verifyLot(lot);
 const {spec}=lot;if(spec.kind!=='service'||spec.type!=='kindergarten'||spec.use!=='education'||spec.capacity?.unit!=='child-places')return null;
 const plans=Array.from({length:spec.levels},(_,i)=>serviceFloor(spec,i+1)),metrics=plans.map(p=>measureFloor(spec,p)),count=plans.flatMap(p=>p.rooms).reduce((n,r)=>n+(r.capacity??0),0);
 assert.equal(count,spec.capacity.amount);for(const k of ['grossM2','usableM2','freeM2','walkableM2'])assert.ok(close(metrics.reduce((n,m)=>n+m[k],0),spec[k]),'native area differs');
 const originalRoutes=plans.map(p=>p.rooms.map(r=>[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.door]));
 assert.ok(originalRoutes.every((list,i)=>list.every(r=>route(spec,plans[i],r))));
 const base={schema:'actual-native-kindergarten-indoor-support-concept-v1',sourceEvidence:evidence,sourceId:lot.id,district:lot.district,sourceType:spec.type,
  originalFootprint:[...lot.rect],originalDoor:[...lot.point],originalThreshold:[...lot.threshold],originalFacing:lot.facing,originalLocalFootprintM2:spec.frontage*spec.depth/576,
  originalLevels:spec.levels,originalProgramLevels:spec.programLevels,originalDesignChildPlaces:count,originalDesignWorkstations:spec.workstations,
  originalLevelPlanDigest:digest(plans),originalLevelMetrics:metrics,originalAllRoomRoutesVerified:originalRoutes.reduce((n,r)=>n+r.length,0),
  originalParcelOutdoorReview:localParcel(lot,plans[0],block),originalGroundPlan:plans[0],originalGroundMetrics:metrics[0],proposedGroundPlan:null,...rights};
 if(spec.frontage!==556||spec.depth!==416||spec.programLevels!==1||count!==36)return deep({...base,state:'original-kindergarten-profile-not-supported'});
 const p=plans[0],byKind=k=>p.rooms.filter(r=>r.kind===k),plays=byKind('playroom'),care=byKind('care'),san=byKind('sanitary'),registration=byKind('registration'),staff=byKind('staff');
 if(plays.length!==2||[care,san,registration,staff].some(r=>r.length!==1))return deep({...base,state:'original-ground-room-programme-not-supported'});
 const refs=[
 ...plays.map(r=>({room:r,sourceUse:'early-years-teaching-and-resources'})),{room:care[0],sourceUse:'rest-and-care'},{room:san[0],sourceUse:'child-sanitary'},{room:registration[0],sourceUse:'family-reception'},{room:staff[0],sourceUse:'staff-and-preparation'}
 ].map(({room,sourceUse})=>({room:room.id,kind:room.kind,sourceUse,referenceMinimumM2:min(sourceUse),originalMeasuredM2:area(room.rect),referenceBasis:refRows.find(x=>x.use===sourceUse).basis,referenceURL:refRows.find(x=>x.use===sourceUse).reference,notLocalLegalStandard:true}));
 if(!refs.every(r=>r.originalMeasuredM2>=r.referenceMinimumM2))return deep({...base,state:'original-functional-area-below-D-reference',referenceProofs:refs});
 const added=[],newRoutes=[],preservedFixtureRoutes=[];
 function add(room,kind,rect,association=null){if(!inside(rect,room.rect)||[...p.fixtures,...added].some(f=>overlap(rect,f.rect)))throw Error('proposal furniture overlaps original or other fixture '+kind);added.push({kind,room:room.id,rect,association,actualFixtureID:null});}
 try{
  for(const room of plays){const tables=p.fixtures.filter(f=>f.room===room.id&&f.kind==='child-table');if(tables.length!==9||room.capacity!==18)throw Error('original child table count differs');
   for(const t of tables){const [x,y,w,h]=t.rect,relative=x-room.rect[0],side=relative>160?x-10:x+w+10;
    const oldRoute=[room.door,[room.door[0],165],[side,165],[side,y+h/2]];
    if(!route(spec,p,oldRoute))throw Error('original child table approach not clear');preservedFixtureRoutes.push(oldRoute);
    for(const cy of [y-11,y+h+1]){const chair=[x+7,cy,10,10];add(room,'child-chair-envelope',chair,[...t.rect]);
     newRoutes.push([room.door,[room.door[0],165],[side,165],[side,cy+5]]);}
   }
  }
  const cr=care[0],sr=san[0];
  if(!same(cr.rect,[6,242,108,168])||!same(sr.rect,[118,242,108,168])||!same(cr.door,[60,240])||!same(sr.door,[172,240]))throw Error('original care/sanitary frame differs');
  for(const [x,y] of [[14,254],[90,254],[14,366],[90,366]]){add(cr,'care-rest-cot-envelope',[x,y,16,34]);const ax=x<60?x+28:x-12,ay=y+17;newRoutes.push([cr.door,[60,ay],[ax,ay]])}
  // Original care counter and sanitary basin access kept. No room conversion.
  for(const f of p.fixtures.filter(x=>x.room===cr.id&&x.kind==='counter')){const y=f.rect[1]+f.rect[3]/2,ax=f.rect[0]<60?f.rect[0]+f.rect[2]+12:f.rect[0]-12;preservedFixtureRoutes.push([cr.door,[60,y],[ax,y]])}
  for(const f of p.fixtures.filter(x=>x.room===sr.id&&x.kind==='washbasin')){const y=f.rect[1]+f.rect[3]/2,ax=f.rect[0]<172?f.rect[0]+f.rect[2]+12:f.rect[0]-12;preservedFixtureRoutes.push([sr.door,[172,y],[ax,y]])}
  // Movable privacy screen solids, not new structural walls or room IDs.
  for(const q of [[118,368,16,4],[158,368,12,4],[174,368,16,4],[214,368,12,4],[170,368,4,42]])add(sr,'child-sanitary-privacy-screen-envelope',q);
  for(const [x,ax] of [[140,146],[196,202]]){add(sr,'child-toilet-envelope',[x,389,14,18]);newRoutes.push([sr.door,[172,354],[ax,354],[ax,378]])}
  const plan={...structuredClone(p),fixtures:[...structuredClone(p.fixtures),...added]},m=measureFloor(spec,plan);
  if(!same(plan.rooms,p.rooms)||!same(plan.walls,p.walls)||!same(plan.fixtures.slice(0,p.fixtures.length),p.fixtures)||
   !same(plan.entry,p.entry)||!same(plan.core,p.core)||!same(plan.corridor,p.corridor)||!originalRoutes[0].every(r=>route(spec,plan,r))||
   !preservedFixtureRoutes.every(r=>route(spec,p,r)&&route(spec,plan,r))||!newRoutes.every(r=>route(spec,plan,r)))throw Error('original or proposed routes blocked');
  assert.equal(m.grossM2,metrics[0].grossM2);assert.equal(m.usableM2,metrics[0].usableM2);
  const chairs=added.filter(f=>f.kind==='child-chair-envelope').length;assert.equal(chairs,count);
  return deep({...base,state:'unplaced-existing-kindergarten-ground-fixture-concept',referenceProofs:refs,proposedGroundPlan:plan,proposedGroundMetrics:m,
   originalGroundRoomRoutes:originalRoutes[0],originalFixtureRoutesPreserved:preservedFixtureRoutes,proposedNewFixtureRoutes:newRoutes,
   originalGroundFixturesRetained:p.fixtures.length,designChildChairEnvelopes:chairs,designCareRestCotEnvelopes:added.filter(f=>f.kind==='care-rest-cot-envelope').length,
   designChildToiletEnvelopes:added.filter(f=>f.kind==='child-toilet-envelope').length,designPrivacyScreenEnvelopes:added.filter(f=>f.kind==='child-sanitary-privacy-screen-envelope').length,
   allChildrenSimultaneousRestNotProven:true,originalRoomFunctionChanged:false,originalUpperLevelsAndWorkstationsUnchanged:true,noNewOutdoorInferred:true});
 }catch(e){return deep({...base,state:'non-destructive-ground-concept-unresolved',reason:e.message,referenceProofs:refs})}
}
export function createOriginalKindergartenReader(mapRoot){
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(ctx.artifact.manifest.districts.map(r=>[r.id,r]));
 function read(district,id){const {view,adminDigest}=ctx.districtFor(district),lot=view.locate(id),ref=refs.get(district);if(!lot||lot.id!==id||lot.district!==district||!ref)return null;const centre=[lot.rect[0]+lot.rect[2]/2,lot.rect[1]+lot.rect[3]/2],block=view.at(...centre);assert.ok(block?.lots.some(l=>l.id===lot.id&&same(l.rect,lot.rect)));return inspect(lot,{pin:expectedSchoolSourcePin,district,sourceId:id,sourceDigest:ref.digest,adminDigest},block);}
 function national(){
  const rows=[];let originalCodeMatches=0,districts=0;
  for(const ref of ctx.artifact.manifest.districts){const shard=ctx.artifact.district(ref.id);districts++;
   const indexes=new Set(shard.specs.map((s,i)=>s.kind==='service'&&s.type==='kindergarten'&&s.use==='education'?i:-1).filter(i=>i>=0));if(!indexes.size)continue;
   const match=code=>indexes.has(code<0?shard.legacy[-code-1]?.[1]:code);
   for(const place of shard.places)for(const record of place.blocks){const n=[...record[5],...record[6]].filter(match).length;if(!n)continue;originalCodeMatches+=n;
    const block=readBlock(shard,place,record),lots=block.lots.filter(l=>l.spec.kind==='service'&&l.spec.type==='kindergarten'&&l.spec.use==='education');assert.equal(lots.length,n);
    for(const lot of lots){const r=read(ref.id,lot.id);assert.ok(r&&same(r.originalFootprint,lot.rect)&&same(r.originalDoor,lot.point));rows.push(r);}
   }
  }
  assert.equal(districts,296);assert.equal(originalCodeMatches,rows.length);return {districts,originalCodeMatches,rows};
 }
 return Object.freeze({pin:expectedSchoolSourcePin,read,national});
}
