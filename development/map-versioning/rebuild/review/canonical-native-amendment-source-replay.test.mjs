// Actual source-only preflight tests. Requires existing exact original source tree
// and the fully materialized #2585 source artifacts. No isolated game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectCanonicalNationalSource,inspectOriginalRailTopologyVeto} from './canonical-native-amendment-source-replay.mjs';
const required=['XILE_CANONICAL_SOURCE_ROOT','XILE_ORIGINAL_MAP_ROOT','XILE_UNSIGNED_BASE_ROOT','XILE_UNSIGNED_COMPACT_ROOT','XILE_NATIVE_REVIEW_INDEX'];
const available=required.every(k=>process.env[k]);
const options=()=>{const index=JSON.parse(readFileSync(process.env.XILE_NATIVE_REVIEW_INDEX));return {sourceRoot:process.env.XILE_CANONICAL_SOURCE_ROOT,originalRoot:process.env.XILE_ORIGINAL_MAP_ROOT,baseRoot:process.env.XILE_UNSIGNED_BASE_ROOT,compactRoot:process.env.XILE_UNSIGNED_COMPACT_ROOT,readNativeReview:digest=>readFileSync(index[digest])};};
test('actual native source replay is source-only and retains current original station records',{skip:!available},async()=>{
 const proof=await inspectCanonicalNationalSource({...options(),only:['YD-BC-01-D01']});
 const row=proof.rows[0];
 assert.equal(proof.signedMap,false);assert.equal(proof.mayActivate,false);assert.equal(proof.pin,null);
 assert.equal(row.counts.newLandChecked,12);assert.equal(row.counts.stationRecords,34);assert.equal(row.landFailures.length,0);
 assert.equal(row.compactSHA,'67e3ab9bbfc545b9be8718b9fc68fc84e4a3215215db61cf4eb65746b4607eee');
 assert.equal(proof.remaining.fullPublisherSummary,null);
});
test('actual original native review altered by a single byte is refused',{skip:!available},async()=>{
 const o=options(),read=o.readNativeReview;
 await assert.rejects(inspectCanonicalNationalSource({...o,only:['YD-BC-01-D01'],readNativeReview:d=>Buffer.concat([read(d),Buffer.from(' ')])}),/wrong exact original native review/);
});
test('actual old rail topology owner still vetoes the complete changed source set',{skip:!available},async()=>{
 const proof=await inspectOriginalRailTopologyVeto(options());
 assert.equal(proof.originalTopologyVeto,true);assert.equal(proof.changedTopologyDistricts,263);assert.equal(proof.withOriginalFootwaySource,173);
 assert.equal(proof.rowsSHA,'7ffe76646659d4be035c86a57d595cee28ae2c870a980fc171ebdcc02d48829a');
});
