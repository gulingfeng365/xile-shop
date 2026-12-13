'use strict';
// Independent local harness. No API creds and no network to public sites.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const root=path.resolve(__dirname,'../..'),old=path.resolve(process.env.QA_OLD||root+'/m39/stage'),sqlRoot=path.resolve(process.env.QA_SQL||root+'/m39/git-baseline/database');
const oldhash='c25bd208620198661495c8ff5ea6b4e7cdced87b16c235dfeab17ead4f21efdf';
const origin='https://election-qa.invalid',tokens={},uids={};
for(const who of ['a','b','c','expired']){
 tokens[who]=crypto.randomUUID();uids[who]='qa-only-'+who+'-'+crypto.randomUUID();
}
const now=(shift=0)=>new Date(Date.now()+shift).toISOString();
const split=sql=>JSON.parse(execFileSync('python3',['-c',`
import json,sys,sqlite3
s='';q=[]
for c in sys.stdin.read():
 s+=c
 if c==';' and sqlite3.complete_statement(s):q.append(s.strip());s=''
assert not any(x.strip() and not x.strip().startswith('--') for x in s.splitlines()),s
print(json.dumps(q))
`],{input:sql,encoding:'utf8'}));
async function start(stage,persist,bound=stage!==old){
 const worker=path.join(stage,'_worker.js'),contents=fs.readFileSync(worker,'utf8');
 if(stage===old)assert.equal(sha(contents),oldhash,'M39 baseline mismatch');
 const options={cf:false,port:0,host:'127.0.0.1',workers:[{
 name:'test-elect',compatibilityDate:'2026-12-12',modulesRoot:stage,modules:[{type:'ESModule',path:worker,contents}],d1Databases:bound?['XILE_DB','XILE_ELECTION_DB']:['XILE_DB'],bindings:{XILE_OWNER_UID:uids.c},
 outboundService:()=>new Response('No outbound connections',{status:503}),
 serviceBindings:{ASSETS:request=>{
  const uri=new URL(request.url).pathname;
  const f=path.resolve(stage,'.'+(uri.endsWith('/')?uri+'index.html':path.extname(uri)?uri:uri+'.html'));
  if(!f.startsWith(stage+'/')||f.endsWith('_worker.js')||!fs.existsSync(f)||!fs.statSync(f).isFile())return new Response('not found',{status:404});
  const type={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream';
  return new Response(fs.readFileSync(f),{headers:{'content-type':type+';charset=utf-8','cache-control':'no-store'}});
 }} }]};
 const mf=new Miniflare({...await convertV4MiniflareOptions(options),resourcePersistencePath:path.resolve(persist)});
 try{
 const db=await mf.getD1Database('XILE_DB');
 const dispatch=(url,config={})=>{assert.equal(new URL(url).origin,origin);return mf.dispatchFetch(url,config)};
 const api=async (name,who,body,from=origin)=>{
  const r=await dispatch(origin+'/api/'+name,{method:body==null?'GET':'POST',headers:{'content-type':'application/json',origin:from,...(who?{cookie:'__Host-xile_session='+tokens[who]}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  assert.match(r.headers.get('content-type')||'',/application\/json/,'JSON expected: '+name+' '+r.status);
  assert.match(r.headers.get('cache-control')||'',/no-store/);
  return {code:r.status,data:await r.json()};
 };
 const ev=bound?await mf.getD1Database('XILE_ELECTION_DB'):null;
 const migrate=async (f,d=db)=>{
  const sql=fs.readFileSync(f,'utf8'),stmts=split(sql);
  await d.batch(stmts.map(s=>d.prepare(s)));return sha(sql);
 };
 const rows=async sql=>(await db.prepare(sql).all()).results;
 const tables=async()=> (await rows("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name")).map(t=>t.name);
 const snapshot=async (names)=>{
  const list=names||await tables(),hashes={};
  for(const name of list){
   assert.match(name,/^[a-zA-Z0-9_]+$/);
   const tableRows=(await rows('SELECT * FROM "' +name+ '"')).map(x=>JSON.stringify(x)).sort();
   hashes[name]=sha(JSON.stringify(tableRows));
  }
  return hashes;
 };
 async function init(){
  const migrations={'schema.sql':await migrate(sqlRoot+'/schema.sql')};
  for(const file of fs.readdirSync(sqlRoot+'/migrations').filter(a=>a.endsWith('.sql')).sort())migrations[file]=await migrate(sqlRoot+'/migrations/'+file);
  const q=(s,...p)=>db.prepare('INSERT INTO '+s).bind(...p);
  const batch=[],time=now(-600000);
  for(const [name,id] of Object.entries(uids)){
   batch.push(q('users VALUES(?,?,?,?,?,?)',id,'offline-'+name,'salt-fixture','hash-fixture',100,time),q('sessions VALUES(?,?,?,?)',sha(tokens[name]),id,now(name==='expired'?-30000:3600000),time));
   batch.push(q('telecom_profiles VALUES(?,?,?)',id,time,time));
  }
  batch.push(q('orders VALUES(?,?,?,?,?)','ord-1',uids.a,crypto.randomUUID(),5,time),
             q('order_items VALUES(?,?,?,?,?,?,?)','line-1','ord-1','tea','冰茶',5,1,5),
             q('bank_accounts VALUES(?,?,?,?,?)',uids.a,20,'mock-account-flag',0,time),
             q('shop_admins VALUES(?)',uids.b),q('shop_mail VALUES(?,?,?,?,?,?)','mail-a',uids.a,uids.c,'private-mail','test-only',time),
             q('wallet_ledger VALUES(?,?,?,?,?,?,?)','tx-1',uids.b,100,'welcome','signup','synthetic credit',time),
             q('assembly_ballots VALUES(?,?,?,?)','archive-bulletin',uids.a,'yes',now()));
  await db.batch(batch);
  return migrations;
 }
 return {db,ev,init,api,dispatch,snapshot,migrate,tables,rows,close:()=>mf.dispose()};
 }catch(e){await mf.dispose();throw e}
}
module.exports={start,root,old,origin,sha,oldhash,now,tokens,uids};
