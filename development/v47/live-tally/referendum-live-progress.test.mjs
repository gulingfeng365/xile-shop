// Isolated native SQLite with Workers/D1 adapter shape and real Ed25519 proofs.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {newOfficialReferendumProgress,newReferendumProgressClock,buildReferendumProgressHttp} from './referendum-live-progress.mjs';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newOfficialCertificateService} from './official-certificate.mjs';
const raw=async name=>readFile(new URL(name,import.meta.url),'utf8');
const schema=await raw('./schema.sql'), proofs=await raw('./certification-persistence.sql'),publication=await raw('./referendum-publication-persistence.sql');
const worldSchema=await readFile(process.env.XILE_WORLD_CLOCK_SQL??new URL('../../v44/core/world-clock.sql',import.meta.url),'utf8');
const str=(x)=>x.repeat(64);
const hex=x=>Buffer.from(x).toString('hex');
const id='new-official-progress-fixture';
const origin='https://fixture.example';
const path='/api/governance/referendums/'+id+'/progress';
const parts=[{first:1,count:12500000,registered:2},{first:12500001,count:12500000,registered:3}];
const publicRoutes={call:(handler,suffix='',opts)=>handler(new Request(origin+path+suffix,opts))};
function wrapper(db,log) {
 const wrapped={prepare(sql){
  log.push(sql);
  return {first:async()=>db.prepare(sql).get()??null,bind(...values){return {sql,values,first:async()=>db.prepare(sql).get(...values)??null,
    all:async()=>({success:true,results:db.prepare(sql).all(...values)}),
    run:async()=>{const r=db.prepare(sql).run(...values);return {success:true,meta:{changes:r.changes}};}
  };}};
 },async batch(items){
   db.exec('BEGIN IMMEDIATE');
   try {
    const out=[];
    for(const item of items) out.push(await item.run());
    db.exec('COMMIT');return out;
   }catch(e){db.exec('ROLLBACK');throw e;}
 }};
 return {...wrapped,withSession(mode){assert.equal(mode,'first-primary');return wrapped;}};
}
const sources=['player','political-npc','certifier'];
async function fixture(t,config={}) {
 const dir=await mkdtemp(join(tmpdir(),'xile-ref-live-progress-'));
 const open=file=>{const d=new DatabaseSync(join(dir,file));d.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=OFF');return d;};
 const election=open('election.sqlite'),world=open('world.sqlite'),eLog=[],wLog=[];
 t.after(async()=>{election.close();world.close();await rm(dir,{recursive:true,force:true});});
 election.exec(schema);election.exec(proofs);election.exec(publication);
 world.exec('CREATE TABLE fixture_real(real_ms INTEGER); CREATE VIEW xile_real_instant AS SELECT real_ms FROM fixture_real;');
 const epoch=Date.now();
 world.prepare('INSERT INTO fixture_real VALUES (?)').run(epoch);world.exec(worldSchema);
 const opens=epoch+600_000,closes=opens+600_000;
 const clock=z=>{assert.equal((z-epoch)%50,0);world.prepare('UPDATE fixture_real SET real_ms=?').run(epoch+(z-epoch)/50);};
 const edb=wrapper(election,eLog),wdb=wrapper(world,wLog);
 const clockRead=newReferendumProgressClock(wdb);
 const gameNow=async()=>(await clockRead()).worldMs,utcNow=async()=>(await clockRead()).serverMs;
 const keys=await Promise.all(sources.map(async (source,i)=>{
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  return {keyId:'authorized-'+source,source,pair,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey))};
 }));
 const receipt=keys.slice(0,2),cert=keys[2];
 for(const k of keys) election.prepare('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)').run(
  k.keyId,k.source,'Ed25519',k.publicKey,epoch-10_000,epoch+86_400_000);
 const registry=str('1'), commitment=str('2');
 const pub=()=>election.prepare('INSERT INTO xile_ref_publication_seal VALUES (?,?,?,?)').run(id,str('0'),'1',epoch);
 election.prepare('INSERT INTO xile_ref_publication_approval VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
   id,str('0'),'1',epoch,epoch,opens,closes,registry,commitment,str('3'),str('4'),3,5,25_000_000,JSON.stringify(parts),'opaque-vault-reference');
 if(config.seal!==false)pub();
 const receiptVerifier=newReceiptVerifier(receipt);
 const ingest=newOfficialReceiptIngest({db:edb,verifier:receiptVerifier,gameNow,utcNow});
 const certificate=newOfficialCertificateService({db:edb,receiptVerifier,gameNow,utcNow,certifier:{
  keyId:cert.keyId,publicKey:cert.publicKey,sign:async bytes=>hex(await crypto.subtle.sign('Ed25519',cert.pair.privateKey,bytes)),
 }});
 const make=(more={})=>newOfficialReferendumProgress({electionDb:edb,readClock:clockRead,receiptKeys:receipt,certificateReader:certificate,...more});
 const progress=make();
 const app=buildReferendumProgressHttp({origin,progress});
 async function envelope(source,part,registered,counts) {
   const k=keys.find(k=>k.source===source);
   const body={electionId:id,source,part,registry,commitment,ballotRoot:str(source==='player'?'5':part===0?'6':'7'),
     counts:{registered,yes:0,no:0,invalid:0,blank:0,...counts}};
   return {format:'xile-referendum-receipt/1',keyId:k.keyId,body,
     signature:hex(await crypto.subtle.sign('Ed25519',k.pair.privateKey,referendumReceiptBytes(body,k.keyId)))};
 }
 const createReceipts=async()=>Promise.all([
   envelope('player',0,3,{yes:1,no:1,blank:1}),
   envelope('political-npc',0,2,{yes:2}),
   envelope('political-npc',1,3,{no:2,invalid:1}),
 ]);
 async function bare(e){
  const {body:b,evidence:v}=await receiptVerifier.verifiedReceipt(e);
  election.prepare('INSERT INTO xile_new_referendum_progress VALUES (?,?,?,?,?,?,?,?,?,?)').run(
    id,b.source,b.part,v.progressDigest,await gameNow(),b.counts.registered,b.counts.yes,b.counts.no,b.counts.invalid,b.counts.blank);
 }
 return {election,world,eLog,wLog,clock,clockRead,opens,closes,make,progress,app,certificate,ingest,envelope,createReceipts,
  bare,receipt,keys,pub,epoch,utcNow};
}
const assertHidden=g=>{for(const k of ['cast','valid','yes','no','invalid','blank','abstain'])assert.equal(g[k],null,k);};
test('scheduled/open/awaiting close never SELECT proof tables and unknown counts are exact nulls',async t=>{
 const {progress,eLog,clock,opens,closes}=await fixture(t);
 for(const [phase,at] of [['scheduled',opens-50],['open',opens],['open',closes-50],['awaiting-close',closes]]){
  clock(at);
  const s=await progress.read(id);
  assert.equal(s.phase,phase);assert.equal(s.player.registered,3);assert.equal(s.politicalNpc.registered,5);
  assert.equal(s.politicalNpc.remainingParts,2);assert.equal(s.player.remainingRegistered,3);
  assertHidden(s.player);assertHidden(s.politicalNpc);assert.equal(s.combined,null);assert.equal(s.outcome,null);
 }
 assert.equal(eLog.length,4);
 assert(!eLog.some(q=>q.includes('xile_ref_receipt_proof')||q.includes('xile_new_referendum_progress')));
});
test('draft and unbound separately materialized prototype events are not official; cancelled hides groups',async t=>{
 const {election,progress,pub,clock,opens,epoch}=await fixture(t,{seal:false});
 assert.equal(await progress.read(id),null);
 election.prepare('INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll) VALUES (?,?,?,?,?,?,?,?,?)')
  .run('bare-prototype','xile-next-referendum-equal-v1',str('a'),str('b'),opens,opens+1000,1,1,1);
 assert.equal(await progress.read('bare-prototype'),null);
 pub();clock(opens);
 election.prepare('INSERT INTO xile_ref_publication_revoked VALUES (?,?)').run(id,epoch);
 const cancelled=await progress.read(id);
 assert.equal(cancelled.phase,'cancelled');assert.equal(cancelled.player,null);assert.equal(cancelled.politicalNpc,null);
});
test('separate verified post-close blocks advance against the frozen plan; bare progress is never shown',async t=>{
 const {progress,clock,closes,certificate,ingest,bare,createReceipts}=await fixture(t);
 clock(closes);await certificate.close(id);
 const signed=await createReceipts();
 await bare(signed[1]); // private experimental row, intentionally no trusted proof.
 const waiting=await progress.read(id);
 assert.equal(waiting.phase,'counting');assert.equal(waiting.politicalNpc.postedParts,0);
 assertHidden(waiting.politicalNpc);
 assert.equal((await ingest(signed[1])).accepted,true);
 assert.equal((await ingest(signed[1])).accepted,false);
 const partial=await progress.read(id);
 assert.equal(partial.phase,'counting');assert.equal(partial.politicalNpc.yes,2);assert.equal(partial.politicalNpc.no,0);
 assert.equal(partial.politicalNpc.coveredRegistered,2);assert.equal(partial.politicalNpc.remainingRegistered,3);
 assert.equal(partial.politicalNpc.remainingParts,1);assert.equal(partial.player.cast,null);
 assert.equal(partial.combined,null);assert.equal(partial.outcome,null);
});
test('proof with unpinned source signer is not counted; historically valid pre-revocation proof still counts',async t=>{
 const {progress,make,clock,closes,certificate,ingest,createReceipts,receipt,election,utcNow}=await fixture(t);
 clock(closes);await certificate.close(id);
 const signed=await createReceipts();
 await ingest(signed[0]);
 const pinned=[{...receipt[0],publicKey:str('e')},receipt[1]];
 assert.equal((await make({receiptKeys:pinned}).read(id)).player.cast,null);
 election.prepare('INSERT INTO xile_ref_signer_revocation VALUES (?,?)').run(receipt[0].keyId,await utcNow()+1);
 assert.equal((await progress.read(id)).player.cast,3);
});
test('wrong frozen part is refused by trusted ingest; after valid parts aggregate remains uncertified until signature',async t=>{
 const {progress,clock,closes,certificate,ingest,envelope,createReceipts}=await fixture(t);
 clock(closes);await certificate.close(id);
 const bad=await envelope('political-npc',1,2,{no:2});
 await assert.rejects(ingest(bad),/does not bind a sealed progress row/);
 const signed=await createReceipts();
 for(const e of signed) await ingest(e);
 const before=await progress.read(id);
 assert.equal(before.phase,'counted-awaiting-certification');assert.equal(before.outcome,null);
 assert.deepEqual(before.combined,{registered:8,yes:3,no:3,invalid:1,blank:1,valid:6,cast:8,abstain:0});
 const cert=await certificate.certify(id);
 const after=await progress.read(id);
 assert.equal(cert.outcome,'does-not-pass');
 assert.equal(after.phase,'certified');assert.equal(after.certificationVerified,true);assert.equal(after.outcome,'does-not-pass');
 assert.equal(after.refreshAfterMs,null);
});
test('wrong or future claimed final certificate does not upgrade the live count',async t=>{
 const {make,clock,closes,certificate,ingest,createReceipts}=await fixture(t);
 clock(closes);await certificate.close(id);
 for(const x of await createReceipts())await ingest(x);
 const signedOutcome=await certificate.certify(id);
 for(const fake of [{...signedOutcome,outcome:'pass'},{...signedOutcome,certifiedAt:closes+5000},
   {...signedOutcome,combined:{...signedOutcome.combined,cast:7}}]){
  const state=await make({certificateReader:{read:async()=>fake}}).read(id);
  assert.equal(state.phase,'counted-awaiting-certification');assert.equal(state.outcome,null);
 }
});
test('wrong rate, unavailable clock or unavailable election store produce explicit nulls, not fabricated zeros',async t=>{
 const {make,app,eLog,world,clock,opens}=await fixture(t);
 const oldLogs=eLog.length;
 const missing=await make({readClock:async()=>null}).read(id);assert.equal(missing.available,false);
 assert.equal(missing.player,null);assert.equal(missing.asOfGameMs,null);assert.equal(missing.combined,null);
 assert.equal(eLog.length,oldLogs);
 clock(opens);
 const w=await make({readClock:async()=>({rate:6,worldMs:opens,serverMs:0})}).read(id);
 assert.equal(w.phase,'unavailable');
 const noStore=make({electionDb:{prepare:()=>{throw Error('private database host');}}});
 assert.equal((await noStore.read(id)).politicalNpc,null);
 const response=await publicRoutes.call(app);
 assert.equal(response.status,200);
});
test('a real published zero count is distinct from an unreported group or unavailable store',async t=>{
 const {progress,clock,closes,certificate,ingest,envelope}=await fixture(t);
 clock(closes);await certificate.close(id);
 const empty=await envelope('player',0,3,{});
 await ingest(empty);
 const s=await progress.read(id);
 assert.equal(s.player.cast,0);assert.equal(s.player.yes,0);assert.equal(s.player.abstain,3);
 assert.equal(s.politicalNpc.cast,null);assert.equal(s.politicalNpc.abstain,null);
});
test('HTTP allow-list emits no ballot direction before close and strips raw evidence even from bad provider',async t=>{
 const {app,clock,opens,progress}=await fixture(t);
 clock(opens);
 const res=await publicRoutes.call(app);
 assert.equal(res.status,200);assert.equal(res.headers.get('Cache-Control'),'private,no-store');
 const json=await res.json();assertHidden(json.player);assert.equal(json.combined,null);
 assert.equal((await publicRoutes.call(app,'?id=legacy')).status,404);
 assert.equal((await publicRoutes.call(app,'',{method:'POST'})).status,405);
 assert.equal(await app(new Request(origin+'/api/governance/referendums/'+id+'/result')),null);
 const legitimate=await progress.read(id);
 const bad=buildReferendumProgressHttp({origin,progress:{read:async()=>({...legitimate,
   receiptSignature:'SECRET',rawBallots:['SECRET'],player:{...legitimate.player,yes:99,
    registered:{raw:'SECRET'},rawReceipt:'SECRET'},combined:{yes:'SECRET'},outcome:'pass'})}});
 const wire=await(app===bad?res:await publicRoutes.call(bad)).text();
 assert(!wire.includes('SECRET'));
 assert.equal(JSON.parse(wire).player.yes,null);assert.equal(JSON.parse(wire).outcome,null);
});
