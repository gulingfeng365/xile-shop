// Run with Node 24: node tools/sport-catalog.mjs. No network or local database files.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {runInNewContext} from 'node:vm';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const forbidNetwork=()=>assert.fail('Unexpected external fetch in offline test');
globalThis.fetch=forbidNetwork;
const {default:worker}=await import('../site/_worker.js');
const window={};
runInNewContext(source('site/prop-data.js'),{window});
const products=structuredClone(window.XileRangeProps);
const sql=new DatabaseSync(':memory:');
sql.exec(source('database/schema.sql'));
sql.exec(source('database/migrations/practice-rounds.sql'));
// Only columns read by the wallet receipt, policy lookup and inventory queries.
// Leave unrelated features empty. No credit, debit or other D1 services are simulated.
sql.exec(`
  CREATE TABLE assembly_proposals(id TEXT, stage TEXT, enacted_at TEXT, ends_at TEXT);
  CREATE TABLE bank_credit_events(user_id TEXT, kind TEXT, event_key TEXT);
  CREATE TABLE bank_debit_purchases(user_id TEXT, order_id TEXT);
  CREATE TABLE currency_issuance(recipient TEXT, amount INTEGER, created_at TEXT);
  CREATE TABLE wallet_deductions(target_uid TEXT, amount INTEGER, reason TEXT, created_at TEXT);
  CREATE TABLE nutrition_consumption(user_id TEXT, product_id TEXT, quantity INTEGER);
  CREATE TABLE arena_home_lots(user_id TEXT, zone TEXT);
`);

// Use the Worker's own SQL. In particular, preserve changes() within a batch and
// finish each RETURNING statement before running the next one.
const changes=sql.prepare('SELECT changes() AS n');
const db={
  prepare(text){
    const statement=sql.prepare(text);
    function bind(...args){
      const all=()=>({results:statement.all(...args),meta:{changes:changes.get().n}});
      return {bind,all,run:all,first:()=>all().results[0]??null};
    }
    return bind();
  },
  batch(statements){
    sql.exec('BEGIN');
    try{
      const results=statements.map(s=>s.all());
      sql.exec('COMMIT');
      return results;
    }catch(error){
      sql.exec('ROLLBACK');
      throw error;
    }
  }
};
const origin='https://offline.invalid';
const env={XILE_DB:db,ASSETS:{fetch:forbidNetwork}};
function fixture(id,balance){
  const token=randomUUID(),hash=createHash('sha256').update(token).digest('hex');
  const now=Date.now(),created=new Date(now).toISOString();
  sql.prepare('INSERT INTO users(id,username,password_salt,password_hash,balance,created_at) VALUES (?,?,?,?,?,?)')
    .run(id,id,'unused','unused',balance,created);
  sql.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)')
    .run(hash,id,new Date(now+3600000).toISOString(),created);
  return '__Host-xile_session='+token;
}
const initial=20000;
const owner=fixture('test_owner',initial),other=fixture('test_other',1);
async function api(path,cookie,body,status=200,requestOrigin=origin){
  const req=new Request(origin+'/api/'+path,{
    method:body===undefined?'GET':'POST',
    headers:{Origin:requestOrigin,Cookie:cookie||'','Content-Type':'application/json'},
    body:JSON.stringify(body)
  });
  const response=await worker.fetch(req,env,{waitUntil(){}});
  const data=await response.json();
  const expected=Array.isArray(status)?status:[status];
  assert.ok(expected.includes(response.status),path+' returned '+response.status+' '+JSON.stringify(data));
  return data;
}
const checkout=(cookie,items,status=201,options={})=>
  api('checkout',cookie,{requestId:randomUUID(),payment:'wallet',items,...options},status);
const spend=(cookie,gearId,status=200,requestId=randomUUID())=>
  api('practice-rounds',cookie,{requestId,gearId},status);
const remaining=async cookie=>(await api('practice-rounds',cookie)).remaining;
const orders=cookie=>api('orders',cookie);
const token='game-practice-round';
const gear=products.filter(p=>p.id.startsWith('range-'));
const sample=gear[0].id,one={id:sample,quantity:1};
const walletSnapshot=()=>sql.prepare(`
  SELECT (SELECT SUM(balance) FROM users) AS funds,
         (SELECT COUNT(*) FROM orders) AS receipts,
         (SELECT COUNT(*) FROM order_items) AS lines,
         (SELECT COUNT(*) FROM wallet_ledger) AS payments,
         (SELECT COUNT(*) FROM practice_round_spend) AS consumed`).get();

