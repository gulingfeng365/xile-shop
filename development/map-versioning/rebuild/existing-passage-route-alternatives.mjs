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
