// Existing original independent sports venues: prospective changing and
// sanitary fixtures only. No map placement, original room/door/fixture,
// training capacity or formal operating authority is changed.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {verifyLot} from '../../../site/city2d-map-contract.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const rights={actualSportsOpening:null,actualOperatingCapacity:null,actualTrainingAttendance:null,actualNewTrainingPlaces:0,actualFixtureIDs:null,actualFixtureInstallation:null,actualFireEgress:null,actualAccessibility:null,actualPrivacyCompliance:null,actualSanitaryApproval:null,actualBuildingRights:null,actualLandRights:null,actualPlacement:null,formalWriteAuthorized:false,mayActivate:false};
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),close=(a,b)=>Math.abs(a-b)<1e-6;
const deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);Object.freeze(o)}return o};
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const route=(s,p,q)=>q.every((b,i)=>floorClear(s,p,q[Math.max(0,i-1)],b)&&floorClear(s,p,b,q[Math.max(0,i-1)]));
function proposedProfile(spec){
 const original=serviceFloor(spec,1),originalMetrics=measureFloor(spec,original),added=[],lockerApproaches=[],benchApproaches=[],toiletApproaches=[],showerApproaches=[],basinApproaches=[],matApproaches=[];
 const rooms=original.rooms,changing=rooms.filter(r=>r.kind==='changing'),sanitary=rooms.filter(r=>r.kind==='sanitary'),gym=rooms.filter(r=>r.kind==='gym');
 assert.ok(spec.frontage===1276&&spec.depth===668&&spec.levels===1&&spec.programLevels===1&&spec.capacity?.unit==='training-places'&&spec.capacity.amount===40);
 assert.equal(changing.length,1);assert.equal(sanitary.length,1);assert.equal(gym.length,2);
 const add=(r,kind,rect,association=null)=>{if(!inside(rect,r.rect)||[...original.fixtures,...added].some(f=>overlap(f.rect,rect)))throw Error('new fixture envelope overlaps old or new physical fixture');added.push({kind,room:r.id,rect,association,actualFixtureID:null});};
 for(const r of [...changing,...sanitary]){const [x,y,w,h]=r.rect,old=original.fixtures.filter(f=>f.room===r.id);
  assert.equal(w,288);assert.equal(h,288);assert.equal(old.length,2);assert.ok(old.every(f=>f.kind==='washbasin'));assert.ok(r.door[0]===x+w/2&&r.door[1]===y-2);
  for(const f of old){const ax=f.rect[0]+f.rect[2]/2,ay=f.rect[1]-11;basinApproaches.push({room:r.id,rect:f.rect,points:[r.door,[r.door[0],ay],[ax,ay]]});}
 }
 const c=changing[0],[x,y,w,h]=c.rect;
 for(const side of [0,1])for(let i=0;i<20;i++){
  const cx=side?x+w-22:x+10,cy=y+24+i*12,rect=[cx,cy,12,12],ax=side?x+w-34:x+34,ay=cy+6;
  add(c,'changing-locker-envelope',rect,'locker-'+side+'-'+i);
  lockerApproaches.push({room:c.id,rect,points:[c.door,[c.door[0],y+18],[ax,y+18],[ax,ay]]});
 }
 for(const xx of [80,158])for(const yy of [65,212]){
  const rect=[x+xx,y+yy,50,14],ax=rect[0]+25,ay=rect[1]-10;add(c,'changing-bench-envelope',rect);
  benchApproaches.push({room:c.id,rect,points:[c.door,[c.door[0],ay],[ax,ay]]});
 }
 // Privacy envelopes are movable/solid candidate fixtures, not structural
 // walls, certified toilet compartments, official room IDs or capacity.
 const r=sanitary[0],[u,v]=r.rect;
 function screens(rect,front,id){
  const [a,b,w,h]=rect,t=2,door=32,cx=a+w/2;
  add(r,'sanitary-privacy-screen-envelope',[a,b,t,h],id);
  add(r,'sanitary-privacy-screen-envelope',[a+w-t,b,t,h],id);
  const back=front==='N'?b+h-t:b,opening=front==='N'?b:b+h-t;
  add(r,'sanitary-privacy-screen-envelope',[a+t,back,w-2*t,t],id);
  add(r,'sanitary-privacy-screen-envelope',[a+t,opening,cx-door/2-(a+t),t],id);
  add(r,'sanitary-privacy-screen-envelope',[cx+door/2,opening,a+w-t-(cx+door/2),t],id);
 }
 for(let i=0;i<4;i++){
  const a=u+12+66*i,b=v+212,w=60,h=64,cx=a+w/2,id='toilet-'+i,stall=[a,b,w,h];screens(stall,'N',id);
  const fixture=[cx-7,v+250,14,18];add(r,'toilet-envelope',fixture,id);
  toiletApproaches.push({room:r.id,fixture,stall,doorWidthM:32/24,points:[r.door,[r.door[0],v+190],[cx,v+190],[cx,v+238]]});
 }
 for(const [i,xx] of [12,78,162,228].entries()){
  const a=u+xx,b=v+20,w=48,h=54,cx=a+w/2,id='shower-'+i,stall=[a,b,w,h];screens(stall,'S',id);
  const fixture=[cx-10,v+27,20,20];add(r,'shower-envelope',fixture,id);
  showerApproaches.push({room:r.id,fixture,stall,doorWidthM:32/24,points:[r.door,[r.door[0],v+100],[cx,v+100],[cx,v+58]]});
 }
 for(const g of gym){const mats=original.fixtures.filter(f=>f.room===g.id&&f.kind==='training-mat');assert.equal(mats.length,20);assert.equal(g.capacity,20);
  for(const f of mats){const ax=f.rect[0]-9,ay=f.rect[1]+f.rect[3]/2,back=g.rect[1]+g.rect[3]-11;
    matApproaches.push({room:g.id,rect:f.rect,points:[g.door,[g.door[0],back],[ax,back],[ax,ay]]});}
 }
 const proposed={...structuredClone(original),fixtures:[...structuredClone(original.fixtures),...added]},proposedMetrics=measureFloor(spec,proposed),roomApproaches=rooms.map(r=>[original.entry,original.corridor,[r.door[0],original.corridor[1]],r.door]);
 assert.ok(same(proposed.rooms,original.rooms)&&same(proposed.walls,original.walls)&&same(proposed.entry,original.entry)&&same(proposed.core,original.core)&&same(proposed.corridor,original.corridor)&&same(proposed.fixtures.slice(0,original.fixtures.length),original.fixtures));
 if(!roomApproaches.every(q=>route(spec,original,q)&&route(spec,proposed,q))||
    ![...basinApproaches,...matApproaches].every(q=>route(spec,original,q.points)&&route(spec,proposed,q.points))||
    ![...lockerApproaches,...benchApproaches,...toiletApproaches,...showerApproaches].every(q=>route(spec,proposed,q.points)))throw Error('actual native original or proposed fixture approach blocked');
 assert.equal(originalMetrics.grossM2,proposedMetrics.grossM2);assert.equal(originalMetrics.usableM2,proposedMetrics.usableM2);
 assert.ok(proposedMetrics.freeM2<originalMetrics.freeM2&&proposedMetrics.walkableM2<originalMetrics.walkableM2);
 for(const k of Object.keys(originalMetrics))assert.ok(close(originalMetrics[k],spec[k]));
 return {spec:structuredClone(spec),originalPlan:original,proposedPlan:proposed,originalMetrics,proposedMetrics,originalRoomApproaches:roomApproaches,originalBasinApproaches:basinApproaches,originalMatApproaches:matApproaches,proposedLockerApproaches:lockerApproaches,proposedBenchApproaches:benchApproaches,proposedToiletApproaches:toiletApproaches,proposedShowerApproaches:showerApproaches,originalPlanDigest:digest(original),originalTrainingPlaces:40,originalChangingAreaM2:144,originalSanitaryAreaM2:144,originalBasinFixturesInChangingAndSanitary:4,originalChangingLockerAndBenchFixtures:0,originalToiletAndShowerFixtures:0,proposedLockerEnvelopes:40,proposedBenchEnvelopes:4,proposedToiletEnvelopes:4,proposedShowerEnvelopes:4,proposedPrivacyScreens:40,allOriginalFixturesRetained:true,...rights};
}
export function createOriginalSportsChangingReader(mapRoot){
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(ctx.artifact.manifest.districts.map(r=>[r.id,r])),profiles=new Map();
 function read(district,id){const ref=refs.get(district);if(!ref)return null;const {view,adminDigest}=ctx.districtFor(district),lot=view.locate(id);if(!lot||lot.id!==id||lot.district!==district)return null;const {spec}=lot;
  if(spec.kind!=='service'||spec.type!=='sports'||spec.use!=='civic'||spec.capacity?.unit!=='training-places')return null;
  if(!national||metre!==24)throw Error('exact original national scale');verifyLot(lot);
  const profileKey=digest(spec);if(!profiles.has(profileKey))profiles.set(profileKey,deep(proposedProfile(spec)));
  const p=profiles.get(profileKey);
  return deep({schema:'original-independent-sports-venue-changing-sanitary-identity-binding-v1',sourceId:id,district,sourceEvidence:{pin:expectedSchoolSourcePin,district,sourceId:id,sourceDigest:ref.digest,adminDigest},profileKey,originalFootprint:[...lot.rect],originalStreetDoor:[...lot.point],originalStreetThreshold:[...lot.threshold],originalLevels:spec.levels,originalTrainingPlaces:spec.capacity.amount,originalWorkstations:spec.workstations,originalPlanDigest:p.originalPlanDigest,originalUseRetained:true,originalActualFixturesUnchanged:true,...rights});
 }
 function nationwide(){const rows=[];let shards=0,codeMatches=0;
  for(const ref of ctx.artifact.manifest.districts){const shard=ctx.artifact.district(ref.id);shards++;
   const indexes=new Set(shard.specs.map((s,i)=>s.kind==='service'&&s.type==='sports'&&s.use==='civic'?i:-1).filter(i=>i>=0));if(!indexes.size)continue;
   const match=k=>indexes.has(k<0?shard.legacy[-k-1]?.[1]:k);
   for(const place of shard.places)for(const rec of place.blocks){const n=[...rec[5],...rec[6]].filter(match).length;if(!n)continue;
    codeMatches+=n;const b=readBlock(shard,place,rec),lots=b.lots.filter(l=>l.spec.kind==='service'&&l.spec.type==='sports'&&l.spec.use==='civic');assert.equal(lots.length,n);
    for(const lot of lots){const row=read(ref.id,lot.id);assert.ok(row&&same(row.originalFootprint,lot.rect)&&same(row.originalStreetDoor,lot.point)&&same(row.originalStreetThreshold,lot.threshold));rows.push(row);}
   }
  }assert.equal(shards,296);assert.equal(codeMatches,rows.length);
  return {shards,codeMatches,rows,profiles:[...profiles].map(([profileKey,proof])=>({profileKey,proof})),actualNewTrainingPlaces:0,actualFixtureInstallation:null,formalWriteAuthorized:false,mayActivate:false};
 }
 return Object.freeze({read,nationwide,profile:key=>profiles.get(key)??null});
}
