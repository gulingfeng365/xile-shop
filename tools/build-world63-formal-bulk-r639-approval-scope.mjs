// Pure source-only scope assembler. Does not inspect Cloudflare, verify user
// signatures, mint approvals, deploy, sign, reserve, write DB or execute a job.
// Release owner must independently verify the actual four approval operations,
// physical binding and fresh production source; this transforms their tagged
// evidence into the exact previously reviewed #958 scope schema.
import {formalBulkManifestHash} from '../development/society/world63-pop-bulk-scheduler.mjs';
import {formalBulkSchedulerPilotScopeDigest,parseFormalBulkSchedulerPilotScope} from '../development/society/world63-pop-formal-bulk-scheduler-pilot-control.mjs';
const rangeHash='5c537fe248f6db42dc68ae59017aea6331f8a18eaf7e06ae7cef1d9e7fd5c515';
const pinnedJob='owner-c38-formal-bulk-20261227-30720-v1',pinnedVersion='a0b7b6d9-45b1-40a8-990c-44985ed38d5e',pinnedDeployment='2eb23b88-6786-4847-b5c4-f2387a7f4c41';
const dbHash='5f4f47bc7c1f61a2e3fc11e7dd89ba936a41a003f1b4271d888f484817f7f0f6';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const receipts={migrationApprovalReceipt:'migration',identityReviewApprovalReceipt:'review',simulationApprovalReceipt:'scheduler',bulkApprovalReceipt:'bulk-job'};
const strict=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(q=>Object.hasOwn(x,q));
const K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const evidenceFields=['verifiedActualOwnerApprovals','verifiedFormalDatabase','verifiedExactCurrentRelease','versionId','deploymentId','formalDatabaseHash','rangeListHash','worldVersion','worldMs','canonicalPins','approvalReceipts'];
export async function buildR639BulkApprovalScope(proposal,evidence,{now=Date.now(),ttlMs=29*60*1000}={}){
 if(proposal?.contract!=='world63-formal-bulk-r639-approval-proposal-v1'||proposal.proposalOnly!==true||proposal.actualApproval!==false||proposal.deployed!==false||proposal.jobId!==pinnedJob||proposal.rangeListHash!==rangeHash||proposal.physicalFormalDatabaseHash!==dbHash||proposal.people!==30720||!Array.isArray(proposal.ranges)||proposal.ranges.length!==20)throw Error('exact proposal required');
 if(!Object.isFrozen(evidence)||!strict(evidence,evidenceFields)||evidence.verifiedActualOwnerApprovals!==true||evidence.verifiedFormalDatabase!==true||evidence.verifiedExactCurrentRelease!==true||evidence.versionId!==pinnedVersion||evidence.deploymentId!==pinnedDeployment||evidence.formalDatabaseHash!==dbHash||evidence.rangeListHash!==rangeHash||!Object.isFrozen(evidence.approvalReceipts)||!strict(evidence.approvalReceipts,Object.keys(receipts))||!Object.isFrozen(evidence.canonicalPins)||!strict(evidence.canonicalPins,pins)||!pins.every(k=>proposal.canonicalPins[k]===evidence.canonicalPins[k])||!N(evidence.worldVersion)||!N(evidence.worldMs)||evidence.worldVersion<proposal.worldBaseline.version||evidence.worldMs<proposal.worldBaseline.processedMs||!N(now)||!N(ttlMs)||ttlMs===0||ttlMs>30*60*1000)throw Error('independent verified approval and fresh exact R639 evidence required');
 const a=evidence.approvalReceipts;if(Object.entries(receipts).some(([k,tag])=>!K(a[k])||!a[k].endsWith('/'+tag))||new Set(Object.values(a)).size!==4)throw Error('four distinct externally verified tagged operation receipts required');
 const proposedRanges=proposal.ranges.map(r=>[r.originDistrict,r.firstOrdinal,r.lastOrdinal,r.campaignId,r.approvalId]);if(await sha(proposedRanges)!==rangeHash)throw Error('proposed exact ranges altered');
 const m={mode:'formal-bulk-scheduler-eligibility-v1',jobId:pinnedJob,formalDatabaseHash:dbHash,migrationApprovalReceipt:a.migrationApprovalReceipt,bulkApprovalReceipt:a.bulkApprovalReceipt,issuedRealMs:now,expiresRealMs:now+ttlMs,...Object.fromEntries(pins.map(k=>[k,evidence.canonicalPins[k]])),worldVersion:evidence.worldVersion,worldMs:evidence.worldMs,ranges:proposal.ranges.map(r=>({originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,lastOrdinal:r.lastOrdinal,campaignId:r.campaignId,approvalId:r.approvalId}))};
 const scope={mode:'formal-bulk-scheduler-pilot-control-v1',manifest:m,identityReviewApprovalReceipt:a.identityReviewApprovalReceipt,simulationApprovalReceipt:a.simulationApprovalReceipt};scope.scopeDigest=await formalBulkSchedulerPilotScopeDigest(scope);
 const scopeText=JSON.stringify(scope);if(!await parseFormalBulkSchedulerPilotScope(scopeText,now))throw Error('scope rejected by exact runtime parser');
 const deploymentApproval=Object.freeze({verified:true,verifiedFormalDatabase:true,scopeDigest:scope.scopeDigest,manifestHash:await formalBulkManifestHash(m),jobId:m.jobId,formalDatabaseHash:m.formalDatabaseHash,migrationApprovalReceipt:a.migrationApprovalReceipt,identityReviewApprovalReceipt:a.identityReviewApprovalReceipt,simulationApprovalReceipt:a.simulationApprovalReceipt,bulkApprovalReceipt:a.bulkApprovalReceipt,issuedRealMs:m.issuedRealMs,expiresRealMs:m.expiresRealMs});
 return {scopeText,deploymentApproval};
}
