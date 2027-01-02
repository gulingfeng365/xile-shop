// Unsigned civic single-cell annex source geometry, not a signed map or game.
// Existing original doors, blocks, parking and roads remain unchanged.
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';import {gunzipSync} from 'node:zlib';import {isDeepStrictEqual as eq} from 'node:util';
import {national,metre,streetRow} from '../../../site/city2d-grid.js';
import {streetRect,sideSetback,layoutBlock,fromFloor,contains,overlaps} from '../../../site/city2d-rebuild-block.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';import {routeMetres} from '../../../site/city2d-map-contract.js';
import {landIndex,siteConstraints,surface} from './land.mjs';import {nationalIndex} from './build.mjs';import {protectedLand} from './air/airfield-land.mjs';
import {readArtifact,hash} from './artifact.mjs';import {retainedWorld,surveyTiles} from './settlement-audit.mjs';
import {root,pin,check,sha,noAuthority,readExact,valid,cells,world,grow,barrierIndex,verifyNativeSource} from './station-protected-institution-site-review.mjs';
const retainedSourcePins={"development/map-versioning/rebuild/settlement-audit.mjs":"ad92604b6fdb16271898825c60f05bab29a3dea7bc1ba27ae2370ad80716c490","site/city2d-rebuild-ground.js":"6cf94755e11e2b43d48f4ec0c2d7746b98f82397c9489f7ba6e5fea1c147025c","site/city2d-rebuild-streets.js":"85e605b4db9e42de889d9ac5dd722231c8597fd95bfc37d60c0bf06951c40e02","site/city2d-rebuild-native.js":"a4650387b77cb15ecc20a2b3134091f6451713ac6e74251d4823252311b14024","site/city2d-region.js":"675a93f5bf0fa0645d7d659301f29ba02ff0bf3e1470baff5b6cfec4c39d7f23","site/city2d-roam.js":"fd45dbdc8ccdd6bc3e6abe0ed7ef6e24c9f5d85b75295fcf3046c170a3ccea6a"};

