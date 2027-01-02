// Current #1651 public geometry only: recoverable route evidence for an
// UNSIGNED reblock candidate. No save, tickets, occupancy, world simulation,
// new route/door IDs, map signature or production write. Existing route
// owners must review the emitted exact amendments and unresolved items.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual as same} from 'node:util';
import {createHash} from 'node:crypto';
import {national,metre,pixelsPerKm,streetRow} from '../../../site/city2d-grid.js';
import {mapFormat,routeMetres,requirePin} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {stops,lines as originalTransitLines} from '../../../site/city2d-transit.js';
import {routes as trunkRoads} from '../../../site/city2d-nation-data.js';
import {readCityBusSourceSpecs} from '../xl-map-02-b-transit-transfer.mjs';
import {touches} from './land.mjs';
import {auditRailClearance} from './rail-link-check.mjs';
import {nationalIndex} from './build.mjs';
import {hydrography} from './settlement-audit.mjs';
import {walkBoth} from './regional.mjs';
import {readArtifact,encode,hash} from './artifact.mjs';
import {reviewExistingReblockDistrict,reviewExistingAllocationSplitDistrict,measuredExistingBlockDigest} from './existing-reblock-impact.mjs';

export const routeParentPin=Object.freeze({...mapFormat,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
export const routeJointProof=Object.freeze({inventorySha256:'348fa7e79f17dfb566f925eb94672dd5650e56eeb33f171b414ca17a9f0a31f3',rawBytes:12123676,rawSha256:'d0cc9ae0a0df2d2047de4eeb1f0208aeb7422ea2f74bb6b5b12e70db9aa04c1c',institutionSha:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',schoolSha:'d162d0345f7f4d789c6c8325ae8bc1049c80b98eb67b00fb25dd48068de66c82'});
export const routeJointProofV3=Object.freeze({inventorySha256:'f5f2c8a1e5db01661b1a7594c65fc58544123ac57373d9fe1217d5cd92f0c14c',rawBytes:12541571,rawSha256:'b83ccc17674e84569350aa2127875e5e1f8db0faa0ea613dcf0a7e0e885bb035',institutionSha:routeJointProof.institutionSha,schoolSha:'bdff4923a9834629a2082cf6b00be4ccff8e206ff56baa6fd630227026021b75',secondaryExits:779});
const check=(ok,m)=>{if(!ok)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex');
const point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const rect=x=>Array.isArray(x)&&x.length===4&&x.every(Number.isFinite)&&x[2]>=0&&x[3]>=0;
const parse=(bytes,label)=>{check(Buffer.isBuffer(bytes)||bytes instanceof Uint8Array,label+' bytes required');const b=Buffer.from(bytes),v=JSON.parse(b.toString('utf8'));check(encode(v).equals(b),label+' not canonical signed/draft bytes');return v;};
const idOf=x=>typeof x==='string'&&x.length>0?x:null;
const geometryRef=(side)=>side?.bounds;
const hit=(a,b,r)=>point(a)&&point(b)&&rect(r)&&touches(a,b,r[0],r[1],r[0]+r[2],r[1]+r[3]);
const touchesRect=(a,b)=>rect(a)&&rect(b)&&a[0]<=b[0]+b[2]&&b[0]<=a[0]+a[2]&&a[1]<=b[1]+b[3]&&b[1]<=a[1]+a[3];
const samePoint=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const distanceRect=(p,r)=>Math.hypot(Math.max(0,r[0]-p[0],p[0]-r[0]-r[2]),Math.max(0,r[1]-p[1],p[1]-r[1]-r[3]));
const strictPin=p=>same(requirePin(p),routeParentPin);
const accountBoundary=Object.freeze({sourceOnly:true,signedMap:false,authorizesWrite:false,mayActivate:false,actualRouteOwnerProof:null,actualLandRights:null,actualPrivatePositionOrParkingRights:null,actualLiveService:null});
export function verifyExactRouteInventory(raw,pin){
 check((pin===routeJointProof||pin===routeJointProofV3)&&(Buffer.isBuffer(raw)||raw instanceof Uint8Array)&&sha(raw)===pin.inventorySha256,'exact unsigned route inventory bytes mismatch');
 return JSON.parse(Buffer.from(raw).toString('utf8'));
}
export function verifyRouteJointProof(raw){
 if(raw==null)return null;
 const b=Buffer.from(raw),digest=sha(b),pin=[routeJointProof,routeJointProofV3].find(x=>b.length===x.rawBytes&&digest===x.rawSha256);check(pin,'unverified joint geometry report');
 const j=JSON.parse(b.toString('utf8'));check(strictPin(j.pin)&&j.scope==='joint-site-geometry-resolution-source-v1'&&j.originalProofDigests?.institution===pin.institutionSha&&j.originalProofDigests?.school===pin.schoolSha&&j.formalWriteAuthorized===false&&j.mayActivate===false&&(pin!==routeJointProofV3||j.nationalSecondaryExitCount===pin.secondaryExits),'wrong joint geometry report');return j;
}

function exactInstitutionPlans(raw,joint){
 const bytes=Buffer.from(raw??[]);check(sha(bytes)===routeJointProof.institutionSha,'original institutional source report required');
 const j=JSON.parse(bytes.toString('utf8'));check(strictPin(j.pin)&&Array.isArray(j.districts)&&j.districts.length===296&&j.formalWriteAuthorized===false&&j.activationEligible===false,'wrong institutional source');
 const overrides=new Map();
 for(const d of joint.districts){
  check(Array.isArray(d.nodes)&&Array.isArray(d.selected)&&d.unselected?.length===0,'joint unresolved');
  for(const n of d.nodes)if(n.kind==='institution'){
   const v=d.selected.filter(x=>x.id===n.id);
   check(v.length===1&&!overrides.has(n.sourceKey)&&Array.isArray(v[0].option?.proof?.rawBlock),'joint institution selection missing');
   const proof=v[0].option.proof;
   overrides.set(n.sourceKey,{district:d.district,record:proof.rawBlock,locators:proof.localSignedDependencyLocators??[]});
  }
 }
 const byDistrict=new Map();let count=0;
 for(const d of j.districts){
  const list=[];
  for(const p of d.plans){
   if(!Array.isArray(p.candidateBlock))continue;
   const q=overrides.get(p.blockKey);
   if(q)check(q.district===d.district,'joint candidate district differs');
   const candidate=q?q.record.slice(0,5):p.candidateBlock;
   list.push({key:p.blockKey,placeId:p.settlementId,parent:p.parentBlock,candidate,split:q?q.record[5].length:p.candidateRowSplit,expanded:p.expanded,jointLocators:q?.locators??[]});count++;
  }
  byDistrict.set(d.district,list);
 }
 check(count===464&&overrides.size===53&&byDistrict.size===296,'unexpected institution/joint inventory counts');
 return byDistrict;
}
function verifySelectedInstitutionBlocks(old,next,impact,plans,wrapper=null){
 check(plans.length===impact.changed.length,'candidate omits or adds selected institutional blocks');
 for(const p of plans){
  const a=old.places.find(q=>q.id===p.placeId),b=next.places.find(q=>q.id===p.placeId);
  check(a&&b,'original selected place missing');
  const ix=a.blocks.findIndex(q=>same(q.slice(0,5),p.parent)&&p.key===a.id+':'+q[7]+':'+q[0]+','+q[1]);
  check(ix>=0&&impact.changed.some(q=>q.placeId===p.placeId&&q.blockIndex===ix)&&same(b.blocks[ix].slice(0,5),p.candidate)&&b.blocks[ix][5].length===p.split,'candidate not exact selected original/joint block');
  if(wrapper){
   const selected=wrapper.selected?.filter(v=>v.blockKey===p.key);check(selected?.length===1&&same(selected[0].jointSelectedDependencyLocators??[],p.jointLocators),'joint selected source locator mismatch');
   for(const locator of p.jointLocators){
    check(typeof locator==='string','invalid signed locator');const [section,g,index0]=locator.split('/'),group=section==='passages'?'records':g,index=section==='passages'?g:index0;
    const ref=impact.routeImpact.beforeRefs.find(r=>r.section===section&&r.group===group&&(r.index===null||String(r.index)===index));
    check(ref,'joint selected route locator not covered by measured actual impact '+locator);
    const raw=section==='passages'?old.passages:old[section]?.[group],value=ref.index===null?raw:raw?.[ref.index];
    check(value!==undefined&&hash(value)===ref.digest,'original signed dependency digest differs '+locator);
   }
  }
  const native=readBlock(next,b,b.blocks[ix]);
  for(const e of p.expanded??[])check(same(native.lots.find(l=>l.id===e.id)?.spec,e.measuredSpec),'selected institution spec changed');
 }
}

// The original block index is not the candidate array index after a split.
// Every part is tied to the original serial allocation, native measured
// block digest, and the exact row-wise original lot IDs including legacy
// doors. The count/ranges were independently verified by source owner.
function routeBlockPairs(old,next,impact){
 const cursor=new Map(),pairs=new Map();
 for(const c of impact.changed){
  const p=old.places.find(x=>x.id===c.placeId),q=next.places.find(x=>x.id===c.placeId);
  check(p&&q,'unverified changed place');
  const offset=cursor.get(p.id)??{extra:0,last:-1};
  check(c.blockIndex>offset.last,'noncanonical original block order');
  const a=readBlock(old,p,p.blocks[c.blockIndex]),i=c.blockIndex+offset.extra,count=c.afterBlockDigests?.length??1;
  check([1,2].includes(count),'unexpected split part count');
  const records=q.blocks.slice(i,i+count),bs=records.map(r=>readBlock(next,q,r)),lots=bs.flatMap(x=>x.lots);
  check(records.length===count&&a.lots.length===lots.length&&a.lots.every((l,k)=>l.id===lots[k].id&&l.plotId===lots[k].plotId),'changed allocation lot mapping differs');
  if(c.afterBlockDigests){
   check(same(c.originalSerial,[a.first,a.end])&&same(c.newSerialRanges,bs.map(b=>[b.first,b.end]))&&bs[0].first===a.first&&bs.at(-1).end===a.end&&bs.every((b,k)=>!k||bs[k-1].end===b.first),'changed allocation serial proof differs');
   check(measuredExistingBlockDigest(old,p,p.blocks[c.blockIndex])===c.beforeBlockDigest&&same(c.afterBlockDigests,records.map(r=>measuredExistingBlockDigest(next,q,r))),'changed allocation measured part differs');
  }
  cursor.set(p.id,{extra:offset.extra+count-1,last:c.blockIndex});pairs.set(c,{a,bs,lots,records,firstIndex:i});
 }
 return pairs;
}
function blocksImpacted(old,next,impact,pairs=routeBlockPairs(old,next,impact)){
 const extents=[],ids=new Set(),places=new Set(),parking=[];
 for(const c of impact.changed){
  const p=old.places.find(x=>x.id===c.placeId),q=next.places.find(x=>x.id===c.placeId);
  check(p&&q,'unverified changed place');
  places.add(p.id);
  const {a,bs}=pairs.get(c);
  extents.push(a.envelope,...bs.map(b=>b.envelope));
  for(const lot of a.lots)ids.add(lot.id);
 }
 for(const c of impact.changes){
  const a=geometryRef(c.before),b=geometryRef(c.after);
  const covered=v=>extents.some(e=>v[0]>=e[0]&&v[1]>=e[1]&&v[0]+v[2]<=e[0]+e[2]&&v[1]+v[3]<=e[1]+e[3]);
  if(rect(a)&&!covered(a))extents.push(a);if(rect(b)&&!covered(b))extents.push(b);
  if(c.kind==='parking'){
   // A bay stays the original ordinal; this receipt is public geometry,
   // never a current right or an automatic teleport of the old vehicle.
   parking.push({id:c.id,before:c.before??null,after:c.after??null,retainsOriginalOrdinal:!!c.before,actualOccupant:null,automaticRelocation:false});
  }
  ids.add(c.id);
 }
 return {extents,ids,places,parking};
}

// Use the original measured signed graph (no procedural/native world
// simulation or synthetic route). The old external terrain is deliberately
// absent: only the built/certified public graph can earn this narrow receipt.
// Any missing retained/old approach stays blocked for the original owner.
function groundReceipt(ground,from,to,limit=800){
 if(!point(from)||!point(to)||!Number.isFinite(limit)||limit<0||limit>800)return {ok:false,reason:'invalid-original-endpoint-or-budget'};
 if(Math.hypot(to[0]-from[0],to[1]-from[1])/metre>limit)return {ok:false,reason:'minimum-distance-exceeds-original-budget'};
 const result=[];
 for(const [a,b] of [[from,to],[to,from]]){
  let failure=null;
  const r=ground.walk(a,b,{limit:6000,report:f=>{failure=f?.code??null}});
  if(!r||!Array.isArray(r.points)||!r.points.length||!samePoint(r.points[0],a)||!samePoint(r.points.at(-1),b)
   ||r.points.some(p=>!point(p))||!ground.clear(r.points[0])||
   r.points.some((p,i)=>i>0&&!ground.clear(r.points[i-1],p)))return {ok:false,reason:'original-built-ground-path-unverified',failure};
  const m=routeMetres(r.points);
  if(!Number.isFinite(m)||m>limit||Math.abs(m-r.distanceM)>1e-6)return {ok:false,reason:'original-built-ground-distance-unverified'};
  result.push({points:r.points,streets:r.streets??[],distanceM:m});
 }
 // Keep direct reuse of the old independent both-directions acceptance
 // predicate. It cannot promote a missing/retained path to verified.
 const measured={...ground,walk:(a,b)=>samePoint(a,from)&&samePoint(b,to)?result[0]:samePoint(a,to)&&samePoint(b,from)?result[1]:null};
 if(walkBoth(measured,from,to,limit)===null)return {ok:false,reason:'original-regional-walkBoth-rejected'};
 return {ok:true,scope:'signed-built-ground-only',limitM:limit,forward:result[0],back:result[1],ownerProof:null,liveVerified:false};
}
function gatesFor(line){
 const out=new Map();
 for(const s of line?.stations??[])for(const g of [s,...s.exits??[]]){check(idOf(g.id)&&!out.has(g.id),'duplicate exact gate');out.set(g.id,{g,s})}
 return out;
}
function gateBudget(g){
 if(!Number.isFinite(g.depthM)||g.depthM<0||!Array.isArray(g.access)||g.access.length<2||g.access.some(x=>!point(x)))return null;
 const a=routeMetres(g.access),b=g.returnAccess?routeMetres(g.returnAccess):a;
 const m=g.depthM+Math.max(a,b);
 return Number.isFinite(m)&&m<800?800-m:null;
}
function gateReceipt(view,ground,door,entry,line){
 const l=view.locate(door),found=gatesFor(line).get(entry);
 if(!l||!found||!point(found.g.point))return {ok:false,reason:'exact-door-or-gate-missing',door,entry};
 const {g,s}=found,cap=gateBudget(g);
 if(cap==null)return {ok:false,reason:'original-gate-access-budget-unverified',door,entry};
 const gateLot=g.plotId&&view.locate(g.plotId);
 const cityHub=g===s&&g.hub&&view.metro?.city?.stations?.find(q=>q.id===g.hub);
 // Measured city-metro entrances are within the original public
 // building, not additional bay/side-lift records. Require the canonical
 // signed hub/line/plot plus exact unchanged lot threshold, shaft and
 // access geometry. A moved city hub is not silently reanchored.
 const cityGate=!!(gateLot&&cityHub&&cityHub.plotId===g.plotId&&cityHub.lines?.includes(line.id)&&samePoint(cityHub.point,g.point)&&samePoint(gateLot.point,g.point)&&rect(g.rect)&&point(g.shaft)&&
  g.rect[0]>=gateLot.rect[0]&&g.rect[1]>=gateLot.rect[1]&&g.rect[0]+g.rect[2]<=gateLot.rect[0]+gateLot.rect[2]&&g.rect[1]+g.rect[3]<=gateLot.rect[1]+gateLot.rect[3]&&
  g.shaft[0]>=g.rect[0]&&g.shaft[0]<=g.rect[0]+g.rect[2]&&g.shaft[1]>=g.rect[1]&&g.shaft[1]<=g.rect[1]+g.rect[3]&&samePoint(g.access[0],g.point)&&samePoint(g.access.at(-1),g.platform));
 if(!gateLot||gateLot.district!==l.district||!cityGate&&!view.at(...gateLot.point)?.stations?.some(x=>(x.id===g.id||g===s&&g.hub&&x.id===g.hub)&&samePoint(x.point,g.point))&&!(line.id.startsWith('xlt-')&&g.id.endsWith('-station')))
  return {ok:false,reason:'exact-original-gate-frontage-unverified',door,entry};
 // A street entrance may be a protected native terminal. Its original
 // passenger gate remains owner-only; never pretend a hall door is it.
 if(line.id.startsWith('xlt-')&&g.id.endsWith('-station'))return {ok:false,reason:'protected-native-terminal-owner-required',door,entry};
 return {door,entry,station:s.id,line:line.id,gatePoint:g.point,doorPoint:l.point,accessBudgetM:cap,...groundReceipt(ground,l.point,g.point,cap)};
}
function timetable(line,from,to){
 try{
  if(!line||from===to)return false;
  const c=compileMetroLine(line);
  return !!nextMetroDeparture(c,from,to,0)&&!!nextMetroDeparture(c,to,from,0);
 }catch{return false}
}
function edgeReceipt(ground,edge,kind){
 if(!Array.isArray(edge)||edge.length!==3||!edge.every(Number.isSafeInteger)||![0,1].includes(edge[2]))return {ok:false,reason:'invalid original edge'};
 const v=ground.segment(...edge);
 if(!v||v.lanes?.length!==2||v.sidewalks?.length!==2)return {ok:false,reason:'original street segment absent'};
 if(kind==='footway-connector'&&!v.connector)return {ok:false,reason:'certified connector missing'};
 if(v.lanes.some(l=>!Array.isArray(l.points)||l.points.length!==2||l.points.some(p=>!point(p))||!ground.clear(l.points[0],l.points[1],metre)))
  return {ok:false,reason:'original carriageway clearance failed'};
 const walks=v.sidewalks.map(r=>{if(!rect(r))return null;const [x,y,w,h]=r,a=w>h?[x+8,y+h/2]:[x+w/2,y+8],b=w>h?[x+w-8,y+h/2]:[x+w/2,y+h-8];return [a,b]});
 if(walks.some(q=>!q||!ground.clear(q[0],q[1])||!ground.clear(q[1],q[0])))return {ok:false,reason:'original sidewalk centre clearance failed'};
 return {ok:true,scope:'signed-public-street-segment',edge,lanes:v.lanes,sidewalks:v.sidewalks,sidewalkCentrePaths:walks,crossings:v.crossings??[],turns:v.turns??[],restrictions:v.restrictions??[],liveTraffic:null};
}
const routeAffected=(extents,a,b,budget=800)=>point(a)&&point(b)&&extents.some(r=>distanceRect(a,r)<=budget*metre&&distanceRect(b,r)<=budget*metre);
function routeRows(old,next,impact,scope,pairs=routeBlockPairs(old,next,impact)){
 const view=openDistrict(next),ground=streetGround(view),rows=[],amendments=[],seen=new Map(),lineMap=new Map((next.metro?.lines??[]).map(l=>[l.id,l]));
 const {ids,places,extents}=scope;
 const refs=impact.routeImpact.beforeRefs;
 const marked=(section,group,i)=>refs.some(x=>x.section===section&&x.group===group&&(x.index===null||x.index===i));
 const add=(type,id,record,receipt)=>{const key=type+'\0'+id;const digest=hash(record);if(seen.has(key)){check(seen.get(key)===digest,'ambiguous original route receipt key');return}seen.set(key,digest);rows.push({type,id,originalRecordDigest:digest,...receipt})};
 const pair=(a,b)=>{const x=view.locate(a),y=view.locate(b);return x&&y?{from:a,to:b,fromPoint:x.point,toPoint:y.point,...groundReceipt(ground,x.point,y.point)}:{ok:false,reason:'original-door-missing',from:a,to:b}};
 const affectedPair=(a,b)=>ids.has(a)||ids.has(b)||routeAffected(extents,view.locate(a)?.point,view.locate(b)?.point);
 // Individual measured door access and every affected old/new block ring
 // are replayed even when no public transit record names the door.
 const oldGround=streetGround(openDistrict(old)),edges=new Map();
 function ring(block,side){
  const all=[];
  for(let x=block.i;x<block.i+block.nx;x++)all.push([x,block.j,0],[x,block.j+block.ny,0]);
  for(let y=block.j;y<block.j+block.ny;y++)all.push([block.i,y,1],[block.i+block.nx,y,1]);
  for(const e of all){const id=streetId(...e),q=edges.get(id)??{edge:e,before:false,after:false};q[side]=true;edges.set(id,q)}
 }
 for(const c of impact.changed){
  const {a,bs,lots}=pairs.get(c);
  ring(a,'before');for(const b of bs)ring(b,'after');
  for(let n=0;n<a.lots.length;n++){
   const x=a.lots[n],y=lots[n],before={point:x.point,threshold:x.threshold,approach:x.approach,sidewalk:x.sidewalk,corner:x.corner},after={point:y.point,threshold:y.threshold,approach:y.approach,sidewalk:y.sidewalk,corner:y.corner};
   if(same(before,after))continue;
   const route=[y.point,y.sidewalk,y.corner],ok=route.every(point)&&ground.clear(route[0])&&route.every((v,k)=>!k||ground.clear(route[k-1],v)&&ground.clear(v,route[k-1]));
   add('door-approach',y.id,before,{ok,scope:'signed-built-door-sidewalk-corner',originalDoor:y.id,before,after,forward:route,back:route.toReversed(),ordinaryPositionMigration:false,...(!ok?{reason:'new original approach clearance unverified'}:{})});
  }
 }
 for(const [id,q] of edges){
  const original=edgeReceipt(oldGround,q.edge,'block-ring'),candidate=edgeReceipt(ground,q.edge,'block-ring');
  add('block-ring-street',id,{id,edge:q.edge,originalRing:q.before},{ok:candidate.ok,scope:'signed-built-local-street-only',originalRing:q.before,candidateRing:q.after,original,candidate,actualNativeRetainedStreet:null,...(!candidate.ok?{reason:'candidate built segment not verified; original retained street owner required'}:{})});
 }
 for(const [i,e] of (next.footways?.roads??[]).entries())if(marked('footways','roads',i))add('footway-road',String(i),e,edgeReceipt(ground,e,'footway-connector'));
 for(const [i,e] of (next.footways?.bridges??[]).entries())if(marked('footways','bridges',i))add('footway-bridge',String(i),e,edgeReceipt(ground,e.edge,'footway-connector'));
 for(const [i,e] of (next.metro?.links??[]).entries())if(marked('metro','links',i))add('metro-feeder-edge',String(i),e,edgeReceipt(ground,e,'metro-feeder'));
 for(const [i,q] of (next.footways?.pairs??[]).entries())if(marked('footways','pairs',i)||affectedPair(q.from,q.to))add('settlement-walk-pair',String(i),q,pair(q.from,q.to));
 for(const [i,q] of (next.footways?.transfers??[]).entries())if(marked('footways','transfers',i)||affectedPair(q.from,q.to)){
  const a=view.locate(q.from),b=view.locate(q.to);
  if(!a||!b||a.settlementId!==q.settlement||b.settlementId!==q.settlement){add('settlement-transfer',String(i),q,{ok:false,reason:'original-transfer-endpoint-missing'});continue}
  const candidate={...q,start:a.point,end:b.point,distanceM:Math.round(Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])*100/metre)/100};
  if(!same(candidate,q))amendments.push({section:'footways',group:'transfers',index:i,oldDigest:hash(q),candidateDigest:hash(candidate),candidate,ownerApprovalRequired:true,preservesEndpointsAndReason:true});
  // The transfer's original reason (incl. no-safe-street) is not silently
  // replaced by a new mode even if a candidate walking route succeeds.
  const direct=pair(q.from,q.to);
  add('settlement-transfer',String(i),q,{ok:false,reason:'original-transfer-owner-revalidation-required',candidateCoordinates:candidate,optionalDirectWalk:direct});
 }
 for(const [i,q] of (next.passages??[]).entries())if(marked('passages','records',i)||affectedPair(q.from,q.to)){
  const ends=Array.isArray(q.ends)?q.ends:[];
  const a=ends[0],b=ends[1],path=q.path;
  const geom=ends.length===2&&Array.isArray(path)&&path.every(point)&&samePoint(path[0],a.point)&&samePoint(path.at(-1),b.point)&&Math.abs(routeMetres(path)-q.distanceM)<1e-6;
  // Use actual lift street point, not the building threshold proxy.
  const liftAccess=geom?[{door:q.from,gate:a.id,...groundReceipt(ground,view.locate(q.from)?.point,a.point,300)},{door:q.to,gate:b.id,...groundReceipt(ground,view.locate(q.to)?.point,b.point,300)}]:[];
  add('pedestrian-passage',q.id??String(i),q,{ok:false,reason:'original-underground-clearance-owner-required',originalPathGeometry:geom,doorAccess:liftAccess,originalPassageM:q.distanceM});
 }
 for(const [i,q] of (next.metro?.regional??[]).entries())if(marked('metro','regional',i)||affectedPair(q.sourceDoor,q.targetDoor)||places.has(q.settlement)||places.has(q.destination)){
  if(q.line===null){add('regional-walk',String(i),q,pair(q.sourceDoor,q.targetDoor));continue}
  const line=lineMap.get(q.line),member=q.sourceDoor+' → '+q.targetDoor+' / '+q.line;
  // Through services retain individual source member entrance/exit IDs.
  // A missing explicit member endpoint is not replaced by a guessed stop.
  const entry=q.entryId??(line?.stations.length===2?line.stations[0].id:null),exit=q.exitId??(line?.stations.length===2?line.stations[1].id:null);
  if(!line||!entry||!exit||(q.entryId==null)!==(q.exitId==null)){add('regional-metro',member,q,{ok:false,reason:'original-regional-line-owner-reconciliation-required'});continue}
  const gates=gatesFor(line),x=gates.get(entry),y=gates.get(exit);
  const a=gateReceipt(view,ground,q.sourceDoor,entry,line),b=gateReceipt(view,ground,q.targetDoor,exit,line),returnService=!!x&&!!y&&timetable(line,x.s.id,y.s.id);
  add('regional-metro',member,q,{ok:a.ok&&b.ok&&returnService,scope:'signed-built-access-and-immutable-schedule-only',line:q.line,entry:a,exit:b,returnService,railClearanceOwnerRequired:true});
 }
 for(const [i,q] of (next.metro?.access??[]).entries())if(marked('metro','access',i)||places.has(q.settlement)||ids.has(q.destination)){
  const line=q.line&&lineMap.get(q.line),destination=view.locate(q.destination);
  if(q.mode!=='metro'||!line||!destination){add('metro-feeder-access',String(i),q,{ok:false,reason:'original-feeder-source-owner-required'});continue}
  const g=line.stations.find(s=>s.plotId===destination.id);
  add('metro-feeder-access',String(i),q,g?gateReceipt(view,ground,destination.id,g.id,line):{ok:false,reason:'original-feeder-gate-unverified'});
 }
 const oldCity=next.metro?.city;
 if(oldCity&&marked('metro','city',null))for(const [i,q] of (oldCity.stations??[]).entries()){
  const door=q.home?.door,reach=door&&view.locate(door);
  if(!door||!reach)continue;
  if(!ids.has(door)&&!ids.has(q.plotId)&&!routeAffected(extents,reach.point,q.point))continue;
  const all=(q.lines??[]).map(id=>({line:lineMap.get(id),id})),access=all.map(({line,id})=>{
   const gate=line?.stations.find(t=>t.hub===q.id||t.id===q.id);
   return gate&&samePoint(gate.point,q.point)?gateReceipt(view,ground,door,gate.id,line):{ok:false,reason:'exact-city-hub-gate-unverified',line:id};
  });
  const complete=access.length>0&&access.every(t=>t.ok),best=complete?Math.max(...access.map(t=>Math.max(t.forward.distanceM,t.back.distanceM))):null;
  if(best!==null&&best!==q.home.walkM){
   const candidate={...q,home:{...q.home,walkM:best}};amendments.push({section:'metro',group:'city',path:['stations',i],oldDigest:hash(q),candidateDigest:hash(candidate),candidate,ownerApprovalRequired:true,preservesHomeAndStation:true});
  }
  add('city-metro-home',q.id??String(i),q,{door,station:q.id,originalWalkM:q.home.walkM,candidateWalkM:best,ok:complete,access,originalCityStationOwnerRequired:true});
 }
 const slots=new Map();for(const a of next.shopping?.doors??[]){const i=a[1];if(!slots.has(i))slots.set(i,[]);slots.get(i).push(a);}
 for(const [i,tuple] of (next.shopping?.routes??[]).entries()){
  const [lineId,entryId,exitId,shop]=tuple,line=lineMap.get(lineId),entry=line&&gatesFor(line).get(entryId),exit=line&&gatesFor(line).get(exitId),retail=view.locate(shop);
  const targetAffected=marked('shopping','routes',i)||ids.has(shop)||routeAffected(extents,retail?.point,exit?.g.point);
  const assignments=(slots.get(i)??[]).filter(([door,slot])=>slot===i&&(targetAffected||ids.has(door)||routeAffected(extents,view.locate(door)?.point,entry?.g.point)));
  if(!targetAffected&&!assignments.length)continue;
  const target=gateReceipt(view,ground,shop,exitId,line);
  const returnService=!!entry&&!!exit&&timetable(line,entry.s.id,exit.s.id);
  add('shopping-route',String(i),tuple,{ok:target.ok&&returnService,scope:'signed-route-and-shop-access-only',line:lineId,shop,target,returnService});
  for(const [door] of assignments){const access=gateReceipt(view,ground,door,entryId,line);add('shopping-door',door,[door,i],{...access,routeSlot:i,ok:access.ok&&target.ok&&returnService});}
 }
 for(const [i,q] of (next.shopping?.walks??[]).entries())if(marked('shopping','walks',i)||affectedPair(q[0],q[1]))add('shopping-walk',String(i),q,pair(q[0],q[1]));
 for(const [i,q] of (next.metro?.terminals??[]).entries())if(marked('metro','terminals',i))add('protected-terminal',q.id??String(i),q,{ok:false,reason:'original-terminal-access-and-return-owner-required'});
 // Rail foundation/crossing and nationwide transit routing are kept for
 // their source owner even when a street-access leg has a narrow pass.
 for(const [i,q] of (next.metro?.lines??[]).entries())if(marked('metro','lines',i))add('rail-line',q.id,q,{ok:false,reason:'original-track-foundation-clearance-and-yard-owner-required'});
 for(const [i,q] of (next.metro?.yards??[]).entries())if(marked('metro','yards',i))add('rail-yard',q.id??String(i),q,{ok:false,reason:'original-yard-lattice-and-foundation-owner-required'});
 for(const [i,q] of (next.metro?.crossTown??[]).entries())if(marked('metro','crossTown',i))add('cross-town-line',String(q),q,{ok:false,reason:'original-cross-town-network-owner-required'});
 for(const r of refs)if(!['footways','passages','shopping','metro'].includes(r.section))add('unknown-route-reference',r.section+'/'+r.group+'/'+r.index,r,{ok:false,reason:'unknown-signed-reference'});
 return {rows,amendments};
}

// Read the original actual rail gallery topology from immutable reciprocal
// station transfers. This is the original auditRailClearance source, with
// actual source geography and current candidate walls/foundations; no
// optimising, adding or relocating a route/station.
function railGalleryReceipt(shard,boundary,water){
 try{
  const stations=new Map(),links=[];
  for(const l of shard.metro?.lines??[])for(const s of l.stations??[]){
   check(!stations.has(s.id),'duplicate station');stations.set(s.id,{l,s});
  }
  for(const [a,{l,s}] of stations)for(const t of s.transfers??[]){
   const b=t.stationId,g=stations.get(b),back=g?.s.transfers?.filter(x=>x.stationId===a);
   check(g&&g.l.id===t.lineId&&g.l!==l&&t.viaM===12&&back?.length===1&&same(back[0].via??[],(t.via??[]).toReversed())&&same(t.shaft,g.s.shaft),'original reciprocal station transfer changed');
   if(a<b)links.push({a,b,viaM:t.viaM,via:t.via??[]});
  }
  const stats=auditRailClearance(shard,{boundary,water},links);
  return {ok:true,scope:'original-static-gallery-foundation-clearance',links:links.length,stats,actualLiveService:null};
 }catch(e){return {ok:false,reason:'original-rail-gallery-clearance-rejected',detail:String(e?.message??e).slice(0,300)}}
}

export function reviewReblockRouteDistrict({parentManifestBytes,previousBytes,candidateBytes,impact,boundary,water,expectedJointProof=null}={}){
 check(national===true&&metre===24,'national current signed source required');
 const parent=parse(parentManifestBytes,'parent manifest'),old=parse(previousBytes,'old district'),next=parse(candidateBytes,'unsigned district');
 check(sha(parentManifestBytes)===routeParentPin.manifestDigest&&parent.revision===routeParentPin.revision&&same(parent.format,mapFormat),'wrong exact signed parent');
 check(impact&&impact.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.district===old.district&&impact.candidateDigest===sha(candidateBytes),'unbound route input');
 const plans=impact.changed.map(x=>({placeId:x.placeId,blockIndex:x.blockIndex,beforeBlockDigest:x.beforeBlockDigest,afterBlockDigest:x.afterBlockDigest}));
 const exact=reviewExistingReblockDistrict({expectedParentPin:routeParentPin,parentManifestBytes,previousBytes,candidateBytes,plans});
 check(same(impact,exact),'actual measured reblock impact differs');
 const scope=blocksImpacted(old,next,exact),r=routeRows(old,next,exact,scope);
 let railGallery=null;
 if(exact.routeImpact.beforeRefs.some(x=>x.section==='metro'&&['lines','yards','city','crossTown'].includes(x.group))){
  railGallery=boundary&&typeof water==='function'?railGalleryReceipt(next,boundary,water):{ok:false,reason:'exact-administrative-boundary-and-water-source-required'};
 }
 return {...accountBoundary,parentPin:routeParentPin,district:old.district,originalDigest:exact.previousDigest,candidateDigest:exact.candidateDigest,impactDigest:hash(exact),jointProof:expectedJointProof,
  routeReceipts:r.rows,prospectiveRouteAmendments:r.amendments,parking:scope.parking,railGallery,
  counts:{selectedRouteReceipts:r.rows.length,verifiedNarrowReceipts:r.rows.filter(x=>x.ok===true).length,unverified:r.rows.filter(x=>x.ok!==true).length,changedParking:scope.parking.length,prospectiveAmendments:r.amendments.length},
  unresolved:['actual retained native streets, buses and cross-district owners remain mandatory','original strict compat-ledger and topology survey revision still required','formal legal rights and actual route/actor/vehicle state not inspected','narrow built path/geometry receipt is not official gameplay acceptance']};
}

// Exact nationwide public dependency scan. It returns real old references
// and geometry contact only, never chooses a new bus/rail line or timetable.
export function reviewNationalReblockRoutes({parentRoot,draftRoot,jointReportBytes,institutionReportBytes,districtIds=null,retainDistrictReceipts=true,onDistrict=null}={}){
 check(parentRoot&&draftRoot&&typeof retainDistrictReceipts==='boolean'&&(onDistrict===null||typeof onDistrict==='function'),'exact source directories required');
 const artifact=readArtifact(parentRoot,routeParentPin),parent=readFileSync(join(parentRoot,'manifest.json')),manifest=artifact.manifest;
 const inventoryBytes=readFileSync(join(draftRoot,'draft-inventory.json'));
 const inventoryPin=[routeJointProof,routeJointProofV3].find(p=>p.rawSha256===sha(jointReportBytes));
 const inv=verifyExactRouteInventory(inventoryBytes,inventoryPin);
 check(inv.sourceOnly===true&&inv.signedMap===false&&inv.mayActivate===false&&inv.authorizesWrite===false&&strictPin(inv.parentPin)&&Array.isArray(inv.rows)&&inv.rows.length===296&&new Set(inv.rows.map(x=>x.district)).size===296,'wrong draft inventory');
 const joint=verifyRouteJointProof(jointReportBytes),jointField=inv.jointPreflightSha,pin=[routeJointProof,routeJointProofV3].find(x=>x.rawSha256===jointField);
 check(joint&&pin&&sha(jointReportBytes)===jointField&&inv.landPreflightSha===pin.institutionSha&&inv.schoolPreflightSha===pin.schoolSha&&inv.reblockImpactSource==='0b71c1ac7f6112a7ea78b70da236d0c3c51c6f4d'&&(pin!==routeJointProofV3||inv.verifiedJointSecondaryExitCount===pin.secondaryExits),'joint draft report or original impact differs');
 const institutions=exactInstitutionPlans(institutionReportBytes,joint);
 const selected=districtIds??inv.rows.map(x=>x.district),selectedSet=new Set(selected);
 check(Array.isArray(selected)&&selected.length>0&&selectedSet.size===selected.length&&selected.every(id=>manifest.districts.some(x=>x.id===id)),'unverified district selection');
 const {base}=nationalIndex();check(base.sourceRevision===manifest.sourceRevision&&base.manifestDigest===manifest.sourceManifestDigest&&base.sourceGeometryVersion===manifest.sourceGeometryVersion&&base.seams.length===manifest.seams&&base.shards.every(o=>manifest.districts.find(x=>x.id===o.districtId)?.adminDigest===o.digest),'original signed administrative source differs');
 const bounds=new Map(base.shards.map(o=>[o.districtId,o.payload.boundary])),water=hydrography();
 const hydro=JSON.parse(readFileSync(new URL('../../../design/world/hydrology.json',import.meta.url)));check(hash(hydro)===manifest.waterDigest,'water source differs from signed parent');
 const transport=JSON.parse(readFileSync(new URL('../../../design/world/transport-network.json',import.meta.url)));
 check(hash(transport)===manifest.transportDigest,'transport source differs from signed parent');
 const extents=[],changedIds=new Map(),changedDistricts=new Set(),districts=[];
 for(const row of inv.rows){
  if(!selectedSet.has(row.district))continue;
  if(row.unsignedCandidateDigest===row.originalDigest){check((institutions.get(row.district)??[]).length===0,'selected institution district not materialized');continue}
  const ref=manifest.districts.find(x=>x.id===row.district),old=readFileSync(join(parentRoot,'districts',row.district+'.json')),next=readFileSync(join(draftRoot,'changed-districts',row.district+'.json')),report=readFileSync(join(draftRoot,'reviews',row.district+'.json'));
  check(ref&&sha(old)===ref.digest&&row.originalDigest===ref.digest&&sha(next)===row.unsignedCandidateDigest&&sha(report)===row.reviewDigest,'unverified draft bytes '+row.district);
  const review=JSON.parse(report),impact=review.review;
  check(impact&&impact.district===row.district,'missing exact reblock impact '+row.district);
  const a=JSON.parse(old),b=JSON.parse(next);verifySelectedInstitutionBlocks(a,b,impact,institutions.get(row.district)??[],pin===routeJointProofV3?review:null);
  const s=blocksImpacted(a,b,impact);for(const x of s.extents)extents.push({district:row.district,rect:x});for(const id of [...s.ids,...s.places]){check(!changedIds.has(id)||changedIds.get(id)===row.district,'duplicate permanent ID across changed shards');changedIds.set(id,row.district);}
  changedDistricts.add(row.district);
  const result=reviewReblockRouteDistrict({parentManifestBytes:parent,previousBytes:old,candidateBytes:next,impact,boundary:bounds.get(row.district),water,expectedJointProof:jointField});
  const summary={district:result.district,originalDigest:result.originalDigest,candidateDigest:result.candidateDigest,impactDigest:result.impactDigest,receiptDigest:hash(result),counts:result.counts,railGallery:result.railGallery};
  // Optional source artifact sink receives the complete immutable-by-copy
  // district document and its digest; it is separate from game writes.
  // Default keeps the whole original return shape. Streaming callers can
  // release large path arrays after archiving each district receipt.
  if(onDistrict)onDistrict(structuredClone(result),Object.freeze({...summary,counts:Object.freeze({...summary.counts})}));
  districts.push(retainDistrictReceipts?result:summary);
 }
 const {crossReferences,sourceContacts,busBounds}=scanRouteSourceDependencies({artifact,manifest,extents,changedIds,transport});
 return {...accountBoundary,parentPin:routeParentPin,draftKind:inv.kind,verifiedJointSource:jointField,jointReportSupplied:!!joint,selectedDistricts:selected.length,changedDistricts:changedDistricts.size,allParentDistrictReferencesScanned:296,
  counts:{changedIds:changedIds.size,crossReferences:crossReferences.length,sourceContacts:sourceContacts.length,busBounds:busBounds.length,routeReceipts:districts.reduce((n,d)=>n+d.counts.selectedRouteReceipts,0),narrowVerified:districts.reduce((n,d)=>n+d.counts.verifiedNarrowReceipts,0),unverified:districts.reduce((n,d)=>n+d.counts.unverified,0)},
  districts,crossReferences,sourceContacts,busBounds,...(!retainDistrictReceipts?{receiptMode:'per-district-sha-summary'}:{}),completeNationwideRouteProof:false};
}

// Shared source-only dependency scan for the same signed national parent.
// An incremental route review supplies only changed district envelopes.
function scanRouteSourceDependencies({artifact,manifest,extents,changedIds,transport}){
 // Cross-shard reference scanning always uses all original 296 shards,
 // never just a candidate district's current objects or an old map.
 const crossReferences=[];
 // Spatial bucket search bounds the full 296-shard geometry scan. It
 // detects known exact path/edge/point fields crossing another changed
 // district's old or new envelope; unknown fields still need owner proof.
 const bucketSize=24000,buckets=new Map(),bucketKey=(x,y)=>x+','+y;
 function ranges(r){return [Math.floor(r[0]/bucketSize),Math.floor(r[1]/bucketSize),Math.floor((r[0]+r[2])/bucketSize),Math.floor((r[1]+r[3])/bucketSize)]}
 for(const e of extents){const [x,y,u,v]=ranges(e.rect);for(let i=x;i<=u;i++)for(let j=y;j<=v;j++){const k=bucketKey(i,j);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(e)}}
 function nearby(r){
  if(!rect(r))return [];
  const [x,y,u,v]=ranges(r);
  if((u-x+1)*(v-y+1)>4096)return extents;
  const out=new Set();for(let i=x;i<=u;i++)for(let j=y;j<=v;j++)for(const e of buckets.get(bucketKey(i,j))??[])out.add(e);
  return out;
 }
 function touching(a,b,origin,found){
  if(!point(a)||!point(b))return;
  const r=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
  for(const e of nearby(r))if(e.district!==origin&&hit(a,b,e.rect))found.add(e.district);
 }
 function scan(v,origin,found,key='',depth=0){
  check(depth<=48,'unknown signed route nesting');
  if(typeof v==='string'){const id=changedIds.get(v);if(id&&id!==origin)found.add(id);return}
  if(!v||typeof v!=='object')return;
  if(['rect','bounds','parcel','approach'].includes(key)&&rect(v)){
   for(const e of nearby(v))if(e.district!==origin&&touchesRect(v,e.rect))found.add(e.district);
  }else if(['point','shaft','platform','start','end','sidewalk'].includes(key)&&point(v))touching(v,v,origin,found);
  else if(['path','track','returnTrack','access','returnAccess','via','channel','walk','points','polyline'].includes(key)&&Array.isArray(v)&&v.length&&v.every(point)){
   for(let i=1;i<v.length;i++)touching(v[i-1],v[i],origin,found);
   if(v.length===1)touching(v[0],v[0],origin,found);
  }else if(key==='edge'&&Array.isArray(v)&&v.length===3&&v.every(Number.isSafeInteger)&&[0,1].includes(v[2])){
   const [i,j,d]=v;touching([streetX(i),streetY(j)],[streetX(i+1-d),streetY(j+d)],origin,found);
  }else if(key==='corner'&&Array.isArray(v)&&v.length===4&&v.every(Number.isSafeInteger))touching([streetX(v[0]),streetY(v[1])],[streetX(v[0]),streetY(v[1])],origin,found);
  for(const [k,q] of Object.entries(v))scan(q,origin,found,k,depth+1);
 }
 for(const ref of manifest.districts){
  const shard=artifact.district(ref.id);
  function record(section,group,index,v){
   const found=new Set();scan(v,ref.id,found,
     (section==='footways'&&group==='roads'||section==='metro'&&group==='links')?'edge':'');
   if(found.size)crossReferences.push({district:ref.id,section,group,index,digest:hash(v),changedDistricts:[...found].sort(),ownerReviewRequired:true});
  }
  for(const section of ['footways','passages','shopping','metro']){
   const raw=shard[section];if(!raw)continue;
   for(const [group,list] of Array.isArray(raw)?[['records',raw]]:Object.entries(raw)){
    if(Array.isArray(list))for(const [index,v] of list.entries())record(section,group,index,v);
    else record(section,group,null,list);
   }
  }
 }
 const sourceContacts=[];
 function routeContact(kind,id,path){
  if(!Array.isArray(path)||path.length<2||path.some(p=>!point(p)))return;
  const found=new Set();
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];for(const x of extents)if(!found.has(x.district)&&hit(a,b,x.rect))found.add(x.district);}
  if(found.size)sourceContacts.push({kind,id,districts:[...found].sort(),sourcePathDigest:hash(path),ownerReviewRequired:true});
 }
 for(const q of transport.routes??[])routeContact('public-transport-corridor',q.id,q.path?.map(p=>p.map(n=>n*pixelsPerKm)));
 for(const [i,r] of trunkRoads.entries())routeContact('authored-trunk-road',String(i),r[2]?.map(p=>p.map(n=>n*pixelsPerKm)));
 const touchedStops=new Set(),busBounds=[];
 for(const [name,q] of stops)if(Number.isSafeInteger(q.i)&&Number.isSafeInteger(q.j)){
  const v=[q.i*840,streetY(q.j)-440,840,880],found=[...new Set(extents.filter(x=>touchesRect(x.rect,v)).map(x=>x.district))];
  if(found.length){touchedStops.add(name);sourceContacts.push({kind:'protected-native-stop-cell',id:name,districts:found.sort(),ownerReviewRequired:true})}
 }
 for(const l of originalTransitLines)if(l.path?.some(s=>touchedStops.has(s)))sourceContacts.push({kind:'native-public-line-stop-reference',id:l.name,mode:l.mode,stops:l.path.filter(x=>touchedStops.has(x)),ownerReviewRequired:true});
 for(let city=0;city<63;city++)for(const b of readCityBusSourceSpecs(city)){
  const {west,east,north,south}=b.bounds??{},v=[west,north,east-west,south-north];
  if(!rect(v))continue;const found=[...new Set(extents.filter(x=>touchesRect(x.rect,v)).map(x=>x.district))];
  if(found.length)busBounds.push({city,routeKey:b.key,districts:found.sort(),boundsDigest:hash(b.bounds),ownerReviewRequired:true});
 }
 return {crossReferences,sourceContacts,busBounds};
}

// V2 actually completed the full original source route computation.
// V3 added school second-exit proofs and exact selected local locators;
// this separate verifier proves whether the materialized institution bytes
// and #2449 route-impact inputs are IDENTICAL, then binds the 79 additional
// V3 local references to their actual old signed records. It never calls
// route computation again or claims that the school design is materialized.
export function verifyV3RouteReceiptInheritance({parentRoot,v2DraftRoot,v3DraftRoot,v2JointBytes,v3JointBytes,institutionReportBytes}={}){
 const oldJoint=verifyRouteJointProof(v2JointBytes),newJoint=verifyRouteJointProof(v3JointBytes);
 check(sha(v2JointBytes)===routeJointProof.rawSha256&&sha(v3JointBytes)===routeJointProofV3.rawSha256,'exact V2/V3 proof required');
 const before=exactInstitutionPlans(institutionReportBytes,oldJoint),after=exactInstitutionPlans(institutionReportBytes,newJoint),parent=readArtifact(parentRoot,routeParentPin);
 const inv2=verifyExactRouteInventory(readFileSync(join(v2DraftRoot,'draft-inventory.json')),routeJointProof),inv3=verifyExactRouteInventory(readFileSync(join(v3DraftRoot,'draft-inventory.json')),routeJointProofV3);
 function inventory(x,p){
  check(x.sourceOnly===true&&x.signedMap===false&&x.authorizesWrite===false&&x.mayActivate===false&&strictPin(x.parentPin)&&x.jointPreflightSha===p.rawSha256&&x.schoolPreflightSha===p.schoolSha&&x.landPreflightSha===p.institutionSha&&x.reblockImpactSource==='0b71c1ac7f6112a7ea78b70da236d0c3c51c6f4d'&&Array.isArray(x.rows)&&x.rows.length===296&&new Set(x.rows.map(q=>q.district)).size===296,'invalid inheritance inventory');
 }
 inventory(inv2,routeJointProof);inventory(inv3,routeJointProofV3);
 check(inv3.verifiedJointSecondaryExitCount===routeJointProofV3.secondaryExits,'school secondary source proof absent');
 const results=[];let localLocators=0,changed=0;
 for(const row of inv2.rows){
  const next=inv3.rows.find(x=>x.district===row.district),ref=parent.manifest.districts.find(x=>x.id===row.district);
  check(next&&ref&&row.originalDigest===ref.digest&&next.originalDigest===ref.digest&&row.unsignedCandidateDigest===next.unsignedCandidateDigest,'actual candidate changed; must reroute '+row.district);
  const oldPlans=before.get(row.district),newPlans=after.get(row.district);
  check(same(oldPlans.map(({jointLocators,...q})=>q),newPlans.map(({jointLocators,...q})=>q)),'joint selected institutional geometry changed');
  if(row.unsignedCandidateDigest===row.originalDigest){check(!newPlans.length,'missing selected block');continue}
  changed++;
  const a=readFileSync(join(v2DraftRoot,'changed-districts',row.district+'.json')),b=readFileSync(join(v3DraftRoot,'changed-districts',row.district+'.json')),ar=readFileSync(join(v2DraftRoot,'reviews',row.district+'.json')),br=readFileSync(join(v3DraftRoot,'reviews',row.district+'.json'));
  check(a.equals(b)&&sha(a)===row.unsignedCandidateDigest&&sha(ar)===row.reviewDigest&&sha(br)===next.reviewDigest,'exact inheritance draft bytes mismatch');
  const x=JSON.parse(ar),y=JSON.parse(br);
  check(same(x.review,y.review),'measured original route impact changed');
  const prev=parent.district(row.district),candidate=JSON.parse(b);
  verifySelectedInstitutionBlocks(prev,candidate,y.review,newPlans,y);
  const n=newPlans.reduce((k,p)=>k+p.jointLocators.length,0);localLocators+=n;
  results.push({district:row.district,candidateDigest:row.unsignedCandidateDigest,impactDigest:hash(y.review),newLocalLocators:n,priorRouteInputUnchanged:true});
 }
 check(changed===287&&localLocators===79,'unexpected exact V3 locator count');
 return {...accountBoundary,parentPin:routeParentPin,formerJoint:routeJointProof.rawSha256,currentJoint:routeJointProofV3.rawSha256,baselineV2ActualRouteReceiptDigest:'5f992c161ca5c1fe177db41d8ae28fde552214ff1274098e8414f5ab95b4944b',verifiedCandidateDistricts:296,identicalChangedBytes:changed,identicalMeasuredImpact:changed,verifiedJointLocalLocators:localLocators,schoolSecondaryExitSourceCount:routeJointProofV3.secondaryExits,schoolMaterialized:false,requiresRouteRecomputation:false,completeNationwideRouteProof:false,results};
}

export const routeSuppInventoryPin=Object.freeze({inventory:'834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e',prior:routeJointProofV3.inventorySha256,additionalManifest:'a475fd1be411a3e2df19b3b8efeead7cafb350064e84bae479d895f908e655a8'});
// Re-verify the actual two-part source owner report before any route work;
// no forced same-index mapping or manufactured serial/lot identity.
export function reviewSupplementDistrict({parentManifestBytes,previousBytes,candidateBytes,impact,boundary,water}){
 check(impact?.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.candidateDigest===sha(candidateBytes),'wrong supplemental measured impact');
 const old=parse(previousBytes,'sup original'),next=parse(candidateBytes,'sup candidate');
 const plans=impact.changed.map(({placeId,blockIndex,beforeBlockDigest,afterBlockDigests})=>({placeId,blockIndex,beforeBlockDigest,afterBlockDigests}));
 const proof=reviewExistingAllocationSplitDistrict({expectedParentPin:routeParentPin,parentManifestBytes,previousBytes,candidateBytes,plans});
 check(same(proof,impact),'actual split-source owner impact differs');
 const pairs=routeBlockPairs(old,next,impact),scope=blocksImpacted(old,next,impact,pairs),r=routeRows(old,next,impact,scope,pairs);
 const splitPartReceipts=[];
 for(const [c,v] of pairs)if(v.bs.length===2){
  const partRows=v.bs.map((b,i)=>{
   const streetIds=[];
   for(let x=b.i;x<b.i+b.nx;x++)streetIds.push(streetId(x,b.j,0),streetId(x,b.j+b.ny,0));
   for(let y=b.j;y<b.j+b.ny;y++)streetIds.push(streetId(b.i,y,1),streetId(b.i+b.nx,y,1));
   const keys=[...new Set(streetIds)].sort(),receipts=keys.map(id=>r.rows.find(x=>x.type==='block-ring-street'&&x.id===id));
   check(receipts.every(x=>x&&x.candidateRing),'part street receipts not bound to actual part');
   return {part:i,actualCandidateBlockIndex:v.firstIndex+i,serialRange:[b.first,b.end],blockDigest:c.afterBlockDigests[i],grid:v.records[i].slice(0,5),originalLotIds:b.lots.map(l=>l.id),streetIds:keys,verifiedCandidateRing:receipts.filter(x=>x.ok).length,unverifiedCandidateRing:receipts.filter(x=>!x.ok).length};
  });
  check(same([...new Set(partRows.flatMap(x=>x.streetIds))].sort(),c.newStreets),'part street union differs from actual source owner');
  check(same(partRows.map(x=>x.serialRange),c.newSerialRanges)&&same(partRows.flatMap(x=>x.originalLotIds),v.a.lots.map(l=>l.id)),'part serial/lot mapping differs');
  splitPartReceipts.push({placeId:c.placeId,originalBlockIndex:c.blockIndex,originalSerial:c.originalSerial,parts:partRows,oldStreets:c.oldStreets});
 }
 check(splitPartReceipts.length===proof.counts.splitBlocks,'incomplete part receipt');
 let railGallery=null;
 if(proof.routeImpact.beforeRefs.some(x=>x.section==='metro'&&['lines','yards','city','crossTown'].includes(x.group)))railGallery=boundary&&typeof water==='function'?railGalleryReceipt(next,boundary,water):{ok:false,reason:'actual signed administrative/water source required'};
 const result={...accountBoundary,parentPin:routeParentPin,district:old.district,originalDigest:proof.previousDigest,candidateDigest:proof.candidateDigest,impactDigest:hash(proof),routeReceipts:r.rows,prospectiveRouteAmendments:r.amendments,parking:scope.parking,railGallery,splitPartReceipts,
  counts:{selectedRouteReceipts:r.rows.length,verifiedNarrowReceipts:r.rows.filter(x=>x.ok===true).length,unverified:r.rows.filter(x=>x.ok!==true).length,changedParking:scope.parking.length,prospectiveAmendments:r.amendments.length,splitBlocks:splitPartReceipts.length,splitParts:splitPartReceipts.length*2},
  unresolved:['actual retained native streets, buses and cross-district owners remain mandatory','original strict compat-ledger and topology survey revision still required','formal legal rights and actual actor/vehicle state not inspected','narrow built path/geometry receipt is not official gameplay acceptance']};
 return {result,scope};
}
// Only the exact 27 actual changed supplemental shards are route-replayed.
// The other 269 are byte-verified against the earlier V3 candidate and
// carry inherited old evidence; they do not count as newly route-tested.
// Original 296-shard reference scan checks new cross-district contacts.
export function reviewSupplementReblockRoutes({parentRoot,priorDraftRoot,supplementRoot,onDistrict=null,retainDistrictReceipts=false}={}){
 check(parentRoot&&priorDraftRoot&&supplementRoot&&(onDistrict===null||typeof onDistrict==='function')&&typeof retainDistrictReceipts==='boolean','exact supplemental route inputs required');
 const parent=readArtifact(parentRoot,routeParentPin),manifest=parent.manifest,parentManifestBytes=readFileSync(join(parentRoot,'manifest.json'));
 const prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3);
 const raw=readFileSync(join(supplementRoot,'draft-inventory.json'));check(sha(raw)===routeSuppInventoryPin.inventory,'exact supplemental inventory bytes mismatch');
 const inv=JSON.parse(raw);
 check(inv.kind==='unsigned-institutional-supplemental-working-draft-not-a-map'&&strictPin(inv.parentPin)&&inv.sourceOnly===true&&inv.signedMap===false&&inv.mayActivate===false&&inv.authorizesWrite===false&&inv.priorV3InventorySHA===routeSuppInventoryPin.prior&&inv.additionalManifestSHA===routeSuppInventoryPin.additionalManifest&&inv.rows.length===296&&new Set(inv.rows.map(x=>x.district)).size===296&&inv.counts.additionalDistricts===27&&inv.counts.additionalSplitBlocks===30&&inv.counts.totalInstitutions===613,'unexpected exact supplemental roster');
 const {base}=nationalIndex();check(base.sourceRevision===manifest.sourceRevision&&base.manifestDigest===manifest.sourceManifestDigest&&base.sourceGeometryVersion===manifest.sourceGeometryVersion&&base.seams.length===manifest.seams&&base.shards.every(o=>manifest.districts.find(x=>x.id===o.districtId)?.adminDigest===o.digest),'original national administration differs');
 const water=hydrography(),hydro=JSON.parse(readFileSync(new URL('../../../design/world/hydrology.json',import.meta.url))),transport=JSON.parse(readFileSync(new URL('../../../design/world/transport-network.json',import.meta.url)));
 check(hash(hydro)===manifest.waterDigest&&hash(transport)===manifest.transportDigest,'original water and transport differs');
 const boundaries=new Map(base.shards.map(x=>[x.districtId,x.payload.boundary])),districts=[],inherited=[],extents=[],changedIds=new Map();
 for(const row of inv.rows){
  const ref=manifest.districts.find(x=>x.id===row.district),oldRow=prior.rows.find(x=>x.district===row.district);
  check(ref&&oldRow&&row.originalDigest===ref.digest&&oldRow.originalDigest===ref.digest&&oldRow.unsignedCandidateDigest===row.priorCandidateDigest,'exact original/prior source differs');
  const original=readFileSync(join(parentRoot,'districts',row.district+'.json')),oldBytes=row.priorCandidateDigest===ref.digest?original:readFileSync(join(priorDraftRoot,'changed-districts',row.district+'.json')),candidate=row.unsignedCandidateDigest===ref.digest?original:readFileSync(join(supplementRoot,'changed-districts',row.district+'.json'));
  const oldWrapperRaw=readFileSync(join(priorDraftRoot,'reviews',row.district+'.json'));
  check(sha(original)===ref.digest&&sha(oldBytes)===row.priorCandidateDigest&&sha(candidate)===row.unsignedCandidateDigest&&sha(oldWrapperRaw)===oldRow.reviewDigest,'exact raw district or prior review differs');
  if(row.priorCandidateDigest===row.unsignedCandidateDigest){check(row.source==='exact inherited V3'&&oldBytes.equals(candidate)&&row.reviewDigest===oldRow.reviewDigest,'invalid claimed inherited district');inherited.push({district:row.district,originalDigest:ref.digest,candidateDigest:row.unsignedCandidateDigest,priorReviewDigest:oldRow.reviewDigest,routeRecomputed:false});continue;}
  check(row.source==='actual supplementary combined replay','changed raw candidate lacks new review');
  const wrapperRaw=readFileSync(join(supplementRoot,'new-reviews',row.district+'.json'));check(sha(wrapperRaw)===row.reviewDigest,'unverified supplemental review bytes');
  const w=JSON.parse(wrapperRaw),o=JSON.parse(oldWrapperRaw),proof=w.review;
  check(w.district===row.district&&w.previousDigest===ref.digest&&w.priorCandidateDigest===row.priorCandidateDigest&&w.priorReviewDigest===oldRow.reviewDigest&&o.district===row.district&&proof?.previousDigest===ref.digest&&proof.candidateDigest===row.unsignedCandidateDigest&&Array.isArray(w.applied),'supplemental owner binding differs');
  // Previously selected blocks must retain the exact same old→single
  // measured part even when their candidate index shifts after another
  // original allocation is split. Every extra block key is explicit.
  const existing=o.review?.changed??[];const exactOld=parse(original,'supp original');
  for(const c of existing){const n=proof.changed.find(x=>x.placeId===c.placeId&&x.blockIndex===c.blockIndex);check(n&&n.beforeBlockDigest===c.beforeBlockDigest&&same(n.afterBlockDigests,[c.afterBlockDigest]),'previous measured reblock changed unexpectedly')}
  for(const c of proof.changed.filter(x=>!existing.some(a=>a.placeId===x.placeId&&a.blockIndex===x.blockIndex))){
   const p=exactOld.places.find(x=>x.id===c.placeId),r=p?.blocks[c.blockIndex],key=r&&p.id+':'+r[7]+':'+r[0]+','+r[1];
   check(key&&w.applied.some(x=>x.blockKey===key&&x.partCount===c.afterBlockDigests.length)&&o.unresolved.some(x=>x.blockKey===key&&x.status==='campus-or-explicit-land-and-migration-required'),'new allocation not exact original unresolved block');
  }
  check(proof.counts.changedBlocks===existing.length+w.applied.length,'incomplete supplemental applied roster');
  const {result,scope}=reviewSupplementDistrict({parentManifestBytes,previousBytes:original,candidateBytes:candidate,impact:proof,boundary:boundaries.get(row.district),water});
  for(const e of scope.extents)extents.push({district:row.district,rect:e});for(const id of [...scope.ids,...scope.places]){check(!changedIds.has(id)||changedIds.get(id)===row.district,'duplicate permanent ID across changed shards');changedIds.set(id,row.district);}
  const summary={district:result.district,originalDigest:result.originalDigest,candidateDigest:result.candidateDigest,impactDigest:result.impactDigest,receiptDigest:hash(result),counts:result.counts,railGallery:result.railGallery};
  if(onDistrict)onDistrict(structuredClone(result),Object.freeze({...summary,counts:Object.freeze({...summary.counts})}));
  districts.push(retainDistrictReceipts?result:summary);
 }
 check(districts.length===27&&inherited.length===269&&districts.reduce((n,x)=>n+x.counts.splitBlocks,0)===30,'incomplete actual incremental district review');
 const {crossReferences,sourceContacts,busBounds}=scanRouteSourceDependencies({artifact:parent,manifest,extents,changedIds,transport});
 const counts={changedDistricts:districts.length,inheritedDistricts:inherited.length,splitBlocks:30,splitParts:60,routeReceipts:districts.reduce((n,x)=>n+x.counts.selectedRouteReceipts,0),narrowVerified:districts.reduce((n,x)=>n+x.counts.verifiedNarrowReceipts,0),unverified:districts.reduce((n,x)=>n+x.counts.unverified,0),changedParking:districts.reduce((n,x)=>n+x.counts.changedParking,0),crossReferences:crossReferences.length,sourceContacts:sourceContacts.length,busBounds:busBounds.length};
 return {...accountBoundary,parentPin:routeParentPin,supplementInventory:routeSuppInventoryPin.inventory,baselineInventory:routeSuppInventoryPin.prior,baselineV2ActualRouteReceiptDigest:'5f992c161ca5c1fe177db41d8ae28fde552214ff1274098e8414f5ab95b4944b',priorInheritanceDigest:'00f3d16280b1c7a231e3e6023f3a5e82df1988604c77406a320532a5818561c0',allParentDistrictReferencesScanned:296,counts,districts,inherited,crossReferences,sourceContacts,busBounds,completeNationwideRouteProof:false};
}
