// Source-only independent continuation for exact #2451 unresolved schools.
// Preserve every fixed whole-campus / institution proposal and all original
// signed buildings/roads, and reuse native school, plot, land and walk owners.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {national,metre as m,across,deep,streetRow} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,sideSetback,frontSetback,rearGap,pitch,layoutBlock,fromFloor} from '../../../site/city2d-rebuild-block.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {landIndex,siteConstraints,surface} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {hash} from './artifact.mjs';
import {retainedWorld,surveyTiles} from './settlement-audit.mjs';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {buildSignedSchoolSurfaceBarrierIndex} from './school-campus-land-preflight.mjs';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const sourceRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
const landBlobs={'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a',
 'settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'};
const proofDigests=Object.freeze({
 school:'bdff4923a9834629a2082cf6b00be4ccff8e206ff56baa6fd630227026021b75',
 institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',
 joint:'b83ccc17674e84569350aa2127875e5e1f8db0faa0ea613dcf0a7e0e885bb035',
 additionalInstitution:'88ed377760fd337993a499c565fa8f8ddea6df9021a253ba878bd91c939d7a85'
});
const pendingRights=Object.freeze({actualLandRights:null,actualPublicRoadConnection:null,actualCampusAccess:null,
 actualPlacement:null,actualTitleAndLeases:null,actualOperatingCapacity:null,formalWriteAuthorized:false,mayActivate:false});
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const sourceGeometryRef='97e0a46f544e01a3cdbb9106f3299f390490be00',sourceBarrierRef='3f8337f05e92cbd448813c92dc3ef54f8463a970';
function verifySourceModules(){
 for(const [name,ref] of [['school-campus-native-candidate.mjs',sourceGeometryRef],['school-campus-site-review.mjs',sourceGeometryRef],['school-campus-land-preflight.mjs',sourceBarrierRef]]){
  const path='development/map-versioning/rebuild/'+name,bytes=readFileSync(join(root,path));
  const original=execFileSync('git',['show',ref+':'+path],{cwd:root,maxBuffer:8*1024*1024});
  if(bytes.equals(original))continue;
  // The independent #2455 provenance guard is accepted only for this
  // one boundary wrapper; it does not change geometry or prior proof.
  if(name==='school-campus-site-review.mjs'){
   const guard=execFileSync('git',['show','426cf987cdbbc7708a4b9eb0e6e704f1e9bfeeef:'+path],{cwd:root,maxBuffer:8*1024*1024});
   if(bytes.equals(guard))continue;
  }
  throw Error('reviewed original school geometry/barrier source differs '+name);
 }
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const samePoint=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a.every((v,i)=>Math.abs(v-b[i])<1e-6);
const samePin=p=>Object.entries(expectedSchoolSourcePin).every(([k,v])=>p?.[k]===v);
const validGrid=([i,j,nx,ny])=>[i,j,nx,ny].every(Number.isSafeInteger)&&i>0&&j>0&&nx>0&&ny>0&&nx<=12&&ny<=12&&i+nx<across-1&&j+ny<deep-1;
const cells=([i,j,nx,ny])=>{const ids=[];for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)ids.push(y*across+x);return ids;};
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
const insidePoint=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const area=r=>r[2]*r[3]/m**2;
const inner=q=>{const [x,y,w,h]=streetRect(...q);return [x+sideSetback,y+sideSetback,w-2*sideSetback,h-2*sideSetback];};
const maxWalk={school:400,'primary-school':250,'lower-secondary-school':400,'upper-secondary-school':600};
function world(name){
 const ref=sourceRef+':design/world/'+name,git=(args,opts={})=>execFileSync('git',args,{cwd:root,maxBuffer:128*1024*1024,...opts});
 if(landBlobs[name])check(git(['rev-parse',ref],{encoding:'utf8'}).trim()===landBlobs[name],'original land blob differs '+name);
 return JSON.parse(git(['show',ref]));
}
function proof(path,key){
 const bytes=readFileSync(path);
 check(createHash('sha256').update(bytes).digest('hex')===proofDigests[key],'wrong exact prior candidate proof '+key);
 const body=JSON.parse(bytes);check(samePin(body.pin)&&body.formalWriteAuthorized===false&&
 (key==='institution'?body.activationEligible===false&&body.constructionEligible===false:body.mayActivate===false),'incompatible prior candidate proof');
 return body;
}
export function loadFixedCampusReservations({schoolFile,institutionFile,jointFile,
 extraFile=join(root,'development/map-versioning/rebuild/evidence/remaining-institution-site-reservations-v1.json'),extraRaw}){
 const school=proof(schoolFile,'school'),institution=proof(institutionFile,'institution'),joint=proof(jointFile,'joint');
 check(joint.originalProofDigests.school===proofDigests.school&&joint.originalProofDigests.institution===proofDigests.institution,
  'joint proof does not select these exact inputs');
 const found=new Map();
 function add(id,district,q){
  check(!found.has(id)&&validGrid(q),'duplicate/invalid fixed prior placement');found.set(id,{id,district,q:[...q]});
 }
 for(const d of school.districts)for(const r of d.rows)if(r.state==='whole-campus-relocation-geometric-candidate')
  add('school:'+r.sourceId,d.district,r.candidate.q);
 const schoolCount=found.size;
 for(const d of institution.districts)for(const p of d.plans)if(p.candidateBlock)
  add('institution:'+p.blockKey,d.district,p.candidateBlock.slice(0,4));
 check(schoolCount===1822&&found.size-schoolCount===464,'fixed prior counts differ');
 const replaced=new Set();
 for(const d of joint.districts)for(const picked of d.selected){
  const old=found.get(picked.id),q=picked.option.q;
  check(old&&old.district===d.district&&!replaced.has(old.id)&&validGrid(q),'invalid joint reservation override');
  old.q=[...q];replaced.add(old.id);
 }
 check(replaced.size===joint.affected&&joint.unaffectedInstitution+joint.unaffectedSchool+replaced.size===found.size,'joint selection coverage differs');
 const extraBytes=extraRaw===undefined?readFileSync(extraFile):Buffer.from(extraRaw);
 check(createHash('sha256').update(extraBytes).digest('hex')===proofDigests.additionalInstitution,'wrong exact additional institution proof');
 const extra=JSON.parse(extraBytes);
 check(extra.scope==='unsigned-reservation-continuation-148-149-v1'&&samePin(extra.parentPin)&&extra.mayActivate===false&&extra.authorizesWrite===false&&
 extra.priorReports.school===proofDigests.school&&extra.priorReports.institution===proofDigests.institution&&extra.priorReports.joint===proofDigests.joint&&
 extra.sourceResultSha==='e1e02c42b90402ebc8e5940c5613bdf716d4b939570be78f9bb4cb4c04cf21c7'&&extra.reservations.length===148,'invalid exact additional institution receipt');
 let componentCount=0;
 for(const e of extra.reservations){
  check(typeof e.blockKey==='string'&&typeof e.district==='string'&&Array.isArray(e.componentBlocks)&&e.componentBlocks.length&&Array.isArray(e.targets)&&e.targets.length,'invalid additional institution reservation');
  add('institution:'+e.blockKey,e.district,e.q);const row=found.get('institution:'+e.blockKey);row.protectWhole=true;
  const parentCells=new Set(cells(row.q)),parts=new Set();
  for(const block of e.componentBlocks){check(validGrid(block),'invalid additional institution component');componentCount++;for(const k of cells(block)){check(parentCells.has(k)&&!parts.has(k),'additional institution component not disjoint within its exact reservation');parts.add(k);}}
  check(parts.size===parentCells.size,'additional institution reservation component partition incomplete');
 }
 check(componentCount===178,'additional institution component count differs');
 const occupied=new Map();
 for(const r of found.values())for(const cell of cells(r.q)){
  check(!occupied.has(cell),'fixed source joint overlap');occupied.set(cell,r.id);
 }
 const blocked=school.districts.flatMap(d=>d.rows.filter(r=>r.state==='campus-land-or-explicit-migration-required'));
 const priority=blocked.filter(r=>r.oldOccupied<r.searched);
 check(blocked.length===3392&&priority.length===2720&&school.observed===5214&&school.seats===4431900,'school continuation scope differs');
 return {school,reservations:[...found.values()],proofDigests,counts:{school:1822,institution:464,additionalInstitution:148,total:2434,jointOverrides:replaced.size,
  blocked:3392,priority:2720}};
}
function rowAt(y){let j=streetRow(y);while(streetY(j)>y)j--;while(streetY(j+1)<=y)j++;return j;}
function* ring(i,j,radius){
 for(let r=0;r<=radius;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)
  if(Math.max(Math.abs(dx),Math.abs(dy))===r)yield [i+dx,j+dy];
}
function candidateGridSize(spec,facing){
 const horizontal=facing==='N'||facing==='S';
 const frontage=pitch(spec)+2*sideSetback,depth=spec.depth+frontSetback+rearGap+sideSetback;
 return horizontal?[Math.ceil(frontage/840),Math.ceil((depth+160)/720)]:
  [Math.ceil(depth/840),Math.ceil((frontage+160)/720)];
}
function proposalLot(q,spec,facing,id){
 const vertical=facing==='W'||facing==='E',first=facing==='W'||facing==='N';
 const building={id,spec};
 const block=layoutBlock(streetRect(...q),vertical,first?[building]:[],first?[]:[building]);
 const lot=block.lots[0];
 return {...lot,proposedNativeLocalLayout:{roads:block.roads,walks:block.walks,crossings:block.crossings,
  aprons:block.aprons,parkingGeometry:lot.bays,actualNewRoadAuthority:null,actualParkingAssignments:null}};
}
function originalCorner(q,lot,ground){
 const [i,j,nx,ny]=q,[x,y,w,h]=streetRect(...q),f=lot.facing;
 if(f==='N'||f==='S'){
  const left=Math.abs(lot.corner[0]-x)<Math.abs(lot.corner[0]-(x+w));
  return ground.footCorner(left?i:i+nx,f==='N'?j:j+ny,left?1:-1,f==='N'?1:-1);
 }
 const top=Math.abs(lot.corner[1]-y)<Math.abs(lot.corner[1]-(y+h));
 return ground.footCorner(f==='W'?i:i+nx,top?j:j+ny,f==='W'?1:-1,top?1:-1);
}
function pathWithinSignedDistrict(path,surface,radius=8){
 return path.every((b,i)=>{const a=path[Math.max(0,i-1)];return surface.contains([Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,
  Math.abs(a[0]-b[0])+2*radius,Math.abs(a[1]-b[1])+2*radius]);});
}
function pathHits(path,r,radius=8){return path.some((q,i)=>i>0&&clip(r,path[i-1],q,radius));}
function possibleWalk(ground,school,lot,q,limit,fixedInner,districtSurface,routeCache,priorAcceptedLayouts){
 const origin=school.point,anchor=originalCorner(q,lot,ground);
 if(!anchor||dist(origin,anchor)>limit||dist(anchor,lot.corner)>3||
  !ground.clear(anchor,lot.corner,8)||!ground.anchors(anchor).length)return null;
 // Pure, single-original-school memo: different component/facing candidates
 // often share exactly the same original foot corner. The static ground and
 // fixed parcel list are immutable until this school completes its allocation.
 const key=anchor.join(',');
 if(!routeCache.has(key)){
  const forward=ground.walk(origin,anchor,{limit:2500}),reverse=ground.walk(anchor,origin,{limit:2500});
  const valid=forward&&reverse&&samePoint(forward.points[0],origin)&&samePoint(forward.points.at(-1),anchor)&&
   samePoint(reverse.points[0],anchor)&&samePoint(reverse.points.at(-1),origin)&&
   Math.abs(routeMetres(forward.points)-forward.distanceM)<=1e-6&&Math.abs(routeMetres(reverse.points)-reverse.distanceM)<=1e-6&&
   pathWithinSignedDistrict(forward.points,districtSurface)&&pathWithinSignedDistrict(reverse.points,districtSurface);
  routeCache.set(key,valid?{forward,reverse}:null);
 }
 const nativeRoute=routeCache.get(key);if(!nativeRoute)return null;
 const {forward,reverse}=nativeRoute;
 const connector=[anchor,lot.corner,lot.sidewalk,lot.point];
 const ownPaths=[forward.points,reverse.points,connector];
 if(ownPaths.some(path=>lot.proposedNativeLocalLayout.parkingGeometry.some(r=>pathHits(path,r)))||
   priorAcceptedLayouts.some(layout=>ownPaths.some(path=>layout.parkingGeometry.some(r=>pathHits(path,r)))||layout.roads.some(r=>pathHits(connector,r))))return null;
 const geometryDistance=routeMetres(connector);
 if(Math.max(forward.distanceM,reverse.distanceM)+geometryDistance>limit)return null;
 if(!connector.every(p=>insidePoint(p,streetRect(...q))||samePoint(p,anchor))||
  pathHits(connector,lot.rect)||[...lot.proposedNativeLocalLayout.roads,...lot.proposedNativeLocalLayout.parkingGeometry].some(r=>pathHits(connector,r))||[forward.points,reverse.points].some(path=>pathHits(path,inner(q))||pathHits(path,lot.rect)||
    fixedInner.some(r=>pathHits(path,r))))return null;
 // A future same-side connector may require a new signed transition;
 // the original route to its existing physical corner is fully proved.
 // It never causes the new doorstep to be treated as an existing door.
 if(!pathWithinSignedDistrict(connector,districtSurface))return null;
 return {actualExistingCorner:anchor,originalForward:{points:forward.points,distanceM:forward.distanceM,streets:forward.streets},
  originalReverse:{points:reverse.points,distanceM:reverse.distanceM,streets:reverse.streets},
  proposedSameSideConnector:connector,proposedConnectorDistanceM:geometryDistance,
  actualNewDoorAccess:null,actualPublicRoadConnection:null};
}
function dimensions(c,kind){
 if(kind==='wing')return {frontage:c.support.spec.frontage,depth:c.support.spec.depth};
 if(kind==='gym')return {frontage:c.sports.spec.frontage,depth:c.sports.spec.depth};
 const r=c.campus.spaces[kind].localRect;return {frontage:r[2],depth:r[3]};
}
function projectRect(lot,r){
 const [x,y,w,h]=r,a=fromFloor(lot,[x,y]),b=fromFloor(lot,[x+w,y+h]);
 return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
}
function physical(c,kind,lot){
 if(kind==='wing')return {geometrySource:'native-school-support-measured-v1',spec:c.support.spec,levels:c.support.levels,
  metrics:c.support.metrics,designDiningSeats:c.support.designDiningSeats,academicSeatsAdded:0};
 if(kind==='gym')return {geometrySource:'native-sports-service-floor',spec:c.sports.spec,plan:c.sports.geometry,
  metrics:c.sports.metrics,designTrainingPlaces:c.sports.designTrainingPlaces,academicSeatsAdded:0};
 const f=c.outdoor[kind],base=c.campus.spaces[kind].localRect;
 const local=r=>[r[0]-base[0],r[1]-base[1],r[2],r[3]];
 const p=local(f.surface.playingSurface.localRect),walks=f.surface.perimeterWalks.map(w=>local(w.localRect));
 return {geometrySource:'native-school-outdoor-measured-v1',use:f.use,
  playingSurface:{localRect:p,worldProposal:projectRect(lot,p),areaM2:area(p)},
  perimeterWalks:walks.map(r=>({localRect:r,worldProposal:projectRect(lot,r),areaM2:area(r)})),
  centreMarking:[fromFloor(lot,[p[0],p[1]+p[3]/2]),fromFloor(lot,[p[0]+p[2],p[1]+p[3]/2])],
  academicSeatsAdded:0};
}
function routeThroughOption(route,option){
 const layout=option.lot.proposedNativeLocalLayout;
 return [route.originalForward.points,route.originalReverse.points,route.proposedSameSideConnector].some(p=>pathHits(p,inner(option.q))||pathHits(p,option.lot.rect)||layout.parkingGeometry.some(r=>pathHits(p,r)))||
  layout.roads.some(r=>pathHits(route.proposedSameSideConnector,r));
}
function chooseComplete(byKind){
 const kinds=Object.keys(byKind).sort((a,b)=>byKind[a].length-byKind[b].length||a.localeCompare(b));
 let visited=0,selected=null;
 function step(picked,used,n){
  if(++visited>25000)return;
  if(n===kinds.length){selected=picked;return;}
  for(const option of byKind[kinds[n]]){
   const use=cells(option.q);
   if(use.some(x=>used.has(x))||picked.some(q=>routeThroughOption(option.walk,q)||routeThroughOption(q.walk,option)))continue;
   step([...picked,option],new Set([...used,...use]),n+1);
   if(selected)return;
  }
 }
 step([],new Set(),0);
 return {selected,visited,searchCapped:visited>25000};
}

