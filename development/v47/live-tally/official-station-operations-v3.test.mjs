import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

import {MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,stationIdsV3,directoryRootV3} from './official-national-station-v3.mjs';
import {MAP_VERSION as V2,approvedSubdivisionDirectory} from './official-national-station-v2.mjs';
import {encodeStationRowsV3} from './official-station-compact-rows-v3.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2AuthorityDigest} from './npc-v2-snapshot-authority.mjs';
import {NPC_POLITICAL_PROFILE_VERSION} from './npc-political-profile.mjs';
import {createV3TurnoutAuthorityBridge} from './official-station-turnout-authority-v3.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {createC38StationProjectionV3,crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {LIVE_ROLL_V3,STATION_INDEX_V3,createV3StationAuthority,stationV3AttestationBytes,readV3Phase} from './official-national-station-authority-v3.mjs';
import {createV3StationEvidenceStore,stationV3IndexCandidate,stationV3IndexApprovalBytes,createVerifiedStationV3IndexReader} from './official-station-evidence-store-v3.mjs';
import {createV3PartitionVerifier,createV3PreOpenPartitionReview,createV3ClosedPartitionReader,createV3PublishedPartitionReader} from './official-r-launch-partition-reader-v3.mjs';
import {createVerifiedStationRuntimeDispatch,packVerifiedVersionedStationProof,unpackAuthenticatedVersionedStationProof} from './official-station-version-dispatch.mjs';
import {createPrivateV3CountProofStore,createV3CountProofRepository} from './official-station-count-proof-store-v3.mjs';

const h=x=>x.repeat(64),hex=a=>Buffer.from(a).toString('hex'),H=/^[a-f0-9]{64}$/;
const clock={now:Date.UTC(2090,0,1)},opens=clock.now+60000,closes=opens+120000;
const id='c38-ref-00000000-1111-2222-3333-444444444444',pinnedPart=500;
const ids=stationIdsV3(),cids=['PN040000001','PN040000002'];
const base=Date.UTC(2080,0,1),registry=h('1'),commitment=h('2'),snapshotRoot=h('3'),playerRollRoot=h('5'),planDigest=h('6');
const profileManifest={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text:'合成测试议题',worldMs:base,clockRevision:1,
 registry,identityRoot:h('7'),snapshotRoot,profileLogicDigest:h('e'),privateTraitsRoot:h('f'),memoryRoot:h('a'),population:25000002,
 model:NPC_POLITICAL_PROFILE_VERSION,effects:[{axis:'education',change:1}],approvedAtUtcMs:opens-90000,expiresAtUtcMs:closes+120000};
const authorityPin=await npcV2AuthorityDigest(profileManifest);
const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:base,clockRevision:1,eventHighWater:0,birthHighWater:2,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',population:25000002,districts:[0,1,2,3,4,5,6,7]};
fence.basisDigest=await c38EligibilityBasisDigest(fence);
const parts=Array.from({length:501},(_,part)=>({part,first:part*50000+1,count:part===500?2:50000,registered:part===500?2:0,
 rollRoot:(part+1).toString(16).padStart(64,'0')}));
parts[pinnedPart].rollRoot=await npcV2FrozenRollRoot({contestId:id,commitment,part:pinnedPart},cids);
const pkg=await encodeC38RollPackage({id,registry,commitment,snapshotRoot,authorityPin,identityRoot:h('7'),fence,parts});
const binding={id,registry,commitment,npcManifest:pkg.manifest,frozenWorldMs:base,snapshotRoot,authorityPin,playerRollRoot,planDigest,
 clockRevision:1,opensAtUtcMs:opens,closesAtUtcMs:closes,npcRegistered:2,playerRegistered:1,partCount:501};
binding.directoryRoot=await directoryRootV3();binding.crosswalkRoot=await crosswalkRootV3(binding);
function release(){return {...binding,verified:true,confirmed:true,ownerGrantVerified:true,packageVerified:true,rollKind:LIVE_ROLL_V3,
 sourceContestId:id,kind:'referendum',scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,environment:'production',preview:false,revoked:false,
 phase:'prepared-unopened',published:false,publicationSealVerified:false,closedAtUtcMs:null,activeKeyIds:['dir','wit']};}
