import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {markets} from '../../../site/city2d-employment.js';
import {industries} from '../../../site/city2d-jobs.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {openingRoster,workedFlag,employedFlag,upper} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {incomeByDistrict,initialSavings} from './national-savings.mjs';
import {startCareers,attributes,eligible,entryStatus} from './national-careers.mjs';
import {openNationalWorkday} from './national-workday.mjs';
import {censusStore} from './national-store.mjs';
import {nationalLayout} from './national-layout.mjs';
import {simulateDistrict} from './national-kernel.mjs';
import {beginPockets,settlePockets} from './national-pockets.mjs';
import {incomeMetrics,readInsurance,settleInsurance,finishIncome} from './national-income.mjs';
import {foodMetrics,kitchenMetrics} from './national-dining.mjs';
import {auditDistrict,summarizeAudits} from './national-household-audit.mjs';

function insuranceNet(code){
 const {pensions,incomeSupport,contributions}=readInsurance(code);
 return pensions+incomeSupport-contributions;
}

// Test-only mid-month upgrade. Changing the provider and the calendar
// changes the daily insurance weights and rounding. Keep each family's
// actual balance at the production-return queue unchanged, so the same
// later payments and orders can be checked against the new receipts.
function repriceCover(book,state,before){
 const {careers,events,flags,report,receipts}=state;
 const payees=new Uint8Array(flags.length);
 const old=receipts.insurance,insurance=new Uint16Array(old.length);
 for(let rank=0;rank<book.capacity;rank++){
  const worker=(careers.relief[rank]||careers.holders[rank])-1;
  if(worker<0||!(flags[worker]&workedFlag))continue;
  const wage=industries[book.sector[rank]].jobs[book.role[rank]].pay;
  payees[worker]=wage*(events[worker]&16?2:1);
  insurance[upper(book.families,worker)-1]+=payees[worker];
 }
 assert.equal(insurance.reduce((n,x)=>n+x,0),report.earned);
 const cash=before.cash.map((v,h)=>v+insurance[h]),queue=cash.slice();
 const periodIncome=new Uint16Array(old.length);
 report.incomeDays=settleInsurance({book,flags,events,day:report.day,places:report.places,cash,insurance,periodIncome});
 for(let h=0;h<old.length;h++){
  const adjustment=insuranceNet(old[h])-insuranceNet(insurance[h]);
  before.cash[h]+=adjustment;
  if(before.cash[h]<0||cash[h]+adjustment!==queue[h]+insuranceNet(old[h]))assert.fail('changed queue balance');
 }
 assert.equal(before.cash.reduce((n,x)=>n+x,0),report.openingCash);
 Object.assign(receipts,{insurance,periodIncome});
 // This fixture changes the starting funds as well as contributions.
 // Recompute all personal amounts from the adjusted opening at upgrade.
 receipts.openPockets=beginPockets(book,null,before.cash);
 assert.equal(settlePockets(book,before.cash,state.cash,receipts,payees),report.earned);
 report.periodIncome=finishIncome(receipts);
 for(const key of incomeMetrics)report[key]=report.places.reduce((n,p)=>n+p[key],0);
}

