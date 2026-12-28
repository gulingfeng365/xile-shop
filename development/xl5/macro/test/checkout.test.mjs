// Exercise the unchanged R849 handler with an ephemeral D1 surface. Use
// the actual CREATE TABLE definitions, prefixed only in this in-memory DB.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import worker from '../../../../site/_worker.js';
import {foods,oldFood,foodPrice,basket,compareBasket,basePrices} from '../src/basket.mjs';

const read=file=>readFileSync(new URL('../../../../'+file,import.meta.url),'utf8');
const ids='users sessions orders order_items wallet_ledger assembly_proposals bank_credit_events bank_debit_purchases'.split(' ');
const names=new RegExp('\\b('+ids.join('|')+')\\b','g');
const prefix=sql=>sql.replace(names,'xl5_macro_$1');
function setup(){
  const db=new DatabaseSync(':memory:');
  const ddl=['schema','migrations/federal-assembly','migrations/youdan-credit','migrations/youdan-debit-checkout']
    .map(name=>read('database/'+name+'.sql')).join('\n');
  for(const id of ids){
    const sql=ddl.match(new RegExp('CREATE TABLE IF NOT EXISTS '+id+'\\s*\\([\\s\\S]*?\\);','i'));
    assert.ok(sql,id);
    db.exec(prefix(sql[0]));
  }
  const token=randomUUID(),hash=createHash('sha256').update(token).digest('hex');
  db.exec("INSERT INTO xl5_macro_users VALUES('a','xl5_macro_test','x','x',1000,'2026')");
  db.prepare("INSERT INTO xl5_macro_sessions VALUES(?,'a','2999','2026')").run(hash);
  const env={XILE_DB:{
    prepare(sql){
      const stmt=db.prepare(prefix(sql));
      return {bind(...args){return {first:()=>stmt.get(...args),run:()=>{
        const results=stmt.all(...args);
        return {results,meta:db.prepare('select changes() as changes').get()};
      }}}};
    },
    batch(queries){
      db.exec('BEGIN');
      try{const out=queries.map(q=>q.run());db.exec('COMMIT');return out}
      catch(error){db.exec('ROLLBACK');throw error}
    }
  },ASSETS:{fetch(){throw Error('unexpected route')}}};
  const buy=async(ids,shownTotal,requestId=randomUUID())=>{
    const origin='https://xl5.invalid';
    const req=new Request(origin+'/api/checkout',{method:'POST',
      headers:{origin,'content-type':'application/json',cookie:'__Host-xile_session='+token},
      body:JSON.stringify({items:ids.map(id=>({id,quantity:1})),shownTotal,requestId})});
    const response=await worker.fetch(req,env,{waitUntil(){}});
    return {code:response.status,...await response.json()};
  };
  return {db,buy};
}
test('five product specs, R849 residential settlement, ledger and duplicate replay agree',async t=>{
  const {db,buy}=setup();t.after(()=>db.close());
  const shelf=JSON.parse(read('site/supermarket-data.js').replace(/^window.XileSupermarket = /,'').trim().slice(0,-1));
  const items=foods.map(q=>q.id),key=randomUUID();
  assert.deepEqual(foods.map(q=>q.baseCents),[349,636,2650,185,514]);
  assert.equal(foodPrice,4334);assert.equal(oldFood,10600);
  ['950毫升','六枚','5千克','600克','500克'].forEach((spec,i)=>{
    const q=shelf.find(q=>q.id===items[i]);
    assert.ok(q.desc.includes(spec));assert.equal(q.price*100,foods[i].legacyCents);
  });
  assert.equal((await buy(items,43.34)).code,409);
  const q=await buy(items,106,key);
  assert.equal(q.code,201);assert.equal(q.order.total,106);assert.equal(q.user.balance,894);
  assert.deepEqual(q.order.items.map(r=>r.subtotal),[18,13,59,7,9]);
  const replay=await buy(items,106,key);
  assert.equal(replay.duplicate,true);assert.equal(replay.order.id,q.order.id);
  assert.equal(db.prepare('SELECT sum(amount) AS paid FROM xl5_macro_wallet_ledger').get().paid,-106);
  assert.equal(db.prepare('SELECT count(*) AS n FROM xl5_macro_order_items').get().n,5);
  db.exec("INSERT INTO xl5_macro_assembly_proposals(id,stage,opened_at,closes_at,enacted_at,ends_at) VALUES('essentials-relief','enacted','2020','2021','2022','2999')");
  assert.equal((await buy(items,106)).order.total,106);
  assert.equal((await buy(['toilet-paper-rolls'],18)).order.total,18);
});
test('fixed quantity Poland sample does not double count energy or fabricate missing legacy prices',()=>{
  const p=compareBasket(basePrices);
  assert.equal(p.ratio,1);assert.equal(p.coverage,631);assert.equal(p.gameCents,p.polishCents);
  assert.equal(basket.find(i=>i.id==='goods').baseCents,1462);
  const old=compareBasket({food:oldFood,goods:2000});
  assert.equal(old.coverage,301);assert.equal(old.missing.length,4);
  assert.ok(old.lines[0].flag);assert.equal(compareBasket({}).ratio,null);
  assert.throws(()=>compareBasket({rent:-1}));
});
