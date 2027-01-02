// Exact old signed road preservation source proposal. No route authority,
// actual traffic, map signature, formal occupancy, legal rights or write.
// Reuses original local ground, road segment, regional walking and metro
// entrance/schedule source; never instantiates retained procedural world.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {national,metre,pixelsPerKm} from '../../../site/city2d-grid.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {crossesWater} from '../../../site/city2d-rebuild-links.js';
import {cityEntrance} from '../../../site/city2d-rebuild-metro-city.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {readArtifact,hash} from './artifact.mjs';
import {measuredExistingBlockDigest} from './existing-reblock-impact.mjs';
import {walkBoth} from './regional.mjs';
import {touches} from './land.mjs';
import {routeParentPin,routeJointProofV3,verifyExactRouteInventory} from './joint-reblock-route-receipts.mjs';
const routeSuppInventoryPin=Object.freeze({inventory:'834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e'});
const safety={sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualRoadAuthority:null,actualOperatingTraffic:null};
const ck=(a,m)=>{if(!a)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex');
const pt=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const rect=x=>Array.isArray(x)&&x.length===4&&x.every(Number.isFinite)&&x[2]>=0&&x[3]>=0;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const near=(p,r,cap=800)=>pt(p)&&Math.hypot(Math.max(r[0]-p[0],0,p[0]-r[0]-r[2]),Math.max(r[1]-p[1],0,p[1]-r[1]-r[3]))<=cap*metre;
const contact=(r,a,b)=>touches(a,b,r[0],r[1],r[0]+r[2],r[1]+r[3]);
const edgeRadius=e=>{const [i,j,d]=e,a=[streetX(i),streetY(j)],b=[streetX(i+1-d),streetY(j+d)];return [Math.min(a[0],b[0])-156,Math.min(a[1],b[1])-156,Math.abs(a[0]-b[0])+312,Math.abs(a[1]-b[1])+312];};
const sourceRoads=(view)=>new Set([...(view.footways?.roads??[]),...(view.metro?.links??[])].map(e=>streetId(...e)));
function exactRaw(path,digest){const raw=readFileSync(path);ck(sha(raw)===digest,'source raw bytes differ '+path);return raw}
function ring(b){let a=[];for(let i=b.i;i<b.i+b.nx;i++)a.push([i,b.j,0],[i,b.j+b.ny,0]);for(let j=b.j;j<b.j+b.ny;j++)a.push([b.i,j,1],[b.i+b.nx,j,1]);return a;}
function blockPairs(old,next,impact){
 const offsets=new Map(),pairs=[];
 for(const c of impact.changed){
  const p=old.places.find(x=>x.id===c.placeId),q=next.places.find(x=>x.id===c.placeId),offset=offsets.get(p.id)??{extra:0,last:-1};
  ck(p&&q&&c.blockIndex>offset.last,'unbound original allocation index');
  const r=p.blocks[c.blockIndex],a=readBlock(old,p,r),partCount=c.afterBlockDigests?.length??1,at=c.blockIndex+offset.extra,rs=q.blocks.slice(at,at+partCount),bs=rs.map(r=>readBlock(next,q,r));
  ck(rs.length===partCount&&[1,2].includes(partCount)&&same(bs.flatMap(b=>b.lots.map(l=>l.id)),a.lots.map(l=>l.id))&&measuredExistingBlockDigest(old,p,r)===c.beforeBlockDigest,'original lot/part digest differs');
  ck(same(rs.map(r=>measuredExistingBlockDigest(next,q,r)),c.afterBlockDigests??[c.afterBlockDigest]),'candidate part digest differs');
  if(c.afterBlockDigests)ck(same(c.originalSerial,[a.first,a.end])&&same(c.newSerialRanges,bs.map(b=>[b.first,b.end])),'actual serial range differs');
  offsets.set(p.id,{extra:offset.extra+partCount-1,last:c.blockIndex});pairs.push({a,bs});
 }
 return pairs;
}
function edgeProof(g,e,requireConnector=false){
 const seg=g.segment(...e);if(!seg||seg.lanes?.length!==2||seg.sidewalks?.length!==2)return null;
 if(requireConnector&&!seg.connector)return null;
 const walks=seg.sidewalks.map(r=>{if(!rect(r))return null;const [x,y,w,h]=r;return w>h?[[x+8,y+h/2],[x+w-8,y+h/2]]:[[x+w/2,y+8],[x+w/2,y+h-8]];});
 const lanes=seg.lanes.map(l=>l.points);
 if(lanes.some(q=>!Array.isArray(q)||q.length!==2||q.some(p=>!pt(p))||!g.clear(q[0],q[1],metre))||walks.some(q=>!q||!g.clear(q[0],q[1])||!g.clear(q[1],q[0])))return null;
 // Actual old two lane/sidewalk centre geometry is retained, not recast
 // as a new wider road or assigned a new segment ID.
 return {lanes:seg.lanes,sidewalks:seg.sidewalks,walks,crossings:seg.crossings,turns:seg.turns,restrictions:seg.restrictions};
}
function walkReceipt(g,a,b,budget){if(!pt(a)||!pt(b)||budget<0||budget>800||dist(a,b)>budget)return null;const arr=[];
 for(const [p,q] of [[a,b],[b,a]]){const r=g.walk(p,q,{limit:6000});if(!r||!r.points?.length||!same(r.points[0],p)||!same(r.points.at(-1),q)||r.points.some((t,k)=>!k?!g.clear(t):!g.clear(r.points[k-1],t))||!Number.isFinite(r.distanceM)||r.distanceM>budget||Math.abs(routeMetres(r.points)-r.distanceM)>1e-6)return null;arr.push(r)}
 if(walkBoth({...g,walk:(p,q)=>same(p,a)&&same(q,b)?arr[0]:same(p,b)&&same(q,a)?arr[1]:null},a,b,budget)===null)return null;return {forward:arr[0],return:arr[1]};
}
function fullRetainedGeometry(g,e,old){
 const id=streetId(...e),now=edgeProof(g,e,true);
 if(!now||!same(now.lanes,old.lanes)||!same(now.sidewalks,old.sidewalks)||!same(now.restrictions,old.restrictions)||!old.crossings.every(r=>now.crossings.some(x=>same(x,r))))return null;
 const addedCrossings=now.crossings.filter(r=>!old.crossings.some(x=>same(x,r))),lostTurns=old.turns.filter(t=>!now.turns.some(x=>same(x,t))),addedTurns=now.turns.filter(t=>!old.turns.some(x=>same(x,t)));
 const [i,j,d]=e,a=[i,j],b=[i+1-d,j+d],drive=[];
 for(const [p,q] of [[a,b],[b,a]]){const r=g.drive(p,q,{limit:6000});if(!r||!r.points?.length||!same(r.streets,[id])||r.points.some((v,k)=>k&&!g.clear(r.points[k-1],v,metre))||!Number.isFinite(r.distanceM)||Math.abs(routeMetres(r.points)-r.distanceM)>1e-6||r.distanceM>dist(old.lanes[0].points[0],old.lanes[0].points[1])*2)return null;drive.push(r)}
 const walks=old.walks.map(([p,q])=>walkReceipt(g,p,q,800));if(walks.some(x=>!x||![x.forward,x.return].every(t=>same(t.streets,[id]))))return null;
 return {oldEdge:e,oldId:id,oldGeometry:old,proposalGeometry:now,driveForward:drive[0],driveReturn:drive[1],sidewalkReturns:walks,addedCrossings,lostTurns,addedTurns,originalCrossingAndTurnAuthorityRequired:true,ownerReviewRequired:true,sourceProposalOnly:true,actualFormalRoadRetained:null};
}
function gateProof(view,g,door,entry,line){
 const l=view.locate(door);if(!l||!line)return null;
 let found=null;for(const s of line.stations)for(const e of [s,...s.exits??[]])if(e.id===entry){if(found)return null;found={s,e}}
 if(!found)return null;const {s,e}=found,lot=e.plotId&&view.locate(e.plotId);
 if(!lot||lot.district!==l.district||line.id.startsWith('xlt-')&&e.id.endsWith('-station'))return null;
 const city=!!(e===s&&e.hub&&cityEntrance(view,line.id,e.id));
 if(!city&&!view.at(...lot.point)?.stations?.some(x=>x.id===e.id&&same(x.point,e.point)))return null;
 if(!Number.isFinite(e.depthM)||!Array.isArray(e.access)||e.access.length<2||!e.access.every(pt)||!same(e.access[0],e.point))return null;
 const cap=800-e.depthM-Math.max(routeMetres(e.access),e.returnAccess?routeMetres(e.returnAccess):0);
 return {line:line.id,station:s.id,entry:e.id,door,l,point:e.point,budgetM:cap,walk:walkReceipt(g,l.point,e.point,cap)};
}
function timetable(line,from,to){if(from===to)return false;try{const l=compileMetroLine(line);return !!nextMetroDeparture(l,from,to,0)&&!!nextMetroDeparture(l,to,from,0)}catch{return false}}
function recoverShopping(candidate,baseGround,trial,patches){
 const view=openDistrict(candidate),lineBy=new Map((candidate.metro?.lines??[]).map(l=>[l.id,l])),ids=new Set(patches.map(p=>p.oldId)),areas=patches.map(p=>edgeRadius(p.oldEdge)),rows=[],blocked=[];
 if(!areas.length)return {rows,blocked,checked:0};
 const possible=(a,b)=>pt(a)&&pt(b)&&areas.some(r=>near(a,r)&&near(b,r));
 const uses=x=>[x?.forward,x?.return].filter(Boolean).some(q=>q.streets?.some(id=>ids.has(id)));
 // Additional painted crossings are not original authorized crossings.
 // We may show straight sidewalk/lanes only; a larger candidate route
 // must not traverse any prospective new crossing until its road owner.
 const unapproved=patches.flatMap(x=>x.addedCrossings),safe=x=>!!x&&[x.forward,x.return].every(p=>p.points.every((a,i)=>!i||!unapproved.some(r=>contact(r,p.points[i-1],a))));
 let checked=0;
 for(const [i,[a,b]] of (candidate.shopping?.walks??[]).entries()){
  const old=view.locate(a),next=view.locate(b);if(!old||!next||!possible(old.point,next.point))continue;checked++;
  if(walkReceipt(baseGround,old.point,next.point,800))continue;
  const newPath=walkReceipt(trial,old.point,next.point,800);
  if(newPath&&uses(newPath)&&safe(newPath))rows.push({kind:'shopping-walk',oldSlot:i,record:[a,b],path:newPath,unchangedDoorAndShop:true,originalRouteOwnerRequired:true});
  else blocked.push({kind:'shopping-walk',oldSlot:i,record:[a,b],reason:dist(old.point,next.point)>800?'same original addresses exceed budget':'missing bidirectional path even after old-edge proposal'});
 }
 const targets=new Map();
 for(const [i,q] of (candidate.shopping?.routes??[]).entries()){const [lineId,entry,exit,shop]=q,line=lineBy.get(lineId);
  if(!line)continue;
  const old=gateProof(view,baseGround,shop,exit,line),after=gateProof(view,trial,shop,exit,line);
  targets.set(i,{line,entry,exit,shop,old,after});
 }
 for(const [home,slot] of candidate.shopping?.doors??[]){
  const q=targets.get(slot),p=view.locate(home);if(!q||!p)continue;
  const a=q.line.stations.flatMap(s=>[s,...s.exits??[]]).find(s=>s.id===q.entry);
  if(!a||!possible(p.point,a.point)&&!(q.old&&!q.old.walk&&q.after?.walk&&uses(q.after.walk)))continue;checked++;
  const old=gateProof(view,baseGround,home,q.entry,q.line);
  if(old?.walk&&q.old?.walk&&timetable(q.line,old.station,q.old.station))continue;
  const after=gateProof(view,trial,home,q.entry,q.line);
  if(after?.walk&&q.after?.walk&&safe(after.walk)&&safe(q.after.walk)&&timetable(q.line,after.station,q.after.station)&&(uses(after.walk)||uses(q.after.walk)))rows.push({kind:'shopping-door',oldSlot:slot,originalHome:home,originalShop:q.shop,originalLine:q.line.id,originalEntry:q.entry,originalExit:q.exit,homeWalk:after.walk,shopWalk:q.after.walk,unchangedDoorAndShop:true,originalRouteOwnerRequired:true});
  else blocked.push({kind:'shopping-door',oldSlot:slot,originalHome:home,originalShop:q.shop,reason:after&&dist(p.point,after.point)>after.budgetM?'same original gate exceeds budget':'missing original gate/route after old-edge proposal'});
 }
 return {rows,blocked,checked};
}
function oldRoadProposal(old,next,impact,includeShopping=true){
 const ov=openDistrict(old),nv=openDistrict(next),og=streetGround(ov),ng=streetGround(nv),existing=sourceRoads(nv),pairs=blockPairs(old,next,impact),roads=new Map(),oldExtents=[],newExtents=[],oldLots=[],newLots=[];
 for(const {a,bs} of pairs){
  oldExtents.push(a.envelope);oldLots.push(...a.lots.map(l=>l.rect));
  for(const b of bs){newExtents.push(b.envelope);newLots.push(...b.lots.map(l=>l.rect));}
  for(const e of ring(a))roads.set(streetId(...e),e);
 }
 for(const c of impact.changes){if(rect(c.before?.bounds))oldExtents.push(c.before.bounds);if(rect(c.after?.bounds))newExtents.push(c.after.bounds);}
 const eligible=[],blocked=[];
 for(const [id,e] of roads){
  if(ng.segment(...e))continue;
  const original=edgeProof(og,e);if(!original){blocked.push({id,e,reason:'original ring segment not independently verified'});continue}
  if(existing.has(id)){blocked.push({id,e,reason:'existing source edge lost to new physical block, not a missing connector'});continue}
  if([...original.lanes.map(l=>l.points),...original.walks].some(([a,b])=>crossesWater(a,b))){blocked.push({id,e,reason:'original national water source requires bridge owner'});continue}
  eligible.push({id,e,original});
 }
 // Capture no shared road edits: this transient pure source object only
 // asks original geometry code whether the exact already-signed edge could
 // be retained via the existing certified local road schema. No owner
 // authorization or inferred retained native geometry, and no new IDs.
 let retained=eligible.slice(),passes=[],rounds=0,trial=ng;
 for(;;){rounds++;ck(rounds<=eligible.length+1,'proposal pruning did not advance');
  const candidate={...next,footways:{...next.footways,roads:[...(next.footways?.roads??[]),...retained.map(x=>x.e)]}};
  trial=streetGround(openDistrict(candidate));passes=[];
  const bad=[];for(const a of retained){const x=fullRetainedGeometry(trial,a.e,a.original);if(x)passes.push(x);else bad.push(a);}
  if(!bad.length)break;
  for(const a of bad)blocked.push({id:a.id,e:a.e,reason:'same old lane, sidewalk and both actual grid directions not proved by proposed original schema'});
  const rejected=new Set(bad.map(x=>x.id));retained=retained.filter(x=>!rejected.has(x.id));
 }
 const shopping=includeShopping?recoverShopping(next,ng,trial,passes):{rows:[],blocked:[],checked:0};
 return {district:old.district,sourceOnly:true,originalMissingRings:eligible.length+blocked.filter(x=>!eligible.some(a=>a.id===x.id)).length,eligible:eligible.length,rounds,retainedProposals:passes,blocked,shopping,oldExtents,newExtents,oldLots,newLots,formalRoadOwnerRequired:true};
}
// Source corridor path is a planning trace, not asserted actual
// lane/rail/airspace. Distinguish original-only, proposed-only, both and
// visible building footprint contact; air's horizontal projection is
// neither a street conflict nor proof of air service.
function classifyCorridors(transport,geo){
 const rows=[];
 for(const source of transport.routes??[]){
  if(!Array.isArray(source.path)||source.path.length<2||!source.path.every(pt))continue;
  const path=source.path.map(p=>p.map(v=>v*pixelsPerKm)),contacts=[];
  for(const d of geo){
   const touched=(rects)=>rects.some(r=>path.some((p,i)=>i>0&&contact(r,path[i-1],p)));
   const old=touched(d.oldExtents),next=touched(d.newExtents);if(!old&&!next)continue;
   contacts.push({district:d.district,oldEnvelope:old,newEnvelope:next,oldSolid:touched(d.oldLots),newSolid:touched(d.newLots)});
  }
  if(contacts.length)rows.push({id:source.id,mode:source.mode,sourcePathDigest:hash(path),contacts,groundConflictStatus:source.mode==='航空'?'horizontal-air-projection-only':contacts.some(x=>x.newSolid)?'planning-trace-contacts-new-solid-owner-check':'planning-trace-envelope-only-owner-check',actualPhysicalRoute:null,ownerReviewRequired:true});
 }
 return rows;
}
export function reviewExactOldRingRetention({parentRoot,priorDraftRoot,supplementRoot=null,onDistrict=null}={}){
 ck(national&&metre===24&&parentRoot&&priorDraftRoot&&(onDistrict===null||typeof onDistrict==='function'),'exact national source required');
 const parent=readArtifact(parentRoot,routeParentPin),m=parent.manifest,prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3);
 const inv=supplementRoot?JSON.parse(exactRaw(join(supplementRoot,'draft-inventory.json'),routeSuppInventoryPin.inventory)):prior;
 const transport=JSON.parse(readFileSync(new URL('../../../design/world/transport-network.json',import.meta.url))),hydro=JSON.parse(readFileSync(new URL('../../../design/world/hydrology.json',import.meta.url)));
 ck(hash(transport)===m.transportDigest&&hash(hydro)===m.waterDigest,'actual source water/transport differs');
 const geo=[],districts=[],kinds={};
 for(const row of inv.rows){
  const r=m.districts.find(x=>x.id===row.district),p=prior.rows.find(x=>x.district===row.district);ck(r&&p&&r.digest===row.originalDigest&&(!supplementRoot||p.unsignedCandidateDigest===row.priorCandidateDigest),'unverified exact row');
  if(row.unsignedCandidateDigest===row.originalDigest||supplementRoot&&row.source==='exact inherited V3')continue;
  const root=supplementRoot??priorDraftRoot,wpath=supplementRoot?'new-reviews':'reviews',o=JSON.parse(exactRaw(join(parentRoot,'districts',row.district+'.json'),r.digest)),n=JSON.parse(exactRaw(join(root,'changed-districts',row.district+'.json'),row.unsignedCandidateDigest)),w=JSON.parse(exactRaw(join(root,wpath,row.district+'.json'),row.reviewDigest)),impact=w.review;
  ck(impact?.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.previousDigest===r.digest&&impact.candidateDigest===row.unsignedCandidateDigest,'unbound exact route source');
  const d=oldRoadProposal(o,n,impact);
  geo.push({district:d.district,oldExtents:d.oldExtents,newExtents:d.newExtents,oldLots:d.oldLots,newLots:d.newLots});
  const {oldExtents,newExtents,oldLots,newLots,...r0}=d;
  for(const b of r0.blocked)kinds[b.reason]=(kinds[b.reason]??0)+1;
  const summary={district:d.district,oldCandidateDigest:row.unsignedCandidateDigest,receiptDigest:hash(r0),missing:d.originalMissingRings,proposed:d.retainedProposals.length,blocked:d.blocked.length,shoppingChecked:d.shopping.checked,shoppingProposed:d.shopping.rows.length,shoppingBlocked:d.shopping.blocked.length};
  if(onDistrict)onDistrict(structuredClone(r0),Object.freeze({...summary}));
  districts.push(summary);
 }
 const sourceContacts=classifyCorridors(transport,geo);
 const count=(k)=>districts.reduce((n,x)=>n+x[k],0);
 ck(districts.length===(supplementRoot?27:287)&&count('missing')===count('proposed')+count('blocked'),'incomplete actual road proposal review');
 if(!supplementRoot)ck(count('missing')===1011&&sourceContacts.length===29,'original measured route gap count differs');
 return {...safety,scope:'original-existing-ring-source-preservation-proposals-v1',parentPin:routeParentPin,inputInventory:supplementRoot?routeSuppInventoryPin.inventory:routeJointProofV3.inventorySha256,changedDistricts:districts.length,originalMissingRings:count('missing'),proposedRings:count('proposed'),straightGeometryOnly:true,originalCrossingAndTurnOwnerRequired:true,blockedRings:count('blocked'),blockedReasons:kinds,shoppingChecked:count('shoppingChecked'),shoppingProposed:count('shoppingProposed'),shoppingBlocked:count('shoppingBlocked'),districts,sourceContacts,originalRouteIdentityUnchanged:true,completeNationwideRouteProof:false};
}

