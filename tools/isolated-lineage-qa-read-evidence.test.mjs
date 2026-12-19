import assert from 'node:assert/strict';
import test from 'node:test';
import {national} from '../site/city2d-grid.js';
import {makeLineageReadEvidence} from './isolated-lineage-qa-read-evidence.mjs';

(national?test:test.skip)('actual isolated GETs emit only redacted unauthenticated, CID missing and native-no-event states',async()=>{
 const data=await makeLineageReadEvidence(),s=JSON.stringify(data);
 assert.deepEqual(data.observations.map(x=>[x.state,x.http]),[
  ['unauthenticated',401],['authenticated-native-role-required',409],['authenticated-native-role-no-event',409]]);
 assert.equal(data.method,'GET');assert.equal(data.readSideWrites,0);
 assert.equal(data.officialAcceptance,false);assert.equal(data.writeApproval,false);
 assert.equal(data.observations[0].accountHash,null);
 assert.match(data.observations[1].accountHash,/^[a-f0-9]{64}$/);
 assert.equal(data.observations[1].accountHash,data.observations[2].accountHash);
 assert.doesNotMatch(s,/isolated-existing-ordinary-member|isolated-previously-assigned-role|synthetic-fixture-session|\buid\b|leaseKey|authorization|\bbasis\b|wallet|balance|password|https?:\/\//i);
});
