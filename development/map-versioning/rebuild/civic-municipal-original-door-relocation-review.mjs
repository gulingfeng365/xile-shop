// 28 relocated original municipal source doors in actual unsigned national overlay.
// Static original/candidate physical source review, not a map write or migration.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';import {join} from 'node:path';
const retainedSourcePins={"development/map-versioning/rebuild/settlement-audit.mjs":"ad92604b6fdb16271898825c60f05bab29a3dea7bc1ba27ae2370ad80716c490","site/city2d-rebuild-ground.js":"6cf94755e11e2b43d48f4ec0c2d7746b98f82397c9489f7ba6e5fea1c147025c","site/city2d-rebuild-streets.js":"85e605b4db9e42de889d9ac5dd722231c8597fd95bfc37d60c0bf06951c40e02","site/city2d-rebuild-native.js":"a4650387b77cb15ecc20a2b3134091f6451713ac6e74251d4823252311b14024","site/city2d-region.js":"675a93f5bf0fa0645d7d659301f29ba02ff0bf3e1470baff5b6cfec4c39d7f23","site/city2d-roam.js":"fd45dbdc8ccdd6bc3e6abe0ed7ef6e24c9f5d85b75295fcf3046c170a3ccea6a"};


import {isDeepStrictEqual as same} from 'node:util';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {retainedWorld,surveyTiles} from './settlement-audit.mjs';
import {readArtifact} from './artifact.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),check=(b,m)=>{if(!b)throw Error(m)},digest=x=>sha(JSON.stringify(x));
const pins={civic:'ef9389b54b36e48f84e77ada0ec49229b8cc60c276152f532671bd5c2c209a59',preservation:'2868febe594902c4ebc422f4f2923b7e5b2378d1319812fd7541ea92ac6b5dec',inventory:'07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac'};
const exact=(b,d)=>{check(sha(b)===d,'source proof bytes differ');return JSON.parse(b)};
const samePoint=(a,b)=>a&&b&&Math.abs(a[0]-b[0])<1e-6&&Math.abs(a[1]-b[1])<1e-6;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const nulls={actualLandRights:null,actualPublicAccess:null,actualWorksiteMigrationApproval:null,actualOperatingCapacity:null,actualAuthority:null,authorizesWrite:false,mayActivate:false};
const geometry=l=>({id:l.id,door:l.point,threshold:l.threshold,rect:l.rect,parcel:l.parcel,parking:l.bays,facing:l.facing,source:l.source,spec:l.spec});
function locateBlock(shard,view,lot){
 const b=view.at(...lot.point),p=shard.places.find(r=>r.id===lot.settlementId),raw=p?.blocks.find(r=>r[0]===b?.i&&r[1]===b?.j&&r[2]===b?.nx&&r[3]===b?.ny&&r[7]===b?.first);
 check(b&&p&&raw&&b.lots.some(r=>r.id===lot.id),'actual original block locator differs');
 return {b,p,raw,key:p.id+':'+raw[7]+':'+raw[0]+','+raw[1]};
}
function pathProof(g,a,b,limit=6000){
 const f=g.walk(a,b,{limit}),r=g.walk(b,a,{limit});
 const valid=(q,x,y)=>q&&samePoint(q.points[0],x)&&samePoint(q.points.at(-1),y)&&Math.abs(routeMetres(q.points)-q.distanceM)<1e-6&&q.points.slice(1).every((p,i)=>g.clear(q.points[i],p,8)&&g.clear(p,q.points[i],8));
 const project=(q,x,y)=>valid(q,x,y)?{distanceM:q.distanceM,points:q.points,streets:q.streets}:null;
 return {forward:project(f,a,b),reverse:project(r,b,a),nativeSearchLimit:limit,actualOperationalAccess:null};
}
export function deriveCivicOriginalSitePreservation({parentRoot,civicRaw,inventoryRaw,readCandidate}={}){
 const C=exact(civicRaw,pins.civic),I=exact(inventoryRaw,pins.inventory),parent=readArtifact(parentRoot),cache=new Map(),out=[];
 check(same(parent.pin,C.sourcePin)&&same(parent.pin,I.parentPin),'wrong civic source parent');
 for(const r of C.rows.filter(r=>r.type==='municipal-service'||r.type==='judicial-public-service')){
  const m=I.rows.find(x=>x.district===r.district);let d=cache.get(r.district);
  if(!d){check(parent.manifest.districts.find(x=>x.id===r.district)?.digest===m.originalDigest,'original source digest differs');const shard=m.unsignedCandidateDigest===m.originalDigest?parent.district(r.district):exact(readCandidate(m),m.unsignedCandidateDigest);d={view:openDistrict(shard),digest:m.unsignedCandidateDigest};cache.set(r.district,d);}
  const lot=d.view.locate(r.originalBuildingID),ok=lot&&same([lot.point,lot.threshold,lot.rect,lot.parcel,lot.bays],[r.originalDoor,r.originalThreshold,r.originalFootprint,r.originalParcel,r.originalParking]);
  out.push({district:r.district,id:r.originalBuildingID,currentDigest:d.digest,originalPreserved:Boolean(ok),actualCurrent:!ok&&lot?{door:lot.point,threshold:lot.threshold,rect:lot.rect,parcel:lot.parcel,parking:lot.bays}:null});
 }
 return {inventorySHA:sha(inventoryRaw),out,counts:{total:out.length,preserved:out.filter(x=>x.originalPreserved).length,moved:out.filter(x=>!x.originalPreserved).length}};
}
export function reviewMovedCivicOrigins({parentRoot,sourceRoot,civicRaw,preservationRaw,inventoryRaw,readCandidate,progress=()=>{}}={}){
 for(const [path,d]of Object.entries(retainedSourcePins))check(sha(readFileSync(join(sourceRoot,path)))===d,'original retained road source pin differs '+path);
 const C=exact(civicRaw,pins.civic),P=exact(preservationRaw,pins.preservation),I=exact(inventoryRaw,pins.inventory),parent=readArtifact(parentRoot),retained=retainedWorld(parent),tiles=surveyTiles(retained),rows=[];
 check(same(parent.pin,C.sourcePin)&&same(parent.pin,I.parentPin)&&P.counts.total===126&&P.counts.moved===28&&P.counts.preserved===98&&I.counts.restoredOriginalHospitalBlocks===35&&I.mayActivate===false,'wrong original composed scope');
 const affected=P.out.filter(r=>!r.originalPreserved);
 for(const x of affected){
  const row=C.rows.find(r=>r.originalBuildingID===x.id&&r.district===x.district),r=I.rows.find(r=>r.district===x.district),origShard=parent.district(x.district),candidateRaw=readCandidate(r),candidateShard=exact(candidateRaw,r.unsignedCandidateDigest),orig=openDistrict(origShard),current=openDistrict(candidateShard);
  check(row?.type==='municipal-service'&&row.sourceSector===0&&r.unsignedCandidateDigest===x.currentDigest,'wrong civic relocation scope');
  const old=orig.locate(x.id),next=current.locate(x.id);
  check(old&&next&&old.spec.type===row.type&&same(old.point,row.originalDoor)&&same(next.point,x.actualCurrent.door)&&same(next.rect,x.actualCurrent.rect)&&same(next.parcel,x.actualCurrent.parcel)&&same(next.bays,x.actualCurrent.parking)&&!same(old.point,next.point),'original/current municipal site evidence mismatched');
  const source=locateBlock(origShard,orig,old),target=locateBlock(candidateShard,current,next),ids=new Set(source.b.lots.map(l=>l.id)),parts=new Map(),allNewLots=[];
  for(const l of source.b.lots){const after=current.locate(l.id);check(after,'original associated lot missing');const b=locateBlock(candidateShard,current,after);parts.set(b.key,b);}
  for(const b of parts.values())allNewLots.push(...b.b.lots);
  const noForeign=allNewLots.length===ids.size&&new Set(allNewLots.map(l=>l.id)).size===ids.size&&allNewLots.every(l=>ids.has(l.id)),partsRaw=new Set([...parts.values()].map(p=>p.raw));
  const oldQ=source.raw.slice(0,4),otherCurrent=candidateShard.places.flatMap(p=>p.blocks.map(raw=>({p,raw}))).filter(z=>!partsRaw.has(z.raw)&&overlap(z.raw.slice(0,4),oldQ));
  const restoreFeasible=noForeign&&otherCurrent.length===0;
  const relocationLosses=source.b.lots.flatMap(l=>{const a=current.locate(l.id),gross=a.spec.grossM2-l.spec.grossM2,usable=a.spec.usableM2-l.spec.usableM2;
   return Math.abs(gross)>1e-6||Math.abs(usable)>1e-6?[{id:l.id,type:l.spec.type,oldRect:l.rect,newRect:a.rect,originalSpec:l.spec,currentSpec:a.spec,grossM2ExpansionRemoved:gross,usableM2ExpansionRemoved:usable,originalDesignCapacity:l.spec.capacity??null,currentDesignCapacity:a.spec.capacity??null}]:[];});
  const oldGround=streetGround(orig,tiles),newGround=streetGround(current,tiles);
  const oldPath=pathProof(oldGround,old.point,old.corner),newPath=pathProof(newGround,next.point,next.corner),oldToNew=pathProof(newGround,old.point,next.point);
  const record={district:x.district,municipalOriginalID:x.id,originalDigest:r.originalDigest,currentCandidateDigest:r.unsignedCandidateDigest,originalMunicipal:geometry(old),unsignedCurrentMunicipal:geometry(next),oldSourcePublicDoorRetainedAtSamePhysicalPoint:false,originalBlockKey:source.key,originalBlockRaw:source.raw,originalLotIDs:source.b.lots.map(l=>l.id),oldOriginalLots:source.b.lots.map(geometry),currentCandidateParts:[...parts.values()].map(b=>({key:b.key,raw:b.raw,lots:b.b.lots.map(geometry)})),currentOldBlockOtherOccupancy:otherCurrent.map(z=>({place:z.p.id,raw:z.raw})),restorationSourceCandidateFeasible:restoreFeasible,restorationRequiresExactFutureBlockInverseAndIndependentOwnerReview:true,noForeignCurrentCandidateLots:noForeign,originalRoomAndParcelIdentitiesPreservedByRawInverse:restoreFeasible,relocationLosses,
   grossM2ExpansionWouldRemove:relocationLosses.reduce((n,l)=>n+l.grossM2ExpansionRemoved,0),usableM2ExpansionWouldRemove:relocationLosses.reduce((n,l)=>n+l.usableM2ExpansionRemoved,0),
   originalDoorToOriginalCorner:oldPath,unsignedNewDoorToNewCorner:newPath,unsignedOldDoorCoordinateToNewDoor:oldToNew,oldToNewStraightLowerM:Math.hypot(old.point[0]-next.point[0],old.point[1]-next.point[1])/24,...nulls};
  rows.push(record);progress(record);
 }
 check(rows.length===28&&new Set(rows.map(r=>r.originalBlockKey)).size===28,'duplicate restored civic block dependencies');
 return {scope:'actual-unsigned-municipal-original-door-relocation-and-exact-raw-inverse-review-v1',sourcePin:parent.pin,pins,counts:{cases:rows.length,oldPhysicalPublicDoorChanged:rows.length,restoreFeasible:rows.filter(r=>r.restorationSourceCandidateFeasible).length,oldCornerBoth:rows.filter(r=>r.originalDoorToOriginalCorner.forward&&r.originalDoorToOriginalCorner.reverse).length,newCornerBoth:rows.filter(r=>r.unsignedNewDoorToNewCorner.forward&&r.unsignedNewDoorToNewCorner.reverse).length,oldToNewBoth:rows.filter(r=>r.unsignedOldDoorCoordinateToNewDoor.forward&&r.unsignedOldDoorCoordinateToNewDoor.reverse).length,affectedExpansionReferences:rows.reduce((n,r)=>n+r.relocationLosses.length,0),grossM2ExpansionWouldRemove:rows.reduce((n,r)=>n+r.grossM2ExpansionWouldRemove,0),usableM2ExpansionWouldRemove:rows.reduce((n,r)=>n+r.usableM2ExpansionWouldRemove,0)},rows,sourceOnly:true,...nulls};
}
