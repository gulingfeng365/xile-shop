import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {archiveWorldRelay,initializeIsolatedArchive} from './event-archive.mjs';
import {applyIsolatedMarketSignals,applyIsolatedResaleSignals,inspectIsolatedMarketCoverage,inspectIsolatedResaleCoverage} from './market-signal-consumer.mjs';

test('actual resales cross hot and cold phases without changing retail or paying anyone twice',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:paused?0:50,paused,revision:7});
 const seller=await guest(env.db),buyer=await guest(env.db);
 const api='http://127.0.0.1/api/world/society',report={schema:'xile-national-macro/1',worldRate:50,worldMs:3600000,periodKey:'1970-01'};
 const call=(who,data)=>worker.fetch(new Request(api,{
  ...(data?{method:'POST',body:JSON.stringify(data)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await call(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const real=async()=> (await readState(env.XILE_DB)).state;
 const quote=(await ok(seller)).firms[6].price;
 const actual=(type,request,p)=>({type,request,...p});
 const stock=async tag=>ok(seller,actual('shop','stock-'+tag,{firm:6,price:quote}));
 const list=async(tag,price)=>(await ok(seller,actual('sell','list-'+tag,{item:6,price}))).offers.find(x=>x.mine).id;
 const sell=async (tag,sale,price)=>ok(buyer,actual('purchase','buy-'+tag,{sale,price}));

 await stock('first');
 await applyIsolatedMarketSignals(env); // existing retail checkpoint is already warm
 const warm=(await real()).marketEventSignalV1;
 const first=await list('first',125);
 assert.equal((await inspectIsolatedResaleCoverage(env,report)).reason,'consumer-not-started');
 assert.equal((await call(buyer,actual('purchase','bad-resale-quote',{sale:first,price:124}))).status,409);
 await sell('first',first,125);
 assert.equal((await sell('first',first,125)).replay,true);
 assert.equal((await initializeIsolatedArchive(env)).ok,true);
 assert.equal((await archiveWorldRelay(env,2)).ok,true);
 await stock('second');
 const second=await list('second',82);
 await sell('second',second,82);
 const expected=[(await ok(seller)).account.deposit,(await ok(buyer)).account.deposit];
 assert.deepEqual(expected,[2000-quote*2+207,2000-207]);
 assert.deepEqual((await real()).marketEventSignalV1,warm);

 env.db.exec("CREATE TEMP TRIGGER fail_resale_signal BEFORE INSERT ON society_world WHEN json_extract(NEW.body,'$.marketResaleSignalV1.cursor')>0 BEGIN SELECT RAISE(ABORT,'test-failed-resale-aggregation'); END");
 await assert.rejects(applyIsolatedResaleSignals(env),/test-failed-resale-aggregation/);
 assert.equal((await real()).marketResaleSignalV1,undefined);
 env.db.exec('DROP TRIGGER fail_resale_signal');
 assert.equal((await applyIsolatedResaleSignals(env,{limit:2})).cursor,2);
 assert.equal((await inspectIsolatedResaleCoverage(env,report)).status,'pending');
 assert.equal((await real()).marketResaleSignalV1.amountMinor,125);
 await Promise.all([applyIsolatedMarketSignals(env),applyIsolatedResaleSignals(env)]);
 const s=await real();
 assert.deepEqual(s.marketResaleSignalV1,{schema:1,cursor:4,purchases:2,amountMinor:207,bySector:{6:{purchases:2,amountMinor:207}}});
 assert.deepEqual(s.marketEventSignalV1,{schema:1,cursor:4,purchases:2,amountMinor:quote*2,bySector:{6:{purchases:2,amountMinor:quote*2}}});
 assert.equal((await inspectIsolatedMarketCoverage(env,report)).status,'caught-up');
 assert.equal((await inspectIsolatedResaleCoverage(env,report)).status,'caught-up');
 assert.equal((await applyIsolatedResaleSignals(env)).processed,0);
 assert.deepEqual([(await ok(seller)).account.deposit,(await ok(buyer)).account.deposit],expected);
 assert.equal((await ok(buyer)).marketResaleSignalV1,undefined);
 paused=true;
 assert.equal((await applyIsolatedResaleSignals(env)).code,'world-paused');
 assert.equal((await applyIsolatedResaleSignals({...env,SOCIETY:'enabled'})).code,'isolation-required');
});
