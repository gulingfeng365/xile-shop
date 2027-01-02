// Fire station annex sites: reuse true signed original road half-rectangles,
// native directed junction routes, original landIndex and exact cross-owner
// soft reservations. The annex has no real ID, rights, vehicles or operation.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {national,metre,localLane,across,deep} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,overlaps} from '../../../site/city2d-rebuild-block.js';
import {readBlock,openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {landIndex,siteConstraints} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {barrierIndex,verifyNativeSource} from './station-protected-institution-site-review.mjs';
const repo=fileURLToPath(new URL('../../../',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex'),gitBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const ck=(a,m)=>{if(!a)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pin='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27';
const noAuthority={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualConstructionRights:null,actualRoadConnection:null,actualSweptVehicleMotion:null,actualVehicleAssignment:null,actualNewBuildingId:null,actualOperatingCapacity:null};
const rawPins={
 institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',
 school:'46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',
 joint:'f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4',
 retarget:'08fffc04832adc8c495bbe041d0483f00bb6b913c5a941cf21cab1169c514918',
 airport:'3cce75f0b04cba988a6b8def014ba735dca4c64ce47998bb030ea68dd05f3f8d',
 expansion:'455159fdfc98a1f57be7e36992f0f909dbe83515245bee1c838fb8202277aa68',
 hospRoad:'fc7e106ec83d0ceb2da8caee854979a5d6df4cf03785f596031000da20951a9e',
 industrial:'2e278c30332365c5b2a84c9c59531d1d30ce9b00eac913c4c0f48b0a05ceb327',
 remaining:'88ed377760fd337993a499c565fa8f8ddea6df9021a253ba878bd91c939d7a85',
 school612:'e73bc7ef47bff0196936b207577d604ba66c8488ffa83f69c227845e33a72619',
 schoolJC:'95ba67a983b33a6bac240cbe6163c1c1e96d17adb70a7eed03a9311b78a9d3d1',
 schoolV7:'6bbdfdec3ea53e4fa166e15f795a40e565b96f1abcc607617d8a509a6b8e28d2',
 schoolV7new:'79550ae8bebb070dd9fbaa9d954a3780b88bbe2cedc5d204576e02dc30f339a6',
 priorLock:'270f5359502e81ff3bd13769dd037a73219a59188bba4321504cd206a5eb4963',
 shared:'fff846708f097f9d31de8a435dd2a7018957830d5bf4ca0c419071a204354291',
 station21:'39e7726b1bf6acc023010555f9b54890613ae0deb9aa19b1b2e175caf5a5f6d4',
 station5:'93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b',
 station6:'127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09',
 station7:'299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b',
 station8:'5dbec5b58b335ca81311bd843181297be163e1890b563fc4b69a23dd16f1e23c',
 refit:'181975f50aacb22c03408dc350fe70d23237f76b24ccfb320ad12e3bbe985a90'
};
const landBlobs={'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],sum=(v,f)=>v.reduce((n,x)=>n+f(x),0);
const key=(i,j)=>j*across+i,valid=q=>Array.isArray(q)&&q.length>=4&&q.slice(0,4).every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>0&&q[3]>0&&q[0]+q[2]<=across&&q[1]+q[3]<=deep;
function cells(q){ck(valid(q),'invalid original reserved grid');const a=[];for(let j=q[1];j<q[1]+q[3];j++)for(let i=q[0];i<q[0]+q[2];i++)a.push(key(i,j));return a;}
function world(name){const b=readFileSync(join(repo,'design/world',name));if(landBlobs[name])ck(gitBlob(b)===landBlobs[name],'wrong original land '+name);return JSON.parse(b);}
function raw(input,name){const b=readFileSync(input[name]);const s=name==='refit'?gunzipSync(Buffer.from(b.toString(),'base64')):b;ck(sha(s)===rawPins[name],'wrong original reservation input '+name);return JSON.parse(s);}
function loadReservations(input){
 const r=Object.fromEntries(Object.keys(rawPins).map(n=>[n,raw(input,n)])),occupied=new Set(),counts={},worldRects=[];
 const mark=(q,n,d)=>{ck(valid(q)&&typeof d==='string'&&d.startsWith('YD-'),'invalid reservation owner '+n);for(const k of cells(q))occupied.add(k);counts[n]=(counts[n]??0)+1};
 for(const d of r.institution.districts)for(const p of d.plans)if(p.candidateBlock)mark(p.candidateBlock,'institution',d.district);
 for(const d of r.school.districts)for(const p of d.rows)if(p.candidate?.q)mark(p.candidate.q,'schoolWhole',d.district);
 for(const d of r.joint.districts)for(const p of d.selected)mark(p.option.q,'joint',d.district);
 for(const p of r.remaining.reservations){mark(p.q,'remainingInstitution',p.district);for(const q of p.componentBlocks??[])mark(q,'remainingComponents',p.district)}
 for(const p of r.retarget.rows){mark(p.nextRaw,'railCorrected',p.district);mark(p.badRaw,'railConservativeOld',p.district)}
 for(const p of r.hospRoad.blocks){mark(p.priorBlock,'priorHospitalRoadRestore',p.district);mark(p.oldBlock,'restoredOriginalHospital',p.district)}
 for(const p of r.airport.rows){ck(p.candidate?.proposedReservationRects?.length===2,'wrong airport alternative');worldRects.push(...p.candidate.proposedReservationRects,p.candidate.fullPlanningEnvelope)}
 for(const [d,qs]of JSON.parse(gunzipSync(Buffer.from(r.industrial.factorySoftProtectedReservations,'base64'))))for(const q of qs)mark(q,'factoryProtected',d);
 for(const [d,q]of r.industrial.freightSoftProtectedReservations)mark(q,'freightProtected',d);
 for(const [d,qs]of JSON.parse(gunzipSync(Buffer.from(r.shared.compressedReservations,'base64'))))for(const q of qs)mark(q,'sharedProtected',d);
 for(const p of r.expansion.newGroups)mark(p.q,'industrialExpansion',p.district);
 for(const p of r.school612.components)mark(p.q,'school612',p.district);
 for(const p of r.schoolJC.components)mark(p.q,'schoolJC',r.schoolJC.district);
 for(const d of r.schoolV7.districts)for(const p of d.components)mark(p.q,'schoolV7',d.district);
 for(const d of r.schoolV7new.districts)for(const p of d.components)mark(p.q,'schoolV7new',d.district);
 for(const p of r.station21.checked)mark(p.q,'station21',p.district);
 for(const n of ['station5','station6','station7'])for(const p of r[n].rows){if(p.proposal?.q)mark(p.proposal.q,n,p.district);else for(const c of p.splitProposal?.componentShapes??[])mark(c.q,n,p.district)}
 mark(r.station8.proposal.q,'station8',r.station8.district);
 ck(counts.institution===464&&counts.schoolWhole===1822&&counts.joint===111&&counts.remainingInstitution===148&&counts.factoryProtected===7339&&counts.freightProtected===70&&counts.sharedProtected===1557&&counts.school612===612&&counts.schoolJC===80&&counts.schoolV7===764&&counts.schoolV7new===960&&counts.station21===21&&counts.station5===11&&counts.station6===6&&counts.station7===1&&counts.station8===1,'original cross-owner reservation roster differs '+JSON.stringify(counts));
 ck(r.refit.originalStations===63&&r.refit.refit?.body?.laneWidth===localLane&&r.refit.exteriorBlocked===378,'wrong fire refit proof');
 const priorLock=r.priorLock.rows;ck(priorLock.length===62&&new Set(priorLock.map(r=>r.district)).size===62&&priorLock.every(r=>valid(r.q)&&!cells(r.q).some(c=>occupied.has(c))),'old coordination lock overlaps later cross-owner source; recompute before selecting');
 return {occupied,counts,worldRects,refit:r.refit,priorLock};
}
// Six drive-through bays, pure candidate geometry, using original actual
// game body envelopes from #2509. No new parking identifier or capacity.
function annexFloor(body){
 const n=6,pier=4,outer=6,lane=body.laneWidth,depth=body.designBayLength+2*outer,frontage=n*lane+(n-1)*pier+2*outer,walls=[[0,0,outer,depth],[frontage-outer,0,outer,depth]],openings=[],rooms=[],fixtures=[];
 for(let i=0;i<n;i++){const x=outer+i*(lane+pier),rect=[x,outer,lane,body.designBayLength];rooms.push({referenceLaneIndex:i,kind:'proposed-garage-lane',rect});fixtures.push({kind:'unassigned-design-bay',rect});openings.push({lane:i,north:[x,0,lane,outer],south:[x,depth-outer,lane,outer]});if(i<n-1){walls.push([x+lane,0,pier,outer],[x+lane,depth-outer,pier,outer]);}}
 const geometry={rooms,walls,fixtures:[]},area=measureFloor({frontage,depth},geometry);
 const bodyChecks=rooms.map((r,i)=>{const m=body.models.map(a=>{const p=[r.rect[0]+(lane-a.width)/2,r.rect[1]+(r.rect[3]-a.length)/2,a.width,a.length];const line=[p[0],0,p[2],depth];ck(inside(p,r.rect)&&walls.every(w=>!overlaps(w,line))&&rooms.every((s,k)=>k===i||!overlaps(s.rect,line)),'native drive-through geometry blocked');return {model:a.id,parkedBody:p,staticLongitudinalBodyEnvelope:line}});return {lane:i,models:m}});
 return {frontage,depth,geometry,designBayMarkers:fixtures,openings,area,bodyChecks,designBayReference:6,newDesignCapacityAuthorized:0,...noAuthority};
}
const sides={N:{offset:[0,-1],road:1,axis:0},S:{offset:[0,1],road:0,axis:0},W:{offset:[-1,0],road:3,axis:1},E:{offset:[1,0],road:2,axis:1}};
function annexGeometry(q,floor,axis){
 const env=streetRect(...q),[x,y,w,h]=env,s=axis==='NS'?[x+(w-floor.frontage)/2,y+(h-floor.depth)/2,floor.frontage,floor.depth]:[x+(w-floor.depth)/2,y+(h-floor.frontage)/2,floor.depth,floor.frontage];
 ck(inside(s,env),'annex shell outside reviewed candidate cell');
 const routes=floor.openings.map(a=>{const xx=a.north[0],lane=a.north[2];if(axis==='NS')return {lane:a.lane,first:[s[0]+xx,y,lane,s[1]-y],second:[s[0]+xx,s[1]+s[3],lane,y+h-s[1]-s[3]]};return {lane:a.lane,first:[x,s[1]+xx,s[0]-x,lane],second:[s[0]+s[2],s[1]+xx,x+w-s[0]-s[2],lane]}});
 ck(routes.every(r=>inside(r.first,env)&&inside(r.second,env)),'local proposed apron beyond candidate cell');
 return {axis,env,footprint:s,routes,faces:axis==='NS'?['N','S']:['W','E']};
}
function roadContact(q,shape,side,sourceByCell,shard,ground){
 const [i,j,nx,ny]=q,o=sides[side],u=side==='E'?i+nx:side==='W'?i-1:i,v=side==='S'?j+ny:side==='N'?j-1:j,entry=sourceByCell.get(key(u,v));if(!entry)return null;
 const b=readBlock(shard,entry.place,entry.raw),r=b.roads[o.road],env=shape.env;
 const points=side==='N'||side==='S'?[shape.footprint[0]+6,shape.footprint[2]-12]:[shape.footprint[1]+6,shape.footprint[3]-12];
 // Original neighbour's complete road strip is a measured existing half
 // rect. The new candidate-side pavement and gate connection remain unset.
 const probe=side==='N'?[points[0],env[1]-localLane,points[1],localLane]:side==='S'?[points[0],env[1]+env[3],points[1],localLane]:side==='W'?[env[0]-localLane,points[0],localLane,points[1]]:[env[0]+env[2],points[0],localLane,points[1]];
 if(!inside(probe,r)||b.crossings.some(q=>overlaps(q,probe))||b.aprons.some(q=>overlaps(q,probe))||b.walks.some(q=>overlaps(q,probe))||b.lots.some(l=>[l.rect,l.approach,...l.bays].some(q=>overlaps(q,probe)))||b.stations?.some(l=>overlaps(l.rect,probe)))return null;
 const edge=side==='N'||side==='W'?[i,j,o.axis]:side==='S'?[i,j+ny,o.axis]:[i+nx,j,o.axis],segment=ground.segment(...edge);
 if(!segment||segment.restrictions?.some(v=>v==='closed'||v==='no-drive')||segment.lanes?.length!==2)return null;
 return {side,existingOriginalNeighbourPlace:entry.place.id,existingOriginalBlock:entry.raw.slice(0,5),originalNeighbourRawDigest:hash(entry.raw),originalRoadRect:r,contactProbe:probe,originalSegmentId:segment.id,edge,segmentDigest:hash(segment),actualCandidateSideRoadBuilt:false};
}
function roadRoute(ground,old,contact){
 const [i,j,nx,ny]=old.oldBlock,ends=[[i,j],[i+nx,j],[i,j+ny],[i+nx,j+ny]],distance=(a,b)=>Math.hypot(streetX(a[0])-b[0],streetY(a[1])-b[1]);ends.sort((a,b)=>distance(a,old.oldDoor)-distance(b,old.oldDoor));const [u,v,a]=contact.edge,targets=[[u,v],[u+1-a,v+a]];
 const exactCross=[ground.drive(targets[0],targets[1],{limit:2000}),ground.drive(targets[1],targets[0],{limit:2000})].map(r=>r?.mode==='drive'&&r.streets?.length===1&&r.streets[0]===contact.originalSegmentId?{m:r.distanceM,streets:r.streets,digest:hash(r)}:null);
 let best=null;
 for(const s of ends.slice(0,2))for(const t of targets){
  if(eq(s,t))continue;
  const f=ground.drive(s,t,{limit:6000}),r=ground.drive(t,s,{limit:6000});
  if(f?.mode!=='drive'||r?.mode!=='drive'||!f.streets?.length||!r.streets?.length)continue;
  const cost=f.distanceM+r.distanceM;if(!best||cost<best.cost)best={sourceJunction:s,targetJunction:t,forward:f,reverse:r,cost};
 }
 return best&&{directOriginalContactSegmentForward:exactCross[0],directOriginalContactSegmentReverse:exactCross[1],bothDirectOriginalContactDirections:exactCross.every(Boolean),sourceJunction:best.sourceJunction,targetJunction:best.targetJunction,forwardDistanceM:best.forward.distanceM,reverseDistanceM:best.reverse.distanceM,forwardStreetIds:best.forward.streets,reverseStreetIds:best.reverse.streets,forwardDigest:hash(best.forward),reverseDigest:hash(best.reverse),vehicleSpecificSweptClearance:null};
}
export function reviewFireAnnexSites({parentRoot,input,searchRadius=12,maxRouteOptions=16,maxDepth=4,progress=null}={}){
 ck(national&&metre===24&&Number.isSafeInteger(searchRadius)&&searchRadius>=1&&searchRadius<=12&&Number.isSafeInteger(maxRouteOptions)&&maxRouteOptions>=1&&maxRouteOptions<=64&&Number.isSafeInteger(maxDepth)&&maxDepth>=1&&maxDepth<=4,'bounded source review');
 ck(sha(readFileSync(new URL('./station-protected-institution-site-review.mjs',import.meta.url)))==='a501d053cc29140a1a9889555016742ee62c9f43e8d9fe27fb58c5f897896d11','wrong original rail owner helper');
 verifyNativeSource(repo);
 const x=loadReservations(input),p=readArtifact(parentRoot);ck(p.pin.manifestDigest===pin,'wrong original signed parent');
 const m=p.manifest,{base}=nationalIndex(),regions=world('regions.json'),hydro=world('hydrology.json'),transport=world('transport-network.json'),foot=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world('land-cells.json'),r=>r[0]),settlements=Object.groupBy(world('settlements.json'),r=>r.districtId);
 ck(base.sourceRevision===m.sourceRevision&&base.manifestDigest===m.sourceManifestDigest&&base.sourceGeometryVersion===m.sourceGeometryVersion&&hash(hydro)===m.waterDigest&&hash(transport)===m.transportDigest,'original geography differs');
 const constraints=siteConstraints(hydro,transport),windows=x.refit.rows.map(r=>{const [i,j,nx,ny]=r.oldBlock;return streetRect(Math.max(0,i-searchRadius-1),Math.max(0,j-searchRadius-1),nx+2*searchRadius+maxDepth+1,ny+2*searchRadius+maxDepth+1)});
 const barriers=barrierIndex(p,windows,new Set(),new Set()),floor=annexFloor(x.refit.refit.body),rows=[];
 for(const old of x.refit.rows){
  const s=p.district(old.district),ref=m.districts.find(d=>d.id===old.district),region=regions.find(d=>d.id===old.district),boundary=base.shards.find(d=>d.districtId===old.district);
  ck(ref.digest===old.sourceDigest&&boundary.digest===ref.adminDigest&&region,'original fire district provenance differs');
  const place=s.places.find(d=>d.id===old.settlement),orig=place?.blocks.find(b=>eq(b.slice(0,4),old.oldBlock)),lot=orig&&readBlock(s,place,orig).lots.find(l=>l.id===old.id);
  ck(lot?.spec.type==='fire-rescue-public-service'&&eq(lot.point,old.oldDoor)&&eq(lot.rect,old.oldFootprint)&&eq(lot.bays,old.oldParking.map(z=>z.rect)),'original fire lot or parking changed');
  const byId=new Map(settlements[old.district].map(d=>[d.id,d])),byFoot=new Map(foot[old.district].map(d=>[d.id,d]));
  ck(byId.size===byFoot.size&&byId.get(place.id)?.districtId===old.district&&byId.get(place.id)?.cityId===s.city&&byId.get(place.id)?.name===place.name&&byFoot.get(place.id)?.properties?.id===place.id,'wrong actual settlement provenance');
  const land=landIndex({boundary:boundary.payload.boundary,footprints:foot[old.district],landCells:landCells[old.district],constraints,expansionKm2:region.constructionKm2.expansion}),shape=land.shapes.get(place.id),sourceByCell=new Map();
  ck(shape,'missing actual fire settlement surface');
  for(const a of s.places)for(const raw of a.blocks)for(const c of cells(raw)){ck(!sourceByCell.has(c),'original grid duplicate');sourceByCell.set(c,{place:a,raw});}
  const view=openDistrict(s),g=streetGround(view),[i,j,nx,ny]=old.oldBlock,options=[],counts={searched:0,oldOrReserved:0,landRejected:0,signedBarrierOrAirport:0,noOriginalRoadContact:0,oneSide:0,twoSides:0,routeOptionsChecked:0};
  for(let v=Math.max(0,j-searchRadius);v<=j+ny+searchRadius&&v+1<deep;v++)for(let u=Math.max(0,i-searchRadius);u<=i+nx+searchRadius&&u+1<across;u++){
   for(let depth=1;depth<=maxDepth;depth++)for(const axis of ['NS','EW']){
    const q=[u,v,axis==='EW'?depth:1,axis==='NS'?depth:1];if(!valid(q))continue;counts.searched++;
    if(cells(q).some(k=>sourceByCell.has(k)||x.occupied.has(k))){counts.oldOrReserved++;continue}
    if(!land.eligible(shape,...q)){counts.landRejected++;continue}
    const env=streetRect(...q);if(barriers.hit(env)||x.worldRects.some(r=>overlaps(r,env))){counts.signedBarrierOrAirport++;continue}
    const a=annexGeometry(q,floor,axis),contacts=a.faces.map(side=>roadContact(q,a,side,sourceByCell,s,g)).filter(Boolean);
    if(!contacts.length){counts.noOriginalRoadContact++;continue}counts[contacts.length===2?'twoSides':'oneSide']++;
    const dist=Math.hypot(a.footprint[0]+a.footprint[2]/2-lot.point[0],a.footprint[1]+a.footprint[3]/2-lot.point[1])/metre;
    options.push({q,geometry:a,contacts,sourceDistanceM:dist});
   }
  }
  options.sort((a,b)=>b.contacts.length-a.contacts.length||a.q[2]*a.q[3]-b.q[2]*b.q[3]||a.sourceDistanceM-b.sourceDistanceM||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.geometry.axis.localeCompare(b.geometry.axis));
  let selected=null,withoutRoute=options[0]??null;
  // Try all favored two-sided options within cap before one-sided fallback.
  const two=options.filter(a=>a.contacts.length===2),one=options.filter(a=>a.contacts.length===1),tests=[...two.slice(0,maxRouteOptions),...one.slice(0,maxRouteOptions)];
  for(const a of tests){
   counts.routeOptionsChecked++;
   const routes=a.contacts.map(c=>roadRoute(g,old,c));
   if(routes.every(r=>r&&(r.directOriginalContactSegmentForward||r.directOriginalContactSegmentReverse))){selected={...a,originalRoadRoutes:routes};break}
  }
  if(selected)for(const c of cells(selected.q))x.occupied.add(c);
  const result={id:old.id,district:old.district,settlement:old.settlement,sourceDigest:ref.digest,adminDigest:ref.adminDigest,originalDoor:lot.point,originalFootprint:lot.rect,originalBlockDigest:hash(orig),originalParking:old.oldParking,counts,state:selected?(selected.contacts.length===2?'two-original-road-contacts-static-candidate':'one-original-road-contact-direction-and-turn-unproved'):'no-bounded-confirmed-original-road-route-candidate',selected,nearestUnprovedGeometry:selected?null:withoutRoute,searchCapped:two.length>maxRouteOptions||one.length>maxRouteOptions,actualAnnexCapacity:null,actualNewEntranceIds:null,...noAuthority};
  rows.push(result);if(progress)progress(result.district,result.state,counts);
 }
 ck(rows.length===63&&new Set(rows.map(r=>r.id)).size===63,'missing nationwide original stations');
 const selectedRows=rows.filter(r=>r.selected),union=new Map();for(const r of [...x.priorLock,...selectedRows.map(r=>({district:r.district,q:r.selected.q,state:r.state}))])union.set(r.district+'/'+r.q.join(','),{district:r.district,q:r.q});
 return {scope:'fire-rescue-same-settlement-adjacent-road-geometry-source-only',pin:p.pin,sourceReservationRawPins:rawPins,landBlobs,reservationCounts:x.counts,globalScreen:{railLines:barriers.lines,yards:barriers.yards,secondaryExits:barriers.secondary,airports:barriers.airportSites,shapes:barriers.localScreenedShapes},searchRadius,maxRouteOptions,maxDepth,annexFloor:floor,rows,selected:rows.filter(r=>r.selected).length,bidirectionalTwoOriginalContact:rows.filter(r=>r.selected?.contacts.length===2).length,oneOriginalRoadContact:rows.filter(r=>r.selected?.contacts.length===1).length,noConfirmedCandidate:rows.filter(r=>!r.selected).length,twoContactsBothDirectOriginalDirections:rows.filter(r=>r.selected?.contacts.length===2&&r.selected.originalRoadRoutes.every(v=>v.bothDirectOriginalContactDirections)).length,priorLock:x.priorLock,conservativeProtectionUnion:[...union.values()],completeCurrentFutureReservationProof:false,...noAuthority};
}
