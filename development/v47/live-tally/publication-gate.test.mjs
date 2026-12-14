import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {newAdministrativePublicationGate,newCanonicalPublicationClock,publicationKeyDigest} from './publication-gate.mjs';

const h=n=>n.toString(16).padStart(64,'0');
const id='isolated-poll';
async function fixture(kind='referendum'){
 const p={id,kind,status:'approved',preview:false,approvalPin:h(1),registry:h(2),commitment:h(3),eligibilityDigest:h(4),
  lawDigest:h(5),scopeId:'all',tier:'city',territoryId:'actual-city-a',territoryRoot:h(6),
  clockRevision:2,clockAnchorServerMs:100,clockAnchorWorldMs:3000,opensAt:6000,closesAt:11000};
 const c={source:'xile_world_now',revision:2,anchorServerMs:100,anchorWorldMs:3000,rate:50,serverMs:150,worldMs:5500};
 const a={verified:true,role:'superadmin',allowed:['publish-referendum','publish-assembly']};
 const law=kind==='assembly'?{approved:true,official:true,digest:p.lawDigest,id:'approved-city-rule',tier:'city',ballotFormat:'one-of-two-v1',playerWeight:1,politicalNpcWeight:1,
  franchise:h(7),nomination:h(8),tally:h(9),tieVacancy:h(10),terms:h(11)}
  :{approved:true,official:true,digest:p.lawDigest,id:'xile-next-referendum-equal-v1',playerWeight:1,politicalNpcWeight:1,
    validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',tie:'not-passed',zeroValid:'no-result'};
 const territory={official:true,root:p.territoryRoot,version:3,capacities:[150,50],
  lineage:[{id:'f',tier:'federal',parentId:null},{id:'s',tier:'state',parentId:'f'},
    {id:'actual-city-a',tier:'city',parentId:'s'}]};
 const r={verified:true,frozen:true,registry:p.registry,commitment:p.commitment,pollId:id,clockRevision:c.revision,
  frozenAt:5200,eligibilityDigest:p.eligibilityDigest,scope:kind==='assembly'?p.territoryId:p.scopeId,
  player:{namespace:'account-uid',root:h(12),registered:30,distinct:30},
  politicalNpc:{namespace:'political-cid',root:h(13),identityRoot:h(14),registered:1000,distinct:1000,population:25_000_000,
   parts:Array.from({length:500},(_,i)=>({first:1+i*50_000,count:50_000,registered:2,root:h(100+i)}))}};
 const custody={approved:true,contestId:id,commitment:p.commitment,keys:['player','political-npc','certifier'].map((scope,i)=>({
  scope,keyId:'signer-'+i,custodianId:'custodian-'+i,publicKey:h(15+i),algorithm:'Ed25519',active:true,revoked:false,
  privateInCustody:true,notBeforeEvidence:h(80+i),notBefore:100,notAfter:1000
 }))};
 const keyHash=await publicationKeyDigest(p,custody.keys);
 custody.approvals=['election-auditor','key-custodian'].map((role,i)=>({
   role,officialId:'approver-'+i,status:'approved',verified:true,keyHash,digest:h(18+i),approvedAt:125
 }));
 const readers={authorize:async()=>a,readProposal:async()=>p,readClock:async()=>({...c}),readLaw:async()=>law,
  readTerritory:async()=>territory,readVerifiedRosters:async()=>r,readSigningCustody:async()=>custody};
 return {p,c,a,law,territory,r,custody,readers,gate:newAdministrativePublicationGate(readers)};
}
test('approved combined referendum returns only privacy-safe readiness pins',async()=>{
 const f=await fixture(), result=await f.gate.check(id,{});
 assert.equal(result.ready,true);
 assert.match(result.planDigest,/^[0-9a-f]{64}$/);
 assert.equal(result.politicalNpcPopulation,25_000_000);
 assert.equal(result.scope,'readiness-only');
 assert.doesNotMatch(JSON.stringify(result),/custodian-|signer-|approver-/);
 assert.deepEqual(await f.gate.recheck(result,{}),result);
 f.p.approvalPin=h(29);
 assert.deepEqual((await f.gate.recheck(result,{})).codes,['readiness-plan-changed']);
});
test('fails closed without role, approved turnout law, exact unique electorates and distinct key approvals',async()=>{
 const f=await fixture();
 f.a.role='admin';assert.deepEqual((await f.gate.check(id,{})).codes,['permission-denied']);
 f.a.role='superadmin';f.law.playerWeight=2;f.r.player.distinct=29;f.custody.approvals[1].officialId=f.custody.approvals[0].officialId;
 const r=await f.gate.check(id,{});
 assert.equal(r.ready,false);
 assert.deepEqual(r.codes,['referendum-rule-not-approved-equal-vote','source-rosters-not-frozen-unique-and-complete','signing-key-custody-unapproved']);
});
test('every partition must completely cover the registered 25 million source without overlaps',async()=>{
 const f=await fixture();
 f.r.politicalNpc.parts[499].first--;
 assert.ok((await f.gate.check(id,{})).codes.includes('source-rosters-not-frozen-unique-and-complete'));
 f.r.politicalNpc.parts[499].first++;
 f.r.politicalNpc.parts[499].root=f.r.politicalNpc.parts[0].root;
 assert.ok((await f.gate.check(id,{})).codes.includes('source-rosters-not-frozen-unique-and-complete'));
});
test('canonical 50× rate and original clock anchor must remain unchanged during the check',async()=>{
 const f=await fixture();f.c.rate=6;
 assert.deepEqual((await f.gate.check(id,{})).codes,['canonical-50x-clock-required']);
 f.c.rate=50;f.p.clockRevision--;
 assert.deepEqual((await f.gate.check(id,{})).codes,['proposal-clock-revision-changed']);
 f.p.clockRevision++;
 let i=0;
 const gate=newAdministrativePublicationGate({...f.readers,readClock:async()=>({...f.c,revision:f.c.revision+i++})});
 assert.deepEqual((await gate.check(id,{})).codes,['clock-changed-during-readiness-check']);
});
test('tiered races need separately approved law and an official parent chain and seats',async()=>{
 const f=await fixture('assembly');assert.equal((await f.gate.check(id,{})).ready,true);
 f.territory.capacities=[31,0];
 f.territory.lineage[2].parentId='other-state';
 f.law.approved=false;
 assert.deepEqual((await f.gate.check(id,{})).codes,['assembly-election-law-unproven','official-tier-territory-unproven']);
});
test('actual canonical clock reader uses checked-in xile_world_now on its primary',async()=>{
 const db=new DatabaseSync(':memory:');
 const schema=process.env.XILE_WORLD_CLOCK_SCHEMA??new URL('../../v44/core/world-clock.sql',import.meta.url);
 db.exec(readFileSync(schema,'utf8'));
 const clock=newCanonicalPublicationClock({withSession(mode){assert.equal(mode,'first-primary');return this;},
  prepare(query){assert.match(query, /FROM xile_world_now/);return{first:async()=>db.prepare(query).get()};}});
 const c=await clock();
 assert.equal(c.rate,50);assert.equal(c.revision,1);
 assert.equal(c.worldMs,c.anchorWorldMs+(c.serverMs-c.anchorServerMs)*50);
});

test('only the confirmed one-choice ballot format and equal weights can become assembly law',async()=>{
 const f=await fixture('assembly');
 f.law.ballotFormat='dual-lane-v1';
 assert.ok((await f.gate.check(id,{})).codes.includes('assembly-election-law-unproven'));
 f.law.ballotFormat='one-of-two-v1'; f.law.politicalNpcWeight=2;
 assert.ok((await f.gate.check(id,{})).codes.includes('assembly-election-law-unproven'));
});

test('reject player electorates the current signed proof cannot certify',async()=>{
 for(const total of [0,1001]){
  const f=await fixture();f.r.player.registered=f.r.player.distinct=total;
  assert.ok((await f.gate.check(id,{})).codes.includes('source-rosters-not-frozen-unique-and-complete'));
 }
});

test('a single authenticated configured owner approves the national referendum without merging custody roles',async()=>{
 const f=await fixture(),ownerUid='real-owner-fixture';
 f.a.officialId=ownerUid;
 const readers={...f.readers,ownerUid};
 const gate=newAdministrativePublicationGate(readers);
 const x=f.custody.approvals[0];f.custody.approvalMode='single-owner-v1';f.custody.ownerUid=ownerUid;
 f.custody.ownerApproval={...x,officialId:ownerUid,role:'referendum-owner'};
 delete f.custody.approvals;
 assert.equal((await gate.check(id,{})).ready,true);
 f.a.officialId='different-admin';
 assert.ok((await gate.check(id,{})).codes.includes('signing-key-custody-unapproved'));
 f.a.officialId=ownerUid;f.custody.ownerApproval.keyHash=h(1000);
 assert.ok((await gate.check(id,{})).codes.includes('signing-key-custody-unapproved'));
 f.custody.ownerApproval.keyHash=x.keyHash;f.custody.keys[1].publicKey=f.custody.keys[0].publicKey;
 assert.ok((await gate.check(id,{})).codes.includes('signing-key-custody-unapproved'));
});

test('a national one-owner mode does not change independent chamber rules',async()=>{
 const f=await fixture('assembly'),ownerUid='owner-fixture';
 const gate=newAdministrativePublicationGate({...f.readers,ownerUid});
 assert.equal((await gate.check(id,{})).ready,true);
 const a=f.custody.approvals[0];f.custody.approvalMode='single-owner-v1';f.custody.ownerUid=ownerUid;
 f.custody.ownerApproval={...a,officialId:ownerUid,role:'referendum-owner'};
 delete f.custody.approvals;f.a.officialId=ownerUid;
 assert.ok((await gate.check(id,{})).codes.includes('signing-key-custody-unapproved'));
});
