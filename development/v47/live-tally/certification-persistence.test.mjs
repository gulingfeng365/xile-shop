// Isolated native SQLite test; not a Workerd, D1, or production test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {auditVerifiedReferendum,evidenceDigest} from './certification.mjs';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';

const source=path=>readFile(new URL(path,import.meta.url),'utf8');
const pin=x=>x.repeat(64),hex=x=>Buffer.from(x).toString('hex');
const now=1_800_000_000_000,te=new TextEncoder();
const frozen={id:'isolated-db-audit',registry:pin('a'),commitment:pin('b'),playerRollRoot:pin('c'),npcManifest:pin('d'),
  opensAt:200,closesAt:300,closedAt:301,playerRoll:3,politicalPopulation:8,
  npcParts:[{first:1,count:5,registered:4},{first:6,count:3,registered:2}]};
const payload=(source,part,root,registered,yes,no,invalid=0,blank=0)=>({electionId:frozen.id,source,part,
  registry:frozen.registry,commitment:frozen.commitment,ballotRoot:pin(root),counts:{registered,yes,no,invalid,blank}});
const fixtures=[payload('player',0,'1',3,0,2,0,1),payload('political-npc',0,'2',4,3,0),payload('political-npc',1,'3',2,1,1)];
const basisArgs=f=>[f.id,f.playerRollRoot,f.npcManifest,f.politicalPopulation,JSON.stringify(f.npcParts),f.opensAt-1];
const normalized=e=>JSON.stringify(e);

