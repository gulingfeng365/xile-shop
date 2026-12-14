import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createV3OnlineStationEvidenceWarehouse} from './v3-online-station-evidence-d1.mjs';
import {createV3OnlineStationRoleSigner,createV3OnlineStationAttestationAuthority} from './v3-online-station-attestation.mjs';
const H=c=>c.repeat(64),hex=b=>Buffer.from(b).toString('hex');
const id='c38-ref-00000000-0000-4000-8000-000000000003';
const source='c38-ref-00000000-0000-4000-8000-000000000005';
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE civic_elections(id PRIMARY KEY,kind,opens_at,closes_at);
CREATE TABLE xile_ref_station_v3_online_release(election_id,plan_digest,issue_digest);
CREATE TABLE xile_ref_publication_approval(election_id,plan_digest,npc_manifest,clock_revision,utc_at_anchor,world_at_anchor,opens_at_game_ms);
CREATE TABLE xile_ref_publication_seal(election_id,plan_digest,clock_revision,published_at_game_ms);
CREATE TABLE xile_c38_v3_owner_form_intent(election_id,roster_id,npc_manifest,authority_pin,private_seed);
CREATE TABLE xile_ref_station_v3_owner_extension(election_id,plan_digest,issue_policy_digest,expires_at_utc_ms);
CREATE TABLE xile_ref_station_v3_issue_policy(election_id,plan_digest,issue_digest,npc_manifest,authority_pin,private_seed);
CREATE TABLE xile_ref_publication_revoked(election_id);
CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id);
CREATE TABLE xile_ref_crosswalk_v2_revoked_keys(key_id);
CREATE TABLE xile_ref_signer_revocation(key_id);`);
db.exec(readFileSync(new URL('./v3-online-station-evidence.sql',import.meta.url),'utf8'));
const wall=()=>db.prepare("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) now").get().now;
const pub=wall()-10000,open=pub+1000,close=open+1000,expires=close+100000;
let pin={id,phase:'npc-background',processingOnly:true,verified:true,published:true,publicationSealVerified:true,revoked:false,
 registry:H('1'),commitment:H('2'),planDigest:H('3'),onlineReleasePlanDigest:H('3'),npcManifest:H('4'),authorityPin:H('5'),
 snapshotRoot:H('6'),playerRollRoot:H('7'),frozenWorldMs:1,clockRevision:1,opensAtUtcMs:open,closesAtUtcMs:close,
 npcRegistered:19176433,playerRegistered:3,partCount:500,directoryRoot:H('8'),crosswalkRoot:H('9'),publicationSealRoot:H('a'),
 publishedAtUtcMs:pub,onlineReleaseIssueDigest:H('b'),processingExpiresAtUtcMs:expires,activeKeyIds:['d1','r1']};
for(const [name,args] of Object.entries({
 civic_elections:[id,'referendum',new Date(open).toISOString(),new Date(close).toISOString()],
 xile_ref_publication_approval:[id,pin.planDigest,pin.npcManifest,1,pub,123,123+50000],
 xile_c38_v3_owner_form_intent:[id,source,pin.npcManifest,pin.authorityPin,H('e')],
 xile_ref_station_v3_owner_extension:[id,pin.planDigest,pin.onlineReleaseIssueDigest,expires],
 xile_ref_station_v3_issue_policy:[id,pin.planDigest,pin.onlineReleaseIssueDigest,pin.npcManifest,pin.authorityPin,H('e')]
})){db.prepare('INSERT INTO '+name+' VALUES('+args.map(()=>'?').join(',')+')').run(...args);}
const store=createV3OnlineStationEvidenceWarehouse({prepare(s){return {bind(...args){return {first:async()=>db.prepare(s).get(...args),
 run:async()=>{db.prepare(s).run(...args);return {success:true};}};}};}});
const readPrimaryPin=async()=>({...pin,nowUtcMs:wall()});
const payload='{"stationPlan":"fixture_only"}';
const planRoot=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload)));
const readCandidate=async (kind,i,p)=>({verified:true,kind,id:i,release:p,...(kind==='crosswalk'?{}:{planRoot}),
 ...(kind==='station-plan'?{payload}:kind==='partitions'?{partitionRoot:H('c')}:{})});
const ks=await Promise.all(pin.activeKeyIds.map(async(keyId,i)=>{
 const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 return {key,role:{role:['directory','roll-witness'][i],keyId,custodianId:'c'+i,
  publicKey:hex(await crypto.subtle.exportKey('raw',key.publicKey)),notBeforeUtcMs:pub-1,notAfterUtcMs:expires+1,revokedAtUtcMs:null}};
}));
const roleKeys=ks.map(k=>k.role),signers=ks.map(({key,role})=>createV3OnlineStationRoleSigner({
 role:role.role,keyId:role.keyId,roleKeys,readPrimaryPin,readIndependentCandidate:readCandidate,
 enabled:true,signBytes:async x=>hex(await crypto.subtle.sign('Ed25519',key.privateKey,x))
}));
const authority=createV3OnlineStationAttestationAuthority({readPrimaryPin,readCandidate,roleKeys,...store});
const register=async kind=>authority.register(kind,id,await Promise.all(signers.map(f=>f(kind,id))));
await assert.rejects(register('crosswalk'),/exact active formal native release/);
db.prepare('INSERT INTO xile_ref_station_v3_online_release VALUES(?,?,?)').run(id,pin.planDigest,pin.onlineReleaseIssueDigest);
await assert.rejects(register('crosswalk'),/exact active formal native release/);
db.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)').run(id,pin.planDigest,1,123);
await assert.rejects(register('station-plan'),/requires independent crosswalk/);
await register('crosswalk');
await assert.rejects(register('partitions'),/requires same independent station plan/);
await register('station-plan');
db.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?)').run(source);
await assert.rejects(register('partitions'),/exact active formal native release/);
db.prepare('DELETE FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=?').run(source);
db.prepare('INSERT INTO xile_ref_signer_revocation VALUES(?)').run('r1');
await assert.rejects(register('partitions'),/exact active formal native release/);
db.prepare('DELETE FROM xile_ref_signer_revocation WHERE key_id=?').run('r1');
db.prepare('UPDATE xile_ref_station_v3_owner_extension SET expires_at_utc_ms=?').run(wall()-1);
await assert.rejects(register('partitions'),/exact active formal native release/);
db.prepare('UPDATE xile_ref_station_v3_owner_extension SET expires_at_utc_ms=?').run(expires);
await register('partitions');
assert.equal((await authority.read('partitions',id)).partitionRoot,H('c'));
assert.equal(db.prepare('SELECT count(*) c FROM xile_ref_station_v3_online_evidence').get().c,3);
assert.throws(()=>db.exec('DELETE FROM xile_ref_station_v3_online_evidence'),/immutable/);
assert.throws(()=>db.exec("UPDATE xile_ref_station_v3_online_evidence SET issue_digest='"+H('f')+"'"),/immutable/);
db.exec('PRAGMA recursive_triggers=OFF');
const original=db.prepare("SELECT * FROM xile_ref_station_v3_online_evidence WHERE kind='crosswalk'").get();
const replace=db.prepare("INSERT OR REPLACE INTO xile_ref_station_v3_online_evidence VALUES(?,?,?,?,?,?,?)");
assert.equal(replace.run(...Object.values(original)).changes,0);
const altered={...original,receipt:H('f')};
assert.throws(()=>replace.run(...Object.values(altered)),/immutable c38 v3 online evidence replacement/);
assert.deepEqual(db.prepare("SELECT * FROM xile_ref_station_v3_online_evidence WHERE kind='crosswalk'").get(),original);
console.log('D1-equivalent SQLite + real Ed25519: post-close exact seal, ordering, source/key revocations, expiry, immutable independent proof chain passed');
