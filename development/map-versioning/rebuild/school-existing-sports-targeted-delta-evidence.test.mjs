import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import test from 'node:test';
import {verifyTargetedSportsDeltaEvidence} from './school-existing-sports-targeted-delta-evidence.mjs';
import {reviewOriginalSchoolSportsTargetedDelta} from './school-existing-sports-targeted-delta.mjs';
const prefix='./development/map-versioning/rebuild/evidence/school-sports-170-32-targeted-v1/',input=readFileSync(prefix+'input-original-proof.json.gz.b64','utf8'),result=readFileSync(prefix+'result-original-route-delta.json.gz.b64','utf8');
export let verified;
await test('exact source targeted 32 alternative native routes and all 131 original null retries independently verify',()=>{const r=verifyTargetedSportsDeltaEvidence(input,result);verified=r;assert.equal(r.originalTargets,202);assert.equal(r.alternativeVerified,32);assert.equal(r.hypotheticalMoves,27);assert.equal(r.originalOwnerLinksAfterHypothetical,5);assert.equal(r.nationalMaxAfterHypothetical,29);assert.equal(r.originalOver1200TrialsRetained,377);assert.equal(r.retriedNullTrials,131);assert.equal(r.recovered,0);assert.equal(r.remainingUnresolved,170);assert.equal(r.actualAllocation,null);assert.equal(r.mayActivate,false)});
await test('mutated evidence and non-original input are rejected before opening source',()=>{
 assert.throws(()=>verifyTargetedSportsDeltaEvidence(input,result+' '));assert.throws(()=>reviewOriginalSchoolSportsTargetedDelta('not-opened',input+' ','not-original-manifest'),/exact original targeted sports input/);
});
