import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {outdoorFarmTrial as field} from '../site/city2d-farm-sites.js';
import {national} from '../site/city2d-grid.js';
import {orderedSeedFixture,seedFixtureOrigin,seedFixtureSku,seedFixtureSchema} from './isolated-ordered-farm-seed.mjs';

import {orderedFarmBackpack,orderedFarmBackpackPath as bagPath,mountOrderedFarmBackpack} from './isolated-ordered-farm-backpack.mjs';

const dataModule=(raw,name)=>import('data:text/javascript;base64,'+Buffer.from(raw+'\n//# sourceURL='+name+'.mjs\n').toString('base64'));
const workerPath=new URL('../development/society/worker.mjs',import.meta.url);
const workerSource=readFileSync(workerPath,'utf8');
const hookUrl=new URL('./isolated-ordered-farm-seed.mjs',import.meta.url).href;
const old='delta=act(s,user,command,(actor,amount,offer)=>{payout={actor,amount,offer}},at,peers,lifeRule);';
const live=workerSource.match(/^ *delta=act\(s,user,command,\(actor,amount,offer\)=>\{payout=\{actor,amount,offer\}\},at,peers,lifeRule[^\n;]*\);$/m)?.[0]?.trim();
assert.ok(live===old,'expect the exact existing 4f28a0f worker call seam');
const farmSource=workerSource.replace(/from ['"](\.[^'"]+)['"]/g,(_,p)=>'from '+JSON.stringify(new URL(p,workerPath).href))
 .replace(live,'delta=runWithPaidSeed(env,s,user,command,()=>'+live.slice('delta='.length,-1)+');');
const {default:worker}=await dataModule('import {runWithPaidSeed} from '+JSON.stringify(hookUrl)+';\n'+farmSource,'isolated-ordered-farm-worker');
const shopSource=readFileSync(new URL('../site/_worker.js',import.meta.url),'utf8');
const shop=await dataModule(shopSource+'\nCATALOG.push('+JSON.stringify(seedFixtureSku)+');\nexport {onRequestPost5 as checkout};','isolated-seed-shop');
const unchangedShop=await dataModule(shopSource+'\nexport {onRequestPost5 as checkout};','unchanged-seed-shop');

