import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const H=s=>createHash('sha256').update(s).digest('hex');
const actor='isolated-presence-user',token='isolated-presence-session',url='https://xn--fjqs1p.shop/api/world/world63/society/presence',base=1700000000000;
function fixture({clocks=[base,base],race=false,secondCommit=false,missingFirm=false,pausedSecond=false,malformed=false}={}){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INT,frozen INT);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INT,version INT,world_ms INT,PRIMARY KEY(actor,request_id));
 CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INT,y INT,vehicle INT,seen INT);
 CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT);`);
 sql.prepare('INSERT INTO users VALUES(?,?)').run(actor,'isolated-test');
 sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(H(token),actor,'2099-01-01T00:00:00.000Z');
 sql.prepare('INSERT INTO bank_accounts VALUES(?,?,0)').run(actor,100);
 sql.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:base,lawRevision:0}));
 sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,base);
 const ins=sql.prepare('INSERT INTO society_entities VALUES(?,?,2,?)');
 for(let i=0;i<756;i++)if(!missingFirm||i!==755)ins.run('firms',String(i),JSON.stringify({city:Math.floor(i/12),sector:i%12}));
 ins.run('people',actor,JSON.stringify({cid:'isolated-presence-cid',generation:1,health:100,energy:100}));
 let calls=0,queries=[],commits=0;
 function commit(world){const v=sql.prepare('SELECT version FROM society_world').get().version+1;sql.exec('BEGIN IMMEDIATE');try{
  sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','independent-clock-head-'+v,'isolated-independent-world-processing',0,v,world);
  sql.prepare('UPDATE society_world SET version=?,body=?').run(v,JSON.stringify({format:2,now:world,lawRevision:0}));sql.exec('COMMIT');commits++;
 }catch(e){sql.exec('ROLLBACK');throw e}}
 const db={prepare(q){queries.push(q);const p=sql.prepare(q);
  const st=args=>({first:async()=>p.get(...args)??null,all:async()=>({results:p.all(...args)}),run:async()=>({meta:{changes:p.run(...args).changes}})});
  return {...st([]),bind:(...args)=>st(args)}}};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:db,WORLD_CLOCK:{async fetch(req){calls++;
   if(race&&calls===2)commit(base+1000);
   if(secondCommit&&calls===3)commit(base+2000);
   const t=clocks[Math.min(calls-1,clocks.length-1)],paused=pausedSecond&&calls===3;
   return Response.json({worldMs:malformed&&calls===3?'bad':t,rate:paused?0:50,paused,revision:calls});
 }}};
 const request=(cookie=token,origin='https://xn--fjqs1p.shop',body={room:'district-0-4:1',x:400,y:250})=>new Request(url,{method:'POST',headers:{cookie:'__Host-xile_session='+cookie,origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify(body)});
 const read=()=>({calls,commits,version:sql.prepare('SELECT version FROM society_world').get().version,rows:sql.prepare('SELECT * FROM society_presence').all().map(x=>({...x})),outfits:sql.prepare('SELECT detail FROM society_outfits').all().map(x=>JSON.parse(x.detail)),deposit:sql.prepare('SELECT deposit FROM bank_accounts').get().deposit,receipts:sql.prepare('SELECT count(*) n FROM society_receipts').get().n,queries:queries.map(q=>q.split('\n')[0].slice(0,100))});
 return {sql,env,request,read};
}
async function verifyPacked(original,candidate){
 const run=async(app,options,expectStatus,expectCalls,expectWrites,{cookie=token,origin='https://xn--fjqs1p.shop',body}={})=>{
  let f=fixture(options);try{let r=await app.fetch(f.request(cookie,origin,body),f.env);let data=await r.json();let x=f.read();console.log(JSON.stringify({status:r.status,body:data,calls:x.calls,commits:x.commits,rows:x.rows.length,queries:x.queries}));assert.equal(r.status,expectStatus);assert.equal(x.calls,expectCalls);assert.equal(x.rows.length,expectWrites);assert.equal(x.deposit,100);assert.equal(x.receipts,1+x.commits);if(expectWrites){assert.equal(x.rows[0].actor,actor);assert.equal(x.rows[0].room,'district-0-4:1');assert.equal(x.rows[0].x,400);assert.equal(x.outfits[0].onlineSince,options.race?base+1000:base)}return x;}finally{f.sql.close()}
 };
 await run(original,{clocks:[base,base,base+1000],race:true},503,2,0);
 await run(candidate,{clocks:[base,base,base+1000],race:true},200,3,1);
 await run(original,{clocks:[base,base]},200,2,1);
 await run(candidate,{clocks:[base,base]},200,2,1);
 await run(candidate,{clocks:[base,base,base+1000],race:true,secondCommit:true},503,3,0);
 await run(candidate,{clocks:[base,base,base+500],race:true},503,3,0);
 await run(candidate,{clocks:[base,base,base+1000],race:true,pausedSecond:true},200,3,0);
 await run(candidate,{clocks:[base,base,base+1000],race:true,malformed:true},503,3,0);
 await run(candidate,{missingFirm:true},503,1,0);
 await run(candidate,{},401,0,0,{cookie:'bad'});
 await run(candidate,{},403,0,0,{origin:'https://invalid.example'});
 await run(candidate,{},409,2,0,{body:{room:'invalid',x:400,y:250}});
 console.log('FULL EXACT R829 HTTP NATIVE SQLITE 12/12 PASS');
}

// Supply exact release bundle files obtained through the authorized read-only
// artifact interface (not a rebuild). No module or asset payload is committed.
// node --experimental-vm-modules tools/world63-presence-retry-r829.full-runtime.test.mjs /path/to/worker.js /path/to/pop-pilot-runtime.mjs
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {patchPresenceWriter} from './world63-presence-retry-r829.mjs';
const [mainPath,popPath]=process.argv.slice(2);
if(!mainPath||!popPath)throw Error('exact parent main and static module paths required');
const main=readFileSync(mainPath,'utf8'),pop=readFileSync(popPath,'utf8');
assert.equal(H(main),'cdff8c7fca2911eb3649af20a6c34879955958f945dee2f53181a18c3489eff0');
assert.equal(H(pop),'c5d0eb63efa8ae00e8451dd1acd2f9d1dba18ae4f23368fa9af2dbfb858084cd');
const candidate=patchPresenceWriter(main);assert.equal(H(candidate),'ec7fe308e00c0db24911633b22aa0a0959cfc5f6a8e494701301f26035d92d0a');
const p=new vm.SourceTextModule(pop,{identifier:'pop-pilot-runtime.mjs'});await p.link(()=>{throw Error('unexpected static dependency')});await p.evaluate();
async function app(source,tag){const mod=new vm.SourceTextModule(source,{identifier:tag,importModuleDynamically(spec){throw Error('unexpected lazy import: '+spec)}});await mod.link(async spec=>{if(spec==='./pop-pilot-runtime.mjs')return p;throw Error('unexpected static '+spec)});await mod.evaluate();return mod.namespace.default}
await verifyPacked(await app(main,'r829'),await app(candidate,'r829-candidate'));
