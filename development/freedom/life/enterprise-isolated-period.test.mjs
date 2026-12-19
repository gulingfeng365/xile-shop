import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences} from '../../../site/city2d-enterprise.js';
import {isolatedEnterprisePeriod} from '../../../tools/enterprise-isolated-period.mjs';

const it=national?test:test.skip;
async function closedPeriod(t,legacy,{priorDay=false}={}){
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 let now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,buyer]=await Promise.all([guest(env.db),guest(env.db)]);
 const origin='http://127.0.0.1',{id,i,j}=districtSites[0],price=licences[1].price;
 async function send(who,body,endpoint=''){
  const response=await worker.fetch(new Request(origin+'/api/world/society'+endpoint,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  assert.equal(response.status,200,await response.clone().text());return response.json();
 }
 const place=(who,room,x,y)=>send(who,{room,x,y},'/presence');
 const action=(who,op,more)=>send(who,{type:'enterprise',id,op,request:'period-proof-'+op,...more});
 const desk=who=>place(who,id+':1',420,250);
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await send(owner,{type:'develop',id,kind:1,request:'period-proof-develop'});
 now+=1800000;await desk(owner);await action(owner,'register');
 const opening=await readState(env.XILE_DB);
 assert.equal(opening.state.enterprises[id].sales,0);
 if(!legacy)env.SOCIETY_ENTERPRISE_COST='isolated';
 now++;const ordered=await action(owner,'order');
 const due=ordered.enterprises[id].delivery.due;
 assert.ok(due>now);
 const pending=await readState(env.XILE_DB);
 now=due;
 const received=await send(owner);
 assert.equal(received.enterprises[id].stock,6);
 const stocked=await readState(env.XILE_DB);
 let carryOpening=null;
 if(priorDay){
  now=(Math.floor((now+28800000)/86400000)+1)*86400000-28800000;
  await send(owner);carryOpening=await readState(env.XILE_DB);
 }
 now++;
 if(legacy)env.SOCIETY_ENTERPRISE_COST='isolated';
 await desk(owner);await action(owner,'open');if(!priorDay)await action(owner,'deposit');
 await desk(buyer);
 const sold=await action(buyer,'buy',{price});
 const repeat=await action(buyer,'buy',{price});
 assert.equal(repeat.replay,true);
 assert.equal(repeat.account.deposit,sold.account.deposit);
 await desk(owner);if(!priorDay)await action(owner,'withdraw');await action(owner,'close');
 const closing=await readState(env.XILE_DB);
 function readReceipts(snapshot){
  return env.db.prepare('SELECT actor,request_id,command,delta,world_ms,version FROM society_receipts WHERE version>? AND version<=? ORDER BY version,command')
   .all(opening.version,snapshot.version);
 }
 return {id,opening,closing,pending,stocked,carryOpening,receipts:readReceipts(closing),pendingReceipts:readReceipts(pending)};
}

it('one fully reconciled real isolated sale: tax and inventory consumption, not capital, determine the period result',async t=>{
 const {pending,pendingReceipts,stocked,...input}=await closedPeriod(t,false);
 const locked=JSON.stringify(input);
 assert.deepEqual(isolatedEnterprisePeriod(input),{complete:true,netProfit:9,
  grossSales:18,salesTax:1,costOfGoodsSold:8,inventoryPurchases:48,capitalContributions:60,capitalWithdrawals:30});
 assert.equal(JSON.stringify(input),locked,'report must not alter its read-only input');
 assert.equal(input.closing.state.enterprises[input.id].cash-input.opening.state.enterprises[input.id].cash,-1);
 assert.equal(input.receipts.filter(r=>r.request_id==='period-proof-buy').length,1);
 assert.deepEqual(isolatedEnterprisePeriod({...input,closing:pending,receipts:pendingReceipts}),
  {complete:false,netProfit:null,reason:'unsettled-period'});
 assert.deepEqual(isolatedEnterprisePeriod({...input,receipts:input.receipts.filter(r=>r.request_id!=='period-proof-deposit')}),
  {complete:false,netProfit:null,reason:'incomplete-receipts'});
 const unbalanced=structuredClone(input);
 unbalanced.closing.state.enterprises[input.id].cash++;
 assert.deepEqual(isolatedEnterprisePeriod(unbalanced),{complete:false,netProfit:null,reason:'unreconciled-cash'});
});

it('a real older stock sale may have a paid receipt and tax but must never have a net profit',async t=>{
 const input=await closedPeriod(t,true);
 const actual=input.closing.state.enterprises[input.id].inventoryCostTrial.sales;
 assert.deepEqual(actual,[{number:1,request:'period-proof-buy',channel:'到店',gross:18,tax:1,batch:null,cost:null}]);
 assert.deepEqual(isolatedEnterprisePeriod(input),{complete:false,netProfit:null,reason:'unsettled-period'});
 // Keep the actual old stock as opening stock, exclude its prior-period order.
 // The same real sale then fails for its missing historical unit cost.
 const {stocked}=input;
 assert.equal(stocked.state.enterprises[input.id].stock,6);
 assert.deepEqual(isolatedEnterprisePeriod({...input,opening:stocked,receipts:input.receipts.filter(r=>r.version>stocked.version)}),
  {complete:false,netProfit:null,reason:'unknown-cost'});
});

it('next game day costs a sold unit from its received prior-day lot, not today’s purchases',async t=>{
 const {id,carryOpening:opening,closing,stocked,receipts}=await closedPeriod(t,false,{priorDay:true});
 const current=receipts.filter(row=>row.version>opening.version);
 const book=opening.state.enterprises[id].inventoryCostTrial;
 assert.equal((opening.state.now+28800000)%86400000,0,'actual shared game clock meets the next day start');
 assert.ok(stocked.state.now<opening.state.now);
 assert.deepEqual(book.batches,[{id:'period-proof-order',units:6,procurement:36,freight:12,usedUnits:0}]);
 assert.equal(opening.state.enterprises[id].stock,6);assert.equal(closing.state.enterprises[id].stock,5);
 assert.ok(!current.some(row=>JSON.parse(row.command.startsWith('{')?row.command:'{}').op==='order'));
 const sale=closing.state.enterprises[id].inventoryCostTrial.sales[0];
 assert.equal(sale.batch,book.batches[0].id);assert.equal(sale.cost,8);
 const report={id,opening,closing,receipts:current};
 assert.deepEqual(isolatedEnterprisePeriod(report),{complete:true,netProfit:9,grossSales:18,salesTax:1,
  costOfGoodsSold:8,inventoryPurchases:0,capitalContributions:0,capitalWithdrawals:0});
 assert.equal(closing.state.enterprises[id].cash-opening.state.enterprises[id].cash,17,'cash and sold cost are different throughout');
 for(const absent of ['opening','closing'])assert.deepEqual(isolatedEnterprisePeriod({...report,[absent]:null}),
  {complete:false,netProfit:null,reason:'unsettled-period'});
 const incomplete=structuredClone(report);
 delete incomplete.opening.state.enterprises[id].inventoryCostTrial;
 assert.deepEqual(isolatedEnterprisePeriod(incomplete),{complete:false,netProfit:null,reason:'unknown-cost'});
});
