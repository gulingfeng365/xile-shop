// Shared server and SQLite simulation kernel. One committed day per
// district. The caller supplies the previous checkpoint and the same
// national supply manifest for every district in this day.
import {industries,shiftMs} from '../../../site/city2d-jobs.js';
import {check,sum,child,senior,employedFlag,workedFlag} from './national-roster.mjs';
import {initialSavings} from './national-reserve.mjs';
import {incomeMetrics,settleInsurance,finishIncome} from './national-income.mjs';
import {beginPockets,settlePockets} from './national-pockets.mjs';
import {policy} from './national-editions.mjs';
import {auditDistrict} from './national-household-audit.mjs';
import {wage,startCareers,moveCareers,settleTransfers,closePayroll} from './national-careers.mjs';
import {assignRelief,resting} from './national-relief.mjs';
import {foodCollection} from './national-commute.mjs';
import {closeJourneys,shoppingVisits} from './national-day-travel.mjs';
import {dailyBusCapacity} from './national-ridership.mjs';
import {feedDistrict} from './national-kitchen.mjs';
import {foodMetrics,kitchenMetrics,openingInventory,productionLimit,serveMeals,closeMeals} from './national-dining.mjs';
import {applyProvision} from './national-provision.mjs';

export const placeCounts=['population','households','minor','retired','workingAge','jobs','employed','employedNow','walkOnly','busRiders','busDenied','busLegs',
 'temporary','jobseekers','students','inactive','newHires','promotions','transfers','separations','trained','worked',
 'resting','underfunded','unreachable','paidShifts','commuteLegs','commuteMinutes','crossSettlement',
 'earned','spent','bought','shoppers','portions','fedPeople','unmet','stockGap','unaffordable','soldOut',
 'hungry','pantry','cash','sharedPortions','donorHomes','giftPacks','jointPacks','productionTax','residentReturn','relievedHomes',...incomeMetrics,...foodMetrics];
export const districtCounts=['units','advertised','produced','inventory','businessCash','openingCash','openingBusiness',
 'sent','received','freightPaid','freightEarned','reserved','retailSupport',...kitchenMetrics];
const total=values=>values.reduce((x,y)=>x+y,0);
const buyer=8,second=16,rest=32,unfunded=64,noRoute=128;

function summary(p,day){
 const {id,name,cityId,districtId,center,population,employed,jobs,minor,retired}=p;
 return {id,name,cityId,districtId,center,day,population,employed,jobs,minor,retired,workingAge:p.adults,
  households:total(p.sizes),employedNow:0,temporary:0,jobseekers:0,students:0,inactive:0,newHires:0,promotions:0,
  transfers:0,separations:0,trained:0,worked:0,resting:0,underfunded:0,unreachable:0,paidShifts:0,
  commuteLegs:0,commuteMinutes:0,crossSettlement:0,earned:0,shifts:[0,0,0,0],flows:[]};
}

