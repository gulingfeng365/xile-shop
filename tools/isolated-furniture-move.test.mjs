import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';
import {wards} from '../site/city2d-atlas.js';
import {catalog} from '../site/city2d-build-model.js';
import {fixtureSku,fixtureFurnitureSql,fixtureOrigin,isolatedFurnitureWorker,fixtureRoomFurnishings} from './isolated-furniture-purchase.mjs';

const workerSource=readFileSync(new URL('../site/_worker.js',import.meta.url),'utf8');
const fixtureSource=workerSource+'\nCATALOG.push('+JSON.stringify(fixtureSku)+
 ');\nexport {onRequestPost5 as checkout};\n//# sourceURL=isolated-original-move-checkout.mjs\n';
const {checkout}=await import('data:text/javascript;base64,'+Buffer.from(fixtureSource).toString('base64'));

(national?test:test.skip)('one genuinely bought lamp moves to an actually paid next lease, with exactly one current placement',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const sql=env.db;
 for(const file of ['federal-assembly','nutrition','youdan-credit','youdan-debit-checkout'])
  sql.exec(readFileSync(new URL('../database/migrations/'+file+'.sql',import.meta.url),'utf8'));
 sql.exec(fixtureFurnitureSql);
 env.XILE_DB={
  prepare(statement){
   const stmt=sql.prepare(statement);
   const make=args=>({bind:(...more)=>make(more),first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})});
   return make([])
  },
  batch(statements){
   sql.exec('BEGIN IMMEDIATE');
   try{const out=statements.map(stmt=>({...stmt.all(),meta:{changes:sql.prepare('SELECT changes() n').get().n}}));
    sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}
  }
 };
 const initial=shiftMs*120;let now=initial;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  FIXTURE_FURNITURE:'detached-v1',WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',
   worldMs:now,motionMs:now-initial,revision:17,rate:1.5,paused:false})}});
 const [a,b]=await Promise.all([guest(sql,1530),guest(sql,530)]),state=create(initial);
 for(const account of [a,b])state.people[account.id]={...newBlankPlayer(),cid:'move-fixture-role-'+account.id,generation:1};
 // Existing detached wallet funding; no user or production funding action.
 sql.prepare('UPDATE users SET balance=300 WHERE id=?').run(a.id);
 sql.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,initial),...writeState(env.XILE_DB,state,2)]);
 const [first,other,next,third]=wards.flatMap((w,n)=>w.city===0?[n]:[]).slice(0,4);
 const app=world63OwnerEntry({}),furniture=isolatedFurnitureWorker(env,checkout);
 const req=(who,path,body)=>new Request(fixtureOrigin+path,{method:body?'POST':'GET',
  headers:{'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token,
   origin:fixtureOrigin,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const expect=async(res,status)=>{const body=await res.json();assert.equal(res.status,status,JSON.stringify(body));return body};
 const call=(who,path,body,status=200)=>app.fetch(req(who,path,body),env).then(r=>expect(r,status));
 const lease=(who,unit,request,status=200)=>call(who,'/api/world/world63/society',{type:'lease',unit,request},status);
 const view=who=>call(who,'/api/world/world63/home-build');
 const trial=(who,path,body,status)=>furniture(req(who,path,body)).then(r=>expect(r,status));
 const balance=()=>sql.prepare('SELECT balance AS wallet,(SELECT deposit FROM bank_accounts WHERE user_id=?) AS deposit FROM users WHERE id=?').get(a.id,a.id);
 const world=()=>JSON.stringify(['society_world','society_entities','society_receipts']
  .map(q=>sql.prepare('SELECT * FROM '+q+' ORDER BY rowid').all()));
 const oldLease=await lease(a,first,'move-fixture-paid-first');
 await lease(b,other,'move-fixture-other-tenant');
 assert.equal(oldLease.me.lease.unit,first);
 assert.equal(oldLease.account.deposit,1470);
 const from=await view(a),foreign=await view(b),originalWallet=balance().wallet;
 const display=(unit,items=[])=>({unit,source:'isolated-paid-placements',items});
 const viewLamp=item=>({kind:'lamp',name:catalog.lamp.name,x:item.x,y:item.y});
 assert.deepEqual(await trial(a,fixtureRoomFurnishings,undefined,200),display(from.unit));
 assert.ok(from.plan.items.length>0,'template furniture is separate from the empty owned display');
 const offer=await trial(a,'/api/checkout',{requestId:crypto.randomUUID(),payment:'wallet',zone:'residential',
  shownTotal:fixtureSku.price,items:[{id:fixtureSku.id,quantity:1}]},201);
 const order=offer.order.id,position='/__isolated/furniture/location?order='+order;
 const payload=(h,x=530,y=370)=>({order,unit:h.unit,scope:h.layoutScope,revision:h.revision,
  action:crypto.randomUUID(),x,y});
 assert.deepEqual(await trial(a,fixtureRoomFurnishings,undefined,200),display(from.unit),'paid without actual placement is not in the room');
 const origin=await trial(a,'/__isolated/furniture/store',payload(from),201);
 assert.deepEqual(await trial(a,fixtureRoomFurnishings,undefined,200),display(from.unit,[viewLamp(origin.item)]));
 assert.deepEqual(await trial(b,fixtureRoomFurnishings,undefined,200),display(foreign.unit));
 assert.deepEqual(await trial(a,position,undefined,200),{unit:from.unit,item:origin.item});
 const originRow=sql.prepare('SELECT * FROM fixture_furniture_purchase WHERE order_id=?').get(order);
 const paidAtOrigin=balance();
 await trial(a,'/__isolated/furniture/move',payload(from),409);
 await trial(b,'/__isolated/furniture/move',payload(foreign),409);
 await trial(b,position,undefined,404);
 await lease(a,next,'move-fixture-too-early',409);
 assert.deepEqual(balance(),paidAtOrigin);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM fixture_furniture_move').get().n,0);
 now=oldLease.me.lease.until*shiftMs;
 await trial(a,position,undefined,409); // The old lease cannot keep a live placement.
 // Use the detached test clock only. Full-town aging is unrelated to
 // this one household and can reject a week-long jump under development
 // life invariants. Move only the fixture's head clock, not actor/entity
 // bodies, lease dates, money or either furniture table.
 async function setDetachedBoundary(request){
  const boundary=await readState(env.XILE_DB),oldEntities=JSON.stringify([...boundary.previous]);
  boundary.state.now=now;boundary.state.tick=Math.floor(now/shiftMs);
  const version=boundary.version+1;
  await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('',request,'tick',0,version,now),...writeState(env.XILE_DB,boundary.state,version,boundary.previous)]);
  assert.equal(JSON.stringify([...(await readState(env.XILE_DB)).previous]),oldEntities)
 }
 await setDetachedBoundary('move-detached-clock-only');
 const freshLease=await lease(a,next,'move-fixture-paid-next');
 assert.equal(freshLease.me.lease.unit,next);
 assert.equal(freshLease.account.deposit,1410);
 const to=await view(a);
 assert.notEqual(to.unit,from.unit);assert.notEqual(to.layoutScope,from.layoutScope);
 await trial(a,position,undefined,404); // Legal new lease alone does not duplicate the item.
 assert.deepEqual(await trial(a,fixtureRoomFurnishings,undefined,200),display(to.unit));
 const before=world(),beforeTransfer=balance();
 await trial(a,'/__isolated/furniture/move',payload(from),409);
 await trial(a,'/__isolated/furniture/move',payload(to,410,490),400);
 const cmd=payload(to,580,365);
 const moved=await trial(a,'/__isolated/furniture/move',cmd,201);
 assert.equal(moved.item.id,origin.item.id);assert.equal(moved.unit,to.unit);
 assert.deepEqual(await trial(a,position,undefined,200),{unit:to.unit,item:moved.item});
 assert.deepEqual(await trial(a,'/__isolated/furniture/move',cmd,200),{...moved,replay:true});
 await trial(a,'/__isolated/furniture/move',{...cmd,action:crypto.randomUUID()},409);
 await trial(b,position,undefined,409);
 const rows=sql.prepare('SELECT order_id,to_unit,new_lease_request FROM fixture_furniture_move').all();
 assert.deepEqual(JSON.parse(JSON.stringify(rows)),[{order_id:order,to_unit:to.unit,new_lease_request:'move-fixture-paid-next'}]);
 assert.deepEqual(sql.prepare('SELECT * FROM fixture_furniture_purchase WHERE order_id=?').get(order),originRow);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM orders").get().n,1);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM wallet_ledger WHERE kind='purchase'").get().n,1);
 assert.equal(beforeTransfer.wallet,originalWallet-fixtureSku.price);
 assert.deepEqual(balance(),beforeTransfer);assert.equal(world(),before);
 assert.deepEqual(await view(a),to,'official home scope and original furniture checklist stay unchanged');
 await lease(a,third,'move-fixture-third-too-early',409);
 now=freshLease.me.lease.until*shiftMs;
 await trial(a,position,undefined,409);
 await setDetachedBoundary('move-detached-clock-third');
 const thirdLease=await lease(a,third,'move-fixture-paid-third');
 assert.equal(thirdLease.me.lease.unit,third);
 assert.equal(thirdLease.account.deposit,1350);
 const atThird=await view(a);
 assert.notEqual(atThird.unit,to.unit);assert.notEqual(atThird.unit,from.unit);
 await trial(a,position,undefined,404);
 const thirdAction=payload(atThird,580,365),thirdMoney=balance(),thirdWorld=world();
 await trial(a,'/__isolated/furniture/move',cmd,409);
 const completed=await trial(a,'/__isolated/furniture/move',thirdAction,201);
 assert.equal(completed.item.id,origin.item.id);
 assert.deepEqual(await trial(a,position,undefined,200),{unit:atThird.unit,item:completed.item});
 assert.deepEqual(await trial(a,fixtureRoomFurnishings,undefined,200),display(atThird.unit,[viewLamp(completed.item)]));
 await trial(a,fixtureRoomFurnishings+'?unit='+encodeURIComponent(to.unit),undefined,400);
 await trial(a,fixtureRoomFurnishings,{unit:atThird.unit},405);
 assert.equal((await app.fetch(req(a,fixtureRoomFurnishings),env)).status,404); // Formal 404 has no JSON body.
 await trial(b,fixtureRoomFurnishings,undefined,409); // Their own old lease expired.
 assert.deepEqual(await trial(a,'/__isolated/furniture/move',thirdAction,200),{...completed,replay:true});
 await trial(a,'/__isolated/furniture/move',{...thirdAction,action:cmd.action},409);
 await trial(b,position,undefined,409);
 assert.deepEqual(sql.prepare('SELECT from_unit,to_unit,new_lease_request FROM fixture_furniture_move ORDER BY to_lease_until').all().map(row=>({...row})),[
  {from_unit:from.unit,to_unit:to.unit,new_lease_request:'move-fixture-paid-next'},
  {from_unit:to.unit,to_unit:atThird.unit,new_lease_request:'move-fixture-paid-third'}
 ]);
 assert.deepEqual(sql.prepare('SELECT * FROM fixture_furniture_purchase WHERE order_id=?').get(order),originRow);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM orders').get().n,1);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM wallet_ledger WHERE kind='purchase'").get().n,1);
 assert.deepEqual(balance(),thirdMoney);assert.equal(world(),thirdWorld);
 assert.deepEqual(await view(a),atThird,'official layout remains unmodified after the isolated move');
});
