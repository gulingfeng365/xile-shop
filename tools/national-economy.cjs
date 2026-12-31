'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const {step} = require('../development/society/national-life/city2d-national-economy.js');
const {industries,isMarketStock} = require('../site/city2d-jobs.js');
const sectors = industries.map((_,i)=>i).filter(isMarketStock);
assert.deepEqual(sectors,[6,7,8,10]);
assert.deepEqual(sectors.map(i=>industries[i].input),[7,8,10,2]);
assert.deepEqual(sectors.filter(i=>industries[i].use==='retail'),[6,10]);
const home = {id:'A',city:0,size:3,cash:10,dailyIncome:20,dailyExpense:4};
const firms = sectors.map((sector,i)=>({sector,city:0,open:true,cash:90,stock:i===0?2:0,
 price:[8,5,3,1][i],capacity:3,dailyCost:2}));
const start = {day:0,households:[home],firms};
const original = structuredClone(start);
const sum = (rows,k) => rows.reduce((n,r)=>n+r[k],0);
function run(s) {
 const next = step(s);
 const {totals:t,firms:f,households:h} = next;
 assert.equal(t.income-t.expenses-t.spent,sum(h,'cash')-sum(s.households,'cash'));
 assert.equal(t.spent-t.operatingCosts,t.profit);
 assert.equal(t.profit,sum(f,'cash')-sum(s.firms,'cash'));
 assert.equal(sum(f,'revenue'),t.spent+t.inputSales);
 assert.equal(t.demand,t.sold+t.unmet);
 for (const [i,row] of f.entries()) {
  assert.equal(row.stock,s.firms[i].stock+row.produced-row.sold);
  assert(row.stock>=0 && row.cash>=0 && row.produced<=row.capacity);
  assert.equal(row.profit,row.cash-s.firms[i].cash);
 }
 return next;
}
const one = run(start);
assert.deepEqual(start,original);
assert.equal(one.day,1);
assert.equal(one.households[0].cash,10);
assert.equal(one.totals.unmet,1);
assert.deepEqual(one.firms.map(f=>f.produced),[3,3,3,3]);
assert.equal(one.firms[0].profit,-1);
assert.equal(run(one).totals.sold,3);
assert.deepEqual(run(start),one);
const sandbox={};
vm.runInNewContext(fs.readFileSync(require.resolve('../development/society/national-life/city2d-national-economy.js'),'utf8'),sandbox);
assert.deepEqual(JSON.parse(JSON.stringify(sandbox.XileEconomy.step(start))),one);

const unavailable = run({...start,firms:[{...firms[0],sealed:true},{...firms[0],city:1},
 {...firms[0],open:false}]});
assert.equal(unavailable.totals.sold,0);
assert.equal(unavailable.totals.unmet,3);
const poor = run({...start,households:[{...home,dailyExpense:36}]});
assert.equal(poor.households[0].arrears,6);
assert.equal(poor.totals.spent,0);
assert.equal(poor.totals.produced,0);
const broke = run({...start,firms:[{...firms[0],cash:3,stock:0},...firms.slice(1)]});
assert.equal(broke.totals.produced,0);
const limited = run({...start,firms:[...firms.slice(0,3),{...firms[3],capacity:1,unitCost:1}]});
assert.equal(limited.firms[0].stock,1);
assert.equal(limited.totals.produced,4);
const mixed = run({...start,households:[{...home,basket:[{sector:6,quantity:2},{sector:10,quantity:3}]}],
 firms:[...firms.slice(0,3),{...firms[3],stock:3},{...firms[0],price:5,stock:1}]});
assert.equal(mixed.totals.spent,16);
assert.equal(mixed.totals.sold,5);
const fair = run({...start,households:[home,{...home,id:'B'}]});
assert.equal(fair.households[1].spent,0);
assert.equal(run(fair).households[1].spent,24);
for (const patch of [{sector:0},{price:0},{stock:-1},{capacity:1.5},{city:63},{cash:NaN}])
 assert.throws(()=>step({...start,firms:[{...firms[0],...patch}]}));
assert.throws(()=>step({...start,households:[home,home]}));
assert.throws(()=>step({...start,households:[{...home,cash:Number.MAX_SAFE_INTEGER}]}));
assert.throws(()=>step({...start,households:[{...home,basket:[{sector:7,quantity:1}]}]}));
let national = {day:0,households:[],firms:[]};
for(let city=0;city<63;city++) {
 national.households.push({...home,city,id:String(city)});
 national.firms.push(...firms.map(f=>({...f,city})));
}
for(let d=0;d<60;d++) national = run(national);
assert.equal(national.day,60);
console.log('Economy: isolated household and four-stage supply checks passed, 63 cities × 60 days.');
