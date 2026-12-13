// Local, synthetic: SQL barriers plus real Ed25519 ingest, certification & status.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newOfficialCertificateService} from './official-certificate.mjs';
import {newOfficialReferendumProgress} from './referendum-live-progress.mjs';

const id='ref-revocation-fixture',utc=1_800_000_000_000,game=utc+60_000;
const hex=x=>Buffer.from(x).toString('hex');
const h=n=>String(n).repeat(64);
const keys=await Promise.all(['player','political-npc','certifier'].map(async source=>{
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 return {keyId:source,source,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),pair};
}));
const sign=async(k,bytes)=>hex(await crypto.subtle.sign('Ed25519',k.pair.privateKey,bytes));
async function receipt(i){
 const k=keys[i];
 const body={electionId:id,source:k.source,part:0,registry:h(1),commitment:h(2),ballotRoot:h(6+i),
   counts:{registered:2,yes:1,no:i,blank:0,invalid:0}};
 return {format:'xile-referendum-receipt/1',keyId:k.keyId,body,signature:await sign(k,referendumReceiptBytes(body,k.keyId))};
}
const [player,npc]=await Promise.all([receipt(0),receipt(1)]);
const sql=name=>readFileSync(new URL(name,import.meta.url),'utf8');
function fixture(t,{publish=true,interruptSigning=false}={}){
 const s=new DatabaseSync(':memory:');
 t.after(()=>s.close());
 s.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=OFF');
 s.function('unixepoch',(_precision)=>utc/1000);
 for(const name of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-count-runner',
  'referendum-revocation-barrier','referendum-revocation-barrier'])s.exec(sql(name+'.sql'));
 for(const k of keys)s.prepare('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)').run(k.keyId,k.source,'Ed25519',k.publicKey,utc-1,utc+1_000_000);
 // One low-density part suffices to test state transitions, not capacity.
 const plan=[{first:1,count:25_000_000,registered:2}];
 s.prepare('INSERT INTO xile_ref_publication_approval VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(id,h(0),'1',game,utc,game+500,game+1000,h(1),h(2),h(3),h(4),2,2,25_000_000,JSON.stringify(plan),'vault-reference');
 const seal=()=>s.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)').run(id,h(0),'1',game);
 if(publish)seal();
 const revoke=()=>s.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?,?)').run(id,utc+25);
 const db={
  prepare(query){return {bind(...args){return {
   first:async()=>s.prepare(query).get(...args)??null,
   all:async()=>({success:true,results:s.prepare(query).all(...args)}),
   run:async()=>({success:true,meta:s.prepare(query).run(...args)})
  };}};},
  async batch(items){
   s.exec('BEGIN IMMEDIATE');
   try{const out=[];for(const item of items)out.push(await item.run());s.exec('COMMIT');return out;}
   catch(e){s.exec('ROLLBACK');throw e;}
  }
 };
 const receiptKeys=keys.slice(0,2), receiptVerifier=newReceiptVerifier(receiptKeys);
 const utcNow=async()=>utc+30,gameNow=async()=>game+1500;
 const ingest=newOfficialReceiptIngest({db,verifier:receiptVerifier,utcNow,gameNow});
 const certifier={...keys[2],sign:async bytes=>{
  const signature=await sign(keys[2],bytes);
  if(interruptSigning)revoke(); // cancellation after proof reads but before certificate insert
  return signature;
 }};
 const cert=newOfficialCertificateService({db,receiptVerifier,gameNow,utcNow,certifier});
 const progress=newOfficialReferendumProgress({electionDb:db,readClock:async()=>({rate:50,worldMs:await gameNow(),serverMs:await utcNow()}),
  receiptKeys,certificateReader:cert});
 const counts=()=>['xile_new_referendum_progress','xile_ref_receipt_proof','xile_ref_certificate','xile_ref_publication_revoked']
  .map(table=>s.prepare('SELECT count(*) n FROM '+table+' WHERE election_id=?').get(id).n);
 return {s,ingest,cert,progress,counts,revoke,seal};
}

