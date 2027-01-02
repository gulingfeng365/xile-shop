// Existing verified public pedestrian passage alternatives, source only.
// Calls native planFootway only; no metro train projection, service queue,
// gameplay runtime, settlement mutation, route authority or signature.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {national,metre,streetRow} from '../../../site/city2d-grid.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {compilePassage} from '../../../site/city2d-rebuild-passage.js';
import {planFootway} from '../../../site/city2d-rebuild-itinerary.js';
import {passageSites} from './passage-plan.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {hydrography} from './settlement-audit.mjs';
import {routeParentPin,routeJointProofV3,verifyExactRouteInventory} from './joint-reblock-route-receipts.mjs';
const SUP='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e';
const authority={sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,actualPassageAuthority:null,actualTravel:null};
const ck=(a,m)=>{if(!a)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex');
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>=0&&r[3]>=0;
const near=(p,r)=>pt(p)&&Math.hypot(Math.max(r[0]-p[0],0,p[0]-r[0]-r[2]),Math.max(r[1]-p[1],0,p[1]-r[1]-r[3]))<=800*metre;
function exact(p,h){const b=readFileSync(p);ck(sha(b)===h,'unverified original source '+p);return JSON.parse(b);}
function extents(old,next,impact){
 const ids=new Set(),rows=[],offsets=new Map();
 for(const c of impact.changed){const p=old.places.find(x=>x.id===c.placeId),q=next.places.find(x=>x.id===c.placeId),r=p.blocks[c.blockIndex],v=readBlock(old,p,r),off=offsets.get(p.id)??0,count=c.afterBlockDigests?.length??1,parts=q.blocks.slice(c.blockIndex+off,c.blockIndex+off+count),bs=parts.map(x=>readBlock(next,q,x));offsets.set(p.id,off+count-1);ck(same(v.lots.map(l=>l.id),bs.flatMap(b=>b.lots.map(l=>l.id))),'native split original IDs differ');rows.push(v.envelope,...bs.map(b=>b.envelope));for(const l of v.lots)ids.add(l.id);}
 for(const c of impact.changes){ids.add(c.id);if(rect(c.before?.bounds))rows.push(c.before.bounds);if(rect(c.after?.bounds))rows.push(c.after.bounds);}
 return {ids,rows};
}
function safeWalk(ground,water,p){
 if(!p?.points?.length||!p.points.every(pt)||!Number.isFinite(p.distanceM)||Math.abs(routeMetres(p.points)-p.distanceM)>1e-6||p.distanceM>800)return false;
 for(let k=1;k<p.points.length;k++){
  const a=p.points[k-1],b=p.points[k];
  if(!ground.clear(a,b)||!ground.clear(b,a))return false;
  if(water(a,b)){
   const i=Math.floor((a[0]+b[0])/1680),j=streetRow((a[1]+b[1])/2);
   if(!ground.bridgeDeck(i,j,a,b))return false; // only actual certified public deck
  }
 }
 return ground.clear(p.points[0]);
}
function nativeDirect(g,water,a,b){
 for(const [x,y] of [[a,b],[b,a]]){const q=g.walk(x.point,y.point,{limit:6000});if(!q||!same(q.points[0],x.point)||!same(q.points.at(-1),y.point)||!safeWalk(g,water,q))return false;}
 return true;
}
function sourcePassages(shard,boundary,water){
 const ctx=passageSites(shard,{boundary}),v=ctx.view,g=ctx.ground,out=[],rejected=[];
 for(const q of shard.passages??[]){
  ck(same(compilePassage(q),q),'original passage metric differs');
  const [a,b]=q.ends,available=ctx.available(a.shaft,b.shaft),waterClear=!water(a.shaft,b.shaft),gates=q.ends.every(e=>{const block=v.at(...e.point),s=block?.stations?.find(s=>s.id===e.id);return s&&same(s,e)&&g.clear(e.point)&&!g.clear(e.shaft);});
  // Original reservation order is retained even when candidate footprint
  // makes a particular source tube unsafe. We do not erase old barriers.
  ctx.reserve(q);
  if(available&&waterClear&&gates)out.push(q);else rejected.push({id:q.id,available,waterClear,gates:!!gates});
 }
 return {rows:out,rejected};
}
function verifiedFoot(p,from,to,ground,verified,water){
 if(!p||p.mode!=='walk'||p.entry!==null||p.rideM!==0||p.distanceM>800||!p.legs.length||!same(p.from,from)||!same(p.to,to)||!same(p.pin,routeParentPin))return false;
 if(!same(p.legs[0].points[0],from.point)||!same(p.legs.at(-1).points.at(-1),to.point))return false;
 let sum=0;for(const [i,l] of p.legs.entries()){
  if(i&&!same(p.legs[i-1].points.at(-1),l.points[0]))return false;
  if(l.kind==='walk'){if(!safeWalk(ground,water,l))return false;sum+=l.distanceM;continue}
  if(l.kind!=='passage')return false;
  const q=verified.find(x=>x.id===l.lineId);if(!q)return false;
  const side=q.ends.findIndex(x=>x.id===l.stationId);if(side<0||l.exitId!==q.ends[side].id||l.from!==q.ends[side].id||l.to!==q.ends[1-side].id||!same(l.points,side?q.path.toReversed():q.path)||l.liftM!==2*q.depthM||l.distanceM!==q.distanceM||l.durationMs!==q.durationMs)return false;
  sum+=l.distanceM;
 }
 return Math.abs(p.distanceM-sum)<=1e-6;
}
function alternatives(old,next,impact,boundary,water){
 ck(same(old.passages,next.passages)&&same(old.footways,next.footways)&&same(old.shopping,next.shopping),'original public route record changed');
 const v=openDistrict(next),g=streetGround(v),scope=extents(old,next,impact),refs=impact.routeImpact.beforeRefs;
 const marked=(section,group,i)=>refs.some(x=>x.section===section&&x.group===group&&(x.index===null||x.index===i));
 const affected=(a,b)=>scope.ids.has(a)||scope.ids.has(b)||scope.rows.some(r=>near(v.locate(a)?.point,r)&&near(v.locate(b)?.point,r));
 const transfers=(next.footways?.transfers??[]).map((q,i)=>({q,i})).filter(({q,i})=>marked('footways','transfers',i)||affected(q.from,q.to));
 const shopping=(next.shopping?.walks??[]).map((q,i)=>({q,i})).filter(({q,i})=>marked('shopping','walks',i)||affected(q[0],q[1]));
 if(!transfers.length&&!shopping.length)return {district:next.district,transferRows:[],shoppingRows:[],nativePassageSourceChecked:0,blockedPassages:[]};
 const verified=sourcePassages(next,boundary,water),ground={...g,passages:verified.rows},transferRows=[],shoppingRows=[];
 function pair(a,b,skipDirect=false){
  const x=v.locate(a),y=v.locate(b);if(!x||!y)return {originalDirect:false,pureFootway:null};
  const from={id:x.id,point:x.point},to={id:y.id,point:y.point},originalDirect=nativeDirect(g,water,x,y);
  if(skipDirect&&originalDirect)return {originalDirect,pureFootway:null};
  const f=planFootway({pin:routeParentPin,from,to,ground,walkLimitM:800}),r=planFootway({pin:routeParentPin,from:to,to:from,ground,walkLimitM:800});
  if(!verifiedFoot(f,from,to,g,verified.rows,water)||!verifiedFoot(r,to,from,g,verified.rows,water))return {originalDirect,pureFootway:null};
  const tubes=[...new Set([...f.legs,...r.legs].filter(l=>l.kind==='passage').map(l=>l.lineId))].sort();
  return {originalDirect,pureFootway:{forward:f,return:r,usesExistingPassages:tubes,actualTravel:null}};
 }
 for(const {q,i} of transfers){
  const p=pair(q.from,q.to),a=v.locate(q.from),b=v.locate(q.to);
  transferRows.push({slot:i,originalRecordDigest:hash(q),original:q,exactCoordinatesUnchanged:!!a&&!!b&&same(q.start,a.point)&&same(q.end,b.point),candidateCurrentDoor:[a?.point??null,b?.point??null],...p,originalTransferReasonPreserved:true,originalTransferOwnerRequired:true});
 }
 for(const {q,i} of shopping){
  const [a,b]=q,p=pair(a,b,true);
  if(p.originalDirect)continue;
  shoppingRows.push({slot:i,originalRecordDigest:hash(q),originalPair:q,originalDirect:false,pureFootway:p.pureFootway,sourceOnly:true,originalShoppingOwnerRequired:true,preservesOriginalHouseAndShop:true});
 }
 return {district:next.district,transferRows,shoppingRows,nativePassageSourceChecked:verified.rows.length,blockedPassages:verified.rejected};
}
export function reviewExactOriginalPassageAlternatives({parentRoot,priorDraftRoot,supplementRoot=null,onDistrict=null}={}){
 ck(national&&metre===24&&parentRoot&&priorDraftRoot&&(onDistrict===null||typeof onDistrict==='function'),'exact national source required');
 const parent=readArtifact(parentRoot,routeParentPin),m=parent.manifest,prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3),inv=supplementRoot?exact(join(supplementRoot,'draft-inventory.json'),SUP):prior,{base}=nationalIndex(),hydro=JSON.parse(readFileSync(new URL('../../../design/world/hydrology.json',import.meta.url))),water=hydrography();
 ck(base.sourceRevision===m.sourceRevision&&base.manifestDigest===m.sourceManifestDigest&&hash(hydro)===m.waterDigest&&base.shards.every(x=>m.districts.find(a=>a.id===x.districtId)?.adminDigest===x.digest),'original administration/water differs');
 const boundaries=new Map(base.shards.map(x=>[x.districtId,x.payload.boundary])),districts=[],totals={transfers:0,transferOriginalDirect:0,transferPureFootway:0,transferWithPassage:0,shoppingFailedDirect:0,shoppingPureFootway:0,shoppingWithPassage:0,nativePassageSourceChecked:0,nativePassagesBlocked:0};
 for(const row of inv.rows){
  const r=m.districts.find(x=>x.id===row.district),p=prior.rows.find(x=>x.district===row.district);ck(r&&p&&r.digest===row.originalDigest&&(!supplementRoot||p.unsignedCandidateDigest===row.priorCandidateDigest),'wrong exact prior row');
  if(row.unsignedCandidateDigest===row.originalDigest||supplementRoot&&row.source==='exact inherited V3')continue;
  const root=supplementRoot??priorDraftRoot,rd=supplementRoot?'new-reviews':'reviews',old=parent.district(row.district),next=exact(join(root,'changed-districts',row.district+'.json'),row.unsignedCandidateDigest),w=exact(join(root,rd,row.district+'.json'),row.reviewDigest),impact=w.review;
  ck(impact?.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.previousDigest===r.digest&&impact.candidateDigest===row.unsignedCandidateDigest,'wrong exact route review');
  const x=alternatives(old,next,impact,boundaries.get(row.district),water);
  totals.transfers+=x.transferRows.length;totals.transferOriginalDirect+=x.transferRows.filter(x=>x.originalDirect).length;totals.transferPureFootway+=x.transferRows.filter(x=>x.pureFootway).length;totals.transferWithPassage+=x.transferRows.filter(x=>x.pureFootway?.usesExistingPassages.length).length;
  totals.shoppingFailedDirect+=x.shoppingRows.length;totals.shoppingPureFootway+=x.shoppingRows.filter(x=>x.pureFootway).length;totals.shoppingWithPassage+=x.shoppingRows.filter(x=>x.pureFootway?.usesExistingPassages.length).length;totals.nativePassageSourceChecked+=x.nativePassageSourceChecked;totals.nativePassagesBlocked+=x.blockedPassages.length;
  const summary={district:x.district,receiptDigest:hash(x),transfers:x.transferRows.length,shoppingFailedDirect:x.shoppingRows.length};districts.push(summary);
  if(onDistrict)onDistrict(structuredClone(x),Object.freeze(summary));
 }
 ck(districts.length===(supplementRoot?27:287),'incomplete original route source');
 return {...authority,scope:'original-same-door-public-underpass-source-alternatives',parentPin:routeParentPin,inputInventory:supplementRoot?SUP:routeJointProofV3.inventorySha256,counts:totals,districts,completeNationwideRouteProof:false};
}

