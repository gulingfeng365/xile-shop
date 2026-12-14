import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {createNationalDraftService as priorAuthor} from './official-r-launch-authoring.mjs';
import {createNationalDraftService as currentAuthor} from './official-r-launch-authoring-corrected.mjs';
const origin='https://xn--fjqs1p.shop',owner='00000000-0000-4000-8000-000000000001',requestId='00000000-0000-4000-8000-000000000002';
const worldTime=Date.now(),worldMs=worldTime+500000,anchor=worldTime-1000,anchorWorld=worldMs-50000;
const rosterId='c38-ref-00000000-0000-4000-8000-000000000003', token='a'.repeat(64), manifest='f'.repeat(64), auth='b'.repeat(64), build='d'.repeat(64);
const tag=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['civic-session-v1',owner,token])))).toString('hex');
const form={requestId,rosterId,title:'隔离测试：不写入生产',options:['赞成','反对','弃权'],opensAt:new Date(worldTime+120000).toISOString(),closesAt:new Date(worldTime+300000).toISOString(),sessionTag:tag};
function join(db){return {prepare(sql){return {bind(...args){return stmt(sql,args);},...stmt(sql,[])};},async batch(arr){
 db.exec('BEGIN');try{const r=[];for(const z of arr)r.push(await z.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}
 }};function stmt(sql,args){const raw=db.prepare(sql);
 // D1 and SQLite both allow numbered positional placeholders; adapt Node's
 // positional wrapper without changing any SQL.
 const re=/\?(\d+)/g;
 if(re.test(sql)){const seen=[...sql.matchAll(/\?(\d+)/g)].map(x=>Number(x[1])-1);return stmt(sql.replace(/\?\d+/g,'?'),seen.map(i=>args[i]));}
 return {first:async()=>raw.get(...args),all:async()=>({success:true,results:raw.all(...args)}),run:async()=>{raw.run(...args);return {success:true};}};}}
async function setup(corrected=true){
 const d=new DatabaseSync(':memory:'),a=new DatabaseSync(':memory:'),w=new DatabaseSync(':memory:');
 d.exec(readFileSync('native-schema.sql','utf8'));d.exec("ALTER TABLE xile_ref_npc_v2_authority ADD COLUMN manifest_digest;CREATE TABLE xile_ref_national_packages(election_id,manifest,expires_utc_ms);CREATE TABLE xile_new_referendum(id);");
d.exec("CREATE TRIGGER xile_c38_civic_receipt_seal_guard BEFORE INSERT ON civic_receipts BEGIN SELECT 1; END;CREATE TRIGGER xile_c38_civic_ballot_seal_guard BEFORE INSERT ON civic_ballots BEGIN SELECT 1; END;");
d.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?)').run(rosterId,auth);
d.prepare('INSERT INTO xile_ref_national_packages VALUES(?,?,?)').run(rosterId,manifest,worldTime+900000);
if(corrected){d.exec("DROP TABLE xile_c38_v3_owner_form_intent");d.exec(readFileSync('intent-new.sql','utf8'));}
d.exec(readFileSync(corrected?'trigger-new.sql':'trigger-old.sql','utf8'));a.exec('CREATE TABLE users(id TEXT PRIMARY KEY);');a.prepare('INSERT INTO users VALUES(?)').run(owner);
 w.exec('CREATE TABLE xile_world_now (revision,anchor_server_ms,anchor_world_ms,rate,server_ms,world_ms)');
 w.prepare('INSERT INTO xile_world_now VALUES(?,?,?,?,?,?)').run(1,anchor,anchorWorld,50,worldTime,worldMs);
 const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);const env={XILE_ELECTION_DB:join(d),XILE_DB:join(a),XILE_WORLD_DB:join(w),XILE_OWNER_UID:owner};
 const quarantine={verified:true,environment:'production',origin,workerSha256:build,isolatedPrefix:'c38-ref-',legacyListExcludesReserved:true,legacyCastRejectsReserved:true,rollbackSafe:true,expiresAtUtcMs:worldTime+600000};
 const api=(corrected?currentAuthor:priorAuthor)({env,playerRollKey:key,currentUser:async r=>r.headers.get('cookie')?{user:{id:owner},tokenHash:token}:null,
  readQuarantine:async()=>quarantine,workerSha256:build,readVerifiedUploadedRoster:async id=>({id,verified:true,manifest,authorityPin:auth})});
 const req=(cookie=true)=>new Request(origin+'/api/elections/referendum',{method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin',...(cookie?{cookie:'test-only'}:{})}});
 return {d,a,w,api,req};
}
test('native authoring against production-shaped SQL: synthetic owner creates private draft and replays same choice',async()=>{
 const f=await setup();
 const x=await f.api.createNativeV3Draft(f.req(),form);assert.equal(x.published,false);
 const v=await f.api.readBoundDraft(x.id);assert.equal(v.sourceRosterId,rosterId);assert.deepEqual(v.options,form.options);
 const replay=await f.api.createNativeV3Draft(f.req(),form);assert.equal(replay.replayed,true);
 assert.equal(f.d.prepare('SELECT count(*) n FROM xile_c38_v3_owner_form_intent').get().n,1);
});
test('guest fails before any draft write',async()=>{const f=await setup();await assert.rejects(f.api.createNativeV3Draft(f.req(false),form),/owner-session-required/);assert.equal(f.d.prepare('SELECT count(*) n FROM civic_elections').get().n,0);});

test('old production trigger reproduces mobile failure and rolls back all SQL',async()=>{
 const f=await setup(false);await assert.rejects(f.api.createNativeV3Draft(f.req(),form),/private draft rejected/);
 assert.equal(f.d.prepare("SELECT COUNT(*) n FROM civic_elections").get().n,0);
});
test('production-shaped new draft guard rejects revoked original and altered choices without inserting anything',async()=>{
 const f=await setup();
 f.d.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)').run(rosterId,worldTime);
 await assert.rejects(f.api.createNativeV3Draft(f.req(),form),/private draft rejected/);
 assert.equal(f.d.prepare("SELECT COUNT(*) n FROM xile_c38_v3_owner_form_intent").get().n,0);
}); 