// Alternative shopping access stays on the actual unsigned candidate's
// original built graph; neither an unapproved road from the other proposal
// nor a freshly invented gate/shop/line participates. The signed original
// household and same shop are never replaced. A changed assignment is an
// explicit source-owner proposal, not a runtime booking.
function shoppingAlternatives(old,next,impact,categories){
 const v=openDistrict(next),g=streetGround(v),pairs=blockPairs(old,next,impact),extents=[],ids=new Set(),ref=impact.routeImpact.beforeRefs;
 for(const p of pairs){extents.push(p.a.envelope,...p.bs.map(b=>b.envelope));for(const l of p.a.lots)ids.add(l.id);}
 for(const c of impact.changes){if(rect(c.before?.bounds))extents.push(c.before.bounds);if(rect(c.after?.bounds))extents.push(c.after.bounds);ids.add(c.id);}
 const marked=(section,group,i)=>ref.some(x=>x.section===section&&x.group===group&&(x.index===null||x.index===i));
 const nearBoth=(a,b)=>pt(a)&&pt(b)&&extents.some(r=>near(a,r)&&near(b,r));
 const lineBy=new Map((next.metro?.lines??[]).map(x=>[x.id,x])),slots=new Map(),targets=new Map(),byShop=new Map(),gatesBy=new Map(),gateCache=new Map(),proposals=[],blocked=[],counts={shoppingRoutesChecked:0,shoppingRoutesFailed:0,shoppingDoorChecked:0,shoppingDoorFailed:0,shoppingWalkChecked:0,shoppingWalkFailed:0};
 for(const [home,slot] of next.shopping?.doors??[]){if(!slots.has(slot))slots.set(slot,[]);slots.get(slot).push(home)}
 for(const [i,tuple] of (next.shopping?.routes??[]).entries()){
  const [line,entry,exit,shop]=tuple,r=lineBy.get(line);if(!byShop.has(shop))byShop.set(shop,[]);byShop.get(shop).push({i,tuple,line:r});
  if(!r)continue;
  const m=new Map();for(const s of r.stations)for(const p of [s,...s.exits??[]]){ck(!m.has(p.id),'ambiguous original gate ID');m.set(p.id,{s,p})}gatesBy.set(r.id,m);
 }
 const gates=(l)=>gatesBy.get(l.id)??new Map();
 function cached(door,id,line){const k=door+'\0'+line.id+'\0'+id;if(gateCache.has(k))return gateCache.get(k);const q=gateProof(v,g,door,id,line);gateCache.set(k,q);return q;}
 const plain=x=>x&&({door:x.door,line:x.line,station:x.station,entry:x.entry,point:x.point,budgetM:x.budgetM,walk:x.walk});
 function trySameShop(home,shop,originalLine){
  const a=v.locate(home),b=v.locate(shop);if(!a||!b)return null;
  const direct=walkReceipt(g,a.point,b.point,800);
  if(direct)return {kind:'exact-same-shop-direct-walk',home,shop,walk:direct,originalRouteOwnerRequired:true,formalAssignmentChanged:false};
  const lineIds=new Set(byShop.get(shop)?.map(x=>x.line?.id).filter(Boolean)??[]);if(originalLine)lineIds.add(originalLine.id);
  const choices=[];
  for(const id of lineIds){const line=lineBy.get(id);
   if(!line)continue;
   const from=[],to=[];
   // Cheap exact lower-bound and ownership filter before any path search.
   for(const [k,x] of gates(line)){if(dist(a.point,x.p.point)<=800){const f=cached(home,k,line);if(f?.walk)from.push(f);}
    if(dist(b.point,x.p.point)<=800){const t=cached(shop,k,line);if(t?.walk)to.push(t);}}
   for(const f of from)for(const t of to){if(!timetable(line,f.station,t.station))continue;
    const tuple=[line.id,f.entry,t.entry,shop],oldSlot=(byShop.get(shop)??[]).find(r=>same(r.tuple,tuple))?.i??null;
    const measured=(x)=>Math.max(x.walk.forward.distanceM,x.walk.return.distanceM)+800-x.budgetM;
    choices.push({kind:'exact-same-shop-existing-stations',home,shop,originalRouteOwnerRequired:true,formalAssignmentChanged:false,line:line.id,entry:f.entry,exit:t.entry,prospectiveTuple:tuple,existingRouteSlot:oldSlot,entryAccess:plain(f),exitAccess:plain(t),score:measured(f)+measured(t)});
   }
  }
  choices.sort((a,b)=>a.score-b.score||JSON.stringify(a.prospectiveTuple).localeCompare(JSON.stringify(b.prospectiveTuple)));
  return choices[0]??null;
 }
 const record=(type,id,original,home,shop,line)=>{
  const alt=trySameShop(home,shop,line);
  if(alt)proposals.push({type,id,original,originalRecordDigest:hash(original),proposal:{...alt,sourceOnly:true,mayActivate:false,authorizesWrite:false,actualOperatingService:null},preservesExactHomeAndShop:true});
  else blocked.push({type,id,originalRecordDigest:hash(original),home,shop,reason:'no verified same-shop direct or existing signed line/gate alternative within original 800m per-access budget'});
 };
 if(categories.has('door'))for(const [i,q] of (next.shopping?.routes??[]).entries()){
  const [lid,entry,exit,shop]=q,line=lineBy.get(lid),a=line&&gates(line).get(entry),b=line&&gates(line).get(exit),retail=v.locate(shop);
  const targetAffected=marked('shopping','routes',i)||ids.has(shop)||nearBoth(retail?.point,b?.p.point);
  const assignments=(slots.get(i)??[]).filter(home=>targetAffected||ids.has(home)||nearBoth(v.locate(home)?.point,a?.p.point));
  if(!targetAffected&&!assignments.length)continue;
  counts.shoppingRoutesChecked++;
  const target=line?cached(shop,exit,line):null,returnService=!!a&&!!b&&timetable(line,a.s.id,b.s.id);
  if(!target?.walk||!returnService)counts.shoppingRoutesFailed++;
  for(const home of assignments){counts.shoppingDoorChecked++;const from=line?cached(home,entry,line):null;if(from?.walk&&target?.walk&&returnService)continue;
   counts.shoppingDoorFailed++;record('shopping-door',home,[home,i],home,shop,line);
  }
 }
 if(categories.has('walk'))for(const [i,q] of (next.shopping?.walks??[]).entries()){
  const [a,b]=q,home=v.locate(a),shop=v.locate(b);
  if(!marked('shopping','walks',i)&&!ids.has(a)&&!ids.has(b)&&!nearBoth(home?.point,shop?.point))continue;
  counts.shoppingWalkChecked++;
  if(home&&shop&&walkReceipt(g,home.point,shop.point,800))continue;
  counts.shoppingWalkFailed++;record('shopping-walk',String(i),q,a,b,null);
 }
 return {...safety,district:old.district,scope:'same-original-household-shop-source-route-alternatives',counts,proposals,blocked,formalOriginalShoppingAssignmentChanged:false};
}
export function reviewExactShoppingAlternatives({parentRoot,priorDraftRoot,supplementRoot=null,onDistrict=null,categories=['door','walk']}={}){
 const selected=new Set(categories);ck(national&&metre===24&&parentRoot&&priorDraftRoot&&(onDistrict===null||typeof onDistrict==='function')&&Array.isArray(categories)&&categories.length===selected.size&&selected.size>0&&[...selected].every(x=>['door','walk'].includes(x)),'exact national source/categories required');
 const parent=readArtifact(parentRoot,routeParentPin),m=parent.manifest,prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3),inv=supplementRoot?JSON.parse(exactRaw(join(supplementRoot,'draft-inventory.json'),routeSuppInventoryPin.inventory)):prior;
 const totals={},districts=[],kinds={};
 for(const row of inv.rows){
  const r=m.districts.find(x=>x.id===row.district),p=prior.rows.find(x=>x.district===row.district);ck(r&&p&&r.digest===row.originalDigest&&(!supplementRoot||p.unsignedCandidateDigest===row.priorCandidateDigest),'unverified original/prior input');
  if(row.unsignedCandidateDigest===row.originalDigest||supplementRoot&&row.source==='exact inherited V3')continue;
  const root=supplementRoot??priorDraftRoot,wpath=supplementRoot?'new-reviews':'reviews',o=JSON.parse(exactRaw(join(parentRoot,'districts',row.district+'.json'),r.digest)),n=JSON.parse(exactRaw(join(root,'changed-districts',row.district+'.json'),row.unsignedCandidateDigest)),w=JSON.parse(exactRaw(join(root,wpath,row.district+'.json'),row.reviewDigest)),impact=w.review;
  ck(impact?.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.previousDigest===r.digest&&impact.candidateDigest===row.unsignedCandidateDigest,'unbound exact source');
  const d=shoppingAlternatives(o,n,impact,selected);
  for(const [k,v] of Object.entries(d.counts))totals[k]=(totals[k]??0)+v;
  for(const x of d.proposals)kinds[x.proposal.kind]=(kinds[x.proposal.kind]??0)+1;
  totals.proposed=(totals.proposed??0)+d.proposals.length;totals.blocked=(totals.blocked??0)+d.blocked.length;
  const summary={district:d.district,receiptDigest:hash(d),counts:d.counts,proposed:d.proposals.length,blocked:d.blocked.length};districts.push(summary);
  if(onDistrict)onDistrict(structuredClone(d),Object.freeze({...summary,counts:Object.freeze({...summary.counts})}));
 }
 ck(districts.length===(supplementRoot?27:287)&&totals.shoppingDoorFailed+totals.shoppingWalkFailed===totals.proposed+totals.blocked,'incomplete exact shopping alternatives');
 return {...safety,scope:'same-original-shop-existing-gate-alternative-proposals-v1',parentPin:routeParentPin,inputInventory:supplementRoot?routeSuppInventoryPin.inventory:routeJointProofV3.inventorySha256,changedDistricts:districts.length,counts:totals,proposalKinds:kinds,districts,...(selected.size===1?{partialCategories:[...selected]}:{}),completeNationwideRouteProof:false};
}

