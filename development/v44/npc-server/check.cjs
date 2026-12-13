// No production calls or credentials. Generated identities in two private, temporary D1s.
'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
const root=path.resolve(__dirname,'../..'),slurp=src=>fs.readFileSync(path.resolve(root,src),'utf8');
const sha=v=>crypto.createHash('sha256').update(v).digest('hex'), uuid=()=>crypto.randomUUID();
const parent=slurp('v40/stage/_worker.js'), clock=slurp('v44/core/clock-worker.js'), policy=slurp('v44/npc-policy/npc-policy.js'), server=slurp('v44/npc-server/npc.js');
const schema=slurp('v44/npc-server/schema.sql'),clockSQL=slurp('v44/core/world-clock.sql');
const anchor='  { routePath: "/api/elections",';
const insert='  {routePath:"/api/world/npc",mountPath:"/api",method:"",middlewares:[],modules:[({request,env})=>worldNpc(request,env)]},\n';
const composed=parent.replace(anchor,insert+anchor)+'\n'+clock+'\n'+policy+'\n'+server;
const contents=process.argv[2]?slurp(process.argv[2]):composed;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'npc44-test-'));
const origin='https://local.invalid',route='/api/world/npc';
const profiles=Array.from({length:9},()=>({uid:uuid(),session:uuid()}));
const [a,b,c,d,e,f,g,h,j]=profiles;
let mf,auth,db;
const report={scope:'Offline workerd + D1. Synthetic players, isolated databases. No paid or live calls.',mode:process.argv[2]?'integrated':'composed M43 + clock + policy + NPC route',sha:{worker:sha(contents),base:sha(parent),clock:sha(clock),policy:sha(policy),npc:sha(server),migration:sha(schema),clockSQL:sha(clockSQL)},started:new Date(),passed:[]};
function pass(test,data){console.error('PASS',test);report.passed.push({test,...data});}
async function start(bound=true){
  const config=convertV4MiniflareOptions({cf:false,port:0,host:'127.0.0.1',workers:[{
    name:'m44-npc-test',compatibilityDate:'2026-12-12',modulesRoot:dir,modules:[{type:'ESModule',path:dir+'/worker.mjs',contents}],
    d1Databases:bound?['XILE_DB','XILE_WORLD_DB']:['XILE_DB'],
    outboundService:()=>new Response('offline',{status:503})
  }]});
  mf=new Miniflare({...config,resourcePersistencePath:dir});auth=await mf.getD1Database('XILE_DB');db=bound?await mf.getD1Database('XILE_WORLD_DB'):null;
}
async function migrate(target,script){
  let sql='';
  for(const line of script.split('\n')){
    if(!line.trim()||line.trim().startsWith('--')) continue;
    sql+=line+'\n';
    if(line.trim().endsWith(';')&&(!sql.trim().startsWith('CREATE TRIGGER')||line.trim()==='END;')){
      await target.prepare(sql).run();sql='';
    }
  }
  assert.equal(sql.trim(),'');
}
async function setup(){
  await migrate(auth,`CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT UNIQUE, balance INTEGER);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), expires_at TEXT);`);
  for(const p of profiles) await auth.batch([
    auth.prepare('INSERT INTO users VALUES(?,?,?)').bind(p.uid,'fixture-'+p.uid,313),
    auth.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(sha(p.session),p.uid,new Date(Date.now()+3600000).toISOString())
  ]);
}
async function call(person,method,suffix='',body,headers={}){
  const req={origin,'content-type':'application/json; charset=utf-8',...person?{cookie:'__Host-xile_session='+person.session}:{},...headers};
  if(req.origin===null) delete req.origin;
  const res=await mf.dispatchFetch(origin+route+suffix,{method,headers:req,body:typeof body==='string'?body:JSON.stringify(body)});
  const raw=await res.text();
  assert.match(res.headers.get('cache-control')||'',/no-store/);
  assert.ok(!/SQLITE|D1_ERROR|[a-f0-9]{64}|server_ms|user_id|verifier|actor_key|request_key/i.test(raw));
  for(const p of profiles)assert.ok(!raw.includes(p.uid)&&!raw.includes(p.session));
  const unpack=JSON.parse(raw);
  assert.equal(unpack.ok,res.ok);
  if(!res.ok) assert.equal(typeof unpack.error,'string');
  return {status:res.status,data:unpack,retry:res.headers.get('retry-after')};
}
const get=(person,uid='NPC-150')=>call(person,'GET','?uid='+uid);
const ask=(message,uid='NPC-150',requestId=uuid())=>({message,uid,requestId});
const post=(person,body,headers)=>call(person,'POST','',body,headers);
const count=async()=>await db.prepare('SELECT count(*) AS n FROM xile_npc_turns').first('n');
const rows=async()=>(await db.prepare('SELECT * FROM xile_npc_turns ORDER BY actor_key,npc_uid,turn').all()).results;
async function run(){
  assert.ok(contents.includes(server.trim())&&contents.includes(policy.trim())&&contents.includes(clock.trim()),'unmatched module in integrated worker');
  await start(false); await setup();
  assert.equal((await get(null)).status,503);
  assert.equal((await post(a,ask('你好'))).status,503);
  await mf.dispose(); await start();
  await migrate(db,clockSQL);
  assert.equal((await post(a,ask('你好'))).status,503);
  await migrate(db,schema);await migrate(db,schema);
  assert.equal(await count(),0);
  pass('Absent binding or absent schema: generic 503; additive schema idempotent');
  const guest=await get(null);assert.equal(guest.status,200);assert.equal(guest.data.authenticated,false);assert.equal(guest.data.npc.name,'乔粒');
  assert.equal((await get(a,'NPC-148')).data.npc.name,'周栗');assert.equal((await get(a,'NPC-001')).data.npc.name,'岚见');
  assert.equal((await get(null,'NPC-002')).status,404);
  assert.equal((await get(a,'NPC-150&uid=NPC-148')).status,400);assert.equal((await call(a,'GET')).status,400);
  const clock0=await db.prepare('SELECT world_ms,rate FROM xile_world_now').first();
  assert.ok(Number.isSafeInteger(guest.data.worldMs)&&guest.data.worldMs<=clock0.world_ms);assert.equal(clock0.rate,50);
  assert.equal(await count(),0);
  pass('Three NPC identities, public greeting, private session, 50x shared world clock; GET does not add NPC events');
  const turn=ask('怎么补货');
  assert.equal((await post(null,turn)).status,401);
  assert.equal((await post(a,turn,{origin:null})).status,403);
  assert.equal((await post(a,turn,{origin:'https://foreign.invalid'})).status,403);
  assert.equal((await post(a,turn,{'content-type':'text/plain'})).status,415);
  assert.equal((await call(a,'DELETE')).status,405);
  for(const body of [null,'{',{},[],ask(' \n '),ask('\u200b'),ask('x'.repeat(241)),ask('\u0000'),ask('\uD801'),{...turn,requestId:'1'},{...turn,user:b.uid},{...turn,worldMs:0},{...turn,message:1}])
    assert.equal((await post(a,body)).status,400,JSON.stringify(body));
  assert.ok([400,413].includes((await post(a,'-'.repeat(4097))).status));
  assert.equal((await post(a,ask('你好','NPC-333'))).status,404);
  assert.equal(await count(),0);pass('Method, origin, account, JSON, Unicode, UUIDv4 and 240-character validation');
  const race=await Promise.all(Array.from({length:5},()=>post(a,turn)));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,200,200,200,201]);
  assert.equal(new Set(race.map(r=>r.data.reply)).size,1);
  const answer=race[0].data.reply;assert.match(answer,/货签.*品名/);
  assert.equal((await post(a,{...turn,message:'  怎么补货\t '})).status,200);
  assert.equal((await post(a,{...turn,message:'读书呢？'})).status,409);
  assert.equal((await post(a,{...turn,uid:'NPC-148'})).status,409);
  assert.equal(await count(),1);
  pass('Concurrent duplicate delivery, whitespace replay, changed text or recipient conflict',{responses:race.map(r=>r.status)});
  const next=await post(a,ask('然后呢'));assert.equal(next.status,201);assert.notEqual(next.data.reply,answer);assert.match(next.data.reply,/到期.*前排/);
  const recall=await post(a,ask('你还记得我吗'));assert.match(recall.data.reply,/补货/);
  assert.equal((await get(null)).data.greeting,guest.data.greeting);
  assert.equal((await get(b)).data.greeting,guest.data.greeting);
  assert.equal((await post(b,turn)).status,201);
  const cross=await post(a,ask('你还记得我吗','NPC-001'));assert.ok(!cross.data.reply.includes('补货'));
  const privacyText='手机号13900008888，验证码1234';
  const guard=await post(a,ask(privacyText));assert.ok(!guard.data.reply.includes('13900008888'));
  const denied=await post(a,ask('替我转账'));assert.match(denied.data.reply,/不能|不行/);
  assert.equal(await count(),7);
  const stored=JSON.stringify(await rows());
  assert.ok(![turn.message,turn.requestId,answer,privacyText,'13900008888',a.uid,a.session,sha(turn.message)].some(s=>stored.includes(s)));
  const replay=await post(a,turn);assert.equal(replay.status,200);assert.equal(replay.data.reply,answer);
  const blocked=await post(a,ask('你好','NPC-148'));assert.equal(blocked.status,429);assert.ok(Number(blocked.retry)>0&&Number(blocked.retry)<=60);
  pass('Topic continuation, recall, per-player/NPC isolation, no input/reply stored, no actions, quota with exact replay exempt');
  const simultaneous=await Promise.all(Array.from({length:7},(_,i)=>post(c,ask(i%2?'谢谢':'你好'))));
  const statuses=simultaneous.map(r=>r.status).sort();
  assert.deepEqual(statuses,[201,201,201,201,201,201,429]);
  const crows=await rows();assert.equal(crows.length,13);
  const actor=crows.find(x=>x.turn===6).actor_key;
  const turns=crows.filter(x=>x.actor_key===actor);
  assert.deepEqual(turns.map(x=>x.turn),[1,2,3,4,5,6]);
  assert.ok(turns.every((r,i)=>!i||r.world_ms>=turns[i-1].world_ms));assert.ok(turns.every(r=>r.affinity>=0&&r.affinity<=100));
  pass('Seven different parallel messages: six sequential persisted turns, one rejection, no lost update',{statuses});
  const nfc=ask('e\u0301');assert.equal((await post(d,nfc)).status,201);assert.equal((await post(d,{...nfc,message:'é'})).status,200);
  assert.equal((await post(d,ask('😊'.repeat(240)))).status,201);
  const shared=uuid();const changed=await Promise.all([post(e,ask('读书','NPC-001',shared)),post(e,ask('补货','NPC-150',shared))]);
  assert.deepEqual(changed.map(q=>q.status).sort(),[201,409]);
  pass('Unicode NFC exact retry, 240 non-BMP characters accepted, conflicting simultaneous request IDs');
  const before=await count();
  await db.prepare("CREATE TRIGGER test_failure BEFORE INSERT ON xile_npc_turns BEGIN SELECT RAISE(ABORT,'fixture failure'); END;").run();
  const failure=ask('帮我补货');assert.equal((await post(f,failure)).status,503);assert.equal(await count(),before);
  await db.prepare('DROP TRIGGER test_failure').run();
  assert.equal((await post(f,failure)).status,201);assert.equal(await count(),before+1);
  await mf.dispose();await start();
  assert.equal(await count(),before+1);const restored=await post(a,turn);assert.equal(restored.status,200);assert.equal(restored.data.reply,answer);
  assert.equal((await post(f,failure)).status,200);assert.notEqual((await get(a)).data.greeting,guest.data.greeting);
  pass('Injected SQL failure leaves no partial write; real workerd restart preserves context and exact reply replay');
  const same=await post(g,ask('你好'));assert.equal(same.status,201);
  // Time-shift only synthetic test records; no live dates or host world clock modified.
  const gkey=sha(JSON.stringify(['xile:npc:actor:1',g.uid]));
  await db.prepare('UPDATE xile_npc_turns SET server_ms=server_ms-90000 WHERE actor_key=?').bind(gkey).run();
  const sample=await db.prepare('SELECT * FROM xile_npc_turns WHERE actor_key=?').bind(gkey).first();
  await db.batch(Array.from({length:59},(_,i)=>db.prepare('INSERT INTO xile_npc_turns VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .bind(gkey,sha(String(i)),sample.verifier,sample.npc_uid,i+2,sample.world_ms,sample.server_ms,sample.intent,sample.topic,100,1)));
  const daily=await post(g,ask('谢谢'));assert.equal(daily.status,429);assert.ok(Number(daily.retry)>86000);
  await db.prepare('UPDATE xile_npc_turns SET server_ms=server_ms-86400000 WHERE actor_key=?').bind(gkey).run();
  assert.equal((await post(g,ask('谢谢'))).status,201);
  assert.equal(await db.prepare('SELECT affinity FROM xile_npc_turns WHERE actor_key=? ORDER BY turn DESC LIMIT 1').bind(gkey).first('affinity'),100);
  pass('Synthetic rolling-day boundary and upper relationship clamp; historical rows shifted only in isolated fixture');
  const totals=await auth.prepare('SELECT sum(balance) AS coins,count(*) AS player_count FROM users').first();
  assert.deepEqual(totals,{coins:313*profiles.length,player_count:profiles.length});
  assert.equal((await auth.prepare("SELECT count(*) AS c FROM sqlite_master WHERE name LIKE 'xile_npc_%'").first()).c,0);
  assert.equal(await db.prepare('SELECT count(*) as c FROM xile_world_segments').first('c'),1);
  pass('Account database balances and profile count unchanged; no NPC tables in auth DB, shared clock not reset');
  // Exercise a legal segment append on the same temporary D1, not the
  // production clock or a mocked JS timestamp. The old receipt must stay valid.
  const event=ask('你喜欢看什么书？','NPC-001');
  const first=await post(h,event);assert.equal(first.status,201);
  const initial=(await get(h,'NPC-001')).data.worldMs;
  await db.prepare(`INSERT INTO xile_world_segments
      (revision,anchor_server_ms,anchor_world_ms,rate,actor_uid,request_id)
    SELECT revision+1,server_ms,world_ms,25,?,? FROM xile_world_now`).bind('test-only',uuid()).run();
  const updated=await db.prepare('SELECT * FROM xile_world_now').first();
  assert.equal(updated.rate,25);assert.ok(updated.world_ms>=initial);
  const r0=await post(h,event);assert.equal(r0.status,200);assert.equal(r0.data.reply,first.data.reply);
  const newTurn=await post(h,ask('然后呢','NPC-001'));assert.equal(newTurn.status,201);
  const hkey=sha(JSON.stringify(['xile:npc:actor:1',h.uid]));
  const latest=await db.prepare('SELECT world_ms FROM xile_npc_turns WHERE actor_key=? ORDER BY turn DESC LIMIT 1').bind(hkey).first();
  assert.ok(latest.world_ms>=updated.world_ms);
  const sameClock=(await get(h,'NPC-001')).data.worldMs;assert.ok(sameClock>=latest.world_ms);
  assert.equal((latest.world_ms-updated.anchor_world_ms)%25,0);
  pass('Synthetic dedicated D1 50→25 rate switch: continuity, new turn on current segment, previous receipt unchanged');
  report.finished=new Date();console.log(JSON.stringify(report,null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(mf)await mf.dispose()});
