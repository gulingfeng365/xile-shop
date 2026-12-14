import schedule,{advancePrivateC38Schedule} from './official-custody-scheduler.mjs';
import {LIMITS,ledger,SCHEMA} from '../../v40/budget/ops/quota-reservations.mjs';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
import {newReferendumEntropy,newReferendumEntropyVault} from './referendum-entropy.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {ISSUE_AXES} from './npc-political-profile.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {bindPrivateC38Counter} from './official-custody-count.mjs';
import {custodyOwnerApprovalBytesV2,custodyOwnerReleaseBytesV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {freezePlayerCivicBasis} from './player-proof.mjs';
import {bytes,hex,scopes} from './official-custody-wire.mjs';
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
async function fixture(prepare){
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
  'official-owner-grant','official-c38-player-cast-guard','referendum-revocation-barrier','npc-v2-private-ballots','npc-v2-count-runner','referendum-entropy'])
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
 const prep=await prepare(db,base);
 const g={id,ownerUid:owner,scope:'nationwide-referendum-only',kind:'referendum',approvalMode:'single-owner-v1',
  environment:'production',preview:false,trustRoot:pins.trustRoot,registry:h(1),commitment:prep.commitment,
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
  id,h(7),'1',base,base,base+500000,base+1000000,h(1),prep.commitment,p.playerRollRoot,prep.manifest,1,500,25000000,JSON.stringify(plan),'private-entropy-v2:'+id);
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
 return {sql,db,worker,cast,exec,pins,world:local(world,timed),prep};
}
// One bounded synthetic interval. It exercises the live reader and mandatory
// vault end to end, not the real population, account billing or its capacity.
async function prepareNpc(db,base){
 const approved={id,text:'虚构公共图书馆延长开放？',registry:h(1),worldMs:base,verified:true,
  authorityPin:h(5),snapshotRoot:h(31),identityRoot:h(32),population:25000000,memoryRoot:h(33),
  sourceContext:{clockRevision:1,profileLogicDigest:h(34),privateTraitsRoot:h(35)},
  effects:[{axis:'education',change:1,verified:true}]};
 const readApprovedPreset=async()=>approved;
 const entropyKey=await aes(),ballotKey=await aes(),ballotKeyId='unit-vault';
 const model=createNpcV2EntropyModel({readApprovedPreset,requireSourceContext:true});
 const archive=newReferendumEntropy({db,model,vault:newReferendumEntropyVault(entropyKey),readCertified:async()=>null});
 const {lock}=await archive.reserve({id,text:approved.text,registry:h(1),worldMs:base});
 const {commitment}=lock;
 const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:base,clockRevision:1,eventHighWater:0,birthHighWater:0,
  censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',population:25000000,districts:[0,1,2,3,4,5,6,7]};
 fence.basisDigest=await c38EligibilityBasisDigest(fence);
 const parts=Array.from({length:500},(_,part)=>({part,first:1+50000*part,count:50000,registered:1,rollRoot:h(5000+part)}));
 parts[0].rollRoot=await npcV2FrozenRollRoot({contestId:id,commitment,part:0},['PN000000001']);
 const pkg=await encodeC38RollPackage({...approved,commitment,fence,parts});
 const eligibility={readPart:async({part})=>({...parts[part],basisDigest:fence.basisDigest})};
 const vec=x=>Object.fromEntries(Object.keys(LIMITS).map(k=>[k,x])),readNeed=async()=>({
  contestId:id,population:25000000,part:0,scope:'official-c38-closed',status:'ready',verified:true,attempt:0,
  ceiling:vec(1),reserveForOtherWork:vec(0)});
 const track=[];
 const measure=async({job},run)=>{
  track.push('measure');await run();
  return {verifiedMeter:true,job,actual:vec(1)};
 };
 const readBudget=async({serverMs})=>({enabled:true,units:50000,maxUnits:50000,
   utcDay:Math.floor(serverMs/86400000),validUntil:serverMs+120000});
 const readVerifiedMemory=async()=>({verified:true,root:h(33),lookup:()=>({education:25})});
 async function readVerifiedShard({pin,first,count}){
  track.push('read');
  function* rows(){
   for(let ordinal=first;ordinal<first+count;ordinal++){
    const cid='PN'+String(ordinal).padStart(9,'0'),eligible=ordinal===1;
    yield {ordinal,cid,eligible,district:0,profile:eligible?{...pin,cid,incomeBand:2,educationLevel:3,age:26,
     occupation:'教育',trustBp:5000,serviceBp:5000,participationBp:5000,party:{scope:'fictional-party',
       affinity:Object.fromEntries(ISSUE_AXES.map(k=>[k,0])),identificationBp:3000},
     values:{scope:'fictional-values',danmeiAffinity:5500,creativeFreedom:6600,
      socialProgress:7000,pluralism:5500,heritageAttachment:5000}}:null};
   }
  }
  return {...pin,verified:true,rows:rows()};
 }
 return {commitment,manifest:pkg.manifest,track,npc:{readNeed,readBudget,measure,readApprovedPreset,
  eligibility,readPrivatePackage:async m=>m===pkg.manifest?pkg.text:null,entropyKey,ballotKey,ballotKeyId,
  readVerifiedShard,readVerifiedMemory}};
}

