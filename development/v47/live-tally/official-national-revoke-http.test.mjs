import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createOfficialNationalRevokeHttp} from './official-national-revoke-http.mjs';
const h=c=>c.repeat(64),id='c38-ref-revoke-qa',origin='https://x.example';
const path=origin+'/api/admin/governance/referendums/'+id+'/revoke';
const req=(headers={},args={})=>new Request(path,{method:'POST',headers:{origin,'x-xile-civic-session':h('d'),...headers},...args});
function fixture(){
 const raw=new DatabaseSync(':memory:');
 raw.exec('PRAGMA foreign_keys=ON');
 for(const file of ['schema.sql','certification-persistence.sql','referendum-publication-persistence.sql','npc-v2-snapshot-authority.sql','referendum-revocation-barrier.sql']){
  const url=new URL(file,import.meta.url);
  raw.exec(readFileSync(existsSync(url)?url:new URL('xile-release-control/'+file,import.meta.url),'utf8'));
 }
 const run=(s,...b)=>raw.prepare(s).run(...b);
 const parts=[{first:1,count:25000000,registered:1}],opensAt=5000000,closesAt=6000000;
 run('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,h('a'),'1',1,Date.now(),opensAt,closesAt,h('b'),h('c'),h('d'),h('e'),1,1,25000000,JSON.stringify(parts),'vault-qa');
 run('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,h('a'),'1',2);
 run('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)',id,'{}',h('f'),'curator','1'.repeat(128),'audit','2'.repeat(128));
 run('UPDATE xile_new_referendum SET closed_by_ms=end_ms WHERE id=?',id);
 const counts={registered:1,yes:1,no:0,blank:0,invalid:0,valid:1,cast:1,abstain:0};
 const receipts=['player','political-npc'].map((source,i)=>{
  const receipt={source,part:0,ballotRoot:h('e'),counts,electionId:id,registry:h('b'),commitment:h('c')};
  run('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)',source,source,'Ed25519',h(String(i)),0,100);
  run('INSERT INTO xile_new_referendum_progress VALUES(?,?,?,?,?,?,?,?,?,?)',id,source,0,h('d'),closesAt,1,1,0,0,0);
  run('INSERT INTO xile_ref_receipt_proof VALUES(?,?,?,?,?,?,?,?,?,?)',id,source,0,h('d'),h('c'),h('e'),JSON.stringify(receipt),source,'1'.repeat(128),1);
  return receipt;
 });
 const evidence={format:'xile-referendum-certified-count/1',id,rule:'xile-next-referendum-equal-v1',registry:h('b'),commitment:h('c'),opensAt,closesAt,closedAt:closesAt,playerRoll:1,playerRollRoot:h('d'),npcManifest:h('e'),politicalPopulation:25000000,npcParts:parts,receipts,player:counts,politicalNpc:counts,combined:{...counts,yes:2,registered:2,valid:2,cast:2},decision:'pass'};
 run('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)','certifier','certifier','Ed25519',h('3'),0,100);
 // Synthetic SQL provenance fixture; this test never claims signature verification.
 const certify=()=>run('INSERT INTO xile_ref_certificate VALUES(?,?,?,?,?,?,?)',id,h('2'),JSON.stringify(evidence),'certifier','2'.repeat(128),closesAt,2);
 const db={prepare:s=>({bind:(...b)=>({first:async()=>raw.prepare(s).get(...b)??null})}),withSession(s){assert.equal(s,'first-primary');return this;}};
 const state={scope:'official-c38-joint-release',status:'enabled',confirmed:true,id,planDigest:h('a'),npcAuthorityDigest:h('f')};
 const handler=createOfficialNationalRevokeHttp({origin,db,authenticateOwner:(r,action)=>action==='revoke'&&r.headers.get('x-xile-civic-session')===h('d')?{}:null,readReleaseState:()=>state});
 return {handler,state,certify,raw,markers:()=>raw.prepare('SELECT * FROM xile_ref_publication_revoked').all()};
}
test('owner withdrawal, retry, concurrent request, no erased proof, certificate barrier',async()=>{
 const {handler,certify,markers,raw}=fixture();
 const results=await Promise.all([handler(req()),handler(req())]);
 assert.deepEqual(results.map(r=>r.status),[200,200]);
 assert.deepEqual((await Promise.all(results.map(r=>r.json()))).map(x=>x.replayed).sort(),[false,true]);
 const first=markers();assert.equal(first.length,1);assert.ok(first[0].revoked_by_utc_ms>0);
 assert.deepEqual(await (await handler(req())).json(),{ok:true,revoked:true,replayed:true});
 assert.deepEqual(markers(),first);
 assert.equal(raw.prepare('SELECT count(*) AS n FROM xile_ref_receipt_proof').get().n,2);
 assert.throws(certify,/requires active seal/);
});
test('a prior certificate wins',async()=>{
 const {handler,certify,markers}=fixture();certify();
 assert.equal((await handler(req())).status,409);assert.equal(markers().length,0);
});
test('session, same origin, method, body and authority fencing',async()=>{
 const {handler,state,markers}=fixture();
 for(const [request,code] of [[req({origin:'https://other.example'}),403],[req({'x-xile-civic-session':h('1')}),403],[req({}, {method:'GET'}),405],[req({},{body:'{}'}),400],[new Request(path+'?confirmed=1'),404]])
  assert.equal((await handler(request)).status,code);
 for(const [field,value] of [['id','c38-ref-other'],['confirmed',false],['planDigest',h('2')],['npcAuthorityDigest',h('3')]]){
  const prior=state[field];state[field]=value;assert.equal((await handler(req())).status,503);state[field]=prior;
 }
 assert.equal(markers().length,0);
});