test('audit every resident, household and unit from two isolated, committed district heads',
 {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'audit-homes-')),path=join(dir,'day.db');
 let run,store;
 t.after(()=>{run?.close();store?.close();rmSync(dir,{recursive:true,force:true})});
 run=await openNationalWorkday(path);
 const advanced=[];
 run.advance(1,2,row=>advanced.push(row));
 assert.equal(advanced.length,2);
 assert.equal(summarizeAudits(advanced).verifiedReturnOrder,true);
 const layout=await nationalLayout(),income=await incomeByDistrict();
 store=censusStore(path,layout,markets,industries);
 const rows=[];
 for(const d of layout.slice(0,2)){
  const book=openingRoster(d);Object.assign(book,planWorksites(d,book));
  const state=store.read(d,book);
  const before={cash:initialSavings(d,book,income.get(d.district)),pantry:new Uint8Array(book.families.length-1),
   funds:startCareers(d,book,null).funds};
  const audit=a=>auditDistrict(d,book,state,a);
  const full=audit(before);
  const opening={...before,pressure:new Uint8Array(d.population)};
  const withOrder=audit(opening);
  assert.deepEqual(withOrder,advanced[rows.length]);
  assert.equal(withOrder.verifiedReturnOrder,true);
  assert.equal(full.verifiedReturnOrder,false);
  assert.equal(audit().verifiedReturnOrder,false);
  assert.equal(full.verifiedBefore,true);
  assert.equal(audit().verifiedBefore,false);
  assert.deepEqual(audit().counts,full.counts);
  assert.equal(full.counts.people,d.population);
  assert.equal(full.counts.openingPantry,0);
  assert.equal(full.counts.employed,book.posts);
  assert.equal(full.counts.units,book.units);
  assert.equal(full.counts.singleShifts+2*full.counts.doubleShifts,state.report.paidShifts);
  assert.equal(full.counts.longHungry,0);
  assert.equal(full.counts.hungry,0);
  for(const key of [...foodMetrics,...incomeMetrics])assert.equal(full.counts[key],state.report[key],key);
  assert.equal(full.counts.spent,full.counts.packSales+full.counts.mealSales-full.counts.mealAid);
  rows.push(full);
  if(rows.length>1)continue;

  function corrupt(obj,key,value,pattern=/household audit/){
   const prior=obj[key];
   obj[key]=value;
   assert.throws(()=>audit(before),pattern);
   obj[key]=prior;
  }
  const {careers,receipts,events,report}=state;
  assert.throws(()=>audit({...opening,pressure:new Uint8Array(1)}),/vector shape/);
  assert.throws(()=>audit({pressure:opening.pressure}),/vector shape/);
  opening.pressure[0]=1;
  assert.throws(()=>audit(opening),/prior hunger streak/);
  opening.pressure[0]=0;

  // Exchange one two-coin payment between equally funded, positive
  // recipients of this settlement. Every opening and closing total,
  // the number of recipients and the old two-coin bound still match.
  const {benefits,periodIncome,insurance}=receipts;
  const secondAdult=receipts.openPockets.findIndex(v=>v>0);
  assert.ok(secondAdult>=0);
  corrupt(receipts.openPockets,secondAdult,receipts.openPockets[secondAdult]+1,/personal payroll/);
  corrupt(receipts.pockets,secondAdult,receipts.pockets[secondAdult]+1,/personal payroll/);
  corrupt(receipts,'pockets',null,/personal payroll/);
  corrupt(receipts,'periodIncome',undefined,/income vectors/);
  corrupt(receipts,'insurance',undefined,/income vectors/);
  corrupt(report,'incomeDays',2,/income vectors/);
  corrupt(report,'periodIncome',report.periodIncome+1,/income total/);
  for(const key of incomeMetrics)corrupt(report,key,report[key]+1,/income clearing/);
  // Keep both aggregate totals untouched. A different recipient or an
  // invented contribution must still be rejected at household level.
  const paid=periodIncome.findIndex(x=>x>0),otherHome=(paid+1)%periodIncome.length;
  assert.ok(paid>=0);
  periodIncome[paid]--;periodIncome[otherHome]++;
  assert.throws(()=>audit(before),/period income/);
  periodIncome[paid]++;periodIncome[otherHome]--;
  const payer=insurance.findIndex(x=>(x&31)>0),exempt=insurance.findIndex(x=>!(x&31));
  assert.ok(payer>=0&&exempt>=0);
  insurance[payer]--;insurance[exempt]++;
  assert.throws(()=>audit(before),/unfunded income/);
  insurance[payer]++;insurance[exempt]--;
  assert.deepEqual(audit(opening),withOrder);
  let winner=-1,other=-1;
  for(const {home,end} of book.places){
   const pending=new Map();
   for(let h=home;h<end;h++){
    if(!benefits[h])continue;
    // At the return queue neither retail packs nor individual meals
    // have been charged. Reconstruct that instant from opening wages.
    let initial=before.cash[h]+insuranceNet(insurance[h]);
    for(let i=book.families[h];i<book.families[h+1];i++)if(state.flags[i]&workedFlag){
     const rank=book.assignment[i];
     initial+=industries[book.sector[rank]].jobs[book.role[rank]].pay*(events[i]&16?2:1);
    }
    const prior=pending.get(initial);
    if(prior!==undefined&&Math.abs(benefits[prior]-benefits[h])===2){
     winner=benefits[prior]>benefits[h]?prior:h;
     if(state.cash[winner]>=2){other=winner===h?prior:h;break}
    }
    pending.set(initial,h);
   }
   if(other>=0)break;
  }
  assert.ok(other>=0);
  for(const a of [benefits,state.cash,periodIncome]){a[winner]-=2;a[other]+=2}
  assert.deepEqual(audit(before),full);
  assert.throws(()=>audit(opening),/return order/);
  for(const a of [benefits,state.cash,periodIncome]){a[winner]+=2;a[other]-=2}
  assert.deepEqual(audit(opening),withOrder);
  const i=state.flags.findIndex(f=>f&workedFlag);
  corrupt(events,i,events[i]^16,/payroll/);
  corrupt(careers.holders,1,careers.holders[0]);
  const order=receipts.orders.findIndex(code=>code>0),lunch=receipts.plates.findIndex(p=>p===1);
  assert.ok(order>=0&&lunch>=0);
  corrupt(receipts.orders,order,receipts.orders[order]|4<<8,/service buyer/);
  const grocery=receipts.orders.findIndex(code=>(code&7)===1);
  assert.ok(grocery>=0);
  corrupt(receipts.orders,grocery,0,/evening journeys/);
  corrupt(receipts.plates,lunch,2,/school lunch/);
  corrupt(receipts.aid,0,1);
  for(const key of [...foodMetrics,...kitchenMetrics])corrupt(report,key,report[key]+1);
  corrupt(receipts.packs,0,6);
  corrupt(receipts.spent,0,receipts.spent[0]+1,/quote/);
  corrupt(receipts.shared,0,12);
  corrupt(receipts.joint,0,32+15,/joint/);
  corrupt(report,'jointPacks',report.jointPacks+1,/joint/);
  const pair=receipts.joint.findIndex(v=>v>0);
  if(pair>=0)corrupt(receipts.joint,pair,receipts.joint[pair]+32,/joint/);
  corrupt(receipts.benefits,0,1);
  corrupt(receipts.taxByUnit,0,1);
  corrupt(state.pantry,0,2);
  corrupt(report.places[0],'spent',report.places[0].spent+1);
  corrupt(report,'unmet',report.unmet+1);
  corrupt(report,'policy','c38-local-day-v4');
  assert.throws(()=>audit({cash:before.cash}),/vector shape/);

  // Keeping the district sum unchanged must not hide moving money
  // between two different accounts when the opening vectors are present.
  for(const [arr,reason] of [[before.cash,/prior household/],[before.funds,/prior unit/]]){
   const idx=arr.findIndex(x=>x>0),other=(idx+1)%arr.length;
   arr[idx]--;arr[other]++;
   assert.throws(()=>audit(before),reason);
   arr[idx]++;arr[other]--;
  }
  assert.deepEqual(audit(before),full);

  // Orders cannot be silently ignored by relabelling a paid day.
  const legacy=structuredClone(state);
  legacy.report.policy='c38-local-day-v5';
  delete legacy.careers.relief;
  delete legacy.receipts.joint;
  for(const p of [legacy.report,...legacy.report.places])delete p.temporary;
  assert.throws(()=>auditDistrict(d,book,legacy,before),/household audit/);

  // Same weekday and same market price cycle. Only the appointment
  // under review changes, with the actual meal orders retained.
  report.day=state.day=15;
  for(const p of report.places)p.day=15;
  const c=full.counts;

  // Synthetic substitution on a paid local shift. Keep the original
  // worker, cohort and wages but appoint a resting resident to the post.
  const {flags}=state,origin=populationIndexInfo().districts[0].ordinalFirst;
  const available=new Map();
  for(const [k,p] of book.places.entries()){
   for(let j=p.first;j<book.families[p.end];j++){
    if(!(flags[j]&15)&&!(events[j]&7)&&(origin+j+report.day)%7===0)available.set(k*4+j%4,j);
   }
  }
  const rank=careers.holders.findIndex((id,r)=>{
   const w=id-1,s=book.sector[r],j=book.role[r],place=book.places[book.sites[r]];
   const skill=careers.experience[w]-(events[w]&16?2:1);
   return !book.fixed[r]&&[6,7,8,10].includes(s)&&(flags[w]&workedFlag)&&
    !entryStatus(w,origin,report.day)&&eligible(attributes(w,skill,origin),s,j)&&
    w>=place.first&&w<book.families[place.end]&&available.has(book.sites[r]*4+w%4);
  });
  assert.ok(rank>=0);
  const w=careers.holders[rank]-1,k=book.sites[rank],original=available.get(k*4+w%4);
  careers.holders[rank]=original+1;
  careers.relief[rank]=w+1;
  flags[w]&=~employedFlag;
  flags[original]|=employedFlag;
  events[original]|=32;
  for(const r of [report,report.places[k]]){
   r.temporary++;r.resting++;r.jobseekers--;
  }
  repriceCover(book,state,before);
  const coverage=audit(before).counts;
  assert.equal(coverage.temporary,1);
  assert.equal(coverage.temporaryShifts,events[w]&16?2:1);
  assert.equal(coverage.temporaryEarned,coverage.temporaryShifts*industries[book.sector[rank]].jobs[book.role[rank]].pay);
  assert.equal(coverage.earned,c.earned);
  assert.equal(coverage.employedNow,c.employedNow);
  corrupt(careers.relief,rank,original+1,/invalid cover/);
  corrupt(events,original,events[original]&~32,/rest rotation/);
  corrupt(events,w,events[w]|6,/invalid cover/);
  corrupt(careers.experience,w,0,/qualification/);
  corrupt(flags,w,flags[w]|employedFlag,/invalid cover/);
  corrupt(report.places[k],'temporary',0,/work categories/);
 }
 const all=summarizeAudits(rows);
 assert.equal(all.verifiedReturnOrder,false);
 assert.equal(summarizeAudits([advanced[0],rows[1]]).verifiedReturnOrder,false);
 assert.equal(all.counts.districts,2);
 assert.equal(all.counts.people,run.snapshot(1).totals.population);
 assert.equal(all.counts.earned,run.snapshot(1).totals.earned);
 assert.equal(all.verifiedBefore,true);
 assert.throws(()=>summarizeAudits([rows[0],rows[0]]),/summary scope/);
 assert.throws(()=>summarizeAudits([rows[0],{...rows[1],day:2}]),/summary scope/);
 assert.equal(summarizeAudits([rows[0],{...rows[1],verifiedBefore:false}]).verifiedBefore,false);
});

