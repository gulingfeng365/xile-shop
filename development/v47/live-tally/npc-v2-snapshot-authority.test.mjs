import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createNpcV2PresetAuthority,npcV2AuthorityDigest,npcV2AuthorityMessage} from './npc-v2-snapshot-authority.mjs';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
import {newReferendumEntropy,newReferendumEntropyVault} from './referendum-entropy.mjs';
const hex=x=>Buffer.from(x).toString('hex');
const now=1797202800000,w=1798103607000;
const roles=['simulation-curator','election-auditor'];
const keys=await Promise.all(roles.map(async (role,i)=>{
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 return {keyId:'synthetic-signer-'+i,role,pair,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey))};
}));
const proposal={id:'sandbox-fictional-public-funding',text:'是否同意禁止原耽文化？',worldMs:w,registry:'1'.repeat(64)};
const manifest={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',...proposal,clockRevision:7,
 identityRoot:'2'.repeat(64),snapshotRoot:'3'.repeat(64),profileLogicDigest:'4'.repeat(64),privateTraitsRoot:'5'.repeat(64),
 memoryRoot:'6'.repeat(64),population:25_000_000,model:'xile-fictional-political-profile-v2',
 effects:[{axis:'expression',change:-2},{axis:'cultureAccess',change:-2}],approvedAtUtcMs:now-100,expiresAtUtcMs:now+10000};
async function pairOf(m){
 const d=await npcV2AuthorityDigest(m);
 const signs=await Promise.all(keys.map(async k=>hex(await crypto.subtle.sign('Ed25519',k.pair.privateKey,npcV2AuthorityMessage(k.role,k.keyId,d)))));
 return [d,signs];
}
async function fixture({stored=manifest,signed=manifest,params={},clockRev=7,storeNow=now}={}){
 const d=new DatabaseSync(':memory:');
 d.exec('PRAGMA foreign_keys=ON');
 for(const f of ['schema.sql','certification-persistence.sql','referendum-entropy.sql','npc-v2-snapshot-authority.sql'])
   d.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 const [digest,signatures]=await pairOf(signed);
 d.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES (?,?,?,?,?,?,?)').run(manifest.id,JSON.stringify(stored),params.digest??digest,
  params.keyCurator??keys[0].keyId,params.curator??signatures[0],params.keyAuditor??keys[1].keyId,params.auditor??signatures[1]);
 const db={prepare(sql){return {bind(...a){return {
  first:async()=>d.prepare(sql).get(...a)??null,
  run:async()=>({success:true,meta:d.prepare(sql).run(...a)}),
 };}};},withSession(){return this;}};
 const read=createNpcV2PresetAuthority({db,approvers:keys,readClock:()=>({source:'xile_world_now',rate:50,revision:clockRev,worldMs:w+500}),readUtcNow:()=>storeNow});
 return {d,db,read,digest};
}
test('paired authorities unlock the V2 entropy contract; restart reuses the same secret commitment',async()=>{
 const {db,read,digest,d}=await fixture(); const plan=await read(proposal);
 assert.equal(plan.authorityPin,digest);assert.equal(plan.population,25_000_000);assert.equal(plan.effects.length,2);
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const vault=newReferendumEntropyVault(key),model=createNpcV2EntropyModel({readApprovedPreset:read});
 const options={db,model,vault,readCertified:async()=>null};
 const initial=await newReferendumEntropy(options).reserve(proposal);
 const replay=await newReferendumEntropy(options).reserve(proposal);
 assert.equal(initial.lock.commitment,replay.lock.commitment);assert.equal(replay.replayed,true);
 assert.doesNotMatch(JSON.stringify(initial),/"seed"/);assert.equal(d.prepare('SELECT count(*) n FROM xile_ref_entropy_lock').get().n,1);
 const lock=await newReferendumEntropy(options).loadForCount(proposal.id,initial.lock.commitment);
 assert.equal((await model.prepare(lock)).authorityPin,digest);
});
test('changed profile or proposal, swapped signatures and withdrawn authority cannot reserve entropy',async()=>{
 const drift=await fixture({stored:{...manifest,privateTraitsRoot:'f'.repeat(64)}});
 assert.equal(await drift.read(proposal),null);
 const wrong=await fixture({params:{keyCurator:keys[1].keyId,keyAuditor:keys[0].keyId}});
 assert.equal(await wrong.read(proposal),null);
 const f=await fixture();assert.equal(await f.read({...proposal,text:'是否同意取缔原耽作品？'}),null);
 f.d.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES (?,?)').run(proposal.id,now);
 assert.equal(await f.read(proposal),null);
});
test('cutoff, revision, real-person metadata, duplicate effects and repeated authority keys fail closed',async()=>{
 assert.equal(await (await fixture({storeNow:now+11_000})).read(proposal),null);
 assert.equal(await (await fixture({clockRev:8})).read(proposal),null);
 await assert.rejects(npcV2AuthorityDigest({...manifest,userId:'real-account-fixture'}),/invalid-canonical-manifest/);
 await assert.rejects(npcV2AuthorityDigest({...manifest,effects:[...manifest.effects,manifest.effects[0]]}),/invalid-canonical-effects/);
 assert.throws(()=>createNpcV2PresetAuthority({db:{prepare(){}},approvers:[keys[0],{...keys[1],publicKey:keys[0].publicKey}],readClock(){},readUtcNow(){}}),/non-independent/);
});
