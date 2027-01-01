import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {territories} from '../../site/city2d-territories.js';
import {modelDailyFlows,buildTwoLayerEconomy,sumDistinctModelDays} from './world63-economy-two-layer.mjs';
const base=new URL('./offline-district-cycle/national-coverage/',import.meta.url);
const read=name=>readFileSync(new URL(name,base),'utf8');
const csv=(s)=>{const [header,...lines]=s.trimEnd().split('\n'),keys=header.split(',');return lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],keys[i].includes('摘要')||keys[i]==='核账规则'||keys[i]==='区代码'||keys[i]==='市'||keys[i]==='区'?v:Number(v)])))};
const days=csv(read('v17-days1-30.csv')),month=JSON.parse(read('v17-month-30.json')),workerd=JSON.parse(read('v17-workerd.json')),pockets=JSON.parse(read('v17-pockets-30.json'));
assert.equal(days.length,30);assert.equal(workerd.repeatedCloses,30);assert.equal(workerd.daily.length,30);
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
let prev='',seen=new Set();
for(const [i,r] of days.entries()){
 const w=workerd.daily[i];
 assert.equal(r.日序,i+1);assert.equal(w.day,i+1);assert.equal(r.核账规则,'c38-local-day-v17');
 assert.equal(r.前日区存档摘要,prev);assert.match(r.当日区存档摘要,/^[a-f0-9]{64}$/);assert.equal(seen.has(r.当日区存档摘要),false);prev=r.当日区存档摘要;seen.add(prev);
 assert.equal(r.当日核验区数,296);assert.equal(r.期初逐户比对区数,296);
 assert.equal(r.人口,25000000);assert.equal(r.家庭,13227834);
 assert.equal(r.工资,w.paid);assert.equal(r.家庭净消费,w.spent);assert.equal(r.当日在职,w.employed);assert.equal(r.出勤,w.worked);
 assert.equal(r.家庭期末余额,r.家庭期初余额+r.工资-r.缴费+r.养老金+r.收入补助+r.居民返还-r.家庭净消费);
 assert.equal(r.单位期末余额,r.单位期初余额+r.家庭净消费-r.工资-r.生产税);
}
assert.equal(sum(days,'工资'),month.flows.earned);assert.equal(sum(days,'居民返还'),month.flows.residentReturn);
assert.equal(sum(days,'养老金'),month.flows.pensions);assert.equal(sum(days,'收入补助'),month.flows.incomeSupport);assert.equal(sum(days,'缴费'),month.flows.contributions);
assert.equal(month.national.periodIncome,month.flows.earned+month.flows.residentReturn+month.flows.pensions+month.flows.incomeSupport-month.flows.contributions);
assert.equal(month.national.periodIncome,workerd.replayedMonth.periodIncome);
assert.ok(Math.abs(month.national.gini-workerd.replayedMonth.gini)<1e-12);
assert.equal(pockets.cities.length,63);assert.equal(new Set(pockets.cities.map(c=>c.city)).size,63);
for(const k of ['people','gross','deduction','net','spent','openingPocket','pocket'])assert.equal(sum(pockets.cities,k),pockets.total[k]);
assert.equal(pockets.total.gross,days[29].工资);assert.equal(pockets.total.net,days[29].工资-days[29].缴费);assert.equal(pockets.total.spent,days[29].家庭净消费);
// The published v17 files do not contain every daily public district row.
// Use the actual district geography and real national daily figures, with
// intentionally synthetic allocation of flows for this aggregation-only
// test. Do not publish the test rows as actual model district activity.
const geos=csv(read('districts.csv')),districts=territories.filter(t=>t.tier==='district');
assert.equal(geos.length,296);
const modelRoot=workerd.build.root,epoch=100000000,dayMs=86400000;
const fields=['population','households','employed','employedNow','jobseekers','minor','retired',...modelDailyFlows];
const modelTotals=r=>({population:r.人口,households:r.家庭,employed:r.开局在职,employedNow:r.当日在职,jobseekers:r.求职,minor:r.未成年,retired:r.退休龄,
 worked:r.出勤,resting:r.轮休,paidShifts:r.获薪班次,newHires:r.新聘,separations:r.离岗,commuteLegs:r.往返通勤段,busRiders:r.公交乘客,shoppers:r.采购人,earned:r.工资,spent:r.家庭净消费,
 bought:r.家庭购入包,portions:r.进食份,hungry:r.零餐人数,unmet:r.缺餐份,unaffordable:r.买不起份,stockGap:r.缺货份,pensions:r.养老金,incomeSupport:r.收入补助,contributions:r.缴费,
 workMeals:r.工作餐份,schoolMeals:r.学校餐份,homeCooked:r.自炊份,restaurantMeals:r.堂食份,deliveryMeals:r.外卖份,deliveries:r.外卖单,communityMeals:r.社区餐份,mealOrders:r.晚餐订单,
 mealSales:r.餐食及生鲜原价,mealAid:r.实际减免,aidHomes:r.获减免户,packSales:r.零售包货款});
