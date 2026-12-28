import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {openNationalWorkday} from './national-workday.mjs';

function verifyFood(r,prior){
 const hot=r.workMeals+r.schoolMeals+r.communityMeals+r.restaurantMeals+r.deliveryMeals;
 assert.equal(r.openingInventory,prior?.inventory??2*r.population-r.minor);
 assert.equal(r.openingFresh,prior?.freshLeft??0);
 assert.equal(r.openingKitchen,prior?.kitchenLeft??0);
 assert.equal(r.aidLimit,Math.floor((prior?.spent??0)/5));
 assert.ok(r.mealAid<=r.aidLimit);
 assert.equal(r.spent,r.packSales+r.mealSales-r.mealAid);
 assert.equal(r.inventory+r.bought+r.kitchenPacks,r.openingInventory+r.produced+r.received-r.sent);
 assert.equal(r.openingKitchen+2*r.kitchenPacks,hot+r.kitchenLeft);
 assert.equal(r.openingFresh+5*r.produceCrates,r.homeCooked+r.freshLeft);
 assert.ok(r.kitchenLeft>=0&&r.kitchenLeft<2&&r.freshLeft>=0&&r.freshLeft<5);
 assert.equal(r.homeCooked%2,0);
 assert.equal((prior?.pantry??0)+2*r.bought+hot+r.homeCooked,r.pantry+r.portions);
}

