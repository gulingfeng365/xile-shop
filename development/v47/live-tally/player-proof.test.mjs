import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {freezePlayerCivicBasis,newCivicPlayerProofProducer} from './player-proof.mjs';
import {newReceiptVerifier} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';

const civicSql=readFileSync(process.env.XILE_CIVIC_SCHEMA??new URL('../../../elections/server/schema.sql',import.meta.url),'utf8');
const players=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const npcs=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const playerRollKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
const verifier=newReceiptVerifier(await Promise.all([['player-key','player',players],['npc-key','political-npc',npcs]].map(async ([keyId,source,pair])=>({
 keyId,source,publicKey:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('hex')
}))));
const eid='test-authorized-civic-poll';
const published='2030-01-01T00:00:00.000Z', opens='2030-01-01T00:01:00.000Z', closes='2030-01-01T00:02:00.000Z';
const testUids=['fixture-player-red','fixture-player-blue','fixture-player-green'];
async function fixture({kind='referendum', options=[['choice-a','赞成'],['choice-b','反对']], publish=true}={}) {
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON;');
 let clock=published;
 sql.function('strftime',(format,arg)=>{
  assert.equal(format,'%Y-%m-%dT%H:%M:%fZ'); assert.equal(arg,'now');
  return clock;
 });
 sql.exec(civicSql);
 sql.prepare('INSERT INTO civic_elections VALUES(?,?,?,?,?)').run(eid,'隔离流程测试',kind,opens,closes);
 const addOption=sql.prepare('INSERT INTO civic_options VALUES(?,?,?,?)');
 options.forEach(([id,label],i)=>addOption.run(eid,id,label,i+1));
 const addVoter=sql.prepare('INSERT INTO civic_roll VALUES(?,?)');
 testUids.forEach(u=>addVoter.run(eid,u));
 if(publish)sql.prepare('INSERT INTO civic_publications(election_id) VALUES (?)').run(eid);
 const statements=[];
 const db={withSession(mode){assert.equal(mode,'first-primary');return this;},prepare(query){
  assert.match(query.trim(),/^WITH /); statements.push(query);
  return {bind(...params){return {first:async()=>sql.prepare(query).get(...params)};}};
 }};
 const basis=publish?await freezePlayerCivicBasis({db,playerRollKey},eid):null;
 const plan=basis?{...basis,registry:'1'.repeat(64),commitment:'2'.repeat(64),yesOption:'choice-a',noOption:'choice-b'}:null;
 const make=(loader=async()=>plan)=>newCivicPlayerProofProducer({db,playerRollKey,keyId:'player-key',signingKey:players.privateKey,loadFrozenPlan:loader});
 return {sql,db,basis,plan,make,statements,setClock:t=>clock=t,cast(user,option,fingerprint='a'.repeat(64)){
  return sql.prepare('INSERT INTO civic_cast VALUES (?,?,?,?)').run(eid,user,fingerprint,option);
 }};
}
test('freezes production-shape roll and signs only authoritative closed receipts',async()=>{
 const f=await fixture();const p=f.make();
 assert.equal(f.basis.playerRoll,3);assert.match(f.basis.playerRollRoot,/^[a-f0-9]{64}$/);
 assert.equal(f.basis.publishedAt,published);assert.equal(f.basis.closesAt,closes);
 await assert.rejects(p.readClosed(eid),/required server window/);
 f.setClock(opens);
 assert.throws(()=>f.cast('guest-not-on-roll','choice-a'),/invalid receipt/);
 f.cast(testUids[0],'choice-a');f.cast(testUids[1],'choice-b','b'.repeat(64));
 assert.throws(()=>f.cast(testUids[0],'choice-b','c'.repeat(64)),/invalid receipt/);
 await assert.rejects(p.issueReferendum(eid),/required server window/);
 f.setClock(closes);
 assert.throws(()=>f.cast(testUids[2],'choice-a'),/invalid receipt/);
 await assert.rejects(freezePlayerCivicBasis({db:f.db,playerRollKey},eid),/required server window/);
 const proof=await p.readClosed(eid);
 assert.equal(proof.cast,2);assert.equal(proof.notCast,1);
 assert.deepEqual(proof.options,[{id:'choice-a',count:1},{id:'choice-b',count:1}]);
 assert.equal(proof.civicRevision,f.basis.civicRevision);
 const signed=await p.issueReferendum(eid);
 assert.deepEqual(signed.body.counts,{registered:3,yes:1,no:1,invalid:0,blank:0});
 assert.equal((await verifier.verifiedReceipt(signed)).body.ballotRoot,proof.ballotRoot);
 assert.deepEqual(await p.issueReferendum(eid),signed);
 const proofStrings=JSON.stringify([f.basis,proof,signed]);
 assert.doesNotMatch(proofStrings,/fixture-player|guest-not-on-roll|aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/);
 const nonce=f.sql.prepare('SELECT nonce FROM civic_ballots LIMIT 1').get().nonce;
 assert.ok(!proofStrings.includes(nonce));
 assert.ok(f.statements.every(q=>q.trim().startsWith('WITH ')));
});
test('rejects corrupt receipt/ballot totals and receipts without frozen eligibility',async()=>{
 for(const kind of ['mismatch','orphan']){
  const f=await fixture();f.setClock(opens);f.cast(testUids[0],'choice-a');f.setClock(closes);
  if(kind==='mismatch'){
   f.sql.exec('DROP TRIGGER civic_lock_bd; DELETE FROM civic_ballots;');
  }else{
   f.sql.exec("PRAGMA foreign_keys=OFF; DROP TRIGGER civic_lock_cu; UPDATE civic_receipts SET user_id='not-registered';");
  }
  await assert.rejects(f.make().issueReferendum(eid),/do not reconcile/);
 }
});
test('does not import unpublished or unapproved historical ballots',async()=>{
 const f=await fixture({publish:false});
 await assert.rejects(freezePlayerCivicBasis({db:f.db,playerRollKey},eid),/required server window/);
 await assert.rejects(f.make().issueReferendum(eid),/no approved/);
 const h=await fixture();h.setClock(closes);
 await assert.rejects(h.make(async()=>null).issueReferendum(eid),/no approved/);
 await assert.rejects(h.make(async()=>({...h.plan,civicRevision:'3'.repeat(64)})).issueReferendum(eid),/changed/);
 await assert.rejects(h.make(async()=>({...h.plan,playerRollRoot:'3'.repeat(64)})).issueReferendum(eid),/changed/);
 await assert.rejects(h.make().issueReferendum({electionId:eid,counts:{yes:12}}),/invalid election ID/);
});
test('ordinary elections retain candidate totals but are not signed as referendums',async()=>{
 const f=await fixture({kind:'election',options:[['a','候选人甲'],['b','候选人乙'],['c','候选人丙']]});
 f.setClock(opens);f.cast(testUids[0],'b');f.setClock(closes);
 const p=f.make();
 assert.deepEqual((await p.readClosed(eid)).options,[{id:'a',count:0},{id:'b',count:1},{id:'c',count:0}]);
 await assert.rejects(p.issueReferendum(eid),/referendum binding required/);
});
test('option meanings must exhaust the frozen ballot, and abstention is not counted as invalid',async()=>{
 const f=await fixture({options:[['choice-a','赞成'],['choice-b','反对'],['choice-c','空白']]});
 f.setClock(opens);f.cast(testUids[0],'choice-c');f.setClock(closes);
 await assert.rejects(f.make().issueReferendum(eid),/one-to-one/);
 const result=await f.make(async()=>({...f.plan,blankOption:'choice-c'})).issueReferendum(eid);
 assert.deepEqual(result.body.counts,{registered:3,yes:0,no:0,invalid:0,blank:1});
});

