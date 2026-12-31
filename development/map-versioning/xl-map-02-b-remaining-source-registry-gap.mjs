// B42 complementary original source coverage. B41 original 166 remain
// historical. Remaining 67 mounted infill and 63 capital neighborhoods
// retain different source scopes and no authority from missing registry.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {capitals} from '../../site/city2d-cities.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {width,originY,region,simulate} from '../../site/city2d-region.js';
import {blockKey,pixelsPerKm} from '../../site/city2d-grid.js';
import {reviewMountedOriginalInfillFrames} from './xl-map-02-b-infill-source-registry-gap.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),district=p=>districtAtKm([p[0]/pixelsPerKm,p[1]/pixelsPerKm]),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),uses=new Set(['retail','healthcare','education','civic','office']);
const auth={sourceOnly:true,candidateOnly:true,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false,publicationApproved:false,actualLandRights:null,actualServiceOperation:null,actualDoorAccessPermission:null,actualRoadClearance:null,actualResidentialAddress:null};
const infill=new Map(districtInfillSites.map(s=>[s.district,s])),capital=new Map(capitals.map(c=>[district([c.i*width+300,originY(c.j)+200]),c]));
function reviewCapitalFrames(world,{id,spec,registry,registryPin,locator,originalCore}){
 const frames=[],records=[],seen=new Set();
 if(!spec||!eq(spec,capital.get(id)))return {frames,records};
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const i=spec.i+dx,j=spec.j+dy,key=blockKey(i,j),center=[i*width+width/2,originY(j)+220],tile=world.at(...center),frame={offset:[dx,dy],i,j,expectedTileKey:key,observedTileKey:tile?.key??null,status:'original-capital-neighbor-source-unverified',residentialOriginalLotCount:0,otherUseOrPrivateLotCount:0,publicUseLotCount:0,unverifiedPublicLotCount:0,emptyLotCount:0};
  if(district(center)!==id){frame.status='original-frame-center-outside-district';frames.push(frame);continue;}
  const core=tile?.key!==key?originalCore.at(...center):null,alias=!!core&&core.key===tile?.key&&core.x===tile.x&&core.y===tile.y&&core.dy===tile.dy&&tile.x===i*width&&tile.y===originY(j);
  if((tile?.key!==key&&!alias)||tile.districtSettlement||!Array.isArray(tile.lots)){frame.status='original-capital-frame-source-mismatch';frames.push(frame);continue;}
  frame.status=alias?'actual-original-capital-legacy-core-alias-frame-observed':'actual-original-capital-neighbor-frame-observed';
  for(const lot of tile.lots){if(!lot.use){frame.emptyLotCount++;continue;}if(lot.use==='residential'){frame.residentialOriginalLotCount++;continue;}if(!uses.has(lot.use)||lot.site){frame.otherUseOrPrivateLotCount++;continue;}
   frame.publicUseLotCount++;const id0=lot.plotId,stop=tile.stops?.[id0],p=stop?.slice(0,2),rect=[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint];
   if(typeof id0!=='string'||!pt(p)||!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0||district(p)!==id||world.at(...p)?.key!==tile.key||!locator.checkRectangle({rectangle:rect,declaredDistricts:[id]}).strictContainmentVerified||seen.has(id0)){frame.unverifiedPublicLotCount++;continue;}seen.add(id0);
   const a=registry.readObject({...registryPin,id:id0,kind:'building'}),e=registry.readObject({...registryPin,id:id0,kind:'public-entrance'}),inspect=registry.inspectId({...registryPin,id:id0}),exactPair=a?.status==='source-record'&&e?.status==='source-record'&&a.districtIds.includes(id)&&e.districtIds.includes(id)&&eq(a.geometry.coordinates,rect)&&eq(e.geometry.coordinates,p);
   const status=exactPair?'original-public-source-pair-already-A-pinned':!a&&!e&&!inspect?'original-capital-public-use-pair-absent-A-owner-review-required':!a||!e?'partial-existing-A-source-kind-owner-review-required':'existing-A-pair-geometry-or-district-conflict-review-required';
   const geometry={id:id0,districtId:id,sourceUse:lot.use,sourceFrame:{i,j,tileKey:tile.key,x:tile.x,y:tile.y,offset:[dx,dy],...(alias?{canonicalBlockKey:key,originalCoreLegacyKey:true}:{})},sourceCapitalIndex:spec.city,originalFootprint:rect,originalMarker:p,originalFacing:lot.facing,originalCollisionRect:stop[4]??null};
   records.push({...geometry,originalGeometryDigest:hash(geometry),status,existingA:{buildingRecordDigest:a?.recordDigest??null,entranceRecordDigest:e?.recordDigest??null,knownKinds:inspect?.kinds??[]},originalMapOnlyBuilding:null,...auth});
  }frames.push(frame);
 }
 return {frames,records};
}
export function createRemainingOriginalRegistryGapReview(world,{index,registry,registryPin,locator,readCurrentPins}={}){
 const b41=JSON.parse(readFileSync(new URL('./xl-map-02-b-infill-source-registry-gap-summary.json',import.meta.url))),table=new Map(b41.districts.map(row=>[row[1],Object.fromEntries(b41.districtRowColumns.map((k,i)=>[k,row[i]]))])),shards=new Map(index?.shards?.map(s=>[s.districtId,s.digest])??[]),sourcePin={sourceRevision:index?.pin?.sourceRevision,manifestDigest:index?.pin?.manifestDigest,registryDigest:registryPin?.registryDigest};
 if(shards.size!==296||table.size!==296||infill.size!==233||capital.size!==63||!eq(b41.sourcePin,sourcePin)||!registry?.summary(registryPin)||typeof locator?.checkRectangle!=='function'||typeof readCurrentPins!=='function')throw Error('exact original national A32 and B41 source scope pins required');
 const originalCore=region(simulate(0));
 const fresh=id=>{try{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&p.shardDigests?.[id]===shards.get(id);}catch{return false;}};
 function review(id){if(!fresh(id))throw Error('current original source shard unavailable: '+id);const prior=table.get(id),base={scope:'remaining-original-source-registry-gap-district-v1',districtId:id,sourcePin:{...sourcePin,shardDigest:shards.get(id)},originalB41SummaryDigest:b41.sourceSummaryDigest,originalB41DistrictReviewDigest:prior?.districtReviewDigest??null};
  const finish=r=>({...r,districtReviewDigest:hash(r)});
  if(prior?.scopeTarget)return finish({...base,sourceType:'B41-original-infill-already-reviewed',status:'prior-B41-scope-preserved-not-rescanned',frames:[],records:[],...auth});
  const inf=infill.get(id),cap=capital.get(id);let sourceType,frames,records;
  if(inf){sourceType='remaining-original-mounted-infill';({frames,records}=reviewMountedOriginalInfillFrames(world,{districtId:id,spec:inf,registry,registryPin,locator}));}
  else if(cap){sourceType='original-capital-neighborhood-not-infill';({frames,records}=reviewCapitalFrames(world,{id,spec:cap,registry,registryPin,locator,originalCore}));}
  else return finish({...base,sourceType:'original-scope-unverified',status:'no-original-capital-or-infill-source-spec',frames:[],records:[],...auth});
  if(!fresh(id))throw Error('original source pin changed during review');
  return finish({...base,sourceType,status:'bounded-original-source-coverage-observed',frames,records,...auth});
 }
 return {review};
}
export function compactRemainingOriginalSourceGapSummary(result){
 if(result?.scope!=='national-remaining-original-public-source-registry-gap-read-only-v1'||result.districtCount!==296||result.priorB41ExcludedDistrictCount!==166||result.remainingReviewedDistrictCount!==130||result.rows?.length!==296||new Set(result.rows.map(r=>r.districtId)).size!==296)throw Error('complete national complementary source index required');
 const columns=['districtId','sourceType','status','originalB41DistrictReviewDigest','frameCount','frameStatuses','residentialMapOnlyLotCount','residentialUnadmittedLotCount','residentialOriginalLotCount','publicUseLotCount','unverifiedPublicLotCount','otherUseOrPrivateLotCount','recordStatuses','districtReviewDigest'];const {rows,...head}=result;
 return {...head,scope:'national-remaining-original-public-source-registry-gap-aggregate-v1',sourceSummaryDigest:hash(result),districtRowColumns:['shardDigest',...columns],districts:rows.map(r=>[r.sourcePin.shardDigest,...columns.map(k=>r[k])])};
}
export function remainingOriginalSourceGapCatalogueAggregate(catalogue){
 if(catalogue?.scope!=='remaining-original-public-use-source-pairs-absent-A32-owner-review-required'||catalogue.missingPairCount!==1799||catalogue.records?.length!==1799||new Set(catalogue.records.map(r=>r.id)).size!==1799||catalogue.publicationApproved!==false||catalogue.formalWriteAuthorized!==false||catalogue.records.some(r=>!r.status.endsWith('absent-A-owner-review-required')||r.publicationApproved!==false||r.existingA.buildingRecordDigest!==null||r.existingA.entranceRecordDigest!==null||r.existingA.knownKinds.length))throw Error('complete complementary source gap catalogue required');
 return {scope:'remaining-original-public-use-source-pairs-aggregate-only-v1',sourcePin:catalogue.sourcePin,sourceCatalogueDigest:hash(catalogue),recordSetDigest:hash(catalogue.records),missingPairCount:catalogue.missingPairCount,sourceCohorts:{remainingMountedInfill:catalogue.records.filter(r=>r.sourceSettlementId).length,capitalNeighborhood:catalogue.records.filter(r=>Number.isSafeInteger(r.sourceCapitalIndex)).length},...auth};
}
