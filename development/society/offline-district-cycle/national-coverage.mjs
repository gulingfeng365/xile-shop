// Offline, closing-day evidence only. Never opens a writable checkpoint.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import territories from '../../../design/world/territories.json' with {type:'json'};
import {markets} from '../../../site/city2d-employment.js';
import {industries} from '../../../site/city2d-jobs.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openNationalWorkday} from './national-workday.mjs';
import {censusStore} from './national-store.mjs';
import {editionOf} from './national-editions.mjs';
import {auditDistrict,summarizeAudits} from './national-household-audit.mjs';
import {openingRoster,workedFlag,employedFlag,child,senior,sum} from './national-roster.mjs';
import {planWorksites,routeFor} from './national-worksites.mjs';
import {dailyBusCapacity} from './national-ridership.mjs';
import {closeJourneys,shoppingVisits} from './national-day-travel.mjs';
import {readInsurance,monthDays} from './national-income.mjs';
import {mealVisitRows} from './national-meal-trips.mjs';
import {unpackOrder,dineIn,takeout,workLunch} from './national-dining.mjs';

const names=new Map(territories.map(t=>[t.id,t.name]));
const metrics={population:'人口',households:'家庭',minor:'未成年',workingAge:'工作龄',retired:'退休龄',jobs:'岗位容量',
 employed:'开局在职',employedNow:'当日在职',resting:'轮休',temporary:'代班',retailSupport:'其中零售服务代班',jobseekers:'求职',students:'学生',inactive:'未参与',
 newHires:'新聘',promotions:'晋升',transfers:'转岗',separations:'离岗',underfunded:'欠资停工',unreachable:'无路停工',
 worked:'出勤',paidShifts:'获薪班次',earned:'工资',walkOnly:'全程步行',busRiders:'公交乘客',crossSettlement:'跨聚居点通勤',
 commuteLegs:'往返通勤段',flowsCount:'通勤组',ridesCount:'公交组',visitsCount:'采购组',shoppers:'采购人',bought:'购入包',spent:'消费',
 jointPacks:'合购包',sharedPortions:'分享份',portions:'进食份',fedPeople:'有餐人数',hungry:'零餐人数',
 unmet:'缺餐份',stockGap:'缺货份',unaffordable:'买不起份'};
const dining={onSite:'岗位地在岗',siteShifts:'岗位地班次',siteLunch:'岗位地午餐份',
 workMeals:'职工食堂份',schoolMeals:'学校食堂份',communityMeals:'社区食堂份',homeCooked:'自炊份',
 restaurantMeals:'堂食份',deliveryMeals:'外卖份',deliveries:'外卖单',mealOrders:'晚餐订单',
 packSales:'餐包原额',mealSales:'餐饮原额',mealAid:'已兑优惠',aidHomes:'优惠户',
 openingCash:'推算日初户款',residentReturn:'家庭税返',cash:'日末户款',productionTax:'生产税',
 openingPantry:'推算日初余餐',pantry:'日末余餐'};
const trips={marketBuyers:'买菜出行人',tableGuests:'堂食出行含陪同',mealCollectors:'社区取餐人',
 fulfilledOrders:'履约外卖单',couriers:'在岗配送员去重'};
const income={pensions:'养老金',incomeSupport:'收入补助',contributions:'缴费'};
const supply={openingInventory:'日初整包',produced:'产出整包',sent:'调出包',received:'调入包',
 kitchenPacks:'餐饮领用包',inventory:'日末整包',produceCrates:'生鲜箱',openingFresh:'日初生鲜件',
 freshLeft:'日末生鲜件',openingKitchen:'日初备餐份',kitchenLeft:'日末备餐份',aidLimit:'优惠上限',
 openingBusiness:'日初单位余额',freightEarned:'调出货款',freightPaid:'调入货款',businessCash:'日末单位余额'};
