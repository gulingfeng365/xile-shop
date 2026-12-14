import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {newAdministrativePublicationGate,publicationKeyDigest} from './publication-gate.mjs';
import {createReferendumPublicationRepository} from './referendum-publication-repository.mjs';
import {freezePlayerCivicBasis,newCivicPlayerProofProducer} from './player-proof.mjs';
import {newOfficialC38Routes} from './official-c38-route-composer.mjs';
import {newOfficialReferendumProgress} from './referendum-live-progress.mjs';
import {newReceiptVerifier} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newOfficialCertificateReader,newOfficialCertificateService} from './official-certificate.mjs';
import {canonicalNpcV2Preset,npcV2FrozenRollRoot,createNpcV2Receipt} from './npc-political-v2-receipt.mjs';
import {newNpcV2ReceiptSigner} from './npc-v2-count-runner.mjs';
import {NPC_POLITICAL_PROFILE_VERSION as version,ISSUE_AXES} from './npc-political-profile.mjs';
import {newNpcV2PrivateBallotVault} from './npc-v2-private-ballots.mjs';
const H=x=>x.repeat(64),hx=x=>Buffer.from(x).toString('hex'),cid=x=>'PN'+String(x).padStart(9,'0'),O='https://qa.example.test';
const id='c38-ref-qa-full-cycle', UTC=1797202250000,W=1798103600000,open=W+50000,close=W+150000;
const clock=serverMs=>({source:'xile_world_now',revision:1,anchorServerMs:UTC,anchorWorldMs:W,rate:50,serverMs,worldMs:W+(serverMs-UTC)*50});
const iso=t=>new Date(t).toISOString(),fmt='%Y-%m-%dT%H:%M:%fZ';
const schema=f=>readFileSync(f==='legacy-civic.sql'?(process.env.XILE_CIVIC_SCHEMA??new URL('../../elections/server/schema.sql',import.meta.url)):new URL(f,import.meta.url),'utf8');
const plan=Array.from({length:500},(_,i)=>({first:1+i*50000,count:50000,registered:i===0?2:0}));
const owner=Symbol('verified fixture owner'),registry=H('1'),identityRoot=H('2'),vaultRef='qa-synthetic-vault';
test('candidate API seals a new referendum and counts both sources before publishing the independently signed result',async t=>{
 let now=UTC;
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 s.function('strftime',{varargs:true},(format,value)=>{
  assert.equal(format,fmt);
  return value==='now'?iso(now):iso(Date.parse(value));
 });
 s.function('unixepoch',v=>{assert.equal(v,'subsec');return now/1000;});
 s.exec('PRAGMA foreign_keys=ON;');for(const f of ['legacy-civic.sql','schema.sql','certification-persistence.sql','referendum-publication-persistence.sql',
  'referendum-revocation-barrier.sql','npc-v2-private-ballots.sql','official-c38-player-cast-guard.sql'])s.exec(schema(f));
 const run=(q,...a)=>s.prepare(q).run(...a),get=(q,...a)=>s.prepare(q).get(...a)??null;
 const db={prepare(query){return{bind(...params){return {query,params,
  first:async()=>get(query,...params),all:async()=>({success:true,results:s.prepare(query).all(...params)}),run:async()=>({success:true,meta:run(query,...params)})};}};},
  withSession(){return this;},async batch(xs){s.exec('BEGIN');try {const a=xs.map(x=>({success:true,meta:run(x.query,...x.params)}));s.exec('COMMIT');return a;}catch(e){s.exec('ROLLBACK');throw e;}}};
 const cryptoKeys={};
 for(const name of ['player','political-npc','certifier']){
   const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']),pub=hx(await crypto.subtle.exportKey('raw',pair.publicKey));
   cryptoKeys[name]={scope:name,source:name,keyId:'qa-'+name,publicKey:pub,pair,algorithm:'Ed25519',active:true,revoked:false,privateInCustody:true,
      notBefore:UTC-1,notAfter:UTC+1000000,notBeforeEvidence:H('e'),custodianId:'qa-custodian-'+name};
   run('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)','qa-'+name,name,'Ed25519',pub,UTC-1,UTC+1000000);
 }
 const vault=newNpcV2PrivateBallotVault({keyId:'qa-vault',key:await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])});
 const receiptKeys=[cryptoKeys.player,cryptoKeys['political-npc']],verifier=newReceiptVerifier(receiptKeys);
 const signer=newNpcV2ReceiptSigner(cryptoKeys['political-npc'].keyId,cryptoKeys['political-npc'].pair.privateKey);
 const closeFns={db,receiptVerifier:verifier,gameNow:()=>clock(now).worldMs,utcNow:()=>now,certifierKeys:[cryptoKeys.certifier]};
 const certificate=newOfficialCertificateService({...closeFns,certifier:{keyId:cryptoKeys.certifier.keyId,publicKey:cryptoKeys.certifier.publicKey,
  sign:async bytes=>hx(await crypto.subtle.sign('Ed25519',cryptoKeys.certifier.pair.privateKey,bytes))}});
 const readCertificate=newOfficialCertificateReader({db,certifierKeys:[cryptoKeys.certifier]});
 const readClock=async()=>clock(now);
 const progress=newOfficialReferendumProgress({electionDb:db,readClock,receiptKeys,certificateReader:readCertificate});
 const playerRollKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
 const voters=['qa-voter-1','qa-voter-2','qa-voter-3'];
 const prepareCivic=(contest)=>{run('INSERT INTO civic_elections VALUES(?,?,?,?,?)',contest,'仅隔离联调','referendum',iso(UTC+1000),iso(UTC+3000));
  run('INSERT INTO civic_options VALUES(?,?,?,?)',contest,'choice-yes','赞成',1);run('INSERT INTO civic_options VALUES(?,?,?,?)',contest,'choice-no','反对',2);
  for(const v of voters)run('INSERT INTO civic_roll VALUES(?,?)',contest,v);
  run('INSERT INTO civic_publications(election_id) VALUES(?)',contest);};
 prepareCivic(id);prepareCivic('legacy-qa');
 const player=await freezePlayerCivicBasis({db,playerRollKey},id);
 const draft={contestId:id,registry,snapshotRoot:H('3'),identityRoot,population:25000000,frozenWorldMs:W,version,memoryRoot:H('4'),
  authorityPin:H('5'),proposalText:'是否增加虚构城市的住宅供给？',seed:H('6'),effects:[{axis:'housing',change:1,verified:true}]};
 const {commitment}=await canonicalNpcV2Preset(draft),frozen={...draft,commitment};
 const roster=await Promise.all(plan.map(async(x,part)=>({...x,root:await npcV2FrozenRollRoot({...frozen,part},part===0?[cid(1),cid(2)]:[])})));
 const manifest=H('7'),law={id:'xile-next-referendum-equal-v1',approved:true,official:true,digest:H('8'),playerWeight:1,politicalNpcWeight:1,
  validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',tie:'not-passed',zeroValid:'no-result'};
 const proposal={id,kind:'referendum',status:'approved',preview:false,approvalPin:H('9'),registry,commitment,
  eligibilityDigest:H('a'),lawDigest:law.digest,clockRevision:1,clockAnchorServerMs:UTC,clockAnchorWorldMs:W,opensAt:open,closesAt:close,scopeId:'national-qa'};
 const keys=Object.values(cryptoKeys),keyHash=await publicationKeyDigest(proposal,keys);
 const mode={verified:true,role:'superadmin',allowed:['publish-referendum']};
 const gate=newAdministrativePublicationGate({authorize:async session=>session===owner?mode:null,readProposal:async()=>proposal,readClock,
   readLaw:async()=>law,readTerritory:async()=>null,
   readVerifiedRosters:async()=>({verified:true,frozen:true,registry,commitment,pollId:id,clockRevision:1,frozenAt:W,
    eligibilityDigest:proposal.eligibilityDigest,scope:proposal.scopeId,player:{namespace:'account-uid',root:player.playerRollRoot,registered:3,distinct:3},
    politicalNpc:{namespace:'political-cid',root:manifest,registered:2,distinct:2,population:25000000,identityRoot,parts:roster}}),
   readSigningCustody:async()=>({approved:true,contestId:id,commitment,keys,approvals:['election-auditor','key-custodian'].map((role,i)=>({
    role,status:'approved',verified:true,keyHash,officialId:'qa-approval-'+i,digest:i?H('c'):H('b'),approvedAt:UTC}))})});
 const ticket=await gate.check(id,owner);assert.equal(ticket.ready,true,JSON.stringify(ticket));
 run('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
   id,ticket.planDigest,String(ticket.clockRevision),W,UTC,open,close,registry,commitment,player.playerRollRoot,manifest,3,2,25000000,JSON.stringify(plan),vaultRef);
 const publication=createReferendumPublicationRepository({db,gate,readClock});
 const api=newOfficialC38Routes({origin:O,progress,publisher:publication,authenticateOwner:async req=>req.headers.get('X-QA-Verified-Owner')==='fixture'?owner:null,
  readReleaseState:async()=>({confirmed:true,scope:'official-c38-joint-release',status:'enabled'})});
 const pub=(trusted=false)=>api(new Request(O+'/api/admin/governance/referendums/'+id+'/publish',{method:'POST',headers:{Origin:O,...(trusted?{'X-QA-Verified-Owner':'fixture'}:{})}}));
 const poll=action=>api(new Request(O+'/api/governance/referendums/'+id+'/'+action));
 const cast=(meeting,i,option)=>run('INSERT INTO civic_cast VALUES(?,?,?,?)',meeting,voters[i],i?H('b'):H('a'),option);
 assert.equal((await pub()).status,403);
 now=UTC+1000;
 assert.throws(()=>cast(id,0,'choice-yes'),/seal/);
 assert.doesNotThrow(()=>cast('legacy-qa',0,'choice-yes'));
 assert.equal(get('SELECT count(*) n FROM civic_receipts WHERE election_id=?',id).n,0);
 now=UTC; // isolated scenario resets before the scheduled publication test.
 assert.equal((await pub(true)).status,201);
 assert.equal((await pub(true)).status,200);
 assert.equal((await (await poll('result')).json()).phase,'scheduled');
 now=UTC+1000;
 cast(id,0,'choice-yes');cast(id,1,'choice-no');
 assert.throws(()=>cast(id,0,'choice-no'),/invalid receipt/);
 const x=await (await poll('progress')).json();assert.equal(x.phase,'open');assert.equal(x.player.yes,null);assert.equal(x.combined,null);
 await assert.rejects(certificate.close(id),/not-due/);
 now=UTC+3000;
 assert.throws(()=>cast(id,2,'choice-yes'),/invalid receipt|sealed active/);
 await certificate.close(id);
 const ingester=newOfficialReceiptIngest({db,verifier,gameNow:()=>clock(now).worldMs,utcNow:()=>now,privateBallotVault:vault,requireNpcArchive:true});
 const playerProof=newCivicPlayerProofProducer({db,playerRollKey,keyId:cryptoKeys.player.keyId,signingKey:cryptoKeys.player.pair.privateKey,
  loadFrozenPlan:async()=>({...player,registry,commitment,yesOption:'choice-yes',noOption:'choice-no'})});
 const signedPlayer=await playerProof.issueReferendum(id);
 assert.equal((await ingester(signedPlayer)).accepted,true);
 assert.equal((await ingester(signedPlayer)).accepted,false);
 assert.equal((await certificate.certify(id)).state,'awaiting-receipts');
 let firstArchive;
 const firstShard=await createNpcV2Receipt({frozen,shard:{...roster[0],part:0,rollRoot:roster[0].root},closesAt:close,closedAt:close,gameNow:()=>close,
  readVerifiedShard:async({pin})=>({verified:true,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,frozenWorldMs:W,rows:(function*(){
    for(let ordinal=1;ordinal<=50000;ordinal++){
      const c=cid(ordinal),eligible=ordinal<=2;
      yield {ordinal,cid:c,eligible,district:0,profile:eligible?{scope:'fictional-npc-only',cid:c,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,
       age:26,occupation:'教育',incomeBand:1,educationLevel:4,trustBp:5000,serviceBp:5000,participationBp:7999,
       party:{scope:'fictional-party',affinity:Object.fromEntries(ISSUE_AXES.map(axis=>[axis,0])),identificationBp:0},
       values:{scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000}}:null};
    }
  })()}),readVerifiedMemory:async({root})=>({verified:true,root,lookup:()=>({})}),
  capturePrivateBallots:async payload=>{firstArchive=await vault.seal(payload);}});
 assert.equal((await ingester(await signer.sign(firstShard),firstArchive)).accepted,true);
 assert.equal((await progress.read(id)).politicalNpc.postedParts,1);
 const publicProgress=await (await poll('progress')).json();
 assert.equal(publicProgress.politicalNpc.postedParts,undefined);assert.equal(publicProgress.stations,null);
 assert.equal((await (await poll('result')).json()).combined,undefined);
 // Remaining 499 slots are signed EMPTY CI receipts for publication plumbing;
 // the test does not simulate personalities on those 24,950,000 ordinals.
 for(let part=1;part<500;part++){
   const ballotRoot=hx(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['xile-fictional-npc-v2-receipt','ballot',id,frozen.seed,commitment,part,[]]))));
   const body={electionId:id,source:'political-npc',part,registry,commitment,ballotRoot,counts:{registered:0,yes:0,no:0,invalid:0,blank:0}};
   const archive=await vault.seal({receipt:body,count:50000,packed:new Uint8Array(12500)});
   assert.equal((await ingester(await signer.sign(body),archive)).accepted,true);
 }
 const awaiting=await (await poll('progress')).json();assert.equal(awaiting.phase,'counted-awaiting-certification');
 assert.equal((await (await poll('result')).json()).phase,'counting');
 const c=await certificate.certify(id);assert.equal(c.state,'certified');
 const r=await (await poll('result')).json();assert.equal(r.phase,'certified');
 assert.deepEqual(r.player,{registered:3,cast:2,valid:2,yes:1,no:1,invalid:0,blank:0,abstain:1});
 assert.equal(r.politicalNpc.registered,2);assert.equal(r.combined.yes,1+firstShard.counts.yes);assert.equal(r.combined.no,1+firstShard.counts.no);
 assert.equal(r.outcome,r.combined.yes>r.combined.no?'pass':'does-not-pass');
 assert.equal(get('SELECT count(*) n FROM xile_ref_npc_private_ballots').n,500);
 assert.equal(get('SELECT count(*) n FROM civic_receipts WHERE election_id=?','legacy-qa').n,1);
 assert.doesNotMatch(JSON.stringify(r),/PN[0-9]{9}|qa-voter|authorityPin|cipher|ballotRoot/);
 assert.throws(()=>run('INSERT INTO xile_ref_publication_revoked VALUES(?,?)',id,now),/certified referendum/);
});
