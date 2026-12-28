// Local-only aggregate consumer of the ORIGINAL owner's already-observed
// current source entry receipts. No new route search, source ID, coordinate,
// individual receipt, detailed hash or source object is returned.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export async function readOriginalNewSourceEntryAggregate({sourceCoverage,currentSourcePin,readCurrentSourcePin,readDistrictReceipt,verifyOwnerReceipt,compactOwnerReceipt,internalOnly=false,districtId=null}={}){
 if(!internalOnly||sourceCoverage?.scope!=='six-district-original-A-local-aggregate-source-registration-change-only'||sourceCoverage.rawNewSourceDisclosed!==false||sourceCoverage.activationEligible!==false||!Array.isArray(sourceCoverage.rows)||sourceCoverage.rows.length!==6||new Set(sourceCoverage.rows.map(r=>r.districtId)).size!==6||typeof readCurrentSourcePin!=='function'||typeof readDistrictReceipt!=='function'||typeof verifyOwnerReceipt!=='function'||typeof compactOwnerReceipt!=='function'||
    currentSourcePin?.sourceRevision!==sourceCoverage.originalSourceRevision||currentSourcePin?.manifestDigest!==sourceCoverage.originalMapManifestDigest||currentSourcePin?.registryDigest!==sourceCoverage.newRegistryDigest)throw Error('explicit original local source comparison required');
 const unavailable=reason=>({status:'current-local-original-entry-source-unavailable',reason,rows:[],oldOriginalEvidenceHistorical:true,actualAccessPermission:null,actualServiceOperation:null,actualLandRights:null,formalArrival:false,publicationApproved:false,activationEligible:false,rawNewSourceDisclosed:false});
 if(!same(await readCurrentSourcePin(),currentSourcePin))return unavailable('current-local-source-pin-mismatch');
 if(districtId!==null&&!sourceCoverage.rows.some(r=>r.districtId===districtId))throw Error('selected local source district unavailable');
 const rows=[];
 for(const d of sourceCoverage.rows.filter(r=>districtId===null||r.districtId===districtId)){
  if(!same(await readCurrentSourcePin(),currentSourcePin))return unavailable('current-local-source-pin-mismatch');
  const building=d.sourceKinds.find(x=>x.kind==='building'),door=d.sourceKinds.find(x=>x.kind==='public-entrance');
  if(!building||!door||building.newlyRegisteredSourceCount!==door.newlyRegisteredSourceCount||!Number.isSafeInteger(door.newlyRegisteredSourceCount)||door.newlyRegisteredSourceCount<0||door.oldSourceCount+door.newlyRegisteredSourceCount!==door.newSourceCount)throw Error('original source pair aggregate unavailable');
  const base={districtId:d.districtId,oldSourceEntranceCount:door.oldSourceCount,newSourceEntranceCount:door.newSourceCount,onlyNewOriginalSourceEntranceCount:door.newlyRegisteredSourceCount,unchangedOldEntranceCurrentCoverageUnknown:door.oldSourceCount};
  try{
   const r=await readDistrictReceipt(d.districtId);
   if(!r||r.districtId!==d.districtId||!same(r.newSourcePin,currentSourcePin)||r.oldSourcePin?.registryDigest!==sourceCoverage.oldRegistryDigest||r.localRegistryOnly!==true||r.publicationApproved!==false||r.activationEligible!==false||await verifyOwnerReceipt(r)!==true)throw Error('current original owner receipt unverified');
   const c=await compactOwnerReceipt(r),expected=door.newlyRegisteredSourceCount;
   if(!c||c.districtId!==d.districtId||c.localRegistryOnly!==true||c.publicationApproved!==false||c.activationEligible!==false||c.newPairCount!==expected||c.exactNewPairCount!==expected||!(c.doorsWithPoint>=c.doorsWithRun&&c.doorsWithPoint<=expected)||!Array.isArray(c.axes)||c.axes.length!==2||new Set(c.axes.map(a=>a.axis)).size!==2||c.axes.some(a=>a.pointCount!==a.runCount+a.pointOnlyCount||a.pointCount+a.unknownCount!==expected))throw Error('current original owner aggregate differs from source coverage');
   rows.push({...base,status:expected?'original-current-new-source-entry-samples-observed':'unchanged-original-source-no-new-entry-review',newSourceExactPairs:c.exactNewPairCount,newSourceDoorsWithPoint:c.doorsWithPoint,newSourceDoorsWithNativeRun:c.doorsWithRun,axes:c.axes.map(a=>({axis:a.axis,pointCount:a.pointCount,runCount:a.runCount,pointOnlyCount:a.pointOnlyCount,unknownCount:a.unknownCount})),actualAccessPermission:null,actualServiceOperation:null,formalArrival:false});
  }catch{rows.push({...base,status:'current-new-source-owner-receipt-unverified',newSourceExactPairs:null,newSourceDoorsWithPoint:null,newSourceDoorsWithNativeRun:null,axes:null,actualAccessPermission:null,actualServiceOperation:null,formalArrival:false});}
 }
 if(!same(await readCurrentSourcePin(),currentSourcePin))return unavailable('current-local-source-pin-mismatch');
 return {scope:districtId===null?'six-district-local-current-new-source-entry-condition-counts-only':'selected-district-local-current-new-source-entry-condition-counts-only',status:rows.some(r=>r.status==='current-new-source-owner-receipt-unverified')?'partial-current-owner-source-unverified':'original-local-current-owner-aggregate-review',rows,oldOriginalEvidenceHistorical:true,unchangedOldRegistryDoorCurrentCoverageUnknown:true,newSourceNotActualConstruction:true,actualAccessPermission:null,actualServiceOperation:null,actualLandRights:null,formalArrival:false,publicationApproved:false,activationEligible:false,rawNewSourceDisclosed:false};
}

// Verifies each selected district from the original owner receipt again. The
// consumer compares only a safe aggregate row; no raw receipt is disclosed.
export function createSelectedOriginalEntryAggregateVerifier(options){
 return async function verify(_authority,{districtId,expectedCurrentAggregatePin,entryAggregate}){
  try{
   const p=options.currentSourcePin,c=expectedCurrentAggregatePin;
   if(!p||!c||p.sourceRevision!==c.sourceRevision||p.manifestDigest!==c.manifestDigest||p.registryDigest!==c.registryDigest||entryAggregate?.scope!=='six-district-local-current-new-source-entry-condition-counts-only'||entryAggregate.rawNewSourceDisclosed!==false||entryAggregate.publicationApproved!==false||entryAggregate.activationEligible!==false)return false;
   const selected=await readOriginalNewSourceEntryAggregate({...options,districtId}),r=entryAggregate.rows.find(r=>r.districtId===districtId);
   return selected.status==='original-local-current-owner-aggregate-review'&&selected.rows.length===1&&same(selected.rows[0],r);
  }catch{return false;}
 };
}
