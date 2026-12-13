import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {loadPinnedModel} from './pinned-model.mjs';
import {newReferendumEntropy,newReferendumEntropyVault,verifyReferendumEntropyReveal} from './referendum-entropy.mjs';
import {newOfficialCertificateService} from './official-certificate.mjs';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';

const model=loadPinnedModel(),hex=b=>Buffer.from(b).toString('hex'),pin=x=>x.repeat(64),now=1_800_000_000_000;
const proposal=(id,text='是否同意增加公共交通班次？')=>({id,text,worldMs:1797120000000,registry:model.registry});
const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const vault=newReferendumEntropyVault(key);

async function fixture(){
  const raw=new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=OFF;');
  for(const f of ['schema.sql','certification-persistence.sql','referendum-entropy.sql','referendum-entropy.sql'])
    raw.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
  const db={prepare(q){return {bind(...args){return {q,args,first:async()=>raw.prepare(q).get(...args)??null,
    all:async()=>({success:true,results:raw.prepare(q).all(...args)}),
    run:async()=>({success:true,meta:raw.prepare(q).run(...args)})};}};},async batch(stmts){
    raw.exec('BEGIN');
    try{const out=stmts.map(({q,args})=>({success:true,meta:raw.prepare(q).run(...args)}));raw.exec('COMMIT');return out;}
    catch(e){raw.exec('ROLLBACK');throw e;}
  }};
  const keys={};
  for(const role of ['player','political-npc','certifier']) {
    const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),keyId=`test-${role}`;
    const publicKey=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
    keys[role]={source:role,keyId,publicKey,privateKey:pair.privateKey};
    raw.prepare('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)').run(keyId,role,'Ed25519',publicKey,now-1000,now+1000);
  }
  const receiptVerifier=newReceiptVerifier([keys.player,keys['political-npc']]);
  let g=1797120001100;
  const cert=newOfficialCertificateService({db,receiptVerifier,gameNow:()=>g,utcNow:()=>now,
    certifier:{...keys.certifier,sign:async b=>hex(await crypto.subtle.sign('Ed25519',keys.certifier.privateKey,b))}});
  const ingest=newOfficialReceiptIngest({db,verifier:receiptVerifier,gameNow:()=>g,utcNow:()=>now});
  const entropy=newReferendumEntropy({db,model,vault,readCertified:cert.read});
  async function certify(p,lock){
    raw.prepare('INSERT INTO xile_new_referendum VALUES(?,?,?,?,?,?,?,?,?,NULL)').run(p.id,'xile-next-referendum-equal-v1',p.registry,
      lock.commitment,p.worldMs,p.worldMs+1000,1,1,2);
    raw.prepare('INSERT INTO xile_ref_basis VALUES(?,?,?,?,?,?)').run(p.id,pin('1'),pin('2'),2,
      '[{"first":1,"count":2,"registered":2}]',p.worldMs-1);
    await cert.close(p.id);
    for(const [source,ballotRoot,registered,yes,no] of [['player',pin('3'),1,1,0],['political-npc',pin('4'),2,0,1]]) {
      const b={electionId:p.id,source,part:0,registry:p.registry,commitment:lock.commitment,ballotRoot,counts:{registered,yes,no,invalid:0,blank:0}};
      const {keyId,privateKey}=keys[source],signature=hex(await crypto.subtle.sign('Ed25519',privateKey,referendumReceiptBytes(b,keyId)));
      await ingest({format:'xile-referendum-receipt/1',keyId,signature,body:b});
    }
    return cert.certify(p.id);
  }
  return {raw,db,entropy,certify};
}

test('same contest same inputs survives concurrency; changed proposal is not a reroll',async()=>{
  const f=await fixture();
  try{
    const p=proposal('same-game-contest'),attempts=await Promise.all(Array.from({length:5},()=>f.entropy.reserve(p)));
    assert.equal(attempts.filter(x=>!x.replayed).length,1);
    assert.equal(new Set(attempts.map(x=>x.lock.commitment)).size,1);
    assert(attempts.every(x=>!Object.hasOwn(x.lock,'seed')));
    const winner=attempts[0].lock,stored=f.raw.prepare('SELECT * FROM xile_ref_entropy_lock WHERE contest_id=?').get(p.id);
    assert.equal(stored.commitment,winner.commitment);
    const raw=await f.entropy.loadForCount(p.id,winner.commitment);
    assert.match(raw.seed,/^[a-f0-9]{64}$/);
    assert(!JSON.stringify(stored).includes(raw.seed));
    await assert.rejects(f.entropy.reserve(proposal(p.id,'是否同意减少公共交通班次？')),/already-bound/);
    await assert.rejects(f.entropy.loadForCount(p.id,pin('e')),/count-commitment-mismatch/);
    assert.throws(()=>f.raw.prepare('DELETE FROM xile_ref_entropy_lock WHERE contest_id=?').run(p.id),/immutable entropy/);
    assert.throws(()=>f.raw.prepare('UPDATE xile_ref_entropy_lock SET commitment=? WHERE contest_id=?').run(pin('e'),p.id),/immutable entropy/);
    assert.equal(f.raw.prepare('INSERT OR REPLACE INTO xile_ref_entropy_lock VALUES(?,?,?,?,?)').run(p.id,pin('4'),pin('6'),stored.public_lock_json,stored.sealed_lock).changes,0);
    assert.equal((await f.entropy.reserve(p)).lock.commitment,winner.commitment);
  }finally{f.raw.close();}
});

