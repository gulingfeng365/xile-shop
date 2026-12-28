import test from 'node:test';
import assert from 'node:assert/strict';
import {planPurchases,beforePay} from '../src/funded-families.mjs';
import prices from '../evidence/impact.json' with {type:'json'};

const city=prices.cities[0].id;
function sample(month=1){
  const receipt={formal:false,unit:'cent-v2',digest:'month'+month,sourceDays:30,month,gross:580600,
    previous:month>1?'month'+(month-1):undefined,population:3};
  const homes={size:[2,1],kids:[1,0],older:[0,1],young:[1,0],city:[0,0],working:[1,0],cashWeight:[1,20]};
  for(const k in homes)homes[k]=Uint8Array.from(homes[k]);
  homes.gross=new Uint32Array([580600,0]);
  return {homes,cities:[city],receipt,verify:q=>q===receipt,slots:[
    {district:'d',firstHome:0,families:new Uint32Array([0,2,3])}]};
}
const settlement=(month,start,paid)=>({month,wages:580600,deductions:116120,returns:60000,householdSurplus:0,
  disposable:524480,opening:[start],orders:[paid],paid:[paid],consumption:paid,closing:[start+524480-paid]});

test('pre-pay order limit keeps each reserve, no salary advance, no subsidy from a neighbour',()=>{
  assert.deepEqual(beforePay(0,12345,1),{essential:0,optional:0});
  assert.deepEqual(beforePay(9,400,2),{essential:9,optional:0});
  assert.deepEqual(beforePay(1155,400,2),{essential:400,optional:155});
  const data=sample(),start=630000,plan=planPurchases(data,prices.cities,start);
  assert.ok(plan.limit>0&&plan.limit<start);
  assert.throws(()=>plan.reconcile(settlement(1,start,plan.limit+1)),/settlement/);
  const one=plan.reconcile(settlement(1,start,plan.limit));
  assert.equal(one.report.total.shortHomes,1);
  assert.equal(one.report.total.emptyBeforePay,1);assert.equal(one.report.total.emptyAfterPay,0);
  assert.equal(one.carry.data[0],464480);
  assert.throws(()=>plan.reconcile(settlement(1,start,plan.limit)),/settlement/);
  assert.throws(()=>planPurchases(data,prices.cities,start,one.carry),/reopened/);
  const next=sample(2),open=one.report.total.closing;
  for(const change of [{month:0},{head:'other'},{layout:'changed'},{data:one.carry.data.slice().reverse()}])
    assert.throws(()=>planPurchases(next,prices.cities,open,{...one.carry,...change}),/carry/);
  assert.throws(()=>planPurchases(next,prices.cities,open+1,one.carry),/opening/);
  const second=planPurchases(next,prices.cities,open,one.carry);
  const two=second.reconcile(settlement(2,open,0));
  assert.equal(two.report.total.shortHomes,2);assert.equal(two.report.total.paid,0);
  assert.equal(two.carry.data[0],2*464480);
  assert.equal(two.report.openingSeal,one.report.closingSeal);
  assert.equal(two.report.total.opening,one.report.total.closing);
  assert.equal(two.report.total.closing,start+2*524480-plan.limit);
});

test('an unfunded first day is observable, old or replaced families cannot receive a carried balance',()=>{
  const a=sample(),p=planPurchases(a,prices.cities,0);
  assert.equal(p.limit,0);
  const first=p.reconcile(settlement(1,0,0));
  assert.equal(first.report.total.shortFoodHomes,2);
  const second=sample(2);
  second.homes.cashWeight.reverse();
  assert.throws(()=>planPurchases(second,prices.cities,524480,first.carry));
  assert.throws(()=>planPurchases(sample(3),prices.cities,524480,first.carry));
  assert.throws(()=>planPurchases({...a,verify:()=>false},prices.cities,0));
});

test('each released period traces every cent to 63 cities and the previous sealed household vector',async()=>{
  const {default:q}=await import('../evidence/funded-quarter.json',{with:{type:'json'}});
  const {default:base}=await import('../evidence/household-cash.json',{with:{type:'json'}});
  const {payPeriod}=await import('../fixtures/life-sample.mjs');
  assert.equal(q.formal,false);assert.equal(q.unit,'cent-v2');
  assert.deepEqual(q.runs.map(r=>r.policy),['retain','invest']);
  const [a,b]=q.runs.map(r=>r.months[0]);
  assert.deepEqual(a.homes,b.homes);assert.deepEqual(a.homes.income,base.distribution);
  assert.equal(a.homes.total.draws,6594859);
  assert.equal(a.firms.cash-b.firms.cash,a.firms.held);
  assert.equal(b.firms.transferred-a.firms.transferred,a.firms.held);
  assert.ok(a.firms.held>0);assert.equal(b.firms.held,0);
  for(const r of q.runs){
    assert.equal(r.months.length,3);
    for(const [i,{earnings:e,firms:f,homes:h}] of r.months.entries()){
      const period=payPeriod(i+1),t=h.total;
      assert.equal(e.head,period.digest);assert.equal(e.prior,period.prior);
      assert.equal(e.reference,period.revision);
      assert.equal(h.openingSeal,i?r.months[i-1].homes.closingSeal:null);
      assert.equal(t.opening,i?r.months[i-1].homes.total.closing:base.total.opening);
      assert.equal(e.gross,f.payroll);assert.equal(e.employees,f.employed);
      assert.equal(h.cities.length,63);assert.equal(t.people,25000000);assert.equal(t.homes,13227834);
      assert.deepEqual(h.cities.map(c=>c.id),base.cities.map(c=>c.id));
      for(const k in t)assert.equal(t[k],h.cities.reduce((n,c)=>n+c[k],0));
      for(const c of h.cities){
        assert.equal(c.bills,c.paidBills+c.shortAmount);assert.equal(c.opening+c.income,c.closing+c.paid);
        assert.ok(c.shortFoodHomes<=c.shortHomes&&c.paid<=c.opening);
      }
      assert.equal(t.shortHomes,0);assert.equal(t.shortAmount,0);assert.equal(t.shortFoodHomes,0);
      assert.equal(t.income,f.income);assert.equal(t.paid,f.paid);assert.equal(t.closing,f.closing);
      assert.equal(h.limit,h.essential+h.optional);assert.ok(t.paid<=f.orders&&f.orders<=h.limit&&h.limit<=t.opening);
    }
  }
  assert.doesNotMatch(JSON.stringify(q),/"(worker|slot|account|alias|actor|holder|data)"\s*:/);
});
