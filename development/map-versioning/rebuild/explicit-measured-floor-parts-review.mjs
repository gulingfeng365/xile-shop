// Future publisher explicit measured floor parts compatibility audit; no current signed-schema activation. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});

// Independent future authoring validator. These are source-only typed
// measurements, never a signed child map or a new location/rights owner.
const posInt=n=>Number.isSafeInteger(n)&&n>0,rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[2]>0&&r[3]>0&&Number.isSafeInteger(r[0]+r[2])&&Number.isSafeInteger(r[1]+r[3])&&Number.isSafeInteger(r[2]*r[3]),area=r=>r[2]*r[3],near=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-7),close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],intersect=(a,b)=>Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
const corners=([x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]],bounds=p=>{const x=p.map(r=>r[0]),y=p.map(r=>r[1]);return [Math.min(...x),Math.min(...y),Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y)];};
const disjoint=rr=>rr.every((r,i)=>rect(r)&&rr.slice(0,i).every(q=>intersect(q,r)===0)),covered=(r,parts)=>rect(r)&&parts.reduce((n,q)=>n+intersect(r,q),0)===area(r);
const shiftPoint=(p,o)=>[p[0]+o[0],p[1]+o[1]],shiftRect=(q,o)=>[q[0]+o[0],q[1]+o[1],q[2],q[3]];
const sameRect=(rr,q)=>rr.some(r=>near(r,q));
const touchesEdge=(a,b)=>((a[0]+a[2]===b[0]||b[0]+b[2]===a[0])&&Math.min(a[1]+a[3],b[1]+b[3])>Math.max(a[1],b[1]))||((a[1]+a[3]===b[1]||b[1]+b[3]===a[1])&&Math.min(a[0]+a[2],b[0]+b[2])>Math.max(a[0],b[0]));
export function validateExplicitMeasuredPartsShape({originalFrontage,originalDepth,originalLevels,levels}){
 assert.ok(posInt(originalFrontage)&&posInt(originalDepth));assert.ok(posInt(originalLevels)&&originalLevels<=99&&Array.isArray(levels)&&levels.length===originalLevels,'preserve original level count');let below=null,total=0;
 const base=[0,0,originalFrontage,originalDepth],floors=[];for(const [i,q]of levels.entries()){
  assert.equal(q.level,i+1);assert.ok(Array.isArray(q.parts)&&q.parts.length>=1&&q.parts.length<=16&&disjoint(q.parts));assert.deepEqual(q.parts[0],base);
  const reached=new Set([0]);let changed=true;while(changed){changed=false;for(let n=1;n<q.parts.length;n++)if(!reached.has(n)&&[...reached].some(j=>touchesEdge(q.parts[n],q.parts[j]))){reached.add(n);changed=true;}}assert.equal(reached.size,q.parts.length,'detached building addition');
  if(below)for(const p of q.parts)assert.ok(covered(p,below),'upper measured parts not supported by previous footprint');
  const box=bounds(q.parts.flatMap(corners)),offset=[-box[0],-box[1]],translatedParts=q.parts.map(p=>shiftRect(p,offset)),bounding=[0,0,box[2],box[3]],masks=q.outsideMasks??[];
  assert.ok(Array.isArray(masks)&&disjoint(masks),'overlapping/outside mask');for(const m of masks){assert.ok(inside(m,bounding));assert.ok(translatedParts.every(p=>intersect(p,m)===0),'mask crosses physical floor');}
  const floorUnits=q.parts.reduce((n,p)=>n+area(p),0),maskUnits=masks.reduce((n,p)=>n+area(p),0);assert.equal(area(bounding)-floorUnits,maskUnits,'outside complement not covered exactly');assert.ok(close(q.claimedPhysicalGrossM2,floorUnits/576),'bounding-proxy gross must not be physical gross');assert.ok(near(q.oldLocalOffset,offset),'wrong frozen original coordinate offset');
  if(q.claimedBoundingGrossM2!==undefined)assert.ok(close(q.claimedBoundingGrossM2,area(bounding)/576),'wrong bounding gross');
  assert.ok(Number.isSafeInteger(floorUnits)&&Number.isSafeInteger(maskUnits));total+=floorUnits;assert.ok(Number.isSafeInteger(total));floors.push({level:q.level,parts:q.parts,offset,bounding,masks,physicalGrossM2:floorUnits/576,boundingGrossM2:area(bounding)/576,outsideM2:maskUnits/576});below=q.parts;
 }return {originalRect:base,floors,physicalGrossM2:total/576,physicalFootprintM2:area(base)/576+levels[0].parts.slice(1).reduce((n,p)=>n+area(p),0)/576,actualPublisherAuthorization:null,formalWriteAuthorized:false,mayActivate:false};
}
function verifyPlan({old,plan,shape,wallOpening,native,sp}){
 const {measureFloor,floorClear,planRoute}=native,offset=shape.offset,oldRooms=old.rooms.map(r=>({...r,rect:shiftRect(r.rect,offset),door:shiftPoint(r.door,offset),point:shiftPoint(r.point,offset)})),oldFixtures=old.fixtures.map(f=>({...f,rect:shiftRect(f.rect,offset)})),oldWalls=old.walls.map(r=>shiftRect(r,offset)),parts=shape.parts.map(r=>shiftRect(r,offset));
 assert.deepEqual(plan.rooms.slice(0,old.rooms.length),oldRooms,'original room ID/position/capacity changed');assert.deepEqual(plan.fixtures.slice(0,old.fixtures.length),oldFixtures,'original fixture changed');assert.deepEqual(plan.entry,shiftPoint(old.entry,offset));assert.deepEqual(plan.core,old.core?shiftPoint(old.core,offset):null);
 if(wallOpening){const {original,retained,openings}=wallOpening;assert.ok(sameRect(oldWalls,original));assert.ok(disjoint([...retained,...openings]));assert.ok([...retained,...openings].every(r=>inside(r,original)));assert.equal([...retained,...openings].reduce((n,r)=>n+area(r),0),area(original),'old wall opening partition must conserve entire old wall');assert.ok(retained.every(r=>sameRect(plan.walls,r)));assert.ok(openings.every(o=>plan.walls.every(w=>intersect(w,o)===0)));}
 for(const w of oldWalls){if(wallOpening&&near(w,wallOpening.original))continue;assert.ok(sameRect(plan.walls,w),'unchanged original wall missing');}
 assert.ok(shape.masks.every(m=>sameRect(plan.walls,m)),'outside mask not enforced by exact native collision wall proxy');
 for(const w of plan.walls)assert.ok(sameRect(shape.masks,w)||covered(w,parts),'physical wall outside actual parts');
 assert.equal(new Set(plan.rooms.map(r=>r.id)).size,plan.rooms.length,'duplicate floor room ID');for(const r of plan.rooms)assert.ok(covered(r.rect,parts),'room outside physical parts');for(const r of plan.rooms.slice(oldRooms.length)){assert.ok(typeof r.id==='string'&&r.id.startsWith('draft-')&&oldRooms.some(o=>o.id===r.parent),'new room needs prior exact parent');assert.ok(intersect(r.rect,shiftRect([0,0,sp.frontage,sp.depth],offset))===0,'new room replaces original physical room');assert.ok(r.point[0]>=r.rect[0]&&r.point[0]<=r.rect[0]+r.rect[2]&&r.point[1]>=r.rect[1]&&r.point[1]<=r.rect[1]+r.rect[3]);assert.ok(wallOpening?.openings.some(o=>r.door[0]>=o[0]&&r.door[0]<=o[0]+o[2]&&r.door[1]>=o[1]&&r.door[1]<=o[1]+o[3]),'new private room door lacks exact original aperture');}
 for(const f of plan.fixtures){assert.ok(covered(f.rect,parts),'fixture outside physical parts');}
 const newRooms=plan.rooms.slice(oldRooms.length),newFixtures=plan.fixtures.slice(oldFixtures.length);assert.equal(newRooms.length,wallOpening?.openings.length??0);if(wallOpening)for(const o of wallOpening.openings)assert.equal(newRooms.filter(r=>r.door[0]>=o[0]&&r.door[0]<=o[0]+o[2]&&r.door[1]>=o[1]&&r.door[1]<=o[1]+o[3]).length,1,'one exact parent opening per new room');for(const [i,f]of newFixtures.entries()){const r=newRooms.find(q=>q.id===f.room);assert.ok(r&&inside(f.rect,r.rect),'new fixture outside its own new draft room');assert.ok(plan.walls.every(w=>intersect(w,f.rect)===0)&&oldFixtures.every(q=>intersect(q.rect,f.rect)===0)&&newFixtures.slice(0,i).every(q=>intersect(q.rect,f.rect)===0),'new fixture overlap');}
 const newSpec={...sp,frontage:shape.bounding[2],depth:shape.bounding[3]},before=measureFloor(sp,old),nativeBounding=measureFloor(newSpec,plan);assert.ok(close(nativeBounding.grossM2,shape.boundingGrossM2));assert.ok(nativeBounding.usableM2<=shape.physicalGrossM2+1e-7&&nativeBounding.freeM2<=shape.physicalGrossM2+1e-7&&nativeBounding.walkableM2<=nativeBounding.freeM2+1e-7);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),b=state(old),a=state(plan),route=(spec,s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u),probes=f=>{const[u,v,w,h]=f.rect,p=[];for(const t of [.2,.5,.8])p.push([u-10,v+h*t],[u+w+10,v+h*t],[u+w*t,v-10],[u+w*t,v+h+10]);return p;};
 const anchor=shape.level===1?old.entry:old.core,checks={oldRoomDoors:0,oldRoomPoints:0,oldFixtureApproaches:0,newOwnRoomPaths:0};
 for(const r of old.rooms){if(route(sp,b,anchor,r.door)){assert.ok(route(newSpec,a,shiftPoint(anchor,offset),shiftPoint(r.door,offset)));checks.oldRoomDoors++;}if(route(sp,b,r.door,r.point)){assert.ok(route(newSpec,a,shiftPoint(r.door,offset),shiftPoint(r.point,offset)));checks.oldRoomPoints++;}}
 for(const f of old.fixtures){const r=old.rooms.find(q=>q.id===f.room);if(r)for(const p of probes(f))if(route(sp,b,r.door,p)){assert.ok(route(newSpec,a,shiftPoint(r.door,offset),shiftPoint(p,offset)));checks.oldFixtureApproaches++;}}
 for(const r of plan.rooms.slice(oldRooms.length)){const t=oldRooms.find(q=>q.id===r.parent);assert.ok(t);assert.ok(route(newSpec,a,t.door,r.door)&&route(newSpec,a,r.door,r.point));checks.newOwnRoomPaths++;}
 return {originalNativeArea:before,nativeBoundingArea:nativeBounding,actualPhysicalArea:{...nativeBounding,grossM2:shape.physicalGrossM2},outsideM2:shape.outsideM2,checks};
}