function productionLikeFixture(){
 const db=new DatabaseSync(':memory:');clock.now=Date.UTC(2090,0,1);
 // Deterministic wall clock for this SQLite-only fixture, not the server clock.
 db.function('strftime',{varargs:true},(fmt,date,modifier)=>{
  assert.equal(fmt,'%Y-%m-%dT%H:%M:%fZ');
  if(date==='now')return new Date(clock.now).toISOString();
  assert.equal(modifier,'unixepoch');return new Date(Math.round(date*1000)).toISOString();
 });
 db.exec(`
 PRAGMA foreign_keys=ON;
 CREATE TABLE civic_elections(id TEXT PRIMARY KEY,kind TEXT,opens_at TEXT,closes_at TEXT);
 CREATE TABLE civic_publications(election_id TEXT);
 CREATE TABLE xile_ref_publication_approval(election_id TEXT,plan_digest TEXT,clock_revision TEXT,registry TEXT,commitment TEXT,
   npc_manifest TEXT,player_roll_root TEXT,player_registered INTEGER,npc_registered INTEGER,npc_plan_json TEXT);
 CREATE TABLE xile_ref_owner_plan(election_id TEXT,plan_digest TEXT);
 CREATE TABLE xile_ref_national_fences(election_id TEXT,fence_json TEXT);
 CREATE TABLE xile_ref_national_packages(election_id TEXT,manifest TEXT);
 CREATE TABLE xile_ref_npc_v2_authority(contest_id TEXT,manifest_digest TEXT,manifest_json TEXT);
 CREATE TABLE xile_ref_publication_seal(election_id TEXT,plan_digest TEXT);
 CREATE TABLE xile_ref_publication_revoked(election_id TEXT);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT);
 CREATE TABLE xile_new_referendum(id TEXT,end_ms INTEGER,closed_by_ms INTEGER);
 `);
 db.exec(readFileSync(new URL('./official-station-evidence-store-v3.sql',import.meta.url),'utf8'));
 const run=(sql,...a)=>db.prepare(sql).run(...a);
 run('INSERT INTO civic_elections VALUES(?,?,?,?)',id,'referendum',new Date(opens).toISOString(),new Date(closes).toISOString());
 run('INSERT INTO civic_publications VALUES(?)',id); // Reserved C38 draft quarantine row, not a publication seal.
 run('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?)',id,planDigest,'1',registry,commitment,pkg.manifest,playerRollRoot,1,2,JSON.stringify(pkg.plan));
 run('INSERT INTO xile_ref_owner_plan VALUES(?,?)',id,planDigest);
 run('INSERT INTO xile_ref_national_fences VALUES(?,?)',id,JSON.stringify(fence));
 run('INSERT INTO xile_ref_national_packages VALUES(?,?)',id,pkg.manifest);
 run('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?)',id,authorityPin,JSON.stringify({snapshotRoot}));
 const D={prepare:q=>({bind:(...v)=>({
  first:()=>db.prepare(q).get(...v),
  all:()=>({success:true,results:db.prepare(q).all(...v)}),
  run:()=>({success:true,meta:{changes:run(q,...v).changes}}),
 })})};
 return {D,db,run};
}
async function custody(sameOwner=false){
 const keys=[];
 for(const [i,role] of ['directory','roll-witness'].entries()){
  const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
  keys.push({role,keyId:i?'wit':'dir',custodianId:sameOwner?'same':i?'auditor':'registrar',privateKey:pair.privateKey,
    publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),notBeforeUtcMs:opens-100000,notAfterUtcMs:closes+100000,
    revokedAtUtcMs:null});
 }
 return keys;
}
const sign=async(keys,msg)=>Promise.all(keys.map(async k=>{
 const p={role:k.role,keyId:k.keyId,signedAtUtcMs:opens-1000};
 return {...p,signature:hex(await crypto.subtle.sign('Ed25519',k.privateKey,await msg(p)))};
}));
test('V3 exact attestations, frozen station index, reader and HMAC store through genuine synthetic new-poll phases',async t=>{
 const {D,db,run}=productionLikeFixture();t.after(()=>db.close());const data=createV3StationEvidenceStore(D);
 const keyring=await custody(), state=release();
 const readBoundRelease=async()=>({...state,nowUtcMs:clock.now});
 const readVerifiedV3StationPlan=createVerifiedStationV3IndexReader({readBoundRelease,readIndex:data.readIndex,roleKeys:keyring});
 const verifyPartition=createV3PartitionVerifier({readPrivatePackage:async()=>pkg.text,readPrivateArtifact:data.readArtifact});
 let rootCandidate;
 const verifyPartitionCandidate=createV3PreOpenPartitionReview({verifyPartition,readCandidateRoot:async()=>rootCandidate});
 const a=createV3StationAuthority({readBoundRelease,readAttestation:data.readAttestation,storeAttestation:data.storeAttestation,roleKeys:keyring,
  readVerifiedV3StationPlan,verifyPartitionCandidate});
 const bridge=createV3TurnoutAuthorityBridge({authority:a,readVerifiedV3StationPlan,readPrivatePackage:async()=>pkg.text,readPrivateArtifact:data.readArtifact,
  readPrivateIssuePolicy:async()=>({id,planDigest,npcManifest:pkg.manifest,authorityPin,verified:true,rollKind:LIVE_ROLL_V3,profileManifest,
   privateSeed:h('e'),optionIds:['option-1','option-2'],policyJson:JSON.stringify({options:2,labels:['支持','反对']})})});
 const signed=async(kind,approval)=>sign(keyring,p=>stationV3AttestationBytes({...p,kind,approval}));
 clock.now=opens-1000;
 await assert.rejects(a.prepare('partitions',id),/missing-independent-attestations/);
 const approval=await a.prepare('crosswalk',id),cross=signed('crosswalk',approval);
 assert.equal((await a.register('crosswalk',id,await cross)).verified,true);
 const compile=await createC38StationProjectionV3({...binding,readPrivatePackage:async()=>pkg.text,readApprovedFutureCrosswalk:a.readApprovedFutureCrosswalk,
   eligibility:{async readPart({part,visit}){
    assert.equal(part,pinnedPart);cids.forEach((cid,i)=>visit({cid,ordinal:25000001+i,eligible:true,station:i?127:0,district:i?7:0,
     stationOrigin:'birth',stationSourceRoot:h('f')}));
    return {...parts[part],basisDigest:fence.basisDigest};
   }}});
 const projected=await compile.projectPart(pinnedPart);
 const checkpoints=parts.map(({part})=>part===pinnedPart?projected:{...projected,part,memberRoot:h('8'),
   packed:encodeStationRowsV3([],{mode:'registered',source:'political-npc'})});
 const manifest=await compile.assemble(checkpoints);
 await data.storeArtifact(id,manifest.partitionRoot,manifest.text);
 const pin=await readV3Phase(readBoundRelease,id,'prepare');
 const plan=await stationV3IndexCandidate(pin,{format:STATION_INDEX_V3,mappingVersion:MAP_VERSION_V3,...binding,
   stations:[...ids,ONLINE_V3].map((id,i)=>({id,rollRoot:(i+1000).toString(16).padStart(64,'0'),
    registered:{politicalNpc:manifest.counts[i]??0,player:id===ONLINE_V3?1:0}}))});
 const planProofs=await sign(keyring,p=>stationV3IndexApprovalBytes({pin,planRoot:plan.planRoot,...p}));
 await data.storeIndex(pin,{...plan,proofs:planProofs});
 rootCandidate={...binding,rollKind:'historical-reference-audit',planRoot:plan.planRoot,partitionRoot:manifest.partitionRoot};
 await assert.rejects(a.prepare('partitions',id),/not-a-new-signed-plan-candidate/);
 rootCandidate.rollKind=LIVE_ROLL_V3;
 const partition=await a.prepare('partitions',id);
 await assert.rejects(a.register('partitions',id,await cross),/role-signature/);
 assert.equal((await a.register('partitions',id,await signed('partitions',partition))).partitionRoot,manifest.partitionRoot);
 const input={id,registry,commitment,planRoot:plan.planRoot,closedAtUtcMs:closes+10};
 const readClosed=createV3ClosedPartitionReader({authority:a,verifyPartition});
 await assert.rejects(readClosed(input),/verified-closed-phase-required/);
 await assert.rejects(bridge.readSealedContext(id),/verified-published-open-window-required/);
 clock.now=opens+100;state.phase='voting';state.published=true;state.publicationSealVerified=true;state.publishedAtUtcMs=opens-10;
 await assert.rejects(a.prepare('crosswalk',id),/preopening-phase-only/);
 run('INSERT INTO xile_ref_publication_seal VALUES(?,?)',id,planDigest);
 const readPublished=createV3PublishedPartitionReader({authority:a,verifyPartition});
 const pub=await readPublished(id);assert.equal(pub.partCount,501);assert.equal(pub.phase,'published');assert.equal(pub.clock,'wall-utc');
 assert.equal(pub.publishedAtUtcMs,opens-10);assert.equal(pub.parts.at(-1).registered,2);
 const coordinator=await bridge.readSealedContext(id), piece=await coordinator.readVerifiedPart(500);
 assert.equal(coordinator.mapVersion,MAP_VERSION_V3);assert.equal(coordinator.timing.publishedAt,opens-10);
 assert.equal(coordinator.totalParts,501);assert.equal(piece.digest,parts[500].rollRoot);assert.equal(piece.manifest.id,id);
 assert.deepEqual(piece.counts,pub.parts.at(-1).stations.map(s=>[s.id,s.registered]));
 assert.equal(piece.binding.election_id,id);assert.equal((await bridge.readCountContext(id,clock.now)).phase,'published');
 assert.equal(await coordinator.readVerifiedStationRegistration(piece.counts[0][0]),piece.counts[0][1]);
 assert.equal(await coordinator.readVerifiedStationRegistration(ids.find(s=>!piece.counts.some(x=>s===x[0]))),0);
 await assert.rejects(coordinator.readVerifiedStationRegistration(ONLINE_V3),/physical-station-only/);
 await assert.rejects(bridge.readCountContext(id,clock.now+1),/wall-observation-ahead-of-authority/);
 await assert.rejects(readClosed(input),/verified-closed-phase-required/);
 clock.now=closes+60000;state.phase='closed-sealed';state.closureSealVerified=true;state.closureSealRoot=h('9');state.closedAtUtcMs=input.closedAtUtcMs;
 run('INSERT INTO xile_new_referendum VALUES(?,?,?)',id,1000,1010);
 await assert.rejects(readPublished(id),/verified-published-open-window-required/);
 await assert.rejects(coordinator.readVerifiedPart(500),/verified-published-open-window-required/);
 const observation=await bridge.readCountContext(id,clock.now);assert.equal(observation.phase,'closed');
 assert.equal(observation.readVerifiedPart,undefined);
 assert.equal(await observation.readVerifiedStationRegistration(piece.counts[0][0]),piece.counts[0][1]);
 const closed=await readClosed(input);
 assert.equal(closed.stations.length,2081);assert.equal(closed.parts[501].registered,2);assert.equal(closed.parts[0].stations[0].id,ONLINE_V3);
 assert.equal(closed.clock,'wall-utc');assert.equal(await a.readClosedPhasePin(input).then(x=>x.closureSealRoot),h('9'));
 const proofStore=createPrivateV3CountProofStore(D);
 const checkpointKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign','verify']);
 let requests=0;
 const repo=createV3CountProofRepository({readClosedV3PartitionPlan:readClosed,refreshClosedPhase:a.readClosedPhasePin,store:proofStore,checkpointKey,
  readIndependentlyVerifiedContribution:async(_,p,part)=>{
   requests++;
   const old=p.parts[part+1], counts=registered=>({registered,yes:registered,no:0,blank:0,invalid:0});
   return {id,registry,commitment,planRoot:p.planRoot,closedAt:p.closedAtUtcMs,part,source:'political-npc',verified:true,
    verifiedAt:closes+42,memberRoot:old.memberRoot,rollRoot:old.rollRoot,partitionRoot:p.partitionRoot,progressDigest:h('b'),evidenceRoot:h('c'),
    counts:counts(old.registered),stations:old.stations.map(s=>({id:s.id,counts:counts(s.registered)}))};
  }});
 assert.deepEqual(await repo.checkpoint(input,pinnedPart),{part:pinnedPart,replayed:false});
 assert.deepEqual(await repo.checkpoint(input,pinnedPart),{part:pinnedPart,replayed:true});assert.equal(requests,1);
 const got=[];for await(const p of repo.readVerifiedContributions(input))got.push(p);
 assert.equal(got.length,1);assert.equal(got[0].counts.registered,2);assert.equal(got[0].counts.yes,2);
 assert.throws(()=>run("UPDATE xile_ref_station_v3_count_proof SET mac=mac"),/immutable/);
 assert.throws(()=>run("UPDATE xile_ref_station_v3_evidence SET body=body"),/immutable/);
 const raw=await proofStore.get(id,plan.planRoot,state.closureSealRoot,pinnedPart);
 const tampered=createV3CountProofRepository({readClosedV3PartitionPlan:readClosed,refreshClosedPhase:a.readClosedPhasePin,checkpointKey,
  store:{...proofStore,get:async()=>({...raw,payload:raw.payload.replace('"yes":2','"yes":1')})},readIndependentlyVerifiedContribution:async()=>{throw Error('must not re-count');}});
 await assert.rejects(tampered.checkpoint(input,pinnedPart),/cached-proof-mac/);
 run('INSERT INTO xile_ref_publication_revoked VALUES(?)',id);state.revoked=true;
 await assert.rejects(repo.checkpoint(input,pinnedPart),/not-a-verified-new-v3-release/);
});
test('phase rejects historical reference, old manifest, opened or closed-only state',async()=>{
 const base=release();
 const f=(values)=>async()=>({...base,nowUtcMs:opens-1000,...values});
 await assert.rejects(readV3Phase(f({rollKind:'historical-reference-audit'}),id,'prepare'),/not-a-verified-new-v3-release/);
 await assert.rejects(readV3Phase(f({sourceContestId:'c38-ref-12345678-1111-2222-3333-444444444444'}),id,'prepare'),/not-a-verified-new-v3-release/);
 await assert.rejects(readV3Phase(f({nowUtcMs:opens}),id,'prepare'),/preopening-phase-only/);
 await assert.rejects(readV3Phase(f({phase:'closed-sealed',published:true,nowUtcMs:closes+1,closedAtUtcMs:closes,
   publicationSealVerified:true,closureSealVerified:false,closureSealRoot:h('9')}),id,'closed'),/verified-closed-phase-required/);
});
test('version dispatch preserves the V1/V2 encodings and never falls back for V3 or an unknown version',()=>{
 const r={partitionRoot:h('1'),stations:[{id:'c38-station-001-1',counts:{registered:1,yes:1,no:0,blank:0,invalid:0}}]};
 const v1={verified:true,mappingVersion:'xile-national-station-policy-v1'},old=packVerifiedVersionedStationProof(r,v1);
 assert.equal(old,JSON.stringify(r));assert.deepEqual(unpackAuthenticatedVersionedStationProof(old,v1),r);
 const v2={verified:true,mappingVersion:V2,partitionRoot:r.partitionRoot,
  stationIds:approvedSubdivisionDirectory(SCOPE_V3,V2).slice(0,-1).map(s=>s.id)};
 const x=packVerifiedVersionedStationProof(r,v2);
 assert.match(x,/compact-proof\/2/);assert.deepEqual(unpackAuthenticatedVersionedStationProof(x,v2),r);
 assert.throws(()=>packVerifiedVersionedStationProof(r,{verified:true,mappingVersion:'xile-national-station-policy-v4'}),/unknown-mapping-version/);
 assert.throws(()=>unpackAuthenticatedVersionedStationProof(x,{verified:true,mappingVersion:MAP_VERSION_V3}),/signed-plan/);
 const variant=t=>({readClosed:()=>t,openCompiler:()=>t});
 const d=createVerifiedStationRuntimeDispatch({v1:variant('one'),v2:variant('two'),v3:variant('three')});
 const pin={id,registry,commitment,npcManifest:pkg.manifest,verified:true};
 const q={id,registry,commitment};
 assert.equal(d.readClosed({...pin,mappingVersion:V2},{...q,closedAt:12}),'two');
 assert.equal(d.readClosed({...pin,mappingVersion:MAP_VERSION_V3},{...q,closedAtUtcMs:23}),'three');
 assert.throws(()=>d.readClosed({...pin,mappingVersion:MAP_VERSION_V3},{...q,closedAt:12}),/explicit-v3-wall-utc/);
 assert.throws(()=>d.openCompiler({...pin,mappingVersion:V2},{...q,npcManifest:h('0')}),/wrong-npc-manifest/);
});
test('independent custodians cannot be replaced by two keys held by the same custodian',async()=>{
 const keys=await custody(true),clockNow=opens-1000,state=release();
 const a=createV3StationAuthority({readBoundRelease:async()=>({...state,nowUtcMs:clockNow}),
 readAttestation:async()=>null,storeAttestation:async()=>{throw Error('must not stage');},roleKeys:keys,
 readVerifiedV3StationPlan:async()=>null,verifyPartitionCandidate:async()=>null});
 const approval=await a.prepare('crosswalk',id);
 const proofs=await sign(keys,p=>stationV3AttestationBytes({...p,kind:'crosswalk',approval}));
 await assert.rejects(a.register('crosswalk',id,proofs),/role-proof-context/);
});