test('independent SQLite replay of additive trusted receipt and signed certification persistence',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'xile-ref-signed-db-'));
  const filename=join(dir,'isolated.sqlite');
  const open=()=>{const db=new DatabaseSync(filename);db.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=OFF;');return db;};
  let db=open();
  const run=(q,...v)=>db.prepare(q).run(...v),get=(q,...v)=>db.prepare(q).get(...v);
  try {
    db.exec(await source('./schema.sql'));
    const original=()=>db.prepare("SELECT name,sql FROM sqlite_schema WHERE name LIKE 'xile_new_%' ORDER BY name").all();
    const before=original();
    db.exec(await source('./certification-persistence.sql'));
    db.exec(await source('./certification-persistence.sql'));
    assert.deepEqual(original(),before);
    const roles=['player','political-npc','certifier','revoked'];
    const keys={};
    for(const role of roles) {
      const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
      const publicKey=hex(await crypto.subtle.exportKey('raw',key.publicKey)),keyId=`local-${role}`;
      const cfg={source:role==='revoked'?'political-npc':role,keyId,publicKey};
      keys[role]={...cfg,key};
      run('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)',keyId,cfg.source,'Ed25519',publicKey,now-1000,now+1000);
    }
    const verifier=newReceiptVerifier([keys.player,keys['political-npc'],keys.revoked]);
    const proof=async (body,signer=keys[body.source])=>{
      const signature=hex(await crypto.subtle.sign('Ed25519',signer.key.privateKey,referendumReceiptBytes(body,signer.keyId)));
      return verifier.verifiedReceipt({format:'xile-referendum-receipt/1',keyId:signer.keyId,signature,body});
    };
    const rows=await Promise.all(fixtures.map(x=>proof(x)));
    assert(rows.every(Boolean));
    assert.equal(await proof(fixtures[0],keys['political-npc']),null,'wrong source keys cannot authorize correct-looking votes');
    assert.throws(()=>run('INSERT OR REPLACE INTO xile_ref_signer VALUES(?,?,?,?,?,?)','replacement','certifier','Ed25519',keys.player.publicKey,now-1000,now+1000),/immutable signing key/);

    run('INSERT INTO xile_new_referendum VALUES(?,?,?,?,?,?,?,?,?,NULL)',frozen.id,'xile-next-referendum-equal-v1',frozen.registry,
      frozen.commitment,frozen.opensAt,frozen.closesAt,2,3,6);
    const basis='INSERT INTO xile_ref_basis VALUES(?,?,?,?,?,?)';
    const overlapped={...frozen,npcParts:[frozen.npcParts[0],{...frozen.npcParts[1],first:5}]};
    assert.throws(()=>run(basis,...basisArgs(overlapped)),/invalid frozen part ranges/);
    assert.equal(run(basis,...basisArgs(frozen)).changes,1);
    assert.equal(run(basis,...basisArgs(frozen)).changes,0);
    assert.throws(()=>run(basis.replace('INSERT','INSERT OR REPLACE'),...basisArgs({...frozen,npcManifest:pin('f')})),/conflicting frozen basis/);

    const certificate=auditVerifiedReferendum(frozen,rows.map(r=>r.body)).certificate;
    const exact=normalized(certificate),digest=await evidenceDigest(certificate);
    // Sign the versioned evidence digest using an independently scoped local key.
    const certBytes=te.encode(JSON.stringify(['xile-referendum-certified-count/1',keys.certifier.keyId,frozen.id,digest]));
    const certSig=hex(await crypto.subtle.sign('Ed25519',keys.certifier.key.privateKey,certBytes));
    assert(await crypto.subtle.verify('Ed25519',keys.certifier.key.publicKey,Buffer.from(certSig,'hex'),certBytes));
    assert.equal(await crypto.subtle.verify('Ed25519',keys.player.key.publicKey,Buffer.from(certSig,'hex'),certBytes),false);
    const certSql='INSERT INTO xile_ref_certificate VALUES(?,?,?,?,?,?,?)';
    const certArgs=(evidence=exact,key=keys.certifier.keyId)=>[frozen.id,digest,evidence,key,certSig,302,now];
    assert.throws(()=>run(certSql,...certArgs()),/incomplete or unmatched certification basis/);
    run('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?',frozen.closedAt,frozen.id);

    const addProgress=({body:b,evidence:e})=>run('INSERT INTO xile_new_referendum_progress VALUES(?,?,?,?,?,?,?,?,?,?)',b.electionId,b.source,b.part,
      e.progressDigest,301,b.counts.registered,b.counts.yes,b.counts.no,b.counts.invalid,b.counts.blank);
    const ps='INSERT INTO xile_ref_receipt_proof VALUES(?,?,?,?,?,?,?,?,?,?)';
    const proofArgs=({body:b,evidence:e})=>[b.electionId,b.source,b.part,e.progressDigest,e.payloadDigest,e.ballotRoot,normalized(b),e.keyId,e.signature,now];
    assert.throws(()=>run(ps,...proofArgs(rows[0])),/does not bind a sealed progress row/);
    rows.forEach(addProgress);
    assert.throws(()=>run(certSql,...certArgs()),/incomplete or unmatched certification basis/);
    const mismatched=proofArgs(rows[0]);mismatched[6]=normalized({...rows[0].body,counts:{...rows[0].body.counts,yes:1}});
    assert.throws(()=>run(ps,...mismatched),/does not bind a sealed progress row/);
    const stale=proofArgs(rows[0]);stale[9]=now+1000;
    assert.throws(()=>run(ps,...stale),/ineligible receipt signing key/);
    run('INSERT INTO xile_ref_signer_revocation VALUES(?,?)',keys.revoked.keyId,now);
    const retired=await proof(fixtures[1],keys.revoked);
    assert(retired,'valid signature is not enough when a key is revoked');
    assert.throws(()=>run(ps,...proofArgs(retired)),/ineligible receipt signing key/);

    for(const row of [rows[2],rows[0],rows[1]]) assert.equal(run(ps,...proofArgs(row)).changes,1);
    assert.equal(run(ps,...proofArgs(rows[0])).changes,0);
    const conflict=proofArgs(rows[0]);conflict[4]=pin('f');
    assert.throws(()=>run(ps.replace('INSERT','INSERT OR REPLACE'),...conflict),/conflicting receipt provenance/);
    assert.throws(()=>run(certSql,...certArgs(exact,keys.player.keyId)),/ineligible certifier/);
    const badReceipt=structuredClone(certificate);badReceipt.receipts[2].counts.no=2;
    assert.throws(()=>run(certSql,...certArgs(normalized(badReceipt))),/certificate receipt evidence mismatch/);
    const badTotals=structuredClone(certificate);badTotals.combined.valid=999;
    assert.throws(()=>run(certSql,...certArgs(normalized(badTotals))),/certificate totals or majority mismatch/);
    const opposite=structuredClone(certificate);opposite.decision='does-not-pass';
    assert.throws(()=>run(certSql,...certArgs(normalized(opposite))),/certificate totals or majority mismatch/);
    assert.equal(run(certSql,...certArgs()).changes,1);
    assert.equal(run(certSql,...certArgs()).changes,0);
    assert.throws(()=>run(certSql.replace('INSERT','INSERT OR REPLACE'),...certArgs(normalized(opposite))),/conflicting final certificate/);
    for(const [table,label] of [['xile_ref_signer','signing key'],['xile_ref_basis','frozen basis'],['xile_ref_receipt_proof','receipt provenance'],['xile_ref_certificate','final certificate']])
      assert.throws(()=>run(`DELETE FROM ${table}`),new RegExp('immutable '+label));

    db.close();db=open();
    assert.equal(get('SELECT COUNT(*) c FROM xile_ref_receipt_proof').c,3);
    const persisted=get('SELECT evidence_digest,evidence_json,signature FROM xile_ref_certificate WHERE election_id=?',frozen.id);
    assert.equal(persisted.evidence_digest,digest);assert.equal(persisted.evidence_json,exact);assert.equal(persisted.signature,certSig);
    assert.equal(await evidenceDigest(JSON.parse(persisted.evidence_json)),digest);
    assert.equal(JSON.parse(persisted.evidence_json).decision,'pass');
  } finally {db.close();await rm(dir,{recursive:true,force:true});}
});

