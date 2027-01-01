// Existing D original supplemental source adapter: current source map + D
// public source reference. Never consume a proposed campus, floor capacity,
// private room record, or unplaced alternative as an original building.
import {createHash} from 'node:crypto';
import {sunnyMallId,sunnyMallFloor} from '../../site/city2d-enterprise.js';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fail=m=>{throw Error(m)};
export function originalSunnyMallSourceProjection(plan){
 // Allowlist only public source geometry; never copy D floor/room/rights
 // candidates or downstream economic data into the A public directory.
 if(!plan||plan.id!==sunnyMallId||plan.sourceKind!=='supplemental-original-registry'||
   plan.classification?.key!=='multi-tenant-shopping-centre'||plan.classification?.source!=='original-sunny-mall-id'||plan.constructionEligible!==false||
   !Array.isArray(plan.sourceFootprintRectWorld)||plan.sourceFootprintRectWorld.length!==4||!plan.sourceFootprintRectWorld.every(Number.isFinite)||
   !Array.isArray(plan.originalMarkerWorld)||plan.originalMarkerWorld.length!==2||!plan.originalMarkerWorld.every(Number.isFinite)||!Number.isSafeInteger(plan.sourceTileKey))fail('Expected exact D original sunny mall source projection');
 return {id:plan.id,sourceKind:plan.sourceKind,classification:{key:plan.classification.key,source:plan.classification.source},sourceDistrictId:plan.sourceDistrictId,
   sourceTileKey:plan.sourceTileKey,sourceFootprintRectWorld:[...plan.sourceFootprintRectWorld],originalMarkerWorld:[...plan.originalMarkerWorld]};
}
export function adaptOriginalSunnyMallPublicSource({manifest,map,source,sourcePin,verifyOwnerSource}={}){
 if(!source||source.id!==sunnyMallId||typeof map?.at!=='function'||typeof verifyOwnerSource!=='function'||sourcePin?.mapRevision!==manifest?.sourceRevision||
   !/^[a-f0-9]{40}$/.test(sourcePin?.ownerCommit)||!sha(sourcePin?.archiveManifestDigest)||!sha(sourcePin?.districtArchiveDigest)||
   sourcePin?.districtId!==source.sourceDistrictId||source.sourceKind!=='supplemental-original-registry'||source.classification?.source!=='original-sunny-mall-id'||source.classification?.key!=='multi-tenant-shopping-centre'||
   verifyOwnerSource(structuredClone(source),{...sourcePin})!==true)fail('Unverified D original supplemental source');
 const marker=source.originalMarkerWorld,rect=source.sourceFootprintRectWorld;
 if(!Array.isArray(marker)||marker.length!==2||!marker.every(Number.isFinite)||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite))fail('Malformed original supplemental public source');
 const tile=map.at(...marker),lot=tile?.lots?.find(x=>x.plotId===source.id),door=tile?.stops?.[source.id];
 if(!tile||tile.key!==source.sourceTileKey||!lot||lot.use!=='retail'||!sunnyMallFloor(lot,1)||!door||!same(door.slice(0,2),marker)||
   !same([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],rect))fail('Original sunny mall footprint/door source mismatch');
 const locator=createCandidateBoundaryLocator(manifest),boundary=locator.checkRectangle({rectangle:rect,declaredDistricts:[source.sourceDistrictId]}),entrance=locator.locatePoint(marker);
 if(!boundary.strictContainmentVerified||entrance.status!=='unique-candidate-district'||entrance.districtId!==source.sourceDistrictId)fail('Original supplemental public district unknown');
 const common={id:source.id,category:'retail',districtIds:[source.sourceDistrictId],districtCoverage:'mapped-district'};
 const records=[
   {...common,kind:'building',geometry:{type:'Rectangle',frame:'world-units',coordinates:[...rect]},evidenceStatus:'source-map-geometry'},
   {...common,kind:'public-entrance',geometry:{type:'Point',frame:'world-units',coordinates:[...marker]},evidenceStatus:'source-map-marker'}
 ];
 const catalogue={owner:'D-original-supplemental',scope:'original-owner-supplemental-public-map-source-only',sourceCommit:sourcePin.ownerCommit,sourceRevision:sourcePin.mapRevision,records};
 // Reuse the original registry normalizer and semantic digest; do not mint
 // an alternate stable ID or parallel public-record schema.
 const registry=createPublicMapRegistry({manifest,catalogues:[catalogue],verifyCatalogue:c=>c===catalogue});
 const publicRecords=records.map(r=>registry.readObject({...registry.pin(),kind:r.kind,id:r.id}));
 const receipt={scope:'verified-D-original-supplemental-public-source-only',sourcePin:{...sourcePin},source,sourceGeometryDigest:hash({rect,marker,tileKey:tile.key}),
   publicRecords:publicRecords.map(({id,kind,recordDigest})=>({id,kind,recordDigest})),actualLandRights:null,actualCapacity:null,formalWriteAuthorized:false,activationEligible:false};
 return {catalogue,records:publicRecords,receipt:{...receipt,receiptDigest:hash(receipt)}};
}