function columns(policy){
 const edition=editionOf(policy),{retailSupport,...old}=metrics;
 return edition>=13?{...metrics,...dining,...(edition>=14?trips:{}),...(edition>=15?income:{})}:edition>=12?metrics:old;
}
const gaps={noOpening:r=>!r.employed,noCurrent:r=>!r.employedNow,noCommute:r=>!r.worked,
 noShopping:r=>!r.shoppers,noSpending:r=>!r.spent,
 noTravel:r=>!r.worked&&!r.shoppers&&!(r.mealOrders>r.deliveries),noFood:r=>!r.portions};
const labels={noOpening:'无开局在职',noCurrent:'无当日在职',noCommute:'无通勤',noShopping:'无采购人',noSpending:'无消费',noTravel:'无出行',noFood:'无进食'};
const buyer=8,second=16;

// Dinner is scheduled after the return journey, including any bus leg.
// Only a grocery or a community pickup can leave other members at work.
function dinnerHours(b,flags,orders,homeAt){
 assert.equal(orders.length,b.families.length-1,'dinner households');
 for(let h=0;h<orders.length;h++){
  if(!orders[h])continue;
  const {kind,start,end,adult}=unpackOrder(orders[h]);
  const first=b.families[h],last=b.families[h+1],actor=first+adult;
  assert.ok(actor>=first&&actor<last&&!((flags[actor]|b.flags[actor])&child),'dinner adult');
  const all=kind===dineIn||kind===takeout;
  for(let i=all?first:actor;i<(all?last:actor+1);i++){
   assert.ok(homeAt[i]<=start,'dinner before return');
   homeAt[i]=end;
  }
 }
}

// The household audit already checks each driver against the two staffed
// windows. Count a worker once across all four waves, and publish only
// settlement totals. A fulfilled order requires its own matching receipt.
function eveningEvidence(p,b,k,rank,flags,orders){
 const visits=mealVisitRows(p);
 assert.ok(visits&&Array.isArray(p.dispatch)&&p.dispatch.length===4,'meal visit groups');
 const {home,end}=b.places[k],drivers=new Set(),delivered=new Set();
 for(const [wave,pairs] of p.dispatch.entries()){
  const w=wave>>1,first=visits[w][5],served=wave%2?visits[w][4]-first:first;
  assert.ok(Array.isArray(pairs)&&pairs.length===2*served,'dispatch size');
  const occupied=new Set();
  for(let j=0;j<pairs.length;j+=2){
   const i=pairs[j],h=pairs[j+1],post=rank[i];
   assert.ok(Number.isSafeInteger(i)&&post>=0&&b.sites[post]===k&&(flags[i]&workedFlag)&&
    !occupied.has(i),'delivery attendance');
   assert.ok(Number.isSafeInteger(h)&&h>=home&&h<end&&!delivered.has(h)&&
    (orders[h]&15)===(takeout|w<<3),'delivery receipt');
   occupied.add(i);drivers.add(i);delivered.add(h);
  }
 }
 assert.equal(delivered.size,p.deliveries,'fulfilled orders');
 const total=j=>visits[0][j]+visits[1][j];
 return {marketBuyers:total(1),tableGuests:total(2),mealCollectors:total(3),
  fulfilledOrders:delivered.size,couriers:drivers.size};
}

