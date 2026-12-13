import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Miniflare} from 'miniflare';
const mf=new Miniflare({modules:true,compatibilityDate:'2026-06-01',scriptPath:'stage/_worker.js',d1Databases:['XILE_DB','XILE_ELECTION_DB'],bindings:{XILE_OWNER_UID:'owner'}});
const origin='https://xile.example';
const hash=x=>createHash('sha256').update(x).digest('hex');
const tag=(id,token)=>hash(JSON.stringify(['civic-session-v1',id,hash(token)]));
const tick=(seconds)=>new Date(Date.now()+seconds*1000).toISOString();
const payload={title:'测试公投',options:['赞成','反对','弃权'],opensAt:tick(900),closesAt:tick(1200),requestId:randomUUID(),sessionTag:tag('owner','o')};
const call=async (path,token,body,o=origin)=>{
 const headers={};
 if(token)headers.Cookie='__Host-xile_session='+token;
 if(body){headers.Origin=o;headers['Content-Type']='application/json';}
 const r=await mf.dispatchFetch(origin+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
 const data=await r.json();return {status:r.status,data};
};
try{
 const users=await mf.getD1Database('XILE_DB'), election=await mf.getD1Database('XILE_ELECTION_DB');
 const run=(db,s)=>db.prepare(s).run();
 for(const s of ['CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,balance INTEGER)','CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)','CREATE TABLE shop_admins(uid TEXT PRIMARY KEY)','INSERT INTO shop_admins VALUES(\'admin\')'])await run(users,s);
 for(const [id,token] of [['owner','o'],['admin','a'],['member','m'],['owner','o2']]){
   await users.prepare('INSERT OR IGNORE INTO users VALUES(?,?,100)').bind(id,id).run();
   await users.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(hash(token),id,tick(3600)).run();
 }
 // Split only after complete top-level statements; keep trigger bodies intact.
 const sql=readFileSync('development_elections_server_schema.sql','utf8').split('\n').filter(x=>!x.startsWith('--')).join('\n');
 const matches=[...sql.matchAll(/^CREATE (?:TRIGGER[\s\S]*?^END;|[^;]+;)/gm)];
 assert.equal(matches.length,27);
 await election.batch(matches.map(m=>election.prepare(m[0])));
 const path='/api/elections/referendum';
 for(const [token,status] of [[null,401],['a',403],['m',403],['o2',409]])assert.equal((await call(path,token,payload)).status,status);
 assert.equal((await call(path,'o',payload,'https://elsewhere.example')).status,403);
 assert.equal((await call(path,'o')).status,405);
 for(const patch of [{options:['赞成',' 赞成']},{opensAt:tick(-1)},{closesAt:payload.opensAt},{kind:'election'}])assert.equal((await call(path,'o',{...payload,...patch})).status,400);
 for(const [tok,canPublish] of [['o',true],['a',false],['m',false],[null,false]])assert.equal((await call('/api/elections',tok)).data.canPublish,canPublish);
 const concurrent=await Promise.all([call(path,'o',payload),call(path,'o',payload),call(path,'o',{...payload,title:'不同内容'})]);
 assert.equal(concurrent.filter(x=>x.status===201).length,1,JSON.stringify(concurrent));assert.equal(concurrent.filter(x=>x.status===409).length,1);
 assert.equal((await call(path,'o',payload)).status,200);
 await run(users,"INSERT INTO users VALUES('late','late',100)");
 const res=(await call('/api/elections','m')).data.elections[0];
 assert.deepEqual([res.kind,res.title,res.stage,res.registered,res.cast,res.eligible],['referendum',payload.title,'upcoming',3,0,true]);
 assert(res.options.every(o=>o.votes===null));
 assert.equal((await election.prepare('SELECT count(*) n FROM civic_publications').first()).n,1);
 assert.equal((await election.prepare('SELECT count(*) n FROM civic_roll WHERE user_id=\'late\'').first()).n,0);
 assert.equal((await users.prepare('SELECT sum(balance) n FROM users').first()).n,400);
 // Inject a late failure in the isolated election DB to verify atomic rollback.
 await run(election,"CREATE TRIGGER force_test_failure BEFORE INSERT ON civic_publications BEGIN SELECT RAISE(ABORT,'fixture rollback'); END;");
 const failed={...payload,requestId:randomUUID()};
 assert.equal((await call(path,'o',failed)).status,503);
 for(const table of ['civic_elections','civic_options','civic_roll','civic_publications']){
  assert.equal((await election.prepare('SELECT count(*) n FROM '+table+' WHERE '+(table==='civic_elections'?'id':'election_id')+'=?').bind('ref-'+failed.requestId).first()).n,0);
 }
 console.log('PASS: real Workerd/D1, exact worker. Guest/member/admin blocked; owner-only, same origin and session; invalid data; concurrent publish/replay/conflict; frozen roster; no wallet changes; abort rolls back all four tables.');
}finally{await mf.dispose();}
