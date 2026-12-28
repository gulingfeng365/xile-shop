import test from 'node:test';
import assert from 'node:assert/strict';
import {projectAnonymousHouseholdMobilityShape,popVehiclePlanningAuthority} from './world63-family-mobility-pop25m-bridge.mjs';
import {populationIndexInfo,populationIndexRequest} from './world63-pop-generated-index.mjs';

const district=populationIndexInfo().districts[0].district;
const query={day:30,district,place:'YD-BC-01/main/0001',local:2,population:4};
const post={sector:6,role:2,unitIndex:0,name:'辰门区万和面包房 1 号',industry:'商业零售',duty:'验收面粉',pay:16};
const example=()=>({
 modelOnly:true,day:30,district,place:query.place,local:2,first:1,homeType:'low-rise',closingCash:10,pantry:0,earned:16,served:3,
 receipt:{openingCash:3,openingPantry:2,spent:9,bought:1,benefit:0,donated:0,received:0,incoming:1,
  joint:{lead:true,paid:9,price:18}},
 members:[{local:1,ageGroup:'workingAge',labourStatus:'employed',occupation:'采购员',openingOccupation:'采购员',event:'continuing',
  work:{...post,destination:query.place},openingWork:{...post},
  earned:16,paidShifts:1,servings:2,buyer:true,daysWithoutFood:0,
  timeline:[[0,450,'home','home'],[450,480,'outbound','walk'],[480,720,'working','work'],[720,750,'returning','walk'],
   [750,1080,'home','home'],[1080,1140,'shopping','collect'],[1140,1145,'home','home'],
   [1145,1160,'preparing','home'],[1160,1185,'dinner','home'],[1185,1205,'helping','home'],[1205,1440,'home','home']]},
  {local:2,ageGroup:'minor',labourStatus:'minor',occupation:null,openingOccupation:null,work:null,openingWork:null,event:null,
   earned:0,paidShifts:0,servings:1,buyer:false,daysWithoutFood:0,timeline:[[0,1160,'home','home'],
    [1160,1185,'dinner','home'],[1185,1205,'homework','home'],[1205,1440,'home','home']]}]
});
test('canonical anonymous model household uses a 30-day income range and real model commute trace, never ownership',()=>{
 const q=example(),[parent,kid]=q.members;
 Object.assign(q.receipt,{incomeDays:30,periodIncome:438,contributions:2,pensions:0,incomeSupport:2,
  packSales:9,mealSales:0,otherPortions:0,mealAid:0,order:null});
 Object.assign(parent,{openingPocket:3,pocket:10,lunch:null,
  personal:{gross:16,net:14,deduction:2,pension:0,support:2,benefit:0,spent:9,privateId:'remove'}});
 Object.assign(kid,{openingPocket:0,pocket:0,lunch:null});

const r=projectAnonymousHouseholdMobilityShape(q,query,popVehiclePlanningAuthority);
assert.ok(r);
assert.equal(r.modelHouseholdSize,2);assert.equal(r.modelAdults,1);
assert.equal(r.income.modelMonthlyHouseholdIncome,438);
assert.equal(r.income.modelEquivalentMonthlyIncomeInterval.min,292);
assert.ok(Math.abs(r.income.modelEquivalentMonthlyIncomeInterval.max-438/1.3)<1e-8);
assert.equal(r.travel.modeledCommuteLegs,2);assert.equal(r.travel.modeledWalkOnlyCommuteLegs,2);
assert.equal(r.travel.modeledTravelActivityMinutes.walk,60);
assert.equal(r.travel.modeledShoppingActivities,1);
assert.equal(r.modelCashIsBankDeposit,false);assert.equal(r.actualVehicles,null);assert.equal(r.approvedBudget,null);
assert.equal(r.grantsPurchase,false);assert.equal(r.modelIdentityLink,false);
assert.equal(r.coverage,'model-shape-checked-not-sealed');
q.receipt.incomeDays=29;
const partial=projectAnonymousHouseholdMobilityShape(q,query,popVehiclePlanningAuthority);
assert.equal(partial?.income.modelMonthlyHouseholdIncome,null);
assert.equal(partial?.income.modelPeriodIncome,438);
assert.equal(projectAnonymousHouseholdMobilityShape(q,{...query,local:3},popVehiclePlanningAuthority),null);
q.closingCash++;
assert.equal(projectAnonymousHouseholdMobilityShape(q,query,popVehiclePlanningAuthority),null);
});

