import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox} from './preview.mjs';
import {act,create,quote,view} from './model.mjs';
import {runErrands} from './daybook.mjs';
import {readState,writeState} from './storage.mjs';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {address} from '../../site/city2d-jobs.js';
import {newBlankPlayer} from './player-shape.mjs';

const npc=identity('civic-145'),city=npc.city,store=city*12+6,supplier=city*12+7;
const midnight=16*3600000;
const owner='isolated-bakery-owner',supplierOwner='isolated-mill-owner',driver='isolated-staff',unrelated='isolated-neighbour';
function arrival(){
 for(let at=midnight;at<midnight+86400000;at+=50000)
  if(routinePhase(npc,at).index===3&&routinePhase(npc,at-50000).index===2)return at;
 assert.fail('missing actual bakery errand');
}
test('same bakery has monetary procurement and sales records, but neither proves the cost of its sold unit',
 {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const at=arrival(),cases=[];
 for(const [oldUnits,expectedOutput] of [[8,2],[7,3]]){
  const s=create(at-1),bakery=s.firms[store],mill=s.firms[supplier],patron=s.npcs[npc.index],env=sandbox();
  t.after(()=>env.db.close());
  bakery.owner=owner;bakery.stock=oldUnits;bakery.tuned=expectedOutput===3;mill.owner=supplierOwner;
  const spot={room:address(city,7).id+':1',x:420,y:480};
  s.people[driver]={...newBlankPlayer(),certificates:{[supplier+'-0']:true}};
  const send=(type,fields={})=>act(s,driver,{type,...fields},null,spot);
  send('apply',{firm:supplier,role:0});send('start');send('duty');
  const before={supplierCash:mill.cash,supplierStock:mill.stock,cash:bakery.cash,stock:bakery.stock,treasury:s.treasury,funds:patron.funds};
  assert.equal(send('deliver',{firm:store}),0,'these are company postings, not player-bank postings');
  assert.equal(mill.cash,before.supplierCash+30);assert.equal(mill.stock,before.supplierStock-1);
  assert.equal(bakery.cash,before.cash-32);assert.equal(s.treasury,before.treasury+2);
  assert.equal(bakery.stock,before.stock+expectedOutput);assert.equal(bakery.stock,10);
  const price=quote(bakery);
  for(const [i,n] of s.npcs.entries())if(i!==npc.index)delete n.plan;
  assert.equal(runErrands(s,at-1,at+1,quote),true);
  assert.equal(bakery.stock,9);assert.equal(bakery.cash,before.cash-32+price);assert.equal(patron.funds,before.funds-price);
  s.now=at; // This narrow fixture exercises the normal snapshot format, not a new write path.
  env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const {state}=await readState(env.XILE_DB);
  const mine=view(state,owner,[city]).firms[store],other=view(state,unrelated,[city]).firms[store];
  assert.equal(other.dispatchReceipts,undefined,'only current operator sees their dispatch history');
  assert.equal(mine.dispatchReceipts.length,1);
  assert.equal(mine.dispatchReceipts[0].amount,32);assert.equal(mine.dispatchReceipts[0].output,expectedOutput);
  assert.deepEqual(Object.keys(mine.dispatchReceipts[0]).sort(),['amount','at','direction','output','partner','product','units']);
  assert.deepEqual(Object.keys(state.firms[store].lastReceipt).sort(),['at','name','price']);
  assert.deepEqual(Object.keys(state.npcs[npc.index].receipt).sort(),['at','place','price','sector']);
  cases.push({oldUnits,expectedOutput,procurementCashOut:32,sale:state.firms[store].lastReceipt.price,stock:mine.stock,cash:mine.cash});
 }
 // The same valid quantity and money balances can have different stock
 // formation. Even the input/production receipt is not linked to the sale.
 assert.equal(cases[0].stock,cases[1].stock);
 assert.equal(cases[0].sale,cases[1].sale);assert.equal(cases[0].cash,cases[1].cash);
 console.log(JSON.stringify(cases));
});
