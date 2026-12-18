import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Test-only reconciliation oracle. This is not a product report or ledger.
function classifyFixture(events, costOfSoldStock) {
 const totals={sales:0,tax:0,prepaidPurchases:0,capital:0,loanPrincipal:0,internalNet:0};
 for (const {kind,amount} of events) totals[kind]+=amount;
 const {sales,tax,internalNet}=totals;
 if(internalNet!==0) throw Error('unmatched internal payment');
 return {...totals,afterTaxBeforeCost:sales-tax,
  profit:costOfSoldStock===null?null:sales-tax-costOfSoldStock};
}

test('enterprise cash flows cannot stand in for period profit',()=>{
 const source=readFileSync(new URL('../development/society/enterprise.mjs',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('function entry('),source.indexOf('// Reuse the payroll'));
 const {sale,receive}=vm.runInNewContext(code+'\n({sale,receive})');

 // A 48-coin order moves 36 to the supplier and 12 to the carrier.
 // At a combined scope these are all legs of one internal payment.
 const internal=[{kind:'internalNet',amount:-48},{kind:'internalNet',amount:36},{kind:'internalNet',amount:12}];
 assert.throws(()=>classifyFixture(internal.slice(0,2),null),/unmatched internal payment/);
 const q={cash:100,price:32,stock:1,sales:0,journal:[],delivery:{source:'fixture',due:200}},s={treasury:0};
 q.cash+=60+500; // Separate financing fixtures, not sales.
 q.cash-=48;
 sale(s,q);
 assert.deepEqual([q.cash,q.stock,q.sales,s.treasury],[641,0,1,3]);
 assert.equal(receive(q,199),false);
 assert.equal(receive(q,200),true);
 assert.deepEqual([q.cash,q.stock,q.delivery],[641,6,undefined]);

 const events=[...internal,{kind:'sales',amount:32},{kind:'tax',amount:s.treasury},
  {kind:'prepaidPurchases',amount:48},{kind:'capital',amount:60},{kind:'loanPrincipal',amount:500}];
 assert.deepEqual(classifyFixture(events,null),{
  sales:32,tax:3,prepaidPurchases:48,capital:60,loanPrincipal:500,internalNet:0,
  afterTaxBeforeCost:29,profit:null
 });
});
