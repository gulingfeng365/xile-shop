// Additional nationwide same-source public door samples. Select distinct
// existing A registry records, not a new map, and do not reuse B31 old doors.
import {createHash} from 'node:crypto';
import {width} from '../../site/city2d-region.js';
import {layout,localFootwaySpan} from '../../site/city2d-streets.js';
import {originalFootwayWorldPoint,originalFootwayLocalPoint,originalNativeRoadSide,originalClearSameSide} from './xl-map-02-b-original-footway-run.mjs';
import {reviewOriginalNativeFootwayRunContinuity,verifyOriginalNativeFootwayContinuityReceipt} from './xl-map-02-b-native-footway-continuity.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),modes=['near','distant','vertical'],axes=['horizontal','vertical'];
const auth={sourceOnly:true,candidateOnly:true,formalArrival:false,actualRoadClearance:null,actualAccessPermission:null,actualLandRights:null,actualTravelTime:null,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false};
const exact=(r,k)=>{if(!r)return false;const {[k]:d,...v}=r;return hash(v)===d;};
export function createAdditionalOriginalFootwaySurvey(world,{reviewer,index,registry,registryPin,readCurrentPins,readOldPoint,maxSourceRefs=16,maxAttempts=8}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||!reviewer?.sourcePin||typeof readCurrentPins!=='function'||typeof readOldPoint!=='function'||!Number.isSafeInteger(maxSourceRefs)||maxSourceRefs<2||maxSourceRefs>32||!Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>16)throw Error('exact A and original source plus bounded sampling required');
 const sourcePin=reviewer.sourcePin,shards=new Map(index.shards.map(s=>[s.districtId,s.digest])),pin=id=>({...sourcePin,shardDigest:shards.get(id)}),fresh=id=>{try{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&p.shardDigests[id]===shards.get(id);}catch{return false;}};
 function old(id){const rows=modes.map(m=>readOldPoint(m,id));if(rows.some(r=>!r||r.districtId!==id||!eq(r.sourcePin,pin(id))||!exact(r,'districtReviewDigest')))throw Error('old original selected door source mismatch: '+id);
  return {oldSourceDigests:rows.map(r=>r.districtReviewDigest),oldDoorIds:[...new Set(rows.flatMap(r=>r.queries.map(v=>v.query.id)))].sort(),oldRepresentativeTileKeys:[...new Set(rows.map(r=>r.tileKey).filter(Number.isSafeInteger))].sort((a,b)=>a-b)};
 }
 function directory(id,exclude){let all=[],d=null;for(let offset=0;;){const p=registry.readDistrict({...registryPin,districtId:id,kind:'public-entrance',offset,limit:100,...(d?{expectedDistrictDigest:d}:{})});if(!p||p.offset!==offset||p.registryDigest!==registryPin.registryDigest||p.districtId!==id||d&&d!==p.districtDigest)throw Error('original district source registry page unavailable: '+id);d=p.districtDigest;all.push(...p.records);if(p.nextOffset===null){if(all.length!==p.total)throw Error('incomplete original public entrance refs');break;}offset=p.nextOffset;}
  if(new Set(all.map(r=>r.id)).size!==all.length)throw Error('duplicate original public entrance');
  const available=all.filter(r=>r.status==='source-record'&&!exclude.includes(r.id));
  // Deterministic hash order over existing public records prevents choosing
  // only the same nearest old block. At most maxSourceRefs actual records.
  const selected=available.map(r=>({kind:r.kind,id:r.id,expectedRecordDigest:r.recordDigest,rank:hash([id,r.id,'B38-additional-source-v1'])})).sort((a,b)=>a.rank.localeCompare(b.rank)).slice(0,maxSourceRefs).map(({rank,...r})=>r);
  return {districtDigest:d,sourceRefCount:all.length,sourceEligibleRefCount:available.length,oldExcludedRefCount:all.filter(r=>exclude.includes(r.id)).length,unresolvedOriginalRefs:all.filter(r=>r.status!=='source-record').length,selected};
 }
 function sample(id,{readCheckpoint,onDistrict}={}){
  if(!shards.has(id)||!fresh(id))throw Error('current source shard unavailable: '+id);
  const prior=old(id),d=directory(id,prior.oldDoorIds),base={scope:'additional-original-public-door-footway-district-v1',samplingPolicy:'distinct-original-door-two-axis-v1',districtId:id,sourcePin:pin(id),...prior,...d,maxSourceRefs,maxAttempts};
  const checkpoint=readCheckpoint?.(id);if(checkpoint){
   if(!exact(checkpoint,'districtReviewDigest')||Object.entries(base).some(([k,v])=>!eq(v,checkpoint[k]))||!Array.isArray(checkpoint.results)||checkpoint.results.length!==2)throw Error('stale additional original checkpoint: '+id);
   const used=new Set();for(const [i,v] of checkpoint.results.entries()){if(v.axis!==axes[i]||!Array.isArray(v.attempts)||v.attempts.length>maxAttempts)throw Error('invalid original additional axis checkpoint');const s=v.selected;if(!s){if(v.status!=='bounded-additional-original-source-unknown')throw Error('invalid unknown additional checkpoint');continue;}
    const a=v.attempts.find(a=>a.query?.requestDigest===s.queryDigest),q=a?.query,p=a?.point,r=a?.continuity;if(!a||!q||!p||!r||q.id!==s.id||q.districtId!==id||q.axis!==v.axis||q.tileKey!==s.tileKey||q.side!==s.side||!eq(q.run,s.run)||!d.selected.some(x=>x.id===s.id)||used.has(s.id)||prior.oldDoorIds.includes(s.id)||s.pointProofDigest!==p.proofDigest||s.continuityDigest!==r.reviewDigest||s.status!==a.status||s.status!==v.status||!reviewer.verifyProofReceipt(q,p)||s.pointDistanceMetres!==p.distanceMetres||s.originalRepresentativeTile!==prior.oldRepresentativeTileKeys.includes(q.tileKey))throw Error('additional original selected checkpoint proof mismatch');
    const proven=verifyOriginalNativeFootwayContinuityReceipt(world,{reviewer,query:q,pointProof:p,receipt:r});if(proven!==(s.status==='static-original-additional-native-run-observed')||s.continuityDistanceMetres!==(proven?r.nativeRunPathDistanceMetres:null))throw Error('additional original native checkpoint proof mismatch');used.add(s.id);
   }return checkpoint;
  }
  const objects=typeof registry.readObjects==='function'?registry.readObjects({...registryPin,references:d.selected}):d.selected.map(r=>registry.readObject({...registryPin,...r}));
  if(!objects||objects.length!==d.selected.length)throw Error('original public object source batch unavailable: '+id);
  const observations=[],candidateRuns=[];
  for(const [i,r] of objects.entries()){
   const ref=d.selected[i],point=r?.geometry?.coordinates,tile=Array.isArray(point)?world.at(...point):null;
   const originalLot=tile?.lots?.find(l=>l.plotId===r?.id&&l.use&&!l.site),marker=originalLot?tile.stops?.[r.id]?.slice(0,2):null;
   const row={id:ref.id,recordDigest:ref.expectedRecordDigest,sourceTileKey:tile?.key??null,sourcePoint:Array.isArray(point)&&point.length===2?point:null,originalRepresentativeTile:!!tile&&prior.oldRepresentativeTileKeys.includes(tile.key),status:'original-public-entrance-source-lot-or-marker-unverified',candidateRunCount:0};
   if(r?.recordDigest!==ref.expectedRecordDigest||r.status!=='source-record'||!r.districtIds.includes(id)||!originalLot||!eq(marker,point)){observations.push(row);continue;}
   row.status='original-source-lot-marker-exact';
   for(const axis of axes){const side=originalNativeRoadSide(tile,axis,point),along=originalFootwayLocalPoint(tile,axis,point)[0],limit=axis==='horizontal'?width:layout(tile).end,runs=[];
    if(!side)continue;for(let a=0;a+24<=limit;a+=24){const p=a+12,span=localFootwaySpan(tile,axis,p,side);if(!span||span[1]-span[0]<16)continue;const target=originalFootwayWorldPoint(tile,axis,p,(span[0]+span[1])/2),distance=dist(point,target);if(distance>160||!originalClearSameSide(world,tile,axis,side,id,target))continue;runs.push({id:ref.id,districtId:id,tileKey:tile.key,axis,side,run:[a,a+24],distance,originalRepresentativeTile:row.originalRepresentativeTile});}
    runs.sort((a,b)=>a.distance-b.distance||a.run[0]-b.run[0]);candidateRuns.push(...runs.slice(0,2));row.candidateRunCount+=runs.length;
   }observations.push(row);
  }
  const results=[],usedDoors=new Set(),usedTiles=new Set();
  for(const axis of axes){const available=candidateRuns.filter(c=>c.axis===axis&&!usedDoors.has(c.id)).sort((a,b)=>Number(a.originalRepresentativeTile)-Number(b.originalRepresentativeTile)||Number(usedTiles.has(a.tileKey))-Number(usedTiles.has(b.tileKey))||a.distance-b.distance||a.id.localeCompare(b.id)||a.run[0]-b.run[0]);
   const attempts=[],seen=new Set();let chosen=null,pointOnly=null;for(const x of available){if(attempts.length>=maxAttempts)break;const key=x.id+'\0'+x.run[0];if(seen.has(key))continue;seen.add(key);const {distance,originalRepresentativeTile,...request}=x,q=reviewer.query(request);if(!q){attempts.push({request,status:'original-query-unverified'});continue;}
    const p=reviewer.prove(q);if(!reviewer.verifyProofReceipt(q,p)){attempts.push({request,query:q,point:p,status:'original-point-unverified'});continue;}
    const r=reviewOriginalNativeFootwayRunContinuity(world,{reviewer,query:q,pointProof:p}),runVerified=verifyOriginalNativeFootwayContinuityReceipt(world,{reviewer,query:q,pointProof:p,receipt:r}),o={request,query:q,point:p,continuity:r,status:runVerified?'static-original-additional-native-run-observed':'static-original-additional-point-only'};attempts.push(o);
    if(runVerified){chosen=o;break;}pointOnly??=o;
   }chosen??=pointOnly;if(chosen){usedDoors.add(chosen.query.id);usedTiles.add(chosen.query.tileKey);}
   results.push({axis,sourceCandidateRunCount:available.length,attempts,selected:chosen?{id:chosen.query.id,tileKey:chosen.query.tileKey,side:chosen.query.side,run:chosen.query.run,queryDigest:chosen.query.requestDigest,pointProofDigest:chosen.point.proofDigest,continuityDigest:chosen.continuity.reviewDigest,pointDistanceMetres:chosen.point.distanceMetres,continuityDistanceMetres:chosen.status==='static-original-additional-native-run-observed'?chosen.continuity.nativeRunPathDistanceMetres:null,originalRepresentativeTile:prior.oldRepresentativeTileKeys.includes(chosen.query.tileKey),status:chosen.status}:null,status:chosen?.status??'bounded-additional-original-source-unknown',reason:chosen?(chosen.status==='static-original-additional-point-only'?chosen.continuity.reason:null):d.sourceEligibleRefCount<=usedDoors.size?'no-additional-distinct-original-A-public-door-after-other-axis':available.length?'bounded-original-point-or-run-search-unverified':'no-additional-native-run-in-bounded-original-public-door-sample'});
  }
  if(!fresh(id))throw Error('source shard changed while reviewing');
  const result={...base,observations,results,distinctSelectedDoorCount:usedDoors.size,distinctSelectedTileCount:usedTiles.size,...auth};const final={...result,districtReviewDigest:hash(result)};onDistrict?.(final);return final;
 }
 return Object.freeze({sample,sourcePin});
}
export function compactAdditionalOriginalFootwayDistrict(r){
 if(!exact(r,'districtReviewDigest')||r.results.length!==2)throw Error('original additional district receipt required');
 return {districtId:r.districtId,sourcePin:r.sourcePin,districtDigest:r.districtDigest,sourceRefCount:r.sourceRefCount,sourceEligibleRefCount:r.sourceEligibleRefCount,oldExcludedRefCount:r.oldExcludedRefCount,unresolvedOriginalRefs:r.unresolvedOriginalRefs,sampledSourceRefCount:r.selected.length,exactSourceLotMarkerCount:r.observations.filter(s=>s.status==='original-source-lot-marker-exact').length,distinctSelectedDoorCount:r.distinctSelectedDoorCount,distinctSelectedTileCount:r.distinctSelectedTileCount,axes:r.results.map(v=>({axis:v.axis,sourceCandidateRunCount:v.sourceCandidateRunCount,attemptCount:v.attempts.length,status:v.status,reason:v.reason,selected:v.selected})),districtReviewDigest:r.districtReviewDigest,...auth};
}
export function compactAdditionalOriginalFootwayNationalSummary(report){
 if(report?.scope!=='additional-original-public-door-footway-national-observation-v1'||report.districtCount!==296||report.rows?.length!==296||new Set(report.rows.map(r=>r.districtId)).size!==296)throw Error('complete national additional evidence required');
 const districtColumns=['districtId','districtDigest','sourceRefCount','sourceEligibleRefCount','oldExcludedRefCount','unresolvedOriginalRefs','sampledSourceRefCount','exactSourceLotMarkerCount','distinctSelectedDoorCount','distinctSelectedTileCount','districtReviewDigest'],axisColumns=['axis','sourceCandidateRunCount','attemptCount','status','reason'],selectedColumns=['id','tileKey','side','run','queryDigest','pointProofDigest','continuityDigest','pointDistanceMetres','continuityDistanceMetres','originalRepresentativeTile','status'];
 const {rows,...top}=report;
 return {...top,scope:'additional-original-public-door-footway-national-durable-summary-v1',sourceSummaryDigest:hash(report),districtColumns,axisColumns,selectedColumns,districtRowColumns:['shardDigest',...districtColumns,'axes'],axisRowColumns:[...axisColumns,'selected'],districts:rows.map(r=>[r.sourcePin.shardDigest,...districtColumns.map(k=>r[k]),r.axes.map(a=>[...axisColumns.map(k=>a[k]),a.selected?selectedColumns.map(k=>a.selected[k]):null])])};
}
