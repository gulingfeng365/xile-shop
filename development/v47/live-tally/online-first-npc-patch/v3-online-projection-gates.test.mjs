// Exercises the actual narrow SQL, never the Cloudflare production database.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const db=new DatabaseSync(':memory:');
const id='c38-ref-00000000-0000-4000-8000-000000000003';
const source='c38-ref-00000000-0000-4000-8000-000000000005',legacy='c38-ref-00000000-0000-4000-8000-000000000006';
const H=x=>x.repeat(64),plan=H('1'),issue=H('2'),manifest=H('3'),authority=H('4'),crosswalk=H('5'),directory=H('6'),seal=H('7'),seed=H('8'),commit=H('9');
db.exec(`CREATE TABLE civic_elections(id PRIMARY KEY,kind,opens_at,closes_at);
CREATE TABLE civic_publications(election_id);
CREATE TABLE xile_ref_national_drafts(election_id);
CREATE TABLE xile_ref_owner_plan(election_id,plan_digest);
CREATE TABLE xile_ref_national_packages(election_id,manifest);
CREATE TABLE xile_ref_npc_v2_authority(contest_id,manifest_digest);
CREATE TABLE xile_ref_station_v3_online_release(election_id,plan_digest,issue_digest);
CREATE TABLE xile_ref_publication_approval(election_id,plan_digest,npc_manifest,clock_revision,utc_at_anchor,world_at_anchor,opens_at_game_ms,npc_registered,npc_plan_json);
CREATE TABLE xile_ref_publication_seal(election_id,plan_digest,clock_revision,published_at_game_ms);
CREATE TABLE xile_c38_v3_owner_form_intent(election_id,roster_id,npc_manifest,authority_pin,private_seed);
CREATE TABLE xile_ref_station_v3_owner_extension(election_id,plan_digest,issue_policy_digest,expires_at_utc_ms);
CREATE TABLE xile_ref_station_v3_issue_policy(election_id,plan_digest,issue_digest,npc_manifest,authority_pin,private_seed);
CREATE TABLE xile_ref_publication_revoked(election_id);
CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id);
CREATE TABLE xile_ref_crosswalk_v2_revoked_keys(key_id);
CREATE TABLE xile_ref_signer_revocation(key_id);
CREATE TABLE xile_ref_station_v3_evidence(election_id,kind,body);
CREATE TABLE xile_ref_station_v3_artifact(election_id,digest,body);
CREATE TABLE xile_ref_station_v3_projection_checkpoint(election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,part,digest,body,PRIMARY KEY(election_id,part));
CREATE TABLE xile_ref_station_v3_projection_candidate(election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,partition_root,digest,body);
CREATE TABLE legacy_fixture(election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,part_count,npc_registered);
CREATE VIEW xile_ref_station_v3_new_projection_context AS SELECT * FROM legacy_fixture;
`);
db.exec(readFileSync(new URL('./v3-online-station-evidence.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./v3-online-projection-gates.sql',import.meta.url),'utf8'));
const now=Date.now(),pub=now-10000,opens=pub+1000,closes=opens+1000,expires=now+10000;
const iso=n=>new Date(n).toISOString();
const insert=(name,args)=>db.prepare('INSERT INTO '+name+' VALUES('+args.map(()=>'?').join(',')+')').run(...args);
const common=[id,plan,manifest,crosswalk,directory],root=H('0');
const checkpoint=(i,fields=common)=>insert('xile_ref_station_v3_projection_checkpoint',[...fields,i,commit,'{}']);
const artifact=(mod={})=>insert('xile_ref_station_v3_artifact',[id,root,JSON.stringify({format:'xile-frozen-c38-station-partitions/3',id,
 npcManifest:manifest,crosswalkRoot:crosswalk,directoryRoot:directory,...mod})]);
const candidate=()=>insert('xile_ref_station_v3_projection_candidate',[...common,root,commit,'{"parts":500,"npcRegistered":4}']);
for(const [name,args] of Object.entries({
 civic_elections:[id,'referendum',iso(opens),iso(closes)],civic_publications:[id],xile_ref_national_drafts:[id],xile_ref_owner_plan:[id,plan],
 xile_ref_publication_approval:[id,plan,manifest,1,pub,100,50100,4,JSON.stringify(Array(500).fill(0))],
 xile_ref_npc_v2_authority:[source,authority],xile_ref_national_packages:[source,manifest],
 xile_ref_station_v3_online_release:[id,plan,issue],xile_c38_v3_owner_form_intent:[id,source,manifest,authority,seed],
 xile_ref_station_v3_owner_extension:[id,plan,issue,expires],xile_ref_station_v3_issue_policy:[id,plan,issue,manifest,authority,seed]
}))insert(name,args);
assert.throws(()=>checkpoint(0),/new independently signed unopened projection/);
assert.throws(artifact,/requires preopening authority/);
insert('xile_ref_publication_seal',[id,plan,1,100]);
assert.throws(()=>checkpoint(0),/new independently signed unopened projection/);
const body={binding:{format:'xile-c38-v3-online-derived-station-attestation/1',kind:'crosswalk',release:{
 id,planDigest:plan,onlineReleaseIssueDigest:issue,npcManifest:manifest,authorityPin:authority,partCount:500,npcRegistered:4,
 clockRevision:1,publishedAtUtcMs:pub,opensAtUtcMs:opens,closesAtUtcMs:closes,directoryRoot:directory,crosswalkRoot:crosswalk,
 publicationSealRoot:seal,processingExpiresAtUtcMs:expires}},payload:null,proofs:[
 {role:'directory',keyId:'p1',signedAtUtcMs:now,signature:'a'.repeat(128)},{role:'roll-witness',keyId:'w1',signedAtUtcMs:now,signature:'b'.repeat(128)}]};
insert('xile_ref_station_v3_online_evidence',[id,'crosswalk',plan,issue,seal,commit,JSON.stringify(body)]);
assert.throws(()=>checkpoint(0,[id,plan,manifest,H('a'),directory]),/new independently signed unopened projection/);
assert.throws(()=>checkpoint(500),/new independently signed unopened projection/);
assert.throws(()=>artifact({npcManifest:H('a')}),/requires preopening authority/);
artifact();
insert('xile_ref_station_v3_artifact',[id,H('a'),JSON.stringify(['xile-frozen-c38-station-partitions/3','page',crosswalk,0,[]])]);
assert.throws(candidate,/incomplete or late/);
insert('xile_ref_signer_revocation',['w1']);
assert.throws(()=>checkpoint(0),/new independently signed unopened projection/);
db.exec('DELETE FROM xile_ref_signer_revocation');
insert('xile_ref_npc_v2_authority_revoked',[source]);
assert.throws(()=>checkpoint(0),/new independently signed unopened projection/);
db.exec('DELETE FROM xile_ref_npc_v2_authority_revoked');
for(let part=0;part<500;part++)checkpoint(part);
candidate();
assert.equal(db.prepare('SELECT count(*) n FROM xile_ref_station_v3_projection_candidate').get().n,1);
insert('legacy_fixture',[legacy,plan,manifest,crosswalk,directory,500,4]);
checkpoint(0,[legacy,plan,manifest,crosswalk,directory]);
assert.equal(db.prepare('SELECT count(*) n FROM xile_ref_station_v3_projection_checkpoint').get().n,501);
console.log('online projection D1 gates: same signed crosswalk only post-close, no wrong roots, complete 500-partition path, revocations, preserved existing scheduled projection');
