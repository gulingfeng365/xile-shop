// Original signed underground source geometry only. No train movement,
// yard roster simulation, timetable clock, gameplay, map signature, asset or
// operating authority. Recheck actual unchanged underground civil records
// against changed unsigned building footprints using original owner code.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {national,metre,streetRow} from '../../../site/city2d-grid.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {railYardGeometry} from '../../../site/city2d-rebuild-yard.js';
import {cityEntrance} from '../../../site/city2d-rebuild-metro-city.js';
import {compilePassage} from '../../../site/city2d-rebuild-passage.js';
import {yardSite,inside,workroomVolumes,foundationM} from './rail-yard-site.mjs';
import {railCover} from './through-cover.mjs';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {passageSites} from './passage-plan.mjs';
import {walkBoth} from './regional.mjs';
import {nationalIndex} from './build.mjs';
import {hydrography} from './settlement-audit.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {routeParentPin,routeJointProofV3,verifyExactRouteInventory} from './joint-reblock-route-receipts.mjs';
const SUP='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e';
const authority={sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,actualCivilConstructionRights:null,actualOperatingService:null,actualTrainMovement:null};
const ck=(a,m)=>{if(!a)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex'),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function exact(p,h){const raw=readFileSync(p);ck(sha(raw)===h,'unverified exact source '+p);return JSON.parse(raw)}
function scopeGate(view,site,line,g){
 if(g.hub&&g===line.stations.find(s=>s.id===g.id)){
  const native=cityEntrance(view,line.id,g.id);
  return {gate:g.id,scope:'native-city-public-lobby',canonical:!!native,staticAccess:!!native&&site.access(g)};
 }
 const block=view.at(...g.point),native=block?.stations?.find(s=>s.id===g.id&&s.plotId===g.plotId&&same(s.point,g.point)&&same(s.shaft,g.shaft)&&same(s.rect,g.rect));
 if(native)return {gate:g.id,scope:'native-measured-door-lift',canonical:true,staticAccess:site.access(g)};
 const old=view.metro.terminals?.find(t=>t.id===g.plotId&&same(t.point,g.point));
 // The original terminal has surveyed native anchors but no instantiated
 // retained-world terrain here. Its own owner still owes actual access.
 if(old?.anchors?.some(a=>same(a.path?.[0],g.point)))return {gate:g.id,scope:'protected-original-terminal-anchor-only',canonical:true,staticAccess:null};
 return {gate:g.id,scope:'unverified-exact-gate',canonical:false,staticAccess:false};
}
function yardReservation(site,view,g,lines){
 const errors=[],access=[],projected=new Set();
 function reserve(part,adjoining){
  const q=site.check(part,adjoining);
  if(q.reason)errors.push({part:part.id,reason:q.reason,owner:q.owner??null});
  else for(const id of q.projected??[])projected.add(id);
  // Even a failed candidate check does not release the original signed
  // yard's reserved footprint for another yard or manufacture free land.
  site.occupy(part);
 }
 for(const part of g.feeds){
  reserve(part);
  const line=lines.get(part.lineId),s=line?.stations[part.stationIndex];
  ck(s&&same(part.staff.access,s.access)&&same(part.staff.access[0],s.point)&&same(part.staff.walk[0],s.platform)&&part.staff.access.some(p=>same(p,s.shaft)),'signed staff access record mismatch');
  access.push(scopeGate(view,site,line,s));
 }
 if(g.common){
  const owners=g.feeds.map(f=>f.id),volumes=workroomVolumes(g.common);
  if(g.common.lift){const lift=volumes.at(-1);ck(g.common.galleries.every(f=>lift.polygon.every(p=>inside(f.polygon,p))),'invalid signed shared station lift');}
  for(const zone of volumes){ck(inside(zone.polygon,g.common.center),'invalid signed common workroom');const id=g.id+'/room';reserve({...zone,id},zone.topM==null?owners:[...owners,id]);}
 }
 return {foundationAndReservedGeometryClear:errors.length===0,errors,projectedLotIds:[...projected].sort(),gateAccess:access,staticPublicAccessProved:access.length>0&&access.every(a=>a.staticAccess===true),protectedOwnerRequired:access.some(a=>a.staticAccess===null)};
}
function passageWalk(g,a,b,water,limit=300){
 if(!pt(a)||!pt(b))return null;
 const results=[];
 for(const [p,q] of [[a,b],[b,a]]){
  const r=g.walk(p,q,{limit:6000});
  if(!r||!r.points?.length||!same(r.points[0],p)||!same(r.points.at(-1),q)||r.points.some((x,k)=>{if(!k)return !g.clear(x);const a=r.points[k-1];if(!g.clear(a,x)||!g.clear(x,a))return true;if(!water(a,x))return false;const i=Math.floor((a[0]+x[0])/1680),j=streetRow((a[1]+x[1])/2);return !g.bridgeDeck(i,j,a,x);})||r.distanceM>limit||Math.abs(routeMetres(r.points)-r.distanceM)>1e-6)return null;
  results.push(r);
 }
 if(walkBoth({...g,walk:(p,q)=>same(p,a)&&same(q,b)?results[0]:same(p,b)&&same(q,a)?results[1]:null},a,b,limit)===null)return null;
 return {forward:results[0],return:results[1]};
}
function passageProof(ctx,shard,view,ground,p,water){
 const compiled=compilePassage(p);ck(same(compiled,p),'changed exact original passage record');
 // Native distance includes both 6m vertical trips; horizontal alone is
 // not the original owner metric. Do not spuriously reject it as mismatch.
 const horizontal=routeMetres(p.path);ck(p.distanceM===horizontal+2*p.depthM,'wrong original vertical distance');
 const a=p.ends[0],b=p.ends[1],available=ctx.available(a.shaft,b.shaft),sourceWaterContact=!!water(a.shaft,b.shaft),approaches=[];
 const home=view.locate(p.from),store=view.locate(p.to);
 for(const [i,e] of p.ends.entries()){
  const door=i?store:home,lot=view.locate(e.plotId),block=lot&&view.at(...lot.point),gate=block?.stations?.find(x=>x.id===e.id);
  const exactLift=!!(gate&&same(gate,e)&&ground.clear(e.point)&&!ground.clear(e.shaft));
  const ownerDoor=door?.settlementId===p.settlement,walk=exactLift&&ownerDoor?passageWalk(ground,door.point,e.point,water):null;
  approaches.push({door:door?.id??null,point:door?.point??null,gate:e.id,exactLift,walk});
 }
 let totalForwardM=null,totalReturnM=null;
 if(approaches.every(x=>x.walk)){
  totalForwardM=p.distanceM+approaches[0].walk.forward.distanceM+approaches[1].walk.return.distanceM;
  totalReturnM=p.distanceM+approaches[1].walk.forward.distanceM+approaches[0].walk.return.distanceM;
 }
 // Reserve all original passage records in original order, even if a new
 // building makes one unsafe. A failed proposal must not free its old shaft.
 ctx.reserve(p);
 return {horizontalM:horizontal,verticalM:2*p.depthM,originalDistanceM:p.distanceM,available,sourceWaterContact,approaches,totalForwardM,totalReturnM,
  staticTwoWayClear:available&&!sourceWaterContact&&totalForwardM!==null&&totalForwardM<=800&&totalReturnM<=800,originalPassageOwnerRequired:true,actualTraversal:null};
}
function undergroundDistrict(old,next,impact,boundary,water){
 ck(same(old.metro,next.metro)&&same(old.passages,next.passages),'original underground source changed');
 const refs=impact.routeImpact.beforeRefs,marked=(section,group,i)=>refs.some(x=>x.section===section&&x.group===group&&(x.index===null||x.index===i));
 const ov=openDistrict(old),nv=openDistrict(next),og=streetGround(ov),ng=streetGround(nv),yardRows=[],lineRows=[],passageRows=[];
 const oldYards=old.metro?.yards??[],lines=new Map((old.metro?.lines??[]).map(l=>[l.id,l]));
 if(oldYards.some((_,i)=>marked('metro','yards',i))||[...lines.values()].some((_,i)=>marked('metro','lines',i))){
  const os=yardSite(old,{boundary,water}),ns=yardSite(next,{boundary,water});
  for(const [i,y] of oldYards.entries()){
   const g=railYardGeometry(y,lines),a=yardReservation(os,ov,g,lines),b=yardReservation(ns,nv,g,lines);
   if(marked('metro','yards',i))yardRows.push({id:y.id,originalYardDigest:hash(y),originalPublicCivilGeometryDigest:hash(g),old:a,candidate:b,geometryNewlyBlocked:a.foundationAndReservedGeometryClear&&!b.foundationAndReservedGeometryClear,accessNewlyBlocked:a.staticPublicAccessProved&&!b.staticPublicAccessProved,actualOperations:null});
  }
  const oldCover=railCover(old),newCover=railCover(next);
  for(const [i,l] of [...lines.values()].entries())if(marked('metro','lines',i)){
   const paths=[l.track,l.returnTrack??[]],a=oldCover(paths),b=newCover(paths),oldGates=[],newGates=[];
   for(const s of l.stations)for(const g of [s,...s.exits??[]]){oldGates.push(scopeGate(ov,os,l,g));newGates.push(scopeGate(nv,ns,l,g));}
   lineRows.push({id:l.id,originalLineDigest:hash(l),depthM:l.depthM,oldRequiredCoverM:a,candidateRequiredCoverM:b,oldCoverClear:l.depthM>=a,candidateCoverClear:l.depthM>=b,newlyCoverBlocked:l.depthM>=a&&l.depthM<b,oldGates,newGates,newlyGateBlocked:oldGates.some((e,i)=>e.staticAccess===true&&newGates[i].staticAccess!==true),unchangedOriginalTrackAndSchedule:true,actualOperations:null});
  }
 }
 if((old.passages??[]).some((_,i)=>marked('passages','records',i))){
  const oc=passageSites(old,{boundary}),nc=passageSites(next,{boundary});
  for(const [i,p] of old.passages.entries()){
   const a=passageProof(oc,old,ov,og,p,water),b=passageProof(nc,next,nv,ng,p,water);
   if(marked('passages','records',i))passageRows.push({id:p.id,originalPassageDigest:hash(p),old:a,candidate:b,originalDoorCoordinatesUnchanged:same(a.approaches.map(x=>x.point),b.approaches.map(x=>x.point)),newlyBlocked:a.staticTwoWayClear&&!b.staticTwoWayClear,actualFormalPassage:null});
  }
 }
 return {...authority,district:old.district,yardRows,lineRows,passageRows,counts:{yards:yardRows.length,yardGeometryClear:yardRows.filter(x=>x.candidate.foundationAndReservedGeometryClear).length,yardGateStaticClear:yardRows.filter(x=>x.candidate.staticPublicAccessProved).length,yardGeometryNewlyBlocked:yardRows.filter(x=>x.geometryNewlyBlocked).length,yardAccessNewlyBlocked:yardRows.filter(x=>x.accessNewlyBlocked).length,yardProtectedOwnerRequired:yardRows.filter(x=>x.candidate.protectedOwnerRequired).length,lines:lineRows.length,lineCoverClear:lineRows.filter(x=>x.candidateCoverClear).length,lineCoverNewlyBlocked:lineRows.filter(x=>x.newlyCoverBlocked).length,lineNewlyGateBlocked:lineRows.filter(x=>x.newlyGateBlocked).length,passages:passageRows.length,passageStaticTwoWayClear:passageRows.filter(x=>x.candidate.staticTwoWayClear).length,passageNewlyBlocked:passageRows.filter(x=>x.newlyBlocked).length},completeRailOwnerProof:false};
}
export function reviewExactUndergroundSourceReservations({parentRoot,priorDraftRoot,supplementRoot=null,onDistrict=null}={}){
 ck(national&&metre===24&&parentRoot&&priorDraftRoot&&(onDistrict===null||typeof onDistrict==='function'),'exact national source required');
 const parent=readArtifact(parentRoot,routeParentPin),m=parent.manifest,prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3),inv=supplementRoot?exact(join(supplementRoot,'draft-inventory.json'),SUP):prior;
 const {base}=nationalIndex(),hydro=JSON.parse(readFileSync(new URL('../../../design/world/hydrology.json',import.meta.url))),water=hydrography();
 ck(base.sourceRevision===m.sourceRevision&&base.manifestDigest===m.sourceManifestDigest&&base.sourceGeometryVersion===m.sourceGeometryVersion&&hash(hydro)===m.waterDigest&&base.shards.every(x=>m.districts.find(a=>a.id===x.districtId)?.adminDigest===x.digest),'original administrative/water source differs');
 const boundaries=new Map(base.shards.map(x=>[x.districtId,x.payload.boundary])),districts=[],totals={};
 for(const row of inv.rows){
  const r=m.districts.find(x=>x.id===row.district),p=prior.rows.find(x=>x.district===row.district);ck(r&&p&&r.digest===row.originalDigest&&(!supplementRoot||p.unsignedCandidateDigest===row.priorCandidateDigest),'unverified prior source');
  if(row.unsignedCandidateDigest===row.originalDigest||supplementRoot&&row.source==='exact inherited V3')continue;
  const root=supplementRoot??priorDraftRoot,wpath=supplementRoot?'new-reviews':'reviews',old=parent.district(row.district),next=exact(join(root,'changed-districts',row.district+'.json'),row.unsignedCandidateDigest),w=exact(join(root,wpath,row.district+'.json'),row.reviewDigest),impact=w.review;
  ck(impact?.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.previousDigest===r.digest&&impact.candidateDigest===row.unsignedCandidateDigest,'wrong signed underground footprint source');
  const d=undergroundDistrict(old,next,impact,boundaries.get(row.district),water);
  const summary={district:d.district,receiptDigest:hash(d),counts:d.counts};districts.push(summary);
  for(const [k,v] of Object.entries(d.counts))totals[k]=(totals[k]??0)+v;
  if(onDistrict)onDistrict(structuredClone(d),Object.freeze({...summary,counts:Object.freeze({...d.counts})}));
 }
 ck(districts.length===(supplementRoot?27:287),'incomplete exact underground source');
 if(!supplementRoot)ck(totals.yards===5350&&totals.lines===68&&totals.passages===23,'prior signed unresolved references differ');
 else ck(totals.yards===382&&totals.lines===34&&totals.passages===0,'supplemental signed unresolved references differ');
 return {...authority,scope:'unchanged-signed-rail-yard-line-passage-civil-source-review',parentPin:routeParentPin,inputInventory:supplementRoot?SUP:routeJointProofV3.inventorySha256,changedDistricts:districts.length,counts:totals,districts,completeRailOwnerProof:false,completeNationwideRouteProof:false};
}

