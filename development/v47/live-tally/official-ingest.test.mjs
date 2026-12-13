import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';

const hex=x=>Buffer.from(x).toString('hex');
const npc=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const player=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const keys=await Promise.all([['political-npc',npc],['player',player]].map(async ([source,pair])=>({
 keyId:source,source,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey))
})));
const b={electionId:'synthetic-live-tally',source:'political-npc',part:0,registry:'1'.repeat(64),commitment:'2'.repeat(64),ballotRoot:'3'.repeat(64),counts:{registered:5,yes:3,no:1,invalid:0,blank:0}};
async function issue(body=b){
 return {format:'xile-referendum-receipt/1',keyId:'political-npc',body,signature:hex(await crypto.subtle.sign('Ed25519',npc.privateKey,referendumReceiptBytes(body,'political-npc')))};
}
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON;');
 for(const f of ['schema.sql','certification-persistence.sql'])sql.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 for(const row of keys)sql.prepare('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)').run(row.keyId,row.source,'Ed25519',row.publicKey,1,900);
 sql.prepare('INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll) VALUES (?,?,?,?,?,?,?,?,?)')
 .run(b.electionId,'xile-next-referendum-equal-v1',b.registry,b.commitment,100,200,1,1,5);
 sql.prepare('INSERT INTO xile_ref_basis VALUES (?,?,?,?,?,?)').run(b.electionId,'4'.repeat(64),'5'.repeat(64),6,'[{"first":1,"count":6,"registered":5}]',90);
 sql.prepare('UPDATE xile_new_referendum SET closed_by_ms=201 WHERE id=?').run(b.electionId);
 const db={
  prepare(query){return {bind(...params){return {first:async()=>sql.prepare(query).get(...params),query,params};}};},
  async batch(stmts){
   sql.exec('BEGIN');
   try{const all=stmts.map(({query,params})=>({success:true,meta:sql.prepare(query).run(...params)}));sql.exec('COMMIT');return all;}
   catch(e){sql.exec('ROLLBACK');throw e;}
  }
 };
 const ingest=newOfficialReceiptIngest({db,verifier:newReceiptVerifier(keys),gameNow:()=>210,utcNow:()=>500});
 const rows=()=>['xile_new_referendum_progress','xile_ref_receipt_proof'].map(t=>sql.prepare('SELECT COUNT(*) AS n FROM '+t).get().n);
 return {sql,db,ingest,rows};
}
test('signed count and proof commit atomically and exact replays do not add votes',async()=>{
 const {ingest,rows}=fixture(), signed=await issue();
 const receipt=await ingest(signed);assert.equal(receipt.accepted,true);assert.match(receipt.digest,/^[a-f0-9]{64}$/);
 assert.deepEqual(rows(),[1,1]);
 assert.deepEqual(await ingest(signed),{accepted:false,digest:receipt.digest});
 assert.deepEqual(rows(),[1,1]);
 await assert.rejects(ingest(await issue({...b,counts:{...b.counts,yes:2}})),/conflicting receipt provenance/);
 assert.deepEqual(rows(),[1,1]);
});
test('D1 rejects ineligible signer and rolls back counting even with a valid signature',async()=>{
 const {sql,ingest,rows}=fixture();
 sql.prepare('INSERT INTO xile_ref_signer_revocation VALUES (?,?)').run('political-npc',490);
 await assert.rejects(ingest(await issue()),/ineligible receipt signing key/);
 assert.deepEqual(rows(),[0,0]);
});
test('signature, partition, and sealed provenance mismatch never persist a partial count',async()=>{
 const {ingest,rows}=fixture(), signed=await issue();
 await assert.rejects(ingest({...signed,body:{...b,ballotRoot:'9'.repeat(64)}}),/unverified receipt/);
 await assert.rejects(ingest(await issue({...b,counts:{...b.counts,registered:4}})),/sealed progress row/);
 assert.deepEqual(rows(),[0,0]);
});
