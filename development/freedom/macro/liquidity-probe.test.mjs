import test from 'node:test';
import assert from 'node:assert/strict';
import {createEconomy} from '../../macro/economy.mjs';
import {compareLiquidity} from './liquidity-probe.mjs';

const periodKey='2026-02';
const base={source:'synthetic',periodKey,currency:'federal-credit',currencyUnit:'major',wallet:80,checkoutDeposit:20,bankReserve:100};
const setup=()=>createEconomy({
 periodKey:'2026-01',
 industries:[{id:'food',name:'食品',demand:100,wage:2,priceIndex:100}],
 enterprises:[{id:'fixture-mill',industry:'food',employees:10,productivity:10,wage:2,price:1,capacity:100,inventory:170,cash:5000}],
});
const settle=(state,arms)=>compareLiquidity(state,{periodKey,intendedByIndustry:{food:160},
 arms:arms.map(a=>({...base,...a}))});
const numbers=({name,...data})=>data;
test('reserve-only, internal transfers and extra spending power have distinct counterfactual effects',()=>{
 const state=setup(),snapshot=structuredClone(state);
 const [normal,reserve,deposit,more,less,aboveIntent]=settle(state,[
  {name:'baseline'},{name:'reserve only',bankReserve:5100},
  {name:'wallet to deposit',wallet:40,checkoutDeposit:60},
  {name:'more spendable',wallet:140,checkoutDeposit:20},
  {name:'less spendable',wallet:55},
  {name:'beyond intended demand',wallet:200},
 ]);
 assert.deepEqual(state,snapshot);
 assert.deepEqual(numbers(reserve),numbers(normal));
 assert.deepEqual(numbers(deposit),numbers(normal));
 assert.deepEqual({...numbers(aboveIntent),spendable:more.spendable},numbers(more));
 assert(more.demand.food>normal.demand.food);
 assert(normal.demand.food>less.demand.food);
 assert(more.firms['fixture-mill'].price>normal.firms['fixture-mill'].price);
 assert(more.firms['fixture-mill'].inventory<normal.firms['fixture-mill'].inventory);
 for(const arm of [normal,reserve,deposit,more,less,aboveIntent]) assert.equal(arm.recordedSales,0);
 console.log([normal,reserve,deposit,more,less].map(a=>[a.name,a.spendable,a.demand.food,a.priceIndices.food,a.firms['fixture-mill'].inventory]));
});

test('reject invalid, misdated or non-synthetic aggregates rather than filling in assumptions',()=>{
 const state=setup();
 for(const bad of [{source:'production'},{periodKey:'2026-01'},{currencyUnit:'minor'},{wallet:-2},
                  {checkoutDeposit:1.5},{bankReserve:Infinity},{wallet:Number.MAX_SAFE_INTEGER}]){
  assert.throws(()=>settle(state,[{name:'baseline'},{name:'comparison',...bad}]));
 }
 assert.throws(()=>settle(state,[{name:'duplicate'},{name:'duplicate'}]));
});