function work(d,day,book,careers,prior,cash,pressure,places,origin,previous,sent,insurance,payees){
 const {assignment,events,commitment,advertised,separations,rankLinks}=moveCareers(d,book,careers,day,prior,origin,previous?.events);
 const support={retailSupport:0};
 const covered=assignRelief({day,origin,book,careers,prior,cash,pressure,assignment,events,commitment,rankLinks,support,
  previousRelief:previous?.careers.relief});
 const {retailSupport}=support;
 const homeAt=new Uint16Array(d.population);
 const flags=previous?.flags??new Uint8Array(d.population),tasks=industries.map(()=>[0,0,0,0,0]);
 const {funds,payroll,experience}=careers;
 // Count packs already committed to today's signed-off dispatch before
 // deciding whether an existing food shift needs paid overtime. Imports
 // cannot cancel a staffing need that was already present yesterday.
 const shortage=!prior||prior.soldOut>0||prior.inventory-sent<Math.ceil((2*prior.population-prior.minor)/2)||
  prior.bought+(prior.kitchenPacks??0)+prior.sent>prior.produced;
 for(const [k,{home,end}] of book.places.entries()){
  const r=places[k],flows=new Map(),queued=d.places[k].kind==='main'?new Map():null;
  for(let h=home;h<end;h++){
   const first=book.families[h],last=book.families[h+1];
   const need=cash[h]<(last-first)*18;
   for(let i=first;i<last;i++){
    flags[i]=book.flags[i]&(child|senior);
    if(flags[i])continue;
    const rank=assignment[i],event=events[i];
    if(rank<0){
     if(event===6)r.students++;
     else if(event===7)r.inactive++;
     else{
      r.jobseekers++;
      if(event===4)r.separations++;
      if(event===5)r.trained++;
     }
     continue;
    }
    const temp=careers.relief[rank]===i+1;
    const assigned=careers.holders[rank]-1,shift=assigned%4;
    if(temp)r.temporary++;
    else{r.employedNow++;flags[i]|=employedFlag}
    if(event===1)r.newHires++;
    if(event===2)r.promotions++;
    if(event===3)r.transfers++;
    const u=book.unit[rank],pay=wage(book,rank);
    if(temp||!careers.relief[rank])commitment[u]-=pay;
    // Rest days rotate across posts. A missed day never erases an
    // appointment. Reserve all of today's first shifts before overtime.
    if(!temp&&resting(origin,i,day)){events[i]|=rest;r.resting++;continue}
    if(funds[u]<pay){events[i]|=unfunded;r.underfunded++;continue}
    const sector=book.sector[rank],role=book.role[rank],target=book.sites[rank];
    const trip=book.commute.plan(k,sector,u,shift,target);
    if(!trip.reachable){events[i]|=noRoute;r.unreachable++;continue}
    const food=sector===6||sector===7||sector===8||sector===10;
    const extra=!(temp&&retailSupport)&&(need||pressure[i]>0||food&&shortage)&&funds[u]>=commitment[u]+pay*2&&
     trip.arrive+shiftMs/60000<=20*60;
    const shifts=extra?2:1,amount=pay*shifts;
    if(extra)events[i]|=second;
    funds[u]-=amount;
    payroll[u]+=amount;
    // Wage belongs to the worker. cash is the sum available to meet
    // household orders, not an additional payment to a household account.
    payees[i]=amount;
    cash[h]+=payees[i];insurance[h]+=payees[i];
    experience[i]=Math.min(255,experience[i]+shifts);
    tasks[sector][role]+=shifts;
    flags[i]|=workedFlag;
    r.worked++;
    r.paidShifts+=shifts;
    r.shifts[shift]++;
    r.commuteLegs+=2;
    r.commuteMinutes+=2*trip.walkMinutes;
    if(k!==target)r.crossSettlement++;
    r.earned+=amount;
    const key=((target*4+shift)*2+Number(extra))*128+trip.walkMinutes;
    let flow=flows.get(key);
    if(!flow){
     flow=[trip.start,trip.end+(extra?shiftMs/60000:0),trip.walkMinutes,0,trip.destination];
     flows.set(key,flow);
    }
    homeAt[i]=flow[1]+trip.walkMinutes;
    if(queued&&flow[3]<dailyBusCapacity){
     if(!flow[3])queued.set(flow,[]);
     queued.get(flow).push(i);
    }
    flow[3]++;
   }
  }
  r.flows=[...flows.values()];
  closeJourneys(r,queued,homeAt);
  check(r.employedNow+r.temporary===r.worked+r.resting+r.underfunded+r.unreachable&&
   r.employedNow+r.temporary+r.jobseekers+r.students+r.inactive===r.workingAge,'labour-account');
 }
 check(covered===sum(places,'temporary')&&commitment.every(n=>!n),'cover-commitments');
 check(separations===sum(places,'separations'),'separation-count');
 return {tasks,flags,events,advertised,homeAt,retailSupport,assignment};
}

// Preserve exact opening money for the independent audit. A small balance
// fits in two bytes. A longer run can fall back to the full money column.
function copyOpeningCash(cash){
 return cash.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=65535)?new Uint16Array(cash):cash.slice();
}

