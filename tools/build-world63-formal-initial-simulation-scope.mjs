// Source-only scope proposal; no database, identity source, deployment or
// authority issuance. Publisher must independently verify exact approval,
// physical XILE_DB binding, and immutable release pin.
import {makeNationalInitializationRanges,initializationScopeDigest,parseInitializationScope,makeInitializationPlan,encodeNationalInitializationScope} from '../development/society/world63-pop-initial-simulation-control.mjs';
import {previousWindows,makeNationalQualificationRanges,nationalQualificationRangeDigest} from '../development/society/world63-pop-national-600k-ranges.mjs';
export async function buildNationalInitializationScope(input,now=Date.now()){
 const fields=['jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
 if(!input||Object.keys(input).length!==fields.length||!fields.every(k=>Object.hasOwn(input,k)))throw Error('exact separately approved scope proposal fields required');
 const ranges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges()),scope={mode:'formal-pop-initialization-control-v1',...Object.fromEntries(fields.map(k=>[k,input[k]])),approvedCount:600000,ranges};scope.scopeDigest=await initializationScopeDigest(scope);const checked=await parseInitializationScope(JSON.stringify(scope),now);if(!checked)throw Error('scope invalid or expired');
 const slots=await makeInitializationPlan(checked),compact=await encodeNationalInitializationScope(checked),decoded=await parseInitializationScope(compact.scopeText,now);if(!decoded||JSON.stringify(decoded)!==JSON.stringify(checked))throw Error("compact binding logical scope mismatch");return {scope:checked,...compact,proposalOnly:true,verified:false,verifiedFormalDatabase:false,actualSourceReads:0,actualWrites:0,priorPeople:32256,newPeople:567744,plannedPartitions:slots.length,qualificationRangeDigest:await nationalQualificationRangeDigest()};
}

// Proposal-only expiry renewal; immutable original grant and exact receipt
// plan remain fixed. Independent publisher must verify latest durable prior
// head, no revocation/termination, and fresh explicit renewal approval receipt.
export async function buildRenewedInitializationScope(originalManifest,{priorScopeDigest,renewalApprovalReceipt,issuedRealMs,expiresRealMs},now=Date.now()){
 const base=await parseInitializationScope(JSON.stringify(originalManifest),originalManifest?.issuedRealMs);
 if(!base||base.priorScopeDigest||base.renewalApprovalReceipt)throw Error('original immutable initial scope required');
 const scope={...base,issuedRealMs,expiresRealMs,priorScopeDigest,renewalApprovalReceipt};scope.scopeDigest=await initializationScopeDigest(scope);
 const checked=await parseInitializationScope(JSON.stringify(scope),now);if(!checked||issuedRealMs<base.expiresRealMs)throw Error('invalid renewed real-time window or receipt');
 const a=await makeInitializationPlan(base),b=await makeInitializationPlan(checked);if(a.length!==b.length||a.some((x,i)=>x.receiptId!==b[i].receiptId||x.approvalHash!==b[i].approvalHash))throw Error('renewal scope/approval drift');
 const compact=await encodeNationalInitializationScope(checked),decoded=await parseInitializationScope(compact.scopeText,now);if(!decoded||JSON.stringify(decoded)!==JSON.stringify(checked))throw Error("compact renewal logical scope mismatch");return {scope:checked,...compact,proposalOnly:true,verified:false,verifiedFormalDatabase:false,actualSourceReads:0,actualWrites:0,unchangedStateApprovalHashes:true,unchangedReceiptCount:a.length};
}