async function ops(){
 const sql=new DatabaseSync(':memory:'),account='synthetic-ops';
 for(const q of SCHEMA)sql.exec(q);
 const db={withSession(m){assert.equal(m,'first-primary');return this;},prepare(q){return {bind(...values){
  const params=[Object.fromEntries(values.map((v,i)=>['?'+(i+1),v]))];
  return {first:()=>sql.prepare(q).get(...params),
   use:()=>({success:true,results:sql.prepare(q).all(...params)})};
 }};},async batch(statements){
  sql.exec('BEGIN');try{const r=statements.map(x=>x.use());sql.exec('COMMIT');return r;}
  catch(e){sql.exec('ROLLBACK');throw e;}
 }};
 const secret=crypto.getRandomValues(new Uint8Array(32)),key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const ingestor=ledger(db,account,secret),quota=ledger(db,account);
 async function refresh(){
  const now=Date.now();
  const body=JSON.stringify({scope:'account-billing',account,since:now-60000,sampled:now-100,through:now-100,
   until:now+86400000,profile:LIMITS,usage:Object.fromEntries(Object.keys(LIMITS).map(k=>[k,1]))});
  const mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(body)));
  assert.equal((await ingestor.ingest(body,mac)).updated,true);
 }
 return {db,sql,refresh,account,quota};
}
test('scheduled-only: no stale budget, premature closure, wrong deployment, replay or public data',async()=>{
 const {sql,worker,cast,prep,db,pins,world,exec}=await fixture(prepareNpc);
 const o=await ops(),npc=worker('political-npc',{},{npc:{...prep.npc,quota:o.quota}});
 const env={ENVIRONMENT:'production',XILE_C38_SCHEDULE:'enabled',XILE_OPS_ACCOUNT:o.account,BUILD_DIGEST:h(4),
  TRUST_ROOT:pins.trustRoot,XILE_OPS_DB:o.db,XILE_WORLD_DB:world,XILE_ELECTION_DB:db,
  XILE_COUNTER_CERTIFIER:worker('certifier'),XILE_COUNTER_PLAYER:worker('player'),XILE_COUNTER_POLITICAL_NPC:npc};
 assert.equal(schedule.fetch,undefined);
 const tick=(extra={},at=Date.now())=>advancePrivateC38Schedule({...env,...extra},at);
 assert.deepEqual(await tick(),{status:'budget-unavailable'});
 await o.refresh();
 assert.deepEqual(await tick(),{status:'idle'});
 cast();
 for(const e of [{XILE_DB:{}},{XILE_C38_SCHEDULE:'off'},{ENVIRONMENT:'preview'},{XILE_OPS_DB:db},
  {XILE_COUNTER_PLAYER:env.XILE_COUNTER_CERTIFIER}])assert.equal((await tick(e)).status,'unavailable');
 assert.deepEqual(await tick({BUILD_DIGEST:h(8)}),{status:'idle'});
 assert.deepEqual(await tick({},Date.now()-400000),{status:'unavailable'});
 assert.deepEqual(await tick(),{status:'closed'});
 assert.deepEqual(await tick(),{status:'player-recorded'});
 await schedule.scheduled({scheduledTime:Date.now()},env);
 assert.deepEqual(prep.track,['measure','read']);
 assert.equal(sql.prepare('SELECT next_part FROM xile_npc_v2_count_cursor').get().next_part,1);
 assert.equal(await o.quota.state('civic2:'+id+':0:0'),'finished');
 for(const table of ['xile_ref_entropy_lock','xile_ref_npc_private_ballots'])
  assert.equal(sql.prepare('SELECT count(*) n FROM '+table).get().n,1);
 for(const table of ['xile_ref_receipt_proof','xile_new_referendum_progress'])
  assert.equal(sql.prepare('SELECT count(*) n FROM '+table).get().n,2);
 assert.equal(sql.prepare('SELECT count(*) n FROM xile_ref_certificate').get().n,0);
 assert.equal((await tick()).status,'deferred'); // readNeed still identifies the prior part
 assert.deepEqual(prep.track,['measure','read']);
 exec('INSERT INTO xile_ref_publication_revoked VALUES(?,?)',id,Date.now());
 assert.deepEqual(await tick(),{status:'idle'});
});
