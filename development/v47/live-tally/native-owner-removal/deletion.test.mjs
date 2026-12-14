import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {civicElectionEndpoint} from './legacy-election-route.mjs';
import {referendumOwnerControlRequest} from './referendum-owner-controls.mjs';
const db=new DatabaseSync(':memory:');
db.exec(`
CREATE TABLE civic_elections(id TEXT PRIMARY KEY,title,kind,opens_at,closes_at);
CREATE TABLE civic_publications(election_id PRIMARY KEY);
CREATE TABLE xile_ref_publication_seal(election_id);
CREATE TABLE xile_c38_v3_owner_form_intent(election_id);
CREATE TABLE xile_ref_station_v3_online_release(election_id,plan_digest,issue_digest);
CREATE TABLE civic_roll(election_id,user_id);
CREATE TABLE civic_receipts(election_id,user_id,fingerprint);
CREATE TABLE civic_ballots(election_id,option_id);
CREATE TABLE civic_options(election_id,id,label,position);
CREATE TABLE xile_c38_v3_owner_unsigned_draft(owner_uid,draft_id,revision,request_id,content_digest,title,options_json,opens_at,closes_at,roster_id,edited_utc_ms);
`);
db.exec(readFileSync('legacy-draft-delete.sql','utf8'));
const origin='https://xn--fjqs1p.shop', tok='A'.repeat(43), owner='admin-fixture', id='old-referendum-one', did='946aee3c-4e63-4d59-9848-a13fbb50d551',reqId='7bdad2fc-f00d-4f28-ab98-f359029deafb';
const make=()=>new Date(Date.now()-60000).toISOString(), past=make(), closes=new Date(Date.now()+60000).toISOString();
for(const [table,args] of Object.entries({civic_elections:[id,'旧场','referendum',past,closes],civic_publications:[id],civic_receipts:[id,'prior','fp'],civic_ballots:[id,'option-1'],xile_c38_v3_owner_unsigned_draft:[owner,did,2,'first','digest','草案','[]',past,closes,'roster',1]}))db.prepare('INSERT INTO '+table+' VALUES('+args.map(()=>'?').join(',')+')').run(...args);
db.prepare('INSERT INTO civic_roll VALUES(?,?)').run(id,'prior');
const restricted='c38-ref-9d204761-9946-4bbd-be06-7098212e9de9';
db.prepare('INSERT INTO civic_elections VALUES(?,?,?,?,?)').run(restricted,'内部草案不得公开','referendum',past,closes);
db.prepare('INSERT INTO civic_publications VALUES(?)').run(restricted);
db.prepare('INSERT INTO xile_c38_v3_owner_form_intent VALUES(?)').run(restricted);

const q=db.prepare('INSERT INTO civic_options VALUES(?,?,?,?)');q.run(id,'option-1','赞成',1);q.run(id,'option-2','反对',2);q.run(restricted,'option-1','甲',1);q.run(restricted,'option-2','乙',2);
const prepare=sql=>{const get=(v,m)=>{const x=db.prepare(sql);return sql.includes('?1')?x[m](Object.fromEntries(v.map((y,i)=>['?'+(i+1),y]))):x[m](...v);};return{bind:(...v)=>({first:async()=>get(v,'get'),all:async()=>({success:true,results:get(v,'all')})})};};
const sha=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
const hash=await sha(tok),tag=await sha(JSON.stringify(['civic-session-v1',owner,hash]));
const env={OWNER_UID:owner,REFERENDUM_OWNER_CONTROLS:'append-only-native-v1',ELECTIONS:{prepare},ACCOUNTS:{prepare:()=>({bind:(t,u)=>({first:async()=>t===hash&&(u===undefined||u===owner)?{id:owner}:null})})}};
const guest=()=>civicElectionEndpoint({request:new Request(origin+'/api/elections'),env}).then(r=>r.json());
const manage=(body,auth=true)=>referendumOwnerControlRequest(new Request(origin+'/api/elections/referendum',{method:'POST',headers:{'Content-Type':'application/json','Origin':origin,'X-Xile-Owner-Controls':'v1',...(auth?{'Cookie':'__Host-xile_session='+tok,'X-Xile-Civic-Session':tag}:{})},body:JSON.stringify(body)}),env,{origin});
test('legacy deletion: owner only, public removed, historical ballot preserved and new receipt denied',async()=>{
 assert.deepEqual((await guest()).elections.map(e=>e.id),[id]);
 const body={action:'delete-legacy',electionId:id,requestId:reqId};
 assert.equal((await manage(body,false)).status,403);
 assert.equal((await manage(body)).status,201);
 assert.equal((await (await manage(body)).json()).replayed,true);
 assert.equal((await guest()).elections.length,0);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM civic_ballots').get().n,1);
 assert.throws(()=>db.prepare("INSERT INTO civic_receipts VALUES(?,'new','fp')").run(id),/referendum_no_longer_accepts_ballots/);
});
test('delete a draft at exact owned revision, preserving its immutable history',async()=>{
 const body={action:'delete-draft',draftId:did,requestId:reqId,expectedRevision:2};
 assert.equal((await manage({...body,expectedRevision:1})).status,409);
 assert.equal((await manage(body,false)).status,403);
 assert.equal((await manage(body)).status,201);
 assert.equal((await (await manage(body)).json()).replayed,true);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_c38_v3_owner_unsigned_draft').get().n,1);
 assert.throws(()=>db.prepare('INSERT INTO xile_c38_v3_owner_unsigned_draft SELECT owner_uid,draft_id,3,request_id,content_digest,title,options_json,opens_at,closes_at,roster_id,edited_utc_ms FROM xile_c38_v3_owner_unsigned_draft').run(),/referendum_draft_deletion_not_applicable/);
});

test('deleted unsealed submission is blocked from a later public seal',async()=>{
 const body={action:'delete-submission',electionId:restricted,requestId:reqId};
 assert.equal((await manage(body)).status,201);
 assert.equal((await (await manage(body)).json()).replayed,true);
 assert.throws(()=>db.prepare('INSERT INTO xile_ref_publication_seal VALUES(?)').run(restricted),/referendum_submission_was_deleted/);
 assert.equal((await guest()).elections.length,0);
});
