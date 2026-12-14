import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createOfficialNationalBallotHttp} from './official-national-ballot-http.mjs';
const h=x=>x.repeat(64),id='c38-ref-ballot-qa',origin='https://x.example', path=origin+'/api/governance/referendums/'+id+'/ballot';
const iso=t=>new Date(t).toISOString(),H=s=>createHash('sha256').update(s).digest('hex');
test('official HTTP uses the genuine private-receipt/anonymous-ballot transaction',async()=>{
 const a=new DatabaseSync(':memory:');
 a.exec('PRAGMA foreign_keys=ON');
 for(const f of ['legacy-civic-test.sql','schema.sql','certification-persistence.sql','referendum-publication-persistence.sql','npc-v2-snapshot-authority.sql','referendum-revocation-barrier.sql','official-c38-player-cast-guard.sql']){
  const src=f==='legacy-civic-test.sql' ? (process.env.XILE_LEGACY_ELECTION_SCHEMA??new URL('../../elections/server/schema.sql',import.meta.url)) :new URL('./'+f,import.meta.url);
  a.exec(readFileSync(src,'utf8'));
 }
 const q=(t,...b)=>a.prepare(t).run(...b);
 const utc=Date.now(),start=utc+1000,finish=utc+9000,world=1798200000000;
 const clock=()=>({source:'xile_world_now',rate:50,revision:1,worldMs:world+(Date.now()-utc)*50});
 const open=world+(start-utc)*50,end=world+(finish-utc)*50;
 q('INSERT INTO civic_elections VALUES(?,?,?,?,?)',id,'合成的正式路径测试','referendum',iso(start),iso(finish));
 q('INSERT INTO civic_options VALUES(?,?,?,?)',id,'yes','赞成',1);q('INSERT INTO civic_options VALUES(?,?,?,?)',id,'no','反对',2);
 q('INSERT INTO civic_roll VALUES(?,?)',id,'qa-person');
 q('INSERT INTO civic_publications(election_id) VALUES(?)',id);
 q('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,h('a'),'1',world,utc,
  open,end,h('b'),h('c'),h('d'),h('e'),1,20,25000000,JSON.stringify(Array.from({length:500},(_,i)=>({first:i*50000+1,count:50000,registered:i===0?20:0}))), 'private-qa');
 q('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,h('a'),'1',world+1);
 q('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)',id,'{}',h('f'),'cura','1'.repeat(128),'audit','2'.repeat(128));
 const db={prepare:t=>({bind:(...b)=>({first:async()=>a.prepare(t).get(...b)??null})}),withSession(){return this;}};
 let enabled=false;
 const handler=createOfficialNationalBallotHttp({origin,db,readSession:r=>r.headers.get('x-test-auth')==='1'?{user:{id:'qa-person'},tokenHash:h('1')}:null,
  readClock:clock,sha256:H,readReleaseState:()=>({scope:'official-c38-joint-release',status:enabled?'enabled':'disabled',confirmed:enabled,id,planDigest:h('a'),npcAuthorityDigest:h('f')})});
 const req=(body,approved=true,from=origin)=>new Request(path,{method:body?'POST':'GET',headers:{
  'x-test-auth':approved?'1':'0','content-type':'application/json',origin:from
 },body:body?JSON.stringify(body):undefined});
 assert.equal((await handler(req())).status,503);
 enabled=true;
 const listing=await (await handler(req())).json();assert.equal(listing.phase,'scheduled');assert.equal(listing.eligible,true);
 assert.equal((await (await handler(req(undefined,false))).json()).sessionTag,null);
 const post={requestId:'12345678-1111-4242-8111-123456789123',optionId:'yes',sessionTag:listing.sessionTag};
 assert.equal((await handler(req(post))).status,409);assert.equal((await handler(req(post,true,'https://other.example'))).status,403);
 await new Promise(settle=>setTimeout(settle,Math.max(0,start-Date.now()+20)));
 assert.equal((await handler(req(post))).status,201);
 assert.deepEqual(await (await handler(req(post))).json(),{ok:true,replayed:true});
 assert.equal((await handler(req({...post,optionId:'no'}))).status,409);
 assert.equal(a.prepare('SELECT count(*) AS n FROM civic_receipts').get().n,1);
 assert.equal(a.prepare('SELECT count(*) AS n FROM civic_ballots').get().n,1);
 assert.deepEqual(a.prepare("SELECT name FROM pragma_table_info('civic_ballots') ORDER BY cid").all().map(x=>x.name),['election_id','nonce','option_id']);
});
