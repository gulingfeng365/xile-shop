// Local-only safe count view beside the existing original A public page.
// The provider supplies only precomputed authorized aggregate inputs. This
// module never opens source archives or emits new source IDs/geometry.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const allowedKinds=['building','public-entrance','development-site','bus-stop','metro-station','rail-station','airport-terminal','ferry-terminal','bus-curb'];
const categoryKeys=['residential','retail','office','civic','education','healthcare','industrial','industry','warehouse','factory','logistics','unknown'];
const count=x=>Number.isSafeInteger(x)&&x>=0;
const safeCategories=x=>{const out={};for(const [k,v] of Object.entries(x??{})){if(!categoryKeys.includes(k)||!count(v))throw Error('unsupported aggregate source category');out[k]=v;}return out;};
function scope(r){return r?.scope==='six-district-original-A-local-aggregate-source-registration-change-only'&&r.rawNewSourceDisclosed===false&&r.activationEligible===false&&r.formalCompleteness===false&&Array.isArray(r.rows)&&r.rows.length===6&&new Set(r.rows.map(x=>x.districtId)).size===6&&sha(r.aggregateDigest)&&hash((({aggregateDigest,...x})=>x)(r))===r.aggregateDigest;}
export function createFLocalSourceCoverageView({readCurrentAggregatePin,readAuthorizedAggregates,verifyCurrentEntryAggregate}={}){
 if(typeof readCurrentAggregatePin!=='function'||typeof readAuthorizedAggregates!=='function')throw Error('explicit local-authorized aggregate reader required');
 return async function read(authority,{page}={}){
  const base={schema:'xl-map-02-f-local-source-coverage-view-v1',scope:'authorized-local-aggregate-only-not-public-source-directory',districtId:page.districtId,sourceFunctionDigest:page.functionSourceDigest,originalSourceRegistryDigest:page.registryPin.registryDigest,oldOriginalSourcePreserved:true,rawNewSourceDisclosed:false,formalCompleteness:false,actualNewBuildings:null,actualCapacity:null,actualLandRights:null,actualOperation:null,activationEligible:false};
  const unavailable=reason=>{const b={...base,status:'current-local-aggregate-unverified',reason,comparison:null,currentB:{status:'current-original-entry-coverage-unknown',formalArrival:false,actualAccessPermission:null}};return {...b,coverageViewDigest:hash(b)};};
  let p;try{p=await readCurrentAggregatePin(authority);}catch{return unavailable('current-local-aggregate-pin-unavailable');}
  if(!p||p.sourceRevision!==page.aPin.sourceRevision||p.manifestDigest!==page.aPin.manifestDigest||!sha(p.registryDigest)||!sha(p.aggregateDigest))return unavailable('current-local-aggregate-pin-unverified');
  let input;try{input=await readAuthorizedAggregates(authority,{districtId:page.districtId,expectedCurrentAggregatePin:p});}catch{return unavailable('authorized-local-aggregate-source-unavailable');}
  const first=input?.historical,delta=input?.incremental,full=input?.cumulative;
  if(!scope(first)||!scope(delta)||!scope(full)||![first,delta,full].every(r=>r.originalSourceRevision===p.sourceRevision&&r.originalMapManifestDigest===p.manifestDigest)||
    first.oldRegistryDigest!==page.registryPin.registryDigest||first.newRegistryDigest!==delta.oldRegistryDigest||delta.oldRegistryDigest!==first.newRegistryDigest||delta.newRegistryDigest!==p.registryDigest||full.oldRegistryDigest!==first.oldRegistryDigest||full.newRegistryDigest!==p.registryDigest||full.aggregateDigest!==p.aggregateDigest)return unavailable('aggregate-source-version-mismatch');
  let comparison;
  try{
   const a=first.rows.find(x=>x.districtId===page.districtId),b=delta.rows.find(x=>x.districtId===page.districtId),c=full.rows.find(x=>x.districtId===page.districtId);
   if(!a||!b||!c||a.distinctLocalVisualModelCount!==page.localVisualSampleCount||!same(a.oldLocalAIdentityCounts,c.oldLocalAIdentityCounts)||!same(a.newLocalAIdentityCounts,b.oldLocalAIdentityCounts)||!same(b.newLocalAIdentityCounts,c.newLocalAIdentityCounts)||a.oldLocalAIdentityCounts.doorExact!==page.localExactRegistryEntrancePoints)throw Error('original local source denominator mismatch');
   const counts=allowedKinds.map(kind=>{
    const x=a.sourceKinds.find(r=>r.kind===kind),y=b.sourceKinds.find(r=>r.kind===kind),z=c.sourceKinds.find(r=>r.kind===kind);
    if(!x||!y||!z||x.oldSourceCount!==page.totals[kind]||x.newSourceCount!==y.oldSourceCount||y.newSourceCount!==z.newSourceCount||z.oldSourceCount!==x.oldSourceCount||z.newlyRegisteredSourceCount!==x.newlyRegisteredSourceCount+y.newlyRegisteredSourceCount||[x,y,z].some(v=>!count(v.oldSourceCount)||!count(v.newSourceCount)||!count(v.newlyRegisteredSourceCount)||v.oldSourceCount+v.newlyRegisteredSourceCount!==v.newSourceCount||v.oldSourceMissingCount!==0||v.oldSourceRecordChangedCount!==0||v.oldGeometryRevisionChangedCount!==0))throw Error('original source count arithmetic mismatch');
    return {kind,originalPublicViewCount:x.oldSourceCount,previousLocalCandidateCoverageCount:x.newSourceCount,currentLocalCandidateCoverageCount:y.newSourceCount,newlyObservedSourceCoverageCount:z.newlyRegisteredSourceCount,newlyObservedSourceCategoryCounts:safeCategories(z.newSourceCategoryCounts)};
   });
   comparison={counts,originalFLocalVisualModelCount:c.distinctLocalVisualModelCount,originalPublicExactLocalEntranceCount:a.oldLocalAIdentityCounts.doorExact,previousLocalCandidateExactEntranceCount:a.newLocalAIdentityCounts.doorExact,currentLocalCandidateExactEntranceCount:b.newLocalAIdentityCounts.doorExact,currentLocalCandidateLocalUnverifiedCount:c.distinctLocalVisualModelCount-b.newLocalAIdentityCounts.doorExact,actualConstructionInferred:false};
   if(!count(comparison.currentLocalCandidateLocalUnverifiedCount))throw Error('original local source match arithmetic mismatch');
  }catch{return unavailable('aggregate-original-source-denominator-mismatch');}
  // The old local B aggregate is historical when its authorized source pin
  // does not equal the current local candidate coverage. Never relay raw
  // owner receipt data, a path, detailed IDs or per-object digests.
  let currentB={status:'current-original-entry-coverage-unknown',previousLocalEvidenceHistorical:!!input.previousEntryAggregate,formalArrival:false,actualAccessPermission:null};
  if(input.currentEntryPin?.registryDigest===p.registryDigest&&input.currentEntryPin?.sourceRevision===p.sourceRevision&&input.currentEntryPin?.manifestDigest===p.manifestDigest){
   const e=input.currentEntryAggregate,r=e?.rows?.find(x=>x.districtId===page.districtId);
   const d=delta.rows.find(x=>x.districtId===page.districtId)?.sourceKinds.find(x=>x.kind==='public-entrance');
   let verified=false;try{verified=typeof verifyCurrentEntryAggregate==='function'&&await verifyCurrentEntryAggregate(authority,{districtId:page.districtId,expectedCurrentAggregatePin:p,entryAggregate:e})===true;}catch{}
   if(verified&&e?.scope==='six-district-local-current-new-source-entry-condition-counts-only'&&e.rawNewSourceDisclosed===false&&e.publicationApproved===false&&e.activationEligible===false&&r?.status===(d.newlyRegisteredSourceCount?'original-current-new-source-entry-samples-observed':'unchanged-original-source-no-new-entry-review')&&r.newSourceExactPairs===d.newlyRegisteredSourceCount&&r.unchangedOldEntranceCurrentCoverageUnknown===d.oldSourceCount&&count(r.newSourceDoorsWithPoint)&&count(r.newSourceDoorsWithNativeRun)&&r.newSourceExactPairs>=r.newSourceDoorsWithPoint&&r.newSourceDoorsWithPoint>=r.newSourceDoorsWithNativeRun)currentB={status:r.newSourceExactPairs?'current-local-owner-new-source-sample-counts-only':'current-local-owner-no-new-source-in-selected-district',newSourceExactPairs:r.newSourceExactPairs,newSourceDoorsWithPoint:r.newSourceDoorsWithPoint,newSourceDoorsWithNativeRun:r.newSourceDoorsWithNativeRun,unchangedOldDoorCurrentCoverageUnknown:r.unchangedOldEntranceCurrentCoverageUnknown,formalArrival:false,actualAccessPermission:null};
  }
  if(!same(await readCurrentAggregatePin(authority),p))return unavailable('current-local-aggregate-pin-advanced');
  const body={...base,status:'authorized-local-source-coverage-compared',comparison,currentB};return {...body,coverageViewDigest:hash(body)};
 };
}
