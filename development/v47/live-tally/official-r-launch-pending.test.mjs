import {newC38WorldEventPublisher,npcC38WorldEventBytes} from './c38-world-event-publisher.mjs';
import {createLifecycleGate,lifecycleCoverageBytes,lifecycleBindingBytes} from './official-r-launch-lifecycle.mjs';
import {createNationalEntropyArchive} from './official-r-launch-entropy.mjs';
// No real roster scan, personal data, production credentials or network.
// The 500 roots and audit signature are fixture metadata, NOT an audit.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createNationalPackageStore} from './official-r-launch-pending.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {createNpcV2PresetAuthority,npcV2AuthorityDigest,npcV2AuthorityMessage} from './npc-v2-snapshot-authority.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {nationalUniquenessBytes,newOfficialNationalRosterReader} from './official-identity-bind-national.mjs';
import {createHash} from 'node:crypto';
const h=n=>n.toString(16).padStart(64,'0'),hex=x=>Buffer.from(x).toString('hex');
import {createNationalDraftService,nationalDraftRoute} from './official-r-launch-authoring.mjs';
import {freezePlayerCivicBasis} from './player-proof.mjs';
const origin='https://xn--fjqs1p.shop',sha=x=>createHash('sha256').update(x).digest('hex');
const uid=n=>'11111111-1111-4000-8000-'+n.toString().padStart(12,'0');
const owner=uid(1),tokenHash=sha('isolated'),workerSha256=sha('fixture');
const sessionTag=sha(JSON.stringify(['civic-session-v1',owner,tokenHash]));
const sql=f=>readFileSync(new URL(f,import.meta.url),'utf8');
function d1(s){
 return {withSession(mode){assert.equal(mode,'first-primary');return this;},
  prepare(q){const bind=(...args)=>({first:async()=>s.prepare(q).get(...args),
   all:async()=>({success:true,results:s.prepare(q).all(...args)}),run:()=>({success:true,meta:s.prepare(q).run(...args)})});
   return {...bind(),bind};},
  async batch(c){s.exec('BEGIN IMMEDIATE');try{const out=c.map(x=>x.run());s.exec('COMMIT');return out;}catch(e){s.exec('ROLLBACK');throw e;}}
 };
}
async function fixture(){
 const s=new DatabaseSync(':memory:'),u=new DatabaseSync(':memory:'),w=new DatabaseSync(':memory:');
 u.exec('CREATE TABLE users(id TEXT PRIMARY KEY NOT NULL);');
 for(const id of [uid(1),uid(2)])u.prepare('INSERT INTO users VALUES(?)').run(id);
 w.exec(readFileSync(process.env.XILE_WORLD_CLOCK_SCHEMA??new URL('../../v44/core/world-clock.sql',import.meta.url),'utf8'));
 w.exec(sql('c38-eligibility-freeze.sql'));
 s.exec(readFileSync(process.env.XILE_CIVIC_SCHEMA??new URL('../../elections/server/schema.sql',import.meta.url),'utf8'));
 for(const file of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority',
  'official-c38-player-cast-guard','official-r-launch-authoring','official-r-launch-pending','official-r-launch-pending','official-r-launch-lifecycle','official-r-launch-lifecycle','referendum-entropy'])s.exec(sql(file+'.sql'));
 const env={XILE_ELECTION_DB:d1(s),XILE_WORLD_DB:d1(w),XILE_DB:d1(u),XILE_OWNER_UID:owner};
 const playerRollKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
 const proof={verified:true,origin,environment:'production',workerSha256,isolatedPrefix:'c38-ref-',
  legacyListExcludesReserved:true,legacyCastRejectsReserved:true,rollbackSafe:true,expiresAtUtcMs:Date.now()+3600000};
 const session={user:{id:owner},tokenHash},config={env,playerRollKey,workerSha256,
  currentUser:async()=>session,readQuarantine:async()=>proof};
 const api=createNationalDraftService(config);
 const now=Date.now();
 const body={requestId:uid(8),sessionTag,title:'虚构城市图书馆延长开放时间',opensAt:new Date(now+180000).toISOString(),
  closesAt:new Date(now+330000).toISOString()};
 const url=origin+nationalDraftRoute;
 const req=(changes={},headers={})=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/json',...headers},
  body:JSON.stringify({...body,...changes})});
 return {s,u,w,proof,session,body,config,req,...api,id:'c38-ref-'+body.requestId};
}


