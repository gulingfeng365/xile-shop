import test from 'node:test';
import assert from 'node:assert/strict';
import {cents,add,formatCents,prorate,shiftPay,reversal,priceForDays,inCents,legacyView,previewUpgrade,monetary} from '../src/money.mjs';

test('half-cent rounds up once and never relies on a floating point currency',()=>{
  assert.deepEqual(['0','0.005','1.0049','1.005','7574.76'].map(cents),[0,1,100,101,757476]);
  assert.equal(formatCents(-4),'-0.04');
  assert.equal(prorate(1271,6,12),636);
  assert.equal(priceForDays(60_00,7,31),26571);
  assert.equal(priceForDays(60_00,7,28),24000);
  for(const v of ['-0.5','1e5','1.',' 1','2,8',1.005,'90071992547409.915'])assert.throws(()=>cents(v));
  assert.throws(()=>add(Number.MAX_SAFE_INTEGER,1));
  assert.throws(()=>prorate(10,1,0));
});
test('44 paid shifts settle the exact month independently of how attendance is grouped',()=>{
  for(const w of [480600,757476,0,1,100000001]){
    const paid=Array.from({length:44},(_,i)=>shiftPay(w,1,i));
    assert.equal(add(...paid),w);
    assert.ok(Math.max(...paid)-Math.min(...paid)<=1);
    assert.equal(shiftPay(w,0),0);
    assert.equal(shiftPay(w,23)+shiftPay(w,21,23),w);
    assert.equal(shiftPay(w,88),w*2);
  }
  assert.throws(()=>shiftPay(1,1.2));
});
test('partial refunds reverse the original discounted charge to the last cent',()=>{
  const line={paidCents:4343,quantity:3};
  assert.equal(reversal(line,0,1)+reversal(line,1,2),-4343);
  assert.throws(()=>reversal(line,2,2));
});
test('old/v2 snapshots are read exactly once and pure redenomination is reversible',()=>{
  const fields={...Object.fromEntries(monetary.map((k,i)=>[k,i+1])),history:-123,rateBps:1199,shares:5,units:20,periodDays:31};
  const old={businessId:'receipt_A',unit:'major-v1',denomination:1,fields};
  for(const factor of [1,10,100]){
    const [n]=previewUpgrade([old,old],factor);
    assert.deepEqual(previewUpgrade([n,old],factor),[n]);
    assert.deepEqual(legacyView(n),old);
    assert.deepEqual(inCents(n),inCents(old));
    for(const key of monetary)assert.equal(n.fields[key],old.fields[key]*100*factor);
    assert.equal(n.fields.price*old.fields.wages,old.fields.price*n.fields.wages);
    assert.equal(n.fields.instalment*old.fields.wages,old.fields.instalment*n.fields.wages);
    assert.equal(n.fields.taxThreshold,old.fields.taxThreshold*100*factor);
    assert.deepEqual([n.fields.shares,n.fields.units,n.fields.rateBps,n.fields.periodDays],[5,20,1199,31]);
    const changed=structuredClone(n);changed.fields.price++;
    assert.throws(()=>legacyView(changed),/exactly/);
    assert.throws(()=>previewUpgrade([old,changed],factor),/conflicting/);
  }
  assert.throws(()=>inCents({...old,unit:'unknown'}));
  for(const fields of [{debt:-3},{untyped:1},{balance:Number.MAX_SAFE_INTEGER}])
    assert.throws(()=>inCents({...old,fields}));
});
