import test from 'node:test';
import assert from 'node:assert/strict';
import {charge,cashTiming} from '../src/household-cash.mjs';
import prices from '../evidence/impact.json' with {type:'json'};

test('adult bill never overdraws, exact remainder, positive balances protected when affordable',()=>{
  for(const initial of [[0],[1,20],[13,44,77],[0,80,51,2],[350,294,10,128]]){
    const sum=a=>a.reduce((n,x)=>n+x,0);
    for(let due=0;due<=sum(initial)+1;due++){
      const values=initial.slice(),before=sum(values),gap=charge(values,values.length,due);
      assert.equal(gap,Math.max(0,due-before));assert.equal(before+gap,sum(values)+due);
      assert.ok(values.every((q,i)=>Number.isSafeInteger(q)&&q>=0&&q<=initial[i]));
      if(before>=due+initial.filter(Boolean).length)
        assert.equal(values.filter(Boolean).length,initial.filter(Boolean).length);
    }
  }
  for(const bad of [-1,.5,2**53,NaN])assert.throws(()=>charge([200],1,bad));
  assert.throws(()=>charge([5,-2],2,1));assert.throws(()=>charge([2],2,2));
});

function small(){
  const city=prices.cities[0].id;
  const data={receipt:{digest:'a',unit:'cent-v2'},verify:r=>r.digest==='a',cities:[city],
    adultShare:(x,n,i)=>Math.floor(x/n)+Number(i<x%n),
    homes:{size:[2,1],kids:[1,0],older:[0,1],young:[1,0],city:[0,0],
      working:[1,0],gross:[580600,0],cashWeight:[1,20]},
    slots:[{district:'d',firstHome:0,flags:[1,4,2],rest:[0,1,0],families:[0,2,3],records:[0,580600*64+44,0]}]};
  const flow={wages:580600,deductions:116120,returns:60000,householdSurplus:0,disposable:524480,
    opening:[630000],consumption:710000,closing:[444480]};
  const posted={formal:false,unit:'cent-v2',digest:'a',clock:'2026-01',rows:[
    {city,district:'d',adults:2,opening:630000,net:464480,charges:116120,debited:580600,closing:1094480,paid:1}]};
  return {data,flow,posted};
}
const run=({data,flow,posted})=>cashTiming(data,flow,prices.cities,posted);
test('an employed adult on rest at month end receives the 44 earlier shifts; missed early bills remain visible',()=>{
  const q=run(small());
  assert.equal(q.total.restingPaid,1);assert.equal(q.total.resting,1);
  assert.equal(q.total.paid,1);assert.equal(q.total.foodTimingHomes,1);
  assert.equal(q.total.restZeroBeforePay,1);assert.equal(q.total.restZeroAfterPay,0);
  assert.equal(q.total.children,1);assert.equal(q.total.net,464480);
  assert.equal(q.total.afterEssentials-q.unassignedPurchases+q.retained,q.poolClosing);
  for(const bad of [q=>q.posted.rows[0].net++,q=>q.flow.closing[0]++,q=>q.data.slots[0].rest[0]=1,
    q=>q.posted.digest='wrong',q=>q.posted.formal=true,q=>q.data.slots[0].records[0]=1]){
    const input=small();bad(input);assert.throws(()=>run(input));
  }
});

test('296 district receipts reaggregate to each of the original 63 cities and the #26 pool, no estimate posted twice',async()=>{
  const {default:q}=await import('../evidence/household-cash.json',{with:{type:'json'}});
  const {default:p}=await import('../evidence/paid-month.json',{with:{type:'json'}});
  const {default:posted}=await import('../evidence/payroll-posted.json',{with:{type:'json'}});
  const {total:t}=q;
  assert.equal(q.formal,false);assert.equal(q.digest,posted.digest);assert.equal(q.digest,p.receipt.digest);
  assert.deepEqual(q.distribution,p.households[0].income);
  assert.equal(new Set(q.districts.map(x=>x.district)).size,296);
  assert.equal(new Set(q.cities.map(x=>x.id)).size,63);
  assert.equal(t.people,25000000);assert.equal(t.children,5823567);assert.equal(t.homes,13227834);
  assert.equal(t.resting,1782464);assert.equal(t.restingPaid,t.resting);assert.equal(t.adultsBelowOne,0);
  assert.equal(t.foodTimingHomes,0);assert.equal(t.earlyShortHomes,0);assert.equal(t.essentialShortHomes,0);
  assert.equal(t.rentShortHomes,10920);
  assert.deepEqual(q.cities.filter(c=>c.rentShortHomes).map(c=>c.id),['YD-XL-XLC']);
  for(const k of Object.keys(t)){
    assert.equal(t[k],q.cities.reduce((n,c)=>n+c[k],0));
    for(const c of q.cities)assert.equal(c[k],q.districts.filter(d=>d.city===c.id).reduce((n,d)=>n+d[k],0));
  }
  for(const d of q.districts){
    const prior=posted.rows.find(r=>r.district===d.district);
    assert.equal(d.net,prior.net);assert.equal(d.tax,prior.charges);assert.equal(d.paid,prior.paid);
    assert.equal(d.adults,prior.adults);assert.equal(d.opening,prior.opening);
    assert.equal(d.opening+d.net+d.pensions+d.support-d.essentials+d.essentialGap,d.afterEssentials);
    assert.equal(d.afterEssentials-d.rent+d.rentGap,d.afterRent);
  }
  assert.equal(t.afterEssentials+q.retained-q.unassignedPurchases,p.firms.flow.closing[0]);
  assert.equal(t.essentials+q.unassignedPurchases,p.firms.flow.consumption);
  assert.doesNotMatch(JSON.stringify(q),/"(worker|slot|account|alias|actor|holder)"\s*:/);
});
