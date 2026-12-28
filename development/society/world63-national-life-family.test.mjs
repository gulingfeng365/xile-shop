import test from 'node:test';
import assert from 'node:assert/strict';
import {validModelPlace,householdProjection,publicModelHousehold} from './world63-national-life-family.mjs';
import {markets} from '../../site/city2d-employment.js';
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
test('a family selector is local, requires a district and day, and never mixes with a registered resident',()=>{
 const url=new URL('https://model.invalid/');
 const read=(fields={},remove=null)=>{
  url.search=new URLSearchParams({district,modelPlace:query.place,modelResident:'2',modelDay:'30',...fields});
  if(remove)url.searchParams.delete(remove);
  return populationIndexRequest(url);
 };
 assert.deepEqual(read(),{ok:true,district,modelFamily:{place:query.place,local:2,day:30}});
 for(const field of ['district','modelPlace','modelResident','modelDay']){
  assert.equal(read({},field).ok,false,field);
  read();url.searchParams.append(field,url.searchParams.get(field));
  assert.equal(populationIndexRequest(url).ok,false,field);
 }
 for(const field of ['resident','opening','foo'])assert.equal(read({[field]:'1'}).ok,false);
 for(const bad of ['0','-1','1e3','1.5','01','1 ','9999999999','']){
  for(const field of ['modelResident','modelDay'])assert.equal(read({[field]:bad}).ok,false);
 }
 assert.equal(read({modelResident:'25000000'}).ok,false);
 for(const s of ['YD-BC-01/main/0001/','YD-BC-01/main/1','YD-BC-01//0001','../../main/0001','bad']){
  assert.equal(validModelPlace(s),false);
  assert.equal(read({modelPlace:s}).ok,false);
 }
});

test('family reply contains one household, balances its purchases and removes all other metadata',{skip:!markets.length},()=>{
 const x=example();
 x.householdId='private';x.homeAddress='private';x.members[0].slot=100;x.members[1].coordinates=[3,4];
 x.members[0].work.name='secret';x.members[0].work.duty='secret';x.members[0].work.pay=55;
 x.receipt.joint.other=101;x.receipt.firm=7;x.members[0].name='private';
 assert.deepEqual(publicModelHousehold(x,query),example());
 for(const patch of [
  h=>h.first++,h=>h.day++,h=>h.local++,h=>h.place+='0',h=>h.district+='0',h=>h.homeType='office',
  h=>h.closingCash++,h=>h.pantry++,h=>h.earned++,h=>h.served--,h=>h.receipt.bought++,
  h=>h.receipt.joint.lead=false,h=>h.receipt.joint.paid++,h=>h.receipt.incoming=2,
  h=>h.members[0].work.role=1,h=>h.members[0].work.sector=0,h=>h.members[0].openingWork.unitIndex=25000000,
  h=>h.members[0].work.destination='fake',h=>h.members[0].occupation='unverified',h=>delete h.members[0].work,
  h=>h.members[1].buyer=true,h=>h.members[1].occupation='错',h=>h.members[1].openingOccupation='错',
  h=>h.members[1].local--,h=>h.members[0].paidShifts++,h=>h.members[1].daysWithoutFood=1,
  h=>h.members[0].timeline[1][0]++,h=>h.members[0].timeline[2][2]='home',h=>h.members[0].timeline.pop(),
  h=>h.members[0].timeline[3].push('private'),h=>h.members[0].timeline[0][3]='other',
  h=>h.members[0].timeline[7][2]='home',h=>h.members[0].timeline[8][2]='home',
  h=>h.members[0].timeline[9][2]='homework',h=>h.members[1].timeline[2][3]='bus',
  h=>{h.members[1].timeline[0][1]--;h.members[1].timeline[1][0]--}
 ]){
  const data=example();patch(data);
  assert.equal(publicModelHousehold(data,query),null,String(patch));
 }
 assert.equal(publicModelHousehold(x,{...query,population:1}),null);
});

const file=process.env.NATIONAL_VIEWER_DB;
test('household navigation reaches the first and last resident of all 18,138 settlements',
 {skip:!file||!process.env.NATIONAL_VIEWER_DAY},async t=>{
 const {nationalLayout}=await import('./offline-district-cycle/national-layout.mjs');
 const {openNationalWorkday}=await import('./offline-district-cycle/national-workday.mjs');
 const day=Number(process.env.NATIONAL_VIEWER_DAY),layout=await nationalLayout();
 const reader=await openNationalWorkday(file,{readOnly:true});
 t.after(()=>reader.close());
 const ids=new Set(),cities=new Set(),index=populationIndexInfo().districts;
 let start=1,checks=0;
 for(const [i,d] of layout.entries()){
  cities.add(d.city);
  assert.equal(d.district,index[i].district);
  assert.equal(start,index[i].ordinalFirst);
  for(const {id:place,population} of d.places){
   assert.ok(validModelPlace(place)&&!ids.has(place),place);
   ids.add(place);
   for(const local of [1,population]){
    const q={day,district:d.district,place,population,local};
    const h=householdProjection(reader,start,q);
    assert.ok(h,JSON.stringify(q));
    assert.equal(h.members[local===1?0:h.members.length-1].local,local);
    checks++;
   }
   start+=population;
  }
  assert.equal(start-1,index[i].ordinalLast);
 }
 assert.deepEqual([cities.size,layout.length,ids.size,checks,start-1],[63,296,18138,36276,25000000]);
 t.diagnostic(JSON.stringify({day,settlements:ids.size,checks,first:1,last:start-1}));
});

test('a personal salary on an approved model reply reconciles pay, charges, household costs and child support',
 {skip:!markets.length},()=>{
 const q=example(),[parent,kid]=q.members;
 Object.assign(q.receipt,{incomeDays:30,periodIncome:438,contributions:2,pensions:0,incomeSupport:2,
  packSales:9,mealSales:0,otherPortions:0,mealAid:0,order:null});
 Object.assign(parent,{openingPocket:3,pocket:10,lunch:null,
  personal:{gross:16,net:14,deduction:2,pension:0,support:2,benefit:0,spent:9,privateId:'remove'}});
 Object.assign(kid,{openingPocket:0,pocket:0,lunch:null});
 const result=publicModelHousehold(q,query);
 assert.equal(result?.members[0].personal.net,14);
 assert.equal(result.members[0].personal.privateId,undefined);
 assert.equal(result.members[1].personal,undefined);
 for(const change of [x=>x.members[0].personal.net++,x=>x.members[0].personal.deduction--,
  x=>x.members[0].personal.spent--,x=>x.members[1].personal=x.members[0].personal,
  x=>x.members[0].pocket++,x=>x.members[0].personal.pension++]){
  const input=structuredClone(q);change(input);
  assert.equal(publicModelHousehold(input,query),null);
 }
});