const frames=days.map((r,i)=>{
 const totals=modelTotals(r);
 const rows=districts.map((d,j)=>{
  const g=geos.find(x=>x.区代码===d.id);
  assert.ok(g);
  return {district:d.id,...Object.fromEntries(fields.map(k=>[k,j===0?totals[k]:0])),
   population:g.人口,households:g.家庭,minor:g.未成年,retired:g.退休龄};
 });
 return {schema:'xl5-model-economic-frame-v1',modelOnly:true,formal:false,root:modelRoot,epochId:'national-initial-world.formal.v2',epochAt:epoch,worldVersion:i+2,
 day:i+1,through:epoch+(i+1)*dayMs,seal:workerd.daily[i].hash,previousSeal:i?workerd.daily[i-1].hash:null,publicHash:'a'.repeat(64),rows,totals,
 nationalClose:{openingCash:r.家庭期初余额,cash:r.家庭期末余额,openingBusiness:r.单位期初余额,businessCash:r.单位期末余额,
 productionTax:r.生产税,residentReturn:r.居民返还,inventory:r.商店期末库存包,sent:r.调出包,received:r.调入包,freightPaid:r.调入支出,freightEarned:r.调出收入},
 lastMonth:i===29?workerd.replayedMonth:null};
});
const closed=sumDistinctModelDays(frames,territories);
assert.equal(closed.distinctDays,30);assert.equal(closed.periodIncome,month.national.periodIncome);
assert.equal(closed.regions.find(r=>r.id==='YD').earned,month.flows.earned);
assert.equal(sumDistinctModelDays([...frames.slice(0,29),frames[28]],territories),null);
assert.equal(sumDistinctModelDays(frames.map((r,i)=>i===15?{...r,seal:frames[14].seal}:r),territories),null);
const head={epochId:frames[29].epochId,epochAt:epoch,worldVersion:100,worldMs:epoch+31*dayMs};
const formal={schema:'xl5-regional-observed-ledger-v1',readOnly:true,visibility:'owner',...head,basis:'recorded-world-ms-30-day-window',elapsedClockVerified:false,formalMonthSettled:false,period:{index:1},regions:territories.map(t=>({id:t.id,parentId:t.parentId,tier:t.tier,observations:t.id==='YD'?[{metric:'manufacturing-production',entries:1190}]:[]}))};
const view=buildTwoLayerEconomy(head,{territories,model:frames[29],formal});
assert.equal(view.model.selected.population,25000000);assert.equal(view.model.selected.earned,days[29].工资);
assert.equal(view.formal.selected.observations[0].entries,1190);assert.equal(view.crossCohortTotal,null);assert.equal(view.formalGdpCents,null);
assert.equal(view.model.selected.rentPaid,null);assert.equal(view.model.lastCompletedIncomeMonth.periodIncome,month.national.periodIncome);
assert.equal(buildTwoLayerEconomy({...head,epochAt:epoch+1},{territories,model:frames[29],formal}).model.available,false);
console.log('PASS: exact v17 30-day SQLite/Workerd source fixtures, per-day and monthly wage/consumption/closing cash, city pocket reconciliation, distinct closure anti-replay, four-level aggregation test, separate #1480 and no fabricated formal/GDP/rent');

// Historical regression definitions only. Do not interpret fixture rows as official site data.
assert.equal(view.formal.periodBasis,'recorded-world-ms-30-day-window');
assert.equal(view.formal.elapsedClockVerified,false);
assert.equal(view.formal.formalMonthSettled,false);
assert.equal(view.model.lagGameMs,null);
const fromDistrict=buildTwoLayerEconomy(head,{territories,model:frames[29],formal,area:districts[0].id});
assert.equal(fromDistrict.model.selected.id,districts[0].id);
assert.equal(fromDistrict.formal.regions.length,372);
assert.deepEqual(fromDistrict.model.nationalClose,view.model.nationalClose);
assert.deepEqual(fromDistrict.model.lastCompletedIncomeMonth,view.model.lastCompletedIncomeMonth);
const wrongParent={...formal,regions:formal.regions.map(r=>r.id===districts[0].id?{...r,parentId:'foreign-city'}:r)};
assert.equal(buildTwoLayerEconomy(head,{territories,model:frames[29],formal:wrongParent}).formal.available,false);
assert.equal(buildTwoLayerEconomy(head,{territories,model:frames[29],formal:{...formal,formalMonthSettled:true}}).formal.available,false);
assert.equal(buildTwoLayerEconomy(head,{territories:territories.map(t=>t.tier==='federal'?{...t,parentId:t.id}:t),formal,model:frames[29]}),null);
assert.equal(sumDistinctModelDays(frames.map((r,i)=>i===15?{...r,worldVersion:frames[14].worldVersion-1}:r),territories),null);
assert.equal(buildTwoLayerEconomy(head,{territories,formal,model:{...frames[29],lastMonth:{...frames[29].lastMonth,gini:10}}}).model.lastCompletedIncomeMonth,null);