// Only a private decoded Worker frame may be recycled. No daily event,
// benefit or cover assignment survives into today's blank receipt.
export function simulateDistrict(d,book,day,old,income,origin,plan,verify,{recycle=false}={}){
 const previous=recycle?old:null;
 const move=plan.moves.get(d.district);
 const cash=old?.cash??initialSavings(d,book,income);
 const pressure=old?.pressure??new Uint8Array(d.population);
 const pantry=old?.pantry??new Uint8Array(cash.length);
 const careers=startCareers(d,book,old),prior=old?.report;
 const openingCash=total(cash),openingBusiness=total(careers.funds);
 const start=copyOpeningCash(cash),payees=new Uint8Array(d.population);
 const openPockets=beginPockets(book,old,start);
 const pockets=previous?.receipts?.openPockets?.fill(0)??new Uint32Array(openPockets.length);
 const before=verify?{cash:start,pockets:old?.receipts?.pockets,funds:careers.funds.slice()}:null;
 check(!prior||prior.cash===openingCash&&prior.businessCash===openingBusiness,'cash-checkpoint');
 settleTransfers(careers,book,move.freightEarned-move.freightPaid);
 const places=d.places.map(p=>summary(p,day)),homes=cash.length;
 const insurance=previous?.receipts?.insurance?.fill(0)??new Uint16Array(homes);
 const {flags,tasks,events,advertised,homeAt,retailSupport,assignment}=work(d,day,book,careers,prior,cash,pressure,places,origin,previous,move.sent,insurance,payees);
 // Support is paid attendance but adds no saleable stock.
 if(verify)before.report=prior;
 if(verify&&retailSupport)before.revenue=careers.revenue.slice();
 const capacity=Math.min(total(tasks[10])*24,total(tasks[8])*32,total(tasks[7])*16,(total(tasks[6])-retailSupport)*12);
 const minor=sum(places,'minor');
 const initial=old?prior.inventory:openingInventory(d.population,minor);
 const stock=initial+move.received-move.sent;
 check(stock>=0,'supply-inventory');
 const output=productionLimit(capacity,stock,d.population,minor);
 const receipts=previous?.receipts??{joint:new Int32Array(homes),packs:new Uint8Array(homes),spent:new Uint8Array(homes),shared:new Int8Array(homes),
  benefits:new Uint16Array(homes),taxByUnit:new Uint32Array(book.units),plates:new Uint8Array(d.population),
  orders:new Uint16Array(homes),aid:new Uint8Array(homes)};
 if(previous)for(const [key,column] of Object.entries(receipts))if(!['insurance','periodIncome','openPockets','pockets'].includes(key))column.fill(0);
 receipts.openPockets=openPockets;receipts.pockets=pockets;
 const priorIncome=old?.receipts?.periodIncome;
 if(verify)before.periodIncome=priorIncome;
 const periodIncome=priorIncome?priorIncome.slice():new Uint16Array(homes);
 receipts.insurance=insurance;receipts.periodIncome=periodIncome;
 const incomeDays=settleInsurance({book,flags,events,day,places,cash,insurance,periodIncome,prior});
 applyProvision({day,book,careers,flags,events,pressure,cash,pantry,reports:places,produced:output,retailSupport,
  benefits:receipts.benefits,taxByUnit:receipts.taxByUnit,queueLinks:receipts.joint});
 const incomeToDate=finishIncome(receipts);
 // All operations before lunch only read pantry. Hunger is updated even
 // later, when portions are actually served. Snapshot just before mutation.
 if(verify)before.pantry=pantry.slice();
 const {remaining,discount,...food}=serveMeals({d,book,careers,flags,events,assignment,receipts,day,cash,pantry,
  homeAt,places,prior,stock,output});
 if(verify)before.pressure=pressure.slice();
 // The new closing column is still empty. Reuse its bytes for the
 // transient buyer flags, never touching the previous closing balances.
 const reuse=pockets.byteLength>=d.population;
 const buyers=reuse?new Uint8Array(pockets.buffer,pockets.byteOffset,d.population):new Uint8Array(d.population);
 const {inventory}=feedDistrict({day,book,flags,pressure,cash,pantry,reports:places,
  inventory:remaining,businessCash:total(careers.funds),buyers,sharing:true,receipts,discount,scratch:assignment});
 const redeemed=closeMeals({book,places,cash,receipts,discount});
 const businessCash=total(careers.funds)+sum(places,'spent');
 check(redeemed<=food.aidLimit,'meal-aid-limit');
 shoppingVisits(book,places,homeAt,buyers,receipts.joint);
 for(const [i,p] of places.entries())p.shopWalk=foodCollection(book.commute.plan(i,6,0,0,i))?.walk;
 for(let i=0;i<buyers.length;i++)if(buyers[i])events[i]|=buyer;
 if(reuse)buyers.fill(0);
 const credited=settlePockets(book,start,cash,receipts,payees);
 const report={district:d.district,city:d.city,day,tasks,places,policy,retailSupport,incomeDays,periodIncome:incomeToDate,
  supplyDigest:plan.digest,units:book.units,reserved:total(book.fixed),advertised,...food,openingInventory:initial,openingCash,
  openingBusiness,inventory,businessCash,...move};
 for(const key of placeCounts)report[key]=sum(places,key);
 const beforeEmployed=prior?.employedNow??(book.posts+(prior?.hired??0));
 check(closePayroll(careers,book,report.spent)===businessCash&&
  report.cash+businessCash===openingCash+openingBusiness+move.freightEarned-move.freightPaid&&
  report.pensions+report.incomeSupport===report.contributions&&
  report.periodIncome===(incomeDays===1?0:prior.periodIncome)+report.earned+report.residentReturn&&
  report.cash===openingCash+report.earned+report.residentReturn-report.spent&&
  report.productionTax===report.residentReturn&&total(receipts.taxByUnit)===total(receipts.benefits)&&
  credited===report.earned&&report.earned===total(careers.payroll)&&report.inventory+report.bought+report.kitchenPacks===stock+report.produced&&
  report.sharedPortions<=report.fedPeople&&report.donorHomes<=report.households&&
  report.giftPacks<=report.donorHomes&&report.giftPacks+report.jointPacks<=report.bought&&
  report.jointPacks*2<=report.shoppers&&
  report.unmet+report.portions===2*d.population-report.minor&&report.unmet===report.unaffordable+report.stockGap&&
  report.pantry+report.portions===(prior?.pantry??0)+2*report.bought+report.workMeals+report.schoolMeals+
   report.homeCooked+report.communityMeals+report.restaurantMeals+report.deliveryMeals&&
  report.walkOnly+report.busRiders===report.worked&&report.busLegs===report.busRiders*2&&
  report.hungry+report.fedPeople===d.population&&report.worked*2===report.commuteLegs&&
  beforeEmployed+report.newHires-report.separations===report.employedNow,'national-ledger-conservation');
 const result={report,flags,pressure,cash,careers,events,pantry,receipts};
 if(verify)result.audit=auditDistrict(d,book,result,before);
 return result;
}
