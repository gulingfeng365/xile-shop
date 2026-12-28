import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {policy,currentEdition,nameOf} from './national-editions.mjs';
import {historyCsv} from './national-history.mjs';

// A synthetic sequence for single-field fault injection. No private
// checkpoint, running simulation, service or log is needed for these tests.
const fixed={formal:false,cities:63,districts:296,settlements:18138,population:25000000,households:13227834,
 workingAge:16414576,minor:5823567,retired:2761857,employed:11791445,jobs:12678963,units:768678};
const base={...fixed,day:0,historicalEmployed:16088066,employedNow:fixed.employed,vacant:887518,
 worked:0,newHires:0,earned:0,spent:0,registeredEmployment:null};
function day(n){
 const worked=10106196,sent=n===1?0:6;
 const openingCash=2614527483+2*(n-1),openingBusiness=10376471600-2*(n-1);
 const stamp=i=>i.toString(16).padStart(64,'0');
 return {...fixed,policy,...(currentEdition>=15?{pensions:9000000,incomeSupport:1000000,contributions:10000000}:{}),headsSha256:stamp(n),previousHeadsSha256:n===1?null:stamp(n-1),retailSupport:0,
  day:n,complete:true,pending:0,reserved:3780,employedNow:fixed.employed,worked,
  walkOnly:worked-8,busRiders:8,busDenied:130,busLegs:16,temporary:0,jobseekers:fixed.workingAge-fixed.employed,
  students:0,inactive:0,newHires:0,promotions:0,transfers:0,separations:0,trained:0,
  resting:fixed.employed-worked,underfunded:0,unreachable:0,paidShifts:16000000,
  commuteLegs:2*worked,commuteMinutes:20*worked,crossSettlement:1000,earned:240000000,spent:240000000,
  bought:16000000,shoppers:11000000,portions:32000000,fedPeople:21000000,unmet:12176433,
  stockGap:0,unaffordable:12176433,soldOut:0,hungry:4000000,pantry:0,cash:openingCash+2,
  sharedPortions:0,donorHomes:0,giftPacks:0,jointPacks:0,productionTax:2,residentReturn:2,relievedHomes:1,
  workMeals:0,schoolMeals:0,communityMeals:0,restaurantMeals:0,deliveryMeals:0,deliveries:0,
  homeCooked:0,mealOrders:0,packSales:240000000,mealSales:0,mealAid:0,aidHomes:0,aidLimit:n===1?0:48000000,
  openingFresh:0,freshLeft:0,openingKitchen:0,kitchenLeft:0,kitchenPacks:0,produceCrates:0,
  advertised:0,produced:16100000,openingInventory:44176433+100000*(n-1),inventory:44176433+100000*n,businessCash:openingBusiness-2,
  openingCash,openingBusiness,sent,received:sent,freightPaid:8*sent,freightEarned:8*sent,
  longHungry:0,longWithWages:0,longWithoutWages:0,longWithNoIncome:0,longBenefitOnly:0,
  longWithJob:0,longWithoutJob:0,longMinor:0,longWorkingAge:0,longRetired:0,
  longBudgetOnly:0,longStockOnly:0,longMixed:0,
  audit:{allAccounts:true,verifiedBefore:true,verifiedReturnOrder:true,advanced:296,openingBalancesCompared:296}};
}
const jsonl=(...rows)=>rows.map(r=>JSON.stringify(r)).join('\n')+'\n';

test('90 contiguous days survive restart markers and CRLF; CSV only exports the fixed public columns',()=>{
 const rows=Array.from({length:90},(_,i)=>day(i+1));
 const plain=historyCsv([jsonl(base,...rows)]);
 for(const row of rows)Object.assign(row,{rss:1234,ms:56789,debug:'private household data'});
 const a=jsonl(base,...rows.slice(0,30)),b=jsonl({...base},...rows.slice(30));
 assert.equal(historyCsv([a,b]),plain);
 assert.equal(historyCsv([(a+b).replaceAll('\n','\r\n')]),plain);
 const lines=plain.trimEnd().split('\n'),header=lines[0].split(',');
 assert.equal(lines.length,91);
 assert.equal(header.length,new Set(header).size);
 assert.ok(lines.every(s=>s.split(',').length===header.length));
 assert.ok(lines[90].startsWith(policy+',90,'));
 assert.match(lines[1],/,296,296$/);
 assert.doesNotMatch(plain,/private|rss|ms|debug/);
 assert.throws(()=>historyCsv([a]),/实际到第 30 日/);
});

test('a missing tail, duplicated date, altered baseline or unaudited replay cannot certify a series',()=>{
 const a=jsonl(base,day(1)),b=jsonl(base,day(2));
 for(const bad of [[a],[a,a],[a,b,b],[a,jsonl(base,day(3))],[jsonl(day(1),day(2))],
  [a,b.slice(0,-8)],[a,jsonl(base)],[jsonl(base,base,day(1),day(2))],
  [a,jsonl({...base,households:0},day(2))],[a,jsonl({...base,extra:1},day(2))],
  [a,jsonl({...base,policy:'c38-local-day-v10'},day(2))]])assert.throws(()=>historyCsv(bad,2));
 for(const field of Object.keys(day(2).audit)){
  const r=day(2);
  r.audit[field]=typeof r.audit[field]==='boolean'?false:295;
  assert.throws(()=>historyCsv([a,jsonl(base,r)],2),/全区逐户核验/);
 }
});

