import assert from 'node:assert/strict';
import test from 'node:test';
import {national} from '../site/city2d-grid.js';
import {makeLineageQaEvidence} from './isolated-lineage-qa-evidence.mjs';

(national?test:test.skip)('one original loopback run produces only affirmative redacted evidence',async()=>{
 const doc=await makeLineageQaEvidence(),serialized=JSON.stringify(doc);
 assert.equal(doc.environment,'isolated-loopback-http');assert.equal(doc.officialAcceptance,false);
 assert.equal(doc.browser,null);assert.equal(doc.viewport,null);
 assert.notEqual(Date.parse(doc.observedAt),NaN);
 assert.deepEqual(doc.continuationReceipt,{count:1,delta:0,original:true});
 assert.equal(doc.before.accountHash,doc.after.accountHash);
 assert.equal(doc.result.accountHash,doc.after.accountHash);
 assert.equal(doc.executeHttp,201);
 const keys=['accountHash','http','path','state'];
 for(const [entry,state,http] of [[doc.before,'old-preview',200],[doc.after,'completed',200],[doc.result,'result',200]]){
  assert.deepEqual(Object.keys(entry).sort(),keys);
  assert.equal(entry.state,state);assert.equal(entry.http,http);assert.match(entry.accountHash,/^[a-f0-9]{64}$/);
  assert.equal(entry.path.includes('?'),false);
 }
 assert.doesNotMatch(serialized,/uid|[Cc]ookie|session|token|leaseKey|basis|terminal-proof|reservation-proof|reload-own-|联邦币|accountBalance|http:\/\//);
});
