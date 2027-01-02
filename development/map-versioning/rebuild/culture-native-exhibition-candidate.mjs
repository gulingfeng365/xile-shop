// Original culture exhibition display-space proposal only. Keep original counters,
// rooms and doors. This is a geometry concept, not art, opening, inventory or rights.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {createOriginalCultureReader} from './culture-native-auditorium-candidate.mjs';
const sourceRawSha='76ac35c4e39d9de26d37305da7ff5beedc8b7c9d2393282f3af6b193f15de8d2';
const sha=x=>createHash('sha256').update(x).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const route=(s,p,points)=>points.every((b,i)=>floorClear(s,p,points[Math.max(0,i-1)],b)&&floorClear(s,p,b,points[Math.max(0,i-1)]));
const rights={actualExhibitionOpening:null,actualExhibitInventory:null,actualVisitorCapacity:null,actualNewCapacity:0,actualNewFixtures:null,actualCulturalProgramme:null,actualPublicAccess:null,actualVerticalAccess:null,actualFireEgress:null,actualAccessibility:null,actualLandRights:null,actualPlacement:null,formalWriteAuthorized:false,mayActivate:false};
function proposedLevel(spec,old,auditorium,lvl){
 const exhibition=old.rooms.filter(q=>q.kind==='exhibition');assert.equal(exhibition.length,1);const r=exhibition[0], [x,y,w,h]=r.rect;assert.equal(w,364);assert.equal(h,216);
 const counters=old.fixtures.filter(f=>f.room===r.id);assert.equal(counters.length,2);assert.ok(counters.every(f=>f.kind==='counter'&&inside(f.rect,r.rect)));
 const add=[],viewRoutes=[],counterRoutes=[];
 for(const xx of [28,256])for(const yy of [24,174]){
  const rect=[x+xx,y+yy,80,20];assert.ok(inside(rect,r.rect));assert.ok([...old.fixtures,...add].every(f=>!overlap(f.rect,rect)));
  add.push({kind:'exhibition-display-case-envelope',room:r.id,rect,actualFixtureId:null,displayContent:null});
  const ay=yy===24?y+55:y+163,ax=x+xx+40;
  viewRoutes.push({room:r.id,displayEnvelope:rect,points:[r.door,[r.door[0],ay],[ax,ay]]});
 }
 for(const f of counters){const ax=f.rect[0]+f.rect[2]/2,ay=f.rect[1]-11;counterRoutes.push([r.door,[r.door[0],ay],[ax,ay]]);}
 const p={...structuredClone(old),fixtures:[...structuredClone(old.fixtures),...add]},combined={...structuredClone(auditorium.proposedPlan),fixtures:[...structuredClone(auditorium.proposedPlan.fixtures),...add]};
 for(const n of [p,combined]){
  assert.ok(same(n.rooms,old.rooms)&&same(n.walls,old.walls)&&same(n.entry,old.entry)&&same(n.core,old.core)&&same(n.corridor,old.corridor));
  assert.ok(auditorium.originalRoomRoutes.every(q=>route(spec,n,q))&&viewRoutes.every(q=>route(spec,n,q.points))&&counterRoutes.every(q=>route(spec,old,q)&&route(spec,n,q)));
 }
 assert.ok(auditorium.proposedSeatApproachRoutes.every(q=>route(spec,combined,q.points))&&auditorium.roomProofs.every(q=>route(spec,combined,q.stageApproach)));
 const originalMetrics=measureFloor(spec,old),proposedMetrics=measureFloor(spec,p),combinedMetrics=measureFloor(spec,combined);
 for(const m of [proposedMetrics,combinedMetrics]){assert.equal(m.grossM2,originalMetrics.grossM2);assert.equal(m.usableM2,originalMetrics.usableM2);assert.ok(m.freeM2<originalMetrics.freeM2);}
 return {level:lvl,originalExhibitionRoom:r,originalCounters:counters,originalPlan:old,proposedPlan:p,combinedAuditoriumAndExhibitionConcept:combined,originalMetrics,proposedMetrics,combinedMetrics,originalCounterApproaches:counterRoutes,proposedDisplayApproaches:viewRoutes,proposedDisplaySizeM:[80/24,20/24],...rights};
}
export function buildOriginalCultureExhibitionProof(mapRoot,raw){
 if(!national||metre!==24||sha(raw)!==sourceRawSha)throw Error('exact #2628 original signed culture evidence required');
 const previous=JSON.parse(raw),reader=createOriginalCultureReader(mapRoot),profileProofs=[];
 assert.equal(previous.rows.length,1472);assert.equal(previous.profiles.length,2);
 for(const {profileKey,proof} of previous.profiles){
  const example=previous.rows.find(x=>x.profileKey===profileKey),actual=reader.read(example.district,example.sourceId),profile=reader.profile(profileKey);
  assert.ok(same(actual,example)&&same(profile,proof)&&profile.state==='unplaced-original-culture-auditorium-concept');
  const {spec}=profile,levels=profile.proposedLevels.map(a=>proposedLevel(spec,serviceFloor(spec,a.originalLevel),a,a.originalLevel));
  assert.equal(levels.length,2);
  profileProofs.push({profileKey,sourceExample:example.sourceId,sourceExampleDistrict:example.district,originalSpec:spec,originalAllLevelPlanDigest:profile.originalAllLevelPlanDigest,levels,originalCountersRetained:4,proposedDisplayCases:8,allOtherOriginalFunctionsUnchanged:true,...rights});
 }
 const profileRefs=new Set(profileProofs.map(x=>x.profileKey));assert.ok(previous.rows.every(x=>profileRefs.has(x.profileKey)));
 return {schema:'original-culture-exhibition-display-space-source-proof-v1',sourcePriorExactRawSha:sourceRawSha,sourceRows:previous.rows.length,nativeExactSpecProfilesReconstructed:profileProofs.length,profileProofs,sourceRowBindings:previous.rows.map(x=>({sourceId:x.sourceId,district:x.district,profileKey:x.profileKey,sourceEvidence:x.sourceEvidence})),originalExhibitionRoomsByExactProfileBinding:2944,originalCounterFixturesByExactProfileBinding:5888,proposedDisplayCasesByExactProfileBinding:11776,...rights};
}
