import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newOfficialCertificateReader,newOfficialCertificateService} from './official-certificate.mjs';

const hex=x=>Buffer.from(x).toString('hex'), pin=x=>x.repeat(64);
const id='game-referendum-synthetic', registry=pin('1'),commitment=pin('2');
const keypairs={};
for(const scope of ['player','political-npc','certifier','certifier-next']) {
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const row={source:scope,keyId:'test-'+scope,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),pair};
  keypairs[scope]=row;
}
const certKeys=[keypairs.certifier,keypairs['certifier-next']];
const receipts=[
  {source:'player',part:0,ballotRoot:pin('a'),counts:{registered:2,yes:0,no:1,invalid:0,blank:1}},
  {source:'political-npc',part:0,ballotRoot:pin('b'),counts:{registered:3,yes:2,no:0,invalid:0,blank:0}},
  {source:'political-npc',part:1,ballotRoot:pin('c'),counts:{registered:2,yes:0,no:1,invalid:1,blank:0}}
].map(b=>({electionId:id,registry,commitment,...b}));
async function seal(body){
  const key=keypairs[body.source],message=referendumReceiptBytes(body,key.keyId);
  return {format:'xile-referendum-receipt/1',keyId:key.keyId,body,signature:hex(await crypto.subtle.sign('Ed25519',key.pair.privateKey,message))};
}

function fixture(plan=[{first:1,count:3,registered:3},{first:4,count:4,registered:2}]){
  const sql=new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON;');
  for(const f of ['schema.sql','certification-persistence.sql'])sql.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
  const run=(q,...v)=>sql.prepare(q).run(...v),get=(q,...v)=>sql.prepare(q).get(...v);
  for(const row of Object.values(keypairs))
    run('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)',row.keyId,row.source.startsWith('certifier')?'certifier':row.source,'Ed25519',row.publicKey,100,900);
  run('INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll) VALUES (?,?,?,?,?,?,?,?,?)',
    id,'xile-next-referendum-equal-v1',registry,commitment,100,200,plan.length,2,plan.reduce((acc,p)=>acc+p.registered,0));
  run('INSERT INTO xile_ref_basis VALUES (?,?,?,?,?,?)',id,pin('3'),pin('4'),plan.reduce((acc,p)=>acc+p.count,0),JSON.stringify(plan),90);
  let game=100,utc=500;
  const db={prepare(query){return {bind(...params){return {
    query,params,first:async()=>get(query,...params)??null,
    all:async()=>({success:true,results:sql.prepare(query).all(...params)}),
    run:async()=>({success:true,meta:run(query,...params)})
  };}};},async batch(stmts){
    sql.exec('BEGIN');
    try{const out=stmts.map(s=>({success:true,meta:run(s.query,...s.params)}));sql.exec('COMMIT');return out;}
    catch(error){sql.exec('ROLLBACK');throw error;}
  }};
  const verifier=newReceiptVerifier([keypairs.player,keypairs['political-npc']]);
  const opts={db,receiptVerifier:verifier,gameNow:()=>game,utcNow:()=>utc,certifierKeys:certKeys};
  function service(which='certifier',signer){
    const {keyId,publicKey,pair}=keypairs[which];
    return newOfficialCertificateService({...opts,certifier:{keyId,publicKey,
      sign:signer??(async data=>hex(await crypto.subtle.sign('Ed25519',pair.privateKey,data)))}});
  }
  const ingest=newOfficialReceiptIngest({db,verifier,gameNow:()=>game,utcNow:()=>utc});
  return {sql,db,service,run,get,ingest,setGame:n=>{game=n;},setUtc:n=>{utc=n;},dispose:()=>sql.close()};
}
async function allProofs(f,s){
  f.setGame(201);await s.close(id);
  for(const body of receipts)await f.ingest(await seal(body));
}

test('closed only, missing receipts never synthesize an outcome, final summaries disclose only aggregates',async()=>{
  const f=fixture(),s=f.service();
  try{
    assert.equal(await s.read(id),null);
    await assert.rejects(s.certify(id),/not-closed/);
    await assert.rejects(s.close(id),/not-due/);
    f.setGame(200);
    assert.deepEqual(await s.close(id),{id,state:'closed',closedAt:200,replayed:false});
    f.setGame(201);
    assert.deepEqual(await s.close(id),{id,state:'closed',closedAt:200,replayed:true});
    await f.ingest(await seal(receipts[1]));
    assert.deepEqual(await s.certify(id),{id,state:'awaiting-receipts',acceptedReceipts:1,requiredReceipts:3});
    assert.equal(await s.read(id),null);
    for(const i of [2,0])await f.ingest(await seal(receipts[i]));
    const first=await s.certify(id);
    assert.equal(first.state,'certified');assert.equal(first.outcome,'does-not-pass');assert.equal(first.replayed,false);
    assert.deepEqual(first.player,{registered:2,yes:0,no:1,invalid:0,blank:1,valid:1,cast:2,abstain:0});
    assert.deepEqual(first.politicalNpc,{registered:5,yes:2,no:1,invalid:1,blank:0,valid:3,cast:4,abstain:1});
    assert.deepEqual(first.combined,{registered:7,yes:2,no:2,invalid:1,blank:1,valid:4,cast:6,abstain:1});
    const safe=await newOfficialCertificateReader({db:f.db,certifierKeys:certKeys}).read(id);
    assert.deepEqual(Object.keys(safe),['id','rule','state','closedAt','certifiedAt','player','politicalNpc','combined','outcome','digest']);
    assert(!JSON.stringify(safe).includes(pin('a')));
    const replay=await s.certify(id);assert.deepEqual(replay,{...safe,replayed:true});
    assert.equal(f.get('SELECT COUNT(*) n FROM xile_ref_certificate').n,1);
  }finally{f.dispose();}
});