// A checkpoint can start midway through a month after an upgrade. Only
// its own district records how many days have actually been accumulated.
export function verifyIncome(book,state,rank){
 const {report:r,flags,events,receipts:{benefits,insurance,periodIncome}}=state;
 const days=r.incomeDays;
 assert.ok(Number.isInteger(days)&&days>=1&&days<=1+(r.day-1)%monthDays,'income period');
 assert.equal(insurance.length,r.households,'insurance receipts');
 assert.equal(periodIncome.length,r.households,'period receipts');
 const valid=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 let total=0;
 for(const [k,{home,end}] of book.places.entries()){
  const p=r.places[k];
  let pensions=0,support=0,contributions=0;
  for(let h=home;h<end;h++){
   let retired=0,wages=0;
   for(let i=book.families[h];i<book.families[h+1];i++){
    if(flags[i]&senior)retired++;
    if(!(flags[i]&workedFlag))continue;
    const j=rank[i];
    wages+=industries[book.sector[j]].jobs[book.role[j]].pay*(events[i]&second?2:1);
   }
   const a=readInsurance(insurance[h]);
   assert.ok(valid(a.pensions,6*retired)&&valid(a.incomeSupport,20)&&valid(a.contributions,Math.min(wages,20)),'household insurance');
   const net=wages+benefits[h]+a.pensions+a.incomeSupport-a.contributions;
   const period=periodIncome[h];
   assert.ok(valid(period,65535)&&period>=net&&(days>1||period===net),'household period income');
   total+=period;pensions+=a.pensions;support+=a.incomeSupport;contributions+=a.contributions;
  }
  assert.ok(pensions===p.pensions&&support===p.incomeSupport&&contributions===p.contributions,'settlement insurance');
 }
 assert.equal(total,r.periodIncome,'district period income');
 for(const key of Object.keys(income))assert.equal(sum(r.places,key),r[key],key);
 assert.equal(r.pensions+r.incomeSupport,r.contributions,'insurance balance');
 assert.ok(r.contributions<=Math.floor(r.earned*12/100),'district contribution ceiling');
}

// Rebuild each street cohort from the individual occupying the work seat
// today. A substitute uses the absent holder's start, not their own.
export function verifyJourneys(d,b,state){
 const {careers,report,flags,events,receipts}=state;
 const rank=new Int32Array(d.population).fill(-1),opening=new Uint8Array(b.posts);
 const sites=b.places.map(()=>({onSite:0,siteShifts:0,siteLunch:0}));
 for(let j=0;j<b.capacity;j++){
  const i=(careers.relief[j]||careers.holders[j])-1;
  if(i<0)continue;
  assert.ok(i<rank.length&&rank[i]===-1,'duplicate daily assignment');
  rank[i]=j;
 }
 const homeAt=new Uint16Array(d.population),buyers=new Uint8Array(d.population);
 const rows=report.places.map((p,k)=>{
  const source=d.places[k],{first,end}=b.places[k];
  assert.deepEqual(p.center,source.center);
  assert.equal(p.cityId,d.places[0].cityId);
  for(const key of ['id','name','cityId','districtId','jobs','population','employed'])assert.equal(p[key],source[key],key);
  const r={id:p.id,cityId:p.cityId,districtId:p.districtId,center:p.center,day:p.day,worked:p.worked,shoppers:p.shoppers,flows:[],commuteMinutes:0};
  const groups=new Map(),queue=source.kind==='main'?new Map():null;
  let employed=0,cross=0;
  for(let i=first;i<b.families[end];i++){
   const post=b.assignment[i];
   if(post>=0){
    assert.ok(post<b.posts&&!opening[post]&&(b.flags[i]&employedFlag),'duplicate opening post');
    opening[post]=1;employed++;
   }
   buyers[i]=events[i]&buyer;
   if(buyers[i])assert.ok(!((flags[i]|b.flags[i])&child),'retail adult');
   if(receipts.plates?.[i]===workLunch)assert.ok(flags[i]&workedFlag,'lunch without attendance');
   if(!(flags[i]&workedFlag))continue;
   const j=rank[i],holder=careers.holders[j]-1;
   assert.ok(holder>=0,'worker without seat');
   const trip=routeFor(b,k,j,holder,!!(events[i]&second));
   assert.ok(trip.reachable&&trip.depart>=0&&trip.arrive<=1440&&trip.walkMinutes>0,'invalid commute');
   const {start,end,walkMinutes:walk,destination}=trip;
   const site=sites[b.sites[j]];
   assert.equal(destination,d.places[b.sites[j]].id,'workplace');
   site.onSite++;site.siteShifts+=events[i]&second?2:1;
   if(receipts.plates?.[i]===workLunch){
    assert.ok(start<=690&&end>=710,'lunch outside shift');
    site.siteLunch++;
   }
   const key=[start,end,walk,destination].join('/');
   let group=groups.get(key);
   if(!group){
    group=[start,end,walk,0,destination];groups.set(key,group);r.flows.push(group);
    if(queue)queue.set(group,[]);
   }
   if(queue&&group[3]<dailyBusCapacity)queue.get(group).push(i);
   group[3]++;
   if(destination!==p.id)cross++;
   homeAt[i]=trip.arrive;
   r.commuteMinutes+=2*walk;
  }
  assert.equal(employed,p.employed);
  assert.equal(cross,p.crossSettlement);
  assert.equal(p.commuteLegs,2*p.worked);
  assert.deepEqual(r.flows,p.flows,'street flows');
  closeJourneys(r,queue,homeAt);
  for(const key of ['rides','busRiders','busLegs','busDenied','walkOnly','commuteMinutes'])
   assert.deepEqual(r[key],p[key],key);
  return r;
 });
 assert.ok(opening.every(x=>x===1),'missing opening post');
 if(editionOf(report.policy)>=13)
  assert.ok(receipts.orders&&receipts.plates?.length===d.population,'missing dining receipts');
 if(editionOf(report.policy)>=15)verifyIncome(b,state,rank);
 if(receipts.orders)dinnerHours(b,flags,receipts.orders,homeAt);
 if(editionOf(report.policy)>=14)for(const [k,p] of report.places.entries())
  Object.assign(sites[k],eveningEvidence(p,b,k,rank,flags,receipts.orders));
 shoppingVisits(b,rows,homeAt,buyers,receipts.joint);
 for(const [k,r] of rows.entries())assert.deepEqual(r.visits,report.places[k].visits,'shopping visits');
 return sites;
}

function aggregate(rows,fields,includeGaps=true){
 const values={};
 for(const key of Object.keys(fields)){
  assert.ok(rows.every(r=>Number.isSafeInteger(r[key])&&r[key]>=0),key);
  values[key]=sum(rows,key);
 }
 if(includeGaps)for(const [key,test] of Object.entries(gaps))values[key]=rows.filter(test).length;
 return values;
}

const prepared=r=>r.workMeals+r.schoolMeals+r.restaurantMeals+r.deliveryMeals+r.communityMeals;
function localBalance(r,site,insured){
 assert.ok(site.onSite<=r.jobs&&site.siteLunch<=site.onSite,'workplace capacity');
 assert.equal(r.spent+r.mealAid,r.mealSales+r.packSales,'net spending');
 const net=insured?r.pensions+r.incomeSupport-r.contributions:0;
 return {...site,openingCash:r.cash+r.spent-r.earned-r.residentReturn-net,
  openingPantry:r.pantry+r.portions-r.bought*2-prepared(r)-r.homeCooked};
}
function districtBalance(r,counts){
 assert.equal(counts.onSite,r.worked,'attendance');
 assert.equal(counts.siteShifts,r.paidShifts,'duty shifts');
 assert.equal(counts.siteLunch,r.workMeals,'work lunches');
 assert.equal(r.openingInventory+r.produced+r.received,r.sent+r.inventory+r.kitchenPacks+r.bought,'food stock');
 assert.equal(r.openingKitchen+2*r.kitchenPacks,r.kitchenLeft+prepared(r),'prepared meals');
 assert.equal(r.openingFresh+5*r.produceCrates,r.homeCooked+r.freshLeft,'fresh ingredients');
 assert.ok(r.mealAid<=r.aidLimit,'meal credit');
 assert.equal(r.openingBusiness+r.spent+r.freightEarned,
  r.businessCash+r.earned+r.productionTax+r.freightPaid,'employer funds');
 return Object.fromEntries(Object.keys(supply).map(key=>[key,r[key]]));
}

export async function coverage(file,day){
 const index=populationIndexInfo().districts,layout=await nationalLayout();
 const store=censusStore(file,layout,markets,industries,{readOnly:true});
 const hashes=createHash('sha256'),audits=[],districts=[],places=[],ids=new Set();
 try{
  const rev=store.revision(),run=await openNationalWorkday(file,{readOnly:true});
  let snapshot;
  try{snapshot=run.snapshot(day)}finally{run.close()}
  const {totals,reports}=snapshot;
  assert.ok(totals.complete&&totals.districts===296&&totals.settlements===18138&&totals.population===25000000);
  const byDistrict=new Map(reports.map(r=>[r.district,r])),policy=reports[0].policy;
  assert.ok(editionOf(policy)>=10,'v10 or newer required');
  const fields=columns(policy),edition=editionOf(policy),meals=edition>=13,insured=edition>=15;
  const publicKeys=['id','name','districtId','cityId',...Object.keys(fields)];
  let next=1;
  for(const [i,d] of layout.entries()){
   const {ordinalFirst:first,ordinalLast:last,district}=index[i];
   assert.ok(first===next&&last===first+d.population-1&&district===d.district,'district slot range');
   const b=openingRoster(d,{legacyRoles:store.legacyRoles});Object.assign(b,planWorksites(d,b));
   const state=store.read(d,b),r=state.report;
   assert.ok(r.day===day&&r.policy===policy&&r.city===d.city&&r.places.length===d.places.length,'day or version mismatch');
   assert.deepEqual(r,byDistrict.get(district),'snapshot changed');
   hashes.update(state.digest);
   // Exactly the household and workplace checks used by run.audit(day).
   audits.push(auditDistrict(d,b,state));
   const sites=verifyJourneys(d,b,state);
   const local=r.places.map((p,k)=>{
    assert.ok(!ids.has(p.id)&&next===first+b.places[k].first,'settlement slot range');
    ids.add(p.id);
    const start=next;next+=p.population;
    // Never retain private order/driver pairs, passenger lists or traces
    // in the exported object, even if a caller skips the CSV serializer.
    const row=Object.fromEntries(publicKeys.map(key=>[key,p[key]]));
    return {...row,first:start,last:next-1,retailSupport:r.retailSupport?p.temporary:0,
     flowsCount:p.flows.length,ridesCount:p.rides?.length??0,visitsCount:p.visits.length,
     ...(meals?localBalance(p,sites[k],insured):{})};
   });
   assert.equal(next,last+1);
   const counts=aggregate(local,fields);
   for(const [key,n] of Object.entries(counts))if(key in r)assert.equal(r[key],n,key);
   places.push(...local);
   const {cityId,districtId}=local[0];
   districts.push({cityId,districtId,first,last,settlements:local.length,units:r.units,...counts,
    ...(meals?districtBalance(r,counts):{})});
  }
  assert.ok(store.revision()===rev&&next===25000001&&ids.size===18138,'incomplete or changed census');
  const audit=summarizeAudits(audits),counts=aggregate(places,fields);
  if(insured)for(const key of Object.keys(income))assert.equal(counts[key],totals[key],key);
  if(meals){
   Object.assign(counts,aggregate(districts,supply,false));
   assert.equal(counts.openingPantry,audit.counts.openingPantry);
  }
  for(const [key,n] of Object.entries({...counts,units:sum(districts,'units')}))if(key in totals)assert.equal(totals[key],n,key);
  for(const [key,n] of Object.entries(audit.counts))if(key in totals&&key!=='employed')assert.equal(totals[key],n,key);
  assert.equal(audit.counts.employed,totals.employedNow);
  assert.equal(audit.counts.people,totals.population);
  const exceptions={};
  for(const [key,test] of Object.entries(gaps)){
   const rows=places.filter(test);
   exceptions[key]={settlements:rows.length,population:sum(rows,'population'),
    maxPopulation:rows.length?Math.max(...rows.map(r=>r.population)):null};
  }
  const summary={formal:false,policy,day,headsSha256:hashes.digest('hex'),cities:totals.cities,districts:districts.length,
   settlements:places.length,units:totals.units,...counts,exceptions,audit};
  // A positive count means observed use on this day, not a claim that
  // every household in the settlement could use the service.
  if(meals)summary.activeSettlements=Object.fromEntries(['onSite','siteLunch','workMeals','schoolMeals',
   'communityMeals','homeCooked','restaurantMeals','deliveryMeals','mealOrders','mealAid',
   ...(edition>=14?Object.keys(trips):[]),...(insured?Object.keys(income):[])]
   .map(key=>[key,places.filter(p=>p[key]>0).length]));
  assert.equal(summary.headsSha256,snapshot.checkpoint?.headsSha256);
  return {summary,districts,places};
 }finally{store.close()}
}

