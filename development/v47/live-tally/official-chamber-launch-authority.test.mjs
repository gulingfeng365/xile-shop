// Private synthetic data only. Node 24 native SQLite executes the unmodified D1 queries.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createOfficialChamberAuthority,chamberApprovalBytes} from './official-chamber-launch-authority.mjs';
import {createOfficialChamberAllocation} from './official-chamber-launch-allocation.mjs';
import {territoryManifestRoot,territoryApprovalBytes} from './chamber-directory.mjs';
import {createChamberSubjectTagger,chamberBallotLeaf} from './chamber-ballot-repository.mjs';
const file=x=>readFileSync(new URL(x,import.meta.url),'utf8');
const policy=JSON.parse(file('../civic/approved-ballot-policy.json'));
const hex=b=>Buffer.from(b).toString('hex');
const epoch=Date.UTC(2032,2,1),H=x=>x.repeat(64);
async function bench(t){
 const d=new DatabaseSync(':memory:');t.after(()=>d.close());
 d.exec('PRAGMA foreign_keys=ON; CREATE TABLE real_clock(ms INTEGER) STRICT; CREATE VIEW xile_real_instant AS SELECT ms real_ms FROM real_clock;');
 d.prepare('INSERT INTO real_clock VALUES (?)').run(epoch);
 d.exec(process.env.XILE_WORLD_CLOCK_SQL?readFileSync(process.env.XILE_WORLD_CLOCK_SQL,'utf8'):file('../../v44/core/world-clock.sql'));
 for(const name of ['chamber-directory','chamber-nomination-persistence','chamber-ballot-persistence','official-chamber-launch-actor','official-chamber-launch-authority'])d.exec(file(name+'.sql'));
 const time=n=>d.prepare('UPDATE real_clock SET ms=?').run(epoch+n/50);
 const db={prepare:sql=>({bind:(...args)=>({first:async()=>d.prepare(sql).get(...args),run:async()=>d.prepare(sql).run(...args)})})};
 const contest={id:'test-01',scopeId:'D',tier:'district',ruleVersion:policy.version,periodId:'P',directoryRevision:'V',rosterRevision:'R',
  frozenWorldMs:epoch,nominationOpensWorldMs:epoch+100,nominationClosesWorldMs:epoch+1000,pollsOpenWorldMs:epoch+1200,
  pollsCloseWorldMs:epoch+2000,termStartsWorldMs:epoch+2100,termEndsWorldMs:epoch+9000};
 const {id,scopeId,tier,ruleVersion,periodId,directoryRevision,rosterRevision,frozenWorldMs}=contest;
 d.prepare('INSERT INTO xile_chamber_contest VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  id,periodId,scopeId,tier,ruleVersion,rosterRevision,directoryRevision,frozenWorldMs,epoch+100,epoch+1000,epoch+1200,epoch+2000,epoch+2100,epoch+9000);
 const units=['federal','state','city','district'].map((tier,i)=>({tier,id:'ABCD'[i],parentId:'ABCD'[i-1]??null}));
 const manifest={format:'xile-official-territory-directory/1',revision:'V',version:1,basisDigest:H('5'),fromWorldMs:epoch,untilWorldMs:null,units};
 const directoryRoot=await territoryManifestRoot(manifest);
 d.prepare('INSERT INTO xile_official_territory_version VALUES (?,?,?,?)').run('V',1,directoryRoot,JSON.stringify(manifest));
 const privateKeys=new Map();
 async function key(role){
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const publicKey=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
  privateKeys.set(role,pair.privateKey);
  return {keyId:role,role,officialId:role,publicKey,notBeforeUtcMs:100,notAfterUtcMs:5000,revokedAtUtcMs:null};
 }
 const sign=async(role,msg)=>hex(await crypto.subtle.sign('Ed25519',privateKeys.get(role),msg));
 const approvalKeys=await Promise.all(['territory-registrar','election-auditor'].map(key));
 for(const {role,keyId} of approvalKeys){
  const msg=territoryApprovalBytes({revision:'V',root:directoryRoot,role,keyId,signedAtUtcMs:200});
  d.prepare('INSERT INTO xile_official_territory_approval VALUES (?,?,?,?,?)').run('V',role,keyId,200,await sign(role,msg));
 }
 const releaseKeys=await Promise.all(['custodian','auditor'].map(key));
 const data={},pins={};
 async function approve(value){
  const {kind,contestId}=value;
  const json=JSON.stringify(value);
  const digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json)));
  const signatures=await Promise.all(releaseKeys.map(async ({role,keyId})=>({keyId,signature:
   await sign(role,chamberApprovalBytes({contestId,kind,digest,role,keyId}))})));
  if(!pins[kind])d.prepare('INSERT INTO xile_chamber_release_pin VALUES(?,?,?)').run(contestId,kind,digest);
  data[kind]={json,signatures};pins[kind]={contestId,kind,digest,enabled:true,environment:'production',expiresAtUtcMs:2000};
  return digest;
 }
 const law={version:ruleVersion,tier,scopeId,seats:50,independentSeats:20,independentMethod:'highest-votes-v1',
  partyMethod:'sainte-lague-v1',tieMethod:'leave-unresolved-v1',ballotFormat:'one-of-two-v1',playerWeight:1,politicalNpcWeight:1};
 const eligibility={kind:'eligibility',contestId:id,contest,directoryRoot,rosterRoot:H('a'),playerIdentityRoot:H('b'),
  npcIdentityRoot:H('c'),distinctPrincipalAuditRoot:H('d'),law,franchise:{ruleVersion,minAgeYears:18,offsetMinutes:480,leapDay:'march-1'}};
 const eligibilityDigest=await approve(eligibility);
 const player={source:'player',cid:'P1',principalId:'U1',active:true},npc={source:'npc',cid:'PN000000001',principalId:'PN000000001',active:true};
 for(const a of [player,npc])d.prepare('INSERT INTO xile_chamber_history_head VALUES (?,1)').run(a.cid);
 const person=a=>({...a,alive:true,registered:true,bornWorldMs:Date.UTC(2000,1,7),homeUnitId:scopeId,voteTiers:[tier],candidateTiers:[tier]});
 const p=person(player),n={...person(npc),npcTier:'political'};
 const snap=({expectedRoot,...rest},rows)=>({...rest,verified:true,frozen:true,root:expectedRoot,rows});
 const input={db,memberTagKey:new Uint8Array(32).fill(42),votingTagKey:new Uint8Array(32).fill(43),readProof:q=>({...q,index:0,siblings:[]}),approvedPolicy:policy,approvalKeys,releaseKeys,readServerUtcMs:()=>300,
  readReleasePin:({kind})=>pins[kind],readPrivatePackage:({kind})=>data[kind],
  readApprovedRoster:q=>snap(q,[p,n].filter(x=>q.cids.includes(x.cid))),
  readPlayerIdentities:q=>snap(q,[{...player,uid:player.principalId,activeAtFreeze:true}]),
  readNpcIdentities:q=>snap(q,[{...npc,npcTier:n.npcTier,activeAtFreeze:true}]),
  readAffiliation:q=>({...q,affiliation:q.cid===p.cid?{kind:'party',approvedSlates:['alpha']}:{kind:'independent',approvedSlates:[]}}),
  authenticate:session=>session==='P'?player:session==='N'?npc:null,actorTagKey:new Uint8Array(32).fill(41)};
 const service=createOfficialChamberAuthority(input);
 time(100);
 const nominate=async()=>[
  await service.nominate(id,{lane:'party-list',slateId:'alpha',requestId:crypto.randomUUID()},'P'),
  await service.nominate(id,{lane:'reserved-independent',requestId:crypto.randomUUID()},'N')];
 async function seal({wrongPerson=false,disable=false}={}){
  const [x,y]=await nominate();assert(x.ok&&y.ok);
  time(1000);
  const context={contestId:id,scopeId,periodId,ruleVersion,directoryRevision,rosterRevision};
  const memberTagKey=new Uint8Array(32).fill(42);
  const tag=await createChamberSubjectTagger(memberTagKey);
  const leaf=async a=>chamberBallotLeaf({...a,context,subjectTag:await tag({...a,context})});
  const playerRoot=await leaf(player),npcRoot=await leaf(npc);
  d.prepare('INSERT INTO xile_chamber_ballot_basis VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(
   id,scopeId,ruleVersion,rosterRevision,directoryRevision,law.ballotFormat,playerRoot,npcRoot,1,1,1,1);
  d.prepare('INSERT INTO xile_chamber_ballot_party VALUES (?,?)').run(id,'alpha');
  d.prepare('INSERT INTO xile_chamber_ballot_independent VALUES (?,?)').run(id,y.nominationId);
  const pin={...context,tier,frozenWorldMs,playerRoot,npcRoot,players:1,npcs:1,partyCount:1,independentCount:1,ballotFormat:law.ballotFormat};
  const slate={contestId:id,kind:'slate',eligibilityDigest,pin,slates:[{id:'alpha',candidates:[{nominationId:x.nominationId,candidateId:p.cid}]}],
   independents:[{nominationId:y.nominationId,candidateId:n.cid}]};
  if(wrongPerson)slate.slates[0].candidates[0].candidateId='another';
  assert.throws(()=>d.prepare('INSERT INTO xile_chamber_ballot_seal VALUES (?,?)').run(id,epoch+1000),/slate_pin_required/);
  await approve(slate);
  d.prepare('INSERT INTO xile_chamber_ballot_seal VALUES (?,?)').run(id,epoch+1000);
  if(disable)pins.slate.enabled=false;
  time(1200);
  assert((await service.cast(id,{requestId:crypto.randomUUID(),partySlateId:'alpha'},'P')).ok);
  assert((await service.cast(id,{requestId:crypto.randomUUID(),independentNominationId:y.nominationId},'N')).ok);
  const allocate=createOfficialChamberAllocation({...input,resolveFrozenAuthority:service.resolveFrozenAuthority});
  assert.equal(await allocate(id),null);time(2000);
  return {allocate,slate};
 }
 return {d,id,approve,eligibility,data,pins,input,p,n,seal,service};
}