test('national census resumes at a district boundary and conserves two full workdays',{skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'local-census-')),path=join(dir,'day.db');
 let run=await openNationalWorkday(path);
 t.after(()=>{run.close();rmSync(dir,{recursive:true,force:true})});
 const opening=run.opening(),before=run.resident(24999999,600);
 const family=run.household(25000000,600);
 assert.equal(family.receipt,null);
 assert.ok(family.members.every(x=>x.ageGroup==='minor'?x.pocket===0:x.pocket>0));
 assert.equal(family.members.reduce((n,x)=>n+x.pocket,0),family.closingCash);
 assert.equal(family.householdFirst,24999997);
 assert.equal(family.members.length,4);
 assert.equal(family.members.filter(x=>x.job).length,2);
 assert.equal(before.labourStatus,'employed');
 assert.ok(before.career.experience>=before.job.requires);
 assert.ok(family.members.every(x=>x.dwelling.unit===before.dwelling.unit&&!x.worked&&!x.earned));
 assert.equal(opening.historicalEmployed,16088066);
 assert.equal(opening.employed,11791445);
 assert.equal(opening.newHires,0);
 assert.equal(opening.vacant,887518);
 assert.equal(opening.worked,0);
 assert.equal(before.worked,false);
 assert.ok(before.job.workplace.id);
 assert.deepEqual(before.openingJob.workplace,before.job.workplace);
 assert.throws(()=>run.advance(2));
 assert.equal(run.advance(1,3),3);
 assert.equal(run.snapshot(1).totals.complete,false);
 // An interrupted dispatch must have the exact original plan.
 // Re-tallying on a half-settled district mix could double-spend inventory.
 const plans=new DatabaseSync(path);
 const plan=plans.prepare('SELECT * FROM local_census_supply').get();
 plans.exec('DELETE FROM local_census_supply');
 assert.throws(()=>run.advance(1,1),/missing-supply-plan/);
 assert.throws(()=>run.snapshot(1),/missing-supply-plan/);
 plans.prepare('INSERT INTO local_census_supply VALUES(?,?,?,?)').run(plan.id,plan.day,plan.body,plan.digest);
 plans.exec("UPDATE local_census_supply SET body='{}'");
 assert.throws(()=>run.advance(1,1),/supply-checksum/);
 assert.throws(()=>run.snapshot(1),/census-dispatch/);
 plans.prepare('UPDATE local_census_supply SET body=?').run(plan.body);
 plans.close();
 assert.equal(run.snapshot(1).totals.districts,3);
 assert.throws(()=>run.advance(2));
 run.close();
 run=await openNationalWorkday(path);
 assert.equal(run.advance(1),293);
 const {totals:a,places,reports}=run.snapshot(1);
 assert.deepEqual([a.cities,a.districts,a.settlements,a.population,a.households,a.pending],[63,296,18138,25000000,13227834,0]);
 assert.equal(new Set(places.map(p=>p.id)).size,18138);
 assert.equal(a.employedNow,11791445);
 assert.equal(a.newHires,0);
 assert.equal(a.openingCash,2614527483);
 assert.equal(a.resting,1685249);
 assert.equal(a.hungry,0);
 assert.equal(a.unmet,0);
 for(const channel of ['workMeals','schoolMeals','communityMeals','restaurantMeals','deliveryMeals','deliveries','homeCooked','bought'])
  assert.ok(a[channel]>0,channel);
 assert.equal(a.advertised,0);
 assert.equal(a.reserved,3780);
 assert.equal(a.units,768678);
 assert.equal(a.busRiders,8820);
 assert.equal(a.walkOnly+a.busRiders,a.worked);
 assert.equal(a.busLegs,2*a.busRiders);
 assert.equal(places.filter(p=>p.busRiders>0).length,63);
 let first=1;
 for(const r of reports){
  for(const p of r.places){
   assert.equal(p.shoppers,p.visits.reduce((s,v)=>s+v[1],0));
   if(!p.rides?.length)continue;
   const trip=p.rides[0],person=run.resident(first+trip.slots[0],trip.start);
   const id=run.openingPosition(person.slot);
   assert.equal(run.slotForOpening(id.ordinal),person.slot);
   assert.equal(id.unitId,person.openingJob.workplace.id);
   assert.equal(id.rosterRole,person.openingJob.role);
   const trace=run.dayTrace(person.slot);
   assert.equal(trace.points.length,1440);
   for(const minute of [0,person.job.depart,trip.start,person.job.end,person.job.arrive,1439]){
    const v=run.resident(person.slot,minute);
    assert.deepEqual(trace.points[minute],[v.activity,v.travelMode,v.position]);
   }
   assert.deepEqual(person.job.bus.outbound.access[0],person.routes.home);
   assert.deepEqual(person.job.bus.inbound.last.at(-1),person.routes.home);
   assert.equal(person.activity,'working');
   assert.equal(person.job.bus.outbound.seat,trip.outbound.seatFirst);
   assert.equal(person.job.bus.inbound.vehicleId,trip.inbound.vehicleId);
   assert.equal(run.resident(person.slot,person.job.depart).activity,'outbound');
   assert.equal(run.resident(person.slot,person.job.end).activity,'returning');
   assert.ok(!person.shopAt||person.shopAt>=person.job.arrive);
  }
  first+=r.population;
 }
 assert.ok(a.resting>0&&a.crossSettlement>0&&a.workingAge>a.employedNow);
 assert.equal(a.employedNow+a.jobseekers+a.students+a.inactive,a.workingAge);
 assert.equal(a.workingAge,16414576);
 assert.equal(a.worked+a.resting,a.employed);
 for(const r of reports){
  assert.equal(r.tasks.flat().reduce((x,y)=>x+y),r.paidShifts);
  assert.equal(r.openingCash+r.earned+r.residentReturn,r.spent+r.cash);
  assert.equal(r.pensions+r.incomeSupport,r.contributions);
  assert.ok(r.contributions<=Math.floor(r.earned*.12));
  assert.equal(r.periodIncome,r.earned+r.residentReturn);
  assert.equal(r.incomeDays,1);
  verifyFood(r);
  assert.equal(r.commuteLegs,2*r.worked);
  assert.equal(r.fedPeople+r.hungry,r.population);
 }
 assert.equal(run.advance(1),0);
 assert.ok(a.jointPacks>=0&&a.jointPacks*2<=a.shoppers);
 assert.deepEqual(run.snapshot(1).totals,a);
 const youngest=run.resident(25000000,600);
 assert.equal(youngest.ageGroup,"minor");
 assert.equal(youngest.job,null);
 assert.equal(youngest.activity,"study");
 const resident=minute=>run.resident(24999999,minute);
 const person=resident(0);
 assert.ok(person.worked&&person.job.workplace.id);
 assert.deepEqual(person.job.workplace,before.job.workplace);
 assert.equal(person.job.rank,before.job.rank);
 assert.equal(person.career.experience,before.career.experience+person.paidShifts);
 assert.equal(person.earned,person.job.pay*person.paidShifts);
 const familyToday=run.household(25000000);
 const {receipt}=familyToday;
 assert.equal(familyToday.closingCash,family.closingCash+familyToday.earned+receipt.benefit+receipt.pensions+receipt.incomeSupport-receipt.contributions-receipt.spent);
 assert.equal(familyToday.served+familyToday.pantry,receipt.openingPantry+receipt.incoming+receipt.otherPortions+receipt.received-receipt.donated);
 assert.equal(receipt.spent,receipt.packSales+receipt.mealSales-receipt.mealAid);
 assert.equal(receipt.periodIncome,receipt.benefit+familyToday.earned+receipt.pensions+receipt.incomeSupport-receipt.contributions);
 assert.equal(familyToday.earned,familyToday.members.reduce((s,p)=>s+p.earned,0));
 const {start,end,depart,arrive}=person.job;
 assert.deepEqual([depart-1,depart,start,end,arrive].map(m=>resident(m).activity),
  ['home','outbound','working','returning','home']);
 const shopper=familyToday.members.find(m=>m.buyer);
 assert.ok(shopper&&shopper.routes.shopMinutes>=1&&shopper.routes.shopMinutes<=20);
 const {points}=run.dayTrace(shopper.slot),m=shopper.shopAt;
 assert.deepEqual(points[m],['shopping','walk',shopper.routes.home]);
 assert.deepEqual(points[m+30],['shopping','collect',shopper.routes.shop.at(-1)]);
 assert.deepEqual(points[m+60].slice(0,1),['home']);
 assert.deepEqual(points[m+60][2],shopper.routes.home);
 assert.equal(points.filter(p=>p[0]==='shopping').length,60);
 points[m][2][0]=-80;
 assert.deepEqual(run.resident(shopper.slot,m).position,shopper.routes.home);
 assert.equal(run.dayTrace(25000000).points[600][2],null);
 assert.throws(()=>run.dayTrace(0));
 assert.throws(()=>run.openingPosition(25000001));
 assert.throws(()=>run.slotForOpening(1.5));
 assert.equal(run.advance(2,16),16);
 const partial=run.snapshot(2);
 // With opening stocks, day two has no unmet order to ship.
 // The opening-jobs test resumes a nonempty day-four manifest.
 assert.deepEqual(partial.transfers,[]);
 run.close();
 run=await openNationalWorkday(path);
 assert.equal(run.advance(2),280);
 assert.deepEqual(run.snapshot(2).transfers,partial.transfers);
 assert.equal(run.advance(2),0);
 const b=run.snapshot(2).totals;
 assert.ok(b.newHires>0&&b.newHires<=b.advertised&&b.newHires<opening.vacant);
 assert.equal(b.employedNow,a.employedNow+b.newHires);
 assert.equal(b.sent,b.received);
 assert.equal(b.productionTax,b.residentReturn);
 assert.ok(b.residentReturn>0&&b.relievedHomes>0);
 assert.equal(b.sent,0);
 assert.equal(b.freightPaid,b.freightEarned);
 assert.equal(b.cash,a.cash+b.earned+b.residentReturn-b.spent);
 assert.equal(a.businessCash+a.cash,b.businessCash+b.cash);
 assert.equal(a.inventory+b.produced,b.bought+b.inventory+b.kitchenPacks);
 const next=run.snapshot(2).reports;
 const previous=new Map(reports.map(r=>[r.district,r]));
 for(const r of next)verifyFood(r,previous.get(r.district));
 assert.equal(b.unmet+b.portions,2*b.population-b.minor);
 assert.equal(a.pantry+2*b.bought+b.workMeals+b.schoolMeals+b.communityMeals+b.restaurantMeals+b.deliveryMeals+b.homeCooked,b.pantry+b.portions);
 assert.equal(b.unmet,b.stockGap+b.unaffordable);
 assert.deepEqual([b.sharedPortions,b.giftPacks,b.soldOut,b.unaffordable,b.hungry,b.unmet],[0,0,0,0,0,0]);
 assert.deepEqual(resident(0).job.workplace,person.job.workplace);
 assert.equal(resident(0).job.rank,person.job.rank);
 assert.throws(()=>run.advance(1));
 const observer=await openNationalWorkday(path,{readOnly:true});
 try{
  assert.throws(()=>observer.advance(3),/read-only-census/);
  const current=observer.household(25000000);
  assert.deepEqual(current,run.household(25000000));
  assert.equal(current.receipt.openingCash,familyToday.closingCash);
  assert.equal(current.receipt.openingPantry,familyToday.pantry);
  assert.equal(current.receipt.buyer,current.members.find(m=>m.buyer)?.slot??null);
  assert.throws(()=>observer.household(0));
  assert.throws(()=>observer.household(25000001));
  const original=observer.resident(24999999);
  original.job.workplace.name='tamper';
  assert.notEqual(original.job.workplace.name,observer.resident(24999999).job.workplace.name);
 }finally{observer.close()}
 run.resident(1);
 const db=new DatabaseSync(path);
 db.prepare('UPDATE local_census_day SET cash=zeroblob(length(cash)) WHERE district=?').run(reports[0].district);
 db.close();
 assert.throws(()=>run.resident(1),/census-checksum/);
 assert.throws(()=>run.advance(2),/census-checksum/);
 assert.throws(()=>run.advance(3));
});
