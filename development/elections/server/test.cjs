// Offline only. No live bindings, tokens, staff profiles or player records.
'use strict';
const { Miniflare,convertV4MiniflareOptions }=require('miniflare');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const iso=ms=>new Date(ms).toISOString(), pause=ms=>new Promise(r=>setTimeout(r,Math.max(0,ms)));
const worker=path.resolve(process.argv[2],'_worker.js');
const contents=fs.readFileSync(worker,'utf8'), migration=fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'m40-offline-'));
const origin='https://local.invalid', url=origin+'/api/elections';
const report={worker:sha(contents),migration:sha(migration),scope:'Miniflare offline synthetic D1',passed:[]};
const tick=label=>{ report.passed.push(label); console.error('ok:',label); };
let mf, db, auth;
async function start(bound) {
  mf=new Miniflare(await convertV4MiniflareOptions({port:0,host:'127.0.0.1',resourcePersistencePath:dir,cf:false,workers:[{
    name:'election-validation',compatibilityDate:'2026-12-12',
    modulesRoot:path.dirname(worker),modules:[{type:'ESModule',path:worker,contents}],
    d1Databases:bound?['XILE_DB','XILE_ELECTION_DB']:['XILE_DB'],
    outboundService:()=>new Response('offline',{status:503})
  }]}));
  auth=await mf.getD1Database('XILE_DB');
  db=bound?await mf.getD1Database('XILE_ELECTION_DB'):null;
}
const tokens={'u1':crypto.randomUUID(),'u2':crypto.randomUUID(),'u3':crypto.randomUUID(),'x4':crypto.randomUUID(),'u5':crypto.randomUUID()};
async function call(user='',body,extra={},method=(body===undefined?'GET':'POST')) {
  const headers={origin,'content-type':'application/json; charset=utf-8',...user?{cookie:'__Host-xile_session='+tokens[user]}:{},...extra};
  if(headers.origin===null) delete headers.origin;
  const response=await mf.dispatchFetch(url,{method,headers,body:typeof body==='string'?body:JSON.stringify(body)});
  assert.match(response.headers.get('cache-control')||'',/no-store/);
  const text=await response.text();
  const data=JSON.parse(text);
  if(response.status>=400) assert.deepEqual(Object.keys(data),['error']);
  assert.ok(!/sqlite|D1_ERROR|user_id|fingerprint|stack trace/i.test(text));
  return {status:response.status,data};
}
async function setupAuth(){
  const authSQL=[
    'CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT UNIQUE, password_salt TEXT, password_hash TEXT, balance INTEGER, created_at TEXT)',
    'CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), expires_at TEXT, created_at TEXT)'
  ];
  for(const sql of authSQL) await auth.prepare(sql).run();
  const created=iso(Date.now());
  for(const [uid,key] of Object.entries(tokens)) {
    await auth.batch([
      auth.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').bind(uid,'local_'+uid,'none','none',100,created),
      auth.prepare('INSERT INTO sessions VALUES(?,?,?,?)').bind(sha(key),uid,iso(Date.now()+6e5),created)
    ]);
  }
}
async function migrate(){
  let raw='';
  for(const row of migration.split('\n')){
    if(!row.trim()||row.trim().startsWith('--'))continue;
    raw+=row+'\n';
    if(row.trim().endsWith(';') && (!raw.trim().startsWith('CREATE TRIGGER')||row.trim()==='END;')){
      try{ await db.prepare(raw).run(); }catch(e){console.error(raw);throw e;}
      raw='';
    }
  }
  assert.equal(raw.trim(),'');
}
const sql=(stmt,...args)=>db.prepare(stmt).bind(...args);
const stats=async()=>await db.prepare("SELECT (SELECT COUNT(*) FROM civic_receipts) AS receipts,(SELECT COUNT(*) FROM civic_ballots) AS ballots").first();
async function lifecycle() {
  await start(false); await setupAuth();
  const disabled=await call('u1');assert.equal(disabled.status,200);assert.equal(disabled.data.configured,false);assert.deepEqual(disabled.data.elections,[]);
  assert.equal((await call('u1',{})).status,503);
  tick('no binding => 200 empty list / POST 503; no automatic database changes');
  await mf.dispose(); await start(true);
  assert.equal((await call()).status,503); // bound, uninitialized must not mask failure
  await migrate(); await migrate();
  const empty=await call('u1');assert.equal(empty.status,200);assert.equal(empty.data.authenticated,true);assert.equal(empty.data.configured,true);assert.deepEqual(empty.data.elections,[]);
  assert.deepEqual(await stats(),{receipts:0,ballots:0});
  tick('isolated schema applies twice, missing schema fails closed, no production seeds');
  const open=Date.now()+1600,end=open+5500;
  const insert='INSERT INTO civic_elections(id,title,kind,opens_at,closes_at) VALUES(?,?,?,?,?)';
  const publish="INSERT INTO civic_publications(election_id) VALUES ('city')";
  await assert.rejects(sql(insert,'bad','无效','election','2026-02-30T00:00:00.000Z','2026-12-01T00:00:00.000Z').run());
  await assert.rejects(sql(insert,'bad','无效','election',iso(end),iso(open)).run());
  await assert.rejects(sql(insert,'bad','无效','election','2026-01-20T12:00:00+08:00',iso(end)).run());
  await sql(insert,'city','隔离校验场次','election',iso(open),iso(end)).run();
  await assert.rejects(db.prepare(publish).run());
  await db.batch([
    sql("INSERT INTO civic_options VALUES('city','A','甲',1)"),
    sql("INSERT INTO civic_options VALUES('city','B','乙',2)"),
    ...['u1','u2','u3','u5'].map(uid=>sql("INSERT INTO civic_roll VALUES('city',?)",uid))
  ]);
  assert.deepEqual((await call('u1')).data.elections,[]);
  await db.prepare(publish).run();
  for (const query of [
    "INSERT INTO civic_roll VALUES ('city','x4')",
    "UPDATE civic_elections SET title='变更'",
    "DELETE FROM civic_options WHERE id='B'",
    "INSERT OR REPLACE INTO civic_options VALUES ('city','A','乙',1)",
    "DELETE FROM civic_publications"
  ]) await assert.rejects(db.prepare(query).run());
  const guest=(await call()).data;assert.equal(guest.authenticated,false);assert.equal(guest.voterTag,null);assert.equal(guest.elections[0].eligible,false);
  const users={};for(const uid of Object.keys(tokens)) users[uid]=(await call(uid)).data;
  const current=users.u1.elections[0];
  assert.deepEqual(current,{id:'city',title:'隔离校验场次',kind:'election',stage:'upcoming',opensAt:iso(open),closesAt:iso(end),eligible:true,hasVoted:false,registered:4,cast:0,options:[{id:'A',label:'甲',votes:null},{id:'B',label:'乙',votes:null}]});
  assert.equal(users.x4.elections[0].eligible,false);
  const vote=(uid,id='A')=>({electionId:'city',optionId:id,requestId:crypto.randomUUID(),voterTag:users[uid].voterTag});
  const v=vote('u1');
  assert.equal((await call('u1',v)).status,409);
  assert.equal((await call('u1',v,{origin:null})).status,403);
  assert.equal((await call('u1',v,{origin:'https://foreign.invalid'})).status,403);
  assert.equal((await call('',v)).status,401);
  assert.equal((await call('u1',v,{'content-type':'text/plain'})).status,415);
  assert.equal((await call('u1',undefined,{},'DELETE')).status,405);
  assert.equal((await call('u2',v)).status,409);
  assert.equal((await call('u1',{...v,user_id:'u2'})).status,400);
  assert.equal((await call('u1','not-json')).status,400);
  assert.ok([400,413].includes((await call('u1','a'.repeat(1025))).status));
  assert.deepEqual(await stats(),{receipts:0,ballots:0});
  tick('strict UTC, roster and publication lock, future window, origin/session/identity/body checks');
  await pause(open-Date.now()+60);
  assert.equal((await call('u1')).data.elections[0].stage,'open');
  assert.equal((await call('x4',vote('x4'))).status,403);
  assert.equal((await call('u1',vote('u1','other'))).status,400);
  assert.equal((await call('u1',{...v,electionId:'unknown'})).status,404);
  const conflict=await Promise.all([call('u1',v),call('u1',v),call('u1',v)]);
  assert.deepEqual(conflict.map(x=>x.status).sort(),[200,200,201]);
  assert.equal(conflict.filter(x=>x.data.replayed===true).length,2);
  assert.equal((await call('u1',{...v,optionId:'B'})).status,409);
  assert.equal((await call('u1',vote('u1'))).status,409);
  const multi=await Promise.all([call('u2',vote('u2')),call('u2',vote('u2','B'))]);
  assert.deepEqual(multi.map(x=>x.status).sort(),[201,409]);
  const live=(await call('u1')).data.elections[0];
  assert.equal(live.hasVoted,true);assert.equal(live.cast,2);assert.equal(live.options.every(o=>o.votes===null),true);
  assert.equal((await call('u3')).data.elections[0].hasVoted,false);
  assert.equal((await call()).data.elections[0].hasVoted,false);
  assert.deepEqual(await stats(),{receipts:2,ballots:2});
  tick('open votes; replay race 201/200/200; conflicting race 201/409; no public choices or mid-poll totals per option');
  await db.prepare("CREATE TRIGGER forced_failure BEFORE INSERT ON civic_ballots BEGIN SELECT RAISE(ABORT,'fixture insert failed'); END;").run();
  const v3=vote('u3','B'); assert.equal((await call('u3',v3)).status,503);
  assert.deepEqual(await stats(),{receipts:2,ballots:2});
  await db.prepare("DROP TRIGGER forced_failure").run();
  assert.equal((await call('u3',v3)).status,201);
  assert.deepEqual(await stats(),{receipts:3,ballots:3});
  tick('injected second-write failure rolls back receipt and ballot; retry succeeds');
  await mf.dispose();await start(true);
  assert.deepEqual(await stats(),{receipts:3,ballots:3});
  assert.equal((await call('u3',v3)).status,200);
  tick('restart preserves election, authentication, receipts and replay protection');
  await pause(end-Date.now()+90);
  const final=(await call()).data.elections[0];assert.equal(final.stage,'closed');
  assert.equal(final.cast,3);assert.equal(final.options.reduce((n,o)=>n+o.votes,0),3);
  assert.equal((await call('u1',v)).status,200);assert.equal((await call('u5',vote('u5'))).status,409);
  for(const q of [
    'DELETE FROM civic_ballots', 'UPDATE civic_ballots SET option_id=\'B\'','DELETE FROM civic_receipts',
    "INSERT INTO civic_ballots VALUES('city',lower(hex(randomblob(16))),'A')",
    "INSERT INTO civic_receipts VALUES('city','u5',lower(hex(randomblob(32))))"
  ]) await assert.rejects(db.prepare(q).run());
  assert.deepEqual((await call()).data.elections[0],final);
  assert.deepEqual(await stats(),{receipts:3,ballots:3});
  assert.deepEqual(await auth.prepare("SELECT sum(balance) AS total,count(*) AS users FROM users").first(),{total:500,users:5});
  assert.equal(await auth.prepare("SELECT count(*) AS c FROM sqlite_master WHERE name LIKE 'civic_%'").first('c'),0);
  tick('closed totals reconcile; late ballot denied, exact replay accepted; database locks; XILE_DB unchanged');
  report.finishedAt=new Date().toISOString();console.log(JSON.stringify(report,null,2));
}
lifecycle().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(mf)await mf.dispose()});
