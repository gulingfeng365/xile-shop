import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PRESIDENTIAL_PACKAGE,presidentialApprovalBytes,createPresidentialBallotService,createPresidentialBallotHttp} from './official-presidential-signed-ballot.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),hx=b=>Buffer.from(b).toString('hex');
const raw=new DatabaseSync(':memory:');
raw.exec('CREATE TABLE now(world_ms INT,server_ms INT);INSERT INTO now VALUES(1000,1000);CREATE VIEW xile_world_now AS SELECT * FROM now');
raw.exec('CREATE TABLE xile_npc_party_policy_pin(contest_id TEXT,kind TEXT,frozen_world_ms INT,roster_digest TEXT,ballot_digest TEXT,expires_utc_ms INT)');
raw.exec(readFileSync(new URL('official-presidential-signed-ballot.sql',import.meta.url),'utf8'));
const tables={prepare(sql){return {bind(...v){const p=raw.prepare(sql);return {first:async()=>p.get(...v),all:async()=>({success:true,results:p.all(...v)}),run:async()=>p.run(...v)};}};}};
const contestId='separate-president-fixture',ownerUid='owner-fixture',rosterDigest=sha('presidential-members');
const candidates=[{id:'candidate-1',label:'经审核候选一',partyId:'democratic-alliance',program:'建设社区交通'},
 {id:'candidate-independent',label:'独立候选',partyId:null,program:'保护公共文化'}];
const doc={format:PRESIDENTIAL_PACKAGE,contestId,ownerUid,frozenWorldMs:900,rosterDigest,opensAt:2000,closesAt:4000,choices:candidates};
for(const x of candidates)raw.prepare('INSERT INTO xile_presidential_candidate VALUES(?,?,?)').run(contestId,x.id,x.partyId);
const json=JSON.stringify(doc),packageDigest=sha(json);
raw.prepare('INSERT INTO xile_presidential_ballot_pin VALUES(?,?,?,?,?,?,?,?)').run(contestId,ownerUid,packageDigest,rosterDigest,900,2000,4000,8000);
assert.throws(()=>raw.prepare("INSERT INTO xile_presidential_candidate VALUES(?,'late',NULL)").run(contestId),/immutable/);
raw.prepare('INSERT INTO xile_npc_party_policy_pin VALUES(?,?,?,?,?,?)').run(contestId,'presidential',900,rosterDigest,packageDigest,8100);
assert.throws(()=>raw.prepare('INSERT INTO xile_npc_party_policy_pin VALUES(?,?,?,?,?,?)').run(contestId,'presidential',900,rosterDigest,sha('wrong'),8100),/unopened_presidential/);
const keys=[],signatures=[];
for(const role of ['owner','auditor']){
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),keyId='fixtures-'+role;
 keys.push({role,keyId,officialId:role==='owner'?ownerUid:'independent-auditor',publicKey:hx(await crypto.subtle.exportKey('raw',pair.publicKey)),notBeforeUtcMs:0,notAfterUtcMs:10000});
 signatures.push({keyId,signature:hx(await crypto.subtle.sign('Ed25519',pair.privateKey,presidentialApprovalBytes({contestId,packageDigest,ownerUid,keyId,role})))});
}
const cfg={db:tables,ownerUid,keys,readCurrentUtcMs:async()=>raw.prepare('SELECT server_ms t FROM now').get().t,
 readPrivatePackage:async()=>({json,signatures}),
 readPartyFacts:async(ids,t)=>ids.map(id=>({id,registered:0})),
 readVerifiedMember:async args=>args.session.eligible?{verified:true,contestId,rosterDigest,frozenWorldMs:900,voterTag:sha('synthetic-voter:'+args.session.eligible)}:null};
const service=createPresidentialBallotService(cfg);
assert.equal((await service.list()).contests[0].stage,'scheduled');
assert.equal((await service.readNpcPartyBasis(contestId,'presidential')).choices[1].kind,'presidential-candidate');
assert.equal((await service.list()).contests[0].choices[0].votes,null);
const forged=createPresidentialBallotService({...cfg,readPrivatePackage:async()=>({json,signatures:[signatures[0],{...signatures[1],signature:'a'.repeat(128)}]})});
assert.equal((await forged.list()).contests.length,0);
const origin='https://fiction.invalid',url=origin+'/api/world/presidential-election';
const route=createPresidentialBallotHttp({service,origin,currentSession:async r=>r.headers.get('x-voter')?{eligible:r.headers.get('x-voter')}:null});
const id='00000000-0000-4000-8000-000000000abc',body={contestId,candidateId:'candidate-independent',requestId:id};
const request=(data=body,voter='1',source=origin)=>new Request(url,{method:'POST',headers:{origin:source,'content-type':'application/json','x-voter':voter},body:JSON.stringify(data)});
assert.equal((await route(request(body,'1','https://else.invalid'))).status,403);
assert.equal((await route(request(body,''))).status,401);
assert.equal((await route(request())).status,409);
raw.exec('UPDATE now SET server_ms=2500');
assert.equal((await route(request())).status,201);
assert.equal((await route(request())).status,200);
assert.equal((await route(request({...body,candidateId:'candidate-1'}))).status,409);
assert.equal((await route(request({...body,candidateId:'not-a-signed-candidate'},'2'))).status,400);
assert.equal(raw.prepare('SELECT count(*) n FROM xile_presidential_anonymous_ballot').get().n,1);
assert.equal(raw.prepare('SELECT count(*) n FROM xile_presidential_receipt').get().n,1);
assert.equal((await service.list()).contests[0].choices[1].votes,null);
raw.exec('UPDATE now SET server_ms=4000');
assert.equal((await route(request(body,'2'))).status,409);
assert.equal((await service.list()).contests[0].choices[1].votes,1);
assert.throws(()=>raw.exec('DELETE FROM xile_presidential_anonymous_ballot'),/immutable/);
raw.prepare('INSERT INTO xile_presidential_ballot_revocation VALUES(?,?)').run(contestId,4001);
assert.equal((await service.list()).contests.length,0);
const page=readFileSync(new URL('../../../site/_worker.js',import.meta.url),'utf8');
const bridge=page.slice(page.indexOf('// BEGIN private presidential HTTP bridge'),page.indexOf('// END private presidential HTTP bridge'));
const handle=new Function('json','sameOrigin','currentUser',bridge+'\nreturn presidentialElectionHttp;')(
 (body,status)=>Response.json(body,{status}),r=>r.headers.get('Origin')===origin,
 async r=>r.headers.get('x-voter')?{user:{id:'fixture-player'}}:{});
let lastCall=null;
const apiEnv={XILE_PRESIDENTIAL_OPERATIONS:{snapshot:async()=>({ok:true,contests:[]}),
 castPlayer:async (...a)=>{lastCall=a;return {ok:true,replayed:false};}}};
assert.equal((await handle(request(body,'1','https://else.invalid'),apiEnv)).status,403);
assert.equal((await handle(request(body,''),apiEnv)).status,401);
assert.equal((await handle(request(),apiEnv)).status,201);
assert.deepEqual(lastCall,[contestId,{candidateId:body.candidateId,requestId:id},'fixture-player']);
console.log('Presidential candidate PASS: separate SQLite data, two actual Ed25519 signatures, anonymous receipt split, anti-replay, same origin, cutoff and revocation; no live contest.');