test('a simulated supply interruption carries seven missed days and distinguishes exhausted stock from no money',
 {skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 const layout=await nationalLayout(),index=layout.length-1,d=layout[index];
 const book=openingRoster(d),origin=populationIndexInfo().districts[index].ordinalFirst;
 Object.assign(book,planWorksites(d,book));
 // Isolated stress case. Begin AFTER the opening day, with no stocks,
 // payroll funds, imports or yesterday's sales. One household has also
 // exhausted its savings. No post-hoc hunger or meal flags are injected.
 const cash=initialSavings(d,book,(await incomeByDistrict()).get(d.district));
 cash[0]=0;
 const careers=startCareers(d,book);
 careers.funds.fill(0);
 const report={district:d.district,day:1,population:d.population,minor:d.places.reduce((n,p)=>n+p.minor,0),
  cash:cash.reduce((n,v)=>n+v,0),businessCash:0,spent:0,bought:0,produced:0,soldOut:0,inventory:0};
 const plan={moves:new Map([[d.district,{received:0,sent:0,freightPaid:0,freightEarned:0}]])};
 let state={report,careers,cash,pantry:new Uint8Array(cash.length),pressure:new Uint8Array(d.population)};
 // Contrast an interruption of funding alone. Half the households
 // have no money. Volunteers have enough reserves for paid gifts, and
 // stores have opening stocks but no previous sales for discounts.
 const fundedShelf=structuredClone(state);
 fundedShelf.report.inventory=2*d.population-report.minor;
 for(let h=0;h<cash.length;h++)fundedShelf.cash[h]=h%2?240:0;
 fundedShelf.report.cash=fundedShelf.cash.reduce((n,v)=>n+v,0);
 const sale=simulateDistrict(d,book,2,fundedShelf,null,origin,plan,true),shared=sale.audit.counts;
 assert.equal(shared.soldOut,0);
 assert.equal(shared.mealAid,0);
 assert.ok(shared.unaffordable>0&&shared.sharedPortions>0&&shared.giftPacks>0);
 assert.ok(shared.giftPacks<=shared.donorHomes&&shared.giftPacks<=shared.bought);
 assert.equal(shared.sharedPortions,sale.receipts.shared.reduce((n,v)=>n+Math.max(0,v),0));
 assert.equal(sale.receipts.shared.reduce((n,v)=>n+v,0),0);
 for(let day=2;day<=8;day++){
  state=simulateDistrict(d,book,day,state,null,origin,plan,true);
  const c=state.audit.counts;
  assert.ok(c.soldOut>0&&c.unaffordable>0&&c.stockGap>0);
  assert.equal(c.stockGap+c.unaffordable,c.unmet);
  assert.equal(c.hungry,d.population);
  assert.equal(c.longHungry,day===8?c.hungry:0);
  assert.equal(c.earned+c.spent+c.portions,0);
  assert.ok(state.pressure.every(x=>x===day-1));
 }
 const c=state.audit.counts;
 assert.equal(c.longHungry,c.longMinor+c.longRetired+c.longWorkingAge);
 assert.equal(c.longHungry,c.longWithWages+c.longWithoutWages);
 assert.equal(c.longWithoutWages,c.longWithNoIncome+c.longBenefitOnly);
 assert.equal(c.longHungry,c.longWithJob+c.longWithoutJob);
 assert.equal(c.longHungry,c.longBudgetOnly+c.longStockOnly+c.longMixed);
 assert.ok(c.longBudgetOnly>0&&c.longStockOnly>0);

 // An empty shelf has no new-channel charges. The same balances and
 // hunger counts must reconcile against an actual v5-shaped frame.
 const legacy=structuredClone(state);
 legacy.report.policy='c38-local-day-v5';
 delete legacy.careers.relief;
 for(const key of ['joint','orders','plates','aid','insurance','periodIncome'])delete legacy.receipts[key];
 for(const p of [legacy.report,...legacy.report.places]){
  for(const key of ['temporary','retailSupport','jointPacks','periodIncome','incomeDays',...incomeMetrics,...kitchenMetrics,...foodMetrics])delete p[key];
 }
 const expected={...c};
 for(const key of [...foodMetrics,...incomeMetrics])delete expected[key];
 assert.deepEqual(auditDistrict(d,book,legacy).counts,expected);
});

