import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {bindPrivateC38Counter} from './official-custody-count.mjs';
import {custodyOwnerApprovalBytesV2,custodyOwnerReleaseBytesV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {freezePlayerCivicBasis} from './player-proof.mjs';
import {bytes,hex,scopes} from './official-custody-wire.mjs';
import {newOfficialCertificateReader} from './official-certificate.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newReceiptVerifier} from './receipt-auth.mjs';
import {newNpcV2ReceiptSigner} from './npc-v2-count-runner.mjs';
import {newNpcV2PrivateBallotVault} from './npc-v2-private-ballots.mjs';
const id='c38-ref-11111111-1111-4111-8111-111111111111',owner='11111111-1111-4111-8111-111111111112';
const h=n=>n.toString(16).padStart(64,'0');
function local(sql,timed){
 return {withSession(m){assert.equal(m,'first-primary');return this;},
  prepare(query){query=timed(query);const bind=(...args)=>({first:async()=>sql.prepare(query).get(...args),
   all:async()=>({success:true,results:sql.prepare(query).all(...args)}),
   run:()=>({success:true,meta:{changes:sql.prepare(query).run(...args).changes}})});return {bind,...bind()};},
  async batch(list){sql.exec('BEGIN');try{
   const output=list.map(s=>s.run());sql.exec('COMMIT');return output;
  }catch(e){sql.exec('ROLLBACK');throw e;}}};
}
const aes=()=>crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
async function fixture(){
 // In-memory simulated SQL clock only. No production data, cron, network
 // requests, pressure test or reliance on test startup speed.
 const sql=new DatabaseSync(':memory:'),world=new DatabaseSync(':memory:');
 const base=Date.now()-60000,iso=n=>new Date(base+n).toISOString();
 let t=0;
 for(const db of [sql,world])db.function('fixture_utc',()=>iso(t));
 const timed=x=>x.replaceAll("'now'","fixture_utc()").replaceAll("unixepoch('subsec')","unixepoch(fixture_utc(),'subsec')");
 world.exec(timed(readFileSync(process.env.XILE_WORLD_CLOCK_SCHEMA??new URL('./world-clock-test.sql',import.meta.url),'utf8')));
 sql.exec(timed(readFileSync(process.env.XILE_CIVIC_SCHEMA??new URL('./legacy-civic-test.sql',import.meta.url),'utf8')));
 for(const n of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority',
  'official-owner-grant','official-c38-player-cast-guard','referendum-revocation-barrier','npc-v2-private-ballots','npc-v2-count-runner'])
  sql.exec(timed(readFileSync(new URL('./'+n+'.sql',import.meta.url),'utf8')));
 const db=local(sql,timed),keys=new Map(),privates=new Map();
 async function make(role){
  const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const raw=await crypto.subtle.exportKey('pkcs8',k.privateKey);
  keys.set(role,hex(raw));privates.set(role,await crypto.subtle.importKey('pkcs8',raw,'Ed25519',false,['sign']));
  return {keyId:'unit-'+role,publicKey:hex(await crypto.subtle.exportKey('raw',k.publicKey))};
 }
 const publicPins={owner:{...await make('owner'),role:'referendum-owner',officialId:owner},
  signers:await Promise.all(scopes.map(async (scope,i)=>({...await make(scope),scope,custodianId:'private-worker-'+i,
   notBefore:base-60000,notAfter:base+3600000,notBeforeEvidence:h(400+i)})))};
 const pins=await custodyOwnerPinsV2(publicPins,owner);
 const exec=(q,...args)=>sql.prepare(q).run(...args);
 for(const k of pins.signers)exec('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)',k.keyId,k.scope,'Ed25519',k.publicKey,k.notBefore,k.notAfter);
 exec('INSERT INTO civic_elections VALUES(?,?,?,?,?)',id,'虚构公共图书馆延长开放？','referendum',iso(10000),iso(20000));
 exec("INSERT INTO civic_options VALUES(?,'yes','赞成',1),(?,'no','反对',2)",id,id);
 exec('INSERT INTO civic_roll VALUES(?,?)',id,owner);
 exec('INSERT INTO civic_publications(election_id) VALUES(?)',id);
 const playerRollKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
 const p=await freezePlayerCivicBasis({db,playerRollKey},id);
 const g={id,ownerUid:owner,scope:'nationwide-referendum-only',kind:'referendum',approvalMode:'single-owner-v1',
  environment:'production',preview:false,trustRoot:pins.trustRoot,registry:h(1),commitment:h(2),
  approvalEpoch:h(3),buildDigest:h(4),npcAuthorityDigest:h(5),approvedAt:base,
  expiresAtUtcMs:base+900000,planDigest:h(7)};
 const sign=async m=>hex(await crypto.subtle.sign('Ed25519',privates.get('owner'),await m));
 g.ownerSignature=await sign(custodyOwnerApprovalBytesV2(pins,g));
 g.ownerConfirmation=await sign(custodyOwnerReleaseBytesV2(pins,g));
 const plan=Array.from({length:500},(_,i)=>({first:1+50000*i,count:50000,registered:1}));
 // An already-audited upstream authority row is a test fixture in this writer-only contract.
 exec("INSERT INTO xile_ref_npc_v2_authority VALUES(?,'{}',?,'curator',?,'auditor',?)",id,h(5),h(99).repeat(2),h(98).repeat(2));
 exec('INSERT INTO xile_ref_owner_custody VALUES(?,?,?,?,?,?,?,?,?,?)',id,pins.trustRoot,g.approvalEpoch,g.registry,g.commitment,g.buildDigest,g.npcAuthorityDigest,g.approvedAt,g.expiresAtUtcMs,g.ownerSignature);
 exec('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
  id,h(7),'1',base,base,base+500000,base+1000000,h(1),h(2),p.playerRollRoot,h(8),1,500,25000000,JSON.stringify(plan),'private-entropy-v2:'+id);
 exec('INSERT INTO xile_ref_owner_plan VALUES(?,?,?)',id,g.planDigest,g.ownerConfirmation);
 exec('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,g.planDigest,'1',base);
 function worker(role,overrides={},config={}){
  const k=pins.signers.find(x=>x.scope===role),env={ENVIRONMENT:'production',XILE_C38_COUNTER:'enabled',SCOPE:role,
   XILE_ELECTION_DB:db,XILE_WORLD_DB:local(world,timed),XILE_OWNER_UID:owner,KEY_ID:k.keyId,TRUST_ROOT:pins.trustRoot,
   CUSTODY_ED25519_PKCS8:keys.get(role),NOT_BEFORE:k.notBefore,NOT_AFTER:k.notAfter,BUILD_DIGEST:h(4),...overrides};
  const Entry=bindPrivateC38Counter(class {constructor(){this.env=env;}},async()=>({publicPins,buildDigest:h(4),playerRollKey,...config}));
  return new Entry();
 }
 function cast(){
  t=12000;exec('INSERT INTO civic_cast VALUES(?,?,?,?)',id,owner,h(100),'yes');t=30000;
 }
 return {sql,db,worker,cast,exec,pins,privates,keys,base};
}
test('clock, signed grant, exact role and sealed cast → player proof; failed authorization cannot sign, retry does not double-count',async()=>{
 const {sql,worker,cast,exec,keys}=await fixture();
 const cert=worker('certifier'),player=worker('player');
 assert.equal((await cert.advance(id)).status,'unavailable');
 cast();
 assert.equal((await player.advance(id)).status,'unavailable');
 assert.equal((await worker('certifier',{CUSTODY_ED25519_PKCS8:keys.get('player')}).advance(id)).status,'unavailable');
 assert.deepEqual(await cert.advance(id),{status:'closed'});
 for(const extra of [{XILE_C38_COUNTER:'off'},{ENVIRONMENT:'preview'},{BUILD_DIGEST:h(23)},{XILE_DB:{}},{TRUST_ROOT:h(24)}])
  assert.equal((await worker('player',extra).advance(id)).status,'unavailable');
 assert.equal((await player.advance(id,bytes([1]))).status,'unavailable');
 assert.equal((await player.advance({id,yes:18})).status,'unavailable');
 assert.equal((await worker('player',{},{playerRollKey:await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign'])}).advance(id)).status,'unavailable');
 assert.equal(sql.prepare('SELECT count(*) n FROM xile_ref_receipt_proof').get().n,0);
 assert.deepEqual(await player.advance(id),{status:'player-recorded'});
 assert.deepEqual(await player.advance(id),{status:'player-replayed'});
 assert.equal(sql.prepare('SELECT sum(yes) n FROM xile_new_referendum_progress').get().n,1);
 assert.deepEqual(await cert.advance(id),{status:'awaiting-receipts'});
 exec('INSERT INTO xile_ref_publication_revoked VALUES(?,?)',id,Date.now());
 assert.equal((await player.advance(id)).status,'unavailable');
 assert.equal((await cert.advance(id)).status,'unavailable');
});
test('missing meter fails before a lease, a population read or a receipt',async()=>{
 const {sql,worker,cast}=await fixture();
 cast();await worker('certifier').advance(id);
 const npc={quota:{status:async()=>null,reserve:assert.fail,claim:assert.fail,finish:assert.fail},
  readNeed:async()=>({contestId:id,population:25000000,part:0,scope:'official-c38-closed',status:'ready',verified:true,attempt:0}),
  readApprovedPreset:assert.fail,readPrivatePackage:assert.fail,eligibility:{readPart:assert.fail},
  entropyKey:await aes(),ballotKey:await aes(),ballotKeyId:'test-vault',measure:assert.fail};
 assert.deepEqual(await worker('political-npc',{},{npc}).advance(id),{status:'unknown-usage'});
 for(const table of ['xile_npc_v2_count_cursor','xile_new_referendum_progress','xile_ref_receipt_proof'])
  assert.equal(sql.prepare('SELECT count(*) n FROM '+table).get().n,0);
});
test('500 synthetic signed archive summaries + one player: no premature result, 251:250, verified replay',async()=>{
 // Fixture proof metadata and encrypted bitmaps only; no population simulation.
 const {worker,cast,db,pins,privates,base,sql}=await fixture();
 cast();const cert=worker('certifier');
 assert.equal((await cert.advance(id)).status,'closed');
 assert.equal((await worker('player').advance(id)).status,'player-recorded');
 const verifier=newReceiptVerifier(pins.signers.slice(0,2).map(k=>({...k,source:k.scope})));
 const vault=newNpcV2PrivateBallotVault({key:await aes(),keyId:'test-vault'});
 const ingest=newOfficialReceiptIngest({db,verifier,privateBallotVault:vault,requireNpcArchive:true,
  gameNow:()=>base+1500000,utcNow:Date.now});
 const signer=newNpcV2ReceiptSigner(pins.signers[1].keyId,privates.get('political-npc'));
 for(let part=0;part<500;part++){
  if(part===499)assert.equal((await cert.advance(id)).status,'awaiting-receipts');
  const yes=part%2,receipt={electionId:id,source:'political-npc',part,registry:h(1),commitment:h(2),
   ballotRoot:h(1000+part),counts:{registered:1,yes,no:1-yes,invalid:0,blank:0}};
  const packed=new Uint8Array(12500);packed[0]=yes?2:3;
  const archive=await vault.seal({receipt,count:50000,packed});
  assert.equal((await ingest(await signer.sign(receipt),archive)).accepted,true);
 }
 assert.deepEqual(await cert.advance(id),{status:'certified'});
 assert.deepEqual(await cert.advance(id),{status:'certified'});
 const proof=await newOfficialCertificateReader({db,certifierKeys:[pins.signers[2]]}).read(id);
 assert.equal(proof.combined.yes,251);assert.equal(proof.combined.no,250);assert.equal(proof.outcome,'pass');
 assert.equal(sql.prepare('SELECT count(*) n FROM xile_ref_certificate').get().n,1);
});
