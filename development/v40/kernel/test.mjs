import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {people,createWorld,act,settle} from './world.mjs';
import {snapshot} from './fixture.mjs';
import {anchor,commit,openFixture,verifyReplay} from './sqlite.mjs';
const DAY=86400000,REAL=DAY/50,player='fixture-cid';
const own=fileURLToPath(new URL('.',import.meta.url));
const script=['street','stockroom','collect','shop','deliver'].map((name,i)=>
  ({requestId:'counter:'+i,...(['collect','deliver'].includes(name)?{action:name}:{action:'move',to:name})}));
const id='483381b0-7ad3-45e5-a0a6-3cbf4a977512';
function setup(t){
  const f=openFixture();
  t.after(()=>f.close());
  return f;
}
test('G35 originals pinned; one tested snapshot for browser and backend',async t=>{
  const f=setup(t);
  for(const [file,sha] of [
    ['_world-clock.js','e12574e3b5eace2e057d188b9258e9078070c81e916976eda4e1cecaeefba126'],
    ['world-clock.sql','f92cf80d888bb2a3cd2c7cc0b1e15736f7abfe8de04c1a508a4603bcd602a775']]){
    assert.equal(createHash('sha256').update(readFileSync(join(own,'g35',file))).digest('hex'),sha);
  }
  const s=await f.clock();assert.deepEqual(snapshot,s);
  assert.deepEqual(JSON.parse(readFileSync(join(own,'fixture.json'),'utf8')),{snapshot,people});
  f.setReal(anchor+1000);
  assert.equal((await f.clock()).worldMs-anchor,50000);
  assert.throws(()=>createWorld({...snapshot,worldMs:anchor+1}),/clock_snapshot/);
});
test('Move, collect and deliver through the actual public ECS: no item loss en route',()=>{
  const w=createWorld(snapshot);
  let n=0;
  const doIt=(action,to)=>act(w,{actorCid:player,action,to,requestId:'go'+n++},snapshot);
  const move=to=>doIt('move',to);
  assert.throws(()=>move('stockroom'),/street/);
  assert.throws(()=>doIt('collect'),/stockroom/);
  move('street');move('shop');
  assert.throws(()=>doIt('deliver'),/nothing/);
  move('stockroom');doIt('collect');
  assert.throws(()=>doIt('collect'),/already/);
  assert.throws(()=>doIt('deliver'),/only_at_shop/);
  for(const place of ['home','school','bank','bus']){
    move('street');move(place);assert.equal(w.carry[player],1);
  }
  move('street');move('shop');doIt('deliver');
  assert.equal(w.deliveries[player],1);
  assert.deepEqual(w.stock,{stockroom:89,shop:1});assert.equal(w.carry[player],0);
  assert.throws(()=>act(w,{actorCid:'cid:NPC-150',action:'deliver',requestId:'bad'},snapshot),/player_required/);
});
test('Fixture input rejects identity, time and stock; repeated command cannot grant a second item',async t=>{
  const f=setup(t);
  for(const forged of [{actorCid:player},{worldMs:anchor},{uid:'test'},{stock:2},{amount:100}]){
    await assert.rejects(commit(f,[{...script[0],...forged}]),/bad_fixture_command/);
  }
  const a=await commit(f,script);
  const b=await commit(f,script);
  assert.equal(a.events.length,5);assert.equal(b.events.length,0);
  assert.deepEqual(a.acknowledgements,b.acknowledgements);
  await assert.rejects(commit(f,[{...script[0],to:'school'}]),/request_id_conflict/);
  assert.equal(verifyReplay(f).deliveries[player],1);
});
test('50× exact local midnight: no premature settlement, one effect, no backward replay',async t=>{
  const f=setup(t);await commit(f);
  f.setReal(anchor+REAL-1);const a=await commit(f);
  assert.equal(a.snapshot.worldMs,anchor+DAY-50);assert.equal(a.closed,0);
  f.setReal(anchor+REAL);const b=await commit(f);
  assert.equal(b.snapshot.worldMs,anchor+DAY);assert.equal(b.closed,1);
  assert.equal(b.view.deliveries['cid:NPC-150'],1);
  assert.deepEqual(b.events.map(e=>e.action),['move','collect','move','deliver','close_day']);
  assert.equal((await commit(f)).events.length,0);
  f.setReal(anchor);
  const c=await commit(f);
  assert.equal(c.snapshot.worldMs,b.snapshot.worldMs);assert.equal(c.closed,0);
  assert.equal(verifyReplay(f).events.length,5);
});
test('G35 owner change 50→1: authorized, continuous, expired input rejected by revision; exact 1 ms cutoff',async t=>{
  const f=setup(t);await commit(f);f.setReal(anchor+REAL-1);
  const before=await f.clock();
  assert.equal((await f.change(1,1,id,'unprivileged')).status,403);
  const at=await f.change(1,1,id);
  assert.equal(at.worldMs,before.worldMs);assert.equal(at.rate,1);
  assert.equal((await f.change(1,1,id)).replayed,true);
  assert.equal((await f.change(25,1,id.replace(/^4/,'5'))).conflict,'stale_revision');
  f.setReal(anchor+REAL+48);
  const almost=await commit(f);
  assert.equal(almost.snapshot.worldMs,anchor+DAY-1);assert.equal(almost.closed,0);
  f.setReal(anchor+REAL+49);assert.equal((await commit(f)).closed,1);
  assert.equal((await commit(f)).closed,0);assert.equal(verifyReplay(f).stock.shop,1);
});
test('Offline 75 days in bounded batches equals 75 daily settlements including every event',async t=>{
  const a=setup(t),b=setup(t);
  await commit(a,script);await commit(b,script);
  a.setReal(anchor+75*REAL);
  for(const expected of [43,11,0])assert.equal((await commit(a)).remaining,expected);
  for(let i=1;i<=75;i++){
    b.setReal(anchor+i*REAL);assert.equal((await commit(b)).closed,1);
  }
  const one=verifyReplay(a);
  assert.equal(one.events.length,380);assert.equal(one.stock.shop,76);
  assert.deepEqual(one,verifyReplay(b));
});
test('Backlog drained before new commands, no premature acceptance',async t=>{
  const f=setup(t);await commit(f);
  f.setReal(anchor+3*REAL);
  const a=await commit(f,script,2);assert.equal(a.remaining,1);
  assert.deepEqual(a.acknowledgements,[]);assert.equal(a.view.position[player],'home');
  const b=await commit(f,script,2);
  assert.equal(b.remaining,0);assert.equal(b.acknowledgements.length,5);
  assert.equal(verifyReplay(f).stock.shop,4);
});
test('365 game days, 7.3 days of synthetic real time: bounded catch-up; no phantom stock',async t=>{
  const f=setup(t);await commit(f);
  f.setReal(anchor+365*REAL);let n=0;
  do{n++;}while((await commit(f)).remaining>0);
  const w=verifyReplay(f);
  assert.equal(n,12);assert.equal(365*REAL/DAY,7.3);
  assert.equal(w.events.filter(e=>e.action==='close_day').length,365);
  assert.equal(w.events.filter(e=>e.action==='deliver').length,90);
  assert.equal(w.events.length,725);
  assert.deepEqual(w.stock,{stockroom:0,shop:90});
  assert.equal((await commit(f)).closed,0);
});
test('Two clerks sharing the same components compete deterministically for one remaining crate',async t=>{
  const f=setup(t),p={uid:'NPC-X',cid:'cid:NPC-X',name:'第二理货员',role:'clerk'};
  const w=createWorld(snapshot,[...people,p]);
  w.stock.stockroom=1;
  f.setReal(anchor+REAL);
  settle(w,await f.clock());
  assert.equal(w.stock.shop,1);assert.equal(w.stock.stockroom,0);
  assert.equal(w.deliveries['cid:NPC-150'],1);assert.equal(w.deliveries[p.cid],0);
});
test('Forced SQLite failure rolls back event, effect, cursor and floor together; retry succeeds',async t=>{
  const f=setup(t);await commit(f);f.setReal(anchor+REAL);
  f.db.exec(`CREATE TEMP TRIGGER fail_close BEFORE INSERT ON proof_event WHEN NEW.kind='close_day'
    BEGIN SELECT RAISE(ABORT,'simulated_io_failure'); END;`);
  await assert.rejects(commit(f),/simulated_io_failure/);
  assert.equal(f.db.prepare('SELECT count(*) n FROM proof_event').get().n,0);
  assert.equal(f.db.prepare('SELECT count(*) n FROM proof_batch').get().n,0);
  assert.equal(f.db.prepare('SELECT server_ms t FROM xile_world_floor').get().t,anchor);
  assert.equal(verifyReplay(f).stock.shop,0);
  f.db.exec('DROP TRIGGER fail_close');
  assert.equal((await commit(f)).closed,1);
  assert.equal(verifyReplay(f).stock.shop,1);
});
test('Disk-backed restart in a new Node process: pending carry retained, no duplicate inventory',async()=>{
  const d=mkdtempSync(join(own,'.proof-')),p=join(d,'run.db');
  try{
    const one=openFixture(p);try{await commit(one,script.slice(0,3));}finally{one.close();}
    const code=[
      "import {openFixture,commit,verifyReplay,anchor} from './sqlite.mjs';",
      "const f=openFixture(process.argv[1]);",
      "try {const pending=verifyReplay(f).carry['fixture-cid'];f.setReal(anchor+1728000);",
      "const a=await commit(f,"+JSON.stringify(script)+");",
      "console.log(JSON.stringify([pending,a.events.length,verifyReplay(f).stock.shop]));} finally {f.close();}"
    ].join('\n');
    const child=spawnSync(process.execPath,['--input-type=module','-e',code,p],{cwd:own,encoding:'utf8'});
    assert.equal(child.status,0,child.stderr);assert.deepEqual(JSON.parse(child.stdout),[1,7,2]);
    const three=openFixture(p);try{
      assert.equal((await commit(three,script)).events.length,0);
      assert.equal(verifyReplay(three).events.length,10);
    }finally{three.close();}
  }finally{
    unlinkSync(p);rmdirSync(d);
  }
});
test('Append-only receipts and replay detect inconsistent state or altered command log',async t=>{
  const f=setup(t);await commit(f,script);
  assert.throws(()=>f.db.exec("UPDATE proof_event SET body='{}'"),/append only/);
  assert.throws(()=>f.db.exec('DELETE FROM proof_event'),/append only/);
  f.db.exec("BEGIN;UPDATE proof_state SET projection=json_set(projection,'$.position.fixture-cid','home')");
  assert.throws(()=>verifyReplay(f),/projection_mismatch/);f.db.exec('ROLLBACK');
  f.db.exec("UPDATE proof_batch SET commands='[]'");
  assert.throws(()=>verifyReplay(f),/batch_mismatch/);
});
test('Static client package: no server helper; same public action stream as source ECS',async()=>{
  const client=await import('./world-client.mjs');
  assert.equal(client.settle,undefined);
  assert.deepEqual(client.people,people);
  const a=client.createWorld(snapshot),b=createWorld(snapshot);
  for(const cmd of script){
    const command={...cmd,actorCid:player};
    assert.deepEqual(client.act(a,command,snapshot),act(b,command,snapshot));
  }
  assert.deepEqual(a,b);
});
