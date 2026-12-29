// B25 finite original road/footway prefilter; separate from B24 complete owner
// candidate review (which also has shadow collisions, paths and line pins).
import {createHash} from 'node:crypto';
import {originalRoadGroundAt,rectilinearPhysicalGeometry} from './xl-map-02-b-physical-review.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pointIn=([x,y],[a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h;
const auth={candidateOnly:true,formalWriteAuthorized:false,activationEligible:false,actualRights:null,fullRoadClearanceVerified:false,vehicleClearanceVerified:false,completeWalkVerified:false};
export function screenOriginalComponentRoadGround(world,{originalRect,originalMarker,components,maxSamples=20000,recordSamples=false}={}){
 const g=rectilinearPhysicalGeometry(originalRect,originalMarker,components);
 if(!g||!Number.isSafeInteger(maxSamples)||maxSamples<1||maxSamples>20000)return {status:'candidate-components-or-marker-invalid',reason:'component-union-original-retention-or-marker-unverified',...auth};
 let tested=0,unknown=0,road=0,water=0,footway=0,limited=false;const samples=[],tileKeys=new Set(),witnesses={};
 const witness=(name,p,tileKey,piece)=>{if(!witnesses[name])witnesses[name]={point:p,tileKey,addedPiece:piece}};
 outer:for(const piece of g.added){
  const [x,y,w,h]=piece,nx=Math.ceil(w/6),ny=Math.ceil(h/6);
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
   const p=[x+w*i/nx,y+h*j/ny];if(pointIn(p,originalRect))continue;
   if(tested+unknown>=maxSamples){limited=true;break outer;}
   const t=world.at(...p);const v=t?.key!==undefined?originalRoadGroundAt(t,p):null;
   if(!v){unknown++;witness('unknown',p,t?.key??null,piece)}else{tested++;tileKeys.add(t.key);if(v.road){road++;witness('road',p,t.key,piece)}if(v.water){water++;witness('water',p,t.key,piece)}if(v.footway){footway++;witness('footway',p,t.key,piece)}}
   if(recordSamples)samples.push({point:p,tileKey:t?.key??null,addedPiece:piece,road:v?.road??null,water:v?.water??null,footway:v?.footway??null});
  }
 }
 const conflict=road+water+footway>0;
 return {scope:'finite-original-component-road-ground-screen-v1',status:conflict?'observed-original-road-ground-conflict':'no-conflict-in-bounded-ground-samples',reason:conflict?'original-road-footway-or-water-sample':limited||unknown?'original-ground-samples-incomplete':'full-route-rights-vehicle-unknown',componentCount:g.components.length,addedPieceCount:g.added.length,tested,unknown,road,water,footway,limited,sampledTileKeys:[...tileKeys],witnesses,...(recordSamples?{samples}:{}),...auth};
}
// Read only C public approval queue pages from exact metadata/digest and
// independently validate the original public building/entrance source.
export function createNationalComponentGroundScreen(world,{index,registry,registryPin,queueManifest,readCPage,expectedCManifestDigest,verifyCManifest}={}){
 const {manifestDigest,...manifestBody}=queueManifest??{};
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||!registry?.readObject||typeof readCPage!=='function'||typeof verifyCManifest!=='function'||!verifyCManifest(queueManifest)||manifestDigest!==expectedCManifestDigest||hash(manifestBody)!==manifestDigest||queueManifest.scope!=='public-deficient-candidate-approval-queue-v1'||queueManifest.sourcePins?.mapRevision!==index.pin?.sourceRevision||queueManifest.districts?.length!==296||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest)throw Error('exact C public queue, A registry and source pins required');
 const districts=new Map(index.shards.map(s=>[s.districtId,s.digest])),entries=new Map(queueManifest.districts.map(e=>[e.district,e]));
 if(districts.size!==296||entries.size!==296||[...districts.keys()].some(id=>!entries.has(id)))throw Error('exact national district coverage required');
 const revision={sourceRevision:index.pin.sourceRevision,manifestDigest:index.pin.manifestDigest,registryDigest:registryPin.registryDigest,cManifestDigest:manifestDigest,cSourcePins:queueManifest.sourcePins};
 function readDistrict(id){
  const e=entries.get(id);if(!e)return null;let offset=0,total=null;const rows=[];
  do{const p=readCPage(id,{manifestDigest,queueDigest:e.queueDigest,offset,limit:200});if(!p||p.district!==id||p.queueDigest!==e.queueDigest||p.offset!==offset||!Array.isArray(p.rows)||p.rows.length>200||p.total!==e.counts.publicCandidates||p.nextOffset!==null&&(p.nextOffset!==offset+p.rows.length||p.nextOffset<=offset))throw Error('C public queue page mismatch '+id);
   if(total!==null&&total!==p.total)throw Error('C public queue changed '+id);total=p.total;rows.push(...p.rows);offset=p.nextOffset;
  }while(offset!==null);
  if(rows.length!==total||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>r.district!==id||r.actualLandRights!==null||r.mayActivate!==false||r.formalWriteAuthorized!==false))throw Error('C public candidate evidence mismatch '+id);
  return {districtId:id,queueDigest:e.queueDigest,shardDigest:districts.get(id),sourceCounts:e.counts,rows};
 }
 function sourceFor(r){
  const b=registry.readObject({...registryPin,kind:'building',id:r.id}),e=registry.readObject({...registryPin,kind:'public-entrance',id:r.id});
  if(!b||!e||b.status!=='source-record'||e.status!=='source-record'||!b.claims.some(c=>c.owner==='C-residential')||!e.claims.some(c=>c.owner==='C-residential')||!eq(b.geometry.coordinates,r.originalRect)||!eq(e.geometry.coordinates,r.originalDoorPoint)||!b.districtIds.includes(r.district)||!e.districtIds.includes(r.district))return null;
  const t=world.at(...r.originalDoorPoint),lot=t?.lots?.find(l=>l.plotId===r.id);
  if(!lot||!eq(t.stops?.[r.id]?.slice(0,2),r.originalDoorPoint)||!eq([t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint],r.originalRect))return null;
  return {buildingRecordDigest:b.recordDigest,entranceRecordDigest:e.recordDigest,originalTileKey:t.key};
 }
 function reviewDistrict(d){
  if(!d||!entries.has(d.districtId)||d.queueDigest!==entries.get(d.districtId).queueDigest||d.shardDigest!==districts.get(d.districtId)||!eq(d.sourceCounts,entries.get(d.districtId).counts)||!eq(d,readDistrict(d.districtId)))throw Error('unverified exact district queue');
  const rows=[],history={};let chosenUnions=0,otherCandidates=0,sourceUnknown=0,invalidComponents=0,groundUnknown=0,observed=0,noObserved=0,crossTile=0,road=0,water=0,footway=0,selectedHistoricClear=0;
  for(const r of d.rows){
   for(const reason of r.reasons)history[reason.reason]=(history[reason.reason]??0)+1;
   if(r.strategy!=='required-space-rectilinear-union'){otherCandidates++;continue}
   chosenUnions++;if(!r.observedConflict)selectedHistoricClear++;
   const pin=sourceFor(r),start={id:r.id,sourceDistrictDigest:r.sourceDistrictDigest,componentDigest:hash([r.id,r.originalRect,r.originalDoorPoint,r.candidateComponents,r.mappingDigest]),historicalCObservedConflict:r.observedConflict,historicalCReasons:r.reasons.map(x=>x.reason)};
   if(!pin){sourceUnknown++;rows.push({...start,status:'original-public-source-unknown'});continue}
   const result=screenOriginalComponentRoadGround(world,{originalRect:r.originalRect,originalMarker:r.originalDoorPoint,components:r.candidateComponents});
   if(result.status==='candidate-components-or-marker-invalid')invalidComponents++;
   else {if(result.sampledTileKeys.some(k=>k!==pin.originalTileKey))crossTile++;if(result.unknown||result.limited)groundUnknown++;if(result.road)road++;if(result.water)water++;if(result.footway)footway++;if(result.status==='observed-original-road-ground-conflict')observed++;else noObserved++;}
   rows.push({...start,sourcePin:pin,...result});
  }
  const stats={allHistoricalCandidates:d.rows.length,chosenUnions,otherCandidates,sourceUnknown,invalidComponents,groundUnknown,observed,noObserved,crossTile,road,water,footway,selectedHistoricClear,history};
  const result={scope:'national-original-component-ground-district-v1',districtId:d.districtId,queueDigest:d.queueDigest,shardDigest:d.shardDigest,revision,stats,rows,...auth};
  return {...result,districtReviewDigest:hash(result)};
 }
 function validateCheckpoint(r){
  if(!r||!entries.has(r.districtId)||r.queueDigest!==entries.get(r.districtId).queueDigest||r.shardDigest!==districts.get(r.districtId)||!eq(r.revision,revision)||r.scope!=='national-original-component-ground-district-v1'||r.activationEligible!==false)return false;
  const {districtReviewDigest,...body}=r;return hash(body)===districtReviewDigest&&r.stats.allHistoricalCandidates===entries.get(r.districtId).counts.publicCandidates&&r.stats.chosenUnions===r.rows.length&&r.stats.chosenUnions+r.stats.otherCandidates===r.stats.allHistoricalCandidates;
 }
 function summarize(checkpoints){
  const map=new Map;for(const r of checkpoints){if(!validateCheckpoint(r)||map.has(r.districtId))throw Error('invalid or duplicate district checkpoint');map.set(r.districtId,r)}
  const rows=[...districts].map(([districtId,shardDigest])=>{const r=map.get(districtId);return {districtId,shardDigest,queueDigest:entries.get(districtId).queueDigest,status:r?'original-candidate-screen-observed':'not-yet-observed-unknown',historicalCandidateCount:entries.get(districtId).counts.publicCandidates,stats:r?.stats??null,districtReviewDigest:r?.districtReviewDigest??null}});
  const totals={},historyTotals={},sampleTotals={tested:0,unknown:0,road:0,water:0,footway:0,limitedCandidates:0};
  for(const r of map.values()){
   for(const [k,v] of Object.entries(r.stats))if(typeof v==='number')totals[k]=(totals[k]??0)+v;
   for(const [k,v] of Object.entries(r.stats.history))historyTotals[k]=(historyTotals[k]??0)+v;
   for(const v of r.rows){for(const k of ['tested','unknown','road','water','footway'])sampleTotals[k]+=v[k]??0;if(v.limited)sampleTotals.limitedCandidates++;}
  }
  return {scope:'national-original-component-ground-screen-summary-v1',revision,districtCount:rows.length,completedDistricts:map.size,unknownDistricts:rows.length-map.size,allHistoricalCandidates:rows.reduce((n,r)=>n+r.historicalCandidateCount,0),totals,historyTotals,sampleTotals,districts:rows,...auth};
 }
 return Object.freeze({revision,districtIds:[...districts.keys()],readDistrict,reviewDistrict,validateCheckpoint,summarize});
}

