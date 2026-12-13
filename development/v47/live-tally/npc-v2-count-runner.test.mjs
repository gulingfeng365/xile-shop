import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
import {newReferendumEntropy,newReferendumEntropyVault} from './referendum-entropy.mjs';
import {ISSUE_AXES} from './npc-political-profile.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {newReceiptVerifier} from './receipt-auth.mjs';
import {newNpcV2PrivateBallotVault} from './npc-v2-private-ballots.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newNpcV2CountRunner,newNpcV2RunnerStore,newNpcV2ReceiptSigner} from './npc-v2-count-runner.mjs';
const hex=x=>Buffer.from(x).toString('hex');
const H=n=>String(n).repeat(64);
const cid=n=>'PN'+String(n).padStart(9,'0');
const t=1798103607942, id='isolated-npc-v2-count', population=25_000_000;
const plan=Array.from({length:500},(_,i)=>({first:i*50000+1,count:50000,registered:1}));
const config={id,text:'批准增加住宅供给',worldMs:t,registry:H(1)};
const snapshot={authorityPin:H(7),snapshotRoot:H(3),identityRoot:H(4),population,memoryRoot:H(5),effects:[{axis:'housing',change:1,verified:true}]};
const npc=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const player=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const keys=await Promise.all([['political-npc',npc],['player',player]].map(async ([source,pair])=>({
 keyId:source,source,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey))
})));
const signer=newNpcV2ReceiptSigner('political-npc',npc.privateKey);
async function fixture(opts={}){
 const disk=opts.disk??':memory:';
 const openDb=()=>new DatabaseSync(disk);
 let sql=openDb();
 const parts=500;
 const rowsTotal=parts*50000;
 const eligible=i=>opts.dense?i%20!==0:i===0;
 const eligibleCount=opts.dense?47500:1;
 const fixturePlan=plan.slice(0,parts).map(p=>({...p,registered:eligibleCount}));
 const fixtureSnapshot={...snapshot,population:rowsTotal};
 sql.exec('PRAGMA foreign_keys=ON;');
 for(const f of ['schema.sql','certification-persistence.sql','referendum-publication-persistence.sql','referendum-entropy.sql','npc-v2-count-runner.sql'])
  sql.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 if(opts.ballotVault)sql.exec(readFileSync(new URL('npc-v2-private-ballots.sql',import.meta.url),'utf8'));
 const p={
  prepare(query){return {bind(...params){return {first:async()=>sql.prepare(query).get(...params),
   run:async()=>({success:true,meta:sql.prepare(query).run(...params)}),query,params};}};},
  async batch(stmts){
   sql.exec('BEGIN');
   try{const result=stmts.map(({query,params})=>({success:true,meta:sql.prepare(query).run(...params)}));sql.exec('COMMIT');return result}
   catch(e){sql.exec('ROLLBACK');throw e}
  },withSession(){return this;}
 };
 for(const k of keys)sql.prepare('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)').run(k.keyId,k.source,'Ed25519',k.publicKey,1,CLOCK_END);
 const model=createNpcV2EntropyModel({readApprovedPreset:async()=>({...config,...fixtureSnapshot,verified:true})});
 const vault=newReferendumEntropyVault(await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']));
 const entropy=newReferendumEntropy({db:p,model,vault,readCertified:async()=>null});
 const {lock}=await entropy.reserve(config);
 sql.prepare('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(id,H(8),'world:1',t,Date.now(),t+100000,t+110000,config.registry,lock.commitment,H(6),H(9),1,parts*eligibleCount,rowsTotal,JSON.stringify(fixturePlan),'fixture-vault');
 if(!opts.unsealed)sql.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)').run(id,H(8),'world:1',t+1);
 const close=()=>sql.prepare('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?').run(t+110001,id);
 if(!opts.open&&!opts.unsealed)close();
 let wall=1785000000000,world=opts.open?t+102000:t+110002, read=0,rev=1;
 const readBudget=opts.readBudget??(async({serverMs})=>({enabled:true,units:50000,maxUnits:opts.max??200000,utcDay:Math.floor(serverMs/86400000),validUntil:serverMs+10000}));
 const store=newNpcV2RunnerStore(p);
 const freshIngest=()=>newOfficialReceiptIngest({db:p,verifier:newReceiptVerifier(keys),gameNow:()=>world,utcNow:()=>wall,privateBallotVault:opts.ballotVault,requireNpcArchive:Boolean(opts.ballotVault)});
 const deps={store,readClock:async()=>({worldMs:world,serverMs:wall,revision:rev,rate:50}),readBudget,entropy,model,signer,ballotVault:opts.ballotVault,leaseMs:opts.leaseMs??1000,
  readFrozenRoll:async k=>({...k,verified:true,rollRoot:await npcV2FrozenRollRoot({contestId:id,...k},opts.dense?Array.from({length:k.count},(_,i)=>eligible(i)?cid(k.first+i):null).filter(Boolean):[cid(k.first)])}),
  readVerifiedShard:async({first,count})=>{
   read++;
   if(opts.onRead)await opts.onRead();
   function* rows(){for(let i=0;i<count;i++){
    const n=first+i,c=cid(n);
    yield {ordinal:n,cid:c,eligible:eligible(i),profile:!eligible(i)?null:{cid:c,snapshotRoot:snapshot.snapshotRoot,identityRoot:snapshot.identityRoot,
     scope:'fictional-npc-only',age:31,occupation:'制造',incomeBand:3,educationLevel:3,serviceBp:4100,trustBp:4400,participationBp:9000,
     party:{scope:'fictional-party',affinity:Object.fromEntries(ISSUE_AXES.map(k=>[k,0])),identificationBp:0},
     values:{scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000}}};
   }}
   return {...fixtureSnapshot,frozenWorldMs:t,verified:true,rows:rows()};
  },readVerifiedMemory:async()=>({verified:true,root:snapshot.memoryRoot,lookup:()=>({})})};
 const runner=extra=>newNpcV2CountRunner({...deps,store:newNpcV2RunnerStore(p),
  entropy:newReferendumEntropy({db:p,model,vault,readCertified:async()=>null}),ingest:freshIngest(),...extra});
 const rowCount=tbl=>sql.prepare('SELECT count(*) n FROM '+tbl).get().n;
 const cursor=()=>sql.prepare('SELECT next_part n FROM xile_npc_v2_count_cursor').get()?.n??0;
 const usage=()=>sql.prepare('SELECT SUM(reserved_units) n FROM xile_npc_v2_count_budget').get().n??0;
 const revoke=()=>sql.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?,?)').run(id,wall);
 return {get sql(){return sql;},runner,store,freshIngest,close,revoke,rowCount,cursor,usage,read:()=>read,
  reopen:()=>{assert.notEqual(disk,':memory:');sql.close();sql=openDb();sql.exec('PRAGMA foreign_keys=ON;');},
  shutdown:()=>sql.close(),
  advance:n=>{wall+=n;world+=n*50;},revision:()=>{rev++;}};
}
const CLOCK_END=253402271999999;
test('registered 25M model plan: two bounded signed chunks advance only confirmed persistent receipts',async()=>{
 const f=await fixture(),run=f.runner();
 assert.deepEqual(await run(id),{status:'checkpointed',part:0,replayed:false});
 assert.deepEqual(await run(id),{status:'checkpointed',part:1,replayed:false});
 assert.equal(f.cursor(),2);assert.equal(f.read(),2);assert.equal(f.usage(),100000);
 assert.equal(f.rowCount('xile_ref_receipt_proof'),2);
 assert.equal(f.rowCount('xile_new_referendum_progress'),2);
});
test('overlapping ticks admit a single runner/charge, subsequent tick counts the next part',async()=>{
 let unlock,started;
 const enter=new Promise(r=>{started=r;}),block=new Promise(r=>{unlock=r;});
 const f=await fixture({onRead:()=>{started();return block;}}),a=f.runner(),b=f.runner();
 const p=a(id);await enter;assert.deepEqual(await b(id),{status:'deferred'});
 assert.equal(f.usage(),50000);unlock();await p;assert.equal(f.cursor(),1);
 assert.equal((await b(id)).part,1);
});
test('ambiguous ingest/crash retries exact part and charges retries rather than double-counting',async()=>{
 const f=await fixture(),base=f.store.finish;
 let first=true;
 const run=f.runner({store:{...f.store,finish:async x=>{
  if(first){first=false;throw Error('synthetic response lost after ingest');}return base(x);
 }}});
 assert.deepEqual(await run(id),{status:'retry-pending',part:0});
 assert.equal(f.rowCount('xile_new_referendum_progress'),1);assert.equal(f.cursor(),0);
 assert.deepEqual(await run(id),{status:'deferred'});
 f.advance(1001);
 assert.deepEqual(await run(id),{status:'checkpointed',part:0,replayed:true});
 assert.equal(f.cursor(),1);assert.equal(f.rowCount('xile_ref_receipt_proof'),1);assert.equal(f.usage(),100000);
});
test('unsealed and open contests, and after-the-deadline without closure, never invoke model or meter',async()=>{
 for(const opts of [{unsealed:true},{open:true}]){
  const f=await fixture(opts),run=f.runner();f.advance(1000);
  assert.deepEqual(await run(id),{status:'not-counting'});assert.equal(f.usage(),0);assert.equal(f.read(),0);
 }
});
test('stale meter or exhausted authorized day budget fails closed',async()=>{
 let f=await fixture({readBudget:async({serverMs})=>({enabled:true,units:50000,maxUnits:50000,validUntil:serverMs+500,utcDay:Math.floor(serverMs/86400000)})});
 assert.deepEqual(await f.runner()(id),{status:'budget-unavailable'});assert.equal(f.read(),0);
 f=await fixture({max:50000});const run=f.runner();await run(id);
 assert.deepEqual(await run(id),{status:'deferred'});assert.equal(f.read(),1);assert.equal(f.cursor(),1);
 f.advance(86_400_000);assert.equal((await run(id)).status,'checkpointed');
});
test('unverified rolls and forged ingest acknowledgement cannot advance the checkpoint',async()=>{
 let f=await fixture(),run=f.runner({readFrozenRoll:async()=>({verified:false})});
 assert.deepEqual(await run(id),{status:'retry-pending',part:0});assert.equal(f.read(),0);
 assert.equal(f.cursor(),0);
 f=await fixture();run=f.runner({ingest:async()=>({accepted:true,digest:H(7)})});
 assert.deepEqual(await run(id),{status:'checkpoint-unconfirmed'});assert.equal(f.cursor(),0);
});
test('revoking in the ingest race aborts both count and proof SQL atomically',async()=>{
 const f=await fixture(),run=f.runner({ingest:async envelope=>{
  f.revoke();
  assert.equal(envelope.body.source,'political-npc');
  const ingest=newOfficialReceiptIngest({db:{prepare(query){return {bind(...params){return {
   first:async()=>f.sql.prepare(query).get(...params),query,params
  };}};},async batch(items){f.sql.exec('BEGIN');try{
   const z=items.map(x=>({success:true,meta:f.sql.prepare(x.query).run(...x.params)}));f.sql.exec('COMMIT');return z;
  }catch(e){f.sql.exec('ROLLBACK');throw e;}}},verifier:newReceiptVerifier(keys),gameNow:()=>t+110002,utcNow:()=>1785000000000});
  return ingest(envelope);
 }});
 assert.equal((await run(id)).status,'retry-pending');
 assert.equal(f.rowCount('xile_new_referendum_progress'),0);assert.equal(f.rowCount('xile_ref_receipt_proof'),0);
 assert.equal((await run(id)).status,'not-counting');
});
test('lease expiry or authoritative revision change while loading discards uncommitted work',async()=>{
 for(const mutate of [f=>f.advance(1001),f=>f.revision()]){
  const f=await fixture(),run=f.runner({signer:{...signer,async sign(body){mutate(f);return signer.sign(body);}}});
  assert.equal((await run(id)).status,'lease-lost');assert.equal(f.cursor(),0);assert.equal(f.rowCount('xile_ref_receipt_proof'),0);
 }
});