test('reveal needs a trusted stored matching certificate and records a single immutable digest',async()=>{
  const f=await fixture();
  try {
    const p=proposal('sealed-reveal'),{lock}=await f.entropy.reserve(p);
    await assert.rejects(f.entropy.reveal(p.id),/certification-required/);
    const forged=newReferendumEntropy({db:f.db,model,vault,readCertified:async id=>({id,state:'certified',digest:pin('d'),closedAt:1,certifiedAt:2})});
    await assert.rejects(forged.reveal(p.id),/certification-commitment-mismatch/);
    assert.throws(()=>f.raw.prepare('INSERT INTO xile_ref_entropy_reveal_audit VALUES(?,?,?,?)').run(p.id,lock.commitment,pin('d'),pin('e')),/requires matching certificate/);
    const result=await f.certify(p,lock);
    const reveal=await f.entropy.reveal(p.id),repeat=await f.entropy.reveal(p.id);
    assert.equal(reveal.certificateDigest,result.digest);
    assert.deepEqual(reveal,repeat);
    assert(await verifyReferendumEntropyReveal(model,reveal,{id:p.id,commitment:lock.commitment,certificateDigest:result.digest}));
    await assert.rejects(verifyReferendumEntropyReveal(model,{...reveal,seed:pin('f')},{id:p.id,commitment:lock.commitment,certificateDigest:result.digest}),/digest-mismatch/);
    const rows=f.raw.prepare('SELECT * FROM xile_ref_entropy_reveal_audit').all();
    assert.equal(rows.length,1);assert.equal(rows[0].reveal_digest,reveal.auditDigest);
    assert(!JSON.stringify(rows).includes(reveal.seed));
  }finally{f.raw.close();}
});

test('new contests have fresh seeds without filtering identical certified totals',async()=>{
  const f=await fixture();
  try{
    const a=proposal('equal-outcome-one'),b=proposal('equal-outcome-two');
    const x=(await f.entropy.reserve(a)).lock,y=(await f.entropy.reserve(b)).lock;
    assert.notEqual(x.commitment,y.commitment);
    const s1=await f.certify(a,x),s2=await f.certify(b,y);
    assert.deepEqual(s1.combined,s2.combined);assert.equal(s1.outcome,s2.outcome);
    const [r1,r2]=await Promise.all([f.entropy.reveal(a.id),f.entropy.reveal(b.id)]);
    assert.notEqual(r1.seed,r2.seed);
  }finally{f.raw.close();}
});

test('a lost entropy insert response still reads the canonical persisted commitment and does not reroll',async()=>{
  const f=await fixture();
  try{
    const input=proposal('lost-receipt-fixture');
    const unreliable={prepare(q){
      const stmt=f.db.prepare(q);
      return {bind(...args){const bound=stmt.bind(...args);
        if(q.includes('INSERT INTO xile_ref_entropy_lock')) return {...bound,async run(){await bound.run();throw Error('lost local commit response');}};
        return bound;
      }};
    }};
    const s=newReferendumEntropy({db:unreliable,model,vault,readCertified:()=>null});
    const initial=await s.reserve(input),second=await s.reserve(input);
    assert.equal(initial.replayed,true);assert.deepEqual(initial.lock,second.lock);
    assert.equal(f.raw.prepare('SELECT COUNT(*) n FROM xile_ref_entropy_lock').get().n,1);
  }finally{f.raw.close();}
});

test('an encrypted lock cannot be copied between contests or read with the wrong key',async()=>{
  const f=await fixture();
  try{
    const a=proposal('vault-a'),b=proposal('vault-b');
    const x=(await f.entropy.reserve(a)).lock,y=(await f.entropy.reserve(b)).lock;
    const wrong=newReferendumEntropyVault(await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']));
    await assert.rejects(newReferendumEntropy({db:f.db,model,vault:wrong,readCertified:()=>null}).loadForCount(a.id,x.commitment),/stored-private-lock-unreadable/);
    const r=f.raw.prepare('SELECT sealed_lock FROM xile_ref_entropy_lock WHERE contest_id=?').get(a.id);
    f.raw.exec('DROP TRIGGER xile_ref_entropy_lock_update;'); // isolated corrupt-storage fixture only
    f.raw.prepare('UPDATE xile_ref_entropy_lock SET sealed_lock=? WHERE contest_id=?').run(r.sealed_lock,b.id);
    await assert.rejects(f.entropy.loadForCount(b.id,y.commitment),/stored-private-lock-unreadable/);
  }finally{f.raw.close();}
});
