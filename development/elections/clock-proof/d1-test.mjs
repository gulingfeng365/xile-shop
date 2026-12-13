// Optional local D1 replay of the clock-sensitive database guards. No web
// API or real sessions are exposed. Never run this proof on a remote store.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {installShadow,stages} from './bridge.mjs';
import {readWorldClock,changeWorldRate} from './source/_world-clock.js';

const {Miniflare,convertV4MiniflareOptions}=createRequire(import.meta.url)('miniflare');
const mf=new Miniflare(await convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[{
  name:'offline-proof-clock',compatibilityDate:'2026-12-12',modules:true,
  script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Databases:['LOCAL_PROOF_ONLY'],outboundService:()=>new Response('offline',{status:503})
}]}));
try{
  const db=await mf.getD1Database('LOCAL_PROOF_ONLY');
  const sql=(stmt,...args)=>db.prepare(stmt).bind(...args);
  const seed=Date.parse('2032-02-29T15:58:00.000Z');
  await db.batch([
    db.prepare('CREATE TABLE step_input(real_ms INTEGER NOT NULL)'),
    sql('INSERT INTO step_input VALUES(?)',seed),
    db.prepare('CREATE VIEW xile_real_instant AS SELECT real_ms FROM step_input'),
    db.prepare('CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT)'),
    db.prepare("INSERT INTO sessions VALUES('fixture-owner','fixture-token','9999-01-01T00:00:00.000Z')")
  ]);
  const chunks=[];
  installShadow({exec:src=>chunks.push(src)});
  for(const chunk of chunks){
    let stmt='';
    for(const row of chunk.split('\n')){
      const line=row.trim();
      if(!line||line.startsWith('--'))continue;
      stmt+=line+'\n';
      if(!line.endsWith(';'))continue;
      if(stmt.startsWith('CREATE TRIGGER')&&line!=='END;'&&!/^CREATE TRIGGER .* BEGIN SELECT .*; END;$/.test(line))continue;
      await db.prepare(stmt).run();stmt='';
    }
    assert.equal(stmt,'');
  }
  const instant=()=>readWorldClock(db,{commit:true});
  assert.equal((await instant()).rate,50);
  const offset=n=>sql('UPDATE step_input SET real_ms=?',seed+n).run();
  const iso=n=>new Date(seed+n).toISOString();
  const name='offline-only';
  const config=[
    sql("INSERT INTO civic_elections VALUES(?,'本地复算','election',?,?)",name,iso(200000),iso(300000)),
    sql("INSERT INTO civic_options VALUES(?,'A','甲',1)",name),
    sql("INSERT INTO civic_options VALUES(?,'B','乙',2)",name),
    ...['v0','v1','v2'].map(a=>sql('INSERT INTO civic_roll VALUES(?,?)',name,a)),
    ...stages.slice(1).map((s,i)=>sql('INSERT INTO proof_deadline VALUES(?,?,?,?)',name,s,i+1,seed+(i+1)*50000)),
    sql("INSERT INTO proof_deadline SELECT ?,'notice',0,world_ms FROM proof_instant",name)
  ];
  await db.batch(config);
  assert.equal((await db.prepare('SELECT count(*) n FROM civic_publications').first()).n,1);
  await offset(2000);
  const prior=await instant();
  assert.equal(prior.worldMs,seed+100000);
  const cmd={rate:1,expectedRevision:1,requestId:randomUUID()};
  const apply=()=>changeWorldRate(db,{user:{id:'fixture-owner'},tokenHash:'fixture-token'},'fixture-owner',cmd);
  const transition=await apply();
  assert.equal(transition.rate,1);assert.equal(transition.worldMs,prior.worldMs);
  assert.equal((await apply()).replayed,true);
  console.log('PASS D1-1 · Disposable local D1 batch, 9-stage publication and actual G35 50→1 rate rebase, safe replay.');
  const cast=(user,option)=>sql('INSERT INTO civic_cast VALUES(?,?,?,?)',name,user,'e'.repeat(64),option).run();
  await offset(101999);
  assert.equal((await instant()).worldMs,seed+199999);
  await assert.rejects(cast('v0','A'));
  await offset(102000);
  assert.equal((await instant()).worldMs,seed+200000);
  const race=await Promise.allSettled([cast('v0','A'),cast('v0','B')]);
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
  await offset(201999);await cast('v1','B');
  await offset(202000);
  await assert.rejects(cast('v2','B'));
  const receipts=await db.prepare('SELECT count(*) n FROM civic_receipts').first();
  assert.equal(receipts.n,2);
  assert.equal((await db.prepare('SELECT count(*) n FROM civic_ballots').first()).n,2);
  console.log('PASS D1-2 · Exact before/open/close guards; competing choices by one synthetic actor yield one committed vote.');
  const observe=db.prepare(`INSERT INTO proof_crossing
    SELECT d.election_id,d.stage,w.world_ms,w.server_ms,w.revision FROM proof_deadline d
    CROSS JOIN xile_world_now w WHERE d.due_ms<=w.world_ms
      AND NOT EXISTS(SELECT 1 FROM proof_crossing e WHERE e.election_id=d.election_id AND e.stage=d.stage)
    ORDER BY d.ordinal RETURNING stage`);
  const concurrent=await Promise.all([observe.all(),observe.all()]);
  assert.deepEqual(concurrent.map(r=>r.results.length).sort(),[0,7]);
  await offset(0);assert.equal((await instant()).worldMs,seed+300000);
  await assert.rejects(cast('v2','B'));
  await offset(302000);assert.equal((await observe.all()).results.length,2);
  assert.equal((await observe.all()).results.length,0);
  assert.equal((await db.prepare('SELECT count(*) n FROM proof_crossing').first()).n,9);
  assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
  console.log('PASS D1-3 · Two concurrent checkpoint readers commit 7+0; backwards source cannot reopen. Final 2+0 replay yields exactly 9.');
}finally{await mf.dispose();}
