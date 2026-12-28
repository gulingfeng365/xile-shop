import test from 'node:test';
import assert from 'node:assert/strict';
import {populationIndexInfo,populationIndexRequest} from './world63-pop-generated-index.mjs';
import {householdProjection} from './world63-national-life-family.mjs';
import {publicTrips} from './offline-district-cycle/national-public-trips.mjs';
import {streetSchedule} from '../../site/city2d-national-life-motion.js';
import {visibleJourney,followsJourney} from './world63-national-life-traveller.mjs';

const district=populationIndexInfo().districts[0].district,id='YD-BC-01/main/0001';
test('street queries are bound to one local cursor, day and minute, with no simultaneous direct lookup',()=>{
 const base={feed:'occupation-population-index',district,modelPlace:id,modelGroup:'ride:bus:465:470',
  modelMinute:'466',modelAfter:'0',modelDay:'30'};
 const request=(patch={},remove=null,duplicate=null)=>{
  const url=new URL('https://model.invalid/?'+new URLSearchParams({...base,...patch}));
  if(remove)url.searchParams.delete(remove);
  if(duplicate)url.searchParams.append(duplicate,url.searchParams.get(duplicate));
  return populationIndexRequest(url);
 };
 assert.deepEqual(request(),{ok:true,district,modelFamily:{day:30,place:id,group:base.modelGroup,minute:466,after:0}});
 for(const key of Object.keys(base)){
  assert.ok(!request({},null,key).ok,key);
  if(key!=='feed')assert.ok(!request({},key).ok,key);
 }
 for(const bad of [{modelResident:'2'},{modelMinute:'1440'},{modelMinute:'0.5'},{modelAfter:'01'},{modelAfter:'-1'},
  {resident:'2'},{pn:'PN000000001'},{opening:'1'},{minute:'2'},{modelAfter:'25000000'}])assert.ok(!request(bad).ok);
 for(const modelGroup of ['walk:480:720:30:'+id,'shop:1080','ride:exit:433:440',
  'meal:market:1020','meal:community:1080','meal:restaurant:1080','meal:courier:1050'])assert.ok(request({modelGroup}).ok);
 for(const modelGroup of ['walk:480:720:30:../x','walk:480:720:121:'+id,'walk:480:701:30:'+id,
  'meal:delivery:1020','meal:courier:1040','meal:market:1110','meal:market:1020:1',
  'shop:0','shop:1080:1','ride:bus:0465:470','ride:seat:465:470','ride:bus:471:470','ride:bus:465:470:0',''])
  assert.ok(!request({modelGroup}).ok,modelGroup);
});
test('a cursor cannot target a non-existent street group or a different member of the returned family',()=>{
 const row={id,population:3,shopWalk:12,flows:[[480,720,25,1,id]],rides:[[0,1,[455,460,465,470,475],[720,730,735,740,750]]],visits:[[1080,1]]};
 const q={day:1,group:'ride:bus:465:470',minute:465,after:0,place:id};
 const h={day:1,local:2,place:id,members:[{local:1,paidShifts:0,timeline:[[0,1440,'home','home']]},
  {local:2,paidShifts:1,timeline:[[465,470,'outbound','bus']]}]};
 assert.ok(visibleJourney(row,q)&&followsJourney(h,q));
 for(const change of [{minute:464},{minute:470},{place:'elsewhere'},{group:'ride:bus:465:469'},
  {group:'walk:480:720:25:'+id}, {after:3}])assert.ok(!visibleJourney(row,{...q,...change}),JSON.stringify(change));
 for(const change of [{minute:470},{place:'elsewhere'},{day:2},{after:2},{group:'ride:bus:465:469'}]){
  assert.ok(!followsJourney(h,{...q,...change}));
 }
 assert.ok(!followsJourney({...h,local:1},q));
 assert.equal(visibleJourney(row,{...q,minute:1092,group:'shop:1080'}),false);
 assert.equal(visibleJourney(row,{...q,minute:1139,group:'shop:1080'}),true);
});

const file=process.env.NATIONAL_VIEWER_DB;
test('verify actual commuters, packet buyers, diners and couriers on every settlement street',
 {skip:!file||!process.env.NATIONAL_VIEWER_DAY},async t=>{
 const {openNationalWorkday}=await import('./offline-district-cycle/national-workday.mjs');
 const day=Number(process.env.NATIONAL_VIEWER_DAY),reader=await openNationalWorkday(file,{readOnly:true});
 t.after(()=>reader.close());
 const {totals,places}=reader.snapshot(day);
 const {pickupMinutes}=await import('./offline-district-cycle/national-street.mjs');
 const duration=pickupMinutes();
 assert.ok(totals.complete);
 let first=1,walkers=0,shoppers=0,buses=0,spending=0;
 const mealGroups={market:0,restaurant:0,community:0,courier:0};
 let deliveries=0;
 for(const p of places){
  const {id,flows,shopWalk,population,districtId}=p;
  const row={id,flows,shopWalk:shopWalk??duration.get(id),population,worked:p.worked};
  publicTrips(p,row);
  const plan=streetSchedule(row);
  function check(minute,group){
   const q={group,minute,place:id,day,after:0};
   assert.ok(visibleJourney(row,q),JSON.stringify(q));
   const slot=reader.onStreet(first,minute,group);
   assert.ok(slot>=first&&slot<first+population,JSON.stringify(q));
   const family=householdProjection(reader,first,{day,place:id,district:districtId,local:slot-first+1,population});
   assert.ok(followsJourney(family,q),JSON.stringify({slot,q}));
   return slot;
  }
  const [start,end,walk,,dest]=plan.flows.find(f=>f[5]);
  const key=['walk',start,end,walk,dest].join(':');
  const slot=check(start-1,key);
  assert.equal(reader.onStreet(first,end,key),slot,'different commuter after the shift');
  walkers++;
  if(row.visits.length){
   const shop=row.visits[0][0];
   check(shop,'shop:'+shop);shoppers++;
  }else assert.equal(p.shoppers,0);
  for(const [time,market,restaurant,community,orders,early] of row.mealVisits??[]){
   for(const [name,n] of Object.entries({market,restaurant,community}))if(n){
    const group='meal:'+name+':'+time;
    const id=check(time,group);
    if(row.shopWalk>1)assert.equal(reader.onStreet(first,time+59,group),id,'different customer on the return trip');
    assert.equal(reader.onStreet(first,time+30,group),null,'inside the counter is not a street position');
    mealGroups[name]++;
   }
   for(const [minute,n] of [[time,early],[time+30,orders-early]])if(n){
    const group='meal:courier:'+minute;
    const id=check(minute+15,group);
    assert.equal(reader.onStreet(first,minute+29,group),id);
    assert.equal(reader.onStreet(first,minute+30,group),null);
    mealGroups.courier++;deliveries+=n;
   }
  }
  if(p.spent)spending++;
  if(plan.stops.length){
   const [, ,out]=row.rides.find(([, ,out])=>out[2]===plan.stops[0]);
   check(out[2],'ride:bus:'+out[2]+':'+out[3]);buses++;
  }
  first+=population;
 }
 assert.deepEqual([first-1,walkers,buses],[25000000,18138,63]);
 assert.equal(shoppers,places.filter(r=>r.shoppers).length);
 if(places.some(p=>p.mealVisits)){
  assert.equal(deliveries,totals.deliveries);
  assert.ok(Object.values(mealGroups).every(n=>n>0));
  assert.equal(spending,18138);
 }
 t.diagnostic(JSON.stringify({day,walkers,shoppers,buses,spending,mealGroups,deliveries}));
});
