// Public/source handoff validation only. No private owner call or DB write.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const x=JSON.parse(readFileSync(process.argv[2]??new URL('./r1260-original-map-owner-handoff.json',import.meta.url),'utf8'));
const h=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
assert.equal(x.official.version,1260);assert.equal(x.official.modules,72);
assert.ok(Object.values(x.official.pins).every(p=>h(p.sha)));
assert.equal(x.originalPreparedOwner.currentEntryMatches,false);
assert.notEqual(x.originalPreparedOwner.oldEntrySHA,x.official.pins['world63-map296-entry.mjs'].sha);
assert.equal(x.originalPreparedOwner.prepareOnly,true);
for(const k of ['commonNativeWriterLockVerified','actualSignerVerified'])assert.equal(x.originalPreparedOwner[k],false);
for(const k of ['receiptId','receiptHash'])assert.equal(x.originalPreparedOwner[k],null);
assert.deepEqual(x.observedTypedD1.row,{formalHead:0,typedApproval:0,typedRevocation:0});
assert.equal(x.observedTypedD1.changes,0);assert.equal(x.observedTypedD1.changed_db,false);
assert.deepEqual(x.typedContract.worldHeadPath,['formalSignedMapAuthorityV2']);
assert.equal(x.typedContract.receiptSource,'original-official-signed-map-release-v2');
assert.equal(x.typedContract.revocationSource,'original-signed-map-revocation-v1');
assert.equal(x.typedContract.delta,0);
assert.equal(x.wageReferenceLineage.rows,296);
for(const k of ['mappingAuthorityReceiptHash','actualCurrentOwnerMappingApproval','actualSignedPolicy','actualQuote'])assert.equal(x.wageReferenceLineage[k],null);
assert.equal(x.wageReferenceLineage.authorizesWage,false);
assert.equal(x.positionContinuitySeparateGate.complete,false);
assert.equal(x.positionContinuitySeparateGate.receipt,null);
for(const k of ['formalMapAuthorityReady','formalWageReady','formalMapActivationReady','authorizesWrite','releaseApproved'])assert.equal(x[k],false);
assert.equal(x.signature,null);
if(process.argv[3]){
 const compressed=Buffer.from(readFileSync(process.argv[3],'utf8').trim(),'base64'),raw=gunzipSync(compressed),v=JSON.parse(raw),sha=b=>createHash('sha256').update(b).digest('hex');
 assert.equal(raw.length,x.wageReferenceLineage.rawBytes);assert.equal(compressed.length,x.wageReferenceLineage.gzipBytes);
 assert.equal(sha(raw),x.wageReferenceLineage.rawSHA);assert.equal(sha(compressed),x.wageReferenceLineage.gzipSHA);
 assert.equal(v.rows.length,296);
 for(const k of ['actualCurrentOwnerMappingApproval','mappingAuthorityReceiptHash','actualSignedPolicy','actualQuote'])assert.equal(v[k],null);
 assert.equal(v.authorizesAnyWage,false);assert.equal(v.mayActivate,false);
}
console.log('Actual R1260 public module/head handoff and #2602 original proof boundary PASS (source only).');
