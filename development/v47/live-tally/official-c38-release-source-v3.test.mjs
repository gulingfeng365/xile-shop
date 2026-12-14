import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createV3WallClosure} from './c38-v3-wall-closure.mjs';
import {createPrimaryV3OwnerExtensionReader} from './official-c38-v3-owner-extension-reader.mjs';
import {MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,stationIdsV3,directoryRootV3} from './official-national-station-v3.mjs';
import {crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {npcV2AuthorityDigest} from './npc-v2-snapshot-authority.mjs';
import {NPC_POLITICAL_PROFILE_VERSION} from './npc-political-profile.mjs';
import {LIVE_ROLL_V3,STATION_INDEX_V3,createV3StationAuthority,stationV3AttestationBytes,readV3Phase} from './official-national-station-authority-v3.mjs';
import {stationV3IndexCandidate,stationV3IndexApprovalBytes} from './official-station-evidence-store-v3.mjs';
import {createV3C38ReleaseProvider,v3OwnerExtensionBytes,v3PrivateIssuePolicyDigest,validateV3RoleScope} from './official-c38-release-source-v3.mjs';
import {createC38V3RoleSigner,PRIVATE_V3_MODE} from './official-c38-station-role-v3.mjs';

const hex=a=>Buffer.from(a).toString('hex'),buf=x=>Buffer.from(x,'hex'),copy=x=>structuredClone(x),h=x=>x.repeat(64);
const id='c38-ref-aaaaaaaa-1111-2222-3333-444444444444';
const unix=Date.UTC(2080,0,1),world=Date.UTC(2090,0,1),opens=unix+60000,closes=opens+120000;
const nowStart=opens-1000,clockRevision=1,expiry=closes+120000;
const registry=h('1'),commitment=h('2'),snapshotRoot=h('3'),playerRollRoot=h('4'),identityRoot=h('5'),planDigest=h('6'),releaseDigest=h('7');
const clockGame=x=>world+50*(x-unix);
const profile={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text:'测试：无实际选民',worldMs:world,clockRevision,registry,identityRoot,snapshotRoot,
 profileLogicDigest:h('a'),privateTraitsRoot:h('b'),memoryRoot:h('c'),population:25000000,model:NPC_POLITICAL_PROFILE_VERSION,
 effects:[{axis:'education',change:1}],approvedAtUtcMs:unix,expiresAtUtcMs:expiry};
const authorityPin=await npcV2AuthorityDigest(profile);
const f={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:world,clockRevision,eventHighWater:0,birthHighWater:0,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',population:25000000,districts:[0,1,2,3,4,5,6,7]};
f.basisDigest=await c38EligibilityBasisDigest(f);
const parts=Array.from({length:500},(_,part)=>({part,first:part*50000+1,count:50000,registered:0,rollRoot:(part+1).toString(16).padStart(64,'0')}));
const pkg=await encodeC38RollPackage({id,registry,commitment,identityRoot,snapshotRoot,authorityPin,fence:f,parts});
const npcManifest=pkg.manifest;
const binding={id,registry,commitment,planDigest,npcManifest,authorityPin,snapshotRoot,playerRollRoot,frozenWorldMs:world,clockRevision,
 opensAtUtcMs:opens,closesAtUtcMs:closes,npcRegistered:0,playerRegistered:0,partCount:500,directoryRoot:await directoryRootV3()};
binding.crosswalkRoot=await crosswalkRootV3(binding);
async function setup(t){
 const d=new DatabaseSync(':memory:');t.after(()=>d.close());const date={now:nowStart};
 d.function('unixepoch',word=>{assert.equal(word,'subsec');return date.now/1000;});
 d.function('strftime',{varargs:true},(fmt,word,mod)=>{
  assert.equal(fmt,'%Y-%m-%dT%H:%M:%fZ');
  if(word==='now')return new Date(date.now).toISOString();
  assert.equal(mod,'unixepoch');return new Date(Math.round(word*1000)).toISOString();
 });
 d.exec(`CREATE TABLE civic_elections(id TEXT PRIMARY KEY,kind TEXT,opens_at TEXT,closes_at TEXT);
 CREATE TABLE civic_publications(election_id TEXT);
 CREATE TABLE xile_ref_national_drafts(election_id TEXT);
 CREATE TABLE xile_ref_publication_approval(election_id TEXT,registry TEXT,commitment TEXT,clock_revision TEXT,utc_at_anchor INTEGER,
  world_at_anchor INTEGER,opens_at_game_ms INTEGER,closes_at_game_ms INTEGER,plan_digest TEXT,npc_manifest TEXT,player_roll_root TEXT,
  player_registered INTEGER,npc_registered INTEGER,npc_plan_json TEXT,vault_ref TEXT);
 CREATE TABLE xile_ref_owner_plan(election_id TEXT,plan_digest TEXT);
 CREATE TABLE xile_ref_national_fences(election_id TEXT,basis_digest TEXT,fence_json TEXT);
 CREATE TABLE xile_ref_national_packages(election_id TEXT,manifest TEXT,expires_utc_ms INTEGER,vault_ref TEXT);
 CREATE TABLE xile_ref_npc_v2_authority(contest_id TEXT,manifest_digest TEXT,manifest_json TEXT);
 CREATE TABLE xile_ref_publication_seal(election_id TEXT,plan_digest TEXT,clock_revision TEXT,published_at_game_ms INTEGER);
 CREATE TABLE xile_new_referendum(id TEXT,registry TEXT,commitment TEXT,player_roll INTEGER,npc_roll INTEGER,start_ms INTEGER,end_ms INTEGER,closed_by_ms INTEGER);
 CREATE TABLE xile_ref_publication_revoked(election_id TEXT);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT);
 CREATE TABLE xile_ref_crosswalk_v2_revoked_keys(key_id TEXT);
 CREATE TABLE xile_ref_signer_revocation(key_id TEXT);`);
 const run=(q,...v)=>d.prepare(q).run(...v);
 run('INSERT INTO civic_elections VALUES(?,?,?,?)',id,'referendum',new Date(opens).toISOString(),new Date(closes).toISOString());
 run('INSERT INTO civic_publications VALUES(?)',id); // Internal C38 quarantine registration, NOT a seal.
 run('INSERT INTO xile_ref_national_drafts VALUES(?)',id);
 run('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,registry,commitment,'1',unix,world,clockGame(opens),
   clockGame(closes),planDigest,npcManifest,playerRollRoot,0,0,JSON.stringify(pkg.plan),'c38-fixture-vault');
 run('INSERT INTO xile_ref_owner_plan VALUES(?,?)',id,planDigest);
 run('INSERT INTO xile_ref_national_fences VALUES(?,?,?)',id,f.basisDigest,JSON.stringify(JSON.parse(pkg.text).fence));
 run('INSERT INTO xile_ref_national_packages VALUES(?,?,?,?)',id,npcManifest,expiry,'c38-fixture-vault');
 run('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?)',id,authorityPin,JSON.stringify(profile));
 const D={prepare:q=>({bind:(...v)=>({first:()=>d.prepare(q).get(...v),all:()=>({success:true,results:d.prepare(q).all(...v)})})})};
 const chooseKeys=async()=>crypto.subtle.generateKey('Ed25519',true,['verify','sign']);
 const owner=await chooseKeys(),ownerPin={role:'referendum-owner',officialId:'test-owner',keyId:'test-owner-key',
  publicKey:hex(await crypto.subtle.exportKey('raw',owner.publicKey))};
 const privileges=[];
 for(const [i,role] of ['directory','roll-witness'].entries()){
  const kp=await chooseKeys();privileges.push({role,keyId:i?'fixture-witness':'fixture-directory',
   publicKey:hex(await crypto.subtle.exportKey('raw',kp.publicKey)),custodianId:'test-custodian-'+i,
   notBeforeUtcMs:unix,notAfterUtcMs:expiry+1000,revokedAtUtcMs:null,privateKey:kp.privateKey});
 }
 const pins=privileges.map(({privateKey,...p})=>p);
 const oldPins=pins.map(({role,keyId,publicKey})=>({role,keyId,publicKey}));
 const roleScope=await validateV3RoleScope(oldPins,pins);
 const issue={id,planDigest,npcManifest,authorityPin,optionIds:['yes','no'],privateSeed:h('a'),policyJson:JSON.stringify({options:2,mode:'yes-no'})};
 const ext={format:'xile-station-v3-owner-extension/1',id,ownerKeyId:ownerPin.keyId,ownerReleaseDigest:releaseDigest,
   roleScopeDigest:roleScope.roleScopeDigest,issuePolicyDigest:await v3PrivateIssuePolicyDigest(issue),approvedAtUtcMs:opens-2000,expiresAtUtcMs:expiry};
 ext.signature=hex(await crypto.subtle.sign('Ed25519',owner.privateKey,v3OwnerExtensionBytes({ownerPin,release:binding,...ext})));
 const counters={draftReads:0,pendingReads:0,closureReads:0};
 const ctl={ext,issue,closure:false,release:true};
 const create=()=>createV3C38ReleaseProvider({db:D,ownerPin,roleScope,draftService:{async readBoundDraft(){
   counters.draftReads++;return {id,kind:'referendum',opensAt:new Date(opens).toISOString(),closesAt:new Date(closes).toISOString(),
    playerRollRoot,playerRoll:0,clockRevision,opensAtGameMs:clockGame(opens),closesAtGameMs:clockGame(closes)};}},
  rollEvidence:{async readPrivatePackage(){return pkg.text;},async readUniquenessCertificate(){
   return {id,registry,commitment,manifest:npcManifest,identityRoot,basisDigest:f.basisDigest,parts:500,scanned:25000000,distinctRegistered:0,signature:'a'.repeat(128)};
  },async readPendingPackage(){counters.pendingReads++;return {id,manifest:npcManifest,vaultRef:'c38-fixture-vault',expiresAtUtcMs:expiry};}},
  async readVerifiedC38OwnerRelease(){return ctl.release?{id,confirmed:true,approvalMode:'single-owner-v1',ownerUid:ownerPin.officialId,
   status:'enabled',environment:'production',preview:false,planDigest,releaseDigest,npcAuthorityDigest:authorityPin,expiresAtUtcMs:expiry}:null;},
  async readOwnerV3Extension(){return ctl.ext;},
  async readVerifiedWallClosure(x){
   assert.equal(x,id);counters.closureReads++;
   if(ctl.wallRead)return ctl.wallRead(x);
   return ctl.closure?{...pick(binding,['id','registry','commitment','planDigest','opensAtUtcMs','closesAtUtcMs']),clock:'wall-utc',
    verified:true,closedAtUtcMs:closes+5,closureSealRoot:h('f'),onlineSealRoot:h('a'),attendanceRoot:h('b')}:null;
  },
  async readPrivateIssuePolicy(){return copy(ctl.issue);}
 });
 const publish=()=>{
  date.now=opens+1000;
  run('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,planDigest,'1',clockGame(opens-5));
  run('INSERT INTO xile_new_referendum VALUES(?,?,?,?,?,?,?,?)',id,registry,commitment,0,0,clockGame(opens),clockGame(closes),null);
 };
 const close=()=>{
  date.now=closes+5000;
  run('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?',clockGame(closes+5),id);
 };
 return {date,d,D,run,ctl,counters,create,publish,close,privileges,pins,roleScope,oldPins};
}
const pick=(x,k)=>Object.fromEntries(k.map(y=>[y,x[y]]));

test('production-shaped provider distinguishes quarantine draft, wall-window publication and independent true closure',async t=>{
 const x=await setup(t),p=x.create();
 const prep=await p.readBoundRelease(id);assert.equal(prep.phase,'prepared-unopened');assert.equal(prep.published,false);
 assert.equal(x.counters.draftReads,1);assert.equal(x.counters.pendingReads,1);
 const issue=await p.readVerifiedPrivateIssuePolicy(id,{planDigest,npcManifest,authorityPin});
 assert.equal(issue.verified,true);assert.equal(issue.optionIds.length,2);assert.equal(issue.profileManifest.id,id);
 x.ctl.issue.privateSeed=h('d');await assert.rejects(p.readVerifiedPrivateIssuePolicy(id,{planDigest,npcManifest,authorityPin}),/not-owner-pinned-private-policy/);
 x.ctl.issue.privateSeed=h('a');
 const counts=copy(x.counters);x.publish();
 const q=await p.readBoundRelease(id);assert.equal(q.phase,'voting');assert.equal(q.publishedAtUtcMs,opens-5);
 assert.equal(x.counters.draftReads,counts.draftReads);assert.equal(x.counters.pendingReads,counts.pendingReads);
 x.close();await assert.rejects(p.readBoundRelease(id),/no-independent-wall-closure/);
 x.ctl.closure=true;
 const close=await p.readBoundRelease(id);assert.equal(close.phase,'closed-sealed');assert.equal(close.closedAtUtcMs,closes+5);
 assert.equal(close.closureSealRoot,h('f'));
 x.run('INSERT INTO xile_ref_publication_revoked VALUES(?)',id);
 await assert.rejects(p.readBoundRelease(id),/no-live-bound-c38-release/);
});
test('a V2 owner release and historical statistics cannot substitute the exact new V3 owner extension',async t=>{
 const x=await setup(t),p=x.create(),old=x.ctl.ext;
 x.ctl.ext=null;await assert.rejects(p.readBoundRelease(id),/missing-per-contest-v3-authorization/);
 x.ctl.ext={...old,issuePolicyDigest:h('0')};await assert.rejects(p.readBoundRelease(id),/invalid-v3-owner-mode-proof/);
 x.ctl.ext={...old,roleScopeDigest:h('0')};await assert.rejects(p.readBoundRelease(id),/missing-per-contest-v3-authorization/);
 x.ctl.ext=old;
 await assert.rejects(p.readBoundRelease('ref-0fdd478a-4707-403d-9799-46f222f51564'),/exact-new-c38-contest/);
 x.run('INSERT INTO xile_ref_crosswalk_v2_revoked_keys VALUES(?)','fixture-directory');
 await assert.rejects(p.readBoundRelease(id),/inactive-v3-role/);
});
test('three fixed role RPCs use explicit independently scoped custody and never sign a client-provided message',async t=>{
 const x=await setup(t),p=x.create(),stored=new Map();
 const pin=await readV3Phase(p.readBoundRelease,id,'prepare');
 const raw={format:STATION_INDEX_V3,mappingVersion:MAP_VERSION_V3,...pin,stations:[...stationIdsV3(),ONLINE_V3].map((id,i)=>({id,
  rollRoot:(i+500).toString(16).padStart(64,'0'),registered:{player:0,politicalNpc:0}}))};
 const plan=await stationV3IndexCandidate(pin,raw);
 const a=createV3StationAuthority({readBoundRelease:p.readBoundRelease,readPrecertificateRelease:p.readPrecertificateRelease,
  readAttestation:async(id,k)=>stored.get(k),storeAttestation:async v=>{stored.set(v.kind,v);},roleKeys:x.roleScope.pins,
  readVerifiedV3StationPlan:async()=>({...raw,planRoot:plan.planRoot,verified:true}),
  verifyPartitionCandidate:async()=>({verified:true,rollKind:LIVE_ROLL_V3,...pin,planRoot:plan.planRoot,partitionRoot:h('b')})});
 let reads=0;
 const build=async(k,scope=PRIVATE_V3_MODE)=>{
  const secret=hex(await crypto.subtle.exportKey('pkcs8',k.privateKey));
  const env={ENVIRONMENT:'production',XILE_C38_STATION_CONTROL:'verified-owner-release-only/1',XILE_C38_V3_STATION_CONTROL:scope,
   C38_CROSSWALK_ROLE:k.role,C38_CROSSWALK_KEY_ID:k.keyId,get C38_CROSSWALK_PRIVATE_KEY(){reads++;return secret;}};
  return createC38V3RoleSigner({env,roleScope:x.roleScope,readBoundRelease:p.readBoundRelease,authority:a,
   readIndependentlyVerifiedIndexCandidate:async()=>({...pin,...plan,format:STATION_INDEX_V3,rollKind:LIVE_ROLL_V3,verified:true})});
 };
 await assert.rejects(build(x.privileges[0],'wrong-or-missing'),/dedicated-v3-role-scope-required/);assert.equal(reads,0);
 const two=await Promise.all(x.privileges.map(k=>build(k)));
 assert.throws(()=>two[0].attestCrosswalk(id,h('1')),/one-exact-new-contest-only/);assert.equal(reads,0);
 const proofs=await Promise.all(two.map(r=>r.attestCrosswalk(id)));assert.equal(proofs.length,2);
 await a.register('crosswalk',id,proofs);
 const idx=await two[0].attestStationPlan(id),key=x.privileges[0];
 assert.ok(await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',buf(key.publicKey),'Ed25519',false,['verify']),
  buf(idx.signature),stationV3IndexApprovalBytes({pin,planRoot:plan.planRoot,...idx})));
 const partProofs=await Promise.all(two.map(s=>s.attestPartitions(id)));
 assert.equal((await a.register('partitions',id,partProofs)).partitionRoot,h('b'));
 const prior=await a.prepare('partitions',id),wire=await stationV3AttestationBytes({kind:'partitions',approval:prior,...partProofs[0]});
 assert.equal(await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',buf(key.publicKey),'Ed25519',false,['verify']),
  buf(proofs[0].signature),wire),false);
 x.publish();
 await assert.rejects(two[0].attestCrosswalk(id),/preopening-phase-only/);
 const signer=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 let seal=null;
 const wall=createV3WallClosure({readOfficialPublication:a.readPublicationPinForWallSeal,
  readFrozenParticipation:async plan=>({id:plan.id,verified:true,closesAtUtcMs:plan.closesAtUtcMs,planDigest:plan.planDigest,
   onlineSealRoot:h('e'),attendanceRoot:h('d')}),
  readNowUtcMs:async()=>x.date.now,readSeal:async()=>seal,putSeal:async s=>{seal=s;},
  trust:[{role:'wall-close-certifier',keyId:'fixture-wall-certifier',publicKey:hex(await crypto.subtle.exportKey('raw',signer.publicKey)),
   notBeforeUtcMs:unix,notAfterUtcMs:expiry,revokedAtUtcMs:null}],
  activeSigner:{keyId:'fixture-wall-certifier',signBytes:async b=>hex(await crypto.subtle.sign('Ed25519',signer.privateKey,b))}});
 x.ctl.wallRead=wall.readV3WallClose;
 await assert.rejects(wall.close(id),/not-at-verified-wall-cutoff/);
 x.close();
 const before=x.counters.closureReads;
 const gate=await a.readPublicationPinForWallSeal(id);
 assert.equal(x.counters.closureReads,before);
 assert.equal(gate.planRoot,plan.planRoot);assert.equal(gate.partitionRoot,h('b'));
 assert.equal(gate.publishedAtUtcMs,opens-5);assert.equal(gate.closesAtUtcMs,closes);
 assert.match(gate.publicationSealRoot,/^[a-f0-9]{64}$/);
 const sealed=await wall.close(id);
 assert.equal(x.counters.closureReads,before);assert.equal(sealed.planDigest,planDigest);
 const after=await p.readBoundRelease(id);
 assert.equal(after.phase,'closed-sealed');assert.equal(after.closureSealRoot,sealed.closureSealRoot);
 assert.equal(after.publicationSealRoot,gate.publicationSealRoot);
 assert.equal(x.counters.closureReads,before+1);
});
test('role reuse requires exact existing public key pins and genuinely separate custodians',async t=>{
 const x=await setup(t);
 await assert.rejects(validateV3RoleScope(x.oldPins,x.pins.map((p,i)=>({...p,publicKey:i?h('0'):p.publicKey}))),/explicit-role-scope-pin/);
 await assert.rejects(validateV3RoleScope(x.oldPins,x.pins.map(p=>({...p,custodianId:'one-custodian'}))),/independent-v3-role-custody/);
});

test('signed V3 extension storage is read-only and distinct from formal publication',async t=>{
 const x=await setup(t),v=x.ctl.ext;
 x.d.exec(readFileSync(new URL('./official-c38-v3-owner-extension.sql',import.meta.url),'utf8'));
 const read=createPrimaryV3OwnerExtensionReader(x.D);
 assert.equal(await read(id),null);
 x.run('INSERT INTO xile_ref_station_v3_owner_extension VALUES(?,?,?,?,?,?,?,?,?)',id,planDigest,v.ownerKeyId,v.ownerReleaseDigest,
  v.roleScopeDigest,v.issuePolicyDigest,v.approvedAtUtcMs,v.expiresAtUtcMs,v.signature);
 assert.deepEqual(await read(id),v);
 assert.throws(()=>x.run('UPDATE xile_ref_station_v3_owner_extension SET signature=signature'),/immutable/);
 await assert.rejects(read(id,v.signature),/one-exact-contest/);
 x.publish();assert.deepEqual(await read(id),v);
 x.run('INSERT INTO xile_ref_publication_revoked VALUES(?)',id);assert.equal(await read(id),null);
});
