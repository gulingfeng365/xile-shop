import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {enableIsolatedEnterpriseCost,prepareTrialBatch,receiveTrialBatch,recordTrialSale,recordTrialCashFlow} from '../../society/enterprise-trial-cost.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences,shopCounter} from '../../../site/city2d-enterprise.js';

(national?test:test.skip)('isolated Worker costs a genuine new lot sale once, without publishing costing evidence',async t=>{
 const env=sandbox(':memory:');
 t.after(()=>env.db.close());
 let now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,buyer]=await Promise.all([guest(env.db),guest(env.db)]);
 const origin='http://127.0.0.1', {id,i,j}=districtSites[0], price=licences[1].price;
 async function send(who,body,endpoint=''){
  const response=await worker.fetch(new Request(origin+'/api/world/society'+endpoint,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  assert.equal(response.status,200,await response.clone().text());return await response.json();
 }
 const place=(who,room,x,y)=>send(who,{room,x,y},'/presence');
 const action=(who,op,more)=>send(who,{type:'enterprise',id,op,request:'econ-proof-'+op,...more});
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await send(owner,{type:'develop',id,kind:1,request:'econ-proof-develop'});
 now+=1800000;
 const desk=who=>place(who,id+':1',420,250);
 await desk(owner);
 const registered=await action(owner,'register');
 const observedBeginning=registered.enterprises[id].cash;
 assert.equal(registered.enterprises[id].stock,0);
 env.SOCIETY_ENTERPRISE_COST='isolated';env.SOCIETY_ENTERPRISE_SHADOW='isolated';
 const orderAt=now;
 const ordered=await action(owner,'order');
 const order=ordered.enterprises[id].delivery;
 assert.ok(order?.due>now);
 assert.match(ordered.enterprises[id].journal[0],/订货 36 元，承运 12 元/);
 now=order.due;
 const received=await send(owner);
 assert.equal(received.enterprises[id].stock,6);
 assert.equal(received.enterprises[id].delivery,undefined);
 await desk(owner);await action(owner,'open');
 const deposited=await action(owner,'deposit');
 const repeatDeposit=await action(owner,'deposit');
 assert.equal(repeatDeposit.replay,true);assert.equal(repeatDeposit.enterprises[id].cash,deposited.enterprises[id].cash);
 const before=await send(owner);
 assert.equal(before.enterprises[id].inventoryCostTrial,undefined);
 const buyerBefore=await send(buyer);
 await desk(buyer);
 const sold=await action(buyer,'buy',{price});
 assert.equal(sold.account.deposit,buyerBefore.account.deposit-price);
 const repeated=await action(buyer,'buy',{price});
 assert.equal(repeated.replay,true);
 assert.equal(repeated.account.deposit,sold.account.deposit);
 const after=await send(owner), a=after.enterprises[id], b=before.enterprises[id];
 assert.equal(a.stock,b.stock-1);
 assert.equal(a.sales,b.sales+1);
 const tax=after.treasury-before.treasury;
 assert.equal(price,18);assert.equal(tax,1);assert.equal(a.cash-b.cash,price-tax);
 await desk(owner);
 const withdrew=await action(owner,'withdraw');
 const observedEnding=withdrew.enterprises[id].cash;
 const repeatWithdrawal=await action(owner,'withdraw');
 assert.equal(repeatWithdrawal.replay,true);assert.equal(repeatWithdrawal.enterprises[id].cash,observedEnding);
 const receipts=env.db.prepare(`SELECT actor,request_id,command,delta,world_ms FROM society_receipts
  WHERE world_ms>=? AND world_ms<? AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type')='enterprise'
    AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.id')=? ORDER BY version`).all(now,now+1,id)
   .map(r=>({...r,command:JSON.parse(r.command)}));
 const sales=receipts.filter(r=>r.command.op==='buy');
 assert.equal(sales.length,1);
 assert.equal(sales[0].actor,buyer.id);
 assert.equal(sales[0].command.price,-sales[0].delta);
 assert.deepEqual(receipts.filter(r=>['deposit','withdraw'].includes(r.command.op)).map(r=>r.delta),[-60,30]);
 // The bank receipt still carries no inventory metadata. The separately
 // stored isolated evidence is linked to the committed sale's request.
 assert.equal(sales[0].command.inventoryLot,undefined);
 assert.equal(sales[0].command.unitCostMinor,undefined);
 assert.equal(a.inventoryLots,undefined);
 assert.equal(a.inventoryCostTrial,undefined);
 const {state}=await readState(env.XILE_DB), privateProof=state.enterprises[id].inventoryCostTrial;
 assert.deepEqual(privateProof.batches,[{id:'econ-proof-order',units:6,procurement:36,freight:12,usedUnits:1}]);
 assert.deepEqual(privateProof.sales,[{number:1,request:'econ-proof-buy',channel:'到店',gross:18,tax:1,batch:'econ-proof-order',cost:8}]);
 assert.equal(privateProof.sales.length,1,'the genuine Worker replay does not allocate again');
 const shadow=privateProof.cashShadow;
 assert.deepEqual([shadow.site,shadow.owner,shadow.licence],[id,owner.id,state.enterprises[id].number]);
 assert.deepEqual(shadow.entries,[
  {actor:owner.id,request:'econ-proof-order',worldMs:orderAt,kind:'supply',procurement:36,freight:12,debited:48},
  {actor:owner.id,request:'econ-proof-deposit',worldMs:now,kind:'capital-in',amount:60},
  {actor:buyer.id,request:'econ-proof-buy',worldMs:now,kind:'retail',gross:18,tax:1,credited:17},
  {actor:owner.id,request:'econ-proof-withdraw',worldMs:now,kind:'capital-out',amount:30}
 ]);
 const [supply,capitalIn,retail,capitalOut]=shadow.entries;
 assert.equal(observedBeginning,120);assert.equal(observedEnding,119);
 assert.equal(observedEnding-observedBeginning,retail.credited-supply.debited+capitalIn.amount-capitalOut.amount);
 assert.equal(supply.procurement+supply.freight,supply.debited);
 assert.equal(retail.credited+retail.tax,buyerBefore.account.deposit-sold.account.deposit);
 const anchor=env.db.prepare('SELECT world_ms,delta FROM society_receipts WHERE actor=? AND request_id=?');
 assert.equal(anchor.get(supply.actor,supply.request).world_ms,supply.worldMs);
 assert.equal(anchor.get(supply.actor,supply.request).delta,0);
 assert.equal(anchor.get(retail.actor,retail.request).world_ms,retail.worldMs);
 assert.equal(anchor.get(retail.actor,retail.request).delta,-retail.gross);
 assert.equal(anchor.get(capitalIn.actor,capitalIn.request).delta,-capitalIn.amount);
 assert.equal(anchor.get(capitalOut.actor,capitalOut.request).delta,capitalOut.amount);
 assert.ok(!Object.hasOwn(shadow,'netProfit'));
 // Original licensed counter → actual authenticated GET, intercepted only at
 // the transport edge. Reject any non-SELECT DB operation in the read path.
 const noWrites={...env,XILE_DB:{prepare(sql){
  assert.match(sql.trim(),/^SELECT\s/);return env.XILE_DB.prepare(sql);
 }}};
 const requestRead=(who,door=id,method='GET',settings=noWrites)=>worker.fetch(
  new Request(origin+'/api/world/society/enterprise-cash-shadow?site='+encodeURIComponent(door),{
   method,headers:{cookie:'trial_id='+who.token}
  }),settings);
 const current=await send(owner);
 assert.equal(current.enterprises[id].cashShadowReadable,true);
 const ownerView=await requestRead(owner);
 assert.equal(ownerView.status,200); assert.equal(ownerView.headers.get('cache-control'),'no-store');
 const report=await ownerView.json();
 assert.deepEqual(report.entries,[
  {worldMs:orderAt,kind:'supply',procurement:36,freight:12},
  {worldMs:now,kind:'capital-in',amount:60},
  {worldMs:now,kind:'retail',gross:18,tax:1,credited:17},
  {worldMs:now,kind:'capital-out',amount:30}
 ]);
 assert.ok(report.start<=orderAt&&now<report.end);
 assert.equal(report.coverage,'captured-only');
 assert.equal(report.incomplete,false);
 assert.deepEqual(report.totals,{grossSales:18,salesTax:1,salesCredited:17,procurement:36,freight:12,capitalIn:60,capitalOut:30});
 assert.equal(report.openingCash,null);assert.equal(report.closingCash,null);
 assert.ok(!JSON.stringify(report).includes('econ-proof-'));
 assert.ok(!Object.hasOwn(report,'netProfit'));
 assert.equal((await requestRead(buyer)).status,404);
 assert.equal((await requestRead(owner,'other-door')).status,404);
 assert.equal((await requestRead(owner,id,'POST')).status,405);
 assert.equal((await requestRead(owner,id,'GET',{...noWrites,SOCIETY_ENTERPRISE_SHADOW:undefined})).status,404);
 assert.equal((await requestRead(owner,id,'GET',{...noWrites,SOCIETY:'enabled'})).status,404);

 const body={},title={},modal={open:true},actions={children:[],replaceChildren(){this.children=[]},
  append(x){this.children.push(x)},contains(x){return this.children.includes(x)}};
 let snapshot=current;
 const society={tradeSnapshot:()=>snapshot,compete(){assert.fail('cash read called a transaction')}};
 const render=()=>shopCounter({id,kind:1,button:(label,click)=>({label,click}),society,body,title,actions,modal,
  readCashShadow:door=>requestRead(owner,door)});
 render();
 const cash=()=>actions.children.find(x=>x.label==='查看本期已确认现金（隔离）');
 await cash().click();
 assert.match(body.textContent,/原采购 36 联邦币／承运 12 联邦币/);
 assert.match(body.textContent,/销售 18 联邦币／销售税 1 联邦币／实际入账 17 联邦币/);
 assert.match(body.textContent,/不是完整报表。期初和期末现金余额均未核实/);
 assert.match(body.textContent,/非营业内部资金：经营者转入 60 联邦币／经营者取回 30 联邦币/);
 const future=cash().click();
 snapshot={...snapshot,enterprises:{}};await future;
 assert.match(body.textContent,/经营身份或柜台已更新/);
 assert.doesNotMatch(body.textContent,/实际入账|原采购/);
 render();assert.equal(cash(),undefined);
 const retailAt=now;
 now=report.end;
 assert.deepEqual((await (await requestRead(owner)).json()).entries,[],'the prior day is excluded at the boundary');
 now=retailAt;

 const ownerRow=env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(owner.id).body;
 const updateRole=env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?");
 const successor={...JSON.parse(ownerRow),generation:(JSON.parse(ownerRow).generation??1)+1};
 updateRole.run(JSON.stringify(successor),owner.id);
 assert.equal((await requestRead(owner)).status,404,'a following role under the same login is not the recorded role');
 updateRole.run(ownerRow,owner.id);
 const liveHead=env.db.prepare('SELECT body FROM society_world WHERE singleton=1').get().body;
 const nextOwner=JSON.parse(liveHead);
 nextOwner.enterprises[id].owner=buyer.id;
 const writeHead=env.db.prepare('UPDATE society_world SET body=? WHERE singleton=1');
 writeHead.run(JSON.stringify(nextOwner));
 assert.equal((await requestRead(owner)).status,404,'the previous owner no longer has shop permission');
 assert.equal((await requestRead(buyer)).status,404,'a later owner does not inherit the old cash book');
 nextOwner.enterprises[id].owner=owner.id;
 nextOwner.enterprises[id].number+='-new';
 writeHead.run(JSON.stringify(nextOwner));
 assert.equal((await requestRead(owner)).status,404,'a new licence cannot read the old book');
 writeHead.run(liveHead);
 const known={
  confirmedSales:sales.length,grossSales:sales.reduce((total,r)=>total-r.delta,0),
  observedSalesTax:tax,costOfGoodsSold:privateProof.sales[0].cost,netProfit:null
 };
 assert.deepEqual(known,{confirmedSales:1,grossSales:18,observedSalesTax:1,costOfGoodsSold:8,netProfit:null});
});

test('legacy units give unknown cost; distinct new allocations conserve units and integer cost',()=>{
 const world={},q={stock:2,sales:0,delivery:{source:'S',carrier:'C',due:17,km:2}};
 enableIsolatedEnterpriseCost(world,{SOCIETY:'sandbox',SOCIETY_ENTERPRISE_COST:'isolated'});
 prepareTrialBatch(world,q,'purchase-1',36,12);
 receiveTrialBatch(world,q,6);q.stock+=6;delete q.delivery;
 for(let i=0;i<8;i++){recordTrialSale(world,q,18,1,'到店','sale-'+i);q.stock--;q.sales++}
 const b=q.inventoryCostTrial;
 assert.equal(q.stock,0);assert.equal(b.legacyUnits,0);assert.equal(b.batches[0].usedUnits,6);
 assert.deepEqual(b.sales.map(x=>x.cost),[null,null,8,8,8,8,8,8]);
 assert.deepEqual(b.sales.map(x=>x.batch),[null,null,...Array(6).fill('purchase-1')]);
 assert.equal(b.sales.reduce((n,x)=>n+(x.cost??0),0),48);
 assert.equal(b.batches[0].procurement+b.batches[0].freight,48);
});

test('unreceived or replaced order never gives a known batch, and no opt-in writes no evidence',()=>{
 const world={},q={stock:0,sales:0,delivery:{source:'A',carrier:'B',due:12,km:1}};
 for(const env of [{},{SOCIETY:'sandbox'},{SOCIETY:'enabled',SOCIETY_ENTERPRISE_COST:'isolated'}]){
  enableIsolatedEnterpriseCost(world,env);
  prepareTrialBatch(world,q,'unapproved',36,12);
  assert.equal(q.inventoryCostTrial,undefined);
 }
 enableIsolatedEnterpriseCost(world,{SOCIETY:'sandbox',SOCIETY_ENTERPRISE_COST:'isolated'});
 prepareTrialBatch(world,q,'cancelled',36,12);
 delete q.delivery;
 assert.equal(q.inventoryCostTrial.batches.length,0);assert.equal(q.stock,0);
 q.delivery={source:'Z',carrier:'B',due:13,km:1};
 receiveTrialBatch(world,q,6);q.stock+=6;
 recordTrialSale(world,q,18,1,'到店','legacy-sale');
 assert.equal(q.inventoryCostTrial.batches.length,0);assert.equal(q.inventoryCostTrial.sales[0].cost,null);
 assert.equal(q.inventoryCostTrial.sales[0].batch,null);
});

test('nondivisible procurement and shipping costs conserve the original integer total',()=>{
 const world={},q={stock:0,sales:0,delivery:{source:'A',carrier:'B',due:12,km:1}};
 enableIsolatedEnterpriseCost(world,{SOCIETY:'sandbox',SOCIETY_ENTERPRISE_COST:'isolated'});prepareTrialBatch(world,q,'fraction',37,12);
 receiveTrialBatch(world,q,6);q.stock+=6;
 for(let i=0;i<6;i++){recordTrialSale(world,q,18,1,'到店');q.stock--;q.sales++}
 assert.deepEqual(q.inventoryCostTrial.sales.map(x=>x.cost),[8,8,8,8,8,9]);
 assert.equal(q.inventoryCostTrial.sales.reduce((n,x)=>n+x.cost,0),49);
});

test('the shadow has a separate default-off switch and rejects financial rows that do not conserve money',()=>{
 const s={now:0},q={owner:'test',number:'licence',kind:1,stock:0};
 const proof={site:'existing-food-counter',actor:'test',request:'req',kind:'retail',gross:18,tax:1,credited:17};
 enableIsolatedEnterpriseCost(s,{SOCIETY:'sandbox',SOCIETY_ENTERPRISE_COST:'isolated'});
 recordTrialCashFlow(s,q,proof);
 assert.equal(q.inventoryCostTrial,undefined);
 enableIsolatedEnterpriseCost(s,{SOCIETY:'sandbox',SOCIETY_ENTERPRISE_COST:'isolated',SOCIETY_ENTERPRISE_SHADOW:'isolated'});
 recordTrialCashFlow(s,q,{...proof,credited:18});
 assert.equal(q.inventoryCostTrial,undefined);
 recordTrialCashFlow(s,q,proof);recordTrialCashFlow(s,q,proof);
 assert.equal(q.inventoryCostTrial.cashShadow.entries.length,1);
});
