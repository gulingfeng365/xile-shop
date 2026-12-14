// In-process fixture only: no external calls, exported credentials, or real records.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2,custodyOwnerApprovalBytesV2,custodyOwnerReleaseBytesV2,custodyPinsV2,custodyApprovalBytesV2,custodyReleaseBytesV2,createOfficialCustodyV2} from './official-custody-v2.mjs';
import {binding,scopes,roles,hex,bytes,endpoint,digest} from './official-custody-wire.mjs';
import {lockedCustodyManifestV2} from './official-custody-manifest.mjs';
import {createPrimaryCustodyGrantReaderV2} from './official-custody-grant.mjs';
import {createOfficialAuthority} from './official-launch-manifest-authority.mjs';
import {newAdministrativePublicationGate} from './publication-gate.mjs';
const locked=await lockedCustodyManifestV2();
const worker=(await import('data:text/javascript;base64,'+Buffer.from(locked.source).toString('base64'))).default;
const h=n=>n.toString(16).padStart(64,'0');
const id='c38-ref-fixture',now=Date.now(),buildDigest=h(123);
const request=x=>new Request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:bytes(x)});
const schema=name=>readFileSync(new URL('./'+name+'.sql',import.meta.url),'utf8');
async function fixture(single=false){
 const secret=new Map(),env={XILE_OWNER_UID:'unit-test-only'};
 const key=async role=>{
  const {privateKey,publicKey}=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  secret.set(role,privateKey);
  return {keyId:'unit-'+role,publicKey:hex(await crypto.subtle.exportKey('raw',publicKey))};
 };
 const publicPins={signers:await Promise.all(scopes.map(async (scope,i)=>({...await key(scope),scope,custodianId:'custodian-'+i,
   notBefore:now-360000,notAfter:now+360000,notBeforeEvidence:h(400+i)}))),
  ...(single?{owner:{...await key('owner'),role:'referendum-owner',officialId:env.XILE_OWNER_UID}}:
   {officers:await Promise.all(roles.map(async (role,i)=>({...await key(role),role,officialId:'officer-'+i})))})};
 const pins=single?await custodyOwnerPinsV2(publicPins,env.XILE_OWNER_UID):await custodyPinsV2(publicPins);
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=OFF;');
 for(const name of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority'])sql.exec(schema(name));
 const db={withSession(mode){assert.equal(mode,'first-primary');return this;},
  prepare(query){assert.ok(query.startsWith('SELECT'));return {bind:(...p)=>({first:async()=>sql.prepare(query).get(...p),all:async()=>({results:sql.prepare(query).all(...p)})})};}};
 Object.assign(env,{XILE_DB:db,XILE_WORLD_DB:db,XILE_ELECTION_DB:db});
 const config=[];
 for(const k of pins.signers){
  sql.prepare('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)').run(k.keyId,k.scope,'Ed25519',k.publicKey,k.notBefore,k.notAfter);
  const cfg={ENVIRONMENT:'production',SCOPE:k.scope,KEY_ID:k.keyId,TRUST_ROOT:pins.trustRoot,NOT_BEFORE:k.notBefore,NOT_AFTER:k.notAfter,
    CUSTODY_ED25519_PKCS8:hex(await crypto.subtle.exportKey('pkcs8',secret.get(k.scope)))};
  config.push(cfg);env[binding(k.scope)]={fetch:r=>worker.fetch(r,cfg)};
 }
 const g={id,commitment:h(1),approvalEpoch:h(2),preview:false,environment:'production',expiresAtUtcMs:now+180000,
  trustRoot:pins.trustRoot,active:true,revoked:false};
 const sign=async(role,msg)=>hex(await crypto.subtle.sign('Ed25519',secret.get(role),await msg));
 if(single){
  Object.assign(g,{approvalMode:'single-owner-v1',ownerUid:env.XILE_OWNER_UID,scope:'nationwide-referendum-only',
   kind:'referendum',registry:h(4),buildDigest,npcAuthorityDigest:h(102),approvedAt:now-10});
  g.ownerSignature=await sign('owner',custodyOwnerApprovalBytesV2(pins,g));
 }else g.approvals=await Promise.all(roles.map(async role=>({role,approvedAt:now-10,
  signature:await sign(role,custodyApprovalBytesV2(pins,g,role,now-10))})));
 const args={env,publicPins,buildDigest,readCurrentGrant:async()=>g};
 const api=single?await createOfficialOwnerCustodyV2(args):await createOfficialCustodyV2(args);
 const c={source:'xile_world_now',revision:1,anchorServerMs:now-600,anchorWorldMs:now-30000,
  serverMs:now,worldMs:now,rate:50};
 const p={id,kind:'referendum',status:'approved',preview:false,approvalPin:h(3),registry:h(4),commitment:g.commitment,
  eligibilityDigest:h(5),lawDigest:h(6),scopeId:single?g.scope:'all',clockRevision:1,clockAnchorServerMs:c.anchorServerMs,clockAnchorWorldMs:c.anchorWorldMs,
  opensAt:now+60000,closesAt:now+600000};
 const gate=newAdministrativePublicationGate({ownerUid:single?env.XILE_OWNER_UID:undefined,authorize:async()=>({verified:true,officialId:env.XILE_OWNER_UID,role:'superadmin',allowed:['publish-referendum']}),
  readClock:async()=>c,readProposal:async()=>p,readTerritory:async()=>null,readSigningCustody:api.readSigningCustody,
  readLaw:async()=>({id:'xile-next-referendum-equal-v1',approved:true,official:true,digest:p.lawDigest,
   playerWeight:1,politicalNpcWeight:1,validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',tie:'not-passed',zeroValid:'no-result'}),
  readVerifiedRosters:async()=>({verified:true,frozen:true,registry:p.registry,commitment:p.commitment,pollId:id,clockRevision:1,
   frozenAt:now-10,eligibilityDigest:p.eligibilityDigest,scope:p.scopeId,player:{namespace:'account-uid',root:h(7),registered:1,distinct:1},
   politicalNpc:{namespace:'political-cid',root:h(8),identityRoot:h(9),registered:500,distinct:500,population:25000000,
    parts:Array.from({length:500},(_,i)=>({first:1+50000*i,count:50000,registered:1,root:h(500+i)}))}})});
 const ready=await gate.check(id,{});
 assert.equal(ready.ready,true);
 await assert.rejects(api.readVerifiedRelease(id));
 Object.assign(g,{status:'enabled',buildDigest,planDigest:ready.planDigest,npcAuthorityDigest:h(102)});
 if(single)g.ownerConfirmation=await sign('owner',custodyOwnerReleaseBytesV2(pins,g));
 else g.confirmations=await Promise.all(roles.map(async role=>({role,signature:await sign(role,custodyReleaseBytesV2(pins,g,role))})));
 // Only the columns in the live contract are queried. No poll is ever opened.
 sql.prepare('INSERT INTO xile_ref_publication_approval VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(id,g.planDigest,'1',c.anchorWorldMs,c.anchorServerMs,p.opensAt,p.closesAt,p.registry,g.commitment,h(7),h(8),1,500,25000000,'[]','unused');
 sql.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES (?,?,?,?,?,?,?)')
  .run(id,'{}',g.npcAuthorityDigest,'A','a'.repeat(128),'B','b'.repeat(128));
 const authority=createOfficialAuthority({env,currentUser:async()=>null,sha256:async()=>null,...api});
 return {sql,args,env,pins,g,api,config,authority,secret};
}
test('deterministic dark bundle, no active routes or credentials, rejects all challenges',async()=>{
 assert.deepEqual(locked,await lockedCustodyManifestV2());
 assert.equal(locked.sha256,await digest(new TextEncoder().encode(locked.source)));
 assert.equal(locked.services.length,3);
 for(const s of locked.services){
  assert.deepEqual(s.subdomain,{enabled:false,previews_enabled:false});
  assert.equal(s.config.workers_dev||s.config.preview_urls,false);
  assert.deepEqual(s.config.routes,[]);assert.equal(s.config.vars.ENVIRONMENT,'disabled');
  assert.deepEqual(Object.keys(s.config.vars),['ENVIRONMENT','SCOPE']);
  const r=await worker.fetch(request([id,h(1),h(2),h(3)]),s.config.vars);
  assert.equal(r.status,403);assert.equal(await r.text(),'');
 }
});
test('gate custody precedes plan; exact joined build verification and D1 revocation',async()=>{
 const {g,authority,sql}=await fixture();
 assert.equal((await authority.readReleaseState(id)).planDigest,g.planDigest);
 sql.prepare('INSERT INTO xile_ref_signer_revocation VALUES(?,?)').run('unit-player',Date.now());
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
});
test('wrong contest, build, authority, policy, same approver, changed plan and role collision block',async()=>{
 const {g,authority,args,pins}=await fixture();
 assert.equal((await authority.readReleaseState(id+'x')).confirmed,false);
 for(const patch of [{buildDigest:h(2)},{npcAuthorityDigest:h(2)},{planDigest:h(2)},{preview:true},{revoked:true},
    {approvalEpoch:h(7)},{commitment:h(4)},{approvals:[g.approvals[0],g.approvals[0]]},
    {confirmations:g.approvals},{expiresAtUtcMs:now-100},{trustRoot:h(2)}]){
  const save={...g};Object.assign(g,patch);assert.equal((await authority.readReleaseState(id)).confirmed,false);Object.assign(g,save);
 }
 const p=structuredClone(args.publicPins);p.officers[0].publicKey=pins.signers[1].publicKey;
 await assert.rejects(custodyPinsV2(p),/collision/);
 await assert.rejects(custodyPinsV2({...args.publicPins,secret:'spurious field'}),/bundle/);
});
test('only custody proof, no arbitrary message, crossed service, stale challenge or revocation race',async()=>{
 const {config,authority,env,args}=await fixture();
 for(const q of [['receipt'],[id,h(1),h(2),h(3),h(4)],['z'.repeat(1024)]]){
  const r=await worker.fetch(request(q),config[0]);assert.equal(r.status,403);assert.equal(await r.text(),'');
 }
 const service=env[binding('player')],original=service.fetch;
 service.fetch=async r=>worker.fetch(r,config[1]);
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
 let replay;
 service.fetch=async r=>{if(!replay)replay=await original(r);return replay.clone();};
 assert.equal((await authority.readReleaseState(id)).confirmed,true);
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
 service.fetch=original;
 let call=0;
 const api=await createOfficialCustodyV2({...args,readCurrentGrant:async()=>({...await args.readCurrentGrant(),revoked:++call===2})});
 await assert.rejects(api.readSigningCustody(id),/inactive-grant/);
});

test('D1 custody journal uses separate phases, immutable proof rows and primary retirement',async()=>{
 const {g,sql,args,env}=await fixture();
 const ddl=schema('official-custody-grant');sql.exec(ddl);sql.exec(ddl);
 const readCurrentGrant=createPrimaryCustodyGrantReaderV2(env.XILE_ELECTION_DB);
 const api=await createOfficialCustodyV2({...args,readCurrentGrant});
 const authority=createOfficialAuthority({env,currentUser:async()=>null,sha256:async()=>null,...api});
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
 const ins='INTO xile_ref_custody_grant VALUES(?,?,?,?,?,?,?,?,?)';
 const vals=[id,g.trustRoot,g.approvalEpoch,g.commitment,g.approvals[0].approvedAt,g.approvals[1].approvedAt,
  g.expiresAtUtcMs,g.approvals[0].signature,g.approvals[1].signature];
 sql.prepare('INSERT '+ins).run(...vals);
 assert.equal((await api.readSigningCustody(id)).approved,true);
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
 assert.throws(()=>sql.prepare('INSERT OR REPLACE '+ins).run(...vals),/immutable/);
 const rel=sql.prepare('INSERT INTO xile_ref_custody_release VALUES(?,?,?,?,?,?)');
 const publish=plan=>rel.run(id,g.buildDigest,plan,g.npcAuthorityDigest,g.confirmations[0].signature,g.confirmations[1].signature);
 assert.throws(()=>publish(h(2)),/mismatched/);
 publish(g.planDigest);
 assert.equal((await authority.readReleaseState(id)).confirmed,true);
 sql.prepare('INSERT INTO xile_ref_custody_retired VALUES(?,?,?)').run('trust-root',g.trustRoot,Date.now());
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
 assert.throws(()=>sql.exec('DELETE FROM xile_ref_custody_retired'),/immutable/);
});

test('national owner: same-origin owner session is mandatory; three separate service keys and one approval UID',async()=>{
 const {env,api,g}=await fixture(true);
 assert.equal(api.verifySignerCustody.mode,'single-owner-v1');
 const custody=await api.readSigningCustody(id);
 assert.equal(custody.ownerUid,env.XILE_OWNER_UID);assert.equal(custody.ownerApproval.officialId,custody.ownerUid);
 assert.equal(custody.ownerApproval.role,'referendum-owner');assert.equal('approvals' in custody,false);
 const proof=await api.verifySignerCustody(await api.readVerifiedRelease(id));
 assert.equal(new Set([proof.ownerPublicKeyDigest,...proof.signerPublicKeyDigests]).size,4);
 const origin='https://xn--fjqs1p.shop',sha256=s=>digest(new TextEncoder().encode(s));
 const tag=await sha256(JSON.stringify(['civic-session-v1',env.XILE_OWNER_UID,h(9)]));
 const req=new Request(origin+'/api/admin/governance/referendums/'+id+'/publish',{
  method:'POST',headers:{Origin:origin,'X-Xile-Civic-Session':tag}});
 let session={user:{id:env.XILE_OWNER_UID},tokenHash:h(9)};
 const auth=createOfficialAuthority({env,sha256,currentUser:async()=>session,ownerApprovalMode:'single-owner-v1',...api});
 const cap=await auth.authenticateOwner(req);
 assert.ok(cap);assert.equal((await auth.authorizeFor(id)(cap)).officialId,g.ownerUid);
 session={user:{id:'other-user'},tokenHash:h(9)};
 assert.equal(await auth.authorizeFor(id)(cap),null);assert.equal(await auth.authenticateOwner(req),null);
});
test('single owner cannot be reassigned, impersonated by a role, replayed as another decision or silently downgraded',async()=>{
 const {args,authority,env,g,pins}=await fixture(true);
 assert.equal((await authority.readReleaseState(id)).confirmed,true);
 for(const patch of [{ownerUid:'other'},{ownerSignature:g.ownerConfirmation},{ownerConfirmation:g.ownerSignature},
  {registry:h(53)},{planDigest:h(54)},{commitment:h(55)},{buildDigest:h(56)},{npcAuthorityDigest:h(57)},
  {approvedAt:g.approvedAt+1},{expiresAtUtcMs:g.expiresAtUtcMs-1},{scope:'city'},{kind:'assembly'},
  {preview:true},{approvals:[]},{ownerConfirmation:''},{revoked:true}]){
  const saved={...g};Object.assign(g,patch);assert.equal((await authority.readReleaseState(id)).confirmed,false);
  for(const k of Object.keys(patch))delete g[k];Object.assign(g,saved);
 }
 const mixed={signers:pins.signers,owner:{...pins.owner,publicKey:pins.signers[0].publicKey}};
 await assert.rejects(custodyOwnerPinsV2(mixed,env.XILE_OWNER_UID),/collision/);
 await assert.rejects(createOfficialCustodyV2(args),/bundle/);
 env.XILE_OWNER_UID='other';
 await assert.rejects(createOfficialOwnerCustodyV2(args),/identity/);
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
});
test('single owner journal keeps ownership implicit in trust root, rejects unauthorized plan or retirement',async()=>{
 const {args,env,sql,g}=await fixture(true);
 const ddl=schema('official-owner-grant');sql.exec(ddl);sql.exec(ddl);
 const api=await createOfficialOwnerCustodyV2({...args,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const authority=createOfficialAuthority({env,currentUser:async()=>null,sha256:async()=>null,ownerApprovalMode:'single-owner-v1',...api});
 const vals=[id,g.trustRoot,g.approvalEpoch,g.registry,g.commitment,g.buildDigest,g.npcAuthorityDigest,g.approvedAt,g.expiresAtUtcMs,g.ownerSignature];
 sql.prepare('INSERT INTO xile_ref_owner_custody VALUES(?,?,?,?,?,?,?,?,?,?)').run(...vals);
 assert.equal((await api.readSigningCustody(id)).approved,true);
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
 const ins=sql.prepare('INSERT INTO xile_ref_owner_plan VALUES(?,?,?)');
 assert.throws(()=>ins.run(id,h(200),g.ownerConfirmation),/mismatched/);
 ins.run(id,g.planDigest,g.ownerConfirmation);
 assert.equal((await authority.readReleaseState(id)).confirmed,true);
 sql.prepare('INSERT INTO xile_ref_owner_retired VALUES(?,?,?)').run('approval-epoch',g.approvalEpoch,now);
 assert.equal((await authority.readReleaseState(id)).confirmed,false);
 assert.throws(()=>sql.exec('DELETE FROM xile_ref_owner_retired'),/immutable/);
});
