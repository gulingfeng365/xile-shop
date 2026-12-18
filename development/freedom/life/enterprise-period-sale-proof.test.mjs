import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences} from '../../../site/city2d-enterprise.js';

(national?test:test.skip)('period sale proof uses one confirmed charge, excludes capital flows, and withholds unknown inventory cost',async t=>{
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
 assert.equal(registered.enterprises[id].stock,0);
 const ordered=await action(owner,'order');
 const order=ordered.enterprises[id].delivery;
 assert.ok(order?.due>now);
 assert.match(ordered.enterprises[id].journal[0],/订货 36 元，承运 12 元/);
 now=order.due;
 const received=await send(owner);
 assert.equal(received.enterprises[id].stock,6);
 assert.equal(received.enterprises[id].delivery,undefined);
 await desk(owner);await action(owner,'open');
 await action(owner,'deposit');
 const before=await send(owner);
 const buyerBefore=await send(buyer);
 await desk(buyer);
 const sold=await action(buyer,'buy',{price});
 assert.equal(sold.account.deposit,buyerBefore.account.deposit-price);
 assert.equal((await action(buyer,'buy',{price})).replay,true);
 const after=await send(owner), a=after.enterprises[id], b=before.enterprises[id];
 assert.equal(a.stock,b.stock-1);
 assert.equal(a.sales,b.sales+1);
 const tax=after.treasury-before.treasury;
 assert.equal(price,18);assert.equal(tax,1);assert.equal(a.cash-b.cash,price-tax);
 await desk(owner);await action(owner,'withdraw');
 const receipts=env.db.prepare(`SELECT actor,request_id,command,delta,world_ms FROM society_receipts
  WHERE world_ms>=? AND world_ms<? AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type')='enterprise'
    AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.id')=? ORDER BY version`).all(now,now+1,id)
   .map(r=>({...r,command:JSON.parse(r.command)}));
 const sales=receipts.filter(r=>r.command.op==='buy');
 assert.equal(sales.length,1);
 assert.equal(sales[0].actor,buyer.id);
 assert.equal(sales[0].command.price,-sales[0].delta);
 assert.deepEqual(receipts.filter(r=>['deposit','withdraw'].includes(r.command.op)).map(r=>r.delta),[-60,30]);
 // Cash injection and withdrawal are financing, not sales. With no durable
 // sale-to-inventory-lot link, the currently sold unit has no recorded COGS.
 assert.equal(sales[0].command.inventoryLot,undefined);
 assert.equal(sales[0].command.unitCostMinor,undefined);
 assert.equal(a.inventoryLots,undefined);
 const known={
  confirmedSales:sales.length,grossSales:sales.reduce((total,r)=>total-r.delta,0),
  observedSalesTax:tax,costOfGoodsSold:null,netProfit:null
 };
 assert.deepEqual(known,{confirmedSales:1,grossSales:18,observedSalesTax:1,costOfGoodsSold:null,netProfit:null});
});
