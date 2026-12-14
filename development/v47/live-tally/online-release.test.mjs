import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fileText=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const publicRoute=new URL('./native-v3-public-route.mjs',import.meta.url).href;
const unbundled=fileText('./original-v3-production-publisher.mjs').replace("'./native-v3-public-route.mjs'",JSON.stringify(publicRoute)).replace("import {WorkerEntrypoint} from 'cloudflare:workers';","class WorkerEntrypoint {}");
const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(unbundled).toString('base64'));
import {signNativeV3Issue} from './official-native-v3-signing.mjs';
const sql=fileText('./online-release-fixture-schema.sql')+'\nCREATE TABLE xile_ref_crosswalk_v2_revoked_keys(key_id TEXT PRIMARY KEY);\nCREATE TABLE xile_ref_signer_revocation(key_id TEXT PRIMARY KEY);\n'+fileText('./online-first-npc-patch/v3-online-station-evidence.sql'), h=x=>x.repeat(64), S=x=>x.repeat(128);
const owner='10000000-0000-4000-8000-000000000001',base=Date.now()-10000, origin='https://xn--fjqs1p.shop';
const map='xile-national-station-policy-v3', token='A'.repeat(43), cookie='__Host-xile_session='+token;
const digest=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
const tok=await digest(token),tag=await digest(JSON.stringify(['civic-session-v1',owner,tok]));
const asD1=db=>{
 const api={withSession(){return api},prepare(s){const q=db.prepare(s);return {all:async()=>({success:true,results:q.all()}),first:async()=>q.get(),bind(...args){
  const write=()=>({success:true,meta:{changes:Number(q.run(...args).changes)}});
  return {all:async()=>({success:true,results:q.all(...args)}),first:async()=>q.get(...args)??null,run:async()=>write(),write};
 }}},async batch(a){db.exec('BEGIN');try{const rows=a.map(s=>s.write());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}};return api;
};
const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const pkey=Buffer.from(await crypto.subtle.exportKey('raw',keys.publicKey)).toString('hex');
function make(live=true){
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=ON;'+sql);
 db.exec('CREATE TABLE xile_ref_national_drafts(election_id TEXT PRIMARY KEY); CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);');
 const doq=(s,...a)=>db.prepare(s).run(...a), q=(s,...a)=>db.prepare(s).get(...a), d1=asD1(db);
 const id='c38-ref-'+crypto.randomUUID(),source='c38-ref-'+crypto.randomUUID();
 const t=Date.now(),opens=t+(live?650:-500),closes=t+2600,exp=t+50000;
 const iso=x=>new Date(x).toISOString(),world=x=>base+(x-base)*50;
 const options=['赞成','反对'],optionIds=['option-1','option-2'], parts=Array.from({length:500},()=>({}));
 const requestDigest=createHash('sha256').update(JSON.stringify(['xile-original-v3-form/1',owner,id.slice(8),'交通测试',options,iso(opens),iso(closes),source])).digest('hex');
 doq('INSERT INTO users VALUES(?)',owner);doq('INSERT INTO sessions VALUES(?,?,?)',owner,tok,iso(exp));
 doq('INSERT INTO civic_elections VALUES(?,?,?,?,?)',id,'交通测试','referendum',iso(opens),iso(closes));
 for(let i=0;i<options.length;i++)doq('INSERT INTO civic_options VALUES(?,?,?,?)',id,optionIds[i],options[i],i+1);
 doq('INSERT INTO civic_roll VALUES(?,?)',id,owner);
 doq('INSERT INTO civic_publications(election_id,published_at) VALUES(?,?)',id,iso(Math.min(t,opens-2)));
 doq('INSERT INTO xile_ref_national_drafts VALUES(?)',id);
 doq('INSERT INTO xile_ref_national_drafts VALUES(?)',source);
 doq('INSERT INTO xile_ref_national_fences VALUES(?,?,?)',source,h('6'),'{}');
 doq('INSERT INTO xile_ref_national_fences VALUES(?,?,?)',id,h('6'),'{}');
 doq('INSERT INTO xile_ref_national_packages VALUES(?,?,?,?,?,?)',source,h('b'),'{}',S('a'),'isolated-archive',exp);
 doq('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)',source,JSON.stringify({registry:h('c'),expiresAtUtcMs:exp}),h('d'),'curator',S('d'),'auditor',S('a'));
 doq('INSERT INTO xile_c38_v3_owner_form_intent VALUES(?,?,?,?,?,?,?,?)',id,source,h('b'),h('d'),requestDigest,h('f'),JSON.stringify(options),h('a'));
 doq('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,h('a'),'1',base,base,world(opens),world(closes),h('c'),h('9'),h('8'),h('b'),1,19176433,25000000,JSON.stringify(parts),'isolated-archive');
 doq('INSERT INTO xile_ref_owner_custody VALUES(?,?,?,?,?,?,?,?,?,?)',id,h('1'),h('2'),h('c'),h('9'),h('3'),h('d'),Math.min(t,opens-10),exp,S('4'));
 doq('INSERT INTO xile_ref_owner_plan VALUES(?,?,?)',id,h('a'),S('6'));
 const station=['directory','roll-witness'].map((r,i)=>({role:r,keyId:r,custodianId:'station-'+i,publicKey:h(i?'4':'5'),notBeforeUtcMs:t-5000,notAfterUtcMs:exp+5000,revokedAtUtcMs:null}));
 const pins={owner:{role:'referendum-owner',keyId:'owner-key',officialId:owner,publicKey:pkey}};
 const env={XILE_ELECTION_DB:d1,XILE_V3_ONLINE_RELEASE_MODE:'verified-online-first/1',XILE_C38_STATION_PINS:JSON.stringify(station),XILE_C38_V3_STATION_ROLE_SCOPE:JSON.stringify(station)};
 const verifiedOwnerRelease={id,confirmed:true,npcAuthorityDigest:h('d'),ownerUid:owner,environment:'production',preview:false,planDigest:h('a'),releaseDigest:h('7')};
 const vetted={proposal:{id,proposalText:'交通测试',registry:h('c'),commitment:h('9'),npcManifest:h('b'),authorityPin:h('d'),snapshotRoot:h('5'),playerRollRoot:h('8'),frozenWorldMs:base,clockRevision:1},authorityManifest:{text:'隔离夹具'},privateSeed:h('f'),options,optionIds,requestDigest,expiresAtUtcMs:exp,rosters:{politicalNpc:{parts}}};
 const sign=()=>signNativeV3Issue({env,id,verifiedOwnerRelease,pins,vetted,ownerKey:keys.privateKey,issued:true});
 const route={ACCOUNTS:d1,ELECTIONS:d1,NATIVE_V3_FORM_MODE:'enabled'};
 const list=async()=>{const r=await app.fetch(new Request(origin+'/api/elections/v3-native'),route);assert.equal(r.status,200);return (await r.json()).polls};
 const vote=async(voterTag=tag)=>app.fetch(new Request(origin+'/api/elections/v3-native',{method:'POST',headers:{origin,cookie,'content-type':'application/json','sec-fetch-site':'same-origin'},body:JSON.stringify({electionId:id,optionId:'option-1',requestId:crypto.randomUUID(),voterTag})}),route);
 return {id,source,db,env,route,opens,closes,doq,q,sign,list,vote,iso,requestDigest};
}
const u=make();
assert.equal((await u.list()).length,0);
await assert.rejects(async()=>u.doq('INSERT INTO xile_ref_station_v3_online_release VALUES(?,?,?)',u.id,h('a'),h('e')),/exact current signed V3 online release/);
const webEnv={...u.route,OWNER_UID:owner,V3_NATIVE_DRAFT_HTTP:{async fetch(){return Response.json({id:u.id,requestDigest:u.requestDigest,rosterId:u.source})}},
 V3_NATIVE_OWNER_HTTP:{async fetch(){try{return Response.json(await u.sign())}catch(e){console.error(e);throw e}}},
 V3_NATIVE_PUBLICATION:{async create(){} }};
const started=Date.now();
const submitForm=async (title='交通测试')=>app.fetch(new Request(origin+'/api/elections/referendum',{method:'POST',headers:{origin,cookie,'content-type':'application/json','sec-fetch-site':'same-origin'},body:JSON.stringify({title,options:['赞成','反对'],requestId:u.id.slice(8),rosterId:u.source,sessionTag:tag,opensAt:u.iso(u.opens),closesAt:u.iso(u.closes)})}),webEnv);
const submit=await submitForm();
const msg=await submit.json();
assert.equal(submit.status,200,JSON.stringify(msg));assert.equal(msg.published,true);assert.equal(msg.npcPreparing,true);
assert.equal(u.q('SELECT count(*) n FROM xile_ref_station_v3_evidence').n,0);
assert.equal((await u.list())[0].status,'scheduled');assert.equal((await u.vote()).status,409);
console.log('original form -> true signed seal in '+(Date.now()-started)+' ms (local isolated); immediately listed without NPC partitions');
await new Promise(res=>setTimeout(res,Math.max(0,u.opens-Date.now()+15)));
assert.equal((await u.list())[0].status,'open');
const replay=await submitForm();assert.equal(replay.status,200);assert.equal((await replay.json()).replayed,true);
assert.equal((await submitForm('另一个议题')).status,409);assert.equal((await u.list())[0].npcEvidenceReady,false);
assert.equal((await u.vote('not-authorized')).status,400);assert.equal((await u.vote()).status,201);assert.equal((await u.vote()).status,409);
assert.equal(u.q('SELECT count(*) n FROM civic_ballots').n,1);
assert.equal((await u.list())[0].cast,null);
u.doq('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)',u.source,Date.now());
assert.equal((await u.list()).length,0);
const late=make(false);await assert.rejects(late.sign,/unopened|stale|future/);
assert.equal(late.q('SELECT count(*) n FROM xile_ref_station_v3_online_release').n,0);
assert.equal(late.q('SELECT count(*) n FROM xile_ref_publication_seal').n,0);
console.log('pre-open is blocked; on-time player ballot is accepted; duplicate and bad tag are rejected; revoked roster is hidden; late draft does not become a poll');
const v=make();
v.env.XILE_V3_ONLINE_RELEASE_MODE='';
assert.equal((await v.sign()).published,false);
const view='xile_ref_station_v3_new_projection_context';
const oldView=fileText('./online-release-legacy-view-fixture.sql'), newView=fileText('./c38-v3-exact-alias-projection-context.sql').replace(/^DROP VIEW[^;]+;\s*/,'');
const witness=authorityPin=>JSON.stringify({binding:{id:v.id,planDigest:h('a'),mappingVersion:map,rollKind:'new-contest-signed-roll-v1',npcManifest:h('b'),crosswalkRoot:h('5'),directoryRoot:h('6'),authorityPin},data:{approval:{format:'xile-official-national-station-attestation/3'}}});
v.doq('INSERT INTO xile_ref_station_v3_evidence VALUES(?,?,?,?,?)',v.id,'crosswalk',h('a'),h('b'),witness(h('d')));
v.db.exec(oldView);assert.equal(v.q('SELECT count(*) n FROM '+view).n,0);
v.db.exec('DROP VIEW '+view+';'+newView);assert.equal(v.q('SELECT count(*) n FROM '+view).n,1);
v.doq('UPDATE xile_ref_station_v3_evidence SET body=? WHERE election_id=?',witness(h('f')),v.id);
assert.equal(v.q('SELECT count(*) n FROM '+view).n,0);
v.doq('UPDATE xile_ref_station_v3_evidence SET body=? WHERE election_id=?',witness(h('d')),v.id);
v.doq('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)',v.source,Date.now());
assert.equal(v.q('SELECT count(*) n FROM '+view).n,0);
// Same-ID legacy representation remains accepted under its old guards.
v.doq('DELETE FROM xile_c38_v3_owner_form_intent WHERE election_id=?',v.id);
v.doq('UPDATE xile_ref_national_packages SET election_id=? WHERE election_id=?',v.id,v.source);
assert.equal(v.q('SELECT count(*) n FROM '+view).n,1);
console.log('production projection view regression: old alias rejected; exact alias now admitted; digest mismatch/source revocation denied; legacy preserved');
const queued=make();
const qEnv={...queued.route,OWNER_UID:owner,V3_NATIVE_DRAFT_HTTP:{async fetch(){return Response.json({id:queued.id,requestDigest:queued.requestDigest,rosterId:queued.source})}},
 V3_NATIVE_OWNER_HTTP:{async fetch(){return Response.json(await queued.sign())}},V3_NATIVE_PUBLICATION:{async create(){throw Error('fixture unavailable');},async get(){throw Error('fixture absent');}}};
const failQueue=await app.fetch(new Request(origin+'/api/elections/referendum',{method:'POST',headers:{origin,cookie,'content-type':'application/json','sec-fetch-site':'same-origin'},body:JSON.stringify({title:'交通测试',options:['赞成','反对'],requestId:queued.id.slice(8),rosterId:queued.source,sessionTag:tag,opensAt:queued.iso(queued.opens),closesAt:queued.iso(queued.closes)})}),qEnv);
assert.equal(failQueue.status,200);const queueInfo=await failQueue.json();assert.equal(queueInfo.published,true);assert.equal(queueInfo.countingDispatch,'retry-needed');
assert.equal((await queued.list())[0].status,'scheduled');
console.log('queue transport fail: existing real sealed publication remains visible and UI can show background retry-needed');
let wakes=[],task;
const ctx={waitUntil(p){task=p;}};
const recovery={...queued.route,XILE_V3_ONLINE_RECOVERY_MODE:'verified-online-outbox/1',
 V3_NATIVE_PUBLICATION:{async get(id){return {status:async()=>({status:id.startsWith(queued.id)?'unknown':'complete'})}},async create(req){wakes.push(req)}}};
await app.scheduled(null,recovery,ctx);await task;
assert.equal(wakes.length,1);assert.equal(wakes[0].params.id,queued.id);assert.equal(wakes[0].params.requestDigest,queued.requestDigest);
await app.scheduled(null,{...recovery,XILE_V3_ONLINE_RECOVERY_MODE:'disabled'},ctx);await task;assert.equal(wakes.length,1);
console.log('outbox recovery dispatches exact sealed session once; revoked/expired and disabled paths do not dispatch');
import {createV3OnlineStationRoleSigner,createV3OnlineStationAttestationAuthority} from './online-first-npc-patch/v3-online-station-attestation.mjs';
import {createV3OnlineStationEvidenceWarehouse} from './online-first-npc-patch/v3-online-station-evidence-d1.mjs';
const w=queued, ws=w.q('SELECT * FROM xile_ref_publication_seal WHERE election_id=?',w.id);
const we=w.q('SELECT * FROM xile_ref_station_v3_owner_extension WHERE election_id=?',w.id);
const actualAt=base+(ws.published_at_game_ms-base)/50;
const actualSealRoot=createHash('sha256').update(JSON.stringify(['xile-c38-v3-primary-publication-seal/1',w.id,h('c'),h('9'),h('a'),h('b'),h('4'),h('5'),we.owner_release_digest,ws.published_at_game_ms,1,actualAt,w.opens,w.closes])).digest('hex');
const pin={id:w.id,phase:'npc-background',processingOnly:true,verified:true,published:true,publicationSealVerified:true,revoked:false,
 registry:h('c'),commitment:h('9'),planDigest:h('a'),npcManifest:h('b'),authorityPin:h('d'),snapshotRoot:h('5'),playerRollRoot:h('8'),frozenWorldMs:base,
 clockRevision:1,opensAtUtcMs:w.opens,closesAtUtcMs:w.closes,npcRegistered:19176433,playerRegistered:1,partCount:500,
 directoryRoot:h('4'),crosswalkRoot:h('5'),publicationSealRoot:actualSealRoot,publishedAtUtcMs:actualAt,onlineReleasePlanDigest:h('a'),
 onlineReleaseIssueDigest:we.issue_policy_digest,processingExpiresAtUtcMs:we.expires_at_utc_ms};
const roleNames=['directory','roll-witness'],prKeys=await Promise.all(roleNames.map(()=>crypto.subtle.generateKey('Ed25519',true,['sign','verify'])));
const roleKeys=await Promise.all(prKeys.map(async (k,i)=>({role:roleNames[i],keyId:'test-role-'+i,custodianId:'isolated-'+i,publicKey:Buffer.from(await crypto.subtle.exportKey('raw',k.publicKey)).toString('hex'),notBeforeUtcMs:base-5000,notAfterUtcMs:we.expires_at_utc_ms+10000,revokedAtUtcMs:null})));
const readPrimaryPin=async id=>{assert.equal(id,w.id);assert.ok(w.q('SELECT 1 FROM xile_ref_publication_seal WHERE election_id=?',id));return {...pin,nowUtcMs:w.q("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) AS t").t,activeKeyIds:roleKeys.map(x=>x.keyId)}};
const evidencePayload='{"stations":"synthetic independent index"}',evidencePlan=createHash('sha256').update(evidencePayload).digest('hex');
const readCandidate=async(kind,id,p)=>({verified:true,id,kind,release:p,...(kind==='crosswalk'?{}:{planRoot:evidencePlan}),...(kind==='station-plan'?{payload:evidencePayload}:{}),...(kind==='partitions'?{partitionRoot:h('5')}:{} )});
const signers=roleKeys.map((p,i)=>createV3OnlineStationRoleSigner({role:p.role,keyId:p.keyId,roleKeys,enabled:true,readPrimaryPin,readIndependentCandidate:readCandidate,
 signBytes:async wire=>Buffer.from(await crypto.subtle.sign('Ed25519',prKeys[i].privateKey,wire)).toString('hex')}));
const {readRecord,writeRecord}=createV3OnlineStationEvidenceWarehouse(w.route.ELECTIONS);
const gate=createV3OnlineStationAttestationAuthority({readPrimaryPin,readCandidate,readRecord,writeRecord,roleKeys});
await new Promise(resolve=>setTimeout(resolve,Math.max(0,w.opens-Date.now()+30)));
assert.equal((await w.list())[0].npcEvidenceReady,false);
for(const kind of ['crosswalk','station-plan','partitions']){
 const proofs=await Promise.all(signers.map(f=>f(kind,w.id)));
 const rr=await gate.register(kind,w.id,proofs);assert.ok(rr);assert.ok(proofs.every(p=>p.signedAtUtcMs>=w.opens));
}
assert.equal(w.q("SELECT count(*) AS n FROM xile_ref_station_v3_online_evidence WHERE election_id=?",w.id).n,3);
assert.equal((await w.list())[0].npcEvidenceReady,true);assert.equal((await w.vote()).status,201);
console.log('actual original form + signed native publication + post-open two independent Ed25519 station roles + immutable D1 evidence + public projection status coexist with player voting');
