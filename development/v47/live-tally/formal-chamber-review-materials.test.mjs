import assert from 'node:assert/strict';
import {createFormalChamberOwnerMaterialBridge} from './formal-chamber-review-materials.mjs';
const now=1730000000000, id='eligible-election-fixture', root='1'.repeat(64), hd='2'.repeat(64), proof='3'.repeat(64);
const proposal={scope:'game-parliamentary',environment:'production',contestId:id,territoryRoot:root,rosterRevision:'test-roster',closesAtUtcMs:now+1000};
const roster={format:'xile-formal-election-review-materials/1',verified:true,scope:proposal.scope,contestId:id,
 subject:'voter-eligibility',releaseKind:'eligibility',digest:hd,machineEvidenceDigest:proof,territoryRoot:root,rosterRevision:'test-roster',
 summary:{rosterVersion:'test-roster',registered:6,players:2,npcs:4,frozenAtUtcMs:now,stationCoverage:2080}};
const slate={...roster,subject:'candidate-slate',releaseKind:'slate',digest:'4'.repeat(64),summary:{candidates:[{nominationId:'c1',displayName:'模拟候选人',partyId:null,partyName:null}]}};
let state='approve', rosterFixture=roster, actualPrincipal=true, reads=0;
const db={prepare(sql){return {bind(...args){return {async first(){if(sql.includes('revision,decision,decided_utc_ms approvedAtUtcMs'))return {revision:1,decision:state,approvedAtUtcMs:now};throw Error(sql);}};}};}};
const bridge=createFormalChamberOwnerMaterialBridge({db,ownerUid:'fixture-owner',readUtcMs:async()=>now,
 readPlayerSession:async()=>actualPrincipal?{active:true}:{active:false},readFrozenProposedElection:async()=>proposal,
 readVerifiedReviewMaterial:async ({subject})=>{reads++;return subject==='voter-eligibility'?rosterFixture:slate;}});
assert.equal((await bridge.list(id,'guest')).status,404);
assert.equal(reads,0);
actualPrincipal=false;assert.equal((await bridge.list(id,'fixture-owner')).status,404);
actualPrincipal=true;assert.equal((await bridge.list(id,'fixture-owner')).materials.length,2);
assert.equal((await bridge.assertApprovedRelease(id,'eligibility',hd)).machineEvidenceDigest,proof);
rosterFixture={...roster,scope:'nationwide-referendum-only'};await assert.rejects(()=>bridge.list(id,'fixture-owner'),/exact-verified-scope-required/);
rosterFixture={...roster,summary:{...roster.summary,stationCoverage:2079}};await assert.rejects(()=>bridge.list(id,'fixture-owner'),/invalid-voter-summary/);
rosterFixture={...roster,verified:false};await assert.rejects(()=>bridge.assertApprovedRelease(id,'eligibility',hd),/exact-verified-scope-required/);
rosterFixture=roster;
state='return'; await assert.rejects(()=>bridge.assertApprovedRelease(id,'eligibility',hd),/exact-package-owner-approval-missing/);
console.log('9 material scope, owner, provenance and withdrawal assertions passed');
