import test from 'node:test';
import assert from 'node:assert/strict';
import {auditVerifiedReferendum as audit,evidenceDigest} from './certification.mjs';

const pin=x=>x.repeat(64);
const lock={id:'synthetic-cert-test',registry:pin('a'),commitment:pin('b'),
  playerRollRoot:pin('c'),npcManifest:pin('d'),opensAt:200,closesAt:300,closedAt:301,
  playerRoll:3,politicalPopulation:8,npcParts:[{first:1,count:5,registered:4},{first:6,count:3,registered:2}]};
const box=(source,part,ballotRoot,registered,yes,no,invalid=0,blank=0)=>({source,part,ballotRoot,
  electionId:lock.id,registry:lock.registry,commitment:lock.commitment,counts:{registered,yes,no,invalid,blank}});
const p=box('player',0,pin('0'),3,0,2,0,1),a=box('political-npc',0,pin('1'),4,3,0),b=box('political-npc',1,pin('2'),2,1,1);

test('one person one vote, combining separately reconciled valid ballots only',()=>{
  const result=audit(lock,[a,p,b]);
  assert.equal(result.state,'complete');
  const c=result.certificate;
  assert.deepEqual(c.player,{registered:3,yes:0,no:2,invalid:0,blank:1,valid:2,cast:3,abstain:0});
  assert.deepEqual(c.politicalNpc,{registered:6,yes:4,no:1,invalid:0,blank:0,valid:5,cast:5,abstain:1});
  assert.deepEqual(c.combined,{registered:9,yes:4,no:3,invalid:0,blank:1,valid:7,cast:8,abstain:1});
  assert.equal(c.decision,'pass'); // 4 of 7 valid; not 4 of all 8 cast or all 9 registered.
  assert(Object.isFrozen(c)&&Object.isFrozen(c.receipts[0].counts));
});

test('strict majority: exact tie does not pass even with invalid and blank ballots',()=>{
  const tied=box('political-npc',0,pin('3'),4,2,0,1);
  const c=audit(lock,[b,p,tied]).certificate;
  assert.equal(c.combined.invalid,1);
  assert.equal(c.combined.valid,6);
  assert.equal(c.combined.yes,c.combined.no);
  assert.equal(c.decision,'does-not-pass');
});

test('zero turnout still requires explicit source and shard receipts; no valid votes are not a tie',()=>{
  const pending=audit(lock,[b]);
  assert.deepEqual(pending,{state:'incomplete',missing:{player:true,politicalNpc:[0]},certificate:null});
  const empty={...lock,playerRoll:0,npcParts:[{first:1,count:8,registered:0}]};
  const n0=box('political-npc',0,pin('e'),0,0,0);
  const p0=box('player',0,pin('f'),0,0,0);
  assert.equal(audit(empty,[n0]).state,'incomplete');
  assert.equal(audit(empty,[p0]).state,'incomplete');
  assert.equal(audit(empty,[n0,p0]).certificate.decision,'no-valid-ballots');
  const allAbstain=[box('player',0,pin('4'),3,0,0),box('political-npc',0,pin('5'),4,0,0),box('political-npc',1,pin('6'),2,0,0)];
  assert.equal(audit(lock,allAbstain).certificate.combined.abstain,9);
});

test('order and exact retries do not change certificate or SHA-256',async()=>{
  const l=audit(lock,[p,a,b]).certificate;
  const r=audit(lock,[b,a,a,{...p,counts:{...p.counts,valid:2,cast:3,abstain:0}},b]).certificate;
  assert.deepEqual(l,r);
  const digest=await evidenceDigest(l);
  assert.match(digest,/^[0-9a-f]{64}$/);
  assert.equal(digest,await evidenceDigest(r));
  const withDifferentRoot=audit(lock,[p,{...a,ballotRoot:pin('7')},b]).certificate;
  assert.notEqual(digest,await evidenceDigest(withDifferentRoot));
});

test('reject conflicting duplicate roots and tallies, not just a second count',()=>{
  assert.throws(()=>audit(lock,[p,a,{...a,ballotRoot:pin('8')},b]),/conflicting-duplicate/);
  assert.throws(()=>audit(lock,[p,a,{...a,counts:{...a.counts,yes:2}},b]),/conflicting-duplicate/);
});

test('reject a ballot-box root reused for a different nonempty shard, permit empty roots',()=>{
  assert.throws(()=>audit(lock,[p,a,{...b,ballotRoot:a.ballotRoot}]),/reused-nonempty-root/);
  const empty=[box('player',0,pin('5'),3,0,0),box('political-npc',0,pin('5'),4,0,0),box('political-npc',1,pin('5'),2,0,0)];
  assert.equal(audit(lock,empty).certificate.combined.cast,0);
});

test('reject arithmetic drift, turnout greater than registered, and forged abstention totals',()=>{
  const patch=counts=>[p,{...a,counts:{...a.counts,...counts}},b];
  for(const v of [-1,0.5,null,'3',Number.MAX_SAFE_INTEGER+1])
    assert.throws(()=>audit(lock,patch({yes:v})),/counts-integer/);
  assert.throws(()=>audit(lock,patch({yes:4,invalid:1})),/turnout-exceeds-roll/);
  for(const [key,val] of [['cast',4],['valid',4],['abstain',2]])
    assert.throws(()=>audit(lock,patch({[key]:val})),new RegExp(`claimed-${key}-mismatch`));
});

test('reject open, foreign-poll, stale-registry, wrong-source, and outside-part receipts',()=>{
  for(const closedAt of [undefined,299]) assert.throws(()=>audit({...lock,closedAt},[p,a,b]),/not-closed/);
  for(const bad of [{electionId:'other'},{registry:pin('9')},{commitment:pin('e')},{ballotRoot:'not-sha'}])
    assert.throws(()=>audit(lock,[p,{...a,...bad},b]),/receipt-frozen-binding/);
  for(const bad of [{source:'npc'},{source:'player',part:1},{part:2},{part:-1}])
    assert.throws(()=>audit(lock,[p,{...a,...bad},b]),/receipt-source-part/);
});

test('reject overlapping or incomplete partitions and per-shard eligibility mismatches',()=>{
  assert.throws(()=>audit({...lock,npcParts:[lock.npcParts[0],{...lock.npcParts[1],first:5}]},[p,a,b]),/frozen-part-range/);
  assert.throws(()=>audit({...lock,npcParts:[lock.npcParts[0]]},[p,a,b]),/frozen-range-gap/);
  assert.throws(()=>audit({...lock,politicalPopulation:7},[p,a,b]),/frozen-range-overflow/);
  // Opposite per-shard errors cannot cancel out to the correct national roll.
  assert.throws(()=>audit(lock,[p,{...a,counts:{...a.counts,registered:3}},{...b,counts:{...b.counts,registered:3}}]),/receipt-part-roll-mismatch/);
});