const draftSchema='explicit-measured-owner-review-draft-v1';
export const reviewedFutureTypedDraftBodySHA256='58d78e0f36a51c7b98f5a2305838ccc429c104c168fb3759eafdfcb1c35de320';
const draftAuthority=()=>({actualMapSigning:null,actualBuildingRegistration:null,actualRoomRights:null,actualOperations:null,actualPublisherCAS:null,formalWriteAuthorized:false,mayActivate:false,sourceOnly:true});
function futureTypedDraft(caseCache,draftRows){
 const cases=[...caseCache.entries()].map(([originalSpecDigest,c])=>{
  assert.equal(sha(JSON.stringify(c.originalSpec)),originalSpecDigest);
  const record={originalSpecDigest,originalSpec:c.originalSpec,originalLevelCount:c.input.originalLevels,physicalFootprintM2:c.shape.physicalFootprintM2,physicalGrossM2:c.shape.physicalGrossM2,levels:c.floors.map((f,i)=>{
   const p=c.prepared[i];return {level:f.level,originalLocalRect:c.shape.originalRect,physicalPartsInOriginalLocalFrame:f.parts,oldLocalOffset:f.offset,boundingProxy:f.bounding,outsideCollisionMasks:f.masks,actualPhysicalArea:f.actualPhysicalArea,boundingProxyGrossM2:f.boundingGrossM2,originalPlan:p.old,prospectivePlan:p.plan,oldWallPartition:p.wallOpening??null,legacyLocalOffsetRequiresFutureOwner:true,...draftAuthority()};
  }),...draftAuthority()};
  const recordSHA256=sha(JSON.stringify(record));return {...record,recordSHA256};
 });
 const byCase=new Map(cases.map(c=>[c.originalSpecDigest,c]));assert.equal(byCase.size,cases.length);
 const rows=draftRows.map(x=>{const c=byCase.get(x.originalSpecDigest);assert.ok(c);assert.equal(c.levels.length,x.world.length);const record={...x,caseSHA256:c.recordSHA256,physicalFootprintM2:c.physicalFootprintM2,physicalGrossM2:c.physicalGrossM2,...draftAuthority()};return {...record,recordSHA256:sha(JSON.stringify(record))};});
 assert.equal(new Set(rows.map(r=>r.id)).size,68);
 const body={schema:draftSchema,sourcePin:expectedSchoolSourcePin,actualEntryPin,caseCount:cases.length,originalBuildingCount:rows.length,worldFloorCount:rows.reduce((n,r)=>n+r.world.length,0),cases,rows,...draftAuthority()};
 const bodySHA256=sha(JSON.stringify(body));assert.equal(bodySHA256,reviewedFutureTypedDraftBodySHA256,'reviewed fixed draft body');return {body,bodySHA256,...draftAuthority()};
}
export function verifyFutureTypedReviewDraft(draft,expectedBodySHA256){
 assert.equal(expectedBodySHA256,reviewedFutureTypedDraftBodySHA256,'pinned reviewed body only');assert.deepEqual(Object.keys(draft).sort(),['body','bodySHA256',...Object.keys(draftAuthority())].sort(),'unexpected draft wrapper field');
 assert.equal(draft?.bodySHA256,expectedBodySHA256);assert.equal(sha(JSON.stringify(draft.body)),expectedBodySHA256,'typed draft body mismatch');
 const auth=draftAuthority();for(const [key,value] of Object.entries(auth)){assert.equal(draft[key],value);assert.equal(draft.body[key],value);}
 const b=draft.body;assert.equal(b.schema,draftSchema);assert.deepEqual(b.sourcePin,expectedSchoolSourcePin);assert.equal(b.actualEntryPin,actualEntryPin);
 assert.equal(b.caseCount,b.cases.length);assert.equal(b.originalBuildingCount,b.rows.length);assert.equal(b.rows.length,68);assert.equal(b.worldFloorCount,140);
 const checkRecord=x=>{const {recordSHA256,...record}=x;assert.equal(sha(JSON.stringify(record)),recordSHA256);for(const [key,value] of Object.entries(auth))assert.equal(x[key],value);};
 const cases=new Map(b.cases.map(x=>{checkRecord(x);assert.equal(sha(JSON.stringify(x.originalSpec)),x.originalSpecDigest);assert.equal(x.levels.length,x.originalLevelCount);assert.equal(x.levels.length,x.originalSpec.levels);let gross=0;
 for(const f of x.levels){for(const [key,value] of Object.entries(auth))assert.equal(f[key],value);assert.ok(f.prospectivePlan.rooms.length>=f.originalPlan.rooms.length);assert.equal(new Set(f.prospectivePlan.rooms.map(r=>r.id)).size,f.prospectivePlan.rooms.length);assert.ok(f.prospectivePlan.rooms.slice(f.originalPlan.rooms.length).every(r=>r.id.startsWith('draft-')));gross+=f.actualPhysicalArea.grossM2;}
 assert.ok(close(gross,x.physicalGrossM2));return [x.originalSpecDigest,x];}));assert.equal(cases.size,b.caseCount);
 const ids=new Set();let floorCount=0;for(const row of b.rows){checkRecord(row);assert.ok(!ids.has(row.id));ids.add(row.id);const c=cases.get(row.originalSpecDigest);assert.ok(c);assert.equal(row.caseSHA256,c.recordSHA256);assert.equal(row.world.length,c.levels.length);assert.equal(row.physicalFootprintM2,c.physicalFootprintM2);assert.equal(row.physicalGrossM2,c.physicalGrossM2);assert.ok(['N','S','E','W'].includes(row.originalFacing));assert.ok(row.originalRect.length===4&&row.world[0].worldPhysicalFootprintParts.length>=1);assert.deepEqual(row.world[0].worldPhysicalFootprintParts[0],row.originalRect);for(const [i,f] of row.world.entries()){assert.equal(f.level,i+1);assert.deepEqual(f.oldLocalOffset,c.levels[i].oldLocalOffset);assert.ok(f.worldPhysicalFootprintParts.length===c.levels[i].physicalPartsInOriginalLocalFrame.length);assert.equal(f.originalDoorWorldInvariant,true);floorCount++;}}
 assert.equal(floorCount,b.worldFloorCount);return {bodySHA256:expectedBodySHA256,originalBuildings:ids.size,actualWorldFloors:floorCount,caseCount:cases.size,...draftAuthority()};
}