test('three dense shards resume from a physical DB reopen at both crash boundaries',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'xile-npc-v2-recovery-'));
 let f;
 try{
  f=await fixture({disk:join(dir,'synthetic.sqlite'),dense:true,max:250000,leaseMs:5000});
  const rows=()=>f.sql.prepare(`SELECT part,registered,yes,no,invalid,blank,digest
    FROM xile_new_referendum_progress WHERE source='political-npc' ORDER BY part`).all();
  const proof=()=>f.sql.prepare(`SELECT part,ballot_root,progress_digest,signature
    FROM xile_ref_receipt_proof WHERE source='political-npc' ORDER BY part`).all();
  let envelope0,envelope1;
  const ingestA=f.freshIngest();
  const interruptedA=f.runner({ingest:async envelope=>{
   envelope0=envelope;
   await ingestA(envelope);
   throw Error('synthetic lost response after successful durable ingest');
  }});
  assert.deepEqual(await interruptedA(id),{status:'retry-pending',part:0});
  const originalRows=rows(),originalProof=proof();
  assert.equal(originalRows.length,1);assert.equal(originalProof.length,1);assert.equal(f.cursor(),0);
  f.reopen();
  assert.deepEqual(await f.runner()(id),{status:'deferred'});
  assert.equal(f.usage(),50000);
  f.advance(5001);
  const ingestB=f.freshIngest();
  const resumedA=f.runner({ingest:async envelope=>{
   assert.deepEqual(envelope,envelope0);
   return ingestB(envelope);
  }});
  assert.deepEqual(await resumedA(id),{status:'checkpointed',part:0,replayed:true});
  assert.deepEqual(rows(),originalRows);assert.deepEqual(proof(),originalProof);
  assert.equal(f.cursor(),1);
  const interruptedB=f.runner({ingest:async envelope=>{
   envelope1=envelope;
   throw Error('synthetic outage before writing');
  }});
  assert.deepEqual(await interruptedB(id),{status:'retry-pending',part:1});
  assert.equal(f.cursor(),1);assert.deepEqual(rows(),originalRows);
  f.reopen();f.advance(5001);
  const ingestC=f.freshIngest();
  const resumedB=f.runner({ingest:async envelope=>{
   assert.deepEqual(envelope,envelope1);
   return ingestC(envelope);
  }});
  assert.deepEqual(await resumedB(id),{status:'checkpointed',part:1,replayed:false});
  f.reopen();
  assert.deepEqual(await f.runner()(id),{status:'checkpointed',part:2,replayed:false});
  f.reopen();
  assert.deepEqual(await f.runner()(id),{status:'deferred'});
  assert.equal(f.cursor(),3);assert.equal(f.usage(),250000);assert.equal(f.read(),5);
  const ledger=rows(),receipts=proof();
  assert.deepEqual(ledger.map(x=>x.part),[0,1,2]);
  assert.deepEqual(receipts.map(x=>x.part),[0,1,2]);
  assert.equal(ledger.reduce((a,b)=>a+b.registered,0),142500);
  assert.ok(ledger.every(x=>x.yes>0&&x.no>0&&x.yes+x.no<x.registered&&x.invalid===0&&x.blank===0));
  assert.deepEqual(ledger.map(x=>x.digest),receipts.map(x=>x.progress_digest));
  assert.equal(new Set(receipts.map(x=>x.ballot_root)).size,3);
  assert.equal(f.sql.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{
  f?.shutdown();
  rmSync(dir,{recursive:true,force:true});
 }
});

