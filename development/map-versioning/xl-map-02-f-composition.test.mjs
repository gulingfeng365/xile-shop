import test from 'node:test';
import assert from 'node:assert/strict';
import {composeQinglanRead} from './xl-map-02-f-composition.mjs';
test('absent A/B dependencies disclose unknown; no authorizations or invented coverage',()=>{
 const p=composeQinglanRead();
 assert.equal(p.coverage.blockSamples,54);assert.equal(p.coverage.verifiedAIndexBlocks,0);
 assert.equal(p.coverage.bLocalRoadEdgeDoors,0);assert.equal(p.coverage.bUnknownDoors,126);
 assert.equal(p.coverage.fGeometrySeams,72);
 assert.ok(p.rows.every(r=>r.shardId===null&&r.blocks.every(b=>b.shadowIndexMatch===null)));
 assert.equal(p.formalValidationComplete,false);assert.equal(p.activationEligible,false);
 assert.throws(()=>composeQinglanRead({revision:'unverified'}),/re-pinned/);
});