// Compact durable national projection: every district's exact original source
// and candidate checkpoint pin, historical reasons and overlap counts. The
// underlying per-candidate checkpoint can be regenerated from owner sources.
export function compactNationalGroundSummary(report){
 if(report?.scope!=='national-original-component-ground-screen-summary-v1'||report.completedDistricts!==296||report.unknownDistricts!==0||report.districts?.length!==296)throw Error('complete national candidate checkpoint summary required');
 const statsColumns=['allHistoricalCandidates','chosenUnions','otherCandidates','sourceUnknown','invalidComponents','groundUnknown','observed','noObserved','crossTile','road','water','footway','selectedHistoricClear'],historyColumns=Object.keys(report.historyTotals).sort();
 return {scope:'national-original-component-ground-screen-durable-summary-v1',sourceSummaryDigest:hash(report),revision:report.revision,districtCount:report.districtCount,completedDistricts:report.completedDistricts,unknownDistricts:report.unknownDistricts,allHistoricalCandidates:report.allHistoricalCandidates,totals:report.totals,historyTotals:report.historyTotals,sampleTotals:report.sampleTotals,
  districtColumns:['districtId','shardDigest','queueDigest','districtReviewDigest',...statsColumns,...historyColumns.map(k=>'historical:'+k)],
  districts:report.districts.map(r=>[r.districtId,r.shardDigest,r.queueDigest,r.districtReviewDigest,...statsColumns.map(k=>r.stats[k]),...historyColumns.map(k=>r.stats.history[k]??0)]),...auth};
}