export function verifyExplicitTypedDraftComposition(draft,expectedBodySHA256,compositionRaw){
 const draftReceipt=verifyFutureTypedReviewDraft(draft,expectedBodySHA256);
 const sourceSHA256='d140d3975d4291840c9dd73b256f2774e3eddceb102c3ae8d7090c4170b02af3';assert.ok(Buffer.isBuffer(compositionRaw));assert.equal(sha(compositionRaw),sourceSHA256,'exact reviewed composition required');
 const v=JSON.parse(compositionRaw);assert.deepEqual(v.sourcePin,expectedSchoolSourcePin);assert.equal(v.formalWriteAuthorized,false);assert.equal(v.mayActivate,false);
 const rows=new Map(v.rows.map(r=>[r.district+'|'+r.id,r]));assert.equal(rows.size,v.rows.length);
 const cases=new Map(draft.body.cases.map(c=>[c.originalSpecDigest,c]));let matches=0;
 for(const r of draft.body.rows){const c=rows.get(r.district+'|'+r.id),spec=cases.get(r.originalSpecDigest);assert.ok(c&&spec,'same original owner required');
  assert.equal(c.mode,'spatially-compatible-with-specified-unsigned-base-and-source-union');assert.equal(c.errors.length,0);
  const physical=r.world[0].worldPhysicalFootprintParts;assert.equal(physical.length,c.proposedPhysicalParts.length);assert.ok(physical.every((p,i)=>near(p,c.proposedPhysicalParts[i])),'same original selected physical parts');
  const a=c.proposedCountedOnce,usable=spec.levels.reduce((n,f)=>n+f.actualPhysicalArea.usableM2,0);
  assert.ok(close(a.footprintM2,r.physicalFootprintM2)&&close(a.grossM2,r.physicalGrossM2)&&close(a.usableM2,usable),'same selected gross/usable/footprint');
  matches++;
 }
 assert.equal(matches,68);return {...draftReceipt,compositionRawSHA256:sourceSHA256,compositionExactOriginalOwnerMatches:matches,separateAreaContribution:false,...draftAuthority()};
}

