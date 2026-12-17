import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {fixtureBicycle,bicycleSku,locatedPickup,readPaidBicyclePickup} from './world63-bike-stock-isolated.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {guest} from './preview.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {hash} from './worker.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {cycleCanMount} from '../../site/city2d-two-wheel.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';

const origin='https://xn--fjqs1p.shop',api='/api/world/world63/society',price=257;
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const item={id:bicycleSku,quantity:1};
const get=(db,sql,...args)=>db.prepare(sql).get(...args);
const world=expand(region(simulate(0)),0,()=>{});
const stock={unitId:'fixture-bicycle-01',bayId:'fixture-ginkgo-bike-bay',x:7843350,y:8347489};

// Mount only the two catalog hooks plus rollback-to-409 mapping in a memory
// copy of the current official worker. The site checkout SQL, wallet/bank
// mutations, session authentication and order/backpack readers are unchanged.
async function integrate(){
 const mod=new URL('./world63-bike-stock-isolated.mjs',import.meta.url).href;
 const raw=read('site/_worker.js'),start=raw.indexOf('async function onRequestPost5'),end=raw.indexOf('// api/orders.js',start);
 assert.ok(start>0&&end>start);
 const once=(s,from,to)=>{
  assert.equal(s.split(from).length,2,'source seam missing/ambiguous: '+from);
  return s.replace(from,to)
 };
 let checkout=raw.slice(start,end);
 checkout=once(checkout,'  const lines = [];','  const bike=zone===\'residential\'&&combined.has(bicycleSku)?await bicycleOffer(env):null;\n  const runPurchase=async statements=>{try{return await db.batch(statements)}catch(e){if(bike&&rejection(e))return null;throw e}};\n  const conflict=()=>json({code:\'bicycle-stock-conflict\'},409);\n  const lines = [];');
 checkout=once(checkout,'CATALOG.find((entry) => entry.id === id)','id===bicycleSku?bike:CATALOG.find((entry) => entry.id === id)');
 checkout=once(checkout,'|| quantity > 20) return json({ error: \'购物车中有无法识别的商品或数量过多。\'','|| quantity > 20 || id===bicycleSku&&quantity!==1) return json({ error: \'购物车中有无法识别的商品或数量过多。\'');
 checkout=once(checkout,'const price=zonePrice(product,discounted,zone);','const price=id===bicycleSku?product.price:zonePrice(product,discounted,zone);');
 assert.equal(checkout.split('const results=await db.batch(statements);').length,3);
 checkout=checkout.replaceAll('const results=await db.batch(statements);','const results=await runPurchase(statements);\n    if(results===null)return conflict();');
 checkout=once(checkout,'const results = await db.batch(statements);','const results = await runPurchase(statements);\n  if(results===null)return conflict();');
 let source=raw.slice(0,start)+checkout+raw.slice(end);
 const list='return json({currency:\'联邦币\',startingBalance:STARTING_BALANCE';
 source=once(source,list,"const bike=zone==='residential'&&section!=='range'?await bicycleOffer(env,{listing:true}):null; if(bike)products.push(bike);\n "+list);
 const compiled='import {bicycleSku,bicycleOffer,rejection} from '+JSON.stringify(mod)+';\n'+source;
 return (await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'))).default;
}

function wrap(db){
 return {prepare(sql){
  const stmt=db.prepare(sql),bind=(...args)=>({
   first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args),
   step(){
    if(/\bRETURNING\b/i.test(sql)){const results=stmt.all(...args);return {results,meta:{changes:results.length}}}
    if(/^\s*SELECT\b/i.test(sql))return {results:stmt.all(...args)};
    return {results:[],meta:stmt.run(...args)}
   }
  });
  return {...bind(),bind};
 },batch(stmts){
  db.exec('BEGIN IMMEDIATE');
  try{const results=stmts.map(stmt=>stmt.step());db.exec('COMMIT');return results}
  catch(e){db.exec('ROLLBACK');throw e}
 }};
}
function insertStock(db,s){
 db.prepare('INSERT INTO world63_bike_fixture_stock VALUES(?,?,?,?)').run(s.unitId,s.bayId,s.x,s.y);
}
test('official checkout allocates exactly one in-stock bicycle; cross-session official backpack and same CID agree',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec('PRAGMA foreign_keys=ON');
 for(const s of ['schema','migrations/public-uid','migrations/youdan-bank','migrations/youdan-debit-checkout',
  'migrations/youdan-credit','migrations/federal-assembly','migrations/city2d-society','migrations/nutrition','migrations/practice-rounds'])
  db.exec(read('database/'+s+'.sql'));
 const XILE_DB=wrap(db);
 const clock={worldMs:1802479753842,motionMs:1802479753842,paused:true,rate:0,revision:1,protocol:'world63-dual-phase-v1'};
 const env={SOCIETY:'enabled',XILE_DB,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)},ASSETS:{fetch:()=>assert.fail('Unexpected asset fallback')}};
 const a=await guest(db,1000),b=await guest(db,1000);
 const a2={id:a.id,token:crypto.randomUUID()};
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(a2.token),a.id);
 for(const u of [a,b]){
  db.prepare('UPDATE users SET balance=1000 WHERE id=?').run(u.id);
  db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(u.id,JSON.stringify(newBlankPlayer()));
 }
 assert.equal((await initializePausedNationalWorld(env,clock)).ok,true);
 for(const u of [a,b]){
  const p={...newBlankPlayer(),cid:'fixture-character-'+u.id,generation:2};
  db.prepare("UPDATE society_entities SET body=?,revision=1 WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),u.id);
 }
 clock.paused=false;clock.rate=1.5;clock.revision++;
 const owner=world63OwnerEntry({}),store=await integrate();
 const req=(path,who,body)=>new Request(origin+path,{method:body?'POST':'GET',
  headers:{...who&&{Cookie:'__Host-xile_session='+who.token},Origin:origin,Host:new URL(origin).host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  ...body&&{body:JSON.stringify(body)}
 });
 const call=(path,who,body)=>(path.startsWith(api)?owner:store).fetch(req(path,who,body),env,{waitUntil(){}});
 const buying=(who,payment='wallet',requestId=crypto.randomUUID(),items=[item])=>
  call('/api/checkout',who,{items,payment,requestId,shownTotal:price,uid:a.id,cid:'untrusted',x:1,y:1});
 const body=async(p,status)=>{const res=await p;assert.equal(res.status,status,await res.clone().text());return res.json()};
 const offer=async()=>(await body(call('/api/store'),200)).products.find(p=>p.id===bicycleSku);
 const pickup=(who,query='')=>readPaidBicyclePickup(req(api+query,who),env,world);
 assert.equal(await offer(),undefined);await body(buying(a),400);
 env[fixtureBicycle]=true;
 assert.equal(await offer(),undefined);await body(buying(a),400);
 db.exec(read('development/society/WORLD63_BIKE_STOCK_ISOLATED.sql'));
 assert.equal(await offer(),undefined);await body(buying(a),400);
 db.prepare('INSERT INTO world63_bike_fixture_catalog VALUES(?,?)').run(bicycleSku,price);
 assert.equal(await offer(),undefined);await body(buying(a),409);
 assert.equal(get(db,'SELECT balance FROM users WHERE id=?',a.id).balance,1000);
 insertStock(db,stock);
 assert.throws(()=>insertStock(db,{...stock,unitId:'duplicate',bayId:'other'}),/UNIQUE/);
 assert.equal((await offer()).price,price);
 await body(buying(null),401);await body(buying(a,'wallet',undefined,[{...item,quantity:2}]),400);
 const id=crypto.randomUUID();
 const bought=await body(buying(a,'wallet',id),201);
 assert.equal(bought.order.total,price);
 assert.equal(await offer(),undefined);
 const replay=await body(buying(a2,'wallet',id),200);
 assert.equal(replay.duplicate,true);assert.equal(replay.order.id,bought.order.id);
 const dispute=await body(buying(b,'debit'),409);
 assert.equal(dispute.code,'bicycle-stock-conflict');
 assert.equal(get(db,'SELECT deposit FROM bank_accounts WHERE user_id=?',b.id).deposit,1000);
 assert.equal(get(db,'SELECT COUNT(*) n FROM bank_debit_purchases').n,0);
 assert.equal(get(db,'SELECT balance FROM users WHERE id=?',a.id).balance,1000-price);
 assert.equal(get(db,"SELECT COUNT(*) n FROM wallet_ledger WHERE kind='purchase'").n,1);
 assert.equal(get(db,'SELECT COUNT(*) n FROM orders').n,1);
 assert.equal(get(db,'SELECT COUNT(*) n FROM order_items').n,1);
 assert.equal(get(db,'SELECT unit_id FROM world63_bike_fixture_titles WHERE user_id=?',a.id).unit_id,stock.unitId);
 // New inventory does not let the same account buy a second title through another session.
 insertStock(db,{unitId:'fixture-bicycle-02',bayId:'fixture-ginkgo-bike-bay-2',x:stock.x+40,y:stock.y});
 assert.equal((await offer()).price,price);
 await body(buying(a2,'debit'),409);
 assert.equal(get(db,'SELECT deposit FROM bank_accounts WHERE user_id=?',a.id).deposit,1000);
 assert.equal(get(db,'SELECT COUNT(*) n FROM bank_debit_purchases').n,0);
 assert.equal(get(db,'SELECT COUNT(*) n FROM orders').n,1);
 const bag=api+'/official-backpack';
 assert.deepEqual((await body(call(bag,a2),200)).items.find(i=>i.id===bicycleSku),
  {id:bicycleSku,name:'标准自行车',quantity:1});
 assert.equal((await body(call(bag+'?uid='+a.id,b),200)).items.some(i=>i.id===bicycleSku),false);
 const mine=await pickup(a),again=await pickup(a2,'?cid=forged&uid='+b.id+'&x=0&y=0');
 assert.deepEqual(again,mine);assert.equal(mine.cid,'fixture-character-'+a.id);assert.equal(mine.generation,2);
 assert.equal(mine.pickup.unitId,stock.unitId);assert.equal(mine.pickup.bayId,stock.bayId);
 assert.equal(await pickup(b,'?uid='+a.id+'&cid='+mine.cid),null);
 assert.equal(await pickup(null),null);
 db.prepare('DELETE FROM sessions WHERE token_hash=?').run(await hash(a.token));
 assert.equal(await pickup(a),null);await body(call(bag,a),401);
 assert.deepEqual(await pickup(a2),mine);
 const tuple=get(db,"SELECT body FROM society_entities WHERE kind='people' AND entity_id=?",a.id);
 const changed={...JSON.parse(tuple.body),cid:'',generation:3};
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(changed),a.id);
 assert.equal(await pickup(a2),null,'an account receipt does not establish a missing CID');
 assert.equal(get(db,'SELECT COUNT(*) n FROM world63_bike_fixture_titles').n,1);
});

test('initial bike coordinates are a real, nearby-only walking approach, never arbitrary spawn',()=>{
 const bay=locatedPickup(stock,world);
 assert.deepEqual([bay.x,bay.y],[stock.x,stock.y]);
 assert.equal(locatedPickup({...stock,x:Infinity},world),null);
 assert.equal(locatedPickup({...stock,bayId:''},world),null);
 const bike={id:'bike',x:bay.x,y:bay.y,heading:0};
 const opts={walkable:(x,y)=>!blocker('street',x,y,world,true),clear:(_,p)=>clearDriveHull(world,[13,4],p.x,p.y,p.heading)};
 assert.equal(cycleCanMount(bike,bay.approach,opts),true);
 assert.equal(cycleCanMount(bike,{x:bay.x+150,y:bay.y},opts),false);
});