// Original metro shopping admissions remain untouched. Exact gate access and no-fare pedestrian proposals only.
import {cityEntrance} from '../../../site/city2d-rebuild-metro-city.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
function metroRows(old,next,impact,boundary,water){
 ck(same(old.metro,next.metro)&&same(old.shopping,next.shopping),'original route owner differs');
 const v=openDistrict(next),g=streetGround(v),scope=extents(old,next,impact),refs=impact.routeImpact.beforeRefs;
 const marked=(section,group,i)=>refs.some(x=>x.section===section&&x.group===group&&(x.index===null||x.index===i));
 const nearBoth=(a,b)=>pt(a)&&pt(b)&&scope.rows.some(r=>near(a,r)&&near(b,r));
 const lineBy=new Map((next.metro?.lines??[]).map(x=>[x.id,x])),slots=new Map(),byLine=new Map(),cache=new Map();
 for(const [home,slot] of next.shopping?.doors??[]){if(!slots.has(slot))slots.set(slot,[]);slots.get(slot).push(home)}
 for(const line of lineBy.values()){const m=new Map();for(const s of line.stations)for(const e of [s,...s.exits??[]]){ck(!m.has(e.id),'ambiguous original gate');m.set(e.id,{s,e})}byLine.set(line.id,m)}
 function gate(door,id,line){const k=door+'\0'+id+'\0'+line?.id;if(cache.has(k))return cache.get(k);
  const l=v.locate(door),q=byLine.get(line?.id)?.get(id);let z=null;
  if(l&&q){const {s,e}=q,lot=e.plotId&&v.locate(e.plotId),city=!!(e===s&&e.hub&&cityEntrance(v,line.id,e.id));
   if(lot&&lot.district===l.district&&!(line.id.startsWith('xlt-')&&e.id.endsWith('-station'))&&(city||v.at(...lot.point)?.stations?.some(x=>x.id===e.id&&same(x.point,e.point)))&&Number.isFinite(e.depthM)&&Array.isArray(e.access)&&e.access.length>=2&&e.access.every(pt)&&same(e.access[0],e.point)){
    const cap=800-e.depthM-Math.max(routeMetres(e.access),e.returnAccess?routeMetres(e.returnAccess):0);
    let direct=false;
    if(cap>0)direct=[ [l.point,e.point],[e.point,l.point] ].every(([a,b])=>{const w=g.walk(a,b,{limit:6000});return w&&same(w.points[0],a)&&same(w.points.at(-1),b)&&w.distanceM<=cap&&safeWalk(g,water,w)});
    z={line:line.id,station:s.id,entry:e.id,door,lot:l,point:e.point,cap,direct};
   }
  }
  cache.set(k,z);return z;
 }
 let verified=null;function passagePair(a,b,cap=800){
  if(!a||!b||cap<=0||Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])/metre>cap)return null;
  if(!verified)verified=sourcePassages(next,boundary,water);const ground={...g,passages:verified.rows},f=planFootway({pin:routeParentPin,from:a,to:b,ground,walkLimitM:cap}),r=planFootway({pin:routeParentPin,from:b,to:a,ground,walkLimitM:cap});
  if(!verifiedFoot(f,a,b,g,verified.rows,water)||!verifiedFoot(r,b,a,g,verified.rows,water)||f.distanceM>cap||r.distanceM>cap)return null;
  const uses=[...new Set([...f.legs,...r.legs].filter(l=>l.kind==='passage').map(l=>l.lineId))].sort();return {forwardM:f.distanceM,returnM:r.distanceM,uses,forwardDigest:hash(f),returnDigest:hash(r)};
 }
 const failed=[],counts={checked:0,failed:0,invalidOriginalGate:0,invalidOriginalSchedule:0,existingExactGatePassage:0,wholeSameShopPurePassage:0,both:0};
 for(const [i,q] of (next.shopping?.routes??[]).entries()){
  const [lineId,entry,exit,shop]=q,line=lineBy.get(lineId),a=byLine.get(lineId)?.get(entry),b=byLine.get(lineId)?.get(exit),retail=v.locate(shop),targetAffected=marked('shopping','routes',i)||scope.ids.has(shop)||nearBoth(retail?.point,b?.e.point),assignments=(slots.get(i)??[]).filter(home=>targetAffected||scope.ids.has(home)||nearBoth(v.locate(home)?.point,a?.e.point));
  if(!assignments.length)continue;
  const target=gate(shop,exit,line);let service=false;if(a&&b&&a.s.id!==b.s.id){try{const l=compileMetroLine(line);service=!!nextMetroDeparture(l,a.s.id,b.s.id,0)&&!!nextMetroDeparture(l,b.s.id,a.s.id,0)}catch{}}
  for(const home of assignments){
   counts.checked++;const from=gate(home,entry,line);if(from?.direct&&target?.direct&&service)continue;counts.failed++;
   if(!from||!target)counts.invalidOriginalGate++;if(!service)counts.invalidOriginalSchedule++;
   let f=null,r=null,originalGateAlternative=false;
   if(from&&target&&service){
    if(!from.direct)f=passagePair({id:home,point:from.lot.point},{id:entry,point:from.point},from.cap);
    if(!target.direct)r=passagePair({id:shop,point:target.lot.point},{id:exit,point:target.point},target.cap);
    originalGateAlternative=!!(from.direct||f)&&(target.direct||!!r)&&!!(f?.uses.length||r?.uses.length);
   }
   const x=v.locate(home),y=v.locate(shop),p=x&&y?passagePair({id:home,point:x.point},{id:shop,point:y.point}):null,whole=!!p?.uses.length;
   if(originalGateAlternative)counts.existingExactGatePassage++;if(whole)counts.wholeSameShopPurePassage++;if(whole&&originalGateAlternative)counts.both++;
   failed.push({home,shop,slot:i,original:q,originalRecordDigest:hash([home,i]),originalGateValid:!!from&&!!target,entryValid:!!from,exitValid:!!target,entryDirect:!!from?.direct,exitDirect:!!target?.direct,originalSchedule:service,originalGateAlternative,gateAccess:originalGateAlternative?{from:f,to:r}:null,wholeSameShopPurePassage:whole?p:null});
  }
 }
 return {district:next.district,counts,failed};
}
export function reviewExactOriginalShoppingGatePassageAlternatives({parentRoot,priorDraftRoot,supplementRoot=null}){
 const parent=readArtifact(parentRoot,routeParentPin),m=parent.manifest,prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3),inv=supplementRoot?exact(join(supplementRoot,'draft-inventory.json'),SUP):prior,{base}=nationalIndex(),hydro=JSON.parse(readFileSync(new URL('../../../design/world/hydrology.json',import.meta.url))),water=hydrography();
 ck(base.sourceRevision===m.sourceRevision&&base.manifestDigest===m.sourceManifestDigest&&hash(hydro)===m.waterDigest&&base.shards.every(x=>m.districts.find(a=>a.id===x.districtId)?.adminDigest===x.digest),'original administration/water differs');
 const boundaries=new Map(base.shards.map(x=>[x.districtId,x.payload.boundary])),districts=[],totals={},rows=[],failureGroups={};
 for(const row of inv.rows){
  const r=m.districts.find(x=>x.id===row.district),p=prior.rows.find(x=>x.district===row.district);ck(r&&p&&r.digest===row.originalDigest&&(!supplementRoot||p.unsignedCandidateDigest===row.priorCandidateDigest),'wrong exact prior row');
  if(row.unsignedCandidateDigest===row.originalDigest||supplementRoot&&row.source==='exact inherited V3')continue;
  const root=supplementRoot??priorDraftRoot,rd=supplementRoot?'new-reviews':'reviews',old=parent.district(row.district),next=exact(join(root,'changed-districts',row.district+'.json'),row.unsignedCandidateDigest),w=exact(join(root,rd,row.district+'.json'),row.reviewDigest),impact=w.review;
  ck(impact?.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.previousDigest===r.digest&&impact.candidateDigest===row.unsignedCandidateDigest,'wrong exact route review');
  const x=metroRows(old,next,impact,boundaries.get(row.district),water);for(const [k,v] of Object.entries(x.counts))totals[k]=(totals[k]??0)+v;
  districts.push({district:x.district,digest:hash(x),counts:x.counts});
  for(const q of x.failed){const k=JSON.stringify([x.district,q.original[0],q.original[1],q.original[2],q.original[3],q.entryValid,q.exitValid,q.entryDirect,q.exitDirect]);failureGroups[k]=(failureGroups[k]??0)+1;if(q.originalGateAlternative||q.wholeSameShopPurePassage)rows.push({district:x.district,...q});}
 }
 ck(districts.length===(supplementRoot?27:287),'incomplete original route source');return {scope:'original-shopping-gate-passage-alternatives',authority,totals,districts,rows,failureGroups};
}