test('accounting catches invalid jobs, attendance, wages, transfers, lost stock, broken continuity and meal totals',()=>{
 const first=jsonl(base,day(1));
 for(const change of [
  r=>delete r.policy,r=>delete r.headsSha256,r=>r.retailSupport++,r=>r.previousHeadsSha256='d'.repeat(64),
  r=>r.headsSha256=r.previousHeadsSha256,r=>r.formal=true,r=>r.complete=false,r=>r.districts--,r=>r.employedNow++,r=>r.temporary++,r=>r.worked--,
  r=>r.resting--,r=>r.commuteLegs--,r=>r.busRiders++,r=>r.paidShifts=1,r=>r.earned++,r=>r.transfers++,
  r=>r.openingCash++,r=>r.productionTax++,r=>r.businessCash++,r=>r.cash++,r=>r.inventory++,r=>r.sent++,
  r=>r.freightEarned++,r=>r.produced++,r=>r.pantry++,r=>r.spent++,r=>r.stockGap++,r=>r.hungry++,
  r=>r.longHungry++,r=>r.longRetired++,r=>r.longWithJob++,r=>r.longMixed++,r=>r.longBenefitOnly++,
  r=>delete r.soldOut,r=>r.shoppers='12',r=>r.crossSettlement=-1,r=>r.pantry=Number.MAX_SAFE_INTEGER,
  r=>{r.openingCash++;r.openingBusiness--;r.cash++;r.businessCash--}
 ]){
  const r=day(2);change(r);
  assert.throws(()=>historyCsv([first,jsonl(base,r)],2),/第 2 日/,String(change));
 }
});

if(process.env.NATIONAL_HISTORY_INPUT){
 test('explicit local reference sequence reconciles day by day',()=>{
  const segments=process.env.NATIONAL_HISTORY_INPUT.split(':').map(path=>readFileSync(path,'utf8'));
  const last=Number(process.env.NATIONAL_HISTORY_LAST??90);
  const csv=historyCsv(segments,last,Number(process.env.NATIONAL_HISTORY_EDITION??currentEdition));
  assert.equal(csv.trimEnd().split('\n').length,last+1);
 });
}

test('the seven-day hunger check crosses a restart boundary',()=>{
 const earlier=Array.from({length:6},(_,i)=>day(i+1));
 earlier[0].hungry=0;earlier[0].fedPeople=fixed.population;
 const last={...day(7),longHungry:1,longWithoutWages:1,longWithNoIncome:1,longWithoutJob:1,longMinor:1,longBudgetOnly:1};
 assert.throws(()=>historyCsv([jsonl(base,...earlier),jsonl(base,last)],7),/连续零餐跨日上限/);
 earlier[0]=day(1);
 assert.doesNotThrow(()=>historyCsv([jsonl(base,...earlier),jsonl(base,last)],7));
});

// A pair of days with all six meal channels. The last cooked portion
// and two fresh items from day one are sold after the restart.
function diningDays(){
 const first=day(1),next=day(2);
 for(const r of [first,next]){
  const start=r===first;
  Object.assign(r,{workMeals:4,schoolMeals:3,restaurantMeals:2,deliveryMeals:2,deliveries:1,communityMeals:2,
   homeCooked:start?8:2,mealOrders:start?5:4,mealSales:start?135:99,
   openingKitchen:start?0:1,kitchenPacks:start?7:6,kitchenLeft:start?1:0,
   openingFresh:start?0:2,produceCrates:start?2:0,freshLeft:start?2:0});
  if(!start)Object.assign(r,{openingCash:first.cash,openingBusiness:first.businessCash,
   aidLimit:Math.floor(first.spent/5)-15,aidHomes:1,mealAid:6});
  r.spent=r.packSales+r.mealSales-r.mealAid;
  r.cash=r.openingCash+r.earned+r.residentReturn-r.spent;
  r.businessCash=r.openingBusiness+r.spent-r.earned-r.productionTax;
  r.produced+=r.kitchenPacks;
  r.portions+=13+r.homeCooked;
  r.unmet-=13+r.homeCooked;
  r.unaffordable=r.unmet;
 }
 return [first,next];
}