test('private per-ordinal votes persist encrypted, cannot be replaced, and replay is idempotent',async()=>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const vault=newNpcV2PrivateBallotVault({key,keyId:'qa-private-vault'});
 const f=await fixture({ballotVault:vault});
 let fail=true,envelope;
 const a=f.runner({store:{...f.store,finish:async x=>{if(fail){fail=false;throw Error('lost checkpoint');}return f.store.finish(x);}},
  ingest:async(e,archive)=>{envelope=e;return f.freshIngest()(e,archive);}});
 assert.deepEqual(await a(id),{status:'retry-pending',part:0});
 const saved=()=>f.sql.prepare('SELECT * FROM xile_ref_npc_private_ballots ORDER BY part').get();
 const r=saved();
 assert.equal(r.ordinal_count,50000);assert.equal(r.first_ordinal,1);assert.equal(r.ciphertext.length,25032);
 assert.ok(!r.ciphertext.includes('PN'));
 const stored={format:'xile-npc-ordinal-ballot/1',keyId:r.key_id,first:r.first_ordinal,count:r.ordinal_count,contextDigest:r.context_digest,nonce:r.nonce,cipher:r.ciphertext};
 const bytes=await vault.open({receipt:envelope.body,count:50000,archive:stored});
 assert(bytes[0]>=1&&bytes[0]<=3);assert(bytes.subarray(1).every(v=>v===0));bytes.fill(0);
 await assert.rejects(()=>vault.open({receipt:envelope.body,count:50000,archive:{...stored,cipher:(stored.cipher[0]==='0'?'1':'0')+stored.cipher.slice(1)}}));
 await assert.rejects(()=>f.freshIngest()(envelope),/archive required/);
 f.advance(1001);
 assert.deepEqual(await a(id),{status:'checkpointed',part:0,replayed:true});
 assert.deepEqual(saved(),r);
});

test('failing private-archive write rolls back count and proof, then safe retry succeeds',async()=>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const f=await fixture({ballotVault:newNpcV2PrivateBallotVault({key,keyId:'qa-private-vault'})});
 f.sql.exec("CREATE TRIGGER qa_reject_cipher BEFORE INSERT ON xile_ref_npc_private_ballots BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
 const run=f.runner();
 assert.deepEqual(await run(id),{status:'retry-pending',part:0});
 assert.equal(f.cursor(),0);assert.equal(f.rowCount('xile_ref_receipt_proof'),0);assert.equal(f.rowCount('xile_new_referendum_progress'),0);
 f.sql.exec('DROP TRIGGER qa_reject_cipher');
 f.advance(1001);
 assert.deepEqual(await run(id),{status:'checkpointed',part:0,replayed:false});
 assert.equal(f.rowCount('xile_ref_npc_private_ballots'),1);
});