export async function auditOriginalExplicitMeasuredPartsPublisher({mapRoot,entry,nativeDir,lodgingBytes,telecomBytes,emitFutureTypedDraft=false}){
 assert.equal(typeof emitFutureTypedDraft,'boolean');
 assert.equal(typeof entry,'string');assert.equal(sha(entry),actualEntryPin);for(const [file,digest] of Object.entries(actualNativePins))assert.equal(sha(fs.readFileSync(resolve(nativeDir,file))),digest,'actual R1260 native '+file);
 const names=Object.keys(actualFloorPins),raw=Object.fromEntries(names.map(n=>{
  if(n==='city2d-grid.js'||n==='city2d-nation-data.js')return [n,fs.readFileSync(resolve(nativeDir,n),'utf8')];
  const p=JSON.stringify('/'+n)+':"',a=entry.indexOf(p);assert.ok(a>=0&&entry.indexOf(p,a+1)===-1);const z=a+p.length,e=entry.indexOf('"',z);
  return [n,gunzipSync(Buffer.from(entry.slice(z,e),'base64')).toString('utf8')];
 }));
 for(const n of names)assert.equal(sha(raw[n]),actualFloorPins[n],n);
 // readBlock is pure original signed source. Native district and block
 // layout exact complete code equivalent after removing cache query suffix.
 const norm=s=>s.replace(/\?v=[^'"]+(?=['"])/g,'');
 for(const n of ['city2d-rebuild-district.js','city2d-rebuild-block.js','city2d-grid.js','city2d-nation-data.js']){
  const older=fs.readFileSync(new URL('../../../site/'+n,import.meta.url),'utf8'),actual=fs.readFileSync(resolve(nativeDir,n),'utf8');assert.equal(norm(older),norm(actual),'original geometry source mismatch '+n);
 }
 const u=new Map(),toURI=n=>{if(u.has(n))return u.get(n);let src=raw[n];assert.ok(src,'missing static dependency '+n);
  // Only native pure floor layout, collision mesh and route functions are
  // loaded; not input or creation of a visit, pose, actor, network or game.
  if(n==='city2d-rebuild-floor.js'){const e=src.indexOf('// Stop just before first contact.');assert.ok(e>0);src=src.slice(0,e)+'\nexport {floor,planRoute};\n';}
  src=src.replace(/from '\.\/([^?'\n]+)(?:\?[^']+)?'/g,(m,k)=>"from '"+toURI(k)+"'");const uri='data:text/javascript;base64,'+Buffer.from(src).toString('base64');u.set(n,uri);return uri;};
 const {floor,planRoute}=await import(toURI('city2d-rebuild-floor.js')), {housingFloor}=await import(toURI('city2d-rebuild-housing.js')), {serviceFloor}=await import(toURI('city2d-rebuild-services.js')), {floorClear,clip}=await import(toURI('city2d-rebuild-physics.js')), {fromFloor,toFloor}=await import(toURI('city2d-rebuild-block.js'));
 const {measureFloor}=await import(toURI('city2d-rebuild-area.js')); const {overlaps}=await import(toURI('city2d-rebuild-block.js'));



 const lodgingSHA='91505b1a77688be8360c53dc6cafc581a2695f2bc198f7140267c5bc47533d81',telecomSHA='3fefdc171e3aaf291abd32a8bb90b5c43c0bf2ff14e5851b10e3454c71533ae7';
 assert.ok(lodgingBytes instanceof Uint8Array&&sha(lodgingBytes)===lodgingSHA,'exact reviewed lodging source candidate required');assert.ok(telecomBytes instanceof Uint8Array&&sha(telecomBytes)===telecomSHA,'exact reviewed telecom source candidate required');
 const lodging=JSON.parse(lodgingBytes),telecom=JSON.parse(telecomBytes);assert.deepEqual(lodging.sourcePin,expectedSchoolSourcePin);assert.deepEqual(telecom.sourcePin,expectedSchoolSourcePin);assert.equal(lodging.formalWriteAuthorized,false);assert.equal(lodging.mayActivate,false);assert.equal(telecom.formalWriteAuthorized,false);assert.equal(telecom.mayActivate,false);
 const {verifySpec,verifyLot}=await import(toURI('city2d-map-contract.js')),native={measureFloor,floorClear,planRoute},ctx=openVerifiedSchoolBoundaryContext(mapRoot),caseCache=new Map(),rows=[],draftRows=[],negative={},negativeReasons={};
 const rejected=(key,fn)=>{try{fn();}catch(e){negative[key]=true;if(key==='recentred_v1_lot')negativeReasons[key]=String(e.message).slice(0,120);return;}throw Error('unsafe geometry accepted '+key);};
 function getOriginal(q){const sh=ctx.artifact.district(q.district),p=sh.places.find(p=>p.id===q.settlement);assert.ok(p);const rec=p.blocks.find(r=>near(r.slice(0,5),q.originalBlock));assert.ok(rec);const lot=readBlock(sh,p,rec).lots.find(l=>l.id===q.id);assert.ok(lot);assert.equal(sha(JSON.stringify(lot.spec)),q.originalSpecDigest);assert.deepEqual(lot.rect,q.oldFootprint);assert.deepEqual(lot.parcel,q.oldParcel);assert.deepEqual(lot.point,q.oldDoor);assert.deepEqual(lot.threshold,q.oldThreshold);assert.deepEqual(lot.approach,q.oldApproach);assert.deepEqual(lot.bays,q.oldBays);assert.ok(verifyLot(lot));return lot;}
 function lodgingCase(sp,concept){
  const base=[0,0,sp.frontage,sp.depth],R=48,input={originalFrontage:sp.frontage,originalDepth:sp.depth,originalLevels:sp.levels,levels:[]},prepared=[];
  for(let level=1;level<=sp.levels;level++){
   const old=serviceFloor(sp,level);
   if(level===3){assert.ok(concept.third.unchangedOriginalWorldFootprint);assert.equal(sha(JSON.stringify(old)),concept.third.originalPlanSHA256);input.levels.push({level,parts:[base],oldLocalOffset:[0,0],outsideMasks:[],claimedPhysicalGrossM2:concept.third.originalArea.grossM2});prepared.push({old,plan:old,wallOpening:null,expected:concept.third.originalArea});continue;}
   const f=concept.floors.find(q=>q.level===level);assert.ok(f);const offset=[0,R],oldRear=old.walls.find(w=>near(w,[0,0,sp.frontage,6]));assert.ok(oldRear);const originalWall=shiftRect(oldRear,offset),walls=[...old.walls.filter(w=>w!==oldRear).map(w=>shiftRect(w,offset)),...f.newShell,...f.retainedRearSegments],plan={...old,entry:shiftPoint(old.entry,offset),core:old.core?shiftPoint(old.core,offset):null,walls,rooms:[...f.oldRooms,...f.newRooms],fixtures:[...f.oldFixtures,...f.addedFixtures]};
   input.levels.push({level,parts:[base,[0,-R,sp.frontage,R]],oldLocalOffset:offset,outsideMasks:[],claimedPhysicalGrossM2:f.proposedArea.grossM2,claimedBoundingGrossM2:f.proposedArea.grossM2});prepared.push({old,plan,wallOpening:{original:originalWall,retained:f.retainedRearSegments,openings:f.openingRects.map(d=>d.rect)},expected:f.proposedArea});
  }return {input,prepared};
 }
 function telecomCase(sp,c){
  const old=serviceFloor(sp,1);assert.deepEqual(c.oldRooms,old.rooms);assert.deepEqual(c.oldFixtures,old.fixtures);const oldSide=old.walls.find(w=>near(w,c.oldSideWall));assert.ok(oldSide);
  const plan={...old,rooms:[...old.rooms,c.newRoom],fixtures:[...old.fixtures,...c.addedFixtures],walls:[...old.walls.filter(w=>w!==oldSide),...c.retainedSideWalls,c.boundingOnlyOutsideCollisionMask,...c.newShell]};
  return {input:{originalFrontage:sp.frontage,originalDepth:sp.depth,originalLevels:sp.levels,levels:[{level:1,parts:c.physicalFootprintRectangles,outsideMasks:[c.boundingOnlyOutsideCollisionMask],oldLocalOffset:[0,0],claimedPhysicalGrossM2:c.actualPhysicalProposedGrossM2,claimedBoundingGrossM2:c.nativeBoundingMeasuredArea.grossM2}]},prepared:[{old,plan,wallOpening:{original:c.oldSideWall,retained:c.retainedSideWalls,openings:[c.opening.rect]},expected:c.nativeBoundingMeasuredArea}]};
 }
 function runCase(sp,q){
  const shape=validateExplicitMeasuredPartsShape(q.input),floors=shape.floors.map((f,i)=>{const p=q.prepared[i],r=verifyPlan({...p,shape:f,native,sp});assert.deepEqual(r.nativeBoundingArea,p.expected);return {...f,...r};});
  // Current v1 source may not represent physically measured multipart floors.
  // Its expected refusal is a prerequisite, not a reason to alter old saves.
  const spec={...sp,frontage:shape.floors[0].bounding[2],depth:shape.floors[0].bounding[3],grossM2:shape.physicalGrossM2,usableM2:floors.reduce((n,f)=>n+f.actualPhysicalArea.usableM2,0),freeM2:floors.reduce((n,f)=>n+f.actualPhysicalArea.freeM2,0),walkableM2:floors.reduce((n,f)=>n+f.actualPhysicalArea.walkableM2,0)};
  let v1SpecAccepts=true,v1NativeFloorAccepts=true;try{verifySpec(spec);}catch{v1SpecAccepts=false;}try{serviceFloor(spec,1);}catch{v1NativeFloorAccepts=false;}assert.equal(v1NativeFloorAccepts,false,'unchanged v1 native reconstruction must not silently consume new exact candidate');
  if(sp.type==='telecom'||sp.levels===3)assert.equal(v1SpecAccepts,false);
  return {shape,floors,v1SpecAccepts,v1NativeFloorAccepts,proposedFrozenOwnerRequired:true,spec};
 }
 function verifyWorld(lot,q,case0){
  const sourceBound=q.priorEnvelope??q.priorProtectedEnvelope;assert.ok(sourceBound);const oldBase=[0,0,lot.spec.frontage,lot.spec.depth],result=[];
  for(const[f,i]of case0.shape.floors.map((f,i)=>[f,i])){const world=p=>bounds(corners(p).map(x=>fromFloor(lot,x))),parts=f.parts.map(world),proxyWorld=bounds(parts.flatMap(corners)),proxy={...lot,rect:proxyWorld};
   assert.deepEqual(parts[0],lot.rect);for(const r of parts.slice(1)){assert.ok(inside(r,lot.parcel)&&sourceBound.strips.some(s=>inside(r,s))&&inside(r,sourceBound.footprint));assert.ok(intersect(r,lot.approach)===0&&lot.bays.every(b=>intersect(r,b)===0));}
   const pts=[...corners(oldBase),[lot.spec.frontage/2,lot.spec.depth],[lot.spec.frontage/2,lot.spec.depth+24],...case0.prepared[i].old.rooms.flatMap(r=>[...corners(r.rect),r.door,r.point]),...case0.prepared[i].old.fixtures.flatMap(f=>corners(f.rect))];for(const p of pts)assert.ok(near(fromFloor(lot,p),fromFloor(proxy,shiftPoint(p,f.offset))),'old original world point changed');
   assert.ok(near(fromFloor(proxy,shiftPoint([lot.spec.frontage/2,lot.spec.depth],f.offset)),lot.threshold));assert.ok(near(fromFloor(proxy,shiftPoint([lot.spec.frontage/2,lot.spec.depth+24],f.offset)),lot.point));
   result.push({level:f.level,worldPhysicalFootprintParts:parts,worldBoundingProxy:proxyWorld,oldLocalOffset:f.offset,originalDoorWorldInvariant:true,oldWorldPointCount:pts.length});
  }return result;
 }
 for(const [kind,proof]of [['lodging',lodging],['telecom',telecom]])for(const q of proof.rows){if(!q.proposal)continue;const lot=getOriginal(q),key=q.originalSpecDigest;let c=caseCache.get(key);if(!c){
   const p=kind==='lodging'?lodgingCase(lot.spec,lodging.specFloorConcepts.find(f=>f.originalSpecDigest===key)):telecomCase(lot.spec,telecom.floorConcept),r=runCase(lot.spec,p);c={...p,...r,originalSpec:lot.spec};caseCache.set(key,c);
   const clone=()=>structuredClone(c.input);
   if(kind==='telecom'){
    rejected('bounding_gross_as_physical',()=>{const x=clone();x.levels[0].claimedPhysicalGrossM2=x.levels[0].claimedBoundingGrossM2;validateExplicitMeasuredPartsShape(x);});
    rejected('missing_outside_mask',()=>{const x=clone();x.levels[0].outsideMasks=[];validateExplicitMeasuredPartsShape(x);});
    rejected('inside_geometry_mask',()=>{const x=clone();x.levels[0].outsideMasks=[[0,0,48,152]];validateExplicitMeasuredPartsShape(x);});
    const proxy={...lot,rect:bounds(c.shape.floors[0].parts.flatMap(p=>corners(p).map(v=>fromFloor(lot,v)))),spec:{...c.spec,grossM2:c.shape.floors[0].boundingGrossM2}};
    rejected('recentred_v1_lot',()=>verifyLot(proxy));
   }
   rejected('overlapping_physical_parts_'+kind,()=>{const x=clone();x.levels[0].parts.push(x.levels[0].parts[1]);validateExplicitMeasuredPartsShape(x);});
   rejected('invented_level_'+kind,()=>{const x=clone();x.levels.push({...x.levels.at(-1),level:x.levels.length+1});validateExplicitMeasuredPartsShape(x);});
   rejected('wrong_frozen_local_offset_'+kind,()=>{const x=clone();x.levels[0].oldLocalOffset=[1,0];validateExplicitMeasuredPartsShape(x);});
   rejected('old_room_geometry_changed_'+kind,()=>{const p=structuredClone(c.prepared[0]);p.plan.rooms[0].rect[0]++;verifyPlan({...p,shape:c.shape.floors[0],native,sp:lot.spec});});
   rejected('old_wall_opening_nonconservation_'+kind,()=>{const p=structuredClone(c.prepared[0]);p.wallOpening.openings[0][2]++;verifyPlan({...p,shape:c.shape.floors[0],native,sp:lot.spec});});
   rejected('new_fixture_wrong_original_room_'+kind,()=>{const p=structuredClone(c.prepared[0]);p.plan.fixtures.at(-1).room=p.plan.rooms[0].id;verifyPlan({...p,shape:c.shape.floors[0],native,sp:lot.spec});});
   rejected('duplicate_room_ID_'+kind,()=>{const p=structuredClone(c.prepared[0]);p.plan.rooms.push({...p.plan.rooms[0]});verifyPlan({...p,shape:c.shape.floors[0],native,sp:lot.spec});});
   if(kind==='lodging')rejected('unsupported_upper_measured_part',()=>{const x=clone();x.levels[1].parts[1]=[0,-96,lot.spec.frontage,96];validateExplicitMeasuredPartsShape(x);});
  }
  const world=verifyWorld(lot,q,c);if(emitFutureTypedDraft)draftRows.push({kind,district:q.district,id:q.id,originalSpecDigest:key,originalRect:lot.rect,originalFacing:lot.facing,originalPlotId:lot.plotId??null,originalDoor:lot.point,originalThreshold:lot.threshold,originalApproach:lot.approach,originalParcel:lot.parcel,originalBays:lot.bays,world});rows.push({kind,district:q.district,id:q.id,originalSpecDigest:key,originalDoor:lot.point,originalThreshold:lot.threshold,originalParcel:lot.parcel,originalBays:lot.bays,world,originalFootprintM2:lot.rect[2]*lot.rect[3]/576,originalGrossM2:lot.spec.grossM2,physicalFootprintM2:c.shape.physicalFootprintM2,physicalGrossM2:c.shape.physicalGrossM2,candidateAddedFootprintM2:c.shape.physicalFootprintM2-lot.rect[2]*lot.rect[3]/576,candidateAddedGrossM2:c.shape.physicalGrossM2-lot.spec.grossM2,v1SpecAccepts:c.v1SpecAccepts,v1NativeFloorAccepts:c.v1NativeFloorAccepts,actualNewSignedRoomIDs:null,actualNewRights:null,actualPublisherAuthorization:null,formalWriteAuthorized:false,mayActivate:false});
 }
 assert.equal(rows.length,68);assert.equal(new Set(rows.map(r=>r.id)).size,68);assert.equal(rows.filter(r=>r.kind==='lodging').length,48);assert.equal(rows.filter(r=>r.kind==='telecom').length,20);
 return {sourcePin:expectedSchoolSourcePin,actualEntryPin,lodgingRawSHA256:lodgingSHA,telecomRawSHA256:telecomSHA,summary:{originalBuildings:68,lodging:48,telecom:20,actualCandidateSpecPatterns:caseCache.size,actualFloorCount:rows.reduce((n,r)=>n+r.world.length,0),actualPhysicalPartRectangles:rows.reduce((n,r)=>n+r.world.reduce((a,f)=>a+f.worldPhysicalFootprintParts.length,0),0),actualWorldOldPoints:rows.reduce((n,r)=>n+r.world.reduce((a,f)=>a+f.oldWorldPointCount,0),0),originalFootprintM2:rows.reduce((n,r)=>n+r.originalFootprintM2,0),originalGrossM2:rows.reduce((n,r)=>n+r.originalGrossM2,0),physicalFootprintM2:rows.reduce((n,r)=>n+r.physicalFootprintM2,0),physicalGrossM2:rows.reduce((n,r)=>n+r.physicalGrossM2,0),candidateAddedFootprintM2:rows.reduce((n,r)=>n+r.candidateAddedFootprintM2,0),candidateAddedGrossM2:rows.reduce((n,r)=>n+r.candidateAddedGrossM2,0),v1SpecRejected:rows.filter(r=>!r.v1SpecAccepts).length,v1NativeGeometryRejected:rows.filter(r=>!r.v1NativeFloorAccepts).length,negativeChecks:Object.keys(negative).length,formalWriteAuthorized:false,mayActivate:false},negative,negativeReasons,rows,specCases:[...caseCache].map(([key,c])=>({key,shape:c.shape,floors:c.floors,v1SpecAccepts:c.v1SpecAccepts,v1NativeFloorAccepts:c.v1NativeFloorAccepts})),actualTypedPublisherCAS:null,actualGeometrySigning:null,actualNewRoomRights:null,formalWriteAuthorized:false,mayActivate:false,...(emitFutureTypedDraft?{futureTypedDraft:futureTypedDraft(caseCache,draftRows)}:{})};
}