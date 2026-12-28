import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {verifyJourneys} from './national-coverage.mjs';
import {produce,dineIn,takeout,community,workLunch,schoolLunch} from './national-dining.mjs';

const sample=process.env.NATIONAL_COVERAGE_DIR;
const published=name=>new URL('./national-coverage/'+name,import.meta.url);
const read=name=>readFileSync(sample?join(sample,name):published(name),'utf8');
const uses={onSite:'岗位地在岗',siteLunch:'岗位地午餐份',workMeals:'职工食堂份',schoolMeals:'学校食堂份',
 communityMeals:'社区食堂份',homeCooked:'自炊份',restaurantMeals:'堂食份',deliveryMeals:'外卖份',
 mealOrders:'晚餐订单',mealAid:'已兑优惠'};
function rows(name){
 const [header,...lines]=read(name).trimEnd().split(/\r?\n/);
 const keys=header.split(',');
 assert.equal(new Set(keys).size,keys.length);
 return lines.map(line=>{
  const cells=line.split(',');
  // The checked-in place and territory names contain no CSV delimiters.
  assert.equal(cells.length,keys.length);
  return Object.fromEntries(keys.map((k,i)=>[k,/^\d+$/.test(cells[i])?Number(cells[i]):cells[i]]));
 });
}

function residentAccounts(p){
 assert.equal(p.推算日初户款+p.工资+p.家庭税返,p.消费+p.日末户款);
 assert.equal(p.餐包原额+p.餐饮原额,p.消费+p.已兑优惠);
 assert.equal(!!p.优惠户,!!p.已兑优惠);
 assert.ok(p.优惠户<=p.家庭&&p.晚餐订单<=p.家庭&&p.外卖单<=p.晚餐订单);
 assert.ok(p.外卖份>=p.外卖单&&p.外卖份<=4*p.外卖单);
 assert.ok(p.岗位地午餐份<=p.岗位地在岗&&p.岗位地在岗<=p.岗位容量&&p.职工食堂份<=p.出勤);
 assert.ok(p.岗位地班次>=p.岗位地在岗&&p.岗位地班次<=2*p.岗位地在岗);
 assert.equal(p.推算日初余餐+2*p.购入包+p.自炊份+p.职工食堂份+p.学校食堂份+
  p.社区食堂份+p.堂食份+p.外卖份,p.进食份+p.日末余餐);
}

function districtAccounts(d){
 assert.equal(d.岗位地在岗,d.出勤);
 assert.equal(d.岗位地班次,d.获薪班次);
 assert.equal(d.岗位地午餐份,d.职工食堂份);
 assert.equal(d.日初整包+d.产出整包+d.调入包,d.日末整包+d.购入包+d.餐饮领用包+d.调出包);
 assert.equal(d.日初生鲜件+5*d.生鲜箱,d.日末生鲜件+d.自炊份);
 assert.equal(d.日初备餐份+2*d.餐饮领用包,d.日末备餐份+d.职工食堂份+d.学校食堂份+d.社区食堂份+d.堂食份+d.外卖份);
 assert.equal(d.生产税,d.家庭税返);
 assert.ok(d.已兑优惠<=d.优惠上限);
 assert.equal(d.调入货款,8*d.调入包);assert.equal(d.调出货款,8*d.调出包);
 assert.equal(d.日初单位余额+d.消费+d.调出货款,d.日末单位余额+d.调入货款+d.生产税+d.工资);
}