try{
  assert.equal(products.length,20);
  assert.equal(gear.length,19);
  assert.equal(new Set(products.map(p=>p.id)).size,20);
  assert.ok(products.every(p=>p.section==='range'&&Number.isSafeInteger(p.price)&&p.price>0));
  assert.equal(products.find(p=>p.id===token)?.price,1);
  const expected=products.map(({id,name,price,desc})=>({id,name,price,originalPrice:price,description:desc}));
  const sorted=rows=>rows.slice().sort((a,b)=>a.id.localeCompare(b.id));
  for(const section of ['store?section=range','store?section=range&zone=arena']){
    assert.deepEqual(sorted((await api(section)).products),sorted(expected));
  }
  const ordinary=(await api('store')).products;
  assert.ok(!ordinary.some(p=>products.some(item=>item.id===p.id)));

  // Rejected transactions cannot create stock, reserves, or ledger entries.
  const before=walletSnapshot();
  await checkout(null,[one],401);
  await api('checkout',owner,{requestId:randomUUID(),items:[one]},403,'https://other.invalid');
  await checkout(owner,[one],403,{zone:'arena'});
  await checkout(other,[one],409);
  await checkout(owner,[one],400,{payment:'unknown'});
  await checkout(owner,[one],400,{requestId:'bad'});
  const badCarts=[[],[null],[one,{id:'nonexistent',quantity:1}],Array(21).fill(one),
    [{id:sample,quantity:20},one],...[0,-1,1.5,'1',21].map(quantity=>[{id:sample,quantity}])];
  for(const cart of badCarts)await checkout(owner,cart,400);
  assert.equal((await checkout(owner,[one],409,{shownTotal:0})).priceChanged,true);
  await api('practice-rounds',null,undefined,401);
  await spend(null,sample,401);
  await api('practice-rounds',owner,{gearId:sample,requestId:randomUUID()},403,'https://other.invalid');
  await spend(owner,token,400);
  await spend(owner,'range-unknown',400);
  await spend(owner,sample,400,'bad');
  assert.deepEqual(walletSnapshot(),before);

  // A second account holds one token but owns no gear.
  await checkout(other,[{id:token,quantity:1}]);
  let total=0;
  for(const {id,name,price} of gear){
    const item={id,quantity:1,price:0,subtotal:0};
    const options={requestId:randomUUID(),shownTotal:price};
    const receipt=await checkout(owner,[item],201,options);
    total+=price;
    assert.equal(receipt.order.total,price);
    assert.deepEqual(receipt.order.items,[{id,name,price,quantity:1,subtotal:price}]);
    assert.equal(receipt.user.balance,initial-total);
    const retry=await checkout(owner,[item],200,options);
    assert.equal(retry.duplicate,true);
    assert.equal(retry.order.id,receipt.order.id);
    assert.equal(retry.user.balance,initial-total);
    assert.equal((await spend(other,id,409)).code,'no_equipment_or_rounds');
    assert.equal((await spend(owner,id,409)).remaining,0);
  }
  assert.equal(await remaining(other),1);
  assert.equal(await remaining(owner),0);
  const bag=await orders(owner);
  assert.equal(bag.orders.length,gear.length);
  assert.equal(bag.ledger.length,gear.length);
  assert.equal(bag.ledger.reduce((n,l)=>n+l.amount,0),-total);
  assert.deepEqual(sorted(bag.inventory.map(({id,name,quantity})=>({id,name,quantity}))),
    sorted(gear.map(({id,name})=>({id,name,quantity:1}))));
  assert.deepEqual((await orders(other)).inventory.map(p=>p.id),[token]);

  // Exactly twenty credits. Duplicate lines are combined by the server.
  const buy=await checkout(owner,[{id:token,quantity:8},{id:token,quantity:12}]);
  assert.equal(buy.order.total,20);
  assert.equal(buy.order.items.length,1);
  assert.equal(await remaining(owner),20);
  for(const [i,{id}] of gear.entries()){
    const requestId=randomUUID();
    const first=await spend(owner,id,200,requestId);
    assert.deepEqual(first,{remaining:19-i,spent:1,replayed:false});
    const again=await spend(owner,id,200,requestId);
    assert.deepEqual(again,{...first,replayed:true});
    const conflict=await spend(owner,gear[(i+1)%gear.length].id,409,requestId);
    assert.equal(conflict.code,'request_conflict');
    assert.equal(await remaining(owner),19-i);
  }
  const last=(await orders(owner)).inventory.find(p=>p.id===token);
  assert.deepEqual([last.purchasedQuantity,last.consumedQuantity,last.quantity],[20,19,1]);
  const pair=await Promise.all([spend(owner,sample,[200,409]),spend(owner,gear.at(-1).id,[200,409])]);
  assert.equal(pair.filter(p=>p.spent===1).length,1);
  assert.equal(pair.filter(p=>p.code==='no_equipment_or_rounds').length,1);
  assert.equal(await remaining(owner),0);
  assert.equal(await remaining(other),1);
  const final=await orders(owner);
  assert.equal(final.user.balance,initial-total-20);
  assert.deepEqual(sorted(final.inventory),sorted(bag.inventory));
  assert.equal(walletSnapshot().consumed,20);
  assert.equal(sql.prepare('SELECT COUNT(DISTINCT gear_id) AS n FROM practice_round_spend').get().n,19);
  console.log(JSON.stringify({sqlite:'memory',gear:gear.length,gearCost:total,inventory:final.inventory.length,
    invalidCarts:badCarts.length,receiptRetries:gear.length,creditRetries:gear.length,
    purchasedCredits:20,consumedCredits:20,remainingCredits:0,otherAccountCredits:1}));
} finally {
  sql.close();
}