// Exact targeted footprint localization for the two candidate-only cover
// regressions. Original railCover is authoritative for this conservative
// design gate; identify the actual changed building through the same 3m
// surveyed footprint and 450m subdivided segment queries. No track changes.
export function localizeActualRailCoverBlockers({parentRoot,priorDraftRoot,supplementRoot}){
 ck(national&&metre===24,'exact national source required');
 const parent=readArtifact(parentRoot,routeParentPin),prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3),sup=exact(join(supplementRoot,'draft-inventory.json'),SUP);
 const targets=[{district:'YD-XL-03-D02',line:'xlr-through-4e85cc74efd285aa5217',root:priorDraftRoot,inv:prior,reviewDir:'reviews'},{district:'YD-FY-01-D01',line:'xlr-local-xlb-yd-fy-01-main-0001-njx',root:supplementRoot,inv:sup,reviewDir:'new-reviews'}],rows=[];
 for(const t of targets){
  const row=t.inv.rows.find(x=>x.district===t.district),r=parent.manifest.districts.find(x=>x.id===t.district),old=parent.district(t.district),next=exact(join(t.root,'changed-districts',t.district+'.json'),row.unsignedCandidateDigest),w=exact(join(t.root,t.reviewDir,t.district+'.json'),row.reviewDigest),impact=w.review;
  ck(r.digest===row.originalDigest&&impact.previousDigest===r.digest&&impact.candidateDigest===row.unsignedCandidateDigest&&same(old.metro,next.metro),'original running rail differs');
  const ov=openDistrict(old),nv=openDistrict(next),l=old.metro.lines.find(x=>x.id===t.line),paths=[l.track,l.returnTrack??[]],before=railCover(old)(paths),after=railCover(next)(paths);
  ck(before<=l.depthM&&after>l.depthM,'no exact actual candidate cover regression');
  const loc=new Map(),offsets=new Map(),offenders=new Map();
  for(const c of impact.changed){
   const p=old.places.find(x=>x.id===c.placeId),q=next.places.find(x=>x.id===c.placeId),off=offsets.get(p.id)??0,a=p.blocks[c.blockIndex],count=c.afterBlockDigests?.length??1,parts=q.blocks.slice(c.blockIndex+off,c.blockIndex+off+count);
   offsets.set(p.id,off+count-1);
   const b=readBlock(old,p,a),measured=parts.flatMap(x=>readBlock(next,q,x).lots);
   ck(same(b.lots.map(x=>x.id),measured.map(x=>x.id)),'changed original block identities differ');
   if(c.newSerialRanges)ck(same(c.newSerialRanges,parts.map(x=>{const p=readBlock(next,q,x);return [p.first,p.end]})),'changed original serial ranges differ');
   for(const l of b.lots)loc.set(l.id,{blockKey:p.id+':'+a[7]+':'+a[0]+','+a[1],oldGrid:a.slice(0,5),newParts:parts.map(x=>x.slice(0,5))});
  }
  for(const points of paths)for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],radius=3*metre,dx=b[0]-a[0],dy=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dy)/(450*metre));
   for(let j=0;j<n;j++){const x=a[0]+dx*j/n,y=a[1]+dy*j/n,box=[Math.min(x,x+dx/n)-radius,Math.min(y,y+dy/n)-radius,Math.abs(dx/n)+2*radius,Math.abs(dy/n)+2*radius];
    for(const block of nv.around(box))for(const lot of block.lots){
     const requiredM=foundationM(lot.spec.levels)+6;if(requiredM<=l.depthM||!clip(lot.rect,a,b,radius))continue;
     const oldLot=ov.locate(lot.id),locate=loc.get(lot.id);ck(oldLot&&locate,'new foundation intrusion lacks exact old lot/changed-block source');
     offenders.set(lot.id,{id:lot.id,type:lot.spec.type,levels:lot.spec.levels,requiredM,actualDepth:l.depthM,oldRect:oldLot.rect,candidateRect:lot.rect,oldPoint:oldLot.point,newPoint:lot.point,...locate,exampleTrack:[a,b]});
    }
   }
  }
  ck(offenders.size>0&&Math.max(...[...offenders.values()].map(x=>x.requiredM))===after,'no exact measured maximum-cover offending footprint');
  rows.push({district:t.district,line:t.line,depthM:l.depthM,oldCover:before,newCover:after,offenders:[...offenders.values()],originalRunningTrackUnchanged:true,signingBlocked:true});
 }
 ck(rows.length===2&&rows.every(x=>x.offenders.length===1),'actual blocker roster differs');
 return {...authority,rows,digest:hash(rows),actualGeotechnicalPileEvidence:null};
}