(national?test:test.skip)('checkout receipt seeds exactly one real outdoor crop, without treating wheat or food orders as seed',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const sql=env.db;
 for(const file of ['federal-assembly','nutrition','youdan-credit','youdan-debit-checkout'])
  sql.exec(readFileSync(new URL('../database/migrations/'+file+'.sql',import.meta.url),'utf8'));
 sql.exec(seedFixtureSchema);
 const actualD1={prepare(statement){
  const stmt=sql.prepare(statement);
  const make=args=>({bind:(...more)=>make(more),first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)});
  return make([])
 },batch(statements){
  sql.exec('BEGIN IMMEDIATE');
  try{const out=statements.map(stmt=>({...stmt.all(),meta:{changes:sql.prepare('SELECT changes() n').get().n}}));
   sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}
 }};
 let now=0,paused=false;
 Object.assign(env,{SOCIETY_FARM:'isolated',SEED_ORDER_FIXTURE:'memory-v1',XILE_DB:actualD1,
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:paused?0:50,paused})}});
 const [a,b]=await Promise.all([guest(sql),guest(sql)]);
 sql.prepare('UPDATE users SET balance=100 WHERE id=?').run(a.id);
 const path='/api/world/society',store='/api/checkout';
 const request=(who,url,body)=>new Request(seedFixtureOrigin+url,{method:body?'POST':'GET',
  headers:{origin:seedFixtureOrigin,'content-type':'application/json',
   cookie:'trial_id='+who.token+'; __Host-xile_session='+who.token},...(body?{body:JSON.stringify(body)}:{})});
 const within=orderedSeedFixture(env,worker),strip=(res,status)=>res.json().then(payload=>{
  assert.equal(res.status,status,JSON.stringify(payload));return payload
 });
 const call=(who,body,status=200,url=path)=>within(request(who,url,body)).then(r=>strip(r,status));
 const place=who=>call(who,{room:field.room,x:field.x,y:field.y},200,path+'/presence');
 const purchase=(route,id,shownTotal,requestId=crypto.randomUUID())=>route.checkout({request:request(a,store,{
  payment:'wallet',zone:'residential',requestId,shownTotal,items:[{id,quantity:1}]
 }),env});
 const wallet=()=>sql.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance;
 const uses=()=>sql.prepare('SELECT COUNT(*) n FROM fixture_farm_seed_use').get().n;
 const old=await call(a),wheat=await call(a,{type:'shop',firm:10,price:old.firms[10].price,request:'seed-proof-regular-wheat'});
 assert.equal(wheat.me.bag[10],1);assert.equal(wheat.farmTrial.seed,0);
 const food=await strip(await purchase(unchangedShop,'whole-wheat-rolls',14),201);
 const sow={type:'farmTrial',op:'sow',site:field.id,request:'seed-proof-plant'};
 await place(a);await call(a,{...sow,order:food.order.id},409);assert.equal(uses(),0);
 const body=crypto.randomUUID(),pre=wallet();
 await strip(await purchase(unchangedShop,seedFixtureSku.id,seedFixtureSku.price,body),400);
 const bought=await strip(await purchase(shop,seedFixtureSku.id,seedFixtureSku.price,body),201);
 const duplicate=await strip(await purchase(shop,seedFixtureSku.id,seedFixtureSku.price,body),200);
 assert.equal(duplicate.order.id,bought.order.id);assert.equal(wallet(),pre-seedFixtureSku.price);
 assert.equal((await call(a)).farmTrial.seed,1);
 const active={...sow,order:bought.order.id};
 await place(b);await call(b,active,409);
 await call(a,{...active,site:'xile-demo-wheat-1'},409);
 await call(a,{room:'street',x:field.minX-1,y:field.y},200,path+'/presence');
 await call(a,active,409);assert.equal(uses(),0);
 await place(a);
 paused=true;await call(a,active,409);paused=false;assert.equal(uses(),0);
 const planted=await call(a,active);
 assert.equal(planted.me.bag[10],1,'original wheat remains in the ordinary bag');
 assert.equal(planted.farmTrial.seed,0);
 assert.equal(planted.farmTrial.plotSite,field.id);assert.equal(uses(),1);
 assert.equal((await call(a,active)).replay,true);
 const plot=planted.farmTrial.plot;
 assert.equal(plot.readyAt-plot.startedAt,720000);
 const harvest={type:'farmTrial',op:'harvest',site:field.id,plotStartedAt:plot.startedAt,request:'seed-proof-harvest'};
 const service=orderedFarmBackpack(env,worker);
 const bagCall=(who,body,status)=>service(request(who,bagPath,body)).then(r=>strip(r,status));
 assert.throws(()=>orderedFarmBackpack({...env,SOCIETY:'enabled'},worker),/detached/);
 await strip(await service(new Request(seedFixtureOrigin+bagPath)),401);
 await call(a,{room:'street',x:field.minX-1,y:field.y},200,path+'/presence');
 assert.deepEqual(await bagCall(a,null,409),{state:'not-at-plot'});
 await place(a);
 await place(b);
 assert.deepEqual(await bagCall(b,null,409),{state:'crop-unverified'});
 const proof=sql.prepare('SELECT * FROM fixture_farm_seed_use').get();
 sql.prepare('DELETE FROM fixture_farm_seed_use WHERE order_id=?').run(proof.order_id);
 assert.deepEqual(await bagCall(a,null,409),{state:'crop-unverified'});
 sql.prepare('INSERT INTO fixture_farm_seed_use VALUES(?,?,?,?,?)')
  .run(proof.order_id,proof.actor,proof.request_id,proof.site,proof.verified);
 const node=()=>({open:false,children:[],dataset:{},listeners:{},append(e){this.children.push(e)},
  replaceChildren(...entries){this.children=entries},addEventListener(event,fn){this.listeners[event]=fn}});
 const opener=node(),bag=node(),document={getElementById:id=>id==='inventory'?bag:id==='pocket'?opener:null,createElement:node};
 const mount={origin:seedFixtureOrigin,newId:()=>harvest.request,request:(path,body)=>service(request(a,path,body))};
 assert.equal(mountOrderedFarmBackpack(document,mount),false);
 assert.equal(bag.children.length,0);
 assert.equal(mountOrderedFarmBackpack(document,{...mount,official:false}),true);
 const openBag=async()=>{bag.open=true;await opener.listeners.click()};
 const panel=bag.children[0];
 now=plot.startedAt+360000;await place(a);
 await openBag();assert.deepEqual(panel.children.map(e=>e.textContent),['小麦生长进度：50%。']);
 paused=true;
 await openBag();assert.deepEqual(panel.children.map(e=>e.textContent),['世界时钟已暂停。小麦生长进度：50%。']);
 paused=false;
 now=plot.readyAt-1;await place(a);
 assert.deepEqual(await bagCall(a,{site:field.id,startedAt:plot.startedAt,request:'early-harvest'},409),{state:'growing'});
 now=plot.readyAt;await place(a);
 assert.deepEqual(await bagCall(a,{site:field.id,startedAt:plot.startedAt+1,request:'wrong-crop'},409),{state:'crop-unverified'});
 await openBag();assert.deepEqual(panel.children.map(e=>e.textContent),['该地块的小麦已成熟。','收获室外小麦']);
 await call(a,{room:'street',x:field.minX-1,y:field.y},200,path+'/presence');
 await panel.children[1].onclick();assert.deepEqual(panel.children.map(e=>e.textContent),['请徒步回到原示范田。']);
 assert.equal((await call(a)).me.bag[10],1);
 await place(a);await openBag();
 await panel.children[1].onclick();assert.deepEqual(panel.children.map(e=>e.textContent),['已收获，小麦已放进背包。']);
 assert.equal((await call(a)).me.bag[10],3);
 assert.deepEqual(await bagCall(a,{site:field.id,startedAt:plot.startedAt,request:harvest.request},409),{state:'crop-unverified'});
 bag.open=false;bag.listeners.close();assert.equal(panel.hidden,true);assert.equal(done.farmTrial.seed,0);
 assert.equal(done.farmTrial.plot,null);
 await call(a,{...active,request:'seed-proof-new-sow-attempt'},409);
 assert.equal((await call(a,harvest)).replay,true);
 assert.equal((await call(a)).me.bag[10],3);assert.equal(uses(),1);
 assert.deepEqual(sql.prepare("SELECT delta FROM society_receipts WHERE actor=? AND request_id IN (?,?) ORDER BY version").all(a.id,sow.request,harvest.request).map(r=>r.delta),[0,0]);
 assert.equal(wallet(),pre-seedFixtureSku.price);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM wallet_ledger WHERE reference_id=? AND kind=?').get(bought.order.id,'purchase').n,1);
 const off=await worker.fetch(request(a,path,active),{...env,SOCIETY:'enabled'});
 await strip(off,409);
 assert.equal(uses(),1);
});
