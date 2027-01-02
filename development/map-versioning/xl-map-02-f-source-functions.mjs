// Original A registry only: selected district kind pages, no parallel
// directory, no national rebuild, no occupancy/capacity or route inference.
import {createHash} from 'node:crypto';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const stationKinds=['bus-stop','metro-station','rail-station','airport-terminal','ferry-terminal','bus-curb'];
export const functionSourceKinds=['building','public-entrance','development-site',...stationKinds];
const centre=r=>r.geometry.type==='Point'?r.geometry.coordinates:r.geometry.type==='Rectangle'?[r.geometry.coordinates[0]+r.geometry.coordinates[2]/2,r.geometry.coordinates[1]+r.geometry.coordinates[3]/2]:null;
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])/metre;
function nearest(point,rows){if(!point)return null;const v=rows.reduce((best,r)=>{const p=centre(r);if(!p)return best;const d=distance(point,p);return !best||d<best.straightLineDistanceM||d===best.straightLineDistanceM&&r.id<best.id?{id:r.id,kind:r.kind,category:r.category,point:p,recordDigest:r.recordDigest,straightLineDistanceM:d,actualRoute:null,operatingStatus:null}:best;},null);return v;}
export function createFBEntryEvidenceAdapter({reader,readOriginalPointMode,readOriginalAdditionalMode=null,sourceCommit}={}){
 if(typeof reader?.query!=='function'||typeof reader?.districtStatus!=='function'||typeof readOriginalPointMode!=='function'||!/^[a-f0-9]{40}$/.test(sourceCommit??''))throw Error('original B current source reader required');
 return async ({districtId,expectedSourcePin})=>{
  const rows=[];
  for(const mode of ['near','distant','vertical',...(typeof readOriginalAdditionalMode==='function'?['additional-horizontal','additional-vertical']:[])]){
   const status=reader.districtStatus({districtId,mode,expectedSourcePin}),additional=mode.startsWith('additional-'),raw=await (additional?readOriginalAdditionalMode(districtId):readOriginalPointMode(mode,districtId));
   if(!status||status.districtId!==districtId||!same(status.sourcePin,expectedSourcePin)||status.formalWriteAuthorized!==false||status.activationEligible!==false)throw Error('B current district source mismatch');
   const base={mode,sourceStatus:status.status,sourceObservationDigest:status.districtContinuityDigest??null,scope:'original-B-bounded-source-sample-not-navigation',formalArrival:false,actualPermission:null,actualRoute:null};
   const attempt=additional?raw?.results?.find(r=>r.axis===mode.slice('additional-'.length))?.attempts?.find(x=>x.point?.proofDigest===status.originalPointProofDigest&&x.query?.id===status.additionalOriginalDoor):null,p=additional?attempt?.point:raw?.proof,q=additional?attempt?.query:raw?.queries?.find(x=>x.result.proofDigest===p?.proofDigest)?.query;
   if(!p||!q){rows.push({...base,status:'original-entry-point-unverified',reason:status.reason??'no-original-point-receipt',id:null});continue;}
   const proof=reader.query({districtId,mode,id:q.id,axis:q.axis,side:q.side,run:q.run,expectedSourcePin});
   const {queryDigest,...core}=proof??{};
   if(!proof||proof.districtId!==districtId||proof.id!==q.id||proof.path!==null||proof.activationEligible!==false||proof.formalArrival!==false||proof.formalWriteAuthorized!==false)throw Error('B current original endpoint receipt mismatch');
   if(!proof.pointEvidence){rows.push({...base,status:'original-entry-point-unverified',reason:proof.reason,id:q.id});continue;}
   if(!isSha(queryDigest)||hash(core)!==queryDigest||!same(proof.sourcePin,expectedSourcePin)||proof.pointEvidence.proofDigest!==p.proofDigest||!isSha(proof.pointEvidence.originalDoorEntranceRecordDigest)||!isSha(proof.pointEvidence.originalDoorBuildingRecordDigest))throw Error('B original point evidence receipt mismatch');
   rows.push({...base,status:proof.status,id:q.id,queryDigest,pointProofDigest:proof.pointEvidence.proofDigest,entranceRecordDigest:proof.pointEvidence.originalDoorEntranceRecordDigest,buildingRecordDigest:proof.pointEvidence.originalDoorBuildingRecordDigest,actualDoor:proof.pointEvidence.originalDoor,originalTarget:proof.pointEvidence.originalTarget.point,distanceM:proof.pointEvidence.distanceMetres,nativeRunDigest:proof.runEvidence?.reviewDigest??null,completeNativeStreetOrArrivalVerified:false});
  }
  const core={sourceCommit,sourcePin:expectedSourcePin,rows,scope:'original-B-district-representative-receipts-only-not-all-entries',activationEligible:false};return {...core,evidenceDigest:hash(core)};
 };
}
export function createFSourceFunctionReader({registry,getCurrentRegistry=()=>registry,publicSceneReview,designPlan,readOriginalBEntries=null}={}){
 if(!registry||typeof registry.readDistrictKindPin!=='function'||typeof registry.readObjects!=='function'||typeof registry.readDistrict!=='function'||typeof getCurrentRegistry!=='function'||!publicSceneReview||!designPlan)throw Error('original A public registry required');
 const pin=registry.pin();if(pin.revision!==publicSceneReview.aPin.sourceRevision||pin.manifestDigest!==publicSceneReview.aPin.manifestDigest)throw Error('original A/F source version mismatch');
 let currentDistrictSummary=null;
 function current(districtId){const r=getCurrentRegistry(),p=r?.pin();if(!same(p,pin)){currentDistrictSummary=null;throw Error('original public registry pin changed');}const d=r.readDistrictPin({...pin,districtId});if(!d||d.activationEligible!==false)throw Error('original district source unavailable');return {r,d};}
 const readPage=(r,d,kind,offset,limit)=>{
  const page=r.readDistrict({...pin,districtId:d.districtId,kind,offset,limit,expectedDistrictDigest:d.districtDigest});if(!page||page.districtDigest!==d.districtDigest||page.registryDigest!==pin.registryDigest||page.offset!==offset||page.limit!==limit)throw Error('original A district page changed');
  const records=r.readObjects({...pin,references:page.records.map(x=>({kind:x.kind,id:x.id,expectedRecordDigest:x.recordDigest}))});if(!records||records.length!==page.records.length||records.some((v,i)=>v.id!==page.records[i].id||v.kind!==kind||v.recordDigest!==page.records[i].recordDigest||v.status!=='source-record'||v.activationEligible!==false||!v.districtIds.includes(d.districtId)))throw Error('original A source page object mismatch');
  return {page,records};
 };
 function readAll(r,d,kind){
  const kp=r.readDistrictKindPin({...pin,districtId:d.districtId,kind,expectedDistrictDigest:d.districtDigest});if(!kp||!same(kp.registryDigest,pin.registryDigest)||kp.districtDigest!==d.districtDigest)throw Error('original A source denominator unavailable');
  const records=[];for(let o=0;o<kp.total;){const v=readPage(r,d,kind,o,100);if(v.page.total!==kp.total)throw Error('original A denominator mismatch');records.push(...v.records);if(v.page.nextOffset===null)break;o=v.page.nextOffset;}
  if(records.length!==kp.total||new Set(records.map(r=>r.id)).size!==records.length)throw Error('original A source pagination incomplete');
  return {kind,total:kp.total,records};
 }
 const projection=r=>({id:r.id,kind:r.kind,category:r.category,geometry:r.geometry,districtIds:r.districtIds,geometryRevision:r.geometryRevision,recordDigest:r.recordDigest,sourceClaims:r.claims.map(c=>({owner:c.owner,sourceCommit:c.sourceCommit,scope:c.scope,evidenceStatus:c.evidenceStatus})),formalRights:null,operatingStatus:null,actualCapacity:null});
 return async ({districtId,kind='building',offset=0,limit=25,expectedRegistryDigest=null,shardDigest}={})=>{
  if(!functionSourceKinds.includes(kind)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100||expectedRegistryDigest&&expectedRegistryDigest!==pin.registryDigest||!isSha(shardDigest))throw Error('original function page request invalid');
  const row=publicSceneReview.rows.find(r=>r.districtId===districtId),plan=designPlan.rows.find(r=>r.districtId===districtId);if(!row||!plan)throw Error('original six district source unavailable');
  const {r,d}=current(districtId);let aggregate=currentDistrictSummary,transient=null;
  if(!aggregate||!same(aggregate.districtPin,d)){
   // Original A is the only object registry. Keep only one selected
   // district's immutable aggregate and minimal original station-coordinate
   // witnesses (not a building/entrance directory). Every displayed page
   // continues to be fetched from original A at its exact current pin.
   currentDistrictSummary=null;
   const all=functionSourceKinds.map(k=>readAll(r,d,k)),find=k=>all.find(x=>x.kind===k),buildings=find('building').records,entrances=find('public-entrance').records,stations=all.filter(x=>stationKinds.includes(x.kind)).flatMap(x=>x.records),bIndex=new Map(buildings.map(x=>[x.id,x])),eIndex=new Map(entrances.map(x=>[x.id,x]));
   const local=row.geometryBlocks.flatMap(b=>b.lots.map(l=>({id:l.id,blockKey:b.key,use:l.use,door:l.door}))),combined=local.map(l=>{const br=bIndex.get(l.id),er=eIndex.get(l.id);return {...l,registryBuildingMatched:!!br,registryEntranceMatched:!!er,exactEntrancePoint:!!er&&er.geometry.type==='Point'&&same(er.geometry.coordinates,l.door),registryBuildingDigest:br?.recordDigest??null,registryEntranceDigest:er?.recordDigest??null};});
   const hubBinding=plan.settlementCoverage.find(x=>x.settlementId===plan.hub.id),hubPoint=plan.hub.centerKm.map(x=>x*pixelsPerKm),hub={settlementId:plan.hub.id,designKind:plan.hub.kind,designPointWorld:hubPoint,sourceBlockKey:hubBinding?.blockKey??null,sourceIdentityStatus:hubBinding?.mapBinding??'unverified',exactOriginalCentre:hubBinding?.mapBinding==='exact-settlement-binding',nearestSourceBuilding:nearest(hubPoint,buildings),nearestSourcePublicEntrance:nearest(hubPoint,entrances),nearestSourceStationMarker:nearest(hubPoint,stations),actualRoute:null};
   const totals=Object.fromEntries(all.map(x=>[x.kind,x.total])),categories=Object.fromEntries(all.map(x=>{const c={};for(const rr of x.records)c[rr.category]=(c[rr.category]??0)+1;return [x.kind,c];}));
   aggregate={districtPin:d,totals,categories,combined,hub,sourceBuildingEntranceIdentityPairs:buildings.filter(x=>eIndex.has(x.id)).length,stationMarkers:stations.map(x=>({id:x.id,kind:x.kind,category:x.category,geometry:x.geometry,recordDigest:x.recordDigest}))};
   transient={bIndex,eIndex};currentDistrictSummary=aggregate;
  }
  const {totals,categories,combined,hub,stationMarkers}=aggregate,hubPoint=hub.designPointWorld;
  const counterpart=(kind,id)=>{const from=kind==='building'?transient?.bIndex:transient?.eIndex;if(from)return from.get(id)??null;const x=r.readObject({...pin,kind,id});return x?.status==='source-record'&&x.districtIds.includes(districtId)?x:null;};
  const expectedSourcePin={sourceRevision:pin.revision,manifestDigest:pin.manifestDigest,registryDigest:pin.registryDigest,shardDigest},bProof=typeof readOriginalBEntries==='function'?await readOriginalBEntries({districtId,expectedSourcePin}):null;
  if(bProof){const {evidenceDigest,...core}=bProof;if(hash(core)!==evidenceDigest||!same(core.sourcePin,expectedSourcePin)||core.activationEligible!==false)throw Error('B point receipt version mismatch');for(const p of core.rows.filter(p=>p.pointProofDigest)){const e=counterpart('public-entrance',p.id),v=counterpart('building',p.id);if(!e||!v||e.recordDigest!==p.entranceRecordDigest||v.recordDigest!==p.buildingRecordDigest||!same(e.geometry.coordinates,p.actualDoor))throw Error('B original proof not exact A entrance source');}}
  const total=totals[kind];if(offset>total)throw Error('source A page offset outside denominator');const {page,records}=readPage(r,d,kind,offset,limit);if(page.total!==total)throw Error('source A page/denominator mismatch');
  const rows=records.map(x=>{const e=x.kind==='building'?counterpart('public-entrance',x.id):x.kind==='public-entrance'?x:null,b=x.kind==='public-entrance'?counterpart('building',x.id):x.kind==='building'?x:null,p=e?centre(e):centre(x);return {...projection(x),originalMatchingEntrance:e?{id:e.id,point:centre(e),recordDigest:e.recordDigest}:null,originalMatchingBuilding:b?{id:b.id,recordDigest:b.recordDigest}:null,localVisualSample:combined.find(v=>v.id===x.id)??null,straightLineToDesignHubM:p?distance(p,hubPoint):null,nearestSourceStationMarker:stationKinds.includes(x.kind)?null:nearest(p,stationMarkers),BOriginalEntranceEvidence:e?(bProof?.rows??[]).filter(v=>v.id===x.id&&v.pointProofDigest):[],actualNavigation:null};});
  const final=current(districtId);if(!same(final.d,d))throw Error('original A district pin changed while reading');
  if(bProof&&typeof readOriginalBEntries==='function'&&!same(await readOriginalBEntries({districtId,expectedSourcePin}),bProof))throw Error('original B source evidence changed while reading');
  const after=current(districtId);if(!same(after.d,d))throw Error('original A district pin changed while reading');
  const body={schema:'xl-map-02-f-original-district-functions-page-v1',scope:'actual-A-public-registry-selected-district-source-pages-not-formal-completeness',districtId,sourceDigest:row.sourceDigest,aPin:publicSceneReview.aPin,shardDigest,registryPin:pin,districtPin:d,formalCompleteness:false,
   totals,categories,sourceBuildingEntranceIdentityPairs:aggregate.sourceBuildingEntranceIdentityPairs,localVisualSampleCount:combined.length,localRegistryBuildingMatches:combined.filter(x=>x.registryBuildingMatched).length,localRegistryEntranceMatches:combined.filter(x=>x.registryEntranceMatched).length,localExactRegistryEntrancePoints:combined.filter(x=>x.exactEntrancePoint).length,localVisualMatches:combined,designCentreCatalogueCount:plan.settlementCoverage.length,designCentreExactOriginalBindings:plan.settlementCoverage.filter(x=>x.mapBinding==='exact-settlement-binding').length,hub,role:row.role,originalB:bProof??{status:'original-current-B-representative-source-unavailable',scope:'unknown-not-no-access'},kind,offset,limit,total,nextOffset:page.nextOffset,rows,actualServiceCoverage:null,actualEmployment:null,actualLegalLand:null,actualTransitOperation:null,actualCapacity:null,activationEligible:false};
  return {...body,functionSourceDigest:hash(body)};
 };
}
