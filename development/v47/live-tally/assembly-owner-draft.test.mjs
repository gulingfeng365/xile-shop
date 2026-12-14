import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker,{injectAssembly,handleChamberDraft} from './assembly-owner-draft-edge.mjs';
const author=new DatabaseSync(':memory:',{enableForeignKeyConstraints:true});
const state=new DatabaseSync(':memory:',{enableForeignKeyConstraints:true});
// Exact live role/session schema read from production; all contents synthetic.
author.exec(`CREATE TABLE users (
  id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,
  balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0),created_at TEXT NOT NULL
);
CREATE TABLE sessions (
 token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at TEXT NOT NULL,created_at TEXT NOT NULL
);
INSERT INTO users(id,username,password_salt,password_hash,created_at) VALUES
 ('fiction-owner','fixture-owner','0','0','2000-01-01T00:00:00.000Z'),
 ('fiction-admin','fixture-admin','0','0','2000-01-01T00:00:00.000Z');`);
state.exec(readFileSync(new URL('./assembly-owner-draft.sql',import.meta.url),'utf8'));
const tokens=[...'ABC'].map(letter=>letter.repeat(43));
const digest=x=>createHash('sha256').update(x).digest('hex');
const add=author.prepare('INSERT INTO sessions VALUES (?,?,?,?)');
for(const [i,uid,end] of [[0,'fiction-owner','2040-01-01T00:00:00.000Z'],[1,'fiction-admin','2040-01-01T00:00:00.000Z'],[2,'fiction-owner','2001-01-01T00:00:00.000Z']])
 add.run(digest(tokens[i]),uid,end,'2000-01-01T00:00:00.000Z');
const d1=db=>({prepare(sql){return {bind(...args){return {
 first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({success:true,results:db.prepare(sql).all(...args)})
 };}};}});
const env={CHAMBER_DRAFT_ENABLED:'1',ACCOUNTS:d1(author),CHAMBER_DRAFTS:d1(state),OWNER_UID:'fiction-owner'};
const host='https://xn--fjqs1p.shop', path=host+'/api/world/chamber-drafts';
const req=(method='GET',cookie=tokens[0],body,extra={})=>new Request(path,{method,headers:{...(cookie?{Cookie:'__Host-xile_session='+cookie}:{}),
 ...(body?{Origin:host,'Content-Type':'application/json'}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});
const pending=(over={})=>({action:'save-draft',draftId:null,expectedRevision:0,requestId:randomUUID(),title:'联邦议会选举准备',opensBeijing:'',closesBeijing:'',...over});
const total=()=>state.prepare('SELECT count(*) n FROM xile_chamber_owner_draft_revision').get().n;
assert.equal((await worker.fetch(req('GET',null),env)).status,404);
assert.equal((await worker.fetch(req('GET',tokens[1],null,{'X-Owner-UID':'fiction-owner'}),env)).status,404);
assert.equal((await worker.fetch(req('GET',tokens[2]),env)).status,404);
assert.equal((await worker.fetch(req('GET',tokens[0]+'; __Host-xile_session='+tokens[1]),env)).status,404);
assert.equal((await worker.fetch(req(),{...env,CHAMBER_DRAFT_ENABLED:'0'})).status,404);
assert.equal((await worker.fetch(req('GET',tokens[0],null,{'Sec-Fetch-Site':'cross-site'}),env)).status,404);
assert.equal((await worker.fetch(req('POST',tokens[0],pending(),{Origin:'https://other.invalid'}),env)).status,404);
assert.equal((await worker.fetch(req('POST',tokens[1],pending()),env)).status,404);
assert.equal((await worker.fetch(req('POST',tokens[0],pending({action:'publish-federal'})),env)).status,400);
assert.equal((await worker.fetch(req('POST',tokens[0],pending({opensBeijing:'2042-02-30T19:30',closesBeijing:'2042-03-03T20:30'})),env)).status,400);
assert.equal((await worker.fetch(req('POST',tokens[0],pending({opensBeijing:'2042-12-14T19:30'})),env)).status,400);
assert.equal(total(),0);
const initial=await worker.fetch(req(),env);
assert.equal(initial.headers.get('cache-control'),'private, no-store');
assert.equal((await initial.json()).canPublish,false);
const input=pending();
let r=await worker.fetch(req('POST',tokens[0],input),env);
assert.equal(r.status,201);
const created=(await r.json()).draft;
assert.equal(created.state,'draft');assert.equal(created.tier,'federal');assert.equal(created.opensBeijing,'');
assert.equal(total(),1);
const replay=await (await worker.fetch(req('POST',tokens[0],input),env)).json();
assert.equal(replay.replayed,true);assert.equal(replay.draft.draftId,created.draftId);assert.equal(total(),1);
assert.equal((await worker.fetch(req('POST',tokens[0],{...input,title:'不同内容不能重用请求'}),env)).status,409);
const edit=pending({draftId:created.draftId,expectedRevision:1,opensBeijing:'2040-12-14T19:30',closesBeijing:'2040-12-14T21:00'});
r=await worker.fetch(req('POST',tokens[0],edit),env);
assert.equal(r.status,200);
const revised=(await r.json()).draft;
assert.equal(revised.revision,2);assert.equal(revised.opensBeijing,'2040-12-14T19:30');assert.equal(revised.closesBeijing,'2040-12-14T21:00');
assert.equal((await worker.fetch(req('POST',tokens[0],pending({draftId:created.draftId,expectedRevision:1})),env)).status,409);
assert.equal(total(),2);
const list=await (await worker.fetch(req(),env)).json();
assert.deepEqual(list.drafts,[revised]);
assert.throws(()=>state.prepare('UPDATE xile_chamber_owner_draft_revision SET title=?').run('direct overwrite'),/draft_revision_immutable/);
assert.equal(state.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE name LIKE 'xile_chamber_contest%' OR name LIKE 'civic_%'").get().n,0);
const guestView=injectAssembly('<html><head></head><main id="parliament"></main><section id="proposal-board"></section></html>');
assert.match(guestView,/id="xcd-owner-mount"/);
assert.doesNotMatch(guestView,/id="xcd-owner-draft"/);
const js=await worker.fetch(new Request(host+'/assembly-election-owner.js'));
assert.equal(js.headers.get('content-type'),'application/javascript; charset=utf-8');
const script=await js.text();
assert.doesNotThrow(()=>new Function(script));
author.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(tokens[0]));
assert.equal((await worker.fetch(req(),env)).status,404);
assert.equal((await handleChamberDraft(req('POST',tokens[0],pending()),env)).status,404);
assert.equal(total(),2);
console.log('Draft gates passed: real SQL session expiry & owner, wrong-origin rejection, no publish path, append-only saves/replay, Beijing time, hidden control until authenticated.');
