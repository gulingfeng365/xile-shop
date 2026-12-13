import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
import {newReferendumEntropy,newReferendumEntropyVault} from './referendum-entropy.mjs';
import {ISSUE_AXES} from './npc-political-profile.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {newReceiptVerifier} from './receipt-auth.mjs';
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
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON;');
 for(const f of ['schema.sql','certification-persistence.sql','referendum-publication-persistence.sql','referendum-entropy.sql','npc-v2-count-runner.sql'])
  sql.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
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
 const model=createNpcV2EntropyModel({readApprovedPreset:async()=>({...config,...snapshot,verified:true})});
 const vault=newReferendumEntropyVault(await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']));
 const entropy=newReferendumEntropy({db:p,model,vault,readCertified:async()=>null});
 const {lock}=await entropy.reserve(config);
 sql.prepare('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(id,H(8),'world:1',t,Date.now(),t+100000,t+110000,config.registry,lock.commitment,H(6),H(9),1,500,population,JSON.stringify(plan),'fixture-vault');
 if(!opts.unsealed)sql.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)').run(id,H(8),'world:1',t+1);
 const close=()=>sql.prepare('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?').run(t+110001,id);
 if(!opts.open&&!opts.unsealed)close();
 let wall=1785000000000,world=opts.open?t+102000:t+110002, read=0,rev=1;
 const readBudget=opts.readBudget??(async({serverMs})=>({enabled:true,units:50000,maxUnits:opts.max??200000,utcDay:Math.floor(serverMs/86400000),validUntil:serverMs+10000}));
 const store=newNpcV2RunnerStore(p);
 const ingest=newOfficialReceiptIngest({db:p,verifier:newReceiptVerifier(keys),gameNow:()=>world,utcNow:()=>wall});
 const deps={store,readClock:async()=>({worldMs:world,serverMs:wall,revision:rev,rate:50}),readBudget,entropy,model,signer,ingest,leaseMs:1000,
  readFrozenRoll:async k=>({...k,verified:true,rollRoot:await npcV2FrozenRollRoot({contestId:id,...k},[cid(k.first)])}),
  readVerifiedShard:async({first,count})=>{
   read++;
   if(opts.onRead)await opts.onRead();
   return {...snapshot,frozenWorldMs:t,verified:true,rows:Array.from({length:count},(_,i)=>{
    const n=first+i,c=cid(n);
    return {ordinal:n,cid:c,eligible:i===0,profile:i?null:{cid:c,snapshotRoot:snapshot.snapshotRoot,identityRoot:snapshot.identityRoot,
     scope:'fictional-npc-only',age:31,occupation:'制造',incomeBand:3,educationLevel:3,serviceBp:4100,trustBp:4400,participationBp:9000,
     party:{scope:'fictional-party',affinity:Object.fromEntries(ISSUE_AXES.map(k=>[k,0])),identificationBp:0},
     values:{scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000}}};
   })};
  },readVerifiedMemory:async()=>({verified:true,root:snapshot.memoryRoot,lookup:()=>({})})};
 const runner=extra=>newNpcV2CountRunner({...deps,...extra});
 const rowCount=tbl=>sql.prepare('SELECT count(*) n FROM '+tbl).get().n;
 const cursor=()=>sql.prepare('SELECT next_part n FROM xile_npc_v2_count_cursor').get()?.n??0;
 const usage=()=>sql.prepare('SELECT SUM(reserved_units) n FROM xile_npc_v2_count_budget').get().n??0;
 const revoke=()=>sql.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?,?)').run(id,wall);
 return {sql,runner,store,close,revoke,rowCount,cursor,usage,read:()=>read,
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

