import test from 'node:test';import assert from 'node:assert/strict';
import {initialSimulationRenewalReadinessSQL,projectInitialSimulationRenewalReadiness,readInitialSimulationRenewalReadiness,initialSimulationRenewalReadinessAuthority} from './world63-pop-initial-simulation-renewal-readiness.mjs';
// Synthetic count fixture only, no formal IDs, addresses, manifest or actor rows.
const a={jobs:1,approved:600000,expires_real_ms:1000,journal_objects:0,foreign_partitions:0,foreign_waves:0,partitions:1322,initialized:599999,reserved:1,waves:442,durable:442,blocked:0,unsettled:0,durable_covered:600000,durable_initialized:599999,durable_reserved:1,revoked:0};
const incomplete={...a,partitions:1321,initialized:599487,reserved:1,waves:441,durable:441,durable_covered:599488,durable_initialized:599487,durable_reserved:1};
for(const [label,row,want,now] of [
 ['complete expired',a,'existing-scope-complete-no-renewal',1001],['complete unexpired',a,'existing-scope-complete-no-renewal',999],
 ['incomplete expired',incomplete,'incomplete-expired-requires-independent-renewal',1001],['incomplete unexpired',incomplete,'incomplete-active-scope-use-existing-owner',999],
 ['revoked',{...incomplete,revoked:1},'revoked-stop',1001],['unsettled',{...incomplete,waves:442,unsettled:1},'quarantined-no-replay',1001],['blocked',{...incomplete,waves:442,blocked:1},'quarantined-no-replay',1001],
 ['unconfirmed coverage',{...incomplete,durable_covered:599487,durable_initialized:599486},'quarantined-no-replay',1001],
 ['foreign partition',{...a,foreign_partitions:1},'historical-state-conflict',1001],['bad wave count',{...a,durable:441},'historical-state-conflict',1001],
 ['partial journal',{...a,journal_objects:8},'journal-incomplete',1001],['journal present',{...a,journal_objects:9},'journal-present-use-verified-owner',1001],
 ['multiple jobs',{...a,jobs:2},'multiple-jobs-require-owner-scope',1001],['no job',{...a,jobs:0,approved:null,expires_real_ms:null},'no-existing-initialization-job',1001],
 ['unexpected private field',{...a,uid:'fixture'},'readiness-unverified',1001]
])test(label,()=>{const x=projectInitialSimulationRenewalReadiness(row,now);assert.equal(x.code,want);assert.equal(x.authorizationGranted,false);assert.notEqual(x.mayWrite,true);assert.equal(x.productionWrites,0)});
test('private capability rejects before DB read',async()=>{let n=0;const db={prepare(){n++;return {first:async()=>a}}};const x=await readInitialSimulationRenewalReadiness(db,Symbol(),1001);assert.equal(x.code,'readiness-authority-required');assert.equal(n,0)});
test('authorized private diagnosis performs exactly one SELECT',async()=>{let n=0;const db={prepare(sql){assert.equal(sql,initialSimulationRenewalReadinessSQL);assert.doesNotMatch(sql,/\b(?:INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\b/i);n++;return {first:async()=>a}}};const x=await readInitialSimulationRenewalReadiness(db,initialSimulationRenewalReadinessAuthority,1001);assert.equal(x.code,'existing-scope-complete-no-renewal');assert.equal(n,1);assert.equal(x.stats.coveredHistorical,600000);assert.equal(x.stats.initializedHistorical,599999);assert.equal(x.stats.canonicalOverlayReserved,1);assert.equal(x.countsAreHistoricalNotCurrentActive,true);assert.equal(x.mayIssueRenewal,false)});
test('read failure denies without retry',async()=>{let n=0;const x=await readInitialSimulationRenewalReadiness({prepare(){n++;throw Error('unavailable')}},initialSimulationRenewalReadinessAuthority,1001);assert.equal(x.code,'readiness-unavailable');assert.equal(n,1)});
