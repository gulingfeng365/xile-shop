import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {signNativeV3Issue} from './official-native-v3-signing.mjs';
const id='c38-ref-00000000-0000-4000-8000-000000000001', owner='00000000-0000-4000-8000-000000000002', h=n=>n.toString(16).padStart(64,'0'), now=Date.now();
const opens=now+60000,closes=now+180000,expires=now+600000,world=now+5000000,sha=b=>Buffer.from(b).toString('hex');
async function make(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE xile_ref_publication_approval(election_id,plan_digest,npc_manifest,commitment,npc_registered,player_registered,utc_at_anchor,world_at_anchor,opens_at_game_ms,closes_at_game_ms);
 CREATE TABLE xile_ref_owner_custody(election_id,approved_at);CREATE TABLE xile_c38_v3_owner_form_intent(election_id,request_digest,private_seed);
 CREATE TABLE xile_ref_station_v3_issue_policy(election_id PRIMARY KEY,plan_digest,npc_manifest,authority_pin,issue_digest,option_ids_json,private_seed,policy_json);
 CREATE TABLE xile_ref_station_v3_owner_extension(election_id PRIMARY KEY,plan_digest,owner_key_id,owner_release_digest,role_scope_digest,issue_policy_digest,approved_at_utc_ms,expires_at_utc_ms,signature);`);
 db.prepare('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,h(1),h(2),h(3),2,1,now,world,world+50*(opens-now),world+50*(closes-now));
 db.prepare('INSERT INTO xile_ref_owner_custody VALUES(?,?)').run(id,now);
 db.prepare('INSERT INTO xile_c38_v3_owner_form_intent VALUES(?,?,?)').run(id,h(4),h(5));
 const d={prepare(sql){return {bind(...v){const q=db.prepare(sql);return {first:async()=>q.get(...v),run:async()=>{q.run(...v);return {success:true}}}}};},async batch(rows){db.exec('BEGIN');try{const out=[];for(const x of rows)out.push(await x.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const ownerPin={role:'referendum-owner',keyId:'fixture-owner',officialId:owner,publicKey:sha(await crypto.subtle.exportKey('raw',kp.publicKey))};
 const roles=[{role:'directory',keyId:'fixture-dir',custodianId:'d',publicKey:h(10),notBeforeUtcMs:now-100,notAfterUtcMs:expires+10,revokedAtUtcMs:null},{role:'roll-witness',keyId:'fixture-roll',custodianId:'w',publicKey:h(11),notBeforeUtcMs:now-100,notAfterUtcMs:expires+10,revokedAtUtcMs:null}];
 const args={env:{ELECTIONS:d,XILE_ELECTION_DB:d,XILE_C38_STATION_PINS:JSON.stringify(roles),XILE_C38_V3_STATION_ROLE_SCOPE:JSON.stringify(roles)},id,pins:{owner:ownerPin},
 verifiedOwnerRelease:{id,ownerUid:owner,confirmed:true,environment:'production',preview:false,npcAuthorityDigest:h(6),planDigest:h(1),releaseDigest:h(7)},
 vetted:{proposal:{id,proposalText:'隔离用住房议题',registry:h(8),commitment:h(3),npcManifest:h(2),authorityPin:h(6),snapshotRoot:h(9),playerRollRoot:h(12),frozenWorldMs:world,clockRevision:1},
 authorityManifest:{text:'曾经的议题',effects:[]},privateSeed:h(5),requestDigest:h(4),optionIds:['option-1','option-2'],options:['赞成','反对'],expiresAtUtcMs:expires,rosters:{politicalNpc:{parts:Array(500)}}},ownerKey:kp.privateKey,issued:true};
 return {db,args};
}
test('isolated owner signs one exact V3 issue, verified replay does not reseed',async()=>{
 const {db,args}=await make();const out=await signNativeV3Issue(args);assert.equal(out.authorized,true);assert.equal(out.published,false);
 const first=db.prepare('SELECT private_seed,policy_json FROM xile_ref_station_v3_issue_policy').get();
 assert.equal(first.private_seed,h(5));assert.equal(JSON.parse(first.policy_json).topic,'隔离用住房议题');
 assert.equal((await signNativeV3Issue(args)).authorized,true);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_ref_station_v3_owner_extension').get().n,1);
});
test('cannot sign changed request or unauthorized existing owner release',async()=>{
 const {db,args}=await make();await assert.rejects(signNativeV3Issue({...args,vetted:{...args.vetted,requestDigest:h(77)}}),/intent changed/);
 await assert.rejects(signNativeV3Issue({...args,verifiedOwnerRelease:{...args.verifiedOwnerRelease,confirmed:false}}),/signed release required/);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_ref_station_v3_owner_extension').get().n,0);
});
