import {test} from 'node:test';import assert from 'node:assert/strict';
import {buildNationalInitializationScope,buildRenewedInitializationScope} from './build-world63-formal-initial-simulation-scope.mjs';
import {makeInitializationPlan,parseInitializationScope} from '../development/society/world63-pop-initial-simulation-control.mjs';
test('renewal preserves exact nationwide 600k receipt IDs and original per-receipt state approvals',async()=>{
 const input={jobId:'fixture-renewal-national',formalDatabaseHash:'1'.repeat(64),migrationApprovalReceipt:'fixture-schema',initializationApprovalReceipt:'fixture-initial',issuedRealMs:100,expiresRealMs:2000,epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
 const original=await buildNationalInitializationScope(input,200);assert.equal(original.verified,false);assert.equal(original.scope.approvedCount,600000);assert.equal(await parseInitializationScope(JSON.stringify(original.scope),3000),null);
 const fresh={priorScopeDigest:original.scope.scopeDigest,renewalApprovalReceipt:'fixture-independent-renewal',issuedRealMs:3000,expiresRealMs:5000};
 const renewed=await buildRenewedInitializationScope(original.scope,fresh,3000);assert.equal(renewed.verified,false);assert.equal(renewed.unchangedReceiptCount,1322);assert.equal(renewed.unchangedStateApprovalHashes,true);assert.ok(renewed.scopeTextBytes<5000);assert.equal(JSON.stringify(await parseInitializationScope(renewed.scopeText,3000)),JSON.stringify(renewed.scope));
 const a=await makeInitializationPlan(original.scope),b=await makeInitializationPlan(renewed.scope);assert.deepEqual(a.map(s=>[s.receiptId,s.approvalHash]),b.map(s=>[s.receiptId,s.approvalHash]));assert.notEqual(renewed.scope.scopeDigest,original.scope.scopeDigest);
 await assert.rejects(buildRenewedInitializationScope(original.scope,{...fresh,issuedRealMs:1000},1500));await assert.rejects(buildRenewedInitializationScope(original.scope,{...fresh,renewalApprovalReceipt:input.initializationApprovalReceipt},3000));
});