const csv=(rows,cols)=>{
 const escape=x=>{
  assert.ok(typeof x==='string'&&x.length>0||Number.isSafeInteger(x));
  return /[",\r\n]/.test(x)?'"'+x.replaceAll('"','""')+'"':x;
 };
 return [Object.values(cols),...rows.map(row=>Object.keys(cols).map(k=>row[k]))].map(a=>a.map(escape).join(',')+'\n').join('');
};
const identity={city:'市',district:'区',districtId:'区代码'};
const range={first:'首槽',last:'末槽'};
const named=r=>({...r,city:names.get(r.cityId),district:names.get(r.districtId)});
export function artifacts({summary,districts,places},{legacyTrips=false}={}){
 const fields=columns(summary.policy),warehouse=editionOf(summary.policy)>=13?supply:{};
 // An archived v14 export may predate the five aggregate trip columns.
 // Only its byte-for-byte check uses the old shape. New exports always
 // include them, and the underlying dispatch audit runs in both cases.
 if(legacyTrips){
  assert.equal(editionOf(summary.policy),14);
  summary={...summary,activeSettlements:{...summary.activeSettlements}};
  for(const key of Object.keys(trips)){
   delete fields[key];delete summary[key];delete summary.activeSettlements[key];
  }
 }
 const out={'summary.json':JSON.stringify(summary,null,2)+'\n',
  'districts.csv':csv(districts.map(named),{...identity,...range,settlements:'聚居点',units:'单位',...fields,...warehouse,...labels})};
 for(let n=0;n<8;n++){
  const from=districts[n*37].first,to=districts[n*37+36].last;
  const rows=places.filter(r=>r.first>=from&&r.last<=to);
  out['places-0'+(n+1)+'.csv']=csv(rows.map(named),{...identity,name:'聚居点',id:'聚居点代码',...range,...fields});
 }
 return out;
}

if(import.meta.main){
 const [file,day,target,option]=process.argv.slice(2);
 if(!file||!day||!target||option&&option!=='--check')throw Error('national-coverage.mjs <isolated.db> <day> <directory> [--check]');
 const data=await coverage(file,Number(day));
 const legacyTrips=option==='--check'&&editionOf(data.summary.policy)===14&&
  !Object.hasOwn(JSON.parse(readFileSync(join(target,'summary.json'),'utf8')),'marketBuyers');
 const files=artifacts(data,{legacyTrips});
 if(!option)mkdirSync(target);
 for(const [key,body] of Object.entries(files)){
  const path=join(target,key);
  if(option)assert.ok(readFileSync(path,'utf8')===body,'evidence mismatch: '+key);
  else writeFileSync(path,body,{flag:'wx'});
 }
 console.log(JSON.stringify(data.summary));
}
