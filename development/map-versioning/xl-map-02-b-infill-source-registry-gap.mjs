// Original R850 district-infill source coverage review. Inspect the mounted
// original source 3x3, not an invented settlement or newly generated route.
// Missing A records are owner-review candidates only; do not publish them.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {width,originY} from '../../site/city2d-region.js';
import {blockKey,pixelsPerKm} from '../../site/city2d-grid.js';
import {compactAdditionalOriginalFootwayDistrict} from './xl-map-02-b-multidoor-footway-survey.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),load=n=>JSON.parse(readFileSync(new URL('./xl-map-02-b-multidoor-footway-survey-'+n+'.json',import.meta.url))),district=p=>districtAtKm([p[0]/pixelsPerKm,p[1]/pixelsPerKm]),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),publicUses=new Set(['retail','healthcare','education','civic','office']);
const auth={sourceOnly:true,candidateOnly:true,originalMapOnlyBuilding:true,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false,publicationApproved:false,actualLandRights:null,actualServiceOperation:null,actualDoorAccessPermission:null,actualRoadClearance:null,actualResidentialAddress:null};
const specs=new Map(districtInfillSites.map(s=>[s.district,s]));
export function reviewMountedOriginalInfillFrames(world,{districtId:id,spec,registry,registryPin,locator}={}){
 if(!spec||!eq(specs.get(id),spec)||!registry?.summary(registryPin)||typeof locator?.checkRectangle!=='function')throw Error('exact original mounted settlement source required');
  const frames=[],records=[],seen=new Set();
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const i=spec.i+dx,j=spec.j+dy,key=blockKey(i,j),center=[i*width+width/2,originY(j)+220],tile=world.at(...center),frame={offset:[dx,dy],i,j,expectedTileKey:key,observedTileKey:tile?.key??null,status:'observed-original-mount-unverified',residentialMapOnlyLotCount:0,residentialUnadmittedLotCount:0,otherUseOrPrivateLotCount:0,publicUseLotCount:0,unverifiedPublicLotCount:0,emptyLotCount:0};
   if(district(center)!==id){frame.status='original-frame-center-outside-district';frames.push(frame);continue;}
   if(tile?.key!==key||tile.districtSettlement?.id!==spec.source||tile.districtSettlement?.district!==id||tile.districtSettlement?.rightsAssigned!==false){frame.status='original-district-settlement-not-mounted-in-source';frames.push(frame);continue;}
   frame.status='actual-original-map-only-settlement-frame-observed';
   for(const lot of tile.lots??[]){
    if(!lot.use){frame.emptyLotCount++;continue;}if(lot.use==='residential'){frame.residentialMapOnlyLotCount++;if(lot.units===0)frame.residentialUnadmittedLotCount++;continue;}if(!publicUses.has(lot.use)||lot.site||lot.districtSettlement!==spec.source){frame.otherUseOrPrivateLotCount++;continue;}
    frame.publicUseLotCount++;const id0=lot.plotId,stop=tile.stops?.[id0],p=stop?.slice(0,2),rect=[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint];
    if(typeof id0!=='string'||!pt(p)||!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0||district(p)!==id||world.at(...p)?.key!==tile.key||!locator.checkRectangle({rectangle:rect,declaredDistricts:[id]}).strictContainmentVerified){
     frame.unverifiedPublicLotCount++;continue;
    }
    if(seen.has(id0)){frame.unverifiedPublicLotCount++;continue;}seen.add(id0);
    const a=registry.readObject({...registryPin,id:id0,kind:'building'}),e=registry.readObject({...registryPin,id:id0,kind:'public-entrance'}),inspect=registry.inspectId({...registryPin,id:id0}),exactPair=a?.status==='source-record'&&e?.status==='source-record'&&a.districtIds.includes(id)&&e.districtIds.includes(id)&&eq(a.geometry.coordinates,rect)&&eq(e.geometry.coordinates,p);
    const status=exactPair?'original-public-source-pair-already-A-pinned':!a&&!e&&!inspect?'original-map-only-public-use-pair-absent-A-owner-review-required':!a||!e?'partial-existing-A-source-kind-owner-review-required':'existing-A-pair-geometry-or-district-conflict-review-required';
    const geometry={id:id0,districtId:id,sourceUse:lot.use,sourceFrame:{i,j,tileKey:key,x:tile.x,y:tile.y,offset:[dx,dy]},sourceSettlementId:spec.source,originalFootprint:rect,originalMarker:p,originalFacing:lot.facing,originalCollisionRect:stop[4]??null,sourceMapRightsAssigned:false};
    records.push({...geometry,originalGeometryDigest:hash(geometry),status,existingA:{buildingRecordDigest:a?.recordDigest??null,entranceRecordDigest:e?.recordDigest??null,knownKinds:inspect?.kinds??[]},...auth});
   }frames.push(frame);
  }
 return {frames,records};
}
export function createOriginalInfillRegistryGapReview(world,{index,registry,registryPin,locator,readCurrentPins,readAdditionalEvidence}={}){
 const header=load('summary'),table=new Map([1,2].flatMap(n=>load('districts-'+n)).map(row=>[row[1],Object.fromEntries(header.districtRowColumns.map((k,i)=>[k,row[i]]))])),shards=new Map(index?.shards?.map(s=>[s.districtId,s.digest])??[]);
 const ownerPin={sourceRevision:index?.pin?.sourceRevision,manifestDigest:index?.pin?.manifestDigest,registryDigest:registryPin?.registryDigest};
 if(shards.size!==296||table.size!==296||!eq(header.sourcePin,ownerPin)||!registry?.summary(registryPin)||typeof locator?.checkRectangle!=='function'||typeof readCurrentPins!=='function'||typeof readAdditionalEvidence!=='function')throw Error('exact original A32 registry and B38 national source evidence required');
 const pin=id=>({...ownerPin,shardDigest:shards.get(id)}),fresh=id=>{try{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&p.shardDigests?.[id]===shards.get(id);}catch{return false;}};
 function targetRow(id){const d=table.get(id),vertical=d?.axes?.find(a=>a[0]==='vertical');return vertical?.[3]==='bounded-additional-original-source-unknown'&&vertical[4]==='no-additional-distinct-original-A-public-door-after-other-axis'?d:null;}
 function review(id){
  if(!fresh(id))throw Error('current original source shard unavailable: '+id);
  const d=targetRow(id),base={scope:'original-district-infill-public-source-registry-gap-review-v1',districtId:id,sourcePin:pin(id),originalB38SummaryDigest:header.sourceSummaryDigest,originalB38DistrictReviewDigest:table.get(id)?.districtReviewDigest??null};
  const finish=r=>({...r,districtReviewDigest:hash(r)});
  if(!d)return finish({...base,scopeTarget:false,status:'not-B38-distinct-door-exhausted-no-additional-review',frames:[],records:[],...auth});
  const original=readAdditionalEvidence(id),compact=compactAdditionalOriginalFootwayDistrict(original);
  if(!eq(compact.sourcePin,pin(id))||compact.districtReviewDigest!==d.districtReviewDigest||compact.sourceEligibleRefCount!==1||compact.axes.find(a=>a.axis==='vertical')?.reason!=='no-additional-distinct-original-A-public-door-after-other-axis')throw Error('original B38 district source receipt mismatch');
  const spec=specs.get(id);if(!spec)return finish({...base,scopeTarget:true,status:'no-original-infill-source-spec-unverified',frames:[],records:[],...auth});
  const {frames,records}=reviewMountedOriginalInfillFrames(world,{districtId:id,spec,registry,registryPin,locator});
  if(!fresh(id))throw Error('original source shard changed during coverage review');
  return finish({...base,scopeTarget:true,status:'original-map-only-public-source-coverage-observed',sourceSpec:{source:spec.source,i:spec.i,j:spec.j,sourcePointKm:spec.point},originalB38RegisteredAdditionalDoorExhaustion:true,frames,records,...auth});
 }
 return {review,targetDistricts:()=>[...shards.keys()].filter(targetRow)};
}