import {createHash} from 'node:crypto';
import {attachLifeReport,lifeReportMode,lifeNamespace,lifeCalendar,lifeMetrics} from './world63-national-life-report.mjs';
import {publicLifeHash,validLifeClosure} from './world63-national-life-closure.mjs';
import {lifeFamilyMode} from './world63-national-life-family.mjs';
import {policy} from './offline-district-cycle/national-editions.mjs';
const unit=86400000,epochAt=1700000000000;
const hash=q=>createHash('sha256').update(JSON.stringify(q)).digest('hex');
const share=(n,d)=>Math.floor(n*d.ordinalLast/25000000)-Math.floor(n*(d.ordinalFirst-1)/25000000);
const catalogue={format:'national-life-source-v2',policy,kernelSha:'c'.repeat(64),
 rows:populationIndexInfo().districts.map((d,i)=>({...d,digest:hash(i),settlements:61+Number(i<82),employed:d.baselineEmployed,
  units:share(768678,d),jobs:share(12678963,d),households:share(13227834,d)}))};
const root=hash(catalogue);
const start=lifeCalendar(epochAt,epochAt).start;
const scope={epochId:'national-initial-world.formal.v2',epochAt,worldVersion:7,root,processedWorldMs:start+unit*3+1};
const baseResult={...scope,asOfWorldMs:scope.processedWorldMs,readOnly:true,index:populationIndexInfo()};
function sample(){
 const rows=catalogue.rows.map(d=>{
  const {district,population,households,employed:e}=d,minor=share(5823567,d),retired=share(2761857,d);
  return {...Object.fromEntries(lifeMetrics.map(k=>[k,0])),district,population,households,minor,retired,
   employed:e,employedNow:e,worked:e,paidShifts:e,portions:2*population-minor,earned:e*12,commuteLegs:2*e,jobseekers:population-e-minor-retired,privateId:'never-release'};
 });
 const totals=Object.fromEntries(lifeMetrics.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
 return {...scope,modelOnly:true,day:3,through:start+3*unit,closedHash:'1'.repeat(64),rows,totals};
}
async function fixture(){
 const report=sample(),t=report.totals;
 const totals={...t,formal:false,complete:true,day:3,cities:63,districts:296,settlements:18138,units:768678,jobs:12678963,
  workingAge:16414576,retailSupport:0,paidShifts:t.worked,fedPeople:t.population,portions:2*t.population-t.minor,bought:0,cash:t.earned,
  businessCash:0,inventory:0,unmet:0,stockGap:0,unaffordable:0,pantry:0,productionTax:0,residentReturn:0,sent:0,
  received:0,freightPaid:0,freightEarned:0,openingCash:0,openingBusiness:t.earned,walkOnly:t.worked,busLegs:0};
 const closed={root,day:3,periodIncome:t.earned*3,lastMonth:null,plan:'d'.repeat(64),publicHash:await publicLifeHash(t,report.rows),totals,
  audit:{day:3,verifiedBefore:true,verifiedReturnOrder:true,counts:{...totals,people:t.population,employed:t.employedNow}},
  entries:report.rows.map((r,i)=>({district:r.district,hash:hash(r.district),
   streetHash:hash('street/'+r.district),settlements:catalogue.rows[i].settlements})),nextTransfers:[]};
 const target=report.rows.at(-1),entry=closed.entries.at(-1);
 closed.entries[0].settlements+=entry.settlements-1;
 entry.settlements=1;
 const street={day:3,district:target.district,checkpoint:entry.hash,
  places:[{...target,id:'local',name:'本区',districtId:target.district,day:3,bought:0,walkOnly:target.worked,
   shopWalk:15,flows:[[480,720,30,target.worked,'local']],rides:[],visits:[]}]};
 entry.streetHash=hash(street);
 const progress={...scope,day:4,offset:0,clockRevision:2};
 const link=()=>{
  progress.closedHash=report.closedHash=hash(closed);
  progress.reportHash=hash(report);
 };
 link();
 return {progress,report,closed,street,link};
}
function environment(q,change=x=>x){
 const prefix=lifeNamespace(scope,root),keys=['progress','reports/3','national-life/'+root+'/3/complete',
  'national-life/'+root+'/3/street/'+q.street?.district];
 const reads=[];
 const archive={reads,async get(key){
  reads.push(key);
  const obj=[q.progress,q.report,q.closed,q.street][keys.indexOf(key.slice(prefix.length))];
  if(!key.startsWith(prefix)||!obj)return null;
  const raw=new TextEncoder().encode(JSON.stringify(obj));
  return change({etag:hash(obj),customMetadata:{digest:hash(obj)},size:raw.length,arrayBuffer:()=>raw.buffer},key);
 }};
 return {SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_NATIONAL_LIFE_ARCHIVE:archive,WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_VIEW:lifeReportMode};
}

import {readSealedPopulationVehiclePlanning,readFormalC38VehicleDistrictContext,joinDistrictMobilityPlanningContext} from './world63-family-mobility-pop25m-bridge.mjs';
test('actual sealed archive covers 25M without scanning people, model transport is explicit',async()=>{
const q=await fixture(),env=environment(q);
const v=await readSealedPopulationVehiclePlanning(env,baseResult,undefined,popVehiclePlanningAuthority);
assert.equal(v?.modeledPopulation,25000000);
assert.equal(v?.modeledHouseholds,13227834);
assert.equal(v?.modeledCommuteLegs,23582890);
assert.equal(v?.modeledPublicBusCommuteLegs,0);
assert.equal(v?.modeledWalkOnlyCommuteLegs,23582890);
assert.equal(v?.modeledPrivateCarCommuteLegs,null);
assert.equal(v?.actualAssignment,false);
assert.equal(env.WORLD63_NATIONAL_LIFE_ARCHIVE.reads.length,3);
const input={...baseResult,index:undefined,district:baseResult.index.districts.at(-1)};
const d=await readSealedPopulationVehiclePlanning(env,input,undefined,popVehiclePlanningAuthority);
assert.equal(d?.district,input.district.district);
assert.equal(d?.modeledPopulation,input.district.population);
assert.equal(await joinDistrictMobilityPlanningContext(env,{formalIdentityVerified:true},d,popVehiclePlanningAuthority),null);
assert.equal(await readSealedPopulationVehiclePlanning(env,{...baseResult,modelDay:(await attachLifeReport(env,baseResult)).modelDay},undefined,popVehiclePlanningAuthority),null);
q.progress.offset++;
assert.equal(await readSealedPopulationVehiclePlanning(env,input,undefined,popVehiclePlanningAuthority),null);
assert.equal(await readFormalC38VehicleDistrictContext(env,{local:1,place:'YD-TEST/main/0001'},popVehiclePlanningAuthority),null);
});
test('sealed anonymous household is read only and late or mixed identity lookups fail',async()=>{
 const district=baseResult.index.districts.at(-1),input={...baseResult,index:undefined,district},place='YD-TEST/main/0001';
 const query={place,local:1,day:3};
 const q=await fixture(),row=q.street.places[0];
 row.id=row.flows[0][4]=place;
 q.closed.entries.at(-1).streetHash=hash(q.street);q.link();
 const family={...query,first:1,modelOnly:true,district:district.district,homeType:'house',
  closingCash:2,pantry:0,earned:0,served:1,receipt:{openingCash:2,openingPantry:1,spent:0,bought:0,
   packSales:0,mealSales:0,mealAid:0,otherPortions:0,order:null,
   benefit:0,donated:0,received:0,incoming:0,joint:null},members:[
    {local:1,ageGroup:'retired',labourStatus:'retired',occupation:null,openingOccupation:null,work:null,openingWork:null,event:null,
     openingPocket:2,pocket:2,lunch:null,earned:0,paidShifts:0,servings:1,buyer:false,daysWithoutFood:0,timeline:[[0,480,'home','home'],
      [480,960,'retired','home'],[960,1085,'home','home'],[1085,1100,'preparing','home'],
      [1100,1125,'dinner','home'],[1125,1440,'home','home']]}]};
 let calls=0,last,alter=()=>{};
 const env=environment(q);
 env.WORLD63_NATIONAL_LIFE_READER={readHousehold:async request=>{
  calls++;last=request;
  const out={...request,family:structuredClone(family)};
  out.family.extraneousId='secret';alter(out);
  return out;
 }};

assert.equal(await readSealedPopulationVehiclePlanning(env,input,query,popVehiclePlanningAuthority),null);
env.WORLD63_NATIONAL_LIFE_HOUSEHOLDS=lifeFamilyMode;
const view=await readSealedPopulationVehiclePlanning(env,input,query,popVehiclePlanningAuthority);
assert.equal(view?.coverage,'sealed-anonymous-household-model-only');assert.equal(view?.modelHouseholdSize,1);
assert.equal(view?.modelRetired,1);assert.equal(view?.modelClosingCash,2);
assert.equal(view?.actualVehicles,null);assert.equal(view?.grantsDriving,false);assert.equal(Object.hasOwn(view,'local'),false);
assert.equal(Object.hasOwn(view,'place'),false);
assert.equal(await readSealedPopulationVehiclePlanning(env,input,{...query,formalOrdinal:1},popVehiclePlanningAuthority),null);
assert.equal(calls,1);
alter=()=>{q.progress.offset++};
assert.equal(await readSealedPopulationVehiclePlanning(env,input,query,popVehiclePlanningAuthority),null);
assert.equal(calls,2);
});