test('signed freeze to nominations, two mixed anonymous receipts and post-close Sainte-Laguë',async t=>{
 const {id,service,seal}=await bench(t);
 assert.deepEqual(await service.myEligibility(id,'P'),{contestId:id,eligible:true,candidate:true});
 const {allocate}=await seal(),r=await allocate(id);
 assert.equal(r.allocation.independent[0].candidateId,'PN000000001');
 assert.equal(r.allocation.party[0].seated[0].candidateId,'P1');
 assert.equal(r.allocation.party[0].quota,30);
 assert.equal(r.source.player.cast,1);assert.equal(r.source.npc.cast,1);
 assert.equal(r.allocation.certified,false);
});
test('no request-chosen CID, wrong affiliations, dead voters, background or missing identity',async t=>{
 const {service,id,p,n}=await bench(t);
 await assert.rejects(service.myEligibility(id,'unknown'),/no-active/);
 await assert.rejects(service.nominate(id,{cid:p.cid},'N'),/bad-nomination/);
 const denied=await service.nominate(id,{lane:'party-list',slateId:'alpha',requestId:crypto.randomUUID()},'N');
 assert.equal(denied.status,403);
 p.alive=false;assert.equal((await service.myEligibility(id,'P')).eligible,false);
 n.npcTier='background';assert.equal((await service.myEligibility(id,'N')).eligible,false);
 p.principalId='OTHER';await assert.rejects(service.myEligibility(id,'P'),/unreconciled-player/);
});
test('eligibility rejects signature changes, revoked pins and unconfirmed rules',async t=>{
 const {service,approve,eligibility,data,pins,id,input}=await bench(t);
 assert.throws(()=>createOfficialChamberAuthority({...input,approvedPolicy:{...policy,tiePolicy:null}}),/unapproved/);
 data.eligibility.signatures[0].signature='0'.repeat(128);
 await assert.rejects(service.myEligibility(id,'N'),/unverified-release/);
 await approve({...eligibility,law:{...eligibility.law,independentMethod:null}});
 await assert.rejects(service.myEligibility(id,'N'),/release-pin-changed/);
 pins.eligibility.environment='preview';
 await assert.rejects(service.myEligibility(id,'N'),/disabled/);
});
test('signed wrong person in ordered list rejected before any vote',async t=>{
 const {d,seal}=await bench(t);
 await assert.rejects(seal({wrongPerson:true}),/unavailable-nominee/);
 assert.equal(d.prepare('SELECT count(*) n FROM xile_chamber_ballot_receipt').get().n,0);
});
test('disabled slate blocks ballots',async t=>{
 const {d,seal}=await bench(t);
 await assert.rejects(seal({disable:true}),/release-disabled/);
 assert.equal(d.prepare('SELECT count(*) n FROM xile_chamber_ballot_receipt').get().n,0);
});
test('paired resignature cannot replace the law or slate after voting',async t=>{
 const {d,id,approve,seal,eligibility}=await bench(t);
 const {allocate,slate}=await seal();
 assert.throws(()=>d.exec("UPDATE xile_chamber_release_pin SET digest='x'"),/immutable/);
 assert.throws(()=>d.exec("DELETE FROM xile_chamber_release_pin"),/immutable/);
 assert.throws(()=>d.exec("INSERT OR REPLACE INTO xile_chamber_release_pin SELECT * FROM xile_chamber_release_pin"),/conflict/);
 const next=await approve({...eligibility,rosterRoot:H('8'),distinctPrincipalAuditRoot:H('a')});
 await approve({...slate,eligibilityDigest:next});
 await assert.rejects(allocate(id),/release-pin-changed/);
});
test('50x clock, withdrawal and stop fences rechecked',async t=>{
 const {d,id,seal}=await bench(t);
 const {allocate,slate}=await seal();
 d.prepare('INSERT INTO xile_chamber_nomination_end VALUES (?,2,?,?,?)').run(slate.independents[0].nominationId,epoch+2000,'withdrawn','ctr');
 await assert.rejects(allocate(id),/unavailable-nominee/);
 d.prepare('INSERT INTO xile_chamber_contest_stop VALUES (?,?,?)').run(id,epoch+2000,'confirmation');
 assert.equal(await allocate(id),null);
});