async function key(){
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const pub=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
 return {pub,key:pair.publicKey,sign:async m=>hex(await crypto.subtle.sign('Ed25519',pair.privateKey,m))};
}


// Independent World exporter fixtures; they do NOT derive the source
// snapshot or expected projection from XILE_WORLD_DB.
async function publisher(readClock,{births=[],events=[]}={}){
 const w=await key(),keyId='isolated-world',published=new Map();
 const sign=async(body,bytes)=>({body,keyId,signature:await w.sign(bytes(keyId,body))});
 const digest=v=>sha(JSON.stringify(v)),pref='xile-c38-world-lifecycle';
 const api={keyId,publicKey:w.pub,readBinding:x=>sign(x,lifecycleBindingBytes),
  async readCoverage({id,fence:f}){
   if(published.has(f.basisDigest))return published.get(f.basisDigest);
   const c=await readClock(),n=events.length+births.length;
   const start=digest([pref+'/projection/1',f.censusManifest,f.censusAdapter]);
   const part=(root,kind,rows)=>rows.length?digest([pref+'/page/1',root,kind,1,rows]):root;
   const projectionRoot=part(part(start,'birth',births),'event',events);
   const v={id,basisDigest:f.basisDigest,clockRevision:c.revision,anchorWorldMs:c.anchorWorldMs,anchorServerMs:c.anchorServerMs,
    cutoffWorldMs:f.cutoffWorldMs,sourceSnapshotRoot:digest(['fixture-World',c.revision,f.cutoffWorldMs,events,births]),
    sourceThroughWorldMs:f.cutoffWorldMs,sourceHighWater:n,appliedHighWater:n,birthHighWater:births.length,eventHighWater:events.length,
    projectionRoot,attestation:n?'complete':'explicit-no-changes',issuedAtUtcMs:c.serverMs,expiresAtUtcMs:c.serverMs+900000};
   const y=await sign(v,lifecycleCoverageBytes);
   published.set(f.basisDigest,y);
   return y;
  }};
 return {api,mutate:patch=>async x=>sign({...((await api.readCoverage(x)).body),...patch},lifecycleCoverageBytes)};
}