export function compactOriginalInfillRegistryGapSummary(result){
 if(result?.scope!=='national-original-public-infill-source-registry-gap-read-only-v1'||result.districtCount!==296||result.targetDistrictCount!==166||result.rows?.length!==296||new Set(result.rows.map(r=>r.districtId)).size!==296)throw Error('complete national original infill index required');
 const columns=['districtId','scopeTarget','status','originalB38DistrictReviewDigest','frameCount','observedMountCount','residentialMapOnlyLotCount','residentialUnadmittedLotCount','publicUseLotCount','unverifiedPublicLotCount','otherUseOrPrivateLotCount','recordStatuses','districtReviewDigest'];
 const {rows,...top}=result;return {...top,scope:'national-original-public-infill-source-registry-gap-durable-v1',sourceSummaryDigest:hash(result),districtRowColumns:['shardDigest',...columns],districts:rows.map(r=>[r.sourcePin.shardDigest,...columns.map(k=>r[k])])};
}
export function compactOriginalInfillMissingSourceCatalogue(report){
 if(report?.scope!=='original-mounted-map-only-public-use-source-pairs-absent-A32-owner-review-required'||report.missingPairCount!==1328||report.records?.length!==1328||new Set(report.records.map(r=>r.id)).size!==1328||report.publicationApproved!==false||report.formalWriteAuthorized!==false)throw Error('complete original source missing-pair review required');
 const columns=['id','districtId','sourceUse','sourceFrame','sourceSettlementId','originalFootprint','originalMarker','originalFacing','originalCollisionRect','sourceMapRightsAssigned','originalGeometryDigest'];
 for(const r of report.records){if(r.status!=='original-map-only-public-use-pair-absent-A-owner-review-required'||r.existingA.buildingRecordDigest!==null||r.existingA.entranceRecordDigest!==null||r.existingA.knownKinds.length||r.sourceMapRightsAssigned!==false||r.publicationApproved!==false||!publicUses.has(r.sourceUse))throw Error('unexpected original source catalogue row');}
 const records=report.records.map(r=>columns.map(c=>r[c]));return {scope:'original-mounted-map-only-public-use-source-pairs-absent-A32-durable-v1',sourcePin:report.sourcePin,sourceCatalogueDigest:hash(report),sourcePairCount:report.records.length,columns,recordSetDigest:hash(records),records,...auth};
}
