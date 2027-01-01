// Source-only alternate rear elevated passenger halls for two retained
// civil airports with actual signed block collisions. Existing airport,
// runway, gate, station, shuttle and ticket owners remain exactly unchanged.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {metre as m,national,streetRow} from '../../../../site/city2d-grid.js';
import {airAirport,airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {airfieldFrame,airfieldPoint,liftRadius,runway} from '../../../../site/city2d-rebuild-air-airfield.js';
import {remoteAirportCampusCandidate} from '../../../../site/city2d-rebuild-air-campus-candidate.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {contains,overlaps,streetRect} from '../../../../site/city2d-rebuild-block.js';
import {onRoad,pedestrianRoadPlace} from '../../../../site/city2d-streets.js';
import {retainedWorld,surveyTiles} from '../settlement-audit.mjs';
import {hash} from '../artifact.mjs';
import {deckLand,protectedLand,supportPlan,underground} from './airfield-land.mjs';
import {openVerifiedSchoolBoundaryContext} from '../school-campus-site-review.mjs';
import {buildSignedSchoolSurfaceBarrierIndex} from '../school-campus-land-preflight.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),geometryRef='b66f42b4f47d705c163c427d8f5d601b4b5c6cdd',landSourceRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
const crowdRef='ee582a6763bcdad9bbae2f17d9ba3b749632fced',crowdPath='development/map-versioning/rebuild/evidence/remaining-institution-site-reservations-v1.json',crowdBlob='9a3557c115c774de323a1dcbeab7b34273bb364f';
const inputs={institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',school:'46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',joint:'f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4'};
const targetIds=['metro-161210542','metro-355390876'];
const check=(ok,e)=>{if(!ok)throw Error(e);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=(b,k='sha256')=>createHash(k).update(b).digest('hex');
const git=(args)=>execFileSync('git',args,{cwd:root,maxBuffer:128*1024*1024});
const readExact=(path,expected)=>{const b=readFileSync(path);check(sha(b)===expected,'original reservation report differs');return JSON.parse(b);};
const noAuthority={actualLandRights:null,actualPublicEntry:null,actualRoadConnection:null,actualVerticalConnection:null,actualStructure:null,actualOperatingCapacity:null,actualPlacement:null,formalWriteAuthorized:false,mayActivate:false};
const shift=(r,d)=>[r[0]+d[0],r[1]+d[1],r[2],r[3]],shiftPoint=(p,d)=>[p[0]+d[0],p[1]+d[1]];
const overlap=(a,b)=>overlaps(a,b,0);
const boundsOf=rs=>{const x=Math.min(...rs.map(q=>q[0])),y=Math.min(...rs.map(q=>q[1])),r=Math.max(...rs.map(q=>q[0]+q[2])),b=Math.max(...rs.map(q=>q[1]+q[3]));return [x,y,r-x,b-y];};
function originalReservations(artifact,paths){
 const A=readExact(paths.institution,inputs.institution),B=readExact(paths.school,inputs.school),J=readExact(paths.joint,inputs.joint),raw=git(['show',crowdRef+':'+crowdPath]);
 check(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')===crowdBlob,'148 original reservations blob differs');
 const C=JSON.parse(raw);
 check(eq(A.pin,B.pin)&&eq(A.pin,J.pin)&&eq(A.pin,artifact.pin)&&eq(C.parentPin,artifact.pin)&&C.latestSchool===inputs.school&&C.latestJoint===inputs.joint&&
   C.priorReports.institution===inputs.institution&&C.mayActivate===false&&C.authorizesWrite===false&&A.districts.length===296&&B.districts.length===296&&C.reservations.length===148,'reservation proof scope differs');
 const all=[];
 for(const d of A.districts){
  const e=B.districts.find(x=>x.district===d.district),f=J.districts.find(x=>x.district===d.district),r=artifact.manifest.districts.find(x=>x.id===d.district);
  check(e&&r&&r.digest===d.sourceDigest&&e.sourceDigest===d.sourceDigest&&(!f||f.sourceDigest===d.sourceDigest),'original per-district reservation digest differs');
  const replace=new Map((f?.selected??[]).map(x=>[x.id,x.option.q]));
  const items=[...d.plans.filter(x=>x.candidateBlock).map(x=>({id:'institution:'+x.blockKey,q:x.candidateBlock.slice(0,4)})),...e.rows.filter(x=>x.candidate?.q).map(x=>({id:'school:'+x.sourceId,q:x.candidate.q}))];
  for(const x of items)all.push({...x,district:d.district,world:streetRect(...(replace.get(x.id)??x.q)),q:replace.get(x.id)??x.q});
 }
 for(const x of C.reservations)all.push({id:'remaining-institution:'+x.blockKey,district:x.district,q:x.q,world:streetRect(...x.q)});
 check(all.length===2434&&new Set(all.map(x=>x.district+'/'+x.id)).size===all.length,'fixed reservation ledger incomplete');
 for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)check(!overlap(all[i].world,all[j].world),'fixed cross-purpose reservations overlap');
 return all;
}
const groundSample=(ground,[x,y,w,h])=>{
 let sampled=0,unknown=0,road=0,pedestrian=0;
 for(let u=m/2;u<w;u+=m)for(let v=m/2;v<h;v+=m){const a=x+u,b=y+v,info=ground.lookup(Math.floor(a/840),streetRow(b));sampled++;
  if(!info?.tile||info.changed){unknown++;continue;}if(onRoad(info.tile,a,b))road++;if(pedestrianRoadPlace(info.tile,a,b)!=null)pedestrian++;}
 return {sampled,unknown,road,pedestrian,actualGroundClearance:null};
};
function shaftScreen(area,p,rect){
 const {ground,view,underground:under}=area,radius=rect[2]/2,margin=8;
 if(rect[2]!==rect[3]||radius!==36||!contains(rect,...p,radius))return {passes:false,reason:'invalid proposed larger native shaft'};
 const i=Math.floor(p[0]/840),j=streetRow(p[1]),info=ground.lookup(i,j),tile=info?.tile;
 if(!tile||info.changed||!tile.fourLane)return {passes:false,reason:'unknown or changed native tile'};
 const u=p[0]-tile.x,v=p[1]-tile.y,local=[u-radius,v-radius,2*radius,2*radius],tileBounds=[tile.x,tile.y,840,560+tile.dy];
 if(!contains(tileBounds,...p,radius+margin)||Math.abs(u-420)<=176+radius+margin||Math.abs(v-280-tile.dy)<=176+radius+margin||
    tile.boxes.some(b=>overlaps(local,b,2))||tile.streetLights?.some(l=>overlaps(local,l.base,9))||Object.values(tile.stops??{}).some(t=>overlaps(rect,t[4],24)))return {passes:false,reason:'native road/solid/stop or tile boundary'};
 // Same original old-lift volume checker at four shifted corners covers the
 // new 72-unit square with the original 58-unit square. Ground sample is
 // a positive-conflict screen only; actual new structural clearance null.
 const delta=radius-liftRadius;
 let tested=0;for(let x=-radius-margin;x<=radius+margin;x++)for(let y=-radius-margin;y<=radius+margin;y++){
  tested++;if(onRoad(tile,p[0]+x,p[1]+y)||pedestrianRoadPlace(tile,p[0]+x,p[1]+y)!=null)return {passes:false,reason:'native road/pedestrian positive sample',tested};}
 for(const u of [-delta,delta])for(const v of [-delta,delta]){const q=[p[0]+u,p[1]+v];if(!under.clear(q)||!under.walkClear(view,ground,q))return {passes:false,reason:'native underground or retained local walk',tested};}
 return {passes:true,tested,oldShaftRadius:liftRadius,newShaftRadius:radius,actualNewShaftAuthority:null};
}
// Try a different new shaft point on actual native tile corners inside
// the same candidate's side/plaza reserves. The old airport shaft is never
// moved; neither this source geometry nor an alternative point opens access.
function seekAlternativeShaft(area,option,inspect,clear){
 const radius=36,offset=8;let examined=0;
 for(const kind of ['publicTransportAndParking','serviceAndLogistics','plaza']){
  const reserve=option.shapes[kind],points=[];
  for(let j=streetRow(reserve[1]);j<=streetRow(reserve[1]+reserve[3]);j++)for(let i=Math.floor(reserve[0]/840);i<=Math.floor((reserve[0]+reserve[2])/840);i++){
   const info=area.ground.lookup(i,j),t=info?.tile;
   if(!t||info.changed||!t.fourLane)continue;
   const xs=[52,76,100,124,148,620,644,668,692,716,740,764,788];
   const ys=[52,76,100,124,148,172,196,Math.round(560+t.dy-52),Math.round(560+t.dy-76),Math.round(560+t.dy-100)];
   for(const x of xs)for(const y of ys){const p=[t.x+x,t.y+y],q=[p[0]-radius,p[1]-radius,2*radius,2*radius];
    if(!contains(reserve,...p,radius+offset)||Math.abs(x-420)<=176+radius+offset||Math.abs(y-280-t.dy)<=176+radius+offset)continue;
    points.push({p,q,d:Math.hypot(p[0]-(option.terminal[0]+option.terminal[2]/2),p[1]-(option.terminal[1]+option.terminal[3]/2))});}
  }
  points.sort((a,b)=>a.d-b.d||a.p[0]-b.p[0]||a.p[1]-b.p[1]);
  for(const a of points){examined++;const proof=inspect(a.q);if(!clear(proof))continue;const result=shaftScreen(area,a.p,a.q);
   if(result.passes)return {sourceKind:kind,point:a.p,rect:a.q,proof,result,examined};}
 }
 return {examined,point:null,rect:null};
}
function originalIdProof(site,c){return {airportId:site.id,city:site.city,name:site.name,fieldDistrict:site.fieldDistrict,cityLoungeDistrict:site.district,cityPublicEntry:site.point,cityRoom:site.terminalRoom,fieldShaftId:site.dock.id,fieldShaft:site.dock.point,deck:site.deck,runwayAxis:site.axis,runwayLengthM:site.lengthM,deckElevationM:site.deckM,fieldFrame:{center:site.center,sign:site.sign,side:site.side,unitsPerMetre:m},tunnel:site.tunnel,services:site.doors.map(d=>({service:d.service,code:d.code,gate:d.gate,walk:d.walk})),nativeDesignWaitingSeats:c.designWaitingSeats,actualTicketStateChanged:false};}
function shapeSet(c){return {terminal:c.terminal.footprint,plaza:c.landside.plaza,localStreet:c.landside.localStreet,portalShaft:c.landside.portalShaft,publicTransportAndParking:c.futureSideReservations.publicTransportAndParking,serviceAndLogistics:c.futureSideReservations.serviceAndLogistics};}
export function reviewTwoAirportAlternativeSites({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),institutionReport,schoolReport,jointReport}={}){
 check(national&&m===24,'national static airport source required');
 const airportSource='site/city2d-rebuild-air-campus-candidate.js';
 check(readFileSync(join(root,airportSource)).equals(git(['show',geometryRef+':'+airportSource])),'reviewed original airport geometry changed');
 const context=openVerifiedSchoolBoundaryContext(parentRoot),artifact=context.artifact,manifest=artifact.manifest;
 check(eq(artifact.pin,airPin),'current native airport pin differs');
 for(const [name,digest] of [['hydrology.json',manifest.waterDigest],['transport-network.json',manifest.transportDigest]]){
  const actual=readFileSync(join(root,'design/world',name)),previous=git(['show',landSourceRef+':design/world/'+name]);
  check(actual.equals(previous)&&hash(JSON.parse(actual))===digest,'original protected land input differs '+name);
 }
 const reservations=originalReservations(artifact,{institution:institutionReport,school:schoolReport,joint:jointReport}),retained=retainedWorld(artifact),original=Object.assign(Object.create(retained),surveyTiles(retained)),protectedSource=protectedLand(),rows=[];
 for(const id of targetIds){
  const site=airAirport(id),c=remoteAirportCampusCandidate(id),shard=artifact.district(site.fieldDistrict),{view,districtSurface}=context.districtFor(site.fieldDistrict),ground=streetGround(view,original),under=underground(shard),signed=buildSignedSchoolSurfaceBarrierIndex(shard);
  check(site&&c&&site.doors.length===1&&c.terminal.sizeM[0]===120&&c.terminal.sizeM[1]===52&&c.designWaitingSeats===32,'original one-service airport profile changed');
  const area={shard,view,ground,underground:under,district:districtSurface,land:protectedSource.land},ref=manifest.districts.find(x=>x.id===site.fieldDistrict),shapes=shapeSet(c),existing=originalIdProof(site,c);
  const oldTransport=airports.flatMap(a=>[a.deck,a.dock.rect,a.rect]);
  function inspect(r){
   const blocks=view.around(r),found=reservations.filter(q=>overlap(r,q.world)),barrier=signed.hit(r),other=oldTransport.some(q=>overlap(r,q));
   return {inside:area.district.contains(r),originalProtectedLand:area.land(r),blocks:blocks.map(b=>({cell:[b.i,b.j,b.nx,b.ny],buildings:b.lots.filter(l=>overlap(r,l.rect)).map(l=>l.id),doors:b.lots.filter(l=>contains(r,...l.point)).map(l=>l.id)})),fixedReservations:found.map(x=>x.id),signedSurfaceBarrier:barrier,existingAirportFootprintConflict:other};
  }
  const clear=q=>q.inside&&q.originalProtectedLand&&!q.blocks.length&&!q.fixedReservations.length&&!q.signedSurfaceBarrier&&!q.existingAirportFootprintConflict;
  const originalReview=Object.fromEntries(Object.entries(shapes).map(([k,r])=>[k,{rect:r,...inspect(r)}]));
  const options=[];let examined=0,terminalScreen=0,supportScreen=0,allShapeScreen=0,shaftScreenCount=0;
  const offsets=[];for(const dv of [0,10,20,40,60,100,150])for(let u=0;u<=350;u+=5)for(const du of u?[u,-u]:[0])offsets.push([du,dv]);
  offsets.sort((a,b)=>Number(a[1]!==0)-Number(b[1]!==0)||Math.hypot(...a)-Math.hypot(...b)||a[0]-b[0]||a[1]-b[1]);
  for(const [du,dv] of offsets){
   examined++;const delta=[site.sign*m*du,site.side*m*dv],t=shift(shapes.terminal,delta),proof=inspect(t);
   if(!clear(proof))continue;terminalScreen++;
   const tiles=deckLand(area,t);if(!tiles)continue;
   const support=supportPlan(tiles,t,site.dock.point);if(support.radiusM>48)continue;supportScreen++;
   const shifted=Object.fromEntries(Object.entries(shapes).map(([k,r])=>[k,shift(r,delta)])),reviews=Object.fromEntries(Object.entries(shifted).map(([k,r])=>[k,k==='terminal'?proof:inspect(r)]));
   const full=Object.values(reviews).every(clear);if(full)allShapeScreen++;
   const portal=shiftPoint(c.landside.groundPortal,delta),shaft=clear(reviews.portalShaft)?shaftScreen(area,portal,shifted.portalShaft):{passes:false,reason:'signed or reserved shaft conflict'};
   if(shaft.passes)shaftScreenCount++;
   const opt={du,dv,delta,terminal:t,support,fullGeometryEnvelopeScreen:full,largerShaftScreen:shaft,shapeReviews:reviews,shapes:shifted};
   // Keep the bounded nearest alternatives by independent geometry/shaft
   // quality. A full planning envelope never grants new ground road use.
   options.push(opt);
  }
  let ranked=options.slice().sort((a,b)=>Number(b.largerShaftScreen.passes)-Number(a.largerShaftScreen.passes)||Number(b.fullGeometryEnvelopeScreen)-Number(a.fullGeometryEnvelopeScreen)||Number(a.dv!==0)-Number(b.dv!==0)||Math.hypot(a.du,a.dv)-Math.hypot(b.du,b.dv)||a.du-b.du);
  // Search only a bounded nearest subset of independently screened full
  // candidate envelopes. A fixed center failure cannot prove every ground
  // shaft in the same candidate's side land is unavailable.
  let alternativeShaftTested=0,alternativeShaftScreenCount=0;
  for(const o of ranked.filter(x=>x.fullGeometryEnvelopeScreen&&!x.largerShaftScreen.passes).slice(0,48)){
   const a=seekAlternativeShaft(area,o,inspect,clear);alternativeShaftTested+=a.examined;
   if(a.point){o.alternativeShaft=a;alternativeShaftScreenCount++;}
   if(alternativeShaftScreenCount>=3)break;
  }
  ranked=ranked.sort((a,b)=>Number(!!b.alternativeShaft||b.largerShaftScreen.passes)-Number(!!a.alternativeShaft||a.largerShaftScreen.passes)||Number(b.fullGeometryEnvelopeScreen)-Number(a.fullGeometryEnvelopeScreen)||Number(a.dv!==0)-Number(b.dv!==0)||Math.hypot(a.du,a.dv)-Math.hypot(b.du,b.dv)||a.du-b.du);
  const opt=ranked[0]??null;
  if(!opt){rows.push({id,district:site.fieldDistrict,sourceDigest:ref.digest,adminDigest:ref.adminDigest,existing,originalReview,examined,terminalScreen,supportScreen,allShapeScreen,shaftScreenCount,alternativeShaftTested,alternativeShaftScreenCount,state:'requires-explicit-original-airport-land-and-design-owner',...noAuthority});continue;}
  const groundProof=Object.fromEntries(['plaza','localStreet','publicTransportAndParking','serviceAndLogistics'].map(k=>[k,groundSample(ground,opt.shapes[k])]));
  const fullGround=Object.values(groundProof).every(z=>z.unknown===0&&z.road===0&&z.pedestrian===0);
  const proposedShaft=opt.largerShaftScreen.passes?{rect:opt.shapes.portalShaft,point:shiftPoint(c.landside.groundPortal,opt.delta),sourceKind:'original translated plaza portal',proof:opt.shapeReviews.portalShaft,result:opt.largerShaftScreen}:opt.alternativeShaft??null;
  const state=fullGround&&opt.fullGeometryEnvelopeScreen&&proposedShaft?'whole-campus-geometric-candidate-awaiting-original-owner':'elevated-single-service-hall-candidate-retain-native-ground-until-authority';
  const localOrigin=[-c.terminal.sizeM[0]/2+opt.du,runway.deckSouthM+opt.dv],worldOrigin=airfieldPoint(site,...localOrigin);
  const expectedTerminal=[Math.min(worldOrigin[0],worldOrigin[0]+site.sign*m*c.terminal.sizeM[0]),Math.min(worldOrigin[1],worldOrigin[1]+site.side*m*c.terminal.sizeM[1]),m*c.terminal.sizeM[0],m*c.terminal.sizeM[1]];
  check(expectedTerminal.every((v,i)=>Math.abs(v-opt.terminal[i])<.00001),'native terminal floor frame mismatch');
  const candidate={kind:state,airportId:site.id,terminal:{proposalId:c.terminal.proposalId,footprint:opt.terminal,localFieldFrameOrigin:localOrigin,worldFloorOrigin:worldOrigin,localXAxisSign:site.sign,localYAxisSign:site.side,unitsPerMetre:m,sizeM:c.terminal.sizeM,floors:c.terminal.floors,elevationsM:c.terminal.elevationsM,sourceGroundDatumM:c.terminal.sourceGroundDatumM,designWaitingSeats:c.designWaitingSeats},
   gateLinks:c.links.map(l=>({...l,existingGate:l.existingGate,candidateConcourseDoor:shiftPoint(l.candidateConcourseDoor,opt.delta),actualPath:null,entryAuthorized:false})),
   ground:{preserveAllExistingNativeRoads:true,proposedPortalShaft:proposedShaft?.rect??null,proposedPortalPoint:proposedShaft?.point??null,proposedPortalSourceKind:proposedShaft?.sourceKind??null,proposedPortalGeometryProof:proposedShaft?.proof??null,originalFieldShaftUnchanged:site.dock.point,
    deferredPlaza:opt.shapes.plaza,deferredLocalStreet:opt.shapes.localStreet,deferredParking:opt.shapes.publicTransportAndParking,deferredLogistics:opt.shapes.serviceAndLogistics,geometryReview:groundProof,actualGroundRoadConnection:null,actualGroundConstruction:null},
   // Conservative reserve is just the elevated terminal footprint and
   // optional verified-geometric shaft. Deferred campus land is not reserved
   // as title. Future original owner must resolve all ground proposal areas.
   proposedReservationRects:[opt.terminal,...(proposedShaft?[proposedShaft.rect]:[])],
   fullPlanningEnvelope:boundsOf([site.deck,...Object.values(opt.shapes)]),nativeSupportScreen:opt.support,localSignedDependencyReviewComplete:false,...noAuthority};
  rows.push({id,district:site.fieldDistrict,sourceDigest:ref.digest,adminDigest:ref.adminDigest,existing,originalReview,examined,terminalScreen,supportScreen,allShapeScreen,shaftScreenCount,alternativeShaftTested,alternativeShaftScreenCount,secondaryExits:signed.secondaryExitCount,state,selected:{du:opt.du,dv:opt.dv,delta:opt.delta,shapeReviews:opt.shapeReviews,largerShaftScreen:opt.largerShaftScreen,alternativeShaft:opt.alternativeShaft??null,fullGeometryEnvelopeScreen:opt.fullGeometryEnvelopeScreen,fullGroundSourceScreen:fullGround},candidate,alternativeSamples:ranked.slice(0,8).map(o=>({du:o.du,dv:o.dv,terminal:o.terminal,support:o.support,fullGeometryEnvelopeScreen:o.fullGeometryEnvelopeScreen,largerShaftScreen:o.largerShaftScreen})),...noAuthority});
 }
 check(rows.length===2,'two exact airport candidates required');
 return {scope:'two-retained-airport-alternative-source-siting-v1',pin:artifact.pin,geometryRef,originalReservationProofDigests:inputs,crowdReservationRef:crowdRef,crowdReservationBlob:crowdBlob,fixedReservationCount:reservations.length,rows,...noAuthority};
}
