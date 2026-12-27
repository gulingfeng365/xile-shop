import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildR639BulkApprovalScope} from './build-world63-formal-bulk-r639-approval-scope.mjs';
const {parseFormalBulkSchedulerPilotScope}=process.env.FORMAL_BULK_PILOT_RUNTIME?await import(pathToFileURL(process.env.FORMAL_BULK_PILOT_RUNTIME).href):await import('../development/society/world63-pop-formal-bulk-scheduler-pilot-control.mjs');
test('exact 30720 proposal assembler, synthetic approvals only, no production access',async()=>{
 const p=JSON.parse(readFileSync(new URL('./world63-formal-bulk-scheduler-r639-30720-proposal.json',import.meta.url),'utf8')),now=1000000000;
 const testReceipts=Object.freeze({migrationApprovalReceipt:'fixture-only/migration',identityReviewApprovalReceipt:'fixture-only/review',simulationApprovalReceipt:'fixture-only/scheduler',bulkApprovalReceipt:'fixture-only/bulk-job'});
 const v=Object.freeze({verifiedActualOwnerApprovals:true,verifiedFormalDatabase:true,verifiedExactCurrentRelease:true,versionId:p.actualVerifiedR639.activeVersion,deploymentId:p.actualVerifiedR639.deployment,formalDatabaseHash:p.physicalFormalDatabaseHash,rangeListHash:p.rangeListHash,worldVersion:p.worldBaseline.version,worldMs:p.worldBaseline.processedMs,canonicalPins:Object.freeze({...p.canonicalPins}),approvalReceipts:testReceipts});
 const x=await buildR639BulkApprovalScope(p,v,{now,ttlMs:600000}),s=await parseFormalBulkSchedulerPilotScope(x.scopeText,now);
 assert.ok(s);assert.equal(s.manifest.ranges.length,20);assert.equal(s.groupCount,20);assert.equal(s.manifestHash,x.deploymentApproval.manifestHash);assert.equal(s.scopeDigest,x.deploymentApproval.scopeDigest);
 for(const [pp,ee,opt] of [[p,{...v},{now}],[p,Object.freeze({...v,verifiedActualOwnerApprovals:false}),{now}],[p,Object.freeze({...v,approvalReceipts:Object.freeze({...testReceipts,identityReviewApprovalReceipt:'fixture-only/not-review'})}),{now}],[{...p,ranges:p.ranges.map((r,i)=>i?r:{...r,firstOrdinal:r.firstOrdinal+1,lastOrdinal:r.lastOrdinal+1})},v,{now}],[p,Object.freeze({...v,canonicalPins:Object.freeze({...v.canonicalPins,sourceIdentityRoot:'a'.repeat(64)})}),{now}],[p,v,{now,ttlMs:1800001}]])await assert.rejects(buildR639BulkApprovalScope(pp,ee,opt))
});
