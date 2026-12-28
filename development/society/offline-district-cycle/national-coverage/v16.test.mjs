import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const json=name=>JSON.parse(file(name));
function data(){
 const [first,...a]=file('v16-days1-30.csv').trimEnd().split('\n');
 const [second,...b]=file('v16-days31-90.csv').trimEnd().split('\n');
 assert.equal(first,second);
 const keys=first.split(',');
 return [...a,...b].map(line=>{
  const values=line.split(',');
  assert.equal(values.length,keys.length);
  return Object.fromEntries(keys.map((k,i)=>[k,k.includes('摘要')||!i?values[i]:Number(values[i])]));
 });
}
test('all 90 isolated v16 days reconcile with both adjacent closing books and all three household reports',()=>{
 const rows=data();
 assert.equal(rows.length,90);
 let prior='',cash=2614527483,business=10376471600,net=0,missing=0;
 for(const [index,r] of rows.entries()){
  assert.equal(r.核账规则,'c38-local-day-v16');
  assert.equal(r.日序,index+1);
  assert.deepEqual([r.人口,r.家庭,r.市,r.区,r.聚居点,r.当日核验区数,r.期初逐户比对区数],
   [25000000,13227834,63,296,18138,296,296]);
  assert.equal(r.前日区存档摘要,prior);
  assert.match(r.当日区存档摘要,/^[0-9a-f]{64}$/);
  assert.equal(r.家庭期初余额,cash);assert.equal(r.单位期初余额,business);
  assert.equal(r.养老金+r.收入补助,r.缴费);
  assert.equal(r.生产税,r.居民返还);
  assert.equal(r.家庭期末余额,cash+r.工资+r.居民返还-r.家庭净消费);
  assert.equal(r.家庭期末余额+r.单位期末余额,cash+business);
  assert.equal(r.有餐人数,r.人口);assert.equal(r.零餐人数,0);
  assert.equal(r.缺餐份,r.买不起份);
  assert.equal(r.缺餐份+r.进食份,2*r.人口-r.未成年);
  net+=r.工资+r.居民返还;
  missing+=r.缺餐份;
  prior=r.当日区存档摘要;cash=r.家庭期末余额;business=r.单位期末余额;
  if(r.日序%30===0){
   const n=r.日序,month=json('v16-month-'+n+'.json'),gap=json('v16-gap-'+n+'.json');
   for(const q of [month,gap]){
    assert.equal(q.headsSha256,prior);assert.equal(q.formal,false);assert.equal(q.day,n);
    assert.equal(q.policy,r.核账规则);
   }
   assert.equal(month.openingHeadsSha256,n>30?rows[n-31].当日区存档摘要:null);
   assert.equal(month.national.periodIncome,net);assert.equal(month.national.zeroIncomePeople,0);
   assert.equal(gap.affected.first,0);assert.equal(gap.affected.second,r.缺餐份);
   assert.equal(gap.districtStock.inStock.second,r.缺餐份);
   assert.equal(missing,[5721499,18870058,19688117][n/30-1]);
   net=0;missing=0;
  }
 }
});

test('workerd v16 replays all 30 closed days and the month, comparing independent national totals',()=>{
 const daybook=data(),worker=json('v16-workerd.json'),month=json('v16-month-30.json');
 assert.equal(worker.formal,false);assert.equal(worker.build.formal,false);
 assert.equal(worker.build.policy,month.policy);
 assert.equal(worker.build.districts,worker.groupsPerDay*8);
 assert.equal(worker.build.districts*worker.days,8880);
 assert.equal(worker.repeatedCloses,30);
 assert.equal(worker.daily.length,30);
 assert.equal(new Set(worker.daily.map(r=>r.hash)).size,30);
 for(const [i,r] of worker.daily.entries()){
  const x=daybook[i];
  assert.match(r.hash,/^[0-9a-f]{64}$/);
  assert.deepEqual([r.day,r.employed,r.worked,r.retailSupport,r.paid,r.spent,r.hungry],
   [x.日序,x.当日在职,x.出勤,x.其中零售服务代班,x.工资,x.家庭净消费,x.零餐人数]);
 }
 const q=worker.replayedMonth;
 assert.equal(q.day,month.day);
 for(const k of ['people','households','zeroIncomePeople','periodIncome'])assert.equal(q[k],month.national[k]);
 for(const k of ['mean','median','gini','s80s20','poverty'])
  assert.ok(Math.abs(q[k]-month.national[k])<1e-8,k);
 assert.doesNotMatch(JSON.stringify(worker),/"(members|query|answer|local|family)"\s*:/);
});
