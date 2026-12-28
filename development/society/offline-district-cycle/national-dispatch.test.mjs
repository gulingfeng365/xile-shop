// CITY_NATIONAL=1 node --test national-dispatch.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {simulateDistrict} from './national-kernel.mjs';
import {incomeByDistrict} from './national-savings.mjs';
import {orderCost} from '../../../site/city2d-enterprise.js';

const national=process.env.CITY_NATIONAL==='1';
const layout=national?await nationalLayout():null,incomes=national?await incomeByDistrict():null;

// These exporters exhausted their own shelves during the original day-six
// and day-twelve runs. Rebuild a local checkpoint instead of depending on
// a particular day's wallet balances, menu, warehouse size or sales mix.
// The kernel consumes an already booked load. Fleet, route and buyer
// eligibility are separately exercised by national-supply.test.mjs.
for(const id of ['YD-XL-03-D05','YD-HT-02-D04','YD-YL-02-D05','YD-BC-02-D01']){
 test('one outgoing batch crossing the daily reserve triggers paid food shifts in '+id,{skip:!national},()=>{
  const k=layout.findIndex(d=>d.district===id),d=layout[k];
  const origin=populationIndexInfo().districts[k].ordinalFirst;
  const book=openingRoster(d);
  Object.assign(book,planWorksites(d,book));
  const batch=6;
  function run(day,prior,sent){
   const move={sent,received:0,freightPaid:0,freightEarned:sent/batch*orderCost};
   return simulateDistrict(d,book,day,prior,incomes.get(id),origin,{moves:new Map([[id,move]])},true);
  }

  let previous=run(1,null,0);
  for(let day=2;day<=14;day++){
   const p=previous.report,daily=Math.ceil((2*p.population-p.minor)/2);
   // No shortfall was visible at closing. A real outgoing batch must
   // be the only reason to ask the existing food workers for overtime.
   if(p.soldOut||p.inventory<daily||p.bought+p.kitchenPacks+p.sent>p.produced){
    previous=run(day,previous,0);
    continue;
   }
   const safe=Math.floor((p.inventory-daily)/batch)*batch,sent=safe+batch;
   assert.ok(p.inventory-safe>=daily&&p.inventory-sent>=0&&p.inventory-sent<daily);
   const control=run(day,structuredClone(previous),safe);
   const dispatch=run(day,previous,sent);
   const r=dispatch.report,c=control.report;
   assert.equal(r.day,c.day);
   assert.equal(r.openingInventory,p.inventory);
   assert.equal(r.sent,sent);
   assert.equal(r.freightEarned-c.freightEarned,orderCost);
   assert.equal(r.worked,c.worked);
   assert.equal(r.employedNow,c.employedNow);
   assert.deepEqual(dispatch.careers.holders,control.careers.holders);
   assert.ok(r.paidShifts>c.paidShifts&&r.earned>c.earned);
   for(const [sector,roles] of r.tasks.entries()){
    if(![6,7,8,10].includes(sector))assert.deepEqual(roles,c.tasks[sector]);
   }
   assert.equal(r.stockGap,0);
   assert.equal(r.inventory+r.bought+r.kitchenPacks,p.inventory+r.produced-sent);
   assert.equal(r.businessCash+r.cash,r.openingBusiness+r.openingCash+r.freightEarned);
   return;
  }
  assert.fail('no well-supplied closing checkpoint for '+id);
 });
}