test('second-day cumulative balances require the original household amounts even when the district total matches',
 {skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 const layout=await nationalLayout(),index=layout.length-1,d=layout[index],origin=populationIndexInfo().districts[index].ordinalFirst;
 const book=openingRoster(d);
 Object.assign(book,planWorksites(d,book));
 const plan={moves:new Map([[d.district,{received:0,sent:0,freightPaid:0,freightEarned:0}]])};
 const first=simulateDistrict(d,book,1,null,(await incomeByDistrict()).get(d.district),origin,plan,true);
 const before={cash:first.cash.slice(),pantry:first.pantry.slice(),funds:first.careers.funds.slice(),
  pressure:first.pressure.slice(),report:first.report,periodIncome:first.receipts.periodIncome.slice()};
 const next=simulateDistrict(d,book,2,first,null,origin,plan,true);
 const audit=prior=>auditDistrict(d,book,next,prior);
 assert.equal(next.report.incomeDays,2);
 assert.equal(next.report.periodIncome,before.report.periodIncome+next.report.earned+next.report.residentReturn);
 assert.deepEqual(audit(before),next.audit);
 assert.throws(()=>audit({...before,periodIncome:undefined}),/prior period balances/);
 const from=before.periodIncome.findIndex(x=>x>0),to=(from+1)%before.periodIncome.length;
 assert.ok(from>=0);
 for(const balances of [before.periodIncome,next.receipts.periodIncome]){
  balances[from]--;balances[to]++;
  assert.throws(()=>audit(before),/period income/);
  balances[from]++;balances[to]--;
 }
 assert.deepEqual(audit(before),next.audit);
});
