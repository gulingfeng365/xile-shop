import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {binding,scopes,hex,bytes,digest} from './official-custody-wire.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialAuthority} from './official-launch-manifest-authority.mjs';
import {forwardOwnerReviewV2} from './official-owner-forward.mjs';
import {createOwnerVettedSourceV2,bindOwnerApprovalWorkerV2} from './official-owner-vetted-source.mjs';
import {createNationalDraftService,nationalDraftRoute} from './official-r-launch-authoring.mjs';
import {npcV2AuthorityDigest,npcV2AuthorityMessage} from './npc-v2-snapshot-authority.mjs';
import {nationalUniquenessBytes} from './official-identity-bind-national.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {bindNationalEvidence,nationalRulePins} from './official-r-launch-world.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
import prover from './official-custody-worker.mjs';
const origin='https://xn--fjqs1p.shop',id='c38-ref-11111111-1111-4111-8111-111111111111',uid='11111111-1111-4111-8111-111111111112',h=n=>n.toString(16).padStart(64,'0');
const enc=new TextEncoder(),stringhash=x=>digest(enc.encode(x));
function store(sql){
 return {withSession(m){assert.equal(m,'first-primary');return this;},
  prepare(query){const bind=(...args)=>({first:async()=>sql.prepare(query).get(...args),
   all:async()=>({success:true,results:sql.prepare(query).all(...args)}),
   run:()=>({success:true,meta:{changes:sql.prepare(query).run(...args).changes}})});return {bind,...bind()};},
  async batch(list){sql.exec('BEGIN');try{
   const output=list.map(s=>s.run());sql.exec('COMMIT');return output;
  }catch(e){sql.exec('ROLLBACK');throw e;}}};
}
async function setup(){
 const now=Date.now(),token='X'.repeat(43),tokenHash=await stringhash(token);
 const tag=await digest(bytes(['civic-session-v1',uid,tokenHash]));
 const sql=new DatabaseSync(':memory:'),auth=new DatabaseSync(':memory:');
 const world=new DatabaseSync(':memory:');
 world.exec(readFileSync(process.env.XILE_WORLD_CLOCK_SCHEMA??new URL('./world-clock-test.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(process.env.XILE_CIVIC_SCHEMA??new URL('./legacy-civic-test.sql',import.meta.url),'utf8'));
 for(const n of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority','official-owner-grant','official-c38-player-cast-guard','official-r-launch-authoring'])
  sql.exec(readFileSync(new URL('./'+n+'.sql',import.meta.url),'utf8'));
 auth.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);');
 auth.prepare('INSERT INTO users VALUES(?)').run(uid);
 auth.prepare('INSERT INTO sessions VALUES(?,?,?)').run(uid,tokenHash,new Date(now+300000).toISOString());
 const env={XILE_OWNER_UID:uid,XILE_DB:store(auth),XILE_ELECTION_DB:store(sql),XILE_WORLD_DB:store(world),
  ENVIRONMENT:'production',BUILD_DIGEST:h(800)};
 const keys=new Map();
 async function make(role){
  const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  keys.set(role,hex(await crypto.subtle.exportKey('pkcs8',k.privateKey)));
  return {keyId:'unit-'+role,publicKey:hex(await crypto.subtle.exportKey('raw',k.publicKey))};
 }
 const publicPins={owner:{...await make('owner'),role:'referendum-owner',officialId:uid},
  signers:await Promise.all(scopes.map(async (scope,i)=>({...await make(scope),scope,custodianId:'private-worker-'+i,
   notBefore:now-60000,notAfter:now+3600000,notBeforeEvidence:h(400+i)})))};
 env.OWNER_APPROVAL_ED25519_PKCS8=keys.get('owner');env.TRUST_ROOT=(await custodyOwnerPinsV2(publicPins,uid)).trustRoot;
 for(const k of publicPins.signers){
  sql.prepare('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)').run(k.keyId,k.scope,'Ed25519',k.publicKey,k.notBefore,k.notAfter);
  const cfg={ENVIRONMENT:'production',SCOPE:k.scope,KEY_ID:k.keyId,TRUST_ROOT:env.TRUST_ROOT,NOT_BEFORE:k.notBefore,
   NOT_AFTER:k.notAfter,CUSTODY_ED25519_PKCS8:keys.get(k.scope)};
  env[binding(k.scope)]={fetch:req=>prover.fetch(req,cfg)};
 }
 const title='虚构公园的开放时间是否延长';
 const playerRollKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
 const body={title,requestId:id.slice(8),sessionTag:tag,opensAt:new Date(now+120000).toISOString(),closesAt:new Date(now+240000).toISOString()};
 const quarantine={verified:true,origin,environment:'production',workerSha256:h(2),isolatedPrefix:'c38-ref-',
  legacyListExcludesReserved:true,legacyCastRejectsReserved:true,rollbackSafe:true,expiresAtUtcMs:now+900000};
 const author=createNationalDraftService({env,playerRollKey,currentUser:async()=>({user:{id:uid},tokenHash}),
  readQuarantine:async()=>quarantine,workerSha256:h(2)});
 const created=await author.handle(new Request(origin+nationalDraftRoute,{method:'POST',body:JSON.stringify(body),
  headers:{Origin:origin,'content-type':'application/json','Sec-Fetch-Site':'same-origin'}}));
 assert.equal(created.status,201);env.XILE_OWNER_DRAFTS={readBoundDraft:author.readBoundDraft};
 const clock=await newCanonicalPublicationClock(env.XILE_WORLD_DB)();
 const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:clock.worldMs,clockRevision:clock.revision,eventHighWater:0,birthHighWater:0,
  censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',population:25000000,districts:[0,1,2,3,4,5,6,7]};
 fence.basisDigest=await c38EligibilityBasisDigest(fence);
 const registry=h(1),commitment=h(3);
 const snap={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text:title,registry,worldMs:fence.cutoffWorldMs,
  clockRevision:fence.clockRevision,identityRoot:h(10),snapshotRoot:h(11),profileLogicDigest:h(12),privateTraitsRoot:h(13),memoryRoot:h(14),
  population:fence.population,model:'xile-fictional-political-profile-v2',effects:[{axis:'education',change:1}],
  approvedAtUtcMs:now-100,expiresAtUtcMs:now+800000};
 const authorityPin=await npcV2AuthorityDigest(snap);
 const roles=['simulation-curator','election-auditor'];
 const approvers=await Promise.all(roles.map(async role=>({...await make(role),role})));
 const sign=async(r,msg)=>hex(await crypto.subtle.sign('Ed25519',
  await crypto.subtle.importKey('pkcs8',Buffer.from(keys.get(r),'hex'),'Ed25519',false,['sign']),msg));
 const signatures=await Promise.all(approvers.map(k=>sign(k.role,npcV2AuthorityMessage(k.role,k.keyId,authorityPin))));
 sql.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)')
  .run(id,JSON.stringify(snap),authorityPin,approvers[0].keyId,signatures[0],approvers[1].keyId,signatures[1]);
 // Bounded, synthetic metadata only: no voter records or population pressure test.
 const parts=Array.from({length:500},(_,part)=>({part,first:part*50000+1,count:50000,registered:1,rollRoot:h(1000+part)}));
 const pkg=await encodeC38RollPackage({...snap,authorityPin,commitment,fence,parts});
 const proof={id,registry,identityRoot:snap.identityRoot,manifest:pkg.manifest,commitment,basisDigest:fence.basisDigest,
  parts:500,scanned:fence.population,distinctRegistered:pkg.registered};
 const audit=await make('unique');
 proof.signature=await sign('unique',nationalUniquenessBytes(proof));
 const trustedUniquenessKey=await crypto.subtle.importKey('raw',Buffer.from(audit.publicKey,'hex'),'Ed25519',true,['verify']);
 const index={id,manifest:pkg.manifest,vaultRef:'synthetic-reference',expiresAtUtcMs:now+600000};
 const config={env,publicPins,buildDigest:env.BUILD_DIGEST,playerRollKey,approvers,
  readPendingPackage:async key=>key===id?index:null,readPrivatePackage:async hash=>hash===pkg.manifest?pkg.text:null,
  readUniquenessCertificate:async()=>proof,trustedUniquenessKey};
 const service=bindOwnerApprovalWorkerV2(async()=>config);
 const call=(op,review)=>forwardOwnerReviewV2(new Request(origin+'/api/admin/governance/referendums/'+id+'/'+op,{
  method:'POST',headers:{'Origin':origin,'Sec-Fetch-Site':'same-origin','X-Xile-Civic-Session':tag,
  Cookie:'__Host-xile_session='+token,...(review?{'X-Xile-Civic-Review':review}:{})}}),{XILE_OWNER_APPROVAL:{fetch:req=>service.fetch(req,env)}});
 return {env,sql,config,proof,index,call,quarantine,author};
}
test('private draft → signed technical eligibility → one owner grant → independent publication reader; still no poll created',async()=>{
 const {env,sql,config,call,author}=await setup(),v=await createOwnerVettedSourceV2(config);
 const [pre,roster]=await Promise.all([v.readVettedSource(id),v.readVerifiedRosters(id)]);
 assert.equal(roster.player.registered,1);assert.equal(roster.politicalNpc.parts.length,500);
 const review=await call('review');assert.equal(review.status,200);
 const {reviewDigest}=await review.json();
 const ok=await call('approve',reviewDigest);assert.equal(ok.status,200);
 const control=await createOfficialOwnerCustodyV2({...config,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const authority=createOfficialAuthority({env,currentUser:async()=>null,sha256:stringhash,...control,ownerApprovalMode:'single-owner-v1'});
 assert.equal((await authority.readReleaseState(id)).confirmed,true);
 const pins=await nationalRulePins(),readClock=v.readClock;
 const reader=bindNationalEvidence({...config,...control,inputs:{readClock,civic:author.readBoundDraft},
  readApprovedPreset:createNpcV2PresetAuthority({db:env.XILE_ELECTION_DB,approvers:config.approvers,readClock,readUtcNow:()=>Date.now()}),
  readApprovedCrosswalk:async ctx=>({...ctx,verified:true,scope:pins.scope,mappingVersion:pins.mappingVersion,directoryRoot:pins.directoryRoot})});
 // Synthetic crosswalk reader here checks ONLY canonical pre/post plan equality.
 const after=await reader.readProposal(id);
 assert.equal(pre.proposal.approvalPin,after.approvalPin);
 assert.deepEqual(await reader.readVerifiedRosters(id),roster);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM xile_new_referendum').get().n,0);
});
test('no manual override for unsigned or partial audit, changed roll address, inactive quarantine or expired authority',async()=>{
 const {config,proof,index,quarantine,sql,call}=await setup();
 const v=await createOwnerVettedSourceV2(config);await v.readVerifiedRosters(id);
 proof.scanned--;await assert.rejects(v.readVerifiedRosters(id),/cid-proof/);proof.scanned++;
 const old=index.manifest;index.manifest=h(77);await assert.rejects(v.readVettedSource(id),/package/);index.manifest=old;
 index.expiresAtUtcMs+=300000;await assert.rejects(v.readVettedSource(id),/source-expiry/);index.expiresAtUtcMs-=300000;
 quarantine.verified=false;assert.equal((await call('review')).status,403);quarantine.verified=true;
 sql.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)').run(id,Date.now());
 assert.equal((await call('review')).status,403);
 assert.equal(sql.prepare('SELECT count(*) n FROM xile_ref_owner_custody').get().n,0);
});