export function reviewSchoolMultiparcel({mapRoot=join(root,'development/map-versioning/rebuild/rail-map'),
 schoolFile,institutionFile,jointFile,extraFile,extraRaw,districtIds,searchRadiusCells=12,maxOptions=8,progress=()=>{},progressRow=()=>{}}={}){
 check(national&&m===24&&Number.isSafeInteger(searchRadiusCells)&&searchRadiusCells>0&&searchRadiusCells<=12&&
   Number.isSafeInteger(maxOptions)&&maxOptions>=2&&maxOptions<=16,'invalid static candidate scope');
 verifySourceModules();
 const prior=loadFixedCampusReservations({schoolFile,institutionFile,jointFile,extraFile,extraRaw}),ctx=openVerifiedSchoolBoundaryContext(mapRoot),artifact=ctx.artifact;
 const ids=districtIds??prior.school.districts.map(r=>r.district);
 check(Array.isArray(ids)&&ids.length&&new Set(ids).size===ids.length&&ids.every(id=>artifact.manifest.districts.some(r=>r.id===id)),'invalid district selection');
 const {base}=nationalIndex(),regions=world('regions.json'),hydro=world('hydrology.json'),transport=world('transport-network.json');
 check(artifact.manifest.waterDigest===hash(hydro)&&artifact.manifest.transportDigest===hash(transport),'original terrain/transport proof differs');
 const footprintByDistrict=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId);
 const cellsByDistrict=Object.groupBy(world('land-cells.json'),r=>r[0]),constraints=siteConstraints(hydro,transport);
 const signedAdmin=new Map(artifact.manifest.districts.map(r=>[r.id,r.adminDigest]));
 const extraSurface=new Map();
 for(const e of prior.reservations.filter(r=>r.protectWhole)){
  if(!extraSurface.has(e.district)){const b=base.shards.find(row=>row.districtId===e.district);
   check(b&&b.digest===signedAdmin.get(e.district),'additional reservation signed admin mismatch');extraSurface.set(e.district,surface(b.payload.boundary));}
  check(extraSurface.get(e.district).contains(streetRect(...e.q)),'additional reservation not fully inside exact signed district');
 }
 const fixedCells=new Map();
 for(const q of prior.reservations)for(const k of cells(q.q))fixedCells.set(k,q.id);
 const native=surveyTiles(retainedWorld(artifact)),districts=[];
 let observed=0,complete=0,geometryBlocked=0;
 for(const id of ids){
  const shard=artifact.district(id),ref=artifact.manifest.districts.find(r=>r.id===id),boundary=base.shards.find(q=>q.districtId===id);
  const previous=prior.school.districts.find(q=>q.district===id),region=regions.find(q=>q.id===id);
  const {view,districtSurface,adminDigest}=ctx.districtFor(id);
  check(previous?.sourceDigest===ref.digest&&boundary?.digest===adminDigest&&region&&Array.isArray(footprintByDistrict[id])&&Array.isArray(cellsByDistrict[id]),'original district provenance differs');
  const rows=[],targets=previous.rows.filter(r=>r.state==='campus-land-or-explicit-migration-required'&&r.oldOccupied<r.searched)
   .sort((a,b)=>(a.searched-a.oldOccupied)-(b.searched-b.oldOccupied)||a.sourceId.localeCompare(b.sourceId));
  if(!targets.length){districts.push({id,adminDigest,rows});progress({id,targets:0,complete:0});continue;}
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprintByDistrict[id],
   landCells:cellsByDistrict[id],constraints,expansionKm2:region.constructionKm2.expansion});
  const barriers=buildSignedSchoolSurfaceBarrierIndex(shard),ground=streetGround(view,native);
  const extraRects=prior.reservations.filter(r=>r.protectWhole).map(r=>streetRect(...r.q)).filter(r=>districtSurface.intersects([r[0]-8,r[1]-8,r[2]+16,r[3]+16]));
  const occupied=new Set(fixedCells.keys()),fixedInner=[...prior.reservations.filter(r=>!r.protectWhole&&r.district===id).map(r=>inner(r.q)),...extraRects],priorAcceptedPaths=[],priorAcceptedConnectors=[],priorAcceptedLayouts=[];
  for(const p of shard.places)for(const b of p.blocks)for(const k of cells(b))occupied.add(k);
  const placeMap=new Map(shard.places.map(p=>[p.id,p]));
  for(const row of targets){
   observed++;
   const lot=view.locate(row.sourceId),shape=land.shapes.get(row.settlement),place=placeMap.get(row.settlement);
   check(lot&&shape&&place&&lot.settlementId===row.settlement&&lot.spec.type===row.sourceType&&
     lot.spec.capacity.amount===row.sourceSeats&&same(lot.rect,row.oldFootprint)&&same(lot.point,row.oldPoint),'retained original school differs');
   const c=schoolCampusCandidate(lot),limit=maxWalk[c.source.type],byKind={},stats={},routeCache=new Map();
   const [x,y]=lot.point,ci=Math.floor((x-420)/840),cj=rowAt(y);
   for(const kind of ['wing','gym','field','court']){
    const spec=dimensions(c,kind),parcels=new Map(),seen=new Set();
    const stat={searched:0,occupied:0,landRejected:0,protectedRejected:0,layoutRejected:0,walkRejected:0,routeProved:0};
    find:for(const [i,j] of ring(ci,cj,searchRadiusCells)){
    for(const facing of ['N','S','W','E']){
     const q=[i,j,...candidateGridSize(spec,facing)],key=q.join(',')+':'+facing;
     if(seen.has(key))continue;seen.add(key);stat.searched++;
     if(!validGrid(q)||cells(q).some(k=>occupied.has(k))){stat.occupied++;continue;}
     if(priorAcceptedPaths.some(p=>pathHits(p,inner(q)))){stat.protectedRejected++;continue;}
     if(!land.eligible(shape,...q)){stat.landRejected++;continue;}
     const bounds=streetRect(...q);
     if(barriers.hit(bounds)){stat.protectedRejected++;continue;}
     let proposed;try{proposed=proposalLot(q,spec,facing,'candidate-school/'+lot.id+'/'+kind);}catch{stat.layoutRejected++;continue;}
     const proposedLayout=proposed.proposedNativeLocalLayout;
     if(priorAcceptedPaths.some(path=>proposedLayout.parkingGeometry.some(r=>pathHits(path,r)))||priorAcceptedConnectors.some(path=>proposedLayout.roads.some(r=>pathHits(path,r)))){stat.protectedRejected++;continue;}
     if(!inside(proposed.rect,bounds)||!shape.contains(proposed.rect)||!districtSurface.contains(proposed.rect)){stat.layoutRejected++;continue;}
     const walk=possibleWalk(ground,lot,proposed,q,limit,fixedInner,districtSurface,routeCache,priorAcceptedLayouts);
     if(!walk||extraRects.some(r=>pathHits(walk.proposedSameSideConnector,r))){stat.walkRejected++;continue;}
     if(!samePoint(walk.proposedSameSideConnector.at(-1),proposed.point))throw Error('candidate door connector mismatch');
     stat.routeProved++;
     const parcelKey=q.join(','),list=parcels.get(parcelKey)??[];
     list.push({kind,q,lot:proposed,walk});parcels.set(parcelKey,list);
    }
    if(parcels.size>=maxOptions)break find;
    }
    // Several orientations on one grid reservation are not separate land.
    // Keep up to two actual access variants for each distinct parcel.
    const totalWalk=q=>Math.max(q.walk.originalForward.distanceM,q.walk.originalReverse.distanceM)+q.walk.proposedConnectorDistanceM;
    const options=[...parcels.values()].flatMap(list=>list.sort((a,b)=>totalWalk(a)-totalWalk(b)||a.lot.facing.localeCompare(b.lot.facing)).slice(0,2));
    stat.distinctParcelsProved=parcels.size;stat.orientationOptionsRetained=options.length;
    byKind[kind]=options;stats[kind]=stat;
   }
   const combined=chooseComplete(byKind),baseRow={sourceId:lot.id,type:c.source.type,settlement:row.settlement,
    unchangedOriginalTeaching:c.source,existingAcademicSeats:c.existingAcademicSeats,additionalAcademicSeats:0,
    sourceDependencyLocators:row.localSignedDependencyLocators,completeNationwideDependencyProof:false,
    searchRadiusCells,maxOptions,designWalkLimitM:limit,componentSearch:stats,combinationVisited:combined.visited,
    combinationSearchCapped:combined.searchCapped,...pendingRights};
   if(!combined.selected){
    geometryBlocked++;progressRow({id,sourceId:lot.id,observed,complete,geometryBlocked,state:'blocked'});rows.push({...baseRow,state:'blocked-no-complete-connected-multiparcel-candidate',
     reason:Object.entries(byKind).filter(([k,v])=>!v.length).map(([k])=>k+' no qualified geometrically connected site').join('; ')||'no disjoint four-component route-compatible allocation'});
    continue;
   }
   const components=combined.selected.map(o=>({kind:o.kind,q:o.q,proposalId:o.lot.id,bounds:streetRect(...o.q),
    candidateFootprint:o.lot.rect,candidateDoor:o.lot.point,candidateThreshold:o.lot.threshold,proposedFacing:o.lot.facing,
    walk:o.walk,proposedNativeLocalLayout:o.lot.proposedNativeLocalLayout,
    physicalPlan:physical(c,o.kind,o.lot),actualParcelTitle:null,actualNewDoor:null}));
   for(const q of combined.selected){for(const k of cells(q.q)){check(!occupied.has(k)&&!fixedCells.has(k),'candidate overlaps existing reservation');occupied.add(k);fixedCells.set(k,q.lot.id);}fixedInner.push(inner(q.q));
    priorAcceptedPaths.push(q.walk.originalForward.points,q.walk.originalReverse.points,q.walk.proposedSameSideConnector);
    priorAcceptedConnectors.push(q.walk.proposedSameSideConnector);priorAcceptedLayouts.push(q.lot.proposedNativeLocalLayout);}
   complete++;progressRow({id,sourceId:lot.id,observed,complete,geometryBlocked,state:'complete',q:components.map(c=>[c.kind,c.q])});rows.push({...baseRow,state:'complete-multiparcel-geometry-and-original-road-corner-candidate',components,
    required:['actual title and legal campus owner','new signed parcel and local roadway continuity','actual signed school-side connector and permission','joint cross-purpose final route dependency closure'],
    originalRoadRoutesVerified:4,formalWriteAuthorized:false,mayActivate:false});
  }
  districts.push({id,adminDigest,sourceDigest:ref.digest,rows});
  progress({id,targets:targets.length,complete:rows.filter(r=>r.components).length});
 }
 if(districtIds===undefined)check(observed===2720&&districts.length===296,'missing priority school rows');
 return {scope:'school-connected-multiparcel-candidate-source-v1',pin:expectedSchoolSourcePin,priorProofDigests:proofDigests,
  sourceGeometryRef,sourceBarrierRef,preservedFixedReservations:prior.counts,observed,complete,geometryBlocked,districts,
  actualPlacedCount:0,...pendingRights};
}
if(import.meta.main){
 const [schoolFile,institutionFile,jointFile,...districtIds]=process.argv.slice(2);
 check(schoolFile&&institutionFile&&jointFile,'usage: CITY_NATIONAL=1 node school-campus-multiparcel-preflight.mjs SCHOOL_V3 INSTITUTION JOINT_V3 [DISTRICT...]');
 console.log(JSON.stringify(reviewSchoolMultiparcel({schoolFile,institutionFile,jointFile,
  extraFile:process.env.INSTITUTION_EXTRA_V1,...(districtIds.length?{districtIds}:{}),progress:p=>console.error(JSON.stringify(p))})));
}
