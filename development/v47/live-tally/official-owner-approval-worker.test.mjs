import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {binding,scopes,hex,bytes,digest} from './official-custody-wire.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialAuthority} from './official-launch-manifest-authority.mjs';
import lockedWorker,{createOwnerApprovalWorkerV2} from './official-owner-approval-worker.mjs';
import {forwardOwnerReviewV2} from './official-owner-forward.mjs';
import {ownerApprovalDarkManifestV2} from './official-owner-manifest.mjs';
import prover from './official-custody-worker.mjs';
const origin='https://xn--fjqs1p.shop',id='c38-ref-unit-case',uid='owner-unit-only',h=n=>n.toString(16).padStart(64,'0');
const enc=new TextEncoder(),stringhash=x=>digest(enc.encode(x));
function store(sql){
 return {withSession(m){assert.equal(m,'first-primary');return this;},
  prepare(query){return {bind:(...args)=>({first:async()=>sql.prepare(query).get(...args),
   all:async()=>({results:sql.prepare(query).all(...args)}),
   run:()=>({success:true,meta:{changes:sql.prepare(query).run(...args).changes}})})};},
  async batch(list){sql.exec('BEGIN');try{
   const output=list.map(s=>s.run());sql.exec('COMMIT');return output;
  }catch(e){sql.exec('ROLLBACK');throw e;}}};
}
async function setup(){
 const now=Date.now(),token='X'.repeat(43),tokenHash=await stringhash(token);
 const tag=await digest(bytes(['civic-session-v1',uid,tokenHash]));
 const sql=new DatabaseSync(':memory:'),auth=new DatabaseSync(':memory:');
 for(const n of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority','official-owner-grant'])
  sql.exec(readFileSync(new URL('./'+n+'.sql',import.meta.url),'utf8'));
 auth.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);');
 auth.prepare('INSERT INTO users VALUES(?)').run(uid);
 auth.prepare('INSERT INTO sessions VALUES(?,?,?)').run(uid,tokenHash,new Date(now+300000).toISOString());
 const env={XILE_OWNER_UID:uid,XILE_DB:store(auth),XILE_ELECTION_DB:store(sql),XILE_WORLD_DB:store(new DatabaseSync(':memory:')),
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
 const c={source:'xile_world_now',revision:1,anchorServerMs:now-100,anchorWorldMs:now-5000,serverMs:now,worldMs:now,rate:50};
 const d={id,kind:'referendum',title:'虚构城市公交是否延长一小时',playerRoll:1,playerRollRoot:h(5),civicRevision:h(6),
  opensAt:new Date(now+30000).toISOString(),closesAt:new Date(now+180000).toISOString(),clockRevision:1,
  opensAtGameMs:now+1500000,closesAtGameMs:now+9000000};
 const p={id,kind:'referendum',status:'approved',scopeId:'nationwide-referendum-only',preview:false,approvalPin:h(1),
  registry:h(2),commitment:h(3),eligibilityDigest:h(4),lawDigest:h(7),authorityPin:h(8),npcManifest:h(9),playerRollRoot:h(5),
  playerRoll:1,civicRevision:h(6),proposalText:d.title,clockRevision:1,clockAnchorWorldMs:c.anchorWorldMs,
  clockAnchorServerMs:c.anchorServerMs,opensAt:d.opensAtGameMs,closesAt:d.closesAtGameMs};
 const law={id:'xile-next-referendum-equal-v1',digest:p.lawDigest,approved:true,official:true,playerWeight:1,politicalNpcWeight:1,
  validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',tie:'not-passed',zeroValid:'no-result'};
 const r={verified:true,frozen:true,pollId:id,scope:p.scopeId,registry:p.registry,commitment:p.commitment,
  clockRevision:1,frozenAt:now-100,eligibilityDigest:p.eligibilityDigest,
  player:{namespace:'account-uid',registered:1,distinct:1,root:p.playerRollRoot},
  politicalNpc:{namespace:'political-cid',registered:500,distinct:500,population:25000000,root:p.npcManifest,identityRoot:h(10),
   parts:Array.from({length:500},(_,i)=>({first:1+i*50000,count:50000,registered:1,root:h(1000+i)}))}};
 sql.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)')
  .run(id,'{}',p.authorityPin,'curator','a'.repeat(128),'audit','b'.repeat(128));
 const resolve=()=>({publicPins,buildDigest:h(800),readClock:async()=>c,readBoundDraft:async()=>d,readVerifiedRosters:async()=>r,
  readVettedSource:async()=>({proposal:p,law,vaultRef:'unit-ref',expiresAtUtcMs:now+300000})});
 const worker=createOwnerApprovalWorkerV2(resolve);
 const app={XILE_OWNER_APPROVAL:{fetch:req=>worker.fetch(req,env)}};
 function req(op,review,patch={}){
  return new Request(origin+'/api/admin/governance/referendums/'+id+'/'+op,{method:'POST',headers:{
   'Origin':origin,'Sec-Fetch-Site':'same-origin','X-Xile-Civic-Session':tag,Cookie:'__Host-xile_session='+token,
   ...(review?{'X-Xile-Civic-Review':review}:{}),...patch}});
 }
 const call=(...args)=>forwardOwnerReviewV2(req(...args),app);
 const count=table=>sql.prepare('SELECT count(*) AS n FROM '+table).get().n;
 return {req,call,sql,auth,env,d,c,p,r,law,count,publicPins};
}
test('private disabled bundle deterministic; even an attached key does not turn on the dark entry',async()=>{
 const {req,env}=await setup();
 assert.equal((await lockedWorker.fetch(req('review'),env)).status,403);
 const x=await ownerApprovalDarkManifestV2();
 assert.deepEqual(x,await ownerApprovalDarkManifestV2());
 assert.deepEqual(x.routes,[]);assert.equal(x.subdomain.enabled,false);assert.equal(x.subdomain.previews_enabled,false);
 assert.deepEqual(x.scriptMetadata.bindings,[{name:'ENVIRONMENT',type:'plain_text',text:'disabled'}]);
 assert.ok(!JSON.stringify(x).includes(env.OWNER_APPROVAL_ED25519_PKCS8));
});
test('one authenticated approval seals exact plan, never opens or votes, all persisted evidence verifies',async()=>{
 const {call,env,count,publicPins}=await setup();
 const review=await call('review');assert.equal(review.status,200);
 const rec=await review.json();assert.deepEqual(Object.keys(rec),['id','reviewDigest','title','opensAt','closesAt','player','politicalNpc']);
 assert.equal(count('xile_ref_owner_custody'),0);
 const response=await call('approve',rec.reviewDigest);assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{id,reviewDigest:rec.reviewDigest,approved:true});
 for(const name of ['xile_ref_owner_custody','xile_ref_publication_approval','xile_ref_owner_plan'])assert.equal(count(name),1);
 for(const name of ['xile_ref_publication_seal','xile_new_referendum'])assert.equal(count(name),0);
 const control=await createOfficialOwnerCustodyV2({env,publicPins,buildDigest:env.BUILD_DIGEST,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const auth=createOfficialAuthority({env,sha256:stringhash,currentUser:async()=>null,...control,ownerApprovalMode:'single-owner-v1'});
 assert.equal((await auth.readReleaseState(id)).confirmed,true);
 const retry=await call('approve',rec.reviewDigest);assert.equal(retry.status,200);
 assert.deepEqual(await retry.json(),{id,reviewDigest:rec.reviewDigest,approved:true});
 assert.equal((await call('approve',h(923))).status,403);
 assert.equal(count('xile_ref_owner_custody'),1);
});
test('reject other origin, absent owner session, changed issue, modified time, lost custody, revoked login and unbound review',async()=>{
 const {call,d,p,c,auth,count,env}=await setup();
 const {reviewDigest}=await (await call('review')).json();
 for(const patch of [{'Origin':'https://not-allowed.invalid'},{'Sec-Fetch-Site':'same-site'},{'X-Xile-Civic-Session':h(9)}, {Cookie:''}])
  assert.equal((await call('approve',reviewDigest,patch)).status,403);
 assert.equal((await call('approve',h(10))).status,403);
 c.rate=1;assert.equal((await call('approve',reviewDigest)).status,403);c.rate=50;
 const title=d.title;d.title=p.proposalText='changed';assert.equal((await call('approve',reviewDigest)).status,403);d.title=p.proposalText=title;
 const k=binding('player'),b=env[k];env[k]=env[binding('certifier')];assert.equal((await call('approve',reviewDigest)).status,403);env[k]=b;
 auth.exec('DELETE FROM sessions');assert.equal((await call('approve',reviewDigest)).status,403);
 assert.equal(count('xile_ref_owner_custody'),0);
});
test('authority withdrawn before commit cannot leave half-approved rows',async()=>{
 const {call,sql,count}=await setup();const {reviewDigest}=await (await call('review')).json();
 sql.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)').run(id,Date.now());
 assert.equal((await call('approve',reviewDigest)).status,403);
 assert.equal(count('xile_ref_owner_custody'),0);assert.equal(count('xile_ref_publication_approval'),0);
});
test('failure during the last insert rolls back both preceding writes',async()=>{
 const {call,sql,count}=await setup();const {reviewDigest}=await (await call('review')).json();
 sql.exec("CREATE TRIGGER stop_final BEFORE INSERT ON xile_ref_owner_plan BEGIN SELECT RAISE(ABORT,'unit'); END;");
 assert.equal((await call('approve',reviewDigest)).status,403);
 for(const n of ['xile_ref_owner_custody','xile_ref_publication_approval','xile_ref_owner_plan'])assert.equal(count(n),0);
});
