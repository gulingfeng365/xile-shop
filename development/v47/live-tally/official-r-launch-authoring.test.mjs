import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createNationalDraftService,nationalDraftRoute} from './official-r-launch-authoring.mjs';
import {freezePlayerCivicBasis} from './player-proof.mjs';
const origin='https://xn--fjqs1p.shop',sha=x=>createHash('sha256').update(x).digest('hex');
const uid=n=>'11111111-1111-4000-8000-'+n.toString().padStart(12,'0');
const owner=uid(1),tokenHash=sha('isolated'),workerSha256=sha('fixture');
const sessionTag=sha(JSON.stringify(['civic-session-v1',owner,tokenHash]));
const sql=f=>readFileSync(new URL(f,import.meta.url),'utf8');
function d1(s){
 return {withSession(mode){assert.equal(mode,'first-primary');return this;},
  prepare(q){const bind=(...args)=>({first:async()=>s.prepare(q).get(...args),
   all:async()=>({success:true,results:s.prepare(q).all(...args)}),run:()=>({success:true,meta:s.prepare(q).run(...args)})});
   return {...bind(),bind};},
  async batch(c){s.exec('BEGIN IMMEDIATE');try{const out=c.map(x=>x.run());s.exec('COMMIT');return out;}catch(e){s.exec('ROLLBACK');throw e;}}
 };
}
async function fixture(){
 const s=new DatabaseSync(':memory:'),u=new DatabaseSync(':memory:'),w=new DatabaseSync(':memory:');
 u.exec('CREATE TABLE users(id TEXT PRIMARY KEY NOT NULL);');
 for(const id of [uid(1),uid(2)])u.prepare('INSERT INTO users VALUES(?)').run(id);
 w.exec(readFileSync(process.env.XILE_WORLD_CLOCK_SCHEMA??new URL('../../v44/core/world-clock.sql',import.meta.url),'utf8'));
 s.exec(readFileSync(process.env.XILE_CIVIC_SCHEMA??new URL('../../elections/server/schema.sql',import.meta.url),'utf8'));
 for(const file of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority',
  'official-c38-player-cast-guard','official-r-launch-authoring','official-r-launch-authoring'])s.exec(sql(file+'.sql'));
 const env={XILE_ELECTION_DB:d1(s),XILE_WORLD_DB:d1(w),XILE_DB:d1(u),XILE_OWNER_UID:owner};
 const playerRollKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
 const proof={verified:true,origin,environment:'production',workerSha256,isolatedPrefix:'c38-ref-',
  legacyListExcludesReserved:true,legacyCastRejectsReserved:true,rollbackSafe:true,expiresAtUtcMs:Date.now()+3600000};
 const session={user:{id:owner},tokenHash},config={env,playerRollKey,workerSha256,
  currentUser:async()=>session,readQuarantine:async()=>proof};
 const api=createNationalDraftService(config);
 const now=Date.now();
 const body={requestId:uid(8),sessionTag,title:'虚构城市图书馆延长开放时间',opensAt:new Date(now+180000).toISOString(),
  closesAt:new Date(now+330000).toISOString()};
 const url=origin+nationalDraftRoute;
 const req=(changes={},headers={})=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/json',...headers},
  body:JSON.stringify({...body,...changes})});
 return {s,u,w,proof,session,body,config,req,...api,id:'c38-ref-'+body.requestId};
}
test('atomic authoring: reserved prefix and immutable account snapshot; HMAC agrees with real player proof',async()=>{
 const {s,u,config,req,handle,id,readBoundDraft}=await fixture();
 const answer=await handle(req());assert.equal(answer.status,201);
 const result=await answer.json();assert.equal(result.id,id);assert.equal(result.published,false);
 assert.equal(result.registeredPlayers,2);assert.deepEqual(result.options,['赞成','反对']);
 assert.equal(result.closesAtGameMs-result.opensAtGameMs,150000*50);
 for(const hidden of [uid(1),uid(2),tokenHash,sessionTag,'draft_auth','playerRollRoot','civicRevision'])
  assert.ok(!JSON.stringify(result).includes(hidden));
 const d=await readBoundDraft(id);
 assert.equal(d.playerRoll,2);assert.equal(d.clockRevision,1);
 const basis=await freezePlayerCivicBasis({db:config.env.XILE_ELECTION_DB,playerRollKey:config.playerRollKey},id);
 assert.equal(basis.playerRollRoot,d.playerRollRoot);assert.equal(basis.civicRevision,d.civicRevision);
 assert.equal(s.prepare("SELECT COUNT(*) AS n FROM civic_publications WHERE election_id NOT GLOB 'c38-ref-*'").get().n,0);
 for(const table of ['civic_ballots','civic_receipts','xile_new_referendum','xile_ref_publication_seal','xile_ref_publication_approval'])
  assert.equal(s.prepare('SELECT count(*) n FROM '+table).get().n,0);
 u.prepare('INSERT INTO users VALUES(?)').run(uid(3));
 assert.equal((await handle(req())).status,200);assert.deepEqual(await readBoundDraft(id),d);
 assert.equal((await handle(req({title:'换标题'}))).status,409);
 assert.throws(()=>s.exec("UPDATE civic_options SET label='另一选项' WHERE id='no'"));
 assert.throws(()=>s.exec("DELETE FROM civic_roll"));
 assert.throws(()=>s.exec("UPDATE xile_ref_national_drafts SET registered=9"));
 assert.throws(()=>s.exec("DELETE FROM xile_ref_national_drafts"));
 await assert.rejects(readBoundDraft('ref-'+uid(8)));
});
test('owner and anti-CSRF checks before any authoring; protected release state never request controlled',async()=>{
 const {handle,req,session,s,config}=await fixture();
 assert.equal((await handle(req({sessionTag:'0'.repeat(64)}))).status,403);
 assert.equal((await handle(req({}, {origin:'https://other.invalid'}))).status,403);
 assert.equal((await handle(req({}, {'Sec-Fetch-Site':'cross-site'}))).status,403);
 assert.equal((await handle(req({title:'a'.repeat(4100)}))).status,400);
 for(const change of [{title:'不正当\u202e标题'},{title:' '},{title:'\ud800'},{requestId:'ref-a'},{options:['yes','no']},
  {user_id:owner},{opensAtGameMs:9000},{publish:true},{opensAt:'not-a-date'}])
  assert.equal((await handle(req(change))).status,400);
 assert.equal((await handle(req({opensAt:new Date(Date.now()-10000).toISOString()}))).status,409);
 session.user.id=uid(2);assert.equal((await handle(req())).status,403);
 session.user.id=uid(1);let reads=0;
 const f=createNationalDraftService({...config,currentUser:async()=>++reads===1?session:null});
 assert.equal((await f.handle(req())).status,403);
 assert.equal(s.prepare('SELECT count(*) n FROM civic_elections').get().n,0);
});
test('publication rollback if guards or proof missing; no fallthrough or partial legacy row',async()=>{
 const {s,handle,req,proof}=await fixture();
 for(const change of [{verified:false},{legacyListExcludesReserved:false},{legacyCastRejectsReserved:false},
   {origin:'https://preview.example.invalid'},{rollbackSafe:false},{workerSha256:sha('other')},{expiresAtUtcMs:0}]){
  const old={...proof};Object.assign(proof,change);
  assert.equal((await handle(req())).status,503);Object.assign(proof,old);
 }
 s.exec('DROP TRIGGER xile_c38_civic_ballot_seal_guard');
 assert.equal((await handle(req())).status,503);
 for(const name of ['civic_elections','civic_options','civic_roll','civic_publications','xile_ref_national_drafts'])
  assert.equal(s.prepare('SELECT COUNT(*) AS n FROM '+name).get().n,0);
});
test('one id, two concurrent submissions, only one draft persisted; HMAC tamper or different clock quarantines approval',async()=>{
 const {s,w,config,handle,req,id,readBoundDraft}=await fixture();
 assert.deepEqual((await Promise.all([handle(req()),handle(req())])).map(r=>r.status).sort(),[200,201]);
 assert.equal(s.prepare('SELECT count(*) n FROM civic_publications').get().n,1);
 const other=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
 await assert.rejects(createNationalDraftService({...config,playerRollKey:other}).readBoundDraft(id));
 w.prepare(`INSERT INTO xile_world_segments SELECT revision+1,server_ms,world_ms,50,?,? FROM xile_world_now`).run(owner,uid(6));
 await assert.rejects(readBoundDraft(id));
});
test('no silent truncation: all 1000 eligible player IDs survive; player 1001 explicitly blocks',async()=>{
 const {s,u,handle,req}=await fixture();
 const ins=u.prepare('INSERT INTO users VALUES(?)');
 for(let i=3;i<=1000;i++)ins.run(uid(i));
 assert.equal((await handle(req())).status,201);
 ins.run(uid(1001));
 const r=await handle(req({requestId:uid(19)}));assert.equal(r.status,409);
 assert.equal((await r.json()).error,'player-proof-cap-exceeded');
 assert.equal(s.prepare('SELECT COUNT(*) n FROM civic_roll').get().n,1000);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM civic_elections').get().n,1);
});
import {registerHooks} from 'node:module';
test('private binding: dark default, session cookie verified in account DB, RPC never reachable via fetch',async()=>{
 const hooks=registerHooks({resolve(s,c,next){return s==='cloudflare:workers'?{url:s,shortCircuit:true}:next(s,c)},
  load(s,c,next){return s==='cloudflare:workers'?{format:'module',source:'export class WorkerEntrypoint{}',shortCircuit:true}:next(s,c)}});
 try{
  const App=(await import('./official-r-launch-drafts-worker.mjs')).default;
  const app=new App(),{u,req,proof,config,id}=await fixture();
  assert.equal((await app.fetch(req())).status,403);assert.equal(await app.readBoundDraft(id),null);
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const token=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'),cookie='__Host-xile_session='+token;
  app.env={...config.env,ENVIRONMENT:'production',XILE_PLAYER_ROLL_HMAC_HEX:Buffer.from(bytes).toString('hex'),
   XILE_PAGES_WORKER_SHA256:workerSha256,XILE_DRAFT_QUARANTINE:JSON.stringify(proof)};
  const auth={sessionTag:sha(JSON.stringify(['civic-session-v1',owner,sha(token)]))};
  u.exec('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at TEXT NOT NULL)');
  u.prepare('INSERT INTO sessions VALUES (?,?,?)').run(sha(token),owner,new Date(Date.now()+60000).toISOString());
  assert.equal((await app.fetch(req(auth,{cookie:cookie+'; '+cookie}))).status,403);
  assert.equal((await app.fetch(req(auth,{cookie}))).status,201);
  const x=await app.readBoundDraft(id);assert.equal(x.id,id);assert.equal(x.playerRoll,2);
  assert.equal((await app.fetch(new Request(origin+'/readBoundDraft?id='+id,{headers:{cookie}}))).status,403);
  u.exec('DELETE FROM sessions');
  assert.equal((await app.fetch(req(auth,{cookie}))).status,403);
  app.env.ENVIRONMENT='preview';
  assert.equal(await app.readBoundDraft(id),null);
 }finally{hooks.deregister();}
});