const proofPins={civic:'ef9389b54b36e48f84e77ada0ec49229b8cc60c276152f532671bd5c2c209a59',programmes:'ce180ca34af35ddf10e41d7e9c97bc1ee669e2b2a93055a26545edcb40855a95',protection:'80e52b73d75ce74816d0c015ecf813b5f788f006f1ebcec51a05d19ef50b69a4',currentCivicPreservation:'2868febe594902c4ebc422f4f2923b7e5b2378d1319812fd7541ea92ac6b5dec'};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre,near=(a,b)=>Math.abs(a-b)<1e-6,samePoint=(a,b)=>a&&b&&near(a[0],b[0])&&near(a[1],b[1]);
const inner=q=>{const [x,y,w,h]=streetRect(...q);return [x+sideSetback,y+sideSetback,w-2*sideSetback,h-2*sideSetback]};
const hit=(path,r)=>path.some((p,i)=>i>0&&clip(r,path[i-1],p,8));
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const proofPath=(path,districtSurface)=>path.every((b,i)=>{const a=path[Math.max(0,i-1)];return districtSurface.contains([Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,Math.abs(a[0]-b[0])+16,Math.abs(a[1]-b[1])+16])});
const invalidRights={actualLegalLandRights:null,actualPublicRoadConnection:null,actualNewDoorID:null,actualPlacement:null,actualRoomIdentityMapping:null,actualOperatingCapacity:null,actualAuthority:null,authorizesWrite:false,mayActivate:false};
function propose(q,profile,facing){
 try{
  const id='unsigned-geometry-only-candidate',spec={frontage:profile.physicalEnvelope.frontage,depth:profile.physicalEnvelope.depth},b={id,spec},block=layoutBlock(streetRect(...q),false,facing==='N'?[b]:[],facing==='S'?[b]:[]),l=block.lots[0];
  if(block.lots.length!==1||l.facing!==facing||!inside(l.rect,l.parcel)||!samePoint(fromFloor(l,[spec.frontage/2,spec.depth]),l.threshold)||!near(dist(l.point,l.threshold),1))return null;
  return {lot:l,layout:{roads:block.roads,walks:block.walks,crossings:block.crossings,aprons:block.aprons,parking:l.bays},projectedProposedInteriorPoint:fromFloor(l,profile.physicalPlan.entry)};
 }catch{return null}
}
function originalCorner(q,l,g){const [i,j]=q,[x,y,w]=streetRect(...q),left=Math.abs(l.corner[0]-x)<Math.abs(l.corner[0]-(x+w));return g.footCorner(left?i:i+1,l.facing==='N'?j:j+1,left?1:-1,l.facing==='N'?1:-1);}
export function reviewCivicSixSchoolPathRepairs({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),repo=root,civicRaw,programmeRaw,protectionRaw,preservationRaw,priorSiteBytes,remainingSiteBytes,schoolPathBytes,schoolSummaryRaw,maxNativeRouteAnchorsPerOriginal=80,progress=()=>{}}={}){
 check(national&&metre===24&&Number.isSafeInteger(maxNativeRouteAnchorsPerOriginal)&&maxNativeRouteAnchorsPerOriginal>0&&maxNativeRouteAnchorsPerOriginal<=160,'invalid static source review limits');
 verifyNativeSource(root);for(const [p,d]of Object.entries(retainedSourcePins))check(sha(readFileSync(join(root,p)))===d,'actual retained road compiler differs '+p);
 const C=readExact(civicRaw,proofPins.civic),P=readExact(programmeRaw,proofPins.programmes),L=readExact(protectionRaw,proofPins.protection),preservation=readExact(preservationRaw,proofPins.currentCivicPreservation);
 check(eq(C.sourcePin,pin)&&eq(P.sourcePin,pin)&&C.counts.originalBuildings===189&&P.sourceExactFixedSites===126&&P.mayActivate===false&&L.rows.length===13237&&L.worldRects.length===4&&L.mayActivate===false&&preservation.inventorySHA==='07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac'&&preservation.counts.total===126&&preservation.counts.preserved===98&&preservation.counts.moved===28,'wrong exact original programme/protection scope');
 const parent=readArtifact(parentRoot,pin),m=parent.manifest,{base}=nationalIndex(),regions=world(repo,'regions.json'),hydro=world(repo,'hydrology.json'),transport=world(repo,'transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.sourceGeometryVersion===base.sourceGeometryVersion&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original signed land differs');
 const footprints=Object.groupBy(world(repo,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world(repo,'land-cells.json'),r=>r[0]),constraints=siteConstraints(hydro,transport),surfaceGuard=protectedLand(),retained=retainedWorld(parent),tiles=surveyTiles(retained),radiusM=800,rows=[],cache=new Map(),held=new Set();
 for(const p of L.rows)for(const k of cells(p.q))held.add(k);
 const prior=readExact(priorSiteBytes,'7b13b629742b742a5b0fafbd430eaff829ebf0b97b467cf235e63152e371771f'),remaining=readExact(remainingSiteBytes,'3974df38a59903dd66cf63a826a136c8696da8aa5161e5a0d0d48d4c4dbace66'),school=readExact(schoolPathBytes,'2fa49f602bf74f4225c1b48ed9e47f9a53fdef289e0aa765586d75366f57988a');
 const sb=Buffer.from(schoolSummaryRaw);check(createHash('sha1').update('blob '+sb.length+'\0').update(sb).digest('hex')==='b6e237810a2c1df2c9183c5374a85d86298392d3','exact current school q owner proof');const currentSchool=JSON.parse(sb);
 check(prior.targets===4&&prior.proposed===4&&remaining.targets===122&&remaining.proposed===90&&eq(prior.pin,pin)&&eq(remaining.pin,pin)&&eq(prior.proofPins,proofPins)&&eq(remaining.proofPins,proofPins)&&prior.mayActivate===false&&remaining.mayActivate===false&&school.sourceOnly===true&&school.mayActivate===false&&school.rows.length===6&&currentSchool.rows.length===1532&&currentSchool.mayActivate===false,'exact prior civic/school scope');
 const selected=[...prior.rows,...remaining.rows].filter(r=>r.proposal);check(selected.length===94&&new Set(selected.map(r=>r.district+'|'+r.originalCivicId)).size===94,'prior civic identity scope');for(const r of currentSchool.rows)for(const k of cells(r.q))held.add(k);
 const allFixed=[...L.rows,...currentSchool.rows.map(r=>({district:r.district,q:r.q}))];
 for(const r of selected){check(r.proposal.q.slice(2).every(n=>n===1)&&r.proposal.mayActivate===false,'prior candidate not exact geometry-only');for(const k of cells(r.proposal.q)){check(!held.has(k),'prior civic candidate conflicts with source protection');held.add(k);}allFixed.push({district:r.district,q:r.proposal.q});}
 const schoolByTarget=new Map();for(const p of school.rows){const g=p.government;check(g.length===1&&g[0].district===p.district&&g[0].id.startsWith('municipal-provisional:'+p.district+':')&&p.originalForward.length>1&&p.originalReverse.length>1&&p.connector.length>1,'typed six original school path source');const id=g[0].id.split(':').at(-1),key=p.district+'|'+id,c=selected.find(r=>r.district===p.district&&r.originalCivicId===id);check(c&&eq(c.proposal.q,g[0].q)&&!schoolByTarget.has(key),'six actual existing civic candidates exact');schoolByTarget.set(key,p);}
 const targets=C.rows.filter(r=>schoolByTarget.has(r.district+'|'+r.originalBuildingID));check(targets.length===6&&new Set(targets.map(r=>r.district)).size===6&&targets.every(r=>r.type==='judicial-public-service'),'only exact six existing affected candidate owners');
 const windows=targets.map(r=>grow([...r.originalDoor,0,0],radiusM*metre+840)),barrier=barrierIndex(parent,windows,new Set(),new Set()),external=L.worldRects.map(r=>r.rect);
 for(const row of targets){
  const id=row.district,ref=m.districts.find(r=>r.id===id),current=preservation.out.find(p=>p.id===row.originalBuildingID&&p.district===id);check(current,'current source civic identity missing');
  if(!current.originalPreserved){const record={district:id,originalCivicId:row.originalBuildingID,type:row.type,sourceDigest:row.sourceDigest,originalDoor:row.originalDoor,originalThreshold:row.originalThreshold,originalFootprint:row.originalFootprint,originalParcel:row.originalParcel,originalParking:row.originalParking,currentUnsignedCandidate:current,actualNativeRouteSearchCapped:false,proposal:null,reason:'current unsigned candidate moved original fixed civic site; preserve original owner before annex selection',...invalidRights};rows.push(record);progress(record);continue;}
  let d=cache.get(id);
  if(!d){
   const shard=parent.district(id),view=openDistrict(shard),boundary=base.shards.find(r=>r.districtId===id),region=regions.find(r=>r.id===id),land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion}),occupied=new Set();
   check(boundary.digest===ref.adminDigest,'original admin source differs');
   for(const p of shard.places)for(const r of p.blocks)for(const k of cells(r))occupied.add(k);
   const districtSurface=surface(boundary.payload.boundary),fixed=allFixed.filter(r=>r.district===id).map(r=>inner(r.q)).concat(external.filter(r=>districtSurface.intersects(r)));
   d={shard,view,land,occupied,districtSurface,fixed,g:streetGround(view,tiles),prior:selected.filter(r=>r.district===id&&!schoolByTarget.has(r.district+'|'+r.originalCivicId)).map(r=>({forward:r.proposal.originalForward.points,reverse:r.proposal.originalReverse.points,connector:r.proposal.proposedSameSideConnector,layout:r.proposal.proposedNativeLocalLayout,footprint:r.proposal.prospectiveFootprint})),schoolPath:schoolByTarget.get(id+'|'+row.originalBuildingID)};cache.set(id,d);
  }
  const source=d.view.locate(row.originalBuildingID),profile=P.profiles.find(p=>p.originalType===row.type),shape=d.land.shapes.get(source?.settlementId),place=d.shard.places.find(p=>p.id===source?.settlementId),block=source&&d.view.at(...source.point);
  check(source&&profile&&shape&&place&&block&&source.spec.type===row.type&&source.source?.sector===row.sourceSector&&eq(source.point,row.originalDoor)&&eq(source.threshold,row.originalThreshold)&&eq(source.facing,row.originalFacing)&&eq(source.rect,row.originalFootprint)&&eq(source.parcel,row.originalParcel)&&eq(source.bays,row.originalParking)&&ref.digest===row.sourceDigest,'original civic lot, door, parcel or parking differs');
  const ci=block.i,cj=block.j,options=[],counts={nearby:0,originalOccupied:0,protectedProvisional:0,landRejected:0,protectedSignedSurface:0,nativeLayoutRejected:0,existingCornerUnavailable:0,proposedConnectorBlocked:0,originalWalkRejected:0,originalWalkLimit:0,originalPathProtectionConflict:0,examinedNativeAnchors:0};
  for(let i=ci-32;i<=ci+32;i++)for(let j=cj-40;j<=cj+40;j++){
   const q=[i,j,1,1];if(!valid(q))continue;
   const env=streetRect(...q),x=Math.max(env[0],Math.min(source.point[0],env[0]+env[2])),y=Math.max(env[1],Math.min(source.point[1],env[1]+env[3]));
   const lower=dist(source.point,[x,y]);if(lower>radiusM)continue;options.push({q,lower});
  }
  options.sort((a,b)=>a.lower-b.lower||a.q[0]-b.q[0]||a.q[1]-b.q[1]);
  let proposal=null,capped=false;const routeCache=new Map();
  for(const o of options){
   const {q}=o,env=streetRect(...q),cs=cells(q);counts.nearby++;
   if(cs.some(k=>d.occupied.has(k))){counts.originalOccupied++;continue}
   if(cs.some(k=>held.has(k))){counts.protectedProvisional++;continue}
   if(!d.land.eligible(shape,...q)||!d.districtSurface.contains(env)){counts.landRejected++;continue}
   if(barrier.hit(env)||external.some(r=>overlaps(r,env))||!surfaceGuard.land(env)){counts.protectedSignedSurface++;continue}
   // Single-cell original native perimeter streets are retained. A candidate
   // must not swallow any already accepted original route or connector.
   if([d.schoolPath.originalForward,d.schoolPath.originalReverse,d.schoolPath.connector].some(r=>hit(r,env))||d.prior.some(p=>[p.forward,p.reverse,p.connector].some(r=>hit(r,inner(q))))){counts.originalPathProtectionConflict++;continue;}
   for(const facing of ['N','S']){
    const z=propose(q,profile,facing);if(!z){counts.nativeLayoutRejected++;continue;}
    const lot=z.lot,layout=z.layout,anchor=originalCorner(q,lot,d.g);
    if(!anchor||dist(source.point,anchor)>radiusM||dist(anchor,lot.corner)>3||!d.g.clear(anchor,lot.corner,8)||!d.g.clear(lot.corner,anchor,8)||!d.g.anchors(anchor).length){counts.existingCornerUnavailable++;continue;}
    const connector=[anchor,lot.corner,lot.sidewalk,lot.point],connectorM=routeMetres(connector);
    if(!connector.every(p=>contains(env,...p)||samePoint(p,anchor))||!proofPath(connector,d.districtSurface)||hit(connector,lot.rect)||[...layout.roads,...layout.parking].some(r=>hit(connector,r))||d.fixed.some(r=>hit(connector,r))||d.prior.some(p=>[...p.layout.roads,...p.layout.parking,p.footprint].some(r=>hit(connector,r)))||connector.slice(1).some((p,i)=>!d.g.clear(connector[i],p,8)||!d.g.clear(p,connector[i],8))){counts.proposedConnectorBlocked++;continue;}
    const aKey=anchor.join(',');if(!routeCache.has(aKey)){
     if(counts.examinedNativeAnchors>=maxNativeRouteAnchorsPerOriginal){capped=true;break;}
     counts.examinedNativeAnchors++;const f=d.g.walk(source.point,anchor,{limit:6000}),r=d.g.walk(anchor,source.point,{limit:6000});
     const good=(route,a,b)=>route&&samePoint(route.points[0],a)&&samePoint(route.points.at(-1),b)&&near(routeMetres(route.points),route.distanceM)&&proofPath(route.points,d.districtSurface)&&route.points.slice(1).every((p,i)=>d.g.clear(route.points[i],p,8)&&d.g.clear(p,route.points[i],8));
     routeCache.set(aKey,good(f,source.point,anchor)&&good(r,anchor,source.point)?{f,r}:null);
    }
    const p=routeCache.get(aKey);if(!p){counts.originalWalkRejected++;continue;}
    const {f,r}=p,full=Math.max(f.distanceM,r.distanceM)+connectorM;if(full>radiusM){counts.originalWalkLimit++;continue;}
    const invalid=path=>hit(path,inner(q))||hit(path,lot.rect)||d.fixed.some(b=>hit(path,b))||layout.parking.some(b=>hit(path,b))||d.prior.some(z=>[...z.layout.parking,z.footprint].some(b=>hit(path,b)));
    if(invalid(f.points)||invalid(r.points)||d.prior.some(z=>[z.forward,z.reverse,z.connector].some(path=>[lot.rect,...layout.parking].some(b=>hit(path,b))))){counts.originalPathProtectionConflict++;continue;}
    proposal={q,facing,worldEnvelope:env,prospectiveFootprint:lot.rect,prospectiveEnclosure:lot.parcel,prospectiveDoorPoint:lot.point,prospectiveThreshold:lot.threshold,prospectiveInteriorEntryPoint:z.projectedProposedInteriorPoint,prospectiveUnassignedParkingRects:lot.bays,proposedNativeLocalLayout:layout,actualOriginalSidewalkCorner:anchor,
      originalForward:{points:f.points,distanceM:f.distanceM,streets:f.streets},originalReverse:{points:r.points,distanceM:r.distanceM,streets:r.streets},proposedSameSideConnector:connector,proposedConnectorM:connectorM,maximumSourcePathPlusConnectorM:full,sourceProfileDigest:P.profileDigest,originalSiteUnchanged:true,sourceGeometryOnly:true,...invalidRights};
    for(const k of cs)held.add(k);d.prior.push({forward:f.points,reverse:r.points,connector,layout,footprint:lot.rect});d.fixed.push(inner(q));break;
   }
   if(proposal||capped)break;
  }
  const record={district:id,originalCivicId:source.id,previousCivicCandidate:selected.find(r=>r.district===id&&r.originalCivicId===source.id).proposal,protectedSchoolSourceId:d.schoolPath.sourceId,protectedSchoolKind:d.schoolPath.kind,protectedSchoolQ:d.schoolPath.q,type:row.type,sourceDigest:ref.digest,originalDoor:source.point,originalThreshold:source.threshold,originalFootprint:source.rect,originalParcel:source.parcel,originalParking:source.bays,sourceSettlement:source.settlementId,counts,actualNativeRouteSearchCapped:capped,proposal,reason:proposal?null:capped?'bounded actual original route search incomplete':'no eligible original source one-cell geometry with verified old two-way path within studied radius',...invalidRights};rows.push(record);progress(record);
 }
 return {scope:'six-existing-civic-annex-school-path-protection-replacements-v1',pin,proofPins,retainedSourcePins,protectionCounts:L.sourceCounts,globalProtectedCandidateQ:L.rows.length,protectedAirportProposals:L.worldRects.length,previousCivicPilotProofSHA:sha(priorSiteBytes),previousCivicRemainingProofSHA:sha(remainingSiteBytes),schoolPathProofSHA:sha(schoolPathBytes),schoolCurrentSummaryGitBlob:'b6e237810a2c1df2c9183c5374a85d86298392d3',oldCivicCandidateQProtected:94,allOtherCivicRowsRetained:120,schoolCurrentQProtected:1532,targets:rows.length,sourceCivicCurrentOriginalPreserved:preservation.counts.preserved,sourceCivicCurrentMoved:preservation.counts.moved,proposed:rows.filter(r=>r.proposal).length,searchCapped:rows.filter(r=>r.actualNativeRouteSearchCapped).length,pending:rows.filter(r=>!r.proposal).length,rows,radiusM,existingOriginalSitesAndRoadsUnchanged:true,...invalidRights,sourceOnly:true};
}
