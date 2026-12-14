import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {OWNER_REF_CONTROL_MODE,referendumOwnerControlRequest} from './referendum-owner-controls.mjs';
const db=new DatabaseSync(':memory:');
const sha=s=>createHash('sha256').update(s).digest('hex');
db.exec("CREATE TABLE users(id TEXT);CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);CREATE TABLE civic_elections(id TEXT PRIMARY KEY,title TEXT,kind TEXT,opens_at TEXT,closes_at TEXT);CREATE TABLE xile_c38_v3_owner_form_intent(election_id TEXT);CREATE TABLE xile_ref_station_v3_online_release(election_id TEXT,plan_digest TEXT,issue_digest TEXT);CREATE TABLE xile_ref_publication_seal(election_id TEXT,plan_digest TEXT,clock_revision TEXT);CREATE TABLE xile_ref_station_v3_owner_extension(election_id TEXT,plan_digest TEXT,issue_policy_digest TEXT);CREATE TABLE xile_new_referendum(id TEXT,rule TEXT,closed_by_ms INT,start_ms INT,end_ms INT);CREATE TABLE xile_ref_publication_approval(election_id TEXT,plan_digest TEXT,clock_revision TEXT,opens_at_game_ms INT,closes_at_game_ms INT,utc_at_anchor INT,world_at_anchor INT);CREATE TABLE xile_ref_publication_revoked(election_id TEXT PRIMARY KEY,revoked_by_utc_ms INT);CREATE TABLE xile_ref_certificate(election_id TEXT PRIMARY KEY);CREATE TABLE xile_ref_national_packages(election_id TEXT,manifest TEXT,expires_utc_ms INT);CREATE TABLE xile_ref_npc_v2_authority(contest_id TEXT,manifest_digest TEXT);CREATE TABLE xile_ref_v3_live_permanent_archive(source_id TEXT,source_manifest TEXT,authority_pin TEXT);CREATE TABLE civic_roll(election_id TEXT,user_id TEXT);CREATE TABLE xile_ref_national_roll_parts(election_id TEXT,registered INT);CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT);CREATE TABLE civic_receipts(election_id TEXT,user_id TEXT,fingerprint TEXT);CREATE TABLE civic_ballots(election_id TEXT,nonce TEXT,option_id TEXT)");
db.exec("CREATE TRIGGER xile_c38_civic_receipt_seal_guard\nBEFORE INSERT ON civic_receipts\nWHEN NEW.election_id GLOB 'c38-ref-*' AND NOT EXISTS(\n  SELECT 1 FROM xile_new_referendum e\n  JOIN xile_ref_publication_seal s ON s.election_id=e.id\n  JOIN xile_ref_publication_approval a ON a.election_id=e.id\n  LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id\n  WHERE e.id=NEW.election_id AND e.rule='xile-next-referendum-equal-v1'\n    AND r.election_id IS NULL AND e.closed_by_ms IS NULL\n    AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision\n    AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms\n    AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=a.utc_at_anchor\n    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50>=e.start_ms\n    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50<e.end_ms\n)\nBEGIN SELECT RAISE(ABORT,'official C38 vote requires a sealed active game window'); END;\nCREATE TRIGGER xile_c38_civic_ballot_seal_guard\nBEFORE INSERT ON civic_ballots\nWHEN NEW.election_id GLOB 'c38-ref-*' AND NOT EXISTS(\n  SELECT 1 FROM xile_new_referendum e\n  JOIN xile_ref_publication_seal s ON s.election_id=e.id\n  JOIN xile_ref_publication_approval a ON a.election_id=e.id\n  LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id\n  WHERE e.id=NEW.election_id AND e.rule='xile-next-referendum-equal-v1'\n    AND r.election_id IS NULL AND e.closed_by_ms IS NULL\n    AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision\n    AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms\n    AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=a.utc_at_anchor\n    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50>=e.start_ms\n    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50<e.end_ms\n)\nBEGIN SELECT RAISE(ABORT,'official C38 vote requires a sealed active game window'); END;");
db.exec(readFileSync(new URL('referendum-owner-controls.sql',import.meta.url),'utf8'));
const bind={prepare(sql){return {bind(...args){const p=db.prepare(sql);return {first:async()=>p.get(...args),all:async()=>({success:true,results:p.all(...args)})};}};}};
const owner='test-owner', outsider='test-outsider', token='a'.repeat(43), visitor='b'.repeat(43);
const now=Date.now(), iso=x=>new Date(x).toISOString(), h=sha('fixture-roster'), p=sha('signed-plan'), issue=sha('signed-issue');
const u=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const c=n=>'c38-ref-'+u(n);
const published=[
 [c(1),'正在开放',iso(now-120000),iso(now+120000)],
 [c(2),'尚未开始',iso(now+120000),iso(now+240000)],
 [c(3),'已经结束',iso(now-240000),iso(now-120000)],
 [c(4),'无正式签名',iso(now+120000),iso(now+180000)],
 [c(5),'已出证书',iso(now-200000),iso(now+120000)]
];
function addElection([id,title,open,close]){
 db.prepare("INSERT INTO civic_elections VALUES(?,?,'referendum',?,?)").run(id,title,open,close);
 if(id===c(4))return;
 const start=(Date.parse(open)-now)*50,end=(Date.parse(close)-now)*50;
 db.prepare('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?)').run(id,p,'clock',start,end,now-300000,-15000000);
 db.prepare('INSERT INTO xile_c38_v3_owner_form_intent VALUES(?)').run(id);
 db.prepare('INSERT INTO xile_ref_station_v3_online_release VALUES(?,?,?)').run(id,p,issue);
 db.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?,?)').run(id,p,'clock');
 db.prepare('INSERT INTO xile_ref_station_v3_owner_extension VALUES(?,?,?)').run(id,p,issue);
 db.prepare("INSERT INTO xile_new_referendum VALUES(?,'xile-next-referendum-equal-v1',NULL,?,?)").run(id,start,end);
}
for(const row of published)addElection(row);
db.prepare('INSERT INTO xile_ref_certificate VALUES(?)').run(c(5));
for(const [id,t] of [[owner,token],[outsider,visitor]]){
 db.prepare('INSERT INTO users VALUES(?)').run(id);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(id,sha(t),iso(now+300000));
}
db.prepare('INSERT INTO xile_ref_national_packages VALUES(?,?,?)').run(c(6),h,now-1000);
db.prepare('INSERT INTO xile_ref_v3_live_permanent_archive VALUES(?,?,?)').run(c(6),h,p);
db.prepare('INSERT INTO civic_roll VALUES(?,?)').run(c(6),owner);
db.prepare('INSERT INTO xile_ref_national_roll_parts VALUES(?,100)').run(c(6));
db.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?)').run(c(6),p);
db.prepare("INSERT INTO civic_receipts VALUES(?,'test-user','fp')").run(c(1));
db.prepare("INSERT INTO civic_ballots VALUES(?,'test-vote','option-1')").run(c(1));
const env={OWNER_UID:owner,REFERENDUM_OWNER_CONTROLS:OWNER_REF_CONTROL_MODE,ACCOUNTS:bind,ELECTIONS:bind};
const origin='https://fixture.invalid', route=x=>referendumOwnerControlRequest(x,env,{origin,defaultRoster:c(6)});
function req(body,auth=token,source=origin,proof=null){
 const headers={'X-Xile-Owner-Controls':'v1','X-Xile-Civic-Session':proof??sha(JSON.stringify(['civic-session-v1',auth===token?owner:outsider,sha(auth)])),
  'Cookie':'__Host-xile_session='+auth,origin:source,'Content-Type':'application/json'};
 return new Request(origin+'/api/elections/referendum',{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});
}
const stop={action:'cancel',electionId:c(1),requestId:u(10)};
assert.equal((await route(req(stop,visitor))).status,403);
assert.equal((await route(req(stop,token,'https://other.invalid'))).status,403);
assert.equal((await route(req(stop,token,origin,'wrong-session-tag'))).status,403);
assert.equal((await route(req({...stop,electionId:c(4)}))).status,404);
assert.equal((await route(req({...stop,electionId:c(5)}))).status,409);
assert.equal((await route(req({...stop,action:'archive'}))).status,409);
assert.equal((await route(req(stop))).status,201);
assert.equal((await route(req(stop))).status,200);
assert.equal((await route(req({...stop,electionId:c(2)}))).status,409);
assert.equal((await route(req({...stop,requestId:u(11),electionId:c(2)}))).status,201);
assert.throws(()=>db.prepare("INSERT INTO civic_receipts VALUES(?,'new-voter','fp-2')").run(c(1)),/sealed active/);
assert.throws(()=>db.prepare("INSERT INTO civic_ballots VALUES(?,'late','option-1')").run(c(1)),/sealed active/);
assert.equal(db.prepare('SELECT count(*) n FROM civic_ballots').get().n,1);
assert.equal(db.prepare('SELECT count(*) n FROM civic_receipts').get().n,1);
assert.equal((await route(req({action:'archive',electionId:c(3),requestId:u(12)}))).status,201);
assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_ref_publication_revoked WHERE election_id=?').get(c(3)).n,0);
const draft={action:'save-draft',draftId:u(13),expectedRevision:0,requestId:u(14),title:'城市公交',options:['赞成','反对'],opensAt:iso(now+300000),closesAt:iso(now+600000),rosterId:''};
assert.equal((await route(req({...draft,forcedCounts:[9,1]}))).status,400);
assert.equal((await route(req(draft))).status,201);
assert.equal((await route(req(draft))).status,200);
assert.equal((await route(req({...draft,requestId:u(15)}))).status,409);
assert.equal((await route(req({...draft,requestId:u(15),expectedRevision:1,title:'城市夜公交'}))).status,201);
assert.equal(db.prepare('SELECT count(*) n FROM civic_elections').get().n,published.length);
const screen=await (await route(req())).json();
assert.equal(screen.drafts[0].title,'城市夜公交');
assert.equal(screen.contests.find(x=>x.id===c(1)).cancelled,true);
assert.equal(screen.contests.find(x=>x.id===c(3)).archived,true);
console.log('SQLite owner controls PASS: concurrent-serial revocation path and actual production receipt / ballot guards, old vote retention, archive-only metadata, authenticated exact replay, editable unsigned-only draft');