test('the existing verified ingest accepts the derived proof exactly once',async()=>{
 const f=await fixture();
 f.setClock(opens);f.cast(testUids[0],'choice-a');f.setClock(closes);
 const signed=await f.make().issueReferendum(eid);
 const stmtDb=new DatabaseSync(':memory:');
 stmtDb.exec('PRAGMA foreign_keys=ON;');
 for(const path of ['schema.sql','certification-persistence.sql'])stmtDb.exec(readFileSync(new URL(path,import.meta.url),'utf8'));
 stmtDb.prepare('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)').run(
  signed.keyId,'player','Ed25519',Buffer.from(await crypto.subtle.exportKey('raw',players.publicKey)).toString('hex'),1,1000);
 stmtDb.prepare('INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll) VALUES (?,?,?,?,?,?,?,?,?)')
  .run(eid,'xile-next-referendum-equal-v1',f.plan.registry,f.plan.commitment,100,200,1,f.basis.playerRoll,1);
 stmtDb.prepare('INSERT INTO xile_ref_basis VALUES (?,?,?,?,?,?)')
  .run(eid,f.basis.playerRollRoot,'c'.repeat(64),2,'[{"first":1,"count":2,"registered":1}]',90);
 stmtDb.prepare('UPDATE xile_new_referendum SET closed_by_ms=201 WHERE id=?').run(eid);
 const db={
  prepare(q){return {bind(...args){return {first:async()=>stmtDb.prepare(q).get(...args),q,args};}};},
  async batch(stmts){
   stmtDb.exec('BEGIN');
   try{const all=stmts.map(({q,args})=>({success:true,meta:stmtDb.prepare(q).run(...args)}));stmtDb.exec('COMMIT');return all;}
   catch(err){stmtDb.exec('ROLLBACK');throw err;}
  }
 };
 const ingest=newOfficialReceiptIngest({db,verifier,gameNow:()=>210,utcNow:()=>300});
 assert.equal((await ingest(signed)).accepted,true);
 assert.equal((await ingest(signed)).accepted,false);
 const r=stmtDb.prepare('SELECT source,part,registered,yes,no FROM xile_new_referendum_progress').all();
 assert.deepEqual(r.map(x=>({...x})),[{source:'player',part:0,registered:3,yes:1,no:0}]);
});
