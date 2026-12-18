import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63HomeBuild} from '../development/society/world63-home-build.mjs';
import {readOfficialInventory} from '../site/xile-owned-inventory.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';
import {wards} from '../site/city2d-atlas.js';
import {fixtureSku,fixtureFurnitureSql,fixtureOrigin,isolatedFurnitureWorker} from './isolated-furniture-purchase.mjs';

const source=readFileSync(new URL('../site/_worker.js',import.meta.url),'utf8');
const wrap=(text,addition='')=>import('data:text/javascript;base64,'+Buffer.from(text+'\n'+addition+
 '\nexport {onRequestPost5 as realCheckout};\n//# sourceURL=isolated-original-checkout.mjs\n').toString('base64'));
const skuBody=requestId=>({requestId,payment:'wallet',zone:'residential',shownTotal:fixtureSku.price,items:[{id:fixtureSku.id,quantity:1}]});
const ctor=await wrap(source,'CATALOG.push('+JSON.stringify(fixtureSku)+');');
const original=await wrap(source);

(national?test:test.skip)('original checkout issues one fixture lamp and scope-safe placement writes one durable overlay without a second debit',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 for(const file of ["federal-assembly","nutrition","youdan-credit","youdan-debit-checkout"])env.db.exec(readFileSync(new URL('../database/migrations/'+file+'.sql',import.meta.url),'utf8'));
 env.db.exec(fixtureFurnitureSql);
 // Normalize real node:sqlite D1-like metadata required by wallet checkout.
 // The society preview's default batch executes SQL but returns no results.
 const sql=env.db;
 const prepared=statement=>{
  const stmt=sql.prepare(statement);
  const make=args=>({bind:(...more)=>make(more),first:()=>stmt.get(...args),
   all:()=>({results:stmt.all(...args)})});
  return make([]);
 };
 env.XILE_DB={prepare:prepared,batch(statements){
  sql.exec('BEGIN IMMEDIATE');
  try{
   const out=statements.map(stmt=>({...stmt.all(),meta:{changes:sql.prepare('SELECT changes() n').get().n}}));
   sql.exec('COMMIT');return out
  }catch(error){sql.exec('ROLLBACK');throw error}
 }};
 const initial=shiftMs*120;let now=initial;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',FIXTURE_FURNITURE:'detached-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:now,motionMs:now-initial,
   revision:14,rate:1.5,paused:false})}});
 const [a,b]=await Promise.all([guest(env.db,1530),guest(env.db,530)]),state=create(initial);
 // The guest fixture's amount is bank deposits, not website wallet funds.
 // This initial funding is detached test data, never a production transfer.
 env.db.prepare('UPDATE users SET balance=300 WHERE id=?').run(a.id);
 const first=wards.findIndex(w=>w.city===0),other=wards.findIndex((w,i)=>w.city===0&&i!==first);
 for(const [account,unit] of [[a,first],[b,other]]){
  act(state,account.id,{type:'lease',unit});
  Object.assign(state.people[account.id],{cid:'fixture-role-'+account.id,generation:1})
 }
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,initial),...writeState(env.XILE_DB,state,2)]);
 const payment=who=>env.db.prepare('SELECT balance FROM users WHERE id=?').get(who.id).balance;
 const deposits=()=>env.db.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all();
 const allFurn=()=>env.db.prepare('SELECT * FROM fixture_furniture_purchase ORDER BY order_id').all();
 const paid=()=>env.db.prepare("SELECT * FROM wallet_ledger WHERE kind='purchase' ORDER BY id").all();
 const orderCount=()=>env.db.prepare('SELECT COUNT(*) AS n FROM orders').get().n;
 const make=(who,path,body)=>new Request(fixtureOrigin+path,{method:body?'POST':'GET',
  headers:{'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token,
   origin:fixtureOrigin,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const ok=async(res,status)=>{const body=await res.json();assert.equal(res.status,status,JSON.stringify(body));return body};
 const view=who=>world63HomeBuild(make(who,'/api/world/world63/home-build'),env).then(r=>ok(r,200));
 const checkout='/api/checkout',place='/__isolated/furniture/store';
 const app=isolatedFurnitureWorker(env,ctor.realCheckout);
 const prior=await view(a),priorB=await view(b),amount=payment(a),beforeBank=JSON.stringify(deposits());
 const sameId=crypto.randomUUID(),body=skuBody(sameId);
 const noSku=await original.realCheckout({request:make(a,checkout,body),env});
 assert.equal(noSku.status,400);assert.equal(orderCount(),0);assert.equal(payment(a),amount);
 const bought=await ok(await app(make(a,checkout,body)),201);
 assert.equal(bought.order.total,fixtureSku.price);
 const repeat=await ok(await app(make(a,checkout,body)),200);
 assert.equal(repeat.order.id,bought.order.id);assert.equal(repeat.duplicate,true);
 assert.equal(orderCount(),1);assert.equal(payment(a),amount-fixtureSku.price);
 assert.equal(paid().length,1);assert.equal(paid()[0].amount,-fixtureSku.price);
 assert.equal(paid()[0].reference_id,bought.order.id);
 assert.equal((await readOfficialInventory(env.XILE_DB,a.id)).find(q=>q.id===fixtureSku.id)?.quantity,1);
 assert.equal((await readOfficialInventory(env.XILE_DB,b.id)).some(q=>q.id===fixtureSku.id),false);
 const pack={order:bought.order.id,action:crypto.randomUUID(),unit:prior.unit,scope:prior.layoutScope,revision:prior.revision,x:530,y:370};
 await ok(await app(make(b,place,{...pack,unit:priorB.unit,scope:priorB.layoutScope})),409);
 await ok(await app(make(a,place,{...pack,unit:priorB.unit})),409);
 await ok(await app(make(a,place,{...pack,x:410,y:490})),400);
 assert.equal(allFurn()[0].placement,null);
 const placed=await ok(await app(make(a,place,pack)),201);
 assert.equal(placed.item.kind,'lamp');assert.equal(placed.item.stored,false);
 assert.deepEqual(JSON.parse(allFurn()[0].placement),placed.item);
 const reopened=isolatedFurnitureWorker(env,ctor.realCheckout);
 const replayed=await ok(await reopened(make(a,place,pack)),200);
 assert.deepEqual(replayed,{...placed,replay:true});
 await ok(await reopened(make(a,place,{...pack,action:crypto.randomUUID()})),409);
 assert.equal(allFurn().length,1);assert.equal(payment(a),amount-fixtureSku.price);assert.equal(paid().length,1);
 assert.equal(JSON.stringify(deposits()),beforeBank);
 assert.deepEqual(await view(a),prior,'the official editor does not admit or persist isolated overlays');
 // A lease/role change between authorization and checkout cannot leave a
 // successful wallet debit behind. The original batch and trial pin roll back.
 async function replace(personChange){
  const row=await readState(env.XILE_DB);personChange(row.state.people[a.id]);
  await env.XILE_DB.batch(writeState(env.XILE_DB,row.state,row.version+1,row.previous));
 }
 const raced=isolatedFurnitureWorker(env,async args=>{
  await replace(p=>{p.cid='fixture-successor';p.generation++});
  return ctor.realCheckout(args)
 });
 await ok(await raced(make(a,checkout,skuBody(crypto.randomUUID()))),409);
 assert.equal(orderCount(),1);assert.equal(payment(a),amount-fixtureSku.price);assert.equal(paid().length,1);
 const successor=await view(a);
 assert.notEqual(successor.layoutScope,prior.layoutScope);
 await ok(await app(make(a,place,{...pack,scope:successor.layoutScope,revision:successor.revision})),409);
 await ok(await app(make(a,checkout,body)),409);
 now=(state.people[a.id].lease.until)*shiftMs;
 await ok(await app(make(a,place,pack)),409);
 assert.equal(allFurn().length,1);assert.equal(paid().length,1);
});