test('pending withdrawal blocks later publication; no new contest appears',async t=>{
 const f=fixture(t,{publish:false});
 f.revoke();
 assert.throws(f.seal,/revoked/);
 assert.equal(await f.progress.read(id),null);
 assert.deepEqual(f.counts(),[0,0,0,1]);
});
test('an unsealed row cannot close or count even when its time is due',async t=>{
 const f=fixture(t,{publish:false});
 f.s.prepare("INSERT INTO xile_new_referendum VALUES(?,'xile-next-referendum-equal-v1',?,?,?,?,1,2,2,NULL)")
  .run(id,h(1),h(2),game+500,game+1000);
 assert.throws(()=>f.s.prepare('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?').run(game+1500,id),/requires active seal/);
 assert.deepEqual(f.counts(),[0,0,0,0]);
});
test('withdrawing an open poll blocks even a stale close writer',async t=>{
 const f=fixture(t);
 f.revoke();
 await assert.rejects(f.cert.close(id),/close requires active seal/);
 assert.equal(f.s.prepare('SELECT closed_by_ms FROM xile_new_referendum WHERE id=?').get(id).closed_by_ms,null);
 assert.equal((await f.progress.read(id)).phase,'cancelled');
});
test('withdrawal after close rejects both signed sources without partial rows',async t=>{
 const f=fixture(t);await f.cert.close(id);f.revoke();
 for(const e of [player,npc])await assert.rejects(f.ingest(e),/count requires active seal/);
 assert.deepEqual(f.counts(),[0,0,0,1]);
});
test('proof-only retries are blocked; prior count and proof remain immutable',async t=>{
 const f=fixture(t);await f.cert.close(id);await f.ingest(player);f.revoke();
 assert.throws(()=>f.s.exec('INSERT OR REPLACE INTO xile_ref_receipt_proof SELECT * FROM xile_ref_receipt_proof'),/proof requires active seal/);
 assert.throws(()=>f.s.exec('INSERT OR REPLACE INTO xile_new_referendum SELECT * FROM xile_new_referendum'),/immutable referendum event/);
 assert.deepEqual(f.counts(),[1,1,0,1]);
});
test('withdrawal winning the final signing race prevents certification; status suppresses totals',async t=>{
 const f=fixture(t,{interruptSigning:true});
 await f.cert.close(id);await f.ingest(player);await f.ingest(npc);
 await assert.rejects(f.cert.certify(id),/certification requires active seal/);
 const p=await f.progress.read(id);
 assert.equal(p.phase,'cancelled');assert.equal(p.player,null);assert.equal(p.politicalNpc,null);
 assert.equal(p.combined,null);assert.equal(p.outcome,null);
 assert.deepEqual(f.counts(),[2,2,0,1]);
});
test('certification winning the race preserves a verifiable result; exact retries do not add votes',async t=>{
 const f=fixture(t);await f.cert.close(id);
 for(const e of [player,npc]){assert.equal((await f.ingest(e)).accepted,true);assert.equal((await f.ingest(e)).accepted,false);}
 const outcome=await f.cert.certify(id);
 assert.equal(outcome.outcome,'pass');assert.equal(outcome.combined.valid,3);
 assert.throws(f.revoke,/certified referendum cannot be revoked/);
 assert.equal((await f.cert.certify(id)).digest,outcome.digest);
 assert.equal((await f.progress.read(id)).phase,'certified');
 assert.deepEqual(f.counts(),[2,2,1,0]);
});
test('a certified count survives a replacement attempt and a post-certification replay',async t=>{
 const f=fixture(t);await f.cert.close(id);await f.ingest(player);await f.ingest(npc);
 const result=await f.cert.certify(id);
 const before=f.s.prepare("SELECT * FROM xile_new_referendum_progress WHERE source='player'").get();
 assert.throws(()=>f.s.exec(`INSERT OR REPLACE INTO xile_new_referendum_progress
   SELECT election_id,source,part,digest,counted_ms,registered,0,1,invalid,blank
   FROM xile_new_referendum_progress WHERE source='player'`),/immutable certified count/);
 assert.equal((await f.ingest(player)).accepted,false);
 assert.deepEqual(f.s.prepare("SELECT * FROM xile_new_referendum_progress WHERE source='player'").get(),before);
 assert.equal((await f.cert.read(id)).digest,result.digest);
 assert.equal((await f.progress.read(id)).phase,'certified');
});
test('inserting a preclosed event cannot bypass closure guard',t=>{
 const f=fixture(t,{publish:false});
 assert.throws(()=>f.s.prepare("INSERT INTO xile_new_referendum VALUES(?,'xile-next-referendum-equal-v1',?,?,?,?,1,2,2,?)")
  .run(id,h(1),h(2),game+500,game+1000,game+1500),/cannot insert preclosed/);
});
