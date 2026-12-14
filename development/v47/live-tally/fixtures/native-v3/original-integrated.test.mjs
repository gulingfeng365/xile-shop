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

import worker from './original-form-worker.mjs';
import {C38V3OriginalFormPublicationFlow} from './native-flow.mjs';
const cookie='Z'.repeat(43),sha=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
const tok=await sha(cookie);
const webTag=await sha(JSON.stringify(['civic-session-v1',owner,tok]));
test('original authenticated form reaches the exact isolated native draft and full workflow sequence, no legacy writer',async()=>{
 const f=await setup(),draft=f.api,trace=[],jobs=new Map();
 const fake=(stage,res)=>({create:async arg=>{trace.push(stage);jobs.set(arg.id,{status:'complete',output:res(arg.params.id)});},get:async id=>({status:async()=>jobs.get(id)})});
 const workerBinding={STATIONS:fake('signed-stations',id=>({id,status:'independently-certified-station-plan',planRoot:'a'.repeat(64),partitionRoot:'b'.repeat(64)})),
  NATIVE_SEAL:{async seal(id,expected){assert.ok(trace.includes('signed-stations'));assert.equal(expected.requestDigest,f.d.prepare('SELECT request_digest FROM xile_c38_v3_owner_form_intent').get().request_digest);trace.push('seal');return {id,verified:true,opens_at:form.opensAt,closes_at:form.closesAt,totalParts:500};}},
  TURNOUT:fake('turnout',id=>({id})),RESULTS:fake('results',id=>({id}))};
 const step={do:async (n,o,fn)=>fn(),sleep:async()=>{},sleepUntil:async()=>{}};
 let pending;const routeEnv={NATIVE_V3_FORM_MODE:'enabled',OWNER_UID:owner,ACCOUNTS:{prepare:()=>({bind:()=>({first:async()=>({id:owner})})})},
 ELECTIONS:{prepare(){throw Error('old publisher used');}},
 V3_NATIVE_DRAFT:{createFromOriginalForm(r,x){return draft.createNativeV3Draft(r,{...x,sessionTag:tag});}},
 V3_NATIVE_OWNER:{async authorizeOriginalForm(r,p){const saved=await draft.readBoundDraft(p.id);assert.equal(saved.requestDigest,p.requestDigest);trace.push('v3-owner-verified');return {id:p.id,authorized:true,countModel:'xile-national-station-policy-v3'};}},
 V3_NATIVE_PUBLICATION:{async create(args){pending=new C38V3OriginalFormPublicationFlow(null,workerBinding).run({payload:args.params},step);}}};
 const r=await worker.fetch(new Request(origin+'/api/elections/referendum',{method:'POST',headers:{Origin:origin,Cookie:'__Host-xile_session='+cookie,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify({...form,sessionTag:webTag})}),routeEnv);
 const result=await r.json();assert.equal(r.status,202);assert.equal(result.published,false);assert.equal(result.queued,true);assert.equal(result.countModel,'xile-national-station-policy-v3');
 const run=await pending;assert.equal(run.published,true);assert.deepEqual(trace,['v3-owner-verified','signed-stations','seal','turnout','results']);
 assert.equal(f.d.prepare('SELECT count(*) n FROM xile_c38_v3_owner_form_intent').get().n,1);
});
