// Original culture auditorium stage/chair geometry concept.
// No change to current signed buildings, actual fixtures, use, access or rights.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {verifyLot} from '../../../site/city2d-map-contract.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const rights={actualCultureOpening:null,actualAudienceRegistration:null,actualOperatingCapacity:null,actualAvailableAudienceSeats:null,actualNewAudienceSeats:0,actualNewFixtureIDs:null,actualFixtureReplacement:null,actualPublicAccess:null,actualVerticalAccess:null,actualFireEgress:null,actualAccessibility:null,actualStageStructure:null,actualUseAuthority:null,actualLandRights:null,actualPlacement:null,formalWriteAuthorized:false,mayActivate:false};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),close=(a,b)=>Math.abs(a-b)<1e-6,deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);Object.freeze(o)}return o};
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const route=(spec,p,r)=>r.every((b,i)=>floorClear(spec,p,r[Math.max(0,i-1)],b));
function proposedFloor(spec,p,level){
 const rooms=p.rooms.filter(r=>r.kind==='theatre'),ids=new Set(rooms.map(r=>r.id)),oldSeats=p.fixtures.filter(f=>f.kind==='seat'&&ids.has(f.room)),retained=p.fixtures.filter(f=>!(f.kind==='seat'&&ids.has(f.room))),added=[],routes=[],roomProofs=[];
 for(const r of rooms){
  const [x,y,w,h]=r.rect,sourceSeats=oldSeats.filter(f=>f.room===r.id);
  if(w!==364||h!==216||r.capacity!==54||sourceSeats.length!==54||!close(r.door[0],x+w/2)||r.door[1]!==y+h+2)throw Error('original theatre profile not supported');
  if(sourceSeats.some(f=>!inside(f.rect,r.rect)))throw Error('original seat outside original theatre');
  const add=(kind,rect)=>{if(!inside(rect,r.rect)||[...retained,...added].some(f=>overlap(f.rect,rect)))throw Error('candidate theatre furniture collision');added.push({kind,room:r.id,rect,actualFixtureID:null});};
  const stage=[x+32,y+6,300,44];add('low-performance-platform-envelope',stage);
  let n=0;for(let row=0;row<5;row++)for(const xx of [26,49,72,95,118,220,243,266,289,312,335]){
    if(n===54)continue;const cx=x+xx,cy=y+57+row*32,chair=[cx,cy,13,13],ax=cx+6.5,ay=cy+22;
    add('audience-chair-envelope',chair);routes.push({room:r.id,seatEnvelope:chair,points:[r.door,[r.door[0],ay],[ax,ay]]});n++;
  }
  if(n!==54)throw Error('original capacity not preserved');
  const stageApproach=[r.door,[r.door[0],y+79],[x+16,y+79],[x+16,y+28]];
  roomProofs.push({originalTheatreRoomId:r.id,originalRoomAreaM2:w*h/576,originalDesignAudienceSeats:r.capacity,originalSeatFixtureCount:sourceSeats.length,proposedChairCount:n,proposedStageEnvelope:stage,stageSizeM:[300/24,44/24],stageApproach,actualStageAccess:null,actualAudienceCapacity:null});
 }
 const plan={...structuredClone(p),fixtures:[...structuredClone(retained),...added]},originalRoomRoutes=p.rooms.map(r=>[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.door]),originalMetrics=measureFloor(spec,p),proposedMetrics=measureFloor(spec,plan);
 assert.ok(same(plan.rooms,p.rooms)&&same(plan.walls,p.walls)&&same(plan.fixtures.slice(0,retained.length),retained)&&same(plan.entry,p.entry)&&same(plan.core,p.core)&&same(plan.corridor,p.corridor));
 if(!originalRoomRoutes.every(r=>route(spec,p,r)&&route(spec,plan,r))||!routes.every(r=>route(spec,plan,r.points)&&route(spec,plan,[...r.points].reverse()))||!roomProofs.every(r=>route(spec,plan,r.stageApproach)&&route(spec,plan,[...r.stageApproach].reverse())))throw Error('original room door or candidate approach blocked');
 assert.equal(originalMetrics.grossM2,proposedMetrics.grossM2);assert.equal(originalMetrics.usableM2,proposedMetrics.usableM2);
 return {originalLevel:level,originalPlan:p,proposedPlan:plan,originalMetrics,proposedMetrics,oldTheatreSeatFixtures:oldSeats,retainedOriginalNonTheatreFixtures:retained,originalRoomRoutes,proposedSeatApproachRoutes:routes,roomProofs,allOtherOriginalFunctionsUnchanged:true,...rights};
}
function exactProfile(spec){
 const plans=Array.from({length:spec.levels},(_,i)=>serviceFloor(spec,i+1)),metrics=plans.map(p=>measureFloor(spec,p)),capacity=plans.flatMap(p=>p.rooms).reduce((n,r)=>n+(r.capacity??0),0),originalRoutes=plans.map(p=>p.rooms.map(r=>[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.door]));
 assert.equal(capacity,spec.capacity.amount);for(const k of ['grossM2','usableM2','freeM2','walkableM2'])assert.ok(close(metrics.reduce((n,m)=>n+m[k],0),spec[k]));
 assert.ok(originalRoutes.every((r,i)=>r.every(q=>route(spec,plans[i],q))));
 const base={spec:structuredClone(spec),originalAllLevelPlanDigest:digest(plans),originalLevelMetrics:metrics,originalAllRoomRouteCount:originalRoutes.reduce((n,x)=>n+x.length,0),originalActualFixturesUnchanged:true,originalUseRetained:true,proposedLevels:[],...rights};
 if(spec.frontage!==844||spec.depth!==512||spec.programLevels!==2||capacity!==162)return deep({...base,state:'original-culture-profile-unsupported'});
 try{
  const levels=plans.flatMap((p,i)=>p.rooms.some(r=>r.kind==='theatre')?[proposedFloor(spec,p,i+1)]:[]),seats=levels.reduce((n,l)=>n+l.proposedSeatApproachRoutes.length,0);
  if(levels.length!==2||seats!==capacity)throw Error('original theatre floor/count differs');
  return deep({...base,state:'unplaced-original-culture-auditorium-concept',proposedLevels:levels,originalTheatreRoomCount:levels.reduce((n,l)=>n+l.roomProofs.length,0),proposedStageEnvelopes:levels.reduce((n,l)=>n+l.roomProofs.length,0),proposedAudienceChairEnvelopes:seats,proposedSeatReplacementsNotNewCapacity:true,allOtherOriginalLevelsAndWorkstationsUnchanged:true});
 }catch(e){return deep({...base,state:'original-culture-physical-layout-unresolved',reason:e.message})}
}
export function createOriginalCultureReader(mapRoot){
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(ctx.artifact.manifest.districts.map(r=>[r.id,r])),profiles=new Map();
 function read(district,id){const {view,adminDigest}=ctx.districtFor(district),lot=view.locate(id),ref=refs.get(district);if(!lot||lot.id!==id||lot.district!==district||!ref)return null;const {spec}=lot;if(spec.kind!=='service'||spec.type!=='culture'||spec.use!=='civic'||spec.capacity?.unit!=='audience-seats')return null;
  if(!national||metre!==24)throw Error('national original frame required');verifyLot(lot);
  const profileKey=digest(spec);if(!profiles.has(profileKey))profiles.set(profileKey,exactProfile(spec));const profile=profiles.get(profileKey);
  return deep({schema:'original-signed-culture-auditorium-reference-v1',sourceEvidence:{pin:expectedSchoolSourcePin,district,sourceId:id,sourceDigest:ref.digest,adminDigest},sourceId:id,district,profileKey,state:profile.state,originalFootprint:[...lot.rect],originalStreetDoor:[...lot.point],originalStreetThreshold:[...lot.threshold],originalLevels:spec.levels,originalProgramLevels:spec.programLevels,originalDesignAudienceSeats:spec.capacity.amount,originalDesignWorkstations:spec.workstations,originalAllLevelPlanDigest:profile.originalAllLevelPlanDigest,originalActualFixturesUnchanged:true,originalUseRetained:true,...rights});}
 function national(){const rows=[];let districts=0,originalCodeMatches=0;
  for(const ref of ctx.artifact.manifest.districts){const shard=ctx.artifact.district(ref.id);districts++;
   const indexes=new Set(shard.specs.map((s,i)=>s.kind==='service'&&s.type==='culture'&&s.use==='civic'?i:-1).filter(i=>i>=0));if(!indexes.size)continue;
   const match=code=>indexes.has(code<0?shard.legacy[-code-1]?.[1]:code);
   for(const place of shard.places)for(const record of place.blocks){const n=[...record[5],...record[6]].filter(match).length;if(!n)continue;originalCodeMatches+=n;const b=readBlock(shard,place,record),lots=b.lots.filter(l=>l.spec.kind==='service'&&l.spec.type==='culture'&&l.spec.use==='civic');assert.equal(lots.length,n);
    for(const lot of lots){const r=read(ref.id,lot.id);assert.ok(r&&same(r.originalFootprint,lot.rect)&&same(r.originalStreetDoor,lot.point));rows.push(r);}
   }
  }assert.equal(districts,296);assert.equal(originalCodeMatches,rows.length);return {districts,originalCodeMatches,profiles:[...profiles].map(([profileKey,proof])=>({profileKey,proof})),rows};}
 return Object.freeze({pin:expectedSchoolSourcePin,read,national,profile:key=>profiles.get(key)??null});
}
