import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createOfficialPagesRuntime} from './official-pages-runtime.mjs';
import {custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {npcV2AuthorityDigest,npcV2AuthorityMessage} from './npc-v2-snapshot-authority.mjs';
import {loadPinnedC38PrivateSource} from '../voting-model/private-profile-source.mjs';
const src=await loadPinnedC38PrivateSource();
const h=n=>n.toString(16).padStart(64,'0'),hex=v=>Buffer.from(v).toString('hex');
const id='c38-ref-00000000-0000-4000-8000-000000000003',uid='unit-owner',title='是否延长图书馆开放时间？';
function wrap(s){
 const db={withSession(x){assert.equal(x,'first-primary');return db;},prepare(q){
  const bind=(...a)=>({first:async()=>s.prepare(q).get(...a),all:async()=>({success:true,results:s.prepare(q).all(...a)})});
  return {bind,...bind()};
 }};return db;
}
async function setup(){
 const now=Date.now(),clock=new DatabaseSync(':memory:'),e=new DatabaseSync(':memory:');
 clock.exec(`CREATE TABLE xile_world_now (revision,anchor_server_ms,anchor_world_ms,rate,server_ms,world_ms);
 INSERT INTO xile_world_now VALUES(1,${now},${now},50,${now},${now});`);
 e.exec(`CREATE TABLE xile_new_referendum(id,registry,commitment,rule,end_ms);
 CREATE TABLE xile_ref_publication_approval(election_id,plan_digest,registry,commitment);
 CREATE TABLE xile_ref_publication_seal(election_id,plan_digest);
 CREATE TABLE xile_ref_publication_revoked(election_id);
 CREATE TABLE xile_ref_npc_v2_authority(contest_id,manifest_json,manifest_digest,curator_key_id,curator_signature,auditor_key_id,auditor_signature);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id);
 CREATE TABLE civic_elections(id,title,kind);CREATE TABLE civic_publications(election_id);`);
 const mk=async keyId=>{const p=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  return {keyId,publicKey:hex(await crypto.subtle.exportKey('raw',p.publicKey)),privateKey:p.privateKey};};
 const roles=(list,i)=>Promise.all(list.map(async(role,n)=>({...await mk('unit-'+i+'-'+n),role})));
 const pin=({privateKey,...x})=>x;
 const signers=await Promise.all(['player','political-npc','certifier'].map(async(scope,i)=>({
  ...pin(await mk('role-'+i)),scope,custodianId:'unit-worker-'+i,notBefore:now-60000,notAfter:now+900000,notBeforeEvidence:h(80+i)})));
 const publicPins={signers,owner:{...pin(await mk('owner')),role:'referendum-owner',officialId:uid}};
 const a=await roles(['simulation-curator','election-auditor'],0),s=await roles(['directory','roll-witness','tally-auditor'],1);
 const env={XILE_C38_PUBLIC_RELEASE:'enabled',XILE_C38_ENVIRONMENT:'production',XILE_C38_BUILD_DIGEST:h(9),
  XILE_C38_TRUST_ROOT:(await custodyOwnerPinsV2(publicPins,uid)).trustRoot,XILE_C38_CUSTODY_PINS:JSON.stringify(publicPins),
  XILE_C38_SNAPSHOT_PINS:JSON.stringify(a.map(pin)),XILE_C38_STATION_PINS:JSON.stringify(s.map(pin)),
  XILE_C38_UNIQUENESS_PUB:(await mk('unique')).publicKey,XILE_C38_ORIGIN_KID:'world',XILE_C38_ORIGIN_PUB:(await mk('world')).publicKey,
  XILE_C38_PLAYER_ROLL_HMAC:h(777),XILE_OWNER_UID:uid,XILE_DB:wrap(new DatabaseSync(':memory:')),XILE_WORLD_DB:wrap(clock),
  XILE_ELECTION_DB:wrap(e),XILE_C38_WORLD_EXPORT:{readCoverage(){throw Error('not called');},readBinding(){throw Error('not called');}},
  XILE_OWNER_DRAFT_READ:{readBoundDraft(){throw Error('not called');}},XILE_OWNER_DRAFTS:{fetch(){}},XILE_OWNER_APPROVAL:{fetch(){}}};
 const manifest={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text:title,worldMs:now,clockRevision:1,
  registry:h(1),identityRoot:h(2),snapshotRoot:h(3),profileLogicDigest:h(4),privateTraitsRoot:h(5),memoryRoot:h(6),
  population:25000000,model:'xile-fictional-political-profile-v2',effects:[{axis:'education',change:1}],
  approvedAtUtcMs:now-50,expiresAtUtcMs:now+900000};
 const digest=await npcV2AuthorityDigest(manifest),manifestJson=JSON.stringify(manifest);
 const sign=async k=>hex(await crypto.subtle.sign('Ed25519',k.privateKey,npcV2AuthorityMessage(k.role,k.keyId,digest)));
 e.prepare('INSERT INTO civic_elections VALUES(?,?,?)').run(id,title,'referendum');
 e.prepare('INSERT INTO civic_publications VALUES(?)').run(id);
 e.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)').run(id,manifestJson,digest,a[0].keyId,await sign(a[0]),a[1].keyId,await sign(a[1]));
 e.prepare('INSERT INTO xile_new_referendum VALUES(?,?,?,?,?)').run(id,h(1),h(7),'xile-next-referendum-equal-v1',now+1000);
 e.prepare('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?)').run(id,h(8),h(1),h(7));
 const seal=()=>e.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?)').run(id,h(8));
 return {resolve:createOfficialPagesRuntime(src),env,e,seal,context:{id,registry:h(1),commitment:h(7),planDigest:h(8),manifestDigest:digest,manifestJson}};
}
test('deployment adapter rejects missing source, reused keys and unsupported stages without touching production',async()=>{
 const {resolve,env}=await setup();
 for(const x of [{XILE_C38_PUBLIC_RELEASE:'disabled'},{XILE_DB:env.XILE_WORLD_DB},{XILE_C38_ENVIRONMENT:'preview'},
    {XILE_C38_TRUST_ROOT:h(3)},{XILE_C38_WORLD_EXPORT:{}},{XILE_C38_UNIQUENESS_PUB:env.XILE_C38_ORIGIN_PUB}])
  await assert.rejects(resolve({...env,...x}),/national-pages-runtime/);
 const cfg=await resolve(env);
 assert.equal(cfg.playerRollKey.extractable,false);
 assert.equal(typeof cfg.verifyReleaseLifecycle,'function');
 assert.equal(typeof cfg.stageAudited,'undefined');
});
test('only a still-sealed and nonrevoked exact published title verified by both technical keys is advertised',async()=>{
 const {resolve,env,e,seal,context}=await setup(),cfg=await resolve(env);
 assert.deepEqual(await cfg.readAdvertisedContestIds(),[]);
 assert.equal(await cfg.verifyPublishedTitle(context),null);
 seal();
 assert.deepEqual(await cfg.readAdvertisedContestIds(),[id]);
 assert.equal((await cfg.verifyPublishedTitle(context)).title,title);
 assert.equal(await cfg.verifyPublishedTitle({...context,commitment:h(51)}),null);
 e.prepare('UPDATE civic_elections SET title=?').run('伪造议题');
 assert.equal(await cfg.verifyPublishedTitle(context),null);
 e.prepare('UPDATE civic_elections SET title=?').run(title);
 e.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?)').run(id);
 assert.deepEqual(await cfg.readAdvertisedContestIds(),[]);
 assert.equal(await cfg.verifyPublishedTitle(context),null);
});