test('private audit store verifies independent certificate and reads through real national roster reader',async()=>{
 const {s,req,handle,id,config:{env,playerRollKey},readBoundDraft}=await fixture();
 assert.equal((await handle(req())).status,201);
 const readClock=newCanonicalPublicationClock(env.XILE_WORLD_DB);
 const source={pins:{manifestDigest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
  total:25000000,purpose:'signed-fictional-census-baseline-only',liveState:false,officialVoting:false},
  range(){throw Error('no census scan in control plane');}};
 const eligibility=newC38EligibilityFreezeReader({db:env.XILE_WORLD_DB,source,readClock});
 const k1=await key(),k2=await key(),u=await key(),roles=['simulation-curator','election-auditor'];
 const approvers=[k1,k2].map(({pub:publicKey},i)=>({role:roles[i],keyId:'demo-'+i,publicKey}));
 const readApprovedPreset=createNpcV2PresetAuthority({db:env.XILE_ELECTION_DB,approvers,readClock,readUtcNow:()=>Date.now()});
 const now=Date.now(),publicPins={signers:['player','political-npc','certifier'].map(scope=>({scope,notAfter:now+800000}))};
 const deps={env,readBoundDraft,eligibility,readClock,readApprovedPreset,trustedUniquenessKey:u.key,publicPins};
 assert.throws(()=>createNationalPackageStore(deps),/unconfigured/);
 const {api}=await publisher(readClock),unavailable={...api,readCoverage:async()=>null};
 deps.lifecycleAuthority=api;
 const store=createNationalPackageStore(deps);
 await assert.rejects(createNationalPackageStore({...deps,lifecycleAuthority:unavailable}).captureFence(id),/unsigned/);
 assert.equal(s.prepare('SELECT count(*) n FROM xile_ref_national_fences').get().n,0);
 assert.equal(s.prepare('SELECT count(*) n FROM xile_ref_national_lifecycle').get().n,0);
 s.exec("CREATE TRIGGER refuse_test BEFORE INSERT ON xile_ref_national_fences BEGIN SELECT RAISE(ABORT,'isolated rollback'); END");
 await assert.rejects(store.captureFence(id),/freeze-not-committed/);
 assert.equal(s.prepare('SELECT count(*) n FROM xile_ref_national_lifecycle').get().n,0);
 s.exec('DROP TRIGGER refuse_test');
 const fence=await store.captureFence(id),p=await readBoundDraft(id),text=p.title;
 assert.deepEqual(await store.captureFence(id),fence);assert.equal(await store.readPendingPackage(id),null);
 const registry=h(41);
 const keygen=()=>crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const vaultKey=await keygen(),archive=createNationalEntropyArchive({...deps,vaultKey});
 await assert.rejects(archive.reserveForDraft(id),/unavailable/);

 const manifest={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text,registry,worldMs:fence.cutoffWorldMs,
  clockRevision:p.clockRevision,identityRoot:h(1),snapshotRoot:h(2),profileLogicDigest:h(3),privateTraitsRoot:h(4),memoryRoot:h(5),
  population:fence.population,model:'xile-fictional-political-profile-v2',effects:[{axis:'education',change:1}],
  approvedAtUtcMs:now-10,expiresAtUtcMs:now+600000};
 const authorityPin=await npcV2AuthorityDigest(manifest);
 s.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)').run(id,JSON.stringify(manifest),authorityPin,
  'demo-0',await k1.sign(npcV2AuthorityMessage(roles[0],'demo-0',authorityPin)),
  'demo-1',await k2.sign(npcV2AuthorityMessage(roles[1],'demo-1',authorityPin)));

 const unbound=patch=>createNationalEntropyArchive({...deps,vaultKey,lifecycleAuthority:{...api,
  readBinding:join=>api.readBinding({...join,...patch})}});
 for(const name of ['id','basisDigest','lifecycleDigest','registry','identityRoot','snapshotRoot'])
  await assert.rejects(unbound({[name]:h(303)}).reserveForDraft(id),/snapshot-mismatch/);
 assert.equal(s.prepare('SELECT count(*) n FROM xile_ref_entropy_lock').get().n,0);
 const locked=await archive.reserveForDraft(id),{commitment}=locked;
 assert.ok(!/seed|sealed|token/i.test(JSON.stringify(locked)));
 assert.deepEqual(await archive.reserveForDraft(id),locked);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM xile_ref_entropy_lock').get().n,1);
 assert.throws(()=>s.exec("DELETE FROM xile_ref_entropy_lock"));
 const changed=createNationalEntropyArchive({...deps,vaultKey:await keygen()});
 await assert.rejects(changed.reserveForDraft(id),/unreadable/);
 // Fixture metadata only. This does not perform or claim a production census audit.
 const parts=Array.from({length:500},(_,part)=>({part,first:part*50000+1,count:50000,registered:1,rollRoot:h(100+part)}));
 const pkg=await encodeC38RollPackage({...manifest,authorityPin,commitment,fence,parts});
 const proof={id,registry,identityRoot:manifest.identityRoot,manifest:pkg.manifest,commitment,basisDigest:fence.basisDigest,
  parts:500,scanned:fence.population,distinctRegistered:pkg.registered};
 proof.signature=await u.sign(nationalUniquenessBytes(proof));

 const meta={id,manifest:pkg.manifest,vaultRef:locked.vaultRef,expiresAtUtcMs:now+570000};
 const job={...meta,packageText:pkg.text,certificate:proof};
 await assert.rejects(store.stageAudited({...job,certificate:{...proof,signature:'0'.repeat(128)}}),/uniqueness/);
 await assert.rejects(store.stageAudited({...job,expiresAtUtcMs:now+610000}),/authority-duration/);
 await assert.rejects(store.stageAudited({...job,expiresAtUtcMs:now+870000}),/policy/);
 await assert.rejects(store.stageAudited({...job,expiresAtUtcMs:now+120000}),/snapshot/);
 await assert.rejects(store.stageAudited({...job,certificate:{...proof,parts:1}}),/proof-context/);
 assert.equal(await store.readPendingPackage(id),null);
 await assert.rejects(archive.stageAudited({...job,packageText:JSON.stringify({...JSON.parse(pkg.text),commitment:h(909)})}),/mismatch/);
 assert.deepEqual(await archive.stageAudited(job),meta);
 assert.deepEqual(await archive.stageAudited(job),meta);
 assert.deepEqual(await archive.readers.readPendingPackage(id),meta);
 await assert.rejects(unbound({snapshotRoot:h(404)}).readers.readPendingPackage(id),/snapshot-mismatch/);
 await assert.rejects(createNationalPackageStore({...deps,lifecycleAuthority:unavailable}).readPendingPackage(id),/unsigned/);
 assert.throws(()=>s.exec('DELETE FROM xile_ref_national_lifecycle'));
 assert.throws(()=>s.exec("UPDATE xile_ref_national_lifecycle SET lifecycle_digest=lower(hex(randomblob(32)))"));
 assert.throws(()=>s.exec('INSERT OR REPLACE INTO xile_ref_national_lifecycle SELECT * FROM xile_ref_national_lifecycle'));
 await assert.rejects(changed.readers.readPendingPackage(id),/unreadable/);
 await assert.rejects(store.stageAudited({...job,vaultRef:'other-ref'}),/divergent/);
 assert.deepEqual(await store.readPendingPackage(id),meta);
 assert.equal(await store.readPrivatePackage(meta.manifest),pkg.text);
 assert.deepEqual(await store.readUniquenessCertificate(id,meta.manifest),proof);
 assert.equal(await store.readUniquenessCertificate('c38-ref-'+uid(10),meta.manifest),null);
 const plan={...p,status:'approved',preview:false,scopeId:'nationwide-referendum-only',registry,commitment,
  eligibilityDigest:fence.basisDigest,npcManifest:pkg.manifest,frozenWorldMs:fence.cutoffWorldMs,proposalText:text};
 const reader=newOfficialNationalRosterReader({...archive.readers,...deps,db:env.XILE_ELECTION_DB,
  playerRollKey,readApprovedNationwidePlan:async()=>plan});
 const roll=await reader(id);
 assert.equal(roll.verified,true);assert.equal(roll.player.registered,2);
 assert.equal(roll.politicalNpc.parts.length,500);assert.equal(roll.politicalNpc.registered,500);
 assert.throws(()=>s.exec('DELETE FROM xile_ref_national_packages'));
 assert.throws(()=>s.exec('DELETE FROM xile_ref_national_fences'));
 s.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)').run(id,now);
 assert.equal(await store.readPendingPackage(id),null);
 assert.equal(await store.readPrivatePackage(meta.manifest),null);
 assert.equal(await store.readUniquenessCertificate(id,meta.manifest),null);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM xile_new_referendum').get().n,0);
});