test('current policy separates packed foods, kitchens, fresh pairs, couriers and redeemed discounts across restarts',()=>{
 const [first,next]=diningDays();
 const csv=historyCsv([jsonl(base,first),jsonl(base,next)],2);
 const [titles,,last]=csv.trimEnd().split('\n').map(line=>line.split(','));
 const lookup=title=>Number(last[titles.indexOf(title)]);
 assert.equal(lookup('家庭净消费'),240000093);
 assert.equal(lookup('餐食及生鲜原价'),99);
 assert.equal(lookup('厨房期初余份'),1);
 assert.equal(lookup('生鲜期初余件'),2);
 assert.equal(lookup('外卖单'),1);
 assert.equal(lookup('外卖份'),2);
 for(const change of [
  r=>r.openingInventory++,r=>r.openingFresh++,r=>r.openingKitchen++,r=>r.kitchenPacks++,
  r=>r.produceCrates++,r=>r.kitchenLeft++,r=>r.freshLeft++,r=>r.homeCooked++,
  r=>r.workMeals++,r=>r.schoolMeals++,r=>r.restaurantMeals++,r=>r.communityMeals++,r=>r.deliveryMeals++,
  r=>r.deliveries=0,r=>r.mealOrders=3,r=>r.mealSales++,r=>r.packSales+=3,
  r=>r.aidHomes=0,r=>r.mealAid++,r=>r.aidLimit=Math.floor(first.spent/5)+1,
  r=>r.aidLimit=Math.floor(first.spent/5)-237,r=>delete r.deliveryMeals,
  r=>{r.mealSales++;r.mealAid++}, // net cash unchanged, odd produce subtotal
  r=>{r.kitchenPacks--;r.inventory++;r.portions-=2;r.unmet+=2;r.unaffordable+=2},
  r=>{r.spent+=r.mealAid;r.cash-=r.mealAid;r.businessCash+=r.mealAid}
 ]){
  const r={...next};change(r);
  assert.throws(()=>historyCsv([jsonl(base,first),jsonl(base,r)],2),/第 2 日/,String(change));
 }
});

test('current policy rejects old policies, old savings and invented opening stock even if closing entries are adjusted',()=>{
 const rejected=r=>historyCsv([jsonl(base,r)],1);
 const first=day(1);
 assert.throws(()=>rejected({...first,policy:'c38-local-day-v12'}),/政策不一致/);
 assert.throws(()=>rejected({...first,openingCash:1048920984,cash:1048920986}),/期初余额/);
 assert.throws(()=>rejected({...first,openingInventory:0,inventory:100000}),/食物期初库存/);
 assert.throws(()=>rejected({...first,aidLimit:1}),/餐费减免/);
 assert.throws(()=>rejected({...first,openingFresh:1,freshLeft:1}),/食物期初库存/);
 assert.throws(()=>rejected({...first,kitchenPacks:149,kitchenLeft:298,inventory:first.inventory-149}),/厨房餐食/);
 assert.throws(()=>rejected({...first,produceCrates:237,freshLeft:1185}),/生鲜与自炊/);
});

test('v15 pensions and supplementary income are balanced payroll transfers, not extra household cash',()=>{
 const paid={...day(1),policy:nameOf(15),pensions:12000000,incomeSupport:3000000,contributions:15000000};
 const check=r=>historyCsv([jsonl(base,r)],1,15);
 const [titles,values]=check({...paid,incomeDays:296,periodIncome:888}).trim().split('\n').map(line=>line.split(','));
 for(const [label,value] of [['养老金',12000000],['收入补助',3000000],['缴费',15000000],['家庭期末余额',paid.cash]])
  assert.equal(Number(values[titles.indexOf(label)]),value);
 assert.equal(titles.length,values.length);
 assert.ok(!titles.includes('incomeDays')&&!values.includes('888'));
 const limit=Math.floor(paid.earned*12/100);
 assert.doesNotThrow(()=>check({...paid,contributions:limit,incomeSupport:limit-paid.pensions}));
 for(const patch of [
  {contributions:limit+1,incomeSupport:limit+1-paid.pensions},
  {pensions:6*fixed.retired+1,contributions:6*fixed.retired+1+paid.incomeSupport},
  {pensions:paid.pensions+1},{contributions:paid.contributions-1},{incomeSupport:-1},
  {contributions:undefined},{incomeSupport:1.5},{cash:paid.cash+paid.contributions}
 ])assert.throws(()=>check({...paid,...patch}),/第 1 日/);
});

test('historical editions must be selected explicitly and cannot mix income and old reports',()=>{
 const old={...day(1),policy:nameOf(14)};
 for(const key of ['pensions','incomeSupport','contributions'])delete old[key];
 assert.throws(()=>historyCsv([jsonl(base,old)],1,15),/政策不一致/);
 assert.throws(()=>historyCsv([jsonl(base,{...old,policy:nameOf(15)})],1,15),/pensions/);
 assert.throws(()=>historyCsv([jsonl(base,{...old,pensions:0})],1,14),/旧版收入列/);
 assert.throws(()=>historyCsv([jsonl(base,old)],1,11),/复核新版/);
 for(const edition of [13,14]){
  const csv=historyCsv([jsonl(base,{...old,policy:nameOf(edition)})],1,edition);
  assert.doesNotMatch(csv,/养老金|收入补助|缴费/);
  assert.ok(csv.split('\n')[1].startsWith(nameOf(edition)+','));
 }
});
