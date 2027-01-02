// Source-only independent continuation for exact #2451 unresolved schools.
// Preserve every fixed whole-campus / institution proposal and all original
// signed buildings/roads, and reuse native school, plot, land and walk owners.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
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
import {loadAdditionalPlanningReservations,planningDeltaDigests} from './school-campus-planning-delta.mjs';
import {loadMunicipalPlanningReservations,municipalProofDigests} from './school-campus-municipal-planning-delta.mjs';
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
 additionalInstitution:'88ed377760fd337993a499c565fa8f8ddea6df9021a253ba878bd91c939d7a85',
 stationInstitution:'187ec26b23f41ba575fa8de61d923efa421507826380c35b706e478a87f851dd',
 airport:'3cce75f0b04cba988a6b8def014ba735dca4c64ce47998bb030ea68dd05f3f8d',
 stationAnnex:'93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b',
 stationAnnex6:'127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09',
 stationAnnexFinal:'299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b',
 institutionRetarget2:'08fffc04832adc8c495bbe041d0483f00bb6b913c5a941cf21cab1169c514918'
});
const pendingRights=Object.freeze({actualLandRights:null,actualPublicRoadConnection:null,actualCampusAccess:null,
 actualPlacement:null,actualTitleAndLeases:null,actualOperatingCapacity:null,formalWriteAuthorized:false,mayActivate:false});
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const sourceGeometryRef='97e0a46f544e01a3cdbb9106f3299f390490be00',sourceBarrierRef='3f8337f05e92cbd448813c92dc3ef54f8463a970',sourceBarrierIntegrationRef='68bfbc026a275f6f9f4f63a87efb61c1784d605a';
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
  if(name==='school-campus-land-preflight.mjs'){
   // Correct native map integration uses the reviewed wrapper and changes
   // exactly the original geometry reference, not the barrier implementation.
   const integrated=execFileSync('git',['show',sourceBarrierIntegrationRef+':'+path],{cwd:root,maxBuffer:8*1024*1024});
   const originalRef="geometryRef='97e0a46f544e01a3cdbb9106f3299f390490be00'",currentRef="geometryRef='0aa2aa5ea4ee1c5f0192d77ca75ccc0f35b245c4'";
   if(bytes.equals(integrated)&&integrated.toString().split(currentRef).length===2&&Buffer.from(integrated.toString().replace(currentRef,originalRef)).equals(original))continue;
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
const overlapRect=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const validWorldRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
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
 extraFile=join(root,'development/map-versioning/rebuild/evidence/remaining-institution-site-reservations-v1.json'),extraRaw,
 stationFile=join(root,'development/map-versioning/rebuild/evidence/station-protected-institution-sites-v1.json'),stationRaw,
 airportFile=join(root,'development/map-versioning/rebuild/air/air-campus-rear-site-alternatives-proof.json'),airportRaw,
 annexFile=join(root,'development/map-versioning/rebuild/evidence/five-city-station-host-annex-review-v1.json'),annexRaw,
 annex6File=join(root,'development/map-versioning/rebuild/evidence/eight-city-station-host-annex-radius800-v1.json'),annex6Raw,
 annexFinalFile=join(root,'development/map-versioning/rebuild/evidence/final-two-city-station-host-annex-2000m-v1.json'),annexFinalRaw,
 retargetFile=join(root,'development/map-versioning/rebuild/evidence/two-institution-rail-cover-retarget-proof.json'),retargetRaw}){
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
 function exact(raw,file,key){const bytes=raw===undefined?readFileSync(file):Buffer.from(raw);check(createHash('sha256').update(bytes).digest('hex')===proofDigests[key],'wrong exact additional owner proof '+key);return JSON.parse(bytes);}
 function upstream(p,remaining=true){return p?.institution===proofDigests.institution&&p.school===extra.latestSchool&&p.joint===extra.latestJoint&&(!remaining||p.remaining===proofDigests.additionalInstitution);}
 function ownerGrid(id,district,q,rect,sourceDigest){
  check(typeof sourceDigest==='string'&&sourceDigest.length===64&&same(streetRect(...q),rect),'additional owner native grid/world envelope differs');
  add(id,district,q);const row=found.get(id);row.protectWhole=true;row.sourceDigest=sourceDigest;
 }
 const station=exact(stationRaw,stationFile,'stationInstitution');
 check(station.scope==='station-protected-institution-existing-owner-source-review-v1'&&samePin(station.parentPin)&&station.formalWriteAuthorized===false&&station.mayActivate===false&&upstream(station.priorProofDigests)&&station.rows.length===22&&station.counts.nearbyProposals===21,'invalid station institution reservation receipt');
 const stationRows=station.rows.filter(r=>r.state==='independent-nearby-native-envelope-only');
 check(stationRows.length===21,'station institution selection scope differs');
 for(const r of stationRows){const c=r.geometryCandidate;check(r.formalWriteAuthorized===false&&r.mayActivate===false&&c?.geometryOnly===true&&c.formalWriteAuthorized===false&&c.mayActivate===false,'station proposal became authority');ownerGrid('station-institution:'+r.blockKey,r.district,c.q,c.worldEnvelope,r.originalSourceDigest);}
 const annex=exact(annexRaw,annexFile,'stationAnnex');
 check(annex.scope==='five-native-city-host-annex-geometric-reservations-v1'&&samePin(annex.pin)&&annex.formalWriteAuthorized===false&&annex.mayActivate===false&&upstream(annex.sourceProofDigests)&&annex.rows.length===5,'invalid station annex reservation receipt');
 let annexCount=0;
 for(const r of annex.rows){check(r.formalWriteAuthorized===false&&r.mayActivate===false&&(!!r.proposal!==!!r.splitProposal),'invalid station annex selection');const components=r.proposal?[r.proposal]:r.splitProposal.componentShapes;check(Array.isArray(components)&&components.length,'empty station annex geometry');for(const [i,c] of components.entries()){check(c.geometryOnly===true&&c.formalWriteAuthorized===false&&c.mayActivate===false,'station annex proposal became authority');ownerGrid('station-annex:'+r.stationId+'/'+i,r.district,c.q,c.worldEnvelope,r.originalDigest);annexCount++;}}
 check(annexCount===11,'station annex component scope differs');
 const annex6=exact(annex6Raw,annex6File,'stationAnnex6');
 check(annex6.scope==='eight-additional-native-city-host-annex-geometric-reservations-v1'&&samePin(annex6.pin)&&annex6.formalWriteAuthorized===false&&annex6.mayActivate===false&&upstream(annex6.sourceProofDigests)&&annex6.sourceAdditionalPins.priorFive===proofDigests.stationAnnex&&annex6.sourceAdditionalPins.remaining===proofDigests.additionalInstitution&&annex6.priorReservationCounts.station===21&&annex6.priorReservationCounts.priorFive===11&&annex6.rows.length===8&&annex6.counts.selected===6&&annex6.counts.unresolved===2,'invalid six additional station annex reservation receipt');
 const annex6Rows=annex6.rows.filter(r=>r.proposal);check(annex6Rows.length===6,'six additional station annex selection differs');
 for(const r of annex6Rows){const c=r.proposal;check(r.formalWriteAuthorized===false&&r.mayActivate===false&&c.geometryOnly===true&&c.formalWriteAuthorized===false&&c.mayActivate===false,'additional station annex became authority');ownerGrid('station-annex:'+r.stationId+'/0',r.district,c.q,c.worldEnvelope,r.originalDigest);}
 const finalAnnex=exact(annexFinalRaw,annexFinalFile,'stationAnnexFinal');
 check(finalAnnex.scope==='final-two-additional-city-station-annex-expanded-planning-v1'&&samePin(finalAnnex.pin)&&finalAnnex.formalWriteAuthorized===false&&finalAnnex.mayActivate===false&&upstream(finalAnnex.sourceProofDigests)&&finalAnnex.sourceAdditionalPins.sixProof===proofDigests.stationAnnex6&&finalAnnex.sourceAdditionalPins.priorFive===proofDigests.stationAnnex&&finalAnnex.inheritedSixValidatedCurrentReservations===true&&finalAnnex.inheritedSixRecomputed===false&&finalAnnex.planningRadiusOnly===true&&finalAnnex.operationalTransitAccessLimitChanged===false&&finalAnnex.rows.length===2&&finalAnnex.counts.selected===1&&finalAnnex.counts.unresolved===1,'invalid final station annex reservation receipt');
 const finalRows=finalAnnex.rows.filter(r=>r.proposal);check(finalRows.length===1,'final station annex selection differs');
 for(const r of finalRows){const c=r.proposal;check(r.formalWriteAuthorized===false&&r.mayActivate===false&&c.geometryOnly===true&&c.formalWriteAuthorized===false&&c.mayActivate===false,'final station annex became authority');ownerGrid('station-annex:'+r.stationId+'/0',r.district,c.q,c.worldEnvelope,r.originalDigest);}
 const retarget=exact(retargetRaw,retargetFile,'institutionRetarget2');
 check(retarget.scope==='two exact replacement reblocks correcting native original rail cover without moving rail'&&samePin(retarget.pin)&&retarget.sourceOnly===true&&retarget.signedMap===false&&retarget.formalWriteAuthorized===false&&retarget.mayActivate===false&&retarget.schoolSHA===extra.latestSchool&&retarget.jointSHA===extra.latestJoint&&retarget.globalSignedMainAndReturnSegments===692970&&retarget.globalSecondaryExits===779&&retarget.localOriginalYards===46&&same(retarget.originalLandBlobs,landBlobs)&&retarget.rows.length===2,'invalid original rail-preserving institutional replacement receipt');
 for(const r of retarget.rows){check(r.originalRailExact===true&&r.fullByteInverse===true&&Number.isSafeInteger(r.serial)&&Array.isArray(r.nextRaw)&&r.nextRaw.length>4,'invalid institutional replacement geometry');ownerGrid('institution-retarget:'+r.settlement+'/'+r.serial,r.district,r.nextRaw.slice(0,4),r.rect,r.originalDigest);}
 const airport=exact(airportRaw,airportFile,'airport');
 check(airport.scope==='two-retained-airport-alternative-source-siting-v1'&&samePin(airport.pin)&&airport.formalWriteAuthorized===false&&airport.mayActivate===false&&upstream(airport.originalReservationProofDigests,false)&&airport.crowdReservationRef==='ee582a6763bcdad9bbae2f17d9ba3b749632fced'&&airport.crowdReservationBlob==='9a3557c115c774de323a1dcbeab7b34273bb364f'&&airport.fixedReservationCount===2434&&airport.rows.length===2,'invalid airport reservation receipt');
 const externalRects=[];
 for(const r of airport.rows){const c=r.candidate;check(r.formalWriteAuthorized===false&&r.mayActivate===false&&c.formalWriteAuthorized===false&&c.mayActivate===false&&same(c.proposedReservationRects,[c.terminal.footprint,c.ground.proposedPortalShaft]),'airport selected ground reservations differ');
  for(const [i,rect] of c.proposedReservationRects.entries()){check(validWorldRect(rect)&&!externalRects.some(o=>overlapRect(o.rect,rect)),'airport selected rectangles overlap or invalid');externalRects.push({id:'airport:'+r.id+'/'+i,district:r.district,sourceDigest:r.sourceDigest,adminDigest:r.adminDigest,rect});}
 }
 check(externalRects.length===4,'airport reservation scope differs');
 for(const e of found.values())check(externalRects.every(r=>!overlapRect(streetRect(...e.q),r.rect)),'airport overlaps exact prior reservation');

 const occupied=new Map();
 for(const r of found.values())for(const cell of cells(r.q)){
  check(!occupied.has(cell),'fixed source joint overlap');occupied.set(cell,r.id);
 }
 const blocked=school.districts.flatMap(d=>d.rows.filter(r=>r.state==='campus-land-or-explicit-migration-required'));
 const priority=blocked.filter(r=>r.oldOccupied<r.searched);
 check(blocked.length===3392&&priority.length===2720&&school.observed===5214&&school.seats===4431900,'school continuation scope differs');
 return {school,reservations:[...found.values()],externalRects,proofDigests,counts:{school:1822,institution:464,additionalInstitution:148,stationInstitution:21,stationAnnex:11,stationAnnex6:6,stationAnnexFinal:1,institutionRetarget2:2,total:2475,airportRects:4,jointOverrides:replaced.size,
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
 // Geometry, existing clearance and the candidate-specific connector are
 // known before any potentially expensive native road search. Failing one
 // of these independent necessary conditions cannot change selection.
 const connector=[anchor,lot.corner,lot.sidewalk,lot.point],geometryDistance=routeMetres(connector);
 const layout=lot.proposedNativeLocalLayout;
 if(!connector.every(p=>insidePoint(p,streetRect(...q))||samePoint(p,anchor))||
  pathHits(connector,lot.rect)||[...layout.roads,...layout.parkingGeometry].some(r=>pathHits(connector,r))||
  priorAcceptedLayouts.some(o=>[...o.roads,...o.parkingGeometry].some(r=>pathHits(connector,r)))||fixedInner.some(r=>pathHits(connector,r))||
  !pathWithinSignedDistrict(connector,districtSurface))return null;
 // Per-original-school exact anchor memo. A reverse route is obtained only
 // after a valid forward route satisfies the candidate's full known distance
 // and static path guards. Rejected candidates can never be promoted by this
 // short circuit; both native directions remain mandatory for all selections.
 const key=anchor.join(',');
 function validNative(route,from,to){
  return !!route&&samePoint(route.points[0],from)&&samePoint(route.points.at(-1),to)&&
   Math.abs(routeMetres(route.points)-route.distanceM)<=1e-6&&route.distanceM<=limit&&
   pathWithinSignedDistrict(route.points,districtSurface);
 }
 function candidateRouteOk(path){
  return !pathHits(path,inner(q))&&!pathHits(path,lot.rect)&&
   !fixedInner.some(r=>pathHits(path,r))&&!layout.parkingGeometry.some(r=>pathHits(path,r))&&
   !priorAcceptedLayouts.some(o=>o.parkingGeometry.some(r=>pathHits(path,r)));
 }
 if(!routeCache.has(key)){
  const forward=ground.walk(origin,anchor,{limit:2500});
  routeCache.set(key,validNative(forward,origin,anchor)?{forward,reverse:undefined}:null);
 }
 const nativeRoute=routeCache.get(key);if(!nativeRoute)return null;
 const {forward}=nativeRoute;
 if(forward.distanceM+geometryDistance>limit||!candidateRouteOk(forward.points))return null;
 if(nativeRoute.reverse===undefined){
  const reverse=ground.walk(anchor,origin,{limit:2500});
  nativeRoute.reverse=validNative(reverse,anchor,origin)?reverse:null;
 }
 const {reverse}=nativeRoute;
 if(!reverse||Math.max(forward.distanceM,reverse.distanceM)+geometryDistance>limit||!candidateRouteOk(reverse.points))return null;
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
 let visited=0,selected=null,capped=false;
 function step(picked,used,n){
  if(visited>=25000){capped=true;return;}
  visited++;
  if(n===kinds.length){selected=picked;return;}
  for(const option of byKind[kinds[n]]){
   const use=cells(option.q);
   if(use.some(x=>used.has(x))||picked.some(q=>routeThroughOption(option.walk,q)||routeThroughOption(q.walk,option)))continue;
   step([...picked,option],new Set([...used,...use]),n+1);
   if(selected||capped)return;
  }
 }
 step([],new Set(),0);
 return {selected,visited,searchCapped:capped};
}

const totalOptionWalk=o=>Math.max(o.walk.originalForward.distanceM,o.walk.originalReverse.distanceM)+o.walk.proposedConnectorDistanceM;
function rankOrientationOptions(map,dirty=false,limit=2){return [...map.values()].flatMap(list=>[...list].sort((a,b)=>(dirty?a.softConflicts.length-b.softConflicts.length:0)||totalOptionWalk(a)-totalOptionWalk(b)||a.lot.facing.localeCompare(b.lot.facing)).slice(0,limit));}
// Fast two-orientation pass may prove existence only. Exhaustion of the
// geometric candidate iterator is not exhaustion of every orientation.
// Before authorizing a conflicting unsigned reservation, jointly search
// ALL previously verified clean orientations, or explicitly report cap.
export function chooseCleanOrientationCombination(grouped,allExhausted=false){
 const lists=limit=>Object.fromEntries(Object.entries(grouped).map(([kind,map])=>[kind,rankOrientationOptions(map,false,limit)]));
 let options=lists(2),result=chooseComplete(options),fullOrientationSearch=false;
 if(!result.selected&&allExhausted&&Object.values(grouped).every(map=>map.size>0)){
  // Reuse the initial outcome only when every verified orientation was
  // already included, so no legal clean candidate is discarded.
  const full=lists(Infinity);
  fullOrientationSearch=true;
  if(Object.keys(full).some(k=>full[k].length!==options[k].length))result=chooseComplete(full);
  options=full;
 }
 return {options,result,fullOrientationSearch};
}

function verifyAdditionalReservationGeometry(prior,artifact,base){
 const manifestRefs=new Map(artifact.manifest.districts.map(r=>[r.id,r]));
 const signedAdmin=new Map(artifact.manifest.districts.map(r=>[r.id,r.adminDigest]));
 const extraSurface=new Map();
 for(const e of [...prior.reservations.filter(r=>r.protectWhole),...prior.externalRects]){
  if(!extraSurface.has(e.district)){const b=base.shards.find(row=>row.districtId===e.district);
   check(b&&b.digest===signedAdmin.get(e.district),'additional reservation signed admin mismatch');extraSurface.set(e.district,surface(b.payload.boundary));}
  check((!e.sourceDigest||manifestRefs.get(e.district)?.digest===e.sourceDigest)&&(!e.adminDigest||signedAdmin.get(e.district)===e.adminDigest)&&extraSurface.get(e.district).contains(e.rect??streetRect(...e.q)),'additional reservation not fully inside exact signed district/source');
 }
}
// Reconstruct exact already selected connector geometry from the unchanged
// signed school and previously reported q/door/distance, without re-running
// expensive original road searches or making any new candidate/rights claim.
export function auditPreviouslySelectedConnectors({components,mapRoot=join(root,'development/map-versioning/rebuild/rail-map'),...proofs}={}){
 check(Array.isArray(components)&&components.length>0,'missing already-selected school component evidence');
 verifySourceModules();
 const prior=loadFixedCampusReservations(proofs),ctx=openVerifiedSchoolBoundaryContext(mapRoot),artifact=ctx.artifact,native=surveyTiles(retainedWorld(artifact));
 verifyAdditionalReservationGeometry(prior,artifact,nationalIndex().base);
 const byDistrict=Object.groupBy(components,c=>c.district),rows=[],keys=new Set();
 for(const [id,list] of Object.entries(byDistrict)){
  const {view,districtSurface}=ctx.districtFor(id),ground=streetGround(view,native),choices=new Map();
  const touches=rect=>districtSurface.intersects([rect[0]-8,rect[1]-8,rect[2]+16,rect[3]+16]);
  const fixed=[...prior.reservations.filter(r=>!r.protectWhole&&r.district===id).map(r=>({id:r.id,rect:inner(r.q)})),
   ...prior.reservations.filter(r=>r.protectWhole).map(r=>({id:r.id,rect:streetRect(...r.q)})).filter(r=>touches(r.rect)),
   ...prior.externalRects.filter(r=>touches(r.rect))];
  for(const e of list){
   const key=id+'/'+e.sourceId+'/'+e.kind;check(!keys.has(key)&&validGrid(e.q)&&['wing','gym','field','court'].includes(e.kind)&&Array.isArray(e.door)&&e.door.length===2&&Number.isFinite(e.connector),'invalid or duplicate selected component evidence');keys.add(key);
   if(!choices.has(e.sourceId)){const original=view.locate(e.sourceId);check(original,'selected original school missing');choices.set(e.sourceId,schoolCampusCandidate(original));}
   const c=choices.get(e.sourceId),spec=dimensions(c,e.kind),matches=[];
   for(const facing of ['N','S','W','E']){
    if(!same(e.q.slice(2),candidateGridSize(spec,facing)))continue;
    const lot=proposalLot(e.q,spec,facing,'candidate-school/'+e.sourceId+'/'+e.kind);
    if(!samePoint(lot.point,e.door))continue;
    const anchor=originalCorner(e.q,lot,ground);if(!anchor)continue;
    const connector=[anchor,lot.corner,lot.sidewalk,lot.point];
    if(Math.abs(routeMetres(connector)-e.connector)>1e-6)continue;
    matches.push(connector);
   }
   check(matches.length===1,'could not uniquely reconstruct selected connector '+key);
   const connector=matches[0],bounds=streetRect(...e.q);
   check(connector.every(p=>insidePoint(p,bounds)||samePoint(p,connector[0]))&&pathWithinSignedDistrict(connector,districtSurface),'selected connector no longer within original signed scope '+key);
   const conflict=fixed.filter(r=>pathHits(connector,r.rect)).map(r=>r.id);
   rows.push({district:id,sourceId:e.sourceId,kind:e.kind,q:e.q,door:e.door,connector,connectorM:e.connector,fixedConflicts:conflict});
  }
 }
 return {scope:'retained-connector-exact-native-source-recheck-v1',observed:rows.length,conflicts:rows.filter(r=>r.fixedConflicts.length),rows,mayActivate:false,formalWriteAuthorized:false};
}

const softDigests=Object.freeze({
 factory:'6e74b12b92d3e1b8831a9baedd73206adf7ed4c462b0b4ec58e455fe0eea46ca',
 freight:'6ee5b9b699d609195929e065039747733549d061a3a79ae7bb340354ff4d23ad',
 shared:'010e21f6fef6f57d50bbbc65830438a00829e237afddd52804f4bf5a537c5493'
});
const verifiedSoftSets=new WeakMap();
function registerSoftSet(result){
 verifiedSoftSets.set(result,new Map(result.rows.map(r=>[r.id,JSON.stringify(r)])));
 return result;
}
export function loadSoftIndustryReservations({factoryFile=join(root,'development/map-versioning/rebuild/evidence/factory-annex-current-reservations-v3.json'),factoryRaw,
 freightFile=join(root,'development/map-versioning/rebuild/evidence/freight-terminal-annex-plan-v2.json'),freightRaw,
 sharedFile=join(root,'development/map-versioning/rebuild/evidence/shared-industry-annex-summary-v1.json'),sharedRaw}={}){
 function exact(raw,file,key){const bytes=raw===undefined?readFileSync(file):Buffer.from(raw);check(createHash('sha256').update(bytes).digest('hex')===softDigests[key],'wrong exact soft industry proof '+key);return JSON.parse(bytes);}
 const factory=exact(factoryRaw,factoryFile,'factory'),freight=exact(freightRaw,freightFile,'freight'),shared=exact(sharedRaw,sharedFile,'shared');
 check(factory.sourceOnly===true&&factory.mayActivate===false&&factory.currentDedicated===7119&&factory.rows.length===296&&
  factory.originalFullFactorySHA==='b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396','invalid factory source-only proposal receipt');
 check(freight.sourceOnly===true&&freight.formalWriteAuthorized===false&&freight.mayActivate===false&&samePin(freight.sourcePin)&&freight.plans.length===63&&freight.currentGeometricCandidate===true,'invalid freight source-only proposal receipt');
 check(shared.scope==='unsigned shared service scheduling scenario with one simultaneous slot; no legal or actual capacity'&&shared.priorDedicated===7119&&shared.hashFull==='67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5'&&shared.rows.length===149,'invalid shared industry proposal receipt');
 const rows=[],ids=new Set(),byDistrict=new Map(),counts={factory:0,freight:0,shared:0};
 function add(category,district,q,sourceDigest,ownerIdentity=null){
  check(validGrid(q)&&typeof district==='string'&&typeof sourceDigest==='string'&&sourceDigest.length===64,'invalid soft proposal grid or source');
  const id=category+':'+district+':'+q.join(',');check(!ids.has(id),'duplicate soft proposal identity');ids.add(id);
  const row={id,category,district,q:[...q],rect:streetRect(...q),sourceDigest,proofSha256:softDigests[category],ownerIdentity,
   ownerLookupKey:ownerIdentity===null?{category,district,q:[...q]}:null,actualLandRights:null,mayActivate:false};
  rows.push(row);counts[category]++;const a=byDistrict.get(district)??[];a.push(row);byDistrict.set(district,a);
 }
 function unpack(body,category,countField){
  const plans=JSON.parse(gunzipSync(Buffer.from(body.compressedReservations,'base64'),{maxOutputLength:8*1024*1024}));
  const registry=new Map(body.rows.map(r=>[r.district,r]));const seen=new Set();
  check(registry.size===body.rows.length&&Array.isArray(plans),'invalid exact compressed soft district rows');
  for(const [district,qs] of plans){const source=registry.get(district);check(source&&!seen.has(district)&&Array.isArray(qs)&&qs.length===source[countField],'soft compressed source district/count differs');seen.add(district);for(const q of qs)add(category,district,q,source.sourceDigest);}
  check([...registry.values()].every(r=>seen.has(r.district)||r[countField]===0),'missing soft district proposals');
 }
 unpack(factory,'factory','found');unpack(shared,'shared','groupCount');
 for(const r of freight.plans){check(r.best&&r.sourceOnly===true&&r.formalWriteAuthorized===false&&r.mayActivate===false&&typeof r.terminalId==='string','invalid freight soft proposal row');add('freight',r.district,r.best.q,r.sourceDigest,r.terminalId);}
 check(counts.factory===7119&&counts.freight===63&&counts.shared===1537,'soft industrial proposal counts differ');
 return registerSoftSet({rows,byDistrict,counts,digests:softDigests,actualLandRights:null,mayActivate:false});
}
const latestSoftDigests=Object.freeze({
 factory:'ccb4cea7a89f849ed5e3e0dcd49fc17bff5180f9ca33e774b829cbb391eeec0a',
 factory4:'b649d1e24ece72f54396da14a344bced029099dd2736c5444eb9cbd2af658460',
 legacy31:'4ae179ad51d468373eb05fac47c6aa0397e9a521e9cfe937e9c8d0696a98a679',
 freight:'07e3a56145e819ea562119006a82b7037df3bd7feaffeb1bd47d45964752c6f3',
 shared:'fff846708f097f9d31de8a435dd2a7018957830d5bf4ca0c419071a204354291',
 school304Correction:'0047f5571607521686420411f4ead5a84f2672941021eb2b12d616e8fa0131c7',
 sharedRailCorrection:'4c3a87d510b2a724a8df4cdf1a997313a180bfeef4e8f8481ac0182fa958b826'
});
export function loadLatestSoftIndustryReservations({factoryCurrentFile=join(root,'development/map-versioning/rebuild/evidence/factory-annex-current-reservations-v4.json'),factoryCurrentRaw,
 factoryLatestFile=join(root,'development/map-versioning/rebuild/evidence/factory-annex-current-reservations-v5.json'),factoryLatestRaw,
 legacy31File=join(root,'development/map-versioning/rebuild/evidence/legacy-factory-serial-continuation-v1.json'),legacy31Raw,
 freightCurrentFile=join(root,'development/map-versioning/rebuild/evidence/freight-terminal-annex-plan-v3.json'),freightCurrentRaw,
 sharedCurrentFile=join(root,'development/map-versioning/rebuild/evidence/shared-industry-current-reservations-v2.json'),sharedCurrentRaw,
 school304CorrectionFile=join(root,'development/map-versioning/rebuild/evidence/industrial-annex-school304-reconcile-v1.json'),school304CorrectionRaw,
 sharedRailCorrectionFile=join(root,'development/map-versioning/rebuild/evidence/shared-industry-rail-inner-repair-v1.json'),sharedRailCorrectionRaw,...baseProofs}={}){
 const base=loadSoftIndustryReservations(baseProofs),found=new Map(base.rows.map(r=>[r.id,r]));
 function exact(raw,file,key){const bytes=raw===undefined?readFileSync(file):Buffer.from(raw);check(createHash('sha256').update(bytes).digest('hex')===latestSoftDigests[key],'wrong exact latest soft industry proof '+key);return JSON.parse(bytes);}
 const factory=exact(factoryCurrentRaw,factoryCurrentFile,'factory4'),factory5=exact(factoryLatestRaw,factoryLatestFile,'factory'),legacy31=exact(legacy31Raw,legacy31File,'legacy31'),freight=exact(freightCurrentRaw,freightCurrentFile,'freight'),shared=exact(sharedCurrentRaw,sharedCurrentFile,'shared'),correction=exact(school304CorrectionRaw,school304CorrectionFile,'school304Correction'),sharedCorrection=exact(sharedRailCorrectionRaw,sharedRailCorrectionFile,'sharedRailCorrection');
 check(factory.sourceOnly===true&&factory.mayActivate===false&&factory.currentDedicated===7118&&factory.priorFactoryV3RawSHA===softDigests.factory&&factory.school304CorrectionRawSHA===latestSoftDigests.school304Correction&&factory.rows.length===296,'invalid current factory soft snapshot');
 check(factory5.sourceOnly===true&&factory5.mayActivate===false&&factory5.currentDedicated===7149&&factory5.priorFactoryV4RawSHA===latestSoftDigests.factory4&&factory5.legacyCorrectionRawSHA===latestSoftDigests.legacy31&&factory5.rows.length===296,'invalid latest 31 factory soft continuation');
 check(samePin(legacy31.sourcePin)&&legacy31.sourceOnly===true&&legacy31.formalWriteAuthorized===false&&legacy31.mayActivate===false&&legacy31.originalActualMoved===0&&legacy31.originalLegacySerialCollisions===31&&legacy31.results.length===31,'invalid original legacy factory identity correction');
 check(freight.sourceOnly===true&&freight.formalWriteAuthorized===false&&freight.mayActivate===false&&samePin(freight.sourcePin)&&freight.supersedesFreightV2RawSHA===softDigests.freight&&freight.school304CorrectionRawSHA===latestSoftDigests.school304Correction&&freight.plans.length===63,'invalid current freight soft snapshot');
 check(shared.sourceOnly===true&&shared.mayActivate===false&&shared.originalSharedSummarySHA===softDigests.shared&&shared.railRepairRawSHA===latestSoftDigests.sharedRailCorrection&&shared.priorProtectedAndReplacementCount===1557&&shared.candidateGroups===1480&&shared.pendingGroups===57,'invalid current shared soft snapshot');
 check(samePin(correction.sourcePin)&&correction.sourceOnly===true&&correction.formalWriteAuthorized===false&&correction.mayActivate===false&&correction.schoolReservationCount===304&&correction.affectedFactories===3&&correction.affectedFreight===2,'invalid industry school304 geometry correction');
 check(samePin(sharedCorrection.sourcePin)&&sharedCorrection.sourceOnly===true&&sharedCorrection.formalWriteAuthorized===false&&sharedCorrection.mayActivate===false&&sharedCorrection.innerReplacements.length===35,'invalid shared industry rail correction');
 const id=(category,district,q)=>category+':'+district+':'+q.join(',');
 const added=[],removed=[];
 for(const d of correction.districts)for(const c of d.corrections){
  const kind=c.kind,oldQ=kind==='factory'?c.old.annex?.q:c.old.best?.q,nextQ=kind==='factory'?c.next.annex?.q:c.next.best?.q;
  check(['factory','freight'].includes(kind)&&validGrid(oldQ),'invalid corrected source geometry identity');
  const key=id(kind,d.district,oldQ),prior=found.get(key);check(prior,'corrected proposal missing from exact baseline');
  if(kind==='factory')check(c.old.factoryId===c.next.factoryId&&c.old.originalSerial===c.next.originalSerial&&same(c.old.originalQ,c.next.originalQ)&&same(c.old.originalDoor,c.next.originalDoor)&&c.old.originalCapacity===c.next.originalCapacity,'original factory identity/geometry changed');
  else check(c.old.terminalId===c.next.terminalId&&same(c.old.originalBlock,c.next.originalBlock)&&same(c.old.originalDoor,c.next.originalDoor)&&same(c.old.originalCapacity,c.next.originalCapacity),'original freight identity/geometry changed');
  found.delete(key);removed.push(prior);
  if(nextQ){check(validGrid(nextQ),'invalid corrected proposal grid');const nextId=id(kind,d.district,nextQ);check(!found.has(nextId),'duplicate corrected proposal');
   const row={...prior,id:nextId,q:nextQ,rect:streetRect(...nextQ),ownerIdentity:kind==='factory'?c.next.factoryId:c.next.terminalId,ownerLookupKey:null,
    originalOwnerQ:kind==='factory'?c.next.originalQ:c.next.originalBlock.slice(0,4),originalOwnerDoor:c.next.originalDoor,ownerOverlaySHA:latestSoftDigests.school304Correction};
   found.set(nextId,row);added.push(row);
  }
 }
 check(removed.length===5&&added.length===4,'industrial school304 replacement count differs');
 const sharedAdds=sharedCorrection.innerReplacements.filter(x=>x.newCandidate);
 check(sharedAdds.length===20,'shared rail replacement count differs');
 for(const r of sharedAdds){
  const old=found.get(id('shared',r.district,r.old.q)),c=r.newCandidate;check(old&&validGrid(c.q),'shared prior reservation missing');
  const original=r.old.members.map(m=>({factoryId:m.factoryId,originalDoor:m.originalDoor,originalSerial:m.originalSerial})),next=c.members.map(m=>({factoryId:m.factoryId,originalDoor:m.originalDoor,originalSerial:m.originalSerial}));
  check(same(original,next),'original shared industrial members changed');const key=id('shared',r.district,c.q);check(!found.has(key),'duplicate shared candidate addition');
  const row={...old,id:key,q:c.q,rect:streetRect(...c.q),ownerIdentity:next.map(m=>m.factoryId),ownerLookupKey:null,originalMemberDoors:next.map(m=>({factoryId:m.factoryId,door:m.originalDoor})),ownerOverlaySHA:latestSoftDigests.sharedRailCorrection};
  found.set(key,row);added.push(row); // all old shared q remain conservatively soft-protected
 }
 function compressedIds(body,category){
  const plans=JSON.parse(gunzipSync(Buffer.from(body.compressedReservations,'base64'),{maxOutputLength:8*1024*1024}));return plans.flatMap(([district,qs])=>qs.map(q=>id(category,district,q)));
 }
 function assertExactSet(expected,category){const actual=[...found.values()].filter(r=>r.category===category).map(r=>r.id).sort();check(new Set(expected).size===expected.length&&same(expected.sort(),actual),'latest soft geometry set differs '+category);}
 assertExactSet(compressedIds(factory,'factory'),'factory');
 const latestRegistry=new Map(factory5.rows.map(r=>[r.district,r]));
 for(const r of legacy31.results){const c=r.candidate,source=latestRegistry.get(r.district);
  check(source&&r.sourceState==='original-grid-serial-raw-identity-preserved'&&r.mayActivate===false&&c?.mayActivate===false&&c.planarV7ProjectionScreenClear===true&&validGrid(c.q)&&validGrid(r.originalBlock.slice(0,4))&&typeof r.factoryId==='string','invalid legacy new dedicated proposal');
  const key=id('factory',r.district,c.q);check(!found.has(key),'duplicate legacy factory soft proposal');
  const row={id:key,category:'factory',district:r.district,q:c.q,rect:streetRect(...c.q),sourceDigest:source.sourceDigest,proofSha256:latestSoftDigests.factory,
   ownerIdentity:r.factoryId,ownerLookupKey:null,originalOwnerQ:r.originalBlock.slice(0,4),originalOwnerDoor:r.originalDoor,ownerOverlaySHA:latestSoftDigests.legacy31,actualLandRights:null,mayActivate:false};
  found.set(key,row);added.push(row);
 }
 assertExactSet(compressedIds(factory5,'factory'),'factory');
 assertExactSet(freight.plans.map(r=>id('freight',r.district,r.best.q)),'freight');
 for(const r of freight.plans){const actual=found.get(id('freight',r.district,r.best.q));check(actual.ownerIdentity===r.terminalId&&actual.sourceDigest===r.sourceDigest,'latest freight original owner differs');}
 assertExactSet(compressedIds(shared,'shared'),'shared');
 const rows=[...found.values()].map(r=>({...r,historicalProofSha256:r.proofSha256,proofSha256:latestSoftDigests[r.category]})),counts={factory:7149,freight:63,shared:1557},byDistrict=new Map();
 check(rows.length===8769&&added.length===55,'latest soft proposal total differs');
 for(const row of rows){const a=byDistrict.get(row.district)??[];a.push(row);byDistrict.set(row.district,a);}
 return registerSoftSet({rows,byDistrict,counts,digests:latestSoftDigests,added,removed,actualLandRights:null,mayActivate:false});
}
const railSoftOverlaySHA='2e278c30332365c5b2a84c9c59531d1d30ce9b00eac913c4c0f48b0a05ceb327';
export function loadCurrentSoftIndustryReservations({railOverlayFile=join(root,'development/map-versioning/rebuild/evidence/industrial-current-rail-reservation-overlay-v1.json'),railOverlayRaw,...proofs}={}){
 const base=loadLatestSoftIndustryReservations(proofs),raw=railOverlayRaw===undefined?readFileSync(railOverlayFile):Buffer.from(railOverlayRaw);
 check(createHash('sha256').update(raw).digest('hex')===railSoftOverlaySHA,'wrong exact current industrial rail overlay');
 const overlay=JSON.parse(raw);
 check(overlay.scope==='current industrial planar screen candidate overlay; old projected q remains protected, no rights'&&overlay.sourceOnly===true&&overlay.mayActivate===false&&overlay.factoryV5RawSHA===latestSoftDigests.factory&&overlay.freightV3RawSHA===latestSoftDigests.freight&&overlay.sharedV2RawSHA===latestSoftDigests.shared&&overlay.factoryProtectedCount===7339&&overlay.freightProtectedCount===70&&overlay.newReplacementCount===197&&overlay.newReplacements.length===197&&overlay.newReplacementsGlobalConflictCount===0&&overlay.schoolCurrentProvisionalComponentCount===612,'invalid current industrial projected soft overlay');
 const found=new Map(base.rows.map(r=>[r.id,r])),resolver=openSoftOwnerResolver({...proofs,softReservations:base}),railAdded=[];
 const id=(category,district,q)=>category+':'+district+':'+q.join(',');
 for(const v of overlay.newReplacements){
  check(['factory','freight'].includes(v.kind)&&validGrid(v.oldProjectedQ)&&validGrid(v.newQ)&&typeof v.originalOwnerId==='string','invalid projected industrial replacement identity');
  const old=found.get(id(v.kind,v.district,v.oldProjectedQ)),key=id(v.kind,v.district,v.newQ);check(old&&!found.has(key),'projected industrial replacement old/new reservation mismatch');
  const owner=resolver.resolve(old);check(owner.ownerIdentity===v.originalOwnerId,'projected replacement does not preserve actual original owner');
  const row={...owner,id:key,q:v.newQ,rect:streetRect(...v.newQ),proofSha256:railSoftOverlaySHA,historicalProofSha256:owner.proofSha256,ownerOverlaySHA:railSoftOverlaySHA,originalProjectedCandidateQ:v.oldProjectedQ,actualLandRights:null,mayActivate:false};
  found.set(key,row);railAdded.push(row); // previous projected q remains soft-protected
 }
 const factoryRows=JSON.parse(gunzipSync(Buffer.from(overlay.factorySoftProtectedReservations,'base64'),{maxOutputLength:8*1024*1024}));
 function assertSet(category,expected){const actual=[...found.values()].filter(r=>r.category===category).map(r=>r.id).sort();check(new Set(expected).size===expected.length&&same(expected.sort(),actual),'current projected industrial protection set differs '+category);}
 assertSet('factory',factoryRows.flatMap(([district,qs])=>qs.map(q=>id('factory',district,q))));
 assertSet('freight',overlay.freightSoftProtectedReservations.map(([district,q])=>id('freight',district,q)));
 const counts={factory:7339,freight:70,shared:1557},rows=[...found.values()],byDistrict=new Map();
 check(railAdded.filter(r=>r.category==='factory').length===190&&railAdded.filter(r=>r.category==='freight').length===7&&rows.length===8966,'current projected industrial soft count differs');
 for(const row of rows){const a=byDistrict.get(row.district)??[];a.push(row);byDistrict.set(row.district,a);}
 return registerSoftSet({rows,byDistrict,counts,digests:{...latestSoftDigests,railOverlay:railSoftOverlaySHA},added:[...base.added,...railAdded],removed:base.removed,railAdded,actualLandRights:null,mayActivate:false});
}
const softOwnerManifestSHA='af560ca8c8883a7b8d0d7038bc4e79fdc8413f488576a5b3c2f46155788d3c40';
// V7.3 explicit source-only overlay. Older V7.2 proofs remain reproducible.
function appendPlanningReservations(prior,soft,delta){
 const occupied=new Set(prior.reservations.flatMap(r=>cells(r.q))),ids=new Set(prior.reservations.map(r=>r.id)),fireCells=new Map();
 for(const row of delta.fireRows){
  check(validGrid(row.q)&&!ids.has(row.id)&&cells(row.q).every(c=>!occupied.has(c)&&(!fireCells.has(c)||fireCells.get(c)===row.originalOwnerId))&&prior.externalRects.every(r=>!overlapRect(streetRect(...row.q),r.rect)),'new provisional fire hold conflicts with original exact hard reservation or different fire owner');
  prior.reservations.push(row);ids.add(row.id);for(const cell of cells(row.q))fireCells.set(cell,row.originalOwnerId);
 }
 prior.counts={...prior.counts,fireProvisional:delta.fireRows.length,total:prior.reservations.length};
 const oldIds=new Set(soft.rows.map(r=>r.id));
 for(const row of delta.factoryRows){check(validGrid(row.q)&&!oldIds.has(row.id),'designated factory proposal duplicates exact soft reservation');oldIds.add(row.id);}
 const rows=[...soft.rows,...delta.factoryRows],byDistrict=new Map();
 for(const row of rows){const a=byDistrict.get(row.district)??[];a.push(row);byDistrict.set(row.district,a);}
 return registerSoftSet({...soft,rows,byDistrict,counts:{...soft.counts,factory:soft.counts.factory+delta.factoryRows.length},digests:{...soft.digests,designatedFactory:planningDeltaDigests.designatedFactory},added:[...soft.added,...delta.factoryRows],designatedAdded:delta.factoryRows,actualLandRights:null,mayActivate:false});
}
export function openSoftOwnerResolver({ownerManifestFile=join(root,'development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/manifest.json'),ownerManifestRaw,ownerShardsRaw={},softReservations}={}){
 const bytes=ownerManifestRaw===undefined?readFileSync(ownerManifestFile):Buffer.from(ownerManifestRaw);
 check(createHash('sha256').update(bytes).digest('hex')===softOwnerManifestSHA,'wrong exact soft owner identity manifest');
 const manifest=JSON.parse(bytes);
 check(samePin(manifest.sourcePin)&&manifest.sourceOnly===true&&manifest.mayActivate===false&&manifest.originalFactoryFullSHA==='b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396'&&manifest.sharedFullSHA==='67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5'&&manifest.indexFullSHA==='f1edbbc2620d50f9e1b82d22cbb2ce57880dc2822c11f3183c65a525dc65321c'&&manifest.partitions.length===12&&manifest.districts.length===296,'invalid soft owner identity manifest');
 const verified=verifiedSoftSets.get(softReservations);check(verified instanceof Map,'soft owner resolution requires exact verified proposal source');
 const cache=new Map(),partitions=new Map(manifest.partitions.map(r=>[r.state,r])),districts=new Map(manifest.districts.map(r=>[r.district,r]));
 check(partitions.size===12&&districts.size===296,'duplicate soft owner identity index boundary');
 function forState(state){
  if(cache.has(state))return cache.get(state);const part=partitions.get(state);check(part,'unknown exact owner identity state');
  const raw=ownerShardsRaw[state]===undefined?readFileSync(join(root,part.path)):Buffer.from(ownerShardsRaw[state]);
  check(createHash('sha256').update(raw).digest('hex')===part.rawSHA,'wrong exact soft owner partition '+state);
  const wrapper=JSON.parse(raw),decoded=gunzipSync(Buffer.from(wrapper.gzip,'base64'),{maxOutputLength:16*1024*1024});
  check(wrapper.state===state&&wrapper.sha===part.decodedSHA&&createHash('sha256').update(decoded).digest('hex')===part.decodedSHA,'wrong decoded soft owner partition '+state);
  const rows=JSON.parse(decoded),map=new Map();check(rows.length===part.districts,'soft owner partition district count differs');
  for(const row of rows){const ref=districts.get(row.district);check(ref&&!map.has(row.district)&&row.district.split('-')[1]===state&&row.dedicated.length===ref.dedicated&&row.shared.length===ref.shared&&createHash('sha256').update(JSON.stringify(row)).digest('hex')===ref.sha256,'soft owner original district proof differs');map.set(row.district,row);}
  cache.set(state,map);return map;
 }
 function resolve(r){
  const encoded=verified.get(r?.id);check(encoded,'soft owner not present in exact verified proposal source');
  const canonical=JSON.parse(encoded);check(r.category===canonical.category&&r.district===canonical.district&&same(r.q,canonical.q)&&r.sourceDigest===canonical.sourceDigest&&r.proofSha256===canonical.proofSha256&&same(r.ownerIdentity,canonical.ownerIdentity),'soft owner input does not match exact receipt');
  check(r.reasons===undefined||(Array.isArray(r.reasons)&&r.reasons.every(v=>['parcelOverlap','originalForward','originalReverse','proposedConnector'].includes(v))),'invalid soft conflict reason');
  r={...canonical,...(r.reasons?{reasons:[...r.reasons]}:{})};
  if(r.category==='freight'){check(typeof r.ownerIdentity==='string','freight owner identity unavailable');return r;}
  check(['factory','shared'].includes(r.category)&&(r.proofSha256===softDigests[r.category]||r.proofSha256===latestSoftDigests[r.category]||r.proofSha256===railSoftOverlaySHA||r.proofSha256===planningDeltaDigests.designatedFactory),'unknown soft reservation category');
  if(r.ownerIdentity!==null){check((r.category==='factory'&&[latestSoftDigests.school304Correction,latestSoftDigests.legacy31,railSoftOverlaySHA,planningDeltaDigests.designatedFactory].includes(r.ownerOverlaySHA))||(r.category==='shared'&&r.ownerOverlaySHA===latestSoftDigests.sharedRailCorrection),'unverified soft replacement owner identity');return r;}
  const row=forState(r.district.split('-')[1]).get(r.district);check(row&&row.sourceDigest===r.sourceDigest,'soft reservation original owner source differs');
  const matches=(r.category==='factory'?row.dedicated:row.shared).filter(x=>same(x.q,r.q));
  check(matches.length===1,'soft proposal original owner identity missing/ambiguous '+r.id);
  const record=matches[0];
  if(r.category==='factory'){check(typeof record.factoryId==='string'&&Array.isArray(record.originalQ)&&Array.isArray(record.originalDoor),'invalid original factory identity');return {...r,ownerIdentity:record.factoryId,originalOwnerQ:record.originalQ,originalOwnerDoor:record.originalDoor,ownerLookupKey:null,ownerIndexSHA:manifest.indexFullSHA};}
  check(Array.isArray(record.members)&&record.members.length>0&&record.members.every(m=>typeof m.factoryId==='string'&&Array.isArray(m.originalDoor)),'invalid shared original member identity');
  return {...r,ownerIdentity:record.members.map(m=>m.factoryId),originalMemberDoors:record.members.map(m=>({factoryId:m.factoryId,door:m.originalDoor})),ownerLookupKey:null,ownerIndexSHA:manifest.indexFullSHA};
 }
 return {resolve,manifestSHA:softOwnerManifestSHA,indexFullSHA:manifest.indexFullSHA};
}

export function softFallbackPermitted({anyExhaustedEmpty,allCleanSearchExhausted,cleanCombinationSearchCapped}){
 check([anyExhaustedEmpty,allCleanSearchExhausted,cleanCombinationSearchCapped].every(v=>typeof v==='boolean'),'invalid soft fallback search proof');
 return anyExhaustedEmpty||(allCleanSearchExhausted&&!cleanCombinationSearchCapped);
}
function softOptionConflicts(softRows,q,walk){
 const bounds=streetRect(...q),paths=[['originalForward',walk.originalForward.points],['originalReverse',walk.originalReverse.points],['proposedConnector',walk.proposedSameSideConnector]];
 const pathBounds=paths.map(([kind,p])=>{const x=p.map(q=>q[0]),y=p.map(q=>q[1]);return {kind,p,bounds:[Math.min(...x)-8,Math.min(...y)-8,Math.max(...x)-Math.min(...x)+16,Math.max(...y)-Math.min(...y)+16]};});
 const out=[];
 for(const r of softRows){const reasons=[];if(overlapRect(bounds,r.rect))reasons.push('parcelOverlap');
  for(const p of pathBounds)if(p.bounds[0]<=r.rect[0]+r.rect[2]&&r.rect[0]<=p.bounds[0]+p.bounds[2]&&p.bounds[1]<=r.rect[1]+r.rect[3]&&r.rect[1]<=p.bounds[1]+p.bounds[3]&&pathHits(p.p,r.rect))reasons.push(p.kind);
  if(reasons.length)out.push({...r,reasons});
 }
 return out;
}

// Only the known previous selected school component is reconstructed. A
// new unsigned industrial rectangle is not a legal blocker. If its
// intersection is real, report the exact original owner and reason; an
// unverifiable prior route remains unresolved, not equivalent evidence.
export function auditPreviouslySelectedSoftDelta({components,mapRoot=join(root,'development/map-versioning/rebuild/rail-map'),deltaScope='latest55',...proofs}={}){
 check(['latest55','rail197','all252','planning121','municipal94','municipalReplacement6'].includes(deltaScope),'invalid exact soft delta scope');
 const retained=auditPreviouslySelectedConnectors({components,mapRoot,...proofs});
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),native=surveyTiles(retainedWorld(ctx.artifact));
 const delta=deltaScope==='planning121'?loadAdditionalPlanningReservations(ctx,proofs.planningDeltaInputs):null,municipal=['municipal94','municipalReplacement6'].includes(deltaScope)?loadMunicipalPlanningReservations(ctx,proofs.municipalDeltaInputs):null,latest=delta||municipal?null:deltaScope==='latest55'?loadLatestSoftIndustryReservations(proofs):loadCurrentSoftIndustryReservations(proofs);
 const deltaRows=municipal?(deltaScope==='municipalReplacement6'?municipal.replacements:municipal.rows.filter(r=>r.pathProtection!==false)):delta?[...delta.fireRows,...delta.factoryRows]:deltaScope==='rail197'?latest.railAdded:latest.added;
 if(deltaScope==='municipalReplacement6')check(deltaRows.length===6,'missing exact six civic replacement proof');
 const input=new Map(components.map(e=>[e.district+'/'+e.sourceId+'/'+e.kind,e])),rows=[];
 for(const [district,selected] of Object.entries(Object.groupBy(retained.rows,e=>e.district))){
  const {view,districtSurface}=ctx.districtFor(district),ground=streetGround(view,native);
  const added=deltaRows.filter(r=>{const b=r.rect;return districtSurface.intersects([b[0]-8,b[1]-8,b[2]+16,b[3]+16]);}).map(r=>({...r,proofSha256:delta||municipal?r.proofSha256:r.ownerOverlaySHA===railSoftOverlaySHA?railSoftOverlaySHA:latestSoftDigests[r.category]}));
  for(const e of selected){
   const original=input.get(e.district+'/'+e.sourceId+'/'+e.kind),origin=view.locate(e.sourceId)?.point,anchor=e.connector[0];
   check(origin&&Number.isFinite(original.forward)&&Number.isFinite(original.reverse),'missing exact original prior route evidence');
   const forward=ground.walk(origin,anchor,{limit:2500}),reverse=ground.walk(anchor,origin,{limit:2500});
   const valid=(r,a,b,expected)=>r&&samePoint(r.points[0],a)&&samePoint(r.points.at(-1),b)&&Math.abs(routeMetres(r.points)-r.distanceM)<=1e-6&&Math.abs(r.distanceM-expected)<=1e-6&&pathWithinSignedDistrict(r.points,districtSurface);
   if(!valid(forward,origin,anchor,original.forward)||!valid(reverse,anchor,origin,original.reverse)){rows.push({...e,state:'prior-exact-native-route-unverifiable',softDeltaConflicts:null});continue;}
   const walk={originalForward:forward,originalReverse:reverse,proposedSameSideConnector:e.connector};
   const conflicts=softOptionConflicts(added,e.q,walk);
   rows.push({...e,state:'prior-exact-native-route-reverified',softDeltaConflicts:conflicts,originalForwardM:forward.distanceM,originalReverseM:reverse.distanceM});
  }
 }
 return {scope:'previously-selected-school-soft-delta-exact-native-source-recheck-v1',observed:rows.length,reverified:rows.filter(r=>r.state==='prior-exact-native-route-reverified').length,
  unverifiable:rows.filter(r=>r.state!=='prior-exact-native-route-reverified'),conflicts:rows.filter(r=>r.softDeltaConflicts?.length),rows,mayActivate:false,formalWriteAuthorized:false};
}

// Only a separately persisted exact owner receipt may seed previously
// discovered priority geometry. It never acts as legal occupancy or title.
const priorityRetentionSHA='b75efbea4ae2924053105fd18a062a32ff8eb370fd93440dec2e3cc98b57d7bf';
function loadPriorityRetentionReceipt(raw,file){
 const bytes=Buffer.from(raw??readFileSync(file??join(root,'development/map-versioning/rebuild/evidence/school-multiparcel-v74-retained-priority-receipt.json')));
 check(createHash('sha256').update(bytes).digest('hex')===priorityRetentionSHA,'wrong exact prior priority retention receipt');
 const r=JSON.parse(bytes);
 check(r.schema==='school-v74-verified-priority-retention-receipt'&&samePin(r.sourcePin)&&r.originalSchoolSHA===proofDigests.school&&r.sourceOnly===true&&r.formalWriteAuthorized===false&&r.mayActivate===false&&Array.isArray(r.districts),'invalid exact prior priority retention receipt');
 const entries=new Map(r.districts.map(x=>[x.district,x]));check(entries.size===r.districts.length,'duplicate retained priority district');
 return entries;
}
function verifyRetainedPriorityOption({saved,lot,c,kind,shape,ground,occupied,fixedInner,priorAcceptedPaths,priorAcceptedConnectors,priorAcceptedLayouts,land,barriers,airportRects,extraRects,districtSurface,routeCache,softRows}){
 const q=saved.q,spec=dimensions(c,kind),bounds=streetRect(...q);
 check(validGrid(q)&&!cells(q).some(k=>occupied.has(k))&&!priorAcceptedPaths.some(p=>pathHits(p,inner(q)))&&land.eligible(shape,...q)&&!barriers.hit(bounds)&&!airportRects.some(r=>overlapRect(bounds,r)),'retained priority original site now conflicts with current protection');
 const candidates=[];
 for(const facing of ['N','S','W','E']){
  if(!same(q.slice(2),candidateGridSize(spec,facing)))continue;
  let proposed;try{proposed=proposalLot(q,spec,facing,'candidate-school/'+lot.id+'/'+kind);}catch{continue;}
  if(!samePoint(proposed.point,saved.door))continue;
  const layout=proposed.proposedNativeLocalLayout;
  if(priorAcceptedPaths.some(path=>layout.parkingGeometry.some(r=>pathHits(path,r)))||priorAcceptedConnectors.some(path=>layout.roads.some(r=>pathHits(path,r)))||!inside(proposed.rect,bounds)||!shape.contains(proposed.rect)||!districtSurface.contains(proposed.rect))continue;
  const walk=possibleWalk(ground,lot,proposed,q,maxWalk[c.source.type],fixedInner,districtSurface,routeCache,priorAcceptedLayouts);
  if(!walk||extraRects.some(r=>pathHits(walk.proposedSameSideConnector,r))||!samePoint(walk.proposedSameSideConnector.at(-1),proposed.point))continue;
  if(Math.abs(walk.originalForward.distanceM-saved.forward)>1e-6||Math.abs(walk.originalReverse.distanceM-saved.reverse)>1e-6||Math.abs(walk.proposedConnectorDistanceM-saved.connector)>1e-6)continue;
  candidates.push({kind,q,lot:proposed,walk,softConflicts:softOptionConflicts(softRows,q,walk)});
 }
 check(candidates.length===1,'retained priority original door/geometry/route no longer uniquely reverified');
 return candidates[0];
}
export function reviewSchoolMultiparcel({mapRoot=join(root,'development/map-versioning/rebuild/rail-map'),
 schoolFile,institutionFile,jointFile,extraFile,extraRaw,stationFile,stationRaw,airportFile,airportRaw,annexFile,annexRaw,annex6File,annex6Raw,annexFinalFile,annexFinalRaw,retargetFile,retargetRaw,factoryFile,factoryRaw,freightFile,freightRaw,sharedFile,sharedRaw,factoryCurrentFile,factoryCurrentRaw,factoryLatestFile,factoryLatestRaw,legacy31File,legacy31Raw,freightCurrentFile,freightCurrentRaw,sharedCurrentFile,sharedCurrentRaw,school304CorrectionFile,school304CorrectionRaw,sharedRailCorrectionFile,sharedRailCorrectionRaw,railOverlayFile,railOverlayRaw,ownerManifestFile,ownerManifestRaw,ownerShardsRaw,districtIds,planningDeltaInputs,compactOutput=false,targetCohort='priority',priorityRetentionRaw,priorityRetentionFile,municipalDeltaInputs,searchRadiusCells=12,maxOptions=8,progress=()=>{},progressRow=()=>{},progressRowDetail=()=>{},progressDistrict=()=>{}}={}){
 check(['priority','whole-campus-fully-occupied-no-priority','whole-campus-fully-occupied-after-priority'].includes(targetCohort)&&(targetCohort==='priority'||Array.isArray(districtIds)),'invalid source-only school target cohort');
 // Main-city new municipal/justice source owners are still finalizing their
 // exact unsigned protection union. Do not silently search across their q.
 if(targetCohort==='whole-campus-fully-occupied-after-priority')check(districtIds.every(id=>!id.endsWith('-D01')&&id!=='YD-XL-XLC-YX')||municipalDeltaInputs!==undefined,'mixed main district requires exact current municipal/justice planning reservation proof');
 check(national&&m===24&&Number.isSafeInteger(searchRadiusCells)&&searchRadiusCells>0&&searchRadiusCells<=12&&
   Number.isSafeInteger(maxOptions)&&maxOptions>=2&&maxOptions<=16,'invalid static candidate scope');
 verifySourceModules();
 const prior=loadFixedCampusReservations({schoolFile,institutionFile,jointFile,extraFile,extraRaw,stationFile,stationRaw,airportFile,airportRaw,annexFile,annexRaw,annex6File,annex6Raw,annexFinalFile,annexFinalRaw,retargetFile,retargetRaw}),ctx=openVerifiedSchoolBoundaryContext(mapRoot),artifact=ctx.artifact;
 const ids=districtIds??prior.school.districts.map(r=>r.district);
 check(Array.isArray(ids)&&ids.length&&new Set(ids).size===ids.length&&ids.every(id=>artifact.manifest.districts.some(r=>r.id===id)),'invalid district selection');
 let softIndustry=loadCurrentSoftIndustryReservations({factoryFile,factoryRaw,freightFile,freightRaw,sharedFile,sharedRaw,factoryCurrentFile,factoryCurrentRaw,factoryLatestFile,factoryLatestRaw,legacy31File,legacy31Raw,freightCurrentFile,freightCurrentRaw,sharedCurrentFile,sharedCurrentRaw,school304CorrectionFile,school304CorrectionRaw,sharedRailCorrectionFile,sharedRailCorrectionRaw,railOverlayFile,railOverlayRaw,ownerManifestFile,ownerManifestRaw,ownerShardsRaw});
 const planningDelta=planningDeltaInputs===undefined?null:loadAdditionalPlanningReservations(ctx,planningDeltaInputs);
 if(planningDelta)softIndustry=appendPlanningReservations(prior,softIndustry,planningDelta);
 const municipalDelta=municipalDeltaInputs===undefined?null:loadMunicipalPlanningReservations(ctx,{...municipalDeltaInputs,verifyOwnerDistricts:ids});
 if(municipalDelta){
  const occupied=new Set(prior.reservations.flatMap(r=>cells(r.q))),known=new Set(prior.reservations.map(r=>r.id));
  for(const row of municipalDelta.rows){
   check(validGrid(row.q)&&!known.has(row.id)&&cells(row.q).every(c=>!occupied.has(c))&&prior.externalRects.every(r=>!overlapRect(streetRect(...row.q),r.rect)),'new municipal protection conflicts with an existing exact hard reservation');
   prior.reservations.push(row);known.add(row.id);for(const k of cells(row.q))occupied.add(k);
  }
  prior.counts={...prior.counts,municipalProvisional:municipalDelta.rows.length,municipalCurrentProspective:municipalDelta.currentProspectiveCount,municipalRetiredAllocationOnly:municipalDelta.retired.length,total:prior.reservations.length};
 }
 let softOwnerResolver=null;
 const softRefs=new Map(artifact.manifest.districts.map(r=>[r.id,r.digest]));for(const r of softIndustry.rows)check(softRefs.get(r.district)===r.sourceDigest,'soft industry original signed source differs');
 const {base}=nationalIndex(),regions=world('regions.json'),hydro=world('hydrology.json'),transport=world('transport-network.json');
 check(artifact.manifest.waterDigest===hash(hydro)&&artifact.manifest.transportDigest===hash(transport),'original terrain/transport proof differs');
 const footprintByDistrict=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId);
 const cellsByDistrict=Object.groupBy(world('land-cells.json'),r=>r[0]),constraints=siteConstraints(hydro,transport);
 verifyAdditionalReservationGeometry(prior,artifact,base);
 const fixedCells=new Map();
 for(const q of prior.reservations)for(const k of cells(q.q))fixedCells.set(k,q.id);
 const priorityRetention=targetCohort==='whole-campus-fully-occupied-after-priority'?loadPriorityRetentionReceipt(priorityRetentionRaw,priorityRetentionFile):null;
 const native=surveyTiles(retainedWorld(artifact)),districts=[];
 let observed=0,complete=0,geometryBlocked=0,cleanComplete=0,softConflictComplete=0;
 for(const id of ids){
  const shard=artifact.district(id),ref=artifact.manifest.districts.find(r=>r.id===id),boundary=base.shards.find(q=>q.districtId===id);
  const previous=prior.school.districts.find(q=>q.district===id),region=regions.find(q=>q.id===id);
  const {view,districtSurface,adminDigest}=ctx.districtFor(id);
  check(previous?.sourceDigest===ref.digest&&boundary?.digest===adminDigest&&region&&Array.isArray(footprintByDistrict[id])&&Array.isArray(cellsByDistrict[id]),'original district provenance differs');
  const rows=[],compact=r=>({sourceId:r.sourceId,state:r.state,reason:r.reason,existingAcademicSeats:r.existingAcademicSeats,additionalAcademicSeats:r.additionalAcademicSeats,
    cleanSearchIncomplete:r.cleanSearchIncomplete,cleanAlternativesExhausted:r.cleanAlternativesExhausted,cleanCombinationSearchCapped:r.cleanCombinationSearchCapped,fullCleanOrientationSearch:r.fullCleanOrientationSearch,
    activationBlockedByCompetingUnsignedGeometry:r.activationBlockedByCompetingUnsignedGeometry,softReservationConflicts:r.softReservationConflicts,actualLandRights:null,mayActivate:false,
    components:r.components?.map(c=>({kind:c.kind,q:c.q,door:c.candidateDoor,forward:c.walk.originalForward.distanceM,reverse:c.walk.originalReverse.distanceM,connector:c.walk.proposedConnectorDistanceM,softReservationConflicts:c.softReservationConflicts}))}),
    recordRow=r=>{const evidence=compact(r);progressRowDetail({id,sourceDigest:ref.digest,adminDigest,...evidence});rows.push(compactOutput?evidence:r);},
    sourceBlocked=previous.rows.filter(r=>r.state==='campus-land-or-explicit-migration-required'),
    targets=sourceBlocked.filter(r=>targetCohort==='priority'?r.oldOccupied<r.searched:r.oldOccupied===r.searched)
   .sort((a,b)=>(a.searched-a.oldOccupied)-(b.searched-b.oldOccupied)||a.sourceId.localeCompare(b.sourceId));
  if(targetCohort==='whole-campus-fully-occupied-no-priority')check(sourceBlocked.every(r=>r.oldOccupied===r.searched),'mixed district needs verified prior priority reservations');
  if(!targets.length){districts.push({id,adminDigest,rows});progress({id,targets:0,complete:0});continue;}
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprintByDistrict[id],
   landCells:cellsByDistrict[id],constraints,expansionKm2:region.constructionKm2.expansion});
  const barriers=buildSignedSchoolSurfaceBarrierIndex(shard),ground=streetGround(view,native);
  const touchesDistrict=r=>districtSurface.intersects([r[0]-8,r[1]-8,r[2]+16,r[3]+16]);
  const extraRects=[...prior.reservations.filter(r=>r.protectWhole&&r.pathProtection!==false).map(r=>streetRect(...r.q)),...prior.externalRects.map(r=>r.rect)].filter(touchesDistrict);
  const airportRects=prior.externalRects.map(r=>r.rect);
  const softRows=softIndustry.rows.filter(r=>r.district===id||touchesDistrict(r.rect));
  const occupied=new Set(fixedCells.keys()),fixedInner=[...prior.reservations.filter(r=>!r.protectWhole&&r.district===id).map(r=>inner(r.q)),...extraRects],priorAcceptedPaths=[],priorAcceptedConnectors=[],priorAcceptedLayouts=[];
  for(const p of shard.places)for(const b of p.blocks)for(const k of cells(b))occupied.add(k);
  const placeMap=new Map(shard.places.map(p=>[p.id,p]));
  let priorityRetained=0,priorityRetainedComponents=0;
  if(priorityRetention){
   const receipt=priorityRetention.get(id),priorityRows=sourceBlocked.filter(r=>r.oldOccupied<r.searched).sort((a,b)=>(a.searched-a.oldOccupied)-(b.searched-b.oldOccupied)||a.sourceId.localeCompare(b.sourceId));
   check(receipt&&receipt.sourceDigest===ref.digest&&receipt.adminDigest===adminDigest&&receipt.rows.length===priorityRows.length&&same(receipt.rows.map(r=>r.sourceId),priorityRows.map(r=>r.sourceId)),'retained prior priority rows not exact native source coverage/order');
   for(let n=0;n<priorityRows.length;n++){
    const row=priorityRows[n],saved=receipt.rows[n];
    check(saved.actualLandRights===null&&saved.mayActivate===false,'retained prior planning evidence purports actual rights');
    if(!saved.components){const aggregate=saved.state==='blocked-aggregate-exact-no-complete-geometry'&&id==='YD-XL-XLC-YX'&&receipt.aggregateCoverageRef==='0d6632795c3a39858a764a4778697966586ad349'&&receipt.rows.filter(r=>r.components).length===10&&receipt.rows.filter(r=>r.state==='blocked-aggregate-exact-no-complete-geometry').length===103&&saved.detailRetained===false;check(saved.state==='blocked-no-complete-connected-multiparcel-candidate'||aggregate,'unproved original priority row cannot be skipped');continue;}
    check(saved.components.length===4&&new Set(saved.components.map(c=>c.kind)).size===4&&saved.components.every(c=>['wing','gym','field','court'].includes(c.kind)&&Array.isArray(c.q)&&[c.forward,c.reverse,c.connector].every(v=>Number.isFinite(v)&&v>=0)),'incomplete prior priority physical proof');
    const lot=view.locate(row.sourceId),shape=land.shapes.get(row.settlement),place=placeMap.get(row.settlement);
    check(lot&&shape&&place&&lot.settlementId===row.settlement&&lot.spec.type===row.sourceType&&lot.spec.capacity.amount===row.sourceSeats&&same(lot.rect,row.oldFootprint)&&same(lot.point,row.oldPoint),'retained original priority school differs');
    const c=schoolCampusCandidate(lot),routeCache=new Map(),options={};
    for(const component of saved.components){const kind=component.kind;options[kind]=[verifyRetainedPriorityOption({saved:component,lot,c,kind,shape,ground,occupied,fixedInner,priorAcceptedPaths,priorAcceptedConnectors,priorAcceptedLayouts,land,barriers,airportRects,extraRects,districtSurface,routeCache,softRows})];}
    const combined=chooseComplete(options);check(combined.selected?.length===4&&!combined.searchCapped,'retained priority four-part route/parking combination no longer reverified');
    for(const q of combined.selected){for(const k of cells(q.q)){check(!occupied.has(k)&&!fixedCells.has(k),'retained priority candidate overlaps exact existing reservation');occupied.add(k);fixedCells.set(k,q.lot.id);}fixedInner.push(inner(q.q));
     priorAcceptedPaths.push(q.walk.originalForward.points,q.walk.originalReverse.points,q.walk.proposedSameSideConnector);priorAcceptedConnectors.push(q.walk.proposedSameSideConnector);priorAcceptedLayouts.push(q.lot.proposedNativeLocalLayout);}
    priorityRetained++;priorityRetainedComponents+=4;
   }
  }
  for(const row of targets){
   observed++;
   const lot=view.locate(row.sourceId),shape=land.shapes.get(row.settlement),place=placeMap.get(row.settlement);
   check(lot&&shape&&place&&lot.settlementId===row.settlement&&lot.spec.type===row.sourceType&&
     lot.spec.capacity.amount===row.sourceSeats&&same(lot.rect,row.oldFootprint)&&same(lot.point,row.oldPoint),'retained original school differs');
   const c=schoolCampusCandidate(lot),limit=maxWalk[c.source.type],byKind={},stats={},routeCache=new Map();
   const [x,y]=lot.point,ci=Math.floor((x-420)/840),cj=rowAt(y);
   const kinds=['wing','gym','field','court'],states={},ringPoints=[...ring(ci,cj,searchRadiusCells)];
   function collect(kind,cleanTarget){
    const state=states[kind]??(states[kind]={next:0,clean:new Map(),dirty:new Map(),seen:new Set(),stat:{searched:0,occupied:0,landRejected:0,protectedRejected:0,layoutRejected:0,walkRejected:0,routeProved:0,softConflictRouteProved:0}});
    const {clean,dirty,seen,stat}=state,spec=dimensions(c,kind);
    while(state.next<ringPoints.length&&clean.size<cleanTarget){
     const [i,j]=ringPoints[state.next++];
     for(const facing of ['N','S','W','E']){
      const q=[i,j,...candidateGridSize(spec,facing)],key=q.join(',')+':'+facing;
      if(seen.has(key))continue;seen.add(key);stat.searched++;
      if(!validGrid(q)||cells(q).some(k=>occupied.has(k))){stat.occupied++;continue;}
      if(priorAcceptedPaths.some(p=>pathHits(p,inner(q)))){stat.protectedRejected++;continue;}
      if(!land.eligible(shape,...q)){stat.landRejected++;continue;}
      const bounds=streetRect(...q);
      if(barriers.hit(bounds)||airportRects.some(r=>overlapRect(bounds,r))){stat.protectedRejected++;continue;}
      let proposed;try{proposed=proposalLot(q,spec,facing,'candidate-school/'+lot.id+'/'+kind);}catch{stat.layoutRejected++;continue;}
      const proposedLayout=proposed.proposedNativeLocalLayout;
      if(priorAcceptedPaths.some(path=>proposedLayout.parkingGeometry.some(r=>pathHits(path,r)))||priorAcceptedConnectors.some(path=>proposedLayout.roads.some(r=>pathHits(path,r)))){stat.protectedRejected++;continue;}
      if(!inside(proposed.rect,bounds)||!shape.contains(proposed.rect)||!districtSurface.contains(proposed.rect)){stat.layoutRejected++;continue;}
      const walk=possibleWalk(ground,lot,proposed,q,limit,fixedInner,districtSurface,routeCache,priorAcceptedLayouts);
      if(!walk||extraRects.some(r=>pathHits(walk.proposedSameSideConnector,r))){stat.walkRejected++;continue;}
      check(samePoint(walk.proposedSameSideConnector.at(-1),proposed.point),'candidate door connector mismatch');
      stat.routeProved++;
      const softConflicts=softOptionConflicts(softRows,q,walk),parcelKey=q.join(','),target=softConflicts.length?dirty:clean;
      if(softConflicts.length)stat.softConflictRouteProved++;
      // Keep bounded best conflicting parcels only for a later, justified
      // fallback. Never stop an incomplete clean search because dirty options
      // were discovered; they are not legal exclusions.
      if(target===dirty&&!target.has(parcelKey)&&target.size>=maxOptions){
       const rank=list=>Math.min(...list.map(o=>o.softConflicts.length));
       const worst=[...target.entries()].sort((a,b)=>rank(b[1])-rank(a[1]))[0];
       if(softConflicts.length>=rank(worst[1]))continue;target.delete(worst[0]);
      }
      const list=target.get(parcelKey)??[];
      list.push({kind,q,lot:proposed,walk,softConflicts});target.set(parcelKey,list);
     }
    }
    state.exhausted=state.next===ringPoints.length;
   }
   const cleanGroups=()=>Object.fromEntries(kinds.map(kind=>[kind,states[kind].clean]));
   const allCleanSearchExhausted=()=>kinds.every(k=>states[k].exhausted);
   for(const kind of kinds)collect(kind,maxOptions);
   let cleanSearch=chooseCleanOrientationCombination(cleanGroups(),allCleanSearchExhausted());
   let cleanOptions=cleanSearch.options,cleanCombined=cleanSearch.result;
   const provedEmpty=()=>kinds.some(k=>states[k].exhausted&&states[k].clean.size===0);
   if(!cleanCombined.selected&&!provedEmpty()&&kinds.some(k=>!states[k].exhausted)){
    // Continue each original iterator, rather than repeating the initial
    // search. A cap is not proof that no clean combination exists.
    for(const kind of kinds)if(!states[kind].exhausted)collect(kind,32);
    cleanSearch=chooseCleanOrientationCombination(cleanGroups(),allCleanSearchExhausted());
    cleanOptions=cleanSearch.options;cleanCombined=cleanSearch.result;
   }
   const cleanAlternativesExhausted=softFallbackPermitted({anyExhaustedEmpty:provedEmpty(),allCleanSearchExhausted:kinds.every(k=>states[k].exhausted),cleanCombinationSearchCapped:cleanCombined.searchCapped});
   let combined=cleanCombined,softFallback=false,cleanSearchIncomplete=false;
   if(!cleanCombined.selected){
    if(cleanAlternativesExhausted){
     for(const kind of kinds)byKind[kind]=[...cleanOptions[kind],...rankOrientationOptions(states[kind].dirty,true)];
     combined=chooseComplete(byKind);softFallback=!!combined.selected;
    }else cleanSearchIncomplete=true;
   }else Object.assign(byKind,cleanOptions);
   for(const kind of kinds){const state=states[kind];stats[kind]={...state.stat,cleanDistinctParcelsRetained:state.clean.size,softDistinctParcelsRetained:state.dirty.size,
    cleanOrientationOptionsRetained:cleanOptions[kind].length,searchExhausted:state.exhausted};}
   const baseRow={sourceId:lot.id,type:c.source.type,settlement:row.settlement,
    unchangedOriginalTeaching:c.source,existingAcademicSeats:c.existingAcademicSeats,additionalAcademicSeats:0,
    sourceDependencyLocators:row.localSignedDependencyLocators,completeNationwideDependencyProof:false,
    searchRadiusCells,maxOptions,designWalkLimitM:limit,componentSearch:stats,combinationVisited:combined.visited,
    combinationSearchCapped:combined.searchCapped,cleanAlternativesExhausted,cleanSearchIncomplete,cleanCombinationSearchCapped:cleanCombined.searchCapped,fullCleanOrientationSearch:cleanSearch.fullOrientationSearch,
    softReservationPreference:'clean-first; fallback only after exhausted original bounded clean search; never legal prohibition',...pendingRights};
   if(!combined.selected){
    geometryBlocked++;progressRow({id,sourceId:lot.id,observed,complete,geometryBlocked,state:'blocked'});recordRow({...baseRow,state:'blocked-no-complete-connected-multiparcel-candidate',
     reason:cleanSearchIncomplete?'clean industrial alternative search capped/incomplete; no conflicting fallback authorized':Object.entries(byKind).filter(([k,v])=>!v.length).map(([k])=>k+' no qualified geometrically connected site').join('; ')||'no disjoint four-component route-compatible allocation'});
    continue;
   }
   if(softFallback){softOwnerResolver??=openSoftOwnerResolver({ownerManifestFile,ownerManifestRaw,ownerShardsRaw,softReservations:softIndustry});for(const o of combined.selected)o.softConflicts=o.softConflicts.map(softOwnerResolver.resolve);}
   const components=combined.selected.map(o=>({kind:o.kind,q:o.q,proposalId:o.lot.id,bounds:streetRect(...o.q),
    candidateFootprint:o.lot.rect,candidateDoor:o.lot.point,candidateThreshold:o.lot.threshold,proposedFacing:o.lot.facing,
    walk:o.walk,proposedNativeLocalLayout:o.lot.proposedNativeLocalLayout,
    physicalPlan:physical(c,o.kind,o.lot),softReservationConflicts:o.softConflicts,actualParcelTitle:null,actualNewDoor:null}));
   for(const q of combined.selected){for(const k of cells(q.q)){check(!occupied.has(k)&&!fixedCells.has(k),'candidate overlaps existing reservation');occupied.add(k);fixedCells.set(k,q.lot.id);}fixedInner.push(inner(q.q));
    priorAcceptedPaths.push(q.walk.originalForward.points,q.walk.originalReverse.points,q.walk.proposedSameSideConnector);
    priorAcceptedConnectors.push(q.walk.proposedSameSideConnector);priorAcceptedLayouts.push(q.lot.proposedNativeLocalLayout);}
   const currentSoft=components.flatMap(c=>c.softReservationConflicts.map(r=>({...r,schoolComponent:c.kind})));check(!softFallback||currentSoft.length>0,'fallback must identify actual competing unsigned geometry');
   complete++;if(softFallback)softConflictComplete++;else cleanComplete++;
   progressRow({id,sourceId:lot.id,observed,complete,geometryBlocked,cleanComplete,softConflictComplete,state:softFallback?'complete-with-soft-conflicts':'complete',q:components.map(c=>[c.kind,c.q]),softReservationConflicts:currentSoft});recordRow({...baseRow,state:softFallback?'complete-multiparcel-geometry-soft-owner-resolution-required':'complete-multiparcel-geometry-and-original-road-corner-candidate',components,softReservationConflicts:currentSoft,activationBlockedByCompetingUnsignedGeometry:softFallback,
    required:['actual title and legal campus owner','new signed parcel and local roadway continuity','actual signed school-side connector and permission','joint cross-purpose final route dependency closure',...(softFallback?['resolve explicitly listed competing unsigned industry/freight candidate geometry with original owner before any activation']:[])],
    originalRoadRoutesVerified:4,formalWriteAuthorized:false,mayActivate:false});
  }
  districts.push({id,adminDigest,sourceDigest:ref.digest,priorityRetained,priorityRetainedComponents,rows});
  progressDistrict({id,sourceDigest:ref.digest,rows:compactOutput?rows:rows.map(compact)});
  progress({id,targets:targets.length,priorityRetained,priorityRetainedComponents,complete:rows.filter(r=>r.components).length,cleanComplete:rows.filter(r=>r.components&&!r.activationBlockedByCompetingUnsignedGeometry).length,softConflictComplete:rows.filter(r=>r.activationBlockedByCompetingUnsignedGeometry).length});
 }
 if(districtIds===undefined)check(observed===2720&&districts.length===296,'missing priority school rows');
 return {scope:'school-connected-multiparcel-candidate-source-v1',pin:expectedSchoolSourcePin,priorProofDigests:proofDigests,
  sourceGeometryRef,sourceBarrierRef,sourceBarrierIntegrationRef,preservedFixedReservations:prior.counts,planningDeltaProof:planningDelta?.digests??null,municipalDeltaProof:municipalDelta?.digests??null,targetCohort,compactOutput,softReservationProof:{counts:softIndustry.counts,digests:softIndustry.digests,actualLandRights:null,mayActivate:false},observed,complete,geometryBlocked,cleanComplete,softConflictComplete,districts,
  actualPlacedCount:0,...pendingRights};
}
// New source entry point is explicit; historical proof replay is unchanged.
export function reviewSchoolMultiparcelV73({planningDeltaInputs={},...options}={}){
 return reviewSchoolMultiparcel({...options,planningDeltaInputs});
}
// Current source entry explicitly binds both owner planning scopes.
export function reviewSchoolMultiparcelV75({municipalDeltaInputs={},planningDeltaInputs={},...options}={}){
 return reviewSchoolMultiparcel({...options,planningDeltaInputs,municipalDeltaInputs});
}
// Current final civic overlay retains old six q as allocation locks only;
// it changes prospective obstruction projections, never signed streets.
export function reviewSchoolMultiparcelV75Final({municipalDeltaInputs={},planningDeltaInputs={},...options}={}){
 const replacementFile=municipalDeltaInputs.replacementFile??(municipalDeltaInputs.replacementRaw===undefined?join(root,'development/map-versioning/rebuild/review/evidence/civic-six-school-path-repair-v1/six-replacement-proposals.json.gzip.b64'):undefined);
 return reviewSchoolMultiparcel({...options,planningDeltaInputs,municipalDeltaInputs:{...municipalDeltaInputs,replacementFile}});
}
if(import.meta.main){
 const [schoolFile,institutionFile,jointFile,...districtIds]=process.argv.slice(2);
 check(schoolFile&&institutionFile&&jointFile,'usage: CITY_NATIONAL=1 node school-campus-multiparcel-preflight.mjs SCHOOL_V3 INSTITUTION JOINT_V3 [DISTRICT...]');
 console.log(JSON.stringify(reviewSchoolMultiparcelV75Final({municipalDeltaInputs:{pilotFile:process.env.MUNICIPAL_PILOT_V1,remainingFile:process.env.MUNICIPAL_REMAINING_V1,protectionFile:process.env.MUNICIPAL_PROTECTION_V1,replacementFile:process.env.MUNICIPAL_REPLACEMENT_V1},schoolFile,institutionFile,jointFile,targetCohort:process.env.SCHOOL_TARGET_COHORT??'priority',priorityRetentionFile:process.env.SCHOOL_PRIORITY_RETAINED,planningDeltaInputs:{fireLockFile:process.env.FIRE_PROVISIONAL_V1,fireSummaryV3File:process.env.FIRE_SUMMARY_V3,fireFullV3File:process.env.FIRE_NATIVE_V3,fireRefitFile:process.env.FIRE_NATIVE_REFIT_V1,designatedFactoryFile:process.env.INDUSTRIAL_DESIGNATED_V1},
  extraFile:process.env.INSTITUTION_EXTRA_V1,stationFile:process.env.STATION_SITE_V1,airportFile:process.env.AIRPORT_SITE_V1,annexFile:process.env.STATION_ANNEX_V1,annex6File:process.env.STATION_ANNEX6_V1,annexFinalFile:process.env.STATION_ANNEX_FINAL_V1,retargetFile:process.env.INSTITUTION_RETARGET_V1,factoryFile:process.env.FACTORY_SOFT_V3,freightFile:process.env.FREIGHT_SOFT_V2,sharedFile:process.env.SHARED_SOFT_V1,factoryCurrentFile:process.env.FACTORY_SOFT_CURRENT_V4,factoryLatestFile:process.env.FACTORY_SOFT_CURRENT_V5,legacy31File:process.env.FACTORY_LEGACY31_V1,freightCurrentFile:process.env.FREIGHT_SOFT_CURRENT_V3,sharedCurrentFile:process.env.SHARED_SOFT_CURRENT_V2,school304CorrectionFile:process.env.INDUSTRY_SCHOOL304_V1,sharedRailCorrectionFile:process.env.SHARED_RAIL_CORRECTION_V1,railOverlayFile:process.env.INDUSTRIAL_RAIL_OVERLAY_V1,ownerManifestFile:process.env.SOFT_OWNER_MANIFEST_V1,...(districtIds.length?{districtIds}:{}),progress:p=>console.error(JSON.stringify(p))})));
}