test('signed births, relocations, exits, deaths: exact source rows, scope, clock and watermark required',async()=>{
 const {s,w,req,handle,id,config:{env},readBoundDraft}=await fixture();
 assert.equal((await handle(req())).status,201);
 const d=await readBoundDraft(id),readClock=newCanonicalPublicationClock(env.XILE_WORLD_DB),c=await readClock();
 const source={pins:{manifestDigest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',total:25000000,
  purpose:'signed-fictional-census-baseline-only',liveState:false,officialVoting:false},read(){throw Error('not expected');},
  range(){throw Error('no population scan');}};
 const p=await key(),keyId='qa-events',pub=newC38WorldEventPublisher({db:env.XILE_WORLD_DB,source,readClock,publishers:[{keyId,publicKey:p.pub}]});
 const facts={births:[],events:[]};
 for(const [i,kind] of ['birth','residence','outside','deceased'].entries()){
  const born=i===0,district=i<=1?i:null,station=i<=1?i*16+2:null;
  const body={format:'xile-c38-game-lifecycle/1',scope:'fictional-world-lifecycle',eventId:'fiction-'+i,kind,
   worldMs:c.worldMs-4+i,clockRevision:c.revision,ordinal:born?null:25000001,cid:born?null:'PN040000001',district,station,sourceRoot:h(500+i)};
  const result=await pub({body,keyId,signature:await p.sign(npcC38WorldEventBytes(body,keyId))});
  const target=born?facts.births:facts.events;
  assert.equal(result.sequence,target.length+1);
  target.push([target.length+1,body.eventId,body.worldMs,body.clockRevision,kind,body.ordinal,body.cid,district,station,body.sourceRoot]);
 }
 const eligibility=newC38EligibilityFreezeReader({db:env.XILE_WORLD_DB,source,readClock});
 const f=await eligibility.freeze({contestId:id,districts:[0,1,2,3,4,5,6,7]});
 const {api,mutate}=await publisher(readClock,facts);
 const verify=(readCoverage=api.readCoverage,storedDigest)=>createLifecycleGate({env,lifecycleAuthority:{...api,readCoverage}}).verify(f,d,{storedDigest});
 const pass=await verify();assert.match(pass,/^[a-f0-9]{64}$/);assert.equal(await verify(undefined,pass),pass);
 const signed=await api.readCoverage({id,fence:f});
 for(const patch of [{id:'other'},{sourceHighWater:3},{appliedHighWater:2},{eventHighWater:4},{birthHighWater:0},
  {clockRevision:2},{sourceThroughWorldMs:f.cutoffWorldMs-1},{sourceSnapshotRoot:f.censusManifest},{attestation:'explicit-no-changes'},
  {cutoffWorldMs:f.cutoffWorldMs+1},{anchorServerMs:c.anchorServerMs+1},{issuedAtUtcMs:c.anchorServerMs-1},{expiresAtUtcMs:c.serverMs-1}])
  await assert.rejects(verify(mutate(patch)),/coverage|clock|stale/);
 await assert.rejects(verify(async()=>({...signed,signature:'a'.repeat(128)})),/signature/);
 await assert.rejects(verify(mutate({sourceSnapshotRoot:h(404)}),pass),/changed-witness/);
 const wrong=structuredClone(facts);wrong.events[0][8]++;
 const equivocation=await publisher(readClock,wrong);
 await assert.rejects(createLifecycleGate({env,lifecycleAuthority:equivocation.api}).verify(f,d),/projection-root/);
 const next={format:'xile-c38-game-lifecycle/1',scope:'fictional-world-lifecycle',eventId:'later',kind:'birth',
   worldMs:f.cutoffWorldMs,clockRevision:c.revision,ordinal:null,cid:null,district:0,station:2,sourceRoot:h(100)};
 await pub({body:next,keyId,signature:await p.sign(npcC38WorldEventBytes(next,keyId))});
 await assert.rejects(verify(),/not-current/);
 assert.equal(await verify(undefined,pass),pass); // existing frozen boundary is not recomputed
 assert.equal(s.prepare('SELECT count(*) n FROM xile_new_referendum').get().n,0);
});
