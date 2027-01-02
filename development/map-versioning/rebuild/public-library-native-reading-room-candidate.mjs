// Original public library reading-room table/chair geometry concept.
// No change to current signed buildings, actual fixtures, use, access or rights.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {verifyLot} from '../../../site/city2d-map-contract.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const rights={actualLibraryOpening:null,actualReadingRegistration:null,actualReadingOperatingCapacity:null,actualAvailableReadingSeats:null,actualNewReadingSeats:0,actualNewFixtureIDs:null,actualFixtureReplacement:null,actualPublicAccess:null,actualVerticalAccess:null,actualFireEgress:null,actualAccessibility:null,actualUseAuthority:null,actualLandRights:null,actualPlacement:null,formalWriteAuthorized:false,mayActivate:false};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),close=(a,b)=>Math.abs(a-b)<1e-6,deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);Object.freeze(o)}return o};
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const route=(spec,p,r)=>r.every((b,i)=>floorClear(spec,p,r[Math.max(0,i-1)],b));
function proposedFloor(spec,p,level){
 const rooms=p.rooms.filter(r=>r.kind==='reading'),ids=new Set(rooms.map(r=>r.id)),oldSeats=p.fixtures.filter(f=>f.kind==='seat'&&ids.has(f.room)),retained=p.fixtures.filter(f=>!(f.kind==='seat'&&ids.has(f.room))),added=[],routes=[],roomProofs=[];
 for(const r of rooms){
  const [x,y,w,h]=r.rect,sourceSeats=oldSeats.filter(f=>f.room===r.id);
  if(w!==292||h!==192||r.capacity!==38||sourceSeats.length!==38||!close(r.door[0],x+w/2))throw Error('original reading-room frame/count not supported');
  if(sourceSeats.some(f=>!inside(f.rect,r.rect)))throw Error('original seat outside original reading room');
  let n=0,tables=0;const add=(kind,rect,association)=>{if(!inside(rect,r.rect)||[...retained,...added].some(f=>overlap(f.rect,rect)))throw Error('candidate reading furniture collision');added.push({kind,room:r.id,rect,association,actualFixtureID:null});};
  for(const xx of [16,176])for(const yy of [35,131]){
   const table=[x+xx,y+yy,100,26],tableId='proposed-table-'+r.id+'-'+tables++;add('reading-desk-envelope',table,tableId);
   for(let j=0;j<5;j++)for(const side of [-1,1]){
    if(n>=r.capacity)continue;const cx=x+xx+5+j*18,cy=y+yy+(side<0?-16:29),chair=[cx,cy,13,13],ax=cx+6.5,ay=side<0?cy-10:cy+13+10;
    add('reading-chair-envelope',chair,tableId);routes.push({room:r.id,table:tableId,seatEnvelope:chair,points:[r.door,[r.door[0],ay],[ax,ay]]});n++;
   }
  }
  if(n!==38||tables!==4)throw Error('original reading capacity not preserved');
  roomProofs.push({originalReadingRoomId:r.id,originalRoomAreaM2:r.rect[2]*r.rect[3]/576,originalDesignReadingSeats:r.capacity,originalSeatFixtureCount:sourceSeats.length,proposedDeskCount:tables,proposedChairCount:n,deskSizeM:[100/24,26/24],chairSizeM:[13/24,13/24],actualReadingCapacity:null});
 }
 const plan={...structuredClone(p),fixtures:[...structuredClone(retained),...added]},originalRoomRoutes=p.rooms.map(r=>[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.door]),originalMetrics=measureFloor(spec,p),proposedMetrics=measureFloor(spec,plan);
 assert.ok(same(plan.rooms,p.rooms)&&same(plan.walls,p.walls)&&same(plan.fixtures.slice(0,retained.length),retained)&&same(plan.entry,p.entry)&&same(plan.core,p.core)&&same(plan.corridor,p.corridor));
 if(!originalRoomRoutes.every(r=>route(spec,p,r)&&route(spec,plan,r))||!routes.every(r=>route(spec,plan,r.points)&&route(spec,plan,[...r.points].reverse())))throw Error('original room door or candidate seat approach blocked');
 assert.equal(originalMetrics.grossM2,proposedMetrics.grossM2);assert.equal(originalMetrics.usableM2,proposedMetrics.usableM2);
 return {originalLevel:level,originalPlan:p,proposedPlan:plan,originalMetrics,proposedMetrics,oldReadingSeatFixtures:oldSeats,retainedOriginalNonReadingFixtures:retained,originalRoomRoutes,proposedSeatApproachRoutes:routes,roomProofs,allOtherOriginalFunctionsUnchanged:true,...rights};
}
function inspect(lot,evidence){
 if(!national||metre!==24)throw Error('national map original frame required');verifyLot(lot);const {spec}=lot;
 if(spec.kind!=='service'||spec.type!=='public-library'||spec.use!=='civic'||spec.capacity?.unit!=='reading-seats')return null;
 const plans=Array.from({length:spec.levels},(_,i)=>serviceFloor(spec,i+1)),metrics=plans.map(p=>measureFloor(spec,p)),capacity=plans.flatMap(p=>p.rooms).reduce((n,r)=>n+(r.capacity??0),0),originalRoutes=plans.map(p=>p.rooms.map(r=>[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.door]));
 assert.equal(capacity,spec.capacity.amount);for(const k of ['grossM2','usableM2','freeM2','walkableM2'])assert.ok(close(metrics.reduce((n,m)=>n+m[k],0),spec[k]));
 assert.ok(originalRoutes.every((r,i)=>r.every(q=>route(spec,plans[i],q))));
 const base={schema:'actual-original-public-library-reading-room-fixture-concept-v1',sourceEvidence:evidence,sourceId:lot.id,district:lot.district,sourceType:spec.type,originalUse:spec.use,originalFootprint:[...lot.rect],originalStreetDoor:[...lot.point],originalStreetThreshold:[...lot.threshold],originalLevels:spec.levels,originalProgramLevels:spec.programLevels,originalDesignReadingSeats:capacity,originalDesignWorkstations:spec.workstations,originalAllLevelPlanDigest:digest(plans),originalLevelMetrics:metrics,originalAllRoomRouteCount:originalRoutes.reduce((n,x)=>n+x.length,0),originalAllShelfFixtures:plans.reduce((n,p)=>n+p.fixtures.filter(f=>f.kind==='shelf').length,0),originalActualFixturesUnchanged:true,originalUseRetained:true,proposedLevels:[],...rights};
 if(spec.frontage!==700||spec.depth!==464||spec.programLevels!==2||capacity!==114)return deep({...base,state:'original-library-profile-unsupported'});
 try{
  const levels=plans.flatMap((p,i)=>p.rooms.some(r=>r.kind==='reading')?[proposedFloor(spec,p,i+1)]:[]),seats=levels.reduce((n,l)=>n+l.proposedSeatApproachRoutes.length,0);
  if(levels.length!==2||seats!==capacity)throw Error('original reading floor/count differs');
  return deep({...base,state:'unplaced-original-reading-room-table-chair-concept',proposedLevels:levels,originalReadingRoomCount:levels.reduce((n,l)=>n+l.roomProofs.length,0),proposedDeskEnvelopes:levels.reduce((n,l)=>n+l.proposedPlan.fixtures.filter(f=>f.kind==='reading-desk-envelope').length,0),
   proposedReadingChairEnvelopes:seats,originalReadingSeatFixturesInSourceRetained:levels.reduce((n,l)=>n+l.oldReadingSeatFixtures.length,0),proposedSeatReplacementsNotNewCapacity:true,allOtherOriginalLevelsAndWorkstationsUnchanged:true});
 }catch(e){return deep({...base,state:'original-reading-room-physical-layout-unresolved',reason:e.message})}
}
export function createOriginalPublicLibraryReader(mapRoot){
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(ctx.artifact.manifest.districts.map(r=>[r.id,r]));
 function read(district,id){const {view,adminDigest}=ctx.districtFor(district),lot=view.locate(id),ref=refs.get(district);if(!lot||lot.id!==id||lot.district!==district||!ref)return null;return inspect(lot,{pin:expectedSchoolSourcePin,district,sourceId:id,sourceDigest:ref.digest,adminDigest});}
 function national(){const rows=[];let districts=0,originalCodeMatches=0;
  for(const ref of ctx.artifact.manifest.districts){const shard=ctx.artifact.district(ref.id);districts++;
   const indexes=new Set(shard.specs.map((s,i)=>s.kind==='service'&&s.type==='public-library'&&s.use==='civic'?i:-1).filter(i=>i>=0));if(!indexes.size)continue;
   const match=code=>indexes.has(code<0?shard.legacy[-code-1]?.[1]:code);
   for(const place of shard.places)for(const record of place.blocks){const n=[...record[5],...record[6]].filter(match).length;if(!n)continue;originalCodeMatches+=n;const b=readBlock(shard,place,record),lots=b.lots.filter(l=>l.spec.kind==='service'&&l.spec.type==='public-library'&&l.spec.use==='civic');assert.equal(lots.length,n);
    for(const lot of lots){const r=read(ref.id,lot.id);assert.ok(r&&same(r.originalFootprint,lot.rect)&&same(r.originalStreetDoor,lot.point));rows.push(r);}
   }
  }assert.equal(districts,296);assert.equal(originalCodeMatches,rows.length);return {districts,originalCodeMatches,rows};}
 return Object.freeze({pin:expectedSchoolSourcePin,read,national});
}
