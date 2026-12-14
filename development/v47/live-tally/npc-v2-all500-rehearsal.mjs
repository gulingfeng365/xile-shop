// Real candidate tally, receipt store, encrypted archives and verification.
// All voter data are deterministic synthetic fixtures; never deploy/run this on a production database.
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir,availableParallelism} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {frozen,registeredAt} from './npc-v2-all500-fixture.mjs';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newOfficialCertificateService,newOfficialCertificateReader} from './official-certificate.mjs';
import {newNpcV2PrivateBallotVault} from './npc-v2-private-ballots.mjs';
const smoke=process.argv.slice(2).includes('--smoke'),total=smoke?2:500;
const parallel=Math.min(Math.max(1,availableParallelism()-1),8,total);
const start=performance.now(),cwd=mkdtempSync(join(tmpdir(),'xile-all500-isolated-')),dbPath=join(cwd,'dryrun.sqlite');
const hex=x=>Buffer.from(x).toString('hex'),H=x=>x.repeat(64),id=frozen.contestId,v=frozen.frozenWorldMs,utc=1797200000000;
const children=[],digests=[],phases=[];
let sqlite,chain=Promise.resolve(),completed=0,notComplete=null,archivedBytes;
function open(){
 sqlite=new DatabaseSync(dbPath);
 sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
 sqlite.function('unixepoch',(_mode)=>utc/1000);
}
try{
 open();
 for(const f of ['schema.sql','certification-persistence.sql','referendum-publication-persistence.sql','referendum-revocation-barrier.sql','npc-v2-private-ballots.sql'])
  sqlite.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 const run=(s,...v)=>sqlite.prepare(s).run(...v),first=(s,...v)=>sqlite.prepare(s).get(...v)??null;
 const db={prepare(query){return{bind(...params){return {query,params,first:async()=>first(query,...params),
  all:async()=>({success:true,results:sqlite.prepare(query).all(...params)}),run:async()=>({success:true,meta:run(query,...params)})};}};},
  withSession(){return this;},async batch(stmts){
   sqlite.exec('BEGIN');
   try{const out=stmts.map(x=>({success:true,meta:run(x.query,...x.params)}));sqlite.exec('COMMIT');return out;}
   catch(e){sqlite.exec('ROLLBACK');throw e;}
  }};
 const keys={};
 for(const scope of ['player','political-npc','certifier']){
   const pair=await crypto.subtle.generateKey('Ed25519',scope==='political-npc',['sign','verify']);
   const key={source:scope,keyId:'qa-all500-'+(scope==='political-npc'?'npc':scope),publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),pair};
   keys[scope]=key;run('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)',key.keyId,scope,'Ed25519',key.publicKey,utc-1000,utc+600000);
 }
 const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
 const vaultJwk=await crypto.subtle.exportKey('jwk',aes);
 const npcJwk=await crypto.subtle.exportKey('jwk',keys['political-npc'].pair.privateKey);
 const vault=newNpcV2PrivateBallotVault({key:await crypto.subtle.importKey('jwk',vaultJwk,{name:'AES-GCM'},false,['encrypt','decrypt']),keyId:'qa-all500-vault'});
 const plan=Array.from({length:500},(_,part)=>({first:part*50000+1,count:50000,registered:registeredAt(part)}));
 const declared=plan.reduce((a,p)=>a+p.registered,0);
 assert.equal(declared,23750697);
 run('INSERT INTO xile_ref_publication_approval VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,H('2'),'1',v,utc,v+1,v+2,
   frozen.registry,frozen.commitment,H('3'),H('4'),2,declared,25000000,JSON.stringify(plan),'qa-rehearsal-vault');
 run('INSERT INTO xile_ref_publication_seal VALUES (?,?,?,?)',id,H('2'),'1',v);
 const verifier=newReceiptVerifier([keys.player,keys['political-npc']]);
 const certifierKeys=[keys.certifier];
 const gameNow=()=>v+3,utcNow=()=>utc+50;
 const service=newOfficialCertificateService({db,receiptVerifier:verifier,gameNow,utcNow,certifierKeys,
   certifier:{keyId:keys.certifier.keyId,publicKey:keys.certifier.publicKey,sign:async x=>hex(await crypto.subtle.sign('Ed25519',keys.certifier.pair.privateKey,x))}});
 const readCertificate=newOfficialCertificateReader({db,certifierKeys});
 const ingest=newOfficialReceiptIngest({db,verifier,gameNow,utcNow,requireNpcArchive:true,privateBallotVault:vault});
 const playerBody={electionId:id,source:'player',part:0,registry:frozen.registry,commitment:frozen.commitment,
  ballotRoot:H('5'),counts:{registered:2,yes:1,no:1,invalid:0,blank:0}};
 const player={format:'xile-referendum-receipt/1',keyId:keys.player.keyId,body:playerBody,
  signature:hex(await crypto.subtle.sign('Ed25519',keys.player.pair.privateKey,referendumReceiptBytes(playerBody,keys.player.keyId)))};
 await assert.rejects(ingest(player),/closed referendum/);
 assert.equal((await service.close(id)).state,'closed');
 assert.equal((await ingest(player)).accepted,true);
 assert.equal((await ingest(player)).accepted,false);
 assert.equal((await service.certify(id)).state,'awaiting-receipts');
 phases.push('sealed-and-closed');
 let rejected;
 const failed = new Promise((_,reject)=>{rejected=reject;});
 const workers=[];
 for(let i=0;i<parallel;i++){
   const a=Math.floor(i*total/parallel),b=Math.floor((i+1)*total/parallel);
   const w=new Worker(new URL('./npc-v2-all500-worker.mjs',import.meta.url),{
     workerData:{start:a,end:b,npcJwk,vaultJwk},resourceLimits:{maxOldGenerationSizeMb:112}});
   children.push(w);
   workers.push(new Promise((resolve,reject)=>{
    w.on('error',reject);
    w.on('exit',code=>code===0?resolve():reject(Error('synthetic worker exit '+code)));
   }));
   w.on('message',item=>{
    chain=chain.then(async ()=>{
     assert.equal(typeof item.evidenceHash,'string');
     assert(!digests[item.part]);
     const ingested=await ingest(item.envelope,item.archive);
     assert.equal(ingested.accepted,true);
     digests[item.part]=item.evidenceHash;
     completed++;
     if(completed===1)assert.equal((await ingest(item.envelope,item.archive)).accepted,false);
     if(completed===Math.floor(total/2)){
      sqlite.close();open();
      assert.equal(first('SELECT count(*) n FROM xile_ref_npc_private_ballots').n,completed);
      assert.equal((await service.certify(id)).state,'awaiting-receipts');
      phases.push('reopened-at-'+completed);
     }
     if(completed%50===0) console.error('verified and durably written '+completed+'/'+total+' synthetic NPC shards');
     w.postMessage(item.part);
    }).catch(rejected);
   });
 }
 await Promise.race([Promise.all(workers),failed]);await chain;
 assert.equal(completed,total);
 assert.equal(first('SELECT count(*) n FROM xile_ref_npc_private_ballots').n,total);
 assert.equal(first('SELECT count(*) n FROM xile_ref_receipt_proof').n,total+1);
 if(smoke){console.log(JSON.stringify({smoke:true,completed,phases}));}
 else{
  const cert=await service.certify(id);
  assert.equal(cert.state,'certified');
  const reread=await readCertificate.read(id);
  assert.equal(reread?.digest,cert.digest);
  assert.equal(reread.politicalNpc.yes,7300996);assert.equal(reread.politicalNpc.no,7334281);
  assert.equal(reread.politicalNpc.abstain,9115420);assert.equal(reread.politicalNpc.registered,23750697);
  assert.equal(reread.outcome,'does-not-pass');
  const orderedShardDigest=createHash('sha256').update(JSON.stringify(digests.map((h,i)=>[i,h]))).digest('hex');
  assert.equal(orderedShardDigest,'4a44f5e65d439b5ef48517d60c75e1379c17b4f7b9963580301ec3ea76abd209');
  archivedBytes=first('SELECT sum(length(ciphertext)/2) n FROM xile_ref_npc_private_ballots').n;
  assert.equal(archivedBytes,6258000);
  assert.equal(first('PRAGMA integrity_check').integrity_check,'ok');
  sqlite.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  console.log(JSON.stringify({scope:'local synthetic full 500-shard SQLite rehearsal; not production or Cloudflare capacity',population:25000000,
   completedShards:completed,parallelProcesses:parallel,closedAndCertified:true,recoveredAfterReopeningDatabase:true,privateCiphertextBytes:archivedBytes,
   signedProofs:501,encryptedArchives:500,orderedShardDigest,outcome:reread.outcome,
   player:reread.player,npc:reread.politicalNpc,combined:reread.combined,elapsedSeconds:+((performance.now()-start)/1000).toFixed(2),
   sqliteFileBytes:statSync(dbPath).size,phases},null,2));
 }
}finally{
 for(const w of children)await w.terminate().catch(()=>{});
 try{sqlite?.close();}catch{}
 rmSync(cwd,{recursive:true,force:true});
}