test('settlement evidence covers each source and contiguous slot exactly once',()=>{
 const summary=JSON.parse(read('summary.json')),index=populationIndexInfo().districts;
 assert.equal(summary.formal,false);
 const dining=['c38-local-day-v13','c38-local-day-v14'].includes(summary.policy),service=summary.policy!=='c38-local-day-v11';
 assert.ok(dining||['c38-local-day-v11','c38-local-day-v12'].includes(summary.policy));
 assert.equal(summary.day,sample?Number(process.env.NATIONAL_COVERAGE_DAY??90):dining?90:30);
 if(dining){
  const opening=JSON.parse(readFileSync(published('wallets.json'),'utf8'));
  assert.equal(opening.formal,false);assert.equal(opening.day,0);
  assert.equal(opening.people,summary.population);assert.equal(opening.households,summary.households);
  assert.equal(opening.employed,summary.employed);assert.equal(opening.dependents,summary.minor);
  assert.equal(opening.retired,summary.retired);
  assert.equal(opening.unfundedAdults+opening.unfundedChildren,0);
  assert.equal(opening.openingCash,opening.urban.openingCash+opening.rural.openingCash);
  if(summary.day===1)assert.equal(summary.openingCash,opening.openingCash);
 }
 const districts=rows('districts.csv'),expected=new Map(settlements.map(p=>[p.id,p]));
 const active=Object.fromEntries(Object.keys(uses).map(k=>[k,0]));
 assert.equal(districts.length,296);assert.equal(index.length,296);
 assert.equal(expected.size,18138);
 let next=1;
 for(let n=0;n<8;n++){
  const detail=rows('places-0'+(n+1)+'.csv');
  let pos=0;
  for(let i=n*37;i<(n+1)*37;i++){
   const d=districts[i],source=index[i];
   assert.deepEqual([d.区代码,d.首槽,d.末槽,d.人口],[source.district,source.ordinalFirst,source.ordinalLast,source.population]);
   assert.equal(next,d.首槽);
   const local=detail.slice(pos,pos+d.聚居点);pos+=d.聚居点;
   assert.equal(local.length,d.聚居点);
   for(const p of local){
    const base=expected.get(p.聚居点代码);
    assert.ok(base&&expected.delete(base.id));
    assert.deepEqual([p.聚居点,p.区代码,p.开局在职,p.岗位容量,p.人口],[base.name,d.区代码,base.employed,base.jobs,base.population]);
    assert.equal(p.区代码,base.districtId);
    assert.equal(p.首槽,next);next+=p.人口;assert.equal(p.末槽,next-1);
    assert.equal(p.人口,p.工作龄+p.未成年+p.退休龄);
    assert.equal(p.工作龄,p.当日在职+p.代班+p.求职+p.学生+p.未参与);
    assert.equal(p.当日在职+p.代班,p.出勤+p.轮休+p.欠资停工+p.无路停工);
    if(service)assert.ok([0,p.代班].includes(p.其中零售服务代班));
    if(dining){
     residentAccounts(p);
     for(const [key,column] of Object.entries(uses))if(p[column]>0)active[key]++;
    }
    assert.equal(p.出勤,p.全程步行+p.公交乘客);
    assert.equal(p.往返通勤段,2*p.出勤);
    assert.equal(!!p.通勤组,!!p.出勤);assert.equal(!!p.采购组,!!p.采购人);
    assert.equal(p.人口,p.零餐人数+p.有餐人数);
    assert.equal(p.缺餐份,p.缺货份+p.买不起份);
    assert.equal(2*p.人口-p.未成年,p.进食份+p.缺餐份);
   }
   for(const key of Object.keys(local[0]).slice(7))assert.equal(local.reduce((a,p)=>a+p[key],0),d[key],key);
   for(const [key,field] of Object.entries({无当日在职:'当日在职',无通勤:'出勤',无消费:'消费',无采购人:'采购人',
    无进食:'进食份',无开局在职:'开局在职'}))assert.equal(d[key],local.filter(p=>!p[field]).length);
   assert.equal(d.无出行,local.filter(p=>!p.出勤&&!p.采购人&&!(p.晚餐订单>p.外卖单)).length);
   if(dining)districtAccounts(d);
  }
  assert.equal(pos,detail.length);
 }
 assert.equal(next,25000001);assert.equal(expected.size,0);
 for(const [key,column] of Object.entries({population:'人口',households:'家庭',units:'单位',settlements:'聚居点',
  employed:'开局在职',employedNow:'当日在职',worked:'出勤',temporary:'代班',resting:'轮休',jobseekers:'求职',
  ...(service?{retailSupport:'其中零售服务代班'}:{}),
  ...(dining?{...uses,siteShifts:'岗位地班次',deliveries:'外卖单',
   packSales:'餐包原额',mealSales:'餐饮原额',aidHomes:'优惠户',aidLimit:'优惠上限',
   openingCash:'推算日初户款',cash:'日末户款',residentReturn:'家庭税返',productionTax:'生产税',
   openingPantry:'推算日初余餐',pantry:'日末余餐',openingInventory:'日初整包',inventory:'日末整包',
   produced:'产出整包',kitchenPacks:'餐饮领用包',produceCrates:'生鲜箱',businessCash:'日末单位余额',
   sent:'调出包',received:'调入包',freightPaid:'调入货款',freightEarned:'调出货款',
   openingFresh:'日初生鲜件',freshLeft:'日末生鲜件',openingKitchen:'日初备餐份',
   kitchenLeft:'日末备餐份',openingBusiness:'日初单位余额'}:{}),
  flowsCount:'通勤组',ridesCount:'公交组',visitsCount:'采购组',spent:'消费',hungry:'零餐人数',unmet:'缺餐份',
  noTravel:'无出行',noCurrent:'无当日在职',noSpending:'无消费'}))
  assert.equal(summary[key],districts.reduce((a,d)=>a+d[column],0),column);
 assert.equal(summary.audit.counts.people,25000000);
 assert.equal(summary.audit.counts.employed,summary.employedNow);
 assert.equal(summary.audit.verifiedBefore,false);
 if(dining){
  assert.deepEqual(summary.activeSettlements,active);
  assert.equal(summary.sent,summary.received);
  assert.equal(summary.freightPaid,summary.freightEarned);
  assert.equal(summary.openingPantry,summary.audit.counts.openingPantry);
  for(const key of ['workMeals','schoolMeals','homeCooked','communityMeals','restaurantMeals','deliveryMeals'])
   assert.ok(summary[key]>0,key);
 }
 if(process.env.NATIONAL_COVERAGE_LOG){
  const logs=readFileSync(process.env.NATIONAL_COVERAGE_LOG,'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
  const closing=logs.filter(r=>r.day===summary.day);
  assert.equal(closing.length,1);
  assert.equal(closing[0].headsSha256,summary.headsSha256);
  for(const [key,value] of Object.entries(closing[0]))
   if(key!=='audit'&&Object.hasOwn(summary,key))assert.equal(summary[key],value,key);
 }
});

test('a substitute uses the incumbent shift and shops only after returning',()=>{
 const p={id:'near',kind:'rural',cityId:'city',districtId:'district',name:'near',population:2,jobs:1,employed:1};
 const d={population:2,places:[p]};
 const b={capacity:1,posts:1,assignment:[0,-1],flags:[4,0],sector:[0],sites:[0],unit:[0],families:[0,2],places:[{first:0,home:0,end:1}],
  commute:{plan(k,s,u,shift){assert.equal(shift,0);return {start:660,end:900,walkMinutes:10,depart:650,arrive:910,reachable:true,destination:p.id}}}};
 const row={...p,worked:1,shoppers:1,crossSettlement:0,commuteLegs:2,flows:[[660,1140,10,1,p.id]],commuteMinutes:20,
  rides:undefined,busRiders:0,busLegs:0,busDenied:0,walkOnly:1,visits:[[1150,1]]};
 const state={careers:{holders:[1],relief:[2]},report:{places:[row]},events:[32,8|16],flags:[4,8],receipts:{joint:[0]}};
 verifyJourneys(d,b,state);
 row.visits[0][0]--;
 assert.throws(()=>verifyJourneys(d,b,state),/shopping visits/);
 row.visits[0][0]++;
 row.flows[0][1]--;
 assert.throws(()=>verifyJourneys(d,b,state),/street flows/);
 row.flows[0][1]++;
 b.assignment[1]=0;
 assert.throws(()=>verifyJourneys(d,b,state),/duplicate opening post/);
});

function dinner(kind,window,adult,start){
 // Household 0 has two adults and a child. The second adult works a
 // double shift until 17:00, returns at 17:10, then shops with home 1.
 const p={id:'near',kind:'rural',cityId:'city',districtId:'district',name:'near',population:4,jobs:1,employed:1};
 const d={population:4,places:[p]};
 const b={capacity:1,posts:1,assignment:[-1,0,-1,-1],flags:[0,4,1,0],sector:[0],sites:[0],unit:[0],
  families:[0,3,4],places:[{first:0,home:0,end:2}],commute:{plan(k,s,u,shift){
   assert.equal(shift,1);
   return {start:540,end:780,walkMinutes:10,depart:530,arrive:790,reachable:true,destination:p.id};
  }}};
 const row={...p,worked:1,shoppers:2,crossSettlement:0,commuteLegs:2,flows:[[540,1020,10,1,p.id]],commuteMinutes:20,
  rides:undefined,busRiders:0,busLegs:0,busDenied:0,walkOnly:1,visits:[[start,2]]};
 const receipts={joint:[2*32+15,-(32+15)],plates:[0,workLunch,schoolLunch,0],
  orders:[kind|window<<3|2<<4|adult<<8,0]};
 const state={careers:{holders:[2],relief:[0]},report:{policy:'c38-local-day-v13',places:[row]},
  events:[0,8|16,0,8],flags:[0,4|8,1,0],receipts};
 return {receipts,state,row,verify:()=>verifyJourneys(d,b,state)};
}

test('restaurant and delivery require the household home for the full hour before joint shopping',()=>{
 for(const kind of [dineIn,takeout]){
  assert.throws(dinner(kind,0,0,1080).verify,/dinner before return/);
  const {row,verify}=dinner(kind,1,0,1140);
  assert.deepEqual(verify(),[{onSite:1,siteShifts:2,siteLunch:1}]);
  row.visits=[[1080,1],[1140,1]];
  assert.throws(verify,/shopping visits/);
 }
});

test('market and community pickups occupy the named adult only, never an absent worker or child',()=>{
 for(const kind of [produce,community]){
  dinner(kind,0,0,1080).verify();
  dinner(kind,1,0,1080).verify();
  dinner(kind,1,1,1140).verify();
  assert.throws(dinner(kind,0,1,1080).verify,/dinner before return/);
  assert.throws(dinner(kind,1,2,1080).verify,/dinner adult/);
  assert.throws(dinner(kind,1,3,1080).verify,/dinner adult/);
 }
 const {receipts,state,verify}=dinner(community,1,0,1080);
 receipts.plates[0]=workLunch;
 assert.throws(verify,/lunch without attendance/);
 receipts.plates[0]=0;
 state.events[2]=8;
 assert.throws(verify,/retail adult/);
 state.events[2]=0;
 delete receipts.orders;
 assert.throws(verify,/missing dining receipts/);
});
