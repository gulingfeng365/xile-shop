import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import {processWorld} from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {archiveWorldRelay,initializeIsolatedArchive} from './event-archive.mjs';
import {applyIsolatedMarketSignals,inspectIsolatedMarketCoverage} from './market-signal-consumer.mjs';

async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'freedom-market-consumer-')),path=join(dir,'state.sqlite'),opened=[];
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(dir,{recursive:true,force:true});});
 const open=()=>{const e=sandbox(path);opened.push(e);e.SOCIETY_WORLD_EVENTS='isolated';
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:5,rate:50,revision:7});return e;};
 const e=open(),{id}=await guest(e.db);
 await initializeIsolatedArchive(e);
 const buy=n=>({type:'shop',firm:6,price:18,request:'market-signal-purchase-'+n});
 return {e,id,open,buy};
}
const read=async e=>(await readState(e.XILE_DB)).state.marketEventSignalV1;
const cash=(e,id)=>e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;

test('consumes archived and hot actions in order, advances past job events, and does not disclose or post funds',async t=>{
 const {e,id,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 await processWorld(e,id,{type:'apply',firm:6,role:0,request:'market-signal-hire'});
 await archiveWorldRelay(e,2);
 await processWorld(e,id,buy(2));
 const before=cash(e,id);
 assert.deepEqual(await applyIsolatedMarketSignals(e,{limit:2}),{ok:true,processed:2,cursor:2});
 assert.equal((await read(e)).purchases,1);
 assert.deepEqual(await applyIsolatedMarketSignals(e),{ok:true,processed:1,cursor:3});
 assert.deepEqual(await read(e),{schema:1,cursor:3,purchases:2,amountMinor:36,bySector:{6:{purchases:2,amountMinor:36}}});
 assert.deepEqual(await applyIsolatedMarketSignals(e),{ok:true,processed:0,cursor:3});
 assert.equal(cash(e,id),before);
 assert.equal((await processWorld(e,id)).marketEventSignalV1,undefined);
});

test('two independent consumers and close/reopen count one purchase only once',async t=>{
 const {e,id,open,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 const b=open(),both=await Promise.all([applyIsolatedMarketSignals(e),applyIsolatedMarketSignals(b)]);
 assert.deepEqual(both.map(r=>r.processed).sort(),[0,1]);
 e.db.close();b.db.close();
 const warm=open();
 assert.equal((await applyIsolatedMarketSignals(warm)).processed,0);
 assert.equal((await read(warm)).purchases,1);
 assert.equal(cash(warm,id),1982);
});

test('failed summary commit does not move cursor and is safe to retry',async t=>{
 const {e,id,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 e.db.exec(`CREATE TEMP TRIGGER fail_market_after_receipt BEFORE INSERT ON society_world
   WHEN json_extract(NEW.body,'$.marketEventSignalV1.cursor')=1
   BEGIN SELECT RAISE(ABORT,'injected-market-save-failure'); END`);
 await assert.rejects(applyIsolatedMarketSignals(e),/injected-market-save-failure/);
 assert.equal(await read(e),undefined);
 assert.equal(e.db.prepare("SELECT count(*) n FROM society_receipts WHERE command='freedom-market-signal'").get().n,0);
 e.db.exec('DROP TRIGGER fail_market_after_receipt');
 assert.equal((await applyIsolatedMarketSignals(e)).cursor,1);
 assert.equal(cash(e,id),1982);
});

test('archive gaps, paused clock and production are rejected without consumer progress',async t=>{
 const {e,id,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 await archiveWorldRelay(e,1);
 e.db.prepare('DELETE FROM freedom_event_archive WHERE sequence=1').run(); // isolated loss fixture
 assert.equal((await applyIsolatedMarketSignals(e)).code,'event-gap');
 assert.equal((await applyIsolatedMarketSignals({...e,SOCIETY:'enabled'})).code,'isolation-required');
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:5,paused:true,rate:50,revision:7});
 assert.equal((await applyIsolatedMarketSignals(e)).code,'world-paused');
 assert.equal(await read(e),undefined);
});

test('inconsistent persisted totals cannot be extended or silently reset',async t=>{
 const {e,id,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 await applyIsolatedMarketSignals(e);
 await processWorld(e,id,buy(2));
 const original=(await read(e));
 const update=e.db.prepare("UPDATE society_world SET body=json_set(body,'$.marketEventSignalV1',json(?))");
 for(const broken of [null,{...original,amountMinor:999},{...original,purchases:2},
  {...original,bySector:{'06':original.bySector[6]}}]){
  update.run(JSON.stringify(broken));
  assert.equal((await applyIsolatedMarketSignals(e)).code,'market-cursor-invalid');
  assert.deepEqual(await read(e),broken);
 }
 update.run(JSON.stringify(original));
 assert.equal((await applyIsolatedMarketSignals(e)).cursor,2);
 assert.equal((await read(e)).amountMinor,36);
});

test('archived future events are not included in an earlier world snapshot',async t=>{
 const {e,id,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 await archiveWorldRelay(e,1);
 const update=e.db.prepare("UPDATE freedom_event_archive SET body=json_set(body,'$.worldMs',?) WHERE sequence=1");
 update.run(6);
 assert.equal((await applyIsolatedMarketSignals(e)).code,'event-time-invalid');
 assert.equal(await read(e),undefined);
 update.run(5);
 assert.equal((await applyIsolatedMarketSignals(e)).cursor,1);
});

test('MACRO coverage is read-only and only tracks the isolated captured prefix',async t=>{
 const {e,id,buy}=await setup(t);
 const report={schema:'xile-national-macro/1',worldRate:50,worldMs:5,periodKey:'1970-01',gdp:100};
 const inspect=()=>inspectIsolatedMarketCoverage(e,report);
 assert.equal((await inspect()).status,'unknown');
 await processWorld(e,id,buy(1));
 assert.equal((await inspect()).reason,'consumer-not-started');
 await applyIsolatedMarketSignals(e);
 await processWorld(e,id,buy(2));
 assert.equal((await inspect()).status,'pending');
 await archiveWorldRelay(e,2);
 await applyIsolatedMarketSignals(e);
 const before=e.db.prepare('SELECT * FROM society_world').get();
 const balance=cash(e,id);
 assert.deepEqual(await inspect(),{
  schema:'xile-market-coverage/1',scope:'isolated-relay-prefix',status:'caught-up',reason:null
 });
 assert.deepEqual(e.db.prepare('SELECT * FROM society_world').get(),before);
 assert.equal(cash(e,id),balance);
 assert.equal(report.gdp,100);
 assert.equal((await inspectIsolatedMarketCoverage(e,{...report,periodKey:'1969-12'})).reason,'snapshot-mismatch');
 assert.equal((await inspectIsolatedMarketCoverage({...e,SOCIETY:'enabled'},report)).reason,'isolation-required');
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:5,rate:0,paused:true,revision:8});
 assert.equal((await inspect()).reason,'world-paused');
});

test('MACRO coverage distinguishes relay purchase absence from unavailable data',async t=>{
 const {e,id}=await setup(t);
 await processWorld(e,id,{type:'apply',firm:6,role:0,request:'market-coverage-hire'});
 await applyIsolatedMarketSignals(e);
 const report={schema:'xile-national-macro/1',worldRate:50,worldMs:5,periodKey:'1970-01'};
 assert.equal((await inspectIsolatedMarketCoverage(e,report)).status,'no-purchases');
 let revision=6;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:5,rate:50,revision:++revision});
 assert.equal((await inspectIsolatedMarketCoverage(e,report)).reason,'clock-changed');
});