test('parallel certification preserves one exact immutable certificate even across trusted rotation',async()=>{
  const f=fixture();
  try{
    const one=f.service(),two=f.service('certifier-next');await allProofs(f,one);
    const a=await Promise.all([one.certify(id),two.certify(id),one.certify(id)]);
    assert.equal(a.filter(r=>!r.replayed).length,1);
    assert.equal(new Set(a.map(r=>r.digest)).size,1);
    assert.equal(f.get('SELECT COUNT(*) n FROM xile_ref_certificate').n,1);
  }finally{f.dispose();}
});

test('refuses a corrupted provenance signature or bad injected signer without persisting',async()=>{
  const f=fixture();
  try{
    const s=f.service();await allProofs(f,s);
    const row=f.get("SELECT signature FROM xile_ref_receipt_proof WHERE source='player'");
    // Isolated fault injection: bypass immutable SQL trigger to simulate corrupt storage.
    f.sql.exec('DROP TRIGGER xile_ref_receipt_update;');
    f.run("UPDATE xile_ref_receipt_proof SET signature=? WHERE source='player'",'f'.repeat(128));
    await assert.rejects(s.certify(id),/stored-proof-signature-invalid/);
    assert.equal(await s.read(id),null);
    f.run("UPDATE xile_ref_receipt_proof SET signature=? WHERE source='player'",row.signature);
    await assert.rejects(f.service('certifier',async()=> 'f'.repeat(128)).certify(id),/signing-service-invalid-signature/);
    assert.equal(await s.read(id),null);
    assert.equal((await s.certify(id)).state,'certified');
  }finally{f.dispose();}
});

test('reader fails closed on damaged evidence and preserves historical verification across later revocation',async()=>{
  const f=fixture();
  try{
    const s=f.service();await allProofs(f,s);await s.certify(id);
    f.run('INSERT INTO xile_ref_signer_revocation VALUES (?,?)',keypairs.certifier.keyId,501);
    f.setUtc(601);
    assert.equal((await s.read(id)).state,'certified');
    const untrusted=newOfficialCertificateReader({db:f.db,certifierKeys:[keypairs['certifier-next']]});
    await assert.rejects(untrusted.read(id),/signature-invalid/);
    f.sql.exec('DROP TRIGGER xile_ref_certificate_update;');
    f.run('UPDATE xile_ref_certificate SET evidence_digest=?',pin('0'));
    await assert.rejects(s.read(id),/evidence-mismatch/);
  }finally{f.dispose();}
});

test('full certificate service verifies and seals 501 aggregate receipts for the 25M census shape',async(t)=>{
  const plan=Array.from({length:500},(_,i)=>({first:i*50000+1,count:50000,registered:38000}));
  const f=fixture(plan),s=f.service();
  try{
    f.setGame(201);await s.close(id);
    await f.ingest(await seal(receipts[0]));
    for(let part=0;part<plan.length;part++) {
      const ballotRoot=createHash('sha256').update(`synthetic-cert-service-${part}`).digest('hex');
      const counts={registered:38000,yes:12000,no:10000,invalid:0,blank:0};
      await f.ingest(await seal({...receipts[1],part,counts,ballotRoot}));
    }
    const t0=performance.now(),result=await s.certify(id);
    assert.equal(result.outcome,'pass');assert.equal(result.politicalNpc.registered,19_000_000);
    assert.equal(result.combined.cast,11_000_002);assert.equal(result.combined.valid,11_000_001);
    assert.equal(result.politicalNpc.abstain,8_000_000);
    t.diagnostic(JSON.stringify({scope:'local native SQLite/D1 interface and synthetic aggregates; no Cloudflare benchmark',
      verifiedReceipts:501,certificateServiceMs:+(performance.now()-t0).toFixed(2),evidenceBytes:f.get('SELECT length(CAST(evidence_json AS BLOB)) n FROM xile_ref_certificate').n}));
  }finally{f.dispose();}
});
