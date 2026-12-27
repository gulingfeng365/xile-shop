// Source-only exact-anchor composer; no resource/deployment/DB calls.
// Requires both #949 and #958 previous controls compiled OFF. Null new pin = unconditional OFF.
export function composeFormalNational600kMain(source,immutableApproval=null){
 if(typeof source!=='string')throw Error('expected exact verified official main');
 const fields=['verified','verifiedFormalDatabase','scopeDigest','manifestHash','jobId','formalDatabaseHash','migrationApprovalReceipt','identityReviewApprovalReceipt','simulationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'];
 const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x);
 if(immutableApproval!==null){const a=immutableApproval;
  if(!Object.isFrozen(a)||Object.getPrototypeOf(a)!==Object.prototype||Object.keys(a).length!==fields.length||!fields.every(k=>Object.hasOwn(a,k))||a.verified!==true||a.verifiedFormalDatabase!==true||!H(a.scopeDigest)||!H(a.manifestHash)||!H(a.formalDatabaseHash)||!K(a.jobId)||!K(a.migrationApprovalReceipt)||!K(a.identityReviewApprovalReceipt)||!K(a.simulationApprovalReceipt)||!K(a.bulkApprovalReceipt)||new Set([a.migrationApprovalReceipt,a.identityReviewApprovalReceipt,a.simulationApprovalReceipt,a.bulkApprovalReceipt]).size!==4||!Number.isSafeInteger(a.issuedRealMs)||!Number.isSafeInteger(a.expiresRealMs)||a.expiresRealMs<=a.issuedRealMs||a.expiresRealMs-a.issuedRealMs>6*60*60*1000)throw Error('independently verified migration/review/scheduler/bulk pin required')
 }
 const oldOff='if(true||!o.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE||o.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE==="disabled")';
 if(source.split(oldOff).length!==3)throw Error('prior #949 formal one-shot pilot must be compiled OFF');
 const priorOff='if(true||!o.WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE||o.WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE==="disabled")';
 if(source.split(priorOff).length!==3)throw Error('prior #958 bulk pilot must be compiled OFF');
 const pin=JSON.stringify(immutableApproval),feed='occupation-population-formal-national-600k-control';
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const ownFactory='let XileFormalNational600kPromise;const XileFormalNational600k=()=>XileFormalNational600kPromise??=Promise.all([import("./pop-formal-national-600k-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalBulkSchedulerPilotControl({authorize:A2,c38:C,deploymentApproval:Object.freeze('+pin+')}));';
 // The runtime needs truly frozen independent pin on ON. Object.freeze(null)
 // returns null (and default OFF never imports the lazy module).
 const fail='formalSchedulerEligibilityOnly:true,identityMembersAdded:0,actualActiveResidentsAdded:0,actualEmploymentAdded:0,lifeEventsAdded:0,domainEventsAdded:0,occupancyWrites:0,assetWrites:0,clockWrites:0,rightsAuthority:false,continueAllowed:false';
 const guard='if('+String(immutableApproval===null)+'||!o.WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE||o.WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE==="disabled")return Response.json({ok:false,code:"not-open",'+fail+'},{status:404,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});try{const H=await XileFormalNational600k();return await H(r,o)}catch{return Response.json({ok:false,code:"formal-bulk-pilot-result-unknown",'+fail+',quarantined:true},{status:503,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}})}';
 const get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){';
 const ownGet='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="'+feed+'"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){'+guard+'}';
 const post='const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];',ownPost='if(_xileOccupationFeeds.includes("'+feed+'")){'+guard+'}';
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('official main exact anchor mismatch');return s.replace(a,b)};
 if(source.includes('XileFormalNational600kPromise')||source.includes(feed))throw Error('already composed');
 return once(once(once(source,factory,ownFactory+factory),get,ownGet+get),post,post+ownPost);
}