// Localize only exact originally-unretained roads. All existing geometry tests remain default.
import {clip} from '../../../site/city2d-rebuild-physics.js';
export function reviewExactOriginalRingBlockers({parentRoot,priorDraftRoot,supplementRoot=null}){
 const parent=readArtifact(parentRoot,routeParentPin),m=parent.manifest,prior=verifyExactRouteInventory(readFileSync(join(priorDraftRoot,'draft-inventory.json')),routeJointProofV3),inv=supplementRoot?JSON.parse(exactRaw(join(supplementRoot,'draft-inventory.json'),routeSuppInventoryPin.inventory)):prior;
 const rows=[],counts={districts:0,blocked:0,originalUnproven:0,oldSourceExisting:0,water:0,proposalGeometryFailed:0,actualNewSolid:0,actualCandidatePhysicalClear:0},local={};
 for(const row of inv.rows){
  const r=m.districts.find(x=>x.id===row.district),p=prior.rows.find(x=>x.district===row.district);ck(r&&p&&r.digest===row.originalDigest&&(!supplementRoot||p.unsignedCandidateDigest===row.priorCandidateDigest),'unverified original/prior input');
  if(row.unsignedCandidateDigest===row.originalDigest||supplementRoot&&row.source==='exact inherited V3')continue;counts.districts++;
  const root=supplementRoot??priorDraftRoot,wpath=supplementRoot?'new-reviews':'reviews',o=JSON.parse(exactRaw(join(parentRoot,'districts',row.district+'.json'),r.digest)),n=JSON.parse(exactRaw(join(root,'changed-districts',row.district+'.json'),row.unsignedCandidateDigest)),w=JSON.parse(exactRaw(join(root,wpath,row.district+'.json'),row.reviewDigest)),impact=w.review;
  ck(impact?.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false&&impact.previousDigest===r.digest&&impact.candidateDigest===row.unsignedCandidateDigest,'unbound exact source');
  const d=oldRoadProposal(o,n,impact,false);if(!d.blocked.length)continue;
  const ov=openDistrict(o),nv=openDistrict(n),og=streetGround(ov),ng=streetGround(nv),pairs=blockPairs(o,n,impact),newLots=pairs.flatMap(({a,bs})=>bs.flatMap(b=>b.lots.map(l=>({id:l.id,oldRect:a.lots.find(x=>x.id===l.id)?.rect,newRect:l.rect,oldBlock:a.envelope,newBlock:b.envelope}))));
  for(const b of d.blocked){
   counts.blocked++;if(b.reason.startsWith('original ring segment'))counts.originalUnproven++;else if(b.reason.startsWith('existing source'))counts.oldSourceExisting++;else if(b.reason.startsWith('original national'))counts.water++;else counts.proposalGeometryFailed++;
   const g=edgeProof(og,b.e),legs=g?[...g.lanes.map(l=>({pts:l.points,radius:metre,kind:'lane'})),...g.walks.map(pts=>({pts,radius:8,kind:'sidewalk'}))]:[];
   const solid=[];
   for(const q of newLots){if(!q.oldRect||same(q.oldRect,q.newRect))continue;const hit=legs.filter(({pts,radius})=>clip(q.newRect,...pts,radius)&&!clip(q.oldRect,...pts,radius));if(hit.length)solid.push({id:q.id,oldRect:q.oldRect,newRect:q.newRect,oldBlock:q.oldBlock,newBlock:q.newBlock,kinds:[...new Set(hit.map(x=>x.kind))]});}
   if(solid.length)counts.actualNewSolid++;
   const clear=!!g&&legs.every(({pts,radius})=>ng.clear(...pts,radius)&&ng.clear(...pts.toReversed(),radius));if(clear)counts.actualCandidatePhysicalClear++;
   const record={district:d.district,id:b.id,edge:b.e,reason:b.reason,oldGeometryVerified:!!g,candidatePhysicalClear:clear,newSolidContacts:solid,existingSource:sourceRoads(nv).has(b.id),originalGeometryDigest:g?hash(g):null,actualRoadAuthority:null};
   rows.push(record);local[record.reason]=(local[record.reason]??0)+1;
  }
 }
 ck(counts.districts===(supplementRoot?27:287),'incomplete original route source');
 return {counts,rows,local,actualRoadAuthority:null,mayActivate:false};
}
