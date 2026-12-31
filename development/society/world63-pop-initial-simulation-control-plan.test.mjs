import {test} from 'node:test';import assert from 'node:assert/strict';
import {makeNationalInitializationRanges,makeInitializationPlan,initializationScopeDigest,parseInitializationScope} from './world63-pop-initial-simulation-control.mjs';
import {previousWindows,makeNationalQualificationRanges,nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
test('exact new nationwide 567744 and 32256 prior contiguous windows, no duplicate 600k receipt actors',async t=>{
 const ranges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());assert.equal(ranges.length,319);assert.equal(await nationalQualificationRangeDigest(),'4ff6a92ceec823cb09967e40d1c93b5e7f42d64c95006341c3cafbf5340312e6');
 const m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-600k-union',formalDatabaseHash:'1'.repeat(64),migrationApprovalReceipt:'fixture-schema',initializationApprovalReceipt:'fixture-init',issuedRealMs:100,expiresRealMs:1000000,epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64),approvedCount:600000,ranges};
 m.scopeDigest=await initializationScopeDigest(m);assert.ok(await parseInitializationScope(JSON.stringify(m),200));const slots=await makeInitializationPlan(m);
 assert.equal(slots.length,1322);assert.equal(new Set(slots.map(x=>x.receiptId)).size,1322);assert.equal(new Set(slots.map(x=>x.originDistrict)).size,296);
 assert.equal(slots.filter(x=>x.campaignId===null).reduce((n,x)=>n+x.count,0),32256);assert.equal(slots.filter(x=>x.campaignId!==null).reduce((n,x)=>n+x.count,0),567744);
 assert.equal(slots.reduce((n,x)=>n+x.count,0),600000);assert.ok(slots.every(x=>x.targetKind==='explicit-approved-national-range'&&x.initializationApprovalId===m.jobId&&x.selectedCount===x.count));
 const tampered=structuredClone(m);tampered.ranges[0].firstOrdinal++;assert.equal(await parseInitializationScope(JSON.stringify(tampered),200),null);
 assert.equal(await parseInitializationScope(JSON.stringify(m),1000001),null);
 t.diagnostic(JSON.stringify({sourceOnly:true,rectifiedPrior:32256,new:567744,exactTotal:600000,districts:296,partitions:slots.length,scopeDigest:m.scopeDigest,planValueBytes:JSON.stringify(slots.map(s=>[s.receiptId,s.originDistrict,s.firstOrdinal,s.count,s.campaignId,s.approvalId,s.approvalHash])).length,writes:0}));
});
