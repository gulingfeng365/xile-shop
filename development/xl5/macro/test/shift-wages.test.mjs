import test from 'node:test';
import assert from 'node:assert/strict';
import {districtRates,monthWages,shiftSlice,rules} from '../src/shift-wages.mjs';
import {minimum,median} from '../src/basket.mjs';
import {shiftPay,prorate} from '../src/money.mjs';

const rows=['services','manufacturing','construction','agriculture'].map((industry,k)=>({
  district:'test',industry,salaries:[minimum,median+k,820000,910000,1120000]
}));
const params={variant:'joint',rows};
test('PLN rates are mandatory for all twelve sectors, no legacy fallback',()=>{
  const rates=districtRates(params).get('test');
  assert.equal(rates.length,60);assert.equal(rates[7*5+1],median+1);
  assert.equal(rules.legacyFallback,false);
  for(const x of [{...params,variant:'physical'},{rows:rows.slice(0,3),variant:'joint'},
    {...params,rows:[...rows,rows[0]]},{...params,rows:rows.map(r=>({...r,salaries:[12,14,16,18,20]}))}])
    assert.throws(()=>districtRates(x));
  assert.throws(()=>shiftSlice(1200,1));
});
test('44 shifts distribute the final cent once, a new grade carries the accrued fraction',()=>{
  for(const wage of [minimum,median,961837]){
    let gross=0,n=0;
    for(let i=1;i<=44;i++){
      const q=shiftSlice(wage,1,n);
      n=q.numerator;gross+=q.gross;
      assert.equal(gross,shiftPay(wage,i));
    }
    assert.equal(gross,wage);
    assert.equal(shiftSlice(wage,0,n).gross,0);
  }
  const a=shiftSlice(minimum,1),b=shiftSlice(median,2,a.numerator);
  assert.equal(a.gross+b.gross,prorate(minimum+2*median,1,44));
  assert.throws(()=>shiftSlice(median,3));
});
test('only actual shifts are valued, rests, substitutes and repeated days reconcile',()=>{
  const payroll=monthWages(districtRates(params).get('test'),3);
  const book={sector:[0,7],role:[0,1]};
  const row=day=>({report:{day,worked:2,temporary:1,paidShifts:3},
    flags:[4,12,8],events:[32,16,0],careers:{holders:[1,2],relief:[3,0]}});
  assert.throws(()=>payroll.close(()=>{}));
  assert.throws(()=>payroll.day(book,row(2)));
  const invalid=row(1);invalid.careers.relief[0]=2;
  assert.throws(()=>payroll.day(book,invalid));
  let debits=0;
  for(let i=1;i<=30;i++){
    const sample=row(i);
    if(i>22){sample.report.paidShifts--;sample.events[1]=0}
    debits+=payroll.day(book,sample).gross;
    assert.throws(()=>payroll.day(book,sample));
  }
  const received=[];
  const sums=payroll.close((i,gross,shifts)=>received.push([gross,shifts]));
  assert.deepEqual(sums,{gross:debits,workers:2,paid:82});
  assert.deepEqual(received,[[0,0],[shiftPay(median+1,52),52],[shiftPay(minimum,30),30]]);
});

test('later month uses the next absolute game day, never a second copy of day one',async()=>{
  const {payPeriod,isolatedSnapshot}=await import('../fixtures/life-sample.mjs');
  const table=districtRates(params).get('test');
  const book={sector:[0],role:[0]};
  const row=day=>({report:{day,worked:1,temporary:0,paidShifts:1},
    flags:[12],events:[0],careers:{holders:[1],relief:[0]}});
  for(const n of [2,3]){
    const p=payPeriod(n),pay=monthWages(table,1,p.offset);
    assert.equal(p.prior,payPeriod(n-1).digest);
    assert.throws(()=>pay.day(book,row(1)));
    assert.throws(()=>pay.day(book,row(p.offset)));
    for(let d=p.offset+1;d<=p.end;d++)assert.equal(pay.day(book,row(d)).day,d);
    assert.equal(pay.close(()=>{}).gross,shiftPay(minimum,30));
    assert.throws(()=>pay.day(book,row(p.end+1)));
  }
  for(const n of [-1,0,1.5,4,undefined])assert.throws(()=>payPeriod(n));
  for(const n of [-30,1,29,31,Number.MAX_SAFE_INTEGER])assert.throws(()=>monthWages(table,1,n));
  assert.throws(()=>isolatedSnapshot('fixtures/pay-replay.mjs'));
});

test('90 original closes form three complete and distinct 30-day gross wage accruals',async()=>{
  const {default:q}=await import('../evidence/shift-quarter.json',{with:{type:'json'}});
  const {default:p}=await import('../evidence/paid-month.json',{with:{type:'json'}});
  const {payPeriod}=await import('../fixtures/life-sample.mjs');
  assert.equal(q.formal,false);assert.equal(q.unit,p.unit);assert.equal(q.calibration,p.calibration);
  assert.equal(q.periods.length,3);assert.deepEqual(q.periods[0].days,p.days);
  const seen=new Set();
  for(const [i,m] of q.periods.entries()){
    const period=payPeriod(i+1);
    assert.equal(m.month,i+1);assert.equal(m.head,period.digest);assert.equal(m.source,period.revision);
    assert.equal(m.days.length,30);assert.equal(m.days.at(-1).digest,period.digest);
    for(const [j,d] of m.days.entries()){
      assert.equal(d.day,period.offset+j+1);assert.match(d.digest,/^[0-9a-f]{64}$/);seen.add(d.digest);
      assert.ok(d.people<=m.payees&&d.temporary<=d.people&&d.people<=d.paidShifts&&d.paidShifts<=2*d.people);
      assert.ok(d.gross>=shiftPay(minimum,d.paidShifts)-d.people);
    }
    assert.equal(m.gross,m.days.reduce((n,d)=>n+d.gross,0));
    assert.equal(m.shifts,m.days.reduce((n,d)=>n+d.paidShifts,0));
  }
  assert.equal(seen.size,90);assert.equal(q.shifts,1568595076);assert.equal(q.gross,27661527091655);
  for(const k of ['gross','shifts'])assert.equal(q[k],q.periods.reduce((n,m)=>n+m[k],0));
});