test('exercise the full 500-part certificate shape with only synthetic aggregate rows',async(t)=>{
  const db=new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys=ON;');
    db.exec(await source('./schema.sql'));db.exec(await source('./certification-persistence.sql'));
    const hash=x=>createHash('sha256').update(x).digest('hex');
    const range=Array.from({length:500},(_,idx)=>({first:idx*50_000+1,count:50_000,registered:38_000}));
    const f={...frozen,politicalPopulation:25_000_000,playerRoll:3,npcParts:range};
    db.prepare('INSERT INTO xile_new_referendum VALUES(?,?,?,?,?,?,?,?,?,NULL)').run(f.id,'xile-next-referendum-equal-v1',f.registry,
      f.commitment,f.opensAt,f.closesAt,500,3,19_000_000);
    db.prepare('INSERT INTO xile_ref_basis VALUES(?,?,?,?,?,?)').run(...basisArgs(f));
    db.prepare('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?').run(f.closedAt,f.id);
    const keys={};
    for(const scope of ['player','political-npc','certifier']) {
      const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
      const publicKey=hex(await crypto.subtle.exportKey('raw',kp.publicKey)),keyId=`scale-${scope}`;
      keys[scope]={keyId,source:scope,publicKey,kp};
      db.prepare('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)').run(keyId,scope,'Ed25519',publicKey,now-1000,now+1000);
    }
    const verify=newReceiptVerifier([keys.player,keys['political-npc']]);
    const inputs=[fixtures[0],...range.map((x,i)=>({...payload('political-npc',i,'9',x.registered,11_000,10_000),ballotRoot:hash(`synthetic-aggregate-shard:${i}`)}))];
    const auth=[];
    for(const body of inputs) {
      const key=keys[body.source],signature=hex(await crypto.subtle.sign('Ed25519',key.kp.privateKey,referendumReceiptBytes(body,key.keyId)));
      const verified=await verify.verifiedReceipt({format:'xile-referendum-receipt/1',keyId:key.keyId,signature,body});
      assert(verified);auth.push(verified);
    }
    const progress=db.prepare('INSERT INTO xile_new_referendum_progress VALUES(?,?,?,?,?,?,?,?,?,?)');
    const provenance=db.prepare('INSERT INTO xile_ref_receipt_proof VALUES(?,?,?,?,?,?,?,?,?,?)');
    db.exec('BEGIN');
    try {
      for(const {body:b,evidence:e} of auth){
        progress.run(b.electionId,b.source,b.part,e.progressDigest,f.closedAt,b.counts.registered,b.counts.yes,b.counts.no,b.counts.invalid,b.counts.blank);
        provenance.run(b.electionId,b.source,b.part,e.progressDigest,e.payloadDigest,e.ballotRoot,normalized(b),e.keyId,e.signature,now);
      }
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    const c=auditVerifiedReferendum(f,auth.map(r=>r.body)).certificate;
    assert.equal(c.combined.registered,19_000_003);assert.equal(c.combined.yes,5_500_000);assert.equal(c.combined.no,5_000_002);
    assert.equal(c.combined.abstain,8_500_000);assert.equal(c.receipts.length,501);
    const evidence=normalized(c),digest=await evidenceDigest(c),key=keys.certifier;
    const certBytes=te.encode(JSON.stringify(['xile-referendum-certified-count/1',key.keyId,f.id,digest]));
    const signature=hex(await crypto.subtle.sign('Ed25519',key.kp.privateKey,certBytes));
    const started=performance.now();
    assert.equal(db.prepare('INSERT INTO xile_ref_certificate VALUES(?,?,?,?,?,?,?)').run(f.id,digest,evidence,key.keyId,signature,302,now).changes,1);
    t.diagnostic(JSON.stringify({scope:'native SQLite and synthetic aggregates only; no Workers/D1 timing',parts:500,proofs:501,
      evidenceBytes:Buffer.byteLength(evidence),certificateInsertMs:+(performance.now()-started).toFixed(2)}));
  }finally{db.close();}
});
