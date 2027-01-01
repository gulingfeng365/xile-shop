// Source-only gate-preserving reblock search. No runtime, game state, map
// signing, authority, actual placement, new station or track movement.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {national,metre,across,deep,streetRow} from '../../../site/city2d-grid.js';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {streetRect,streetX,streetY,overlaps,verge} from '../../../site/city2d-rebuild-block.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {cityEntrance,cityPlatform} from '../../../site/city2d-rebuild-metro-city.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {auditBlock,emptyStats} from './placement.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {landIndex,siteConstraints,touches} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {walkBoth} from './regional.mjs';
import {projectJointDistrict} from './joint-institution-replay.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),landRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
export const stationRoutePin=Object.freeze({...mapFormat,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
export const stationInputPins=Object.freeze({inventory:'f5f2c8a1e5db01661b1a7594c65fc58544123ac57373d9fe1217d5cd92f0c14c',institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',school:'46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',joint:'f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4'});
const authority={sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualOperatingService:null,actualMigrationApproval:null};
const sha=b=>createHash('sha256').update(b).digest('hex'),check=(q,m)=>{if(!q)throw Error(m)};
function exact(p,s){const raw=readFileSync(p);check(sha(raw)===s,'unverified input '+p);return JSON.parse(raw)}
const blobs={'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'};
function world(n){const p=landRef+':design/world/'+n;if(blobs[n])check(execFileSync('git',['rev-parse',p],{cwd:root,encoding:'utf8'}).trim()===blobs[n],'land source differs');return JSON.parse(execFileSync('git',['show',p],{cwd:root,maxBuffer:128*1024*1024}))}
const cells=([x,y,w,h])=>{const out=[];for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)out.push(j*across+i);return out;};
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1];
const point=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const bounds=q=>q.length===4&&q.every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>=1&&q[3]>=1&&q[2]<=4&&q[3]<=4&&q[0]+q[2]<across&&q[1]+q[3]<deep;
const geom=(q,a,b)=>touches(a,b,q[0],q[1],q[0]+q[2],q[1]+q[3]);
const geoContact=(q,a,b,pad)=>geom([q[0]-pad,q[1]-pad,q[2]+2*pad,q[3]+2*pad],a,b);
// Same protected native local source fields as existing joint candidate
// barrierGuard: own original host gate is excluded ONLY after exact
// original owner identity and fixed unmodified track/platform are checked.
function barriers(shard,exclude){
 const rows=[];function path(p,id,pad=8){if(Array.isArray(p)&&p.length>1&&p.every(point))for(let i=1;i<p.length;i++)rows.push({id,a:p[i-1],b:p[i],pad});}
 function rect(r,id){if(Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>=0&&r[3]>=0)rows.push({id,r});}
 function edge(e,id){if(Array.isArray(e)&&e.length===3&&e.every(Number.isSafeInteger)&&[0,1].includes(e[2]))path([[streetX(e[0]),streetY(e[1])],[streetX(e[0]+1-e[2]),streetY(e[1]+e[2])]],id,verge)}
 function gate(g,id){if(!exclude.has(g.id)){rect(g.rect,id);path(g.access,id);for(const a of g.anchors??[])path(a.path,id)}
  for(const [i,e] of (g.exits??[]).entries()){const k=id+'/exit/'+i;check(point(e.point)&&point(e.shaft)&&Array.isArray(e.access)&&e.access.every(point),'bad signed exit');rect(e.rect,k);rect([e.point[0]-8,e.point[1]-8,16,16],k);rect([e.shaft[0]-8,e.shaft[1]-8,16,16],k);path([e.point,e.shaft],k);path(e.access,k);}
 }
 for(const [i,e] of (shard.footways?.roads??[]).entries())edge(e,'footways/roads/'+i);
 for(const [i,e] of (shard.footways?.bridges??[]).entries())edge(e.edge,'footways/bridges/'+i);
 for(const [i,e] of (shard.metro?.links??[]).entries())edge(e,'metro/links/'+i);
 for(const [i,e] of (shard.passages??[]).entries())for(const a of e.ends??[]){rect(a.rect,'passages/'+i);if(point(a.point)&&point(a.shaft))path([a.point,a.shaft],'passages/'+i)}
 for(const [i,e] of (shard.metro?.terminals??[]).entries())gate(e,'metro/terminals/'+i);
 for(const [i,l] of (shard.metro?.lines??[]).entries())for(const [j,g] of l.stations.entries())gate(g,'metro/lines/'+i+'/stations/'+j);
 for(const [i,e] of (shard.metro?.city?.stations??[]).entries())gate(e,'metro/city/stations/'+i);
 return q=>rows.find(v=>v.r?overlaps(q,v.r,.0001):geoContact(q,v.a,v.b,v.pad))?.id??null;
}
function walked(g,a,b,budget){
 if(!point(a)||!point(b)||gap(a,b)>budget)return null;
 const paths=[];for(const [p,q] of [[a,b],[b,a]]){const r=g.walk(p,q,{limit:6000});if(!r||!same(r.points[0],p)||!same(r.points.at(-1),q)||r.points.some((t,k)=>!k?!g.clear(t):!g.clear(r.points[k-1],t))||routeMetres(r.points)>budget||Math.abs(routeMetres(r.points)-r.distanceM)>1e-6)return null;paths.push(r);}
 if(walkBoth({...g,walk:(p,q)=>same(p,a)&&same(q,b)?paths[0]:same(p,b)&&same(q,a)?paths[1]:null},a,b,budget)===null)return null;return paths;
}
function gateRows(shard,s){return s.lines.map(id=>{const line=shard.metro.lines.find(q=>q.id===id),index=line?.stations.findIndex(g=>g.hub===s.id);check(line&&index>=0,'missing original city gate');return {line,index,gate:line.stations[index]};});}
function originalProof(old,next,impact,station,oldView,view,hostRefs){
 if(!hostRefs.has(station.plotId))return null;
 const o=oldView.locate(station.plotId),b=view.locate(station.plotId),home=view.locate(station.home.door);
 check(o&&b&&home&&oldView.locate(station.home.door),'exact original addresses required');
 const blockRef=hostRefs.get(o.id);
 if(!blockRef)return null;
 const p=old.places.find(x=>x.id===blockRef.placeId),r=p.blocks[blockRef.blockIndex],np=next.places.find(x=>x.id===p.id),nr=np.blocks[blockRef.blockIndex];
 const gates=gateRows(old,station),ground=streetGround(view),f=ground.walk(home.point,b.point,{limit:6000}),back=ground.walk(b.point,home.point,{limit:6000});
 check(gates.every(g=>cityEntrance(oldView,g.line.id,g.gate.id)),'original station source invalid');
 if(gates.every(g=>cityEntrance(view,g.line.id,g.gate.id)))return null;
 return {district:old.district,station:station.id,host:o.id,home:home.id,place:p.id,blockKey:key(p,r),blockIndex:blockRef.blockIndex,parentBlock:r.slice(0,5),candidateBlock:nr.slice(0,5),oldPoint:o.point,newPoint:b.point,displacementM:gap(o.point,b.point),originalHomeWalkM:station.home.walkM,candidateHomeWalkM:f?.distanceM??null,candidateReturnWalkM:back?.distanceM??null,
  gates:gates.map(x=>{const z=cityPlatform(b,x.line.axis,x.line.offset,x.line.depthM);return {line:x.line.id,gate:x.gate.id,oldShaft:x.gate.shaft,newShaft:z?.shaft??null,oldPlatform:x.gate.platform,newPlatform:z?.platform??null,trackIndex:x.gate.trackIndex,oldValid:true,candidateValid:false};}),signingBlocked:true};
}
function search(old,next,issue,land,reserved){
 const p=old.places.find(x=>x.id===issue.place),r=p.blocks[issue.blockIndex],np=next.places.find(x=>x.id===p.id),nr=np.blocks[issue.blockIndex],a=readBlock(old,p,r),station=old.metro.city.stations.find(s=>s.id===issue.station),gates=gateRows(old,station);
 check(!r[9]&&r[8]!==1&&r[7]===nr[7],'original target requires specialist');
 const otherOccupied=new Set();
 for(const t of old.places)for(const [i,raw] of t.blocks.entries())if(t.id!==p.id||issue.blockIndex!==i)for(const c of cells(raw))otherOccupied.add(c);
 for(const t of next.places)for(const [i,raw] of t.blocks.entries())if(t.id!==p.id||issue.blockIndex!==i)for(const c of cells(raw))otherOccupied.add(c);
 for(const q of reserved)for(const c of cells(q))otherOccupied.add(c);
 const excluded=new Set([station.id,...gates.map(g=>g.gate.id)]),barrier=barriers(old,excluded);
 const shape=land.shapes.get(p.id),codes=[...nr[5],...nr[6]],hostIndex=a.lots.findIndex(l=>l.id===issue.host);
 const counts={nearRectangles:0,occupied:0,landRejected:0,otherBarrierRejected:0,validLayouts:0,platformMismatch:0,doorBeyond800:0,exactPlatformLayouts:0,routeFailed:0,ownerCanonicalRejected:0};
 const proposals=[],seen=new Set(),near=[];
 // 800 m is the original total access maximum, not permission to relocate
 // a station by 800 m. A rectangular prefilter covers every possible door
 // no farther than 800 m from its original point, with 4-cell padding.
 const [x0,y0]=issue.oldPoint,centreI=Math.floor(x0/840),centreJ=streetRow(y0),dx=Math.ceil(800*metre/840)+4,dy=Math.ceil(800*metre/560)+4;
 for(let x=Math.max(0,centreI-dx);x<=Math.min(across-1,centreI+dx);x++)for(let y=Math.max(0,centreJ-dy);y<=Math.min(deep-1,centreJ+dy);y++)for(let w=1;w<=4;w++)for(let h=1;h<=4;h++){
  const q=[x,y,w,h];if(!bounds(q))continue;const v=streetRect(...q),cx=Math.max(v[0],Math.min(x0,v[0]+v[2])),cy=Math.max(v[1],Math.min(y0,v[1]+v[3])),d=gap([x0,y0],[cx,cy]);if(d>800)continue;
  counts.nearRectangles++;near.push({q,d});
 }
 near.sort((x,y)=>x.d-y.d||x.q[0]-y.q[0]||x.q[1]-y.q[1]||x.q[2]-y.q[2]||x.q[3]-y.q[3]);
 for(const {q} of near){
  if(cells(q).some(c=>otherOccupied.has(c))){counts.occupied++;continue}
  if(!land.eligible(shape,...q)){counts.landRejected++;continue}
  const f=streetRect(...q);if(barrier(f)){counts.otherBarrierRejected++;continue}
  for(const axis of [r[4],1-r[4]])for(let split=0;split<=codes.length;split++){
   const raw=[...q,axis,codes.slice(0,split),codes.slice(split),r[7],...nr.slice(8)];let b;
   try{b=readBlock(next,np,raw);auditBlock(b,emptyStats())}catch{continue}
   if(b.end!==a.end||b.lots.length!==a.lots.length||b.lots.some((l,i)=>l.id!==a.lots[i].id||l.plotId!==a.lots[i].plotId||l.bays.length<a.lots[i].bays.length))continue;counts.validLayouts++;
   const host=b.lots[hostIndex];if(gap(issue.oldPoint,host.point)>800){counts.doorBeyond800++;continue}
   const newGates=gates.map(g=>cityPlatform(host,g.line.axis,g.line.offset,g.line.depthM));
   if(newGates.some((g,i)=>!g||!same(g.platform,gates[i].gate.platform))){counts.platformMismatch++;continue}
   counts.exactPlatformLayouts++;
   // The new native gate is a measured object, not an old point alias.
   // Rebuild only prospective private data to check cityEntrance; never
   // change original track, platform, station ID, track index or vehicles.
   const candidate={...next,places:next.places.map(t=>t.id!==p.id?t:{...t,blocks:t.blocks.map((v,i)=>i===issue.blockIndex?raw:v)}),metro:{...next.metro,city:{...next.metro.city,stations:next.metro.city.stations.map(v=>v.id!==station.id?v:{...v,point:host.point})},lines:next.metro.lines.map(l=>{const at=gates.findIndex(g=>g.line.id===l.id);return at<0?l:{...l,stations:l.stations.map((z,i)=>i===gates[at].index?{...z,...newGates[at]}:z)}})}};
   const view=openDistrict(candidate),ground=streetGround(view),home=view.locate(station.home.door),verified=gates.map(g=>cityEntrance(view,g.line.id,g.gate.id));
   if(verified.some(g=>!g)||!home){counts.ownerCanonicalRejected++;continue}
   const budget=Math.min(...verified.map(g=>800-g.depthM-Math.max(routeMetres(g.access),g.returnAccess?routeMetres(g.returnAccess):0)));
   const paths=budget>=0?walked(ground,home.point,host.point,budget):null;
   if(!paths){counts.routeFailed++;continue}
   let lineOK=true;for(const z of gates){const l=candidate.metro.lines.find(l=>l.id===z.line.id);try{const oldLine=compileMetroLine(z.line),newLine=compileMetroLine(l);if(!same(l.track,z.line.track)||!same(l.returnTrack,z.line.returnTrack)||newLine.cycleMs!==oldLine.cycleMs||!same(newLine.vehicles,oldLine.vehicles))lineOK=false;for(const t of l.stations)if(t.id!==z.gate.id&&(!nextMetroDeparture(newLine,z.gate.id,t.id,0)||!nextMetroDeparture(newLine,t.id,z.gate.id,0)))lineOK=false;}catch{lineOK=false}}
   if(!lineOK){counts.ownerCanonicalRejected++;continue}
   const pathM=Math.max(...paths.map(t=>t.distanceM));const digest=hash(raw);if(seen.has(digest))continue;seen.add(digest);
   proposals.push({...authority,rawBlock:raw,originalBlockKey:issue.blockKey,host:host.id,station:station.id,home:home.id,oldPoint:issue.oldPoint,newPoint:host.point,gateAmendments:verified.map((g,i)=>({originalGate:gates[i].gate.id,trackIndex:g.trackIndex,platformUnchanged:true,old:gates[i].gate,candidate:g})),homeWalkM:pathM,forward:paths[0],return:paths[1],budgetM:budget,geometryOnly:true,ownerReviewRequired:true});
  }
 }
 proposals.sort((a,b)=>a.homeWalkM-b.homeWalkM||gap(a.oldPoint,a.newPoint)-gap(b.oldPoint,b.newPoint));
 return {...issue,counts,searchCompleteWithin800mGrid:true,proposals:proposals.slice(0,3),proposalCount:proposals.length,signingBlocked:true,required:proposals.length?'original rail gallery/access/road owner and signed new revision':'preserve original station entrance; commissioned station-compatible envelope/annex or original rail owner redesign before moving the block'};
}
export function reviewStationPreservingSites({parentRoot,draftRoot,institutionPath,schoolPath,jointPath}={}){
 check(national&&metre===24,'exact national source required');
 const parent=readArtifact(parentRoot,stationRoutePin),inv=exact(join(draftRoot,'draft-inventory.json'),stationInputPins.inventory),I=exact(institutionPath,stationInputPins.institution),S=exact(schoolPath,stationInputPins.school),J=exact(jointPath,stationInputPins.joint);
 const m=parent.manifest;check(inv.rows.length===296&&I.districts.length===296&&S.districts.length===296&&J.districts.length===53&&same(I.pin,stationRoutePin)&&same(S.pin,stationRoutePin)&&same(J.pin,stationRoutePin)&&J.originalProofDigests.institution===stationInputPins.institution&&J.originalProofDigests.school===stationInputPins.school,'source roster differs');
 const {base}=nationalIndex(),regions=world('regions.json'),hydro=world('hydrology.json'),transport=world('transport-network.json');
 check(base.sourceRevision===m.sourceRevision&&base.manifestDigest===m.sourceManifestDigest&&base.sourceGeometryVersion===m.sourceGeometryVersion&&hash(hydro)===m.waterDigest&&hash(transport)===m.transportDigest,'original land jurisdiction differs');
 const footprints=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world('land-cells.json'),r=>r[0]),settlements=Object.groupBy(world('settlements.json'),r=>r.districtId),constraints=siteConstraints(hydro,transport);
 const results=[];let instReservations=0,schoolReservations=0;
 for(const row of inv.rows){
  const d=I.districts.find(x=>x.district===row.district),s=S.districts.find(x=>x.district===row.district),j=J.districts.find(x=>x.district===row.district),ref=m.districts.find(x=>x.id===row.district);
  check(ref&&d?.sourceDigest===ref.digest&&s?.sourceDigest===ref.digest&&row.originalDigest===ref.digest,'signed inventory row mismatch');
  const {land:l,school:k}=projectJointDistrict(d,s,j),reserved=k.rows.filter(x=>x.state==='whole-campus-relocation-geometric-candidate').map(x=>x.candidate.q);schoolReservations+=reserved.length;instReservations+=l.plans.filter(x=>x.candidateBlock).length;
  if(row.unsignedCandidateDigest===row.originalDigest)continue;
  const old=parent.district(row.district),next=exact(join(draftRoot,'changed-districts',row.district+'.json'),row.unsignedCandidateDigest),impact=exact(join(draftRoot,'reviews',row.district+'.json'),row.reviewDigest).review;
  check(impact.previousDigest===ref.digest&&impact.candidateDigest===row.unsignedCandidateDigest,'actual reblock metadata differs');
  if(!next.metro?.city?.stations?.length)continue;
  const hostRefs=new Map();for(const q of impact.changed){const p=old.places.find(x=>x.id===q.placeId);for(const l of readBlock(old,p,p.blocks[q.blockIndex]).lots)hostRefs.set(l.id,q);}
  const ov=openDistrict(old),nv=openDistrict(next),issues=next.metro.city.stations.map(st=>originalProof(old,next,impact,st,ov,nv,hostRefs)).filter(Boolean);
  if(!issues.length)continue;
  const boundary=base.shards.find(x=>x.districtId===row.district),region=regions.find(x=>x.id===row.district),settlementMap=new Map(settlements[row.district].map(x=>[x.id,x])),footMap=new Map(footprints[row.district].map(x=>[x.id,x]));
  check(boundary?.digest===ref.adminDigest&&region&&settlementMap.size===settlements[row.district].length&&footMap.size===footprints[row.district].length,'original land record mismatch');
  for(const p of old.places){const x=settlementMap.get(p.id),f=footMap.get(p.id);check(x&&f&&x.name===p.name&&x.kind===p.kind&&x.cityId===old.city&&x.districtId===old.district&&f.properties.id===p.id&&f.properties.districtId===old.district&&Math.abs(x.areaKm2-f.properties.areaKm2)<.00001,'original settlement mismatched')}
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[row.district],landCells:landCells[row.district],constraints,expansionKm2:region.constructionKm2.expansion});
  // Other institution candidates already present in exact unsigned shard.
  // Verify every projected candidate in the affected shard before reserving.
  for(const p of l.plans.filter(x=>x.candidateBlock)){const a=old.places.find(x=>x.id===p.settlementId),i=a.blocks.findIndex(r=>key(a,r)===p.blockKey),b=next.places.find(x=>x.id===a.id);check(i>=0&&same(b.blocks[i].slice(0,5),p.candidateBlock),'unsigned institution geometry differs from joint reserve')}
  for(const issue of issues)results.push(search(old,next,issue,land,reserved));
 }
 check(results.length===5&&instReservations===464&&schoolReservations===1822,'national reservation or station roster differs');
 return {...authority,scope:'exact-station-host-reblock-preservation-source-v1',pin:stationRoutePin,inputPins:stationInputPins,otherInstitutionCandidatesRetained:instReservations,schoolCandidatesRetained:schoolReservations,unmaterializedInstitutionSitesRetainOriginalBlocks:true,stationCandidateCount:results.length,results,actualPassageOrTrackApproval:null,completeNationwideRouteProof:false};
}
