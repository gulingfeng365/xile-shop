import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Compare only the two public, historical aggregate reports. This does not
// read an identity catalogue, issue an authorization or validate a live DB.
const report=name=>JSON.parse(readFileSync(new URL(
 '../development/society/evidence/world63-full25m-'+name+'.json',import.meta.url),'utf8'));
const audit=report('identity-audit'),later=report('append-preflight');

test('historical registration counts remain distinct from the later proposed complement',()=>{
 const ids=audit.actualCidSweep,pn=audit.actualPnBijection,ranges=audit.actualRangeHash;
 assert.equal(audit.officialGeneratedAdmitted,600000);
 assert.equal(pn.old600kAdmitted,audit.officialGeneratedAdmitted);
 assert.equal(ranges.counts,pn.old600kAdmitted);
 assert.equal(audit.remainingTheoretical,24400000);
 assert.equal(pn.remainingTheoretical,audit.remainingTheoretical);
 assert.equal(pn.sourcePersons,pn.old600kAdmitted+pn.remainingTheoretical);
 assert.equal(ids.generated,pn.sourcePersons);
 assert.equal(pn.districts,296);
 assert.equal(later.shards,pn.districts);
 assert.equal(later.desc.selectedCount,pn.remainingTheoretical);
 assert.equal(later.desc.totalAdmitted,pn.sourcePersons);
 for(const n of [ids.writes,pn.writes,audit.formalWrites,audit.createdIdentities,later.productionWrites])
  assert.equal(n,0);
});

test('the preflight references the previous audit separately from its own identity snapshot',()=>{
 const prior=audit.actualFormalBefore.policy;
 assert.deepEqual(audit.actualFormalAfterCid.policy,prior);
 assert.deepEqual(audit.actualFormalAfterFullAudit.policy,prior);
 const pin=(old,value)=>{
  assert.match(old,/^[a-f0-9]{64}$/);
  assert.equal(value,old);
 };
 pin(audit.actualCidSweep.aggregateOrdinalSha256,later.fullCidClearanceSha);
 pin(audit.actualPnBijection.aggregateMappingSha256,later.actualSourceBijectionSha);
 pin(audit.actualPnBijection.admittedMappingSha256,later.old600kMappingSha);
 pin(audit.actualPnBijection.allocationHash,later.desc.allocationHash);
 pin(audit.actualRangeHash.districtHash,later.desc.oldRangeHash);
 pin(prior[0].plan_hash,later.desc.oldRangePlanHash);
 pin(audit.namespaceSnapshotBefore,audit.actualFormalAfterCid.snapshotHash);
 pin(audit.namespaceSnapshotBefore,audit.actualFormalAfterFullAudit.snapshotHash);
 pin(audit.namespaceSnapshotBefore,later.previousClearanceNamespace);
 assert.match(later.identitySnapshotHash,/^[a-f0-9]{64}$/);
 assert.notEqual(later.identitySnapshotHash,later.previousClearanceNamespace);
});
