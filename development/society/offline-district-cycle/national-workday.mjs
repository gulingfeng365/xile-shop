// Isolated nationwide census. No slot, receipt, address or assignment here
// confers a right or writes an event in a formal game world.
import {writeFileSync} from 'node:fs';
import {industries,shiftMs} from '../../../site/city2d-jobs.js';
import {markets} from '../../../site/city2d-employment.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {openingCrosswalk} from './national-opening-crosswalk.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster,check,sum,
 child,senior,employedFlag,workedFlag} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {incomeByDistrict,initialSavings} from './national-savings.mjs';
import {wage,startCareers,moveCareers,settleTransfers,closePayroll} from './national-careers.mjs';
import {assignRelief,resting} from './national-relief.mjs';
import {auditDistrict,summarizeAudits} from './national-household-audit.mjs';
import {districtReader} from './national-household.mjs';
import {closeJourneys,shoppingVisits} from './national-day-travel.mjs';
import {dailyBusCapacity} from './national-ridership.mjs';
import {feedDistrict} from './national-kitchen.mjs';
import {applyProvision} from './national-provision.mjs';
import {censusStore,policy} from './national-store.mjs';

const placeCounts=['population','households','minor','retired','workingAge','jobs','employed','employedNow','walkOnly','busRiders','busDenied','busLegs',
 'temporary','jobseekers','students','inactive','newHires','promotions','transfers','separations','trained','worked',
 'resting','underfunded','unreachable','paidShifts','commuteLegs','commuteMinutes','crossSettlement',
 'earned','spent','bought','shoppers','portions','fedPeople','unmet','stockGap','unaffordable','soldOut',
 'hungry','pantry','cash','sharedPortions','donorHomes','giftPacks','jointPacks','productionTax','residentReturn','relievedHomes'];
const districtCounts=['units','advertised','produced','inventory','businessCash','openingCash','openingBusiness',
 'sent','received','freightPaid','freightEarned','reserved'];
const total=values=>values.reduce((x,y)=>x+y,0);
const buyer=8,second=16,rest=32,unfunded=64,noRoute=128;

function summary(p,day){
 const {id,name,cityId,districtId,center,population,employed,jobs,minor,retired}=p;
 return {id,name,cityId,districtId,center,day,population,employed,jobs,minor,retired,workingAge:p.adults,
  households:total(p.sizes),employedNow:0,temporary:0,jobseekers:0,students:0,inactive:0,newHires:0,promotions:0,
  transfers:0,separations:0,trained:0,worked:0,resting:0,underfunded:0,unreachable:0,paidShifts:0,
  commuteLegs:0,commuteMinutes:0,crossSettlement:0,earned:0,shifts:[0,0,0,0],flows:[]};
}

function work(d,day,book,careers,prior,cash,pressure,places,origin){
 const {assignment,events,commitment,advertised,separations}=moveCareers(d,book,careers,day,prior,origin);
 const covered=assignRelief({day,origin,book,careers,prior,cash,pressure,assignment,events,commitment});
 const homeAt=new Uint16Array(d.population);
 const flags=Buffer.alloc(d.population),tasks=industries.map(()=>[0,0,0,0,0]);
 const {funds,payroll,experience}=careers;
 const shortage=!prior||prior.soldOut>0;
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
    const extra=(need||pressure[i]>0||food&&shortage)&&funds[u]>=commitment[u]+pay*2&&
     trip.arrive+shiftMs/60000<=20*60;
    const shifts=extra?2:1,amount=pay*shifts;
    if(extra)events[i]|=second;
    funds[u]-=amount;
    payroll[u]+=amount;
    cash[h]+=amount;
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
 return {tasks,flags,events,advertised,homeAt};
}

function simulate(d,book,day,old,income,origin,plan,verify){
 const move=plan.moves.get(d.district);
 const cash=old?.cash??initialSavings(d,book,income);
 const pressure=old?.pressure??Buffer.alloc(d.population);
 const pantry=old?.pantry??new Uint8Array(cash.length);
 const careers=startCareers(d,book,old),prior=old?.report;
 const openingCash=total(cash),openingBusiness=total(careers.funds);
 const before=verify?{cash:cash.slice(),pantry:pantry.slice(),funds:careers.funds.slice(),
  pressure:new Uint8Array(pressure)}:null;
 check(!prior||prior.cash===openingCash&&prior.businessCash===openingBusiness,'cash-checkpoint');
 settleTransfers(careers,book,move.freightEarned-move.freightPaid);
 const places=d.places.map(p=>summary(p,day));
 const {flags,tasks,events,advertised,homeAt}=work(d,day,book,careers,prior,cash,pressure,places,origin);
 const produced=Math.min(total(tasks[10])*24,total(tasks[8])*32,total(tasks[7])*16,total(tasks[6])*12);
 const buyers=new Uint8Array(d.population),homes=cash.length;
 const receipts={joint:new Int32Array(homes),packs:new Uint8Array(homes),spent:new Uint8Array(homes),shared:new Int8Array(homes),
  benefits:new Uint16Array(homes),taxByUnit:new Uint32Array(book.units)};
 applyProvision({day,book,careers,flags,events,pressure,cash,pantry,reports:places,produced,
  benefits:receipts.benefits,taxByUnit:receipts.taxByUnit});
 const stock=(prior?.inventory??0)+move.received-move.sent;
 check(stock>=0,'supply-inventory');
 const {inventory,businessCash}=feedDistrict({day,book,flags,pressure,cash,pantry,reports:places,
  inventory:stock+produced,businessCash:total(careers.funds),buyers,sharing:true,receipts});
 shoppingVisits(book,places,homeAt,buyers,receipts.joint);
 for(let i=0;i<buyers.length;i++)if(buyers[i])events[i]|=buyer;
 const report={district:d.district,city:d.city,day,tasks,places,policy,
  supplyDigest:plan.digest,units:book.units,reserved:total(book.fixed),advertised,produced,openingCash,
  openingBusiness,inventory,businessCash,...move};
 for(const key of placeCounts)report[key]=sum(places,key);
 const beforeEmployed=prior?.employedNow??(book.posts+(prior?.hired??0));
 check(closePayroll(careers,book,report.spent)===businessCash&&
  report.cash+businessCash===openingCash+openingBusiness+move.freightEarned-move.freightPaid&&
  report.cash===openingCash+report.earned+report.residentReturn-report.spent&&
  report.productionTax===report.residentReturn&&total(receipts.taxByUnit)===total(receipts.benefits)&&
  report.earned===total(careers.payroll)&&report.inventory+report.bought===stock+produced&&
  report.sharedPortions<=report.fedPeople&&report.donorHomes<=report.households&&
  report.giftPacks<=report.donorHomes&&report.giftPacks+report.jointPacks<=report.bought&&
  report.jointPacks*2<=report.shoppers&&
  report.unmet+report.portions===2*d.population-report.minor&&report.unmet===report.unaffordable+report.stockGap&&
  report.pantry+report.portions===(prior?.pantry??0)+2*report.bought&&
  report.walkOnly+report.busRiders===report.worked&&report.busLegs===report.busRiders*2&&
  report.hungry+report.fedPeople===d.population&&report.worked*2===report.commuteLegs&&
  beforeEmployed+report.newHires-report.separations===report.employedNow,'national-ledger-conservation');
 const result={report,flags,pressure,cash,careers,events,pantry,receipts};
 if(verify)result.audit=auditDistrict(d,book,result,before);
 return result;
}

export async function openNationalWorkday(file,options={}){
 const layout=await nationalLayout(),index=populationIndexInfo().districts,incomes=await incomeByDistrict();
 check(markets.length===3552&&layout.length===296,'CITY_NATIONAL=1 required');
 const store=censusStore(file,layout,markets,industries,options),cache=new Map();
 let recent=null,reference=null;
 function bookOf(d){
  if(!cache.has(d)){
   const b=openingRoster(d,{legacyRoles:store.legacyRoles});
   cache.set(d,Object.assign(b,planWorksites(d,b)));
  }
  return cache.get(d);
 }
 function advance(day,limit=296,verify=null){
  recent=null;
  check(verify===null||typeof verify==='function');
  check(Number.isSafeInteger(day)&&day>=1&&Number.isInteger(limit)&&limit>0);
  const plan=store.prepare(day);
  if(plan.complete)return 0;
  let processed=0;
  for(const [i,d] of layout.entries()){
   if(plan.ids.get(d.district)?.day===day)continue;
   const b=bookOf(d),old=store.read(d,b);
   check((old?.day??0)===day-1&&plan.source[d.district]===old?.digest,'stale-workday');
   const next=simulate(d,b,day,old,incomes.get(d.district),index[i].ordinalFirst,plan,verify);
   store.commit(d,old,next,plan);
   if(verify)verify(next.audit);
   if(++processed===limit)break;
  }
  return processed;
 }
 function opening(){
  const places=layout.flatMap(d=>d.places),population=sum(places,'population');
  const employed=sum(places,'employed'),jobs=sum(places,'jobs');
  return {formal:false,day:0,cities:new Set(layout.map(d=>d.city)).size,districts:layout.length,
   settlements:places.length,population,households:total(places.map(p=>total(p.sizes))),
   workingAge:sum(places,'adults'),minor:sum(places,'minor'),retired:sum(places,'retired'),
   historicalEmployed:total([...incomes.values()].map(r=>r.all.historicalEmployed)),
   employed,employedNow:employed,jobs,vacant:jobs-employed,units:sum(markets,'units'),worked:0,
   newHires:0,earned:0,spent:0,registeredEmployment:null};
 }
 function snapshot(day){
  check(Number.isSafeInteger(day)&&day>0);
  const {reports,transfers}=store.reports(day);
  const places=reports.flatMap(r=>r.places);
  const totals={formal:false,day,complete:reports.length===296,cities:new Set(reports.map(r=>r.city)).size,
   districts:reports.length,settlements:places.length};
  for(const key of [...placeCounts,...districtCounts]){
   totals[key]=reports.every(r=>Number.isSafeInteger(r[key]))?sum(reports,key):null;
  }
  totals.pending=25000000-totals.population;
  if(totals.complete&&reports.every(r=>r.policy)){
   check(totals.sent===totals.received&&totals.sent===sum(transfers,'meals')&&
    totals.freightPaid===totals.freightEarned&&totals.freightPaid===sum(transfers,'price')&&
    totals.businessCash+totals.cash===totals.openingCash+totals.openingBusiness,'national-clearing');
  }
  return {totals,places,reports,transfers};
 }
 function audit(day){
  check(Number.isSafeInteger(day)&&day>0,'audit-day');
  const revision=store.revision(),rows=[];
  for(const d of layout){
   const b=bookOf(d),s=store.read(d,b);
   check(s?.day===day&&s.receipts,'complete-receipted-day-required');
   rows.push(auditDistrict(d,b,s));
  }
  check(store.revision()===revision,'audit-changed');
  return summarizeAudits(rows);
 }
 function lookup(slot,minute){
  check(Number.isInteger(slot)&&slot>=1&&slot<=25000000&&Number.isInteger(minute)&&minute>=0&&minute<1440);
  const k=index.findIndex(d=>d.ordinalLast>=slot),d=layout[k],revision=store.revision();
  if(!recent||recent.k!==k||recent.revision!==revision){
   const book=bookOf(d);
   const state=store.read(d,book);
   const reader=districtReader(d,book,index[k].ordinalFirst,state,state?null:initialSavings(d,book,incomes.get(d.district)));
   recent={k,revision,reader};
  }
  return recent.reader;
 }
 // The frozen index and the daily roster have distinct number spaces.
 // Compare opening positions only. No employee, savings or rights are
 // transferred between them, even for a matching role.
 function positions(n){
  check(Number.isSafeInteger(n)&&n>=1&&n<=25000000,'invalid-national-number');
  const k=index.findIndex(row=>row.ordinalLast>=n);
  if(reference?.k!==k)reference={k,positions:openingCrosswalk(layout[k],bookOf(layout[k]),index[k])};
  return reference.positions;
 }
 const openingPosition=slot=>positions(slot).describe(slot);
 const slotForOpening=n=>positions(n).toSlot(n);
 const dayTrace=slot=>lookup(slot,0).dayTrace(slot);
 const onStreet=(slot,m,group,after)=>lookup(slot,m).onStreet(slot,m,group,after);
 const resident=(slot,minute=0)=>lookup(slot,minute).person(slot,minute);
 const household=(slot,minute=0)=>lookup(slot,minute).household(slot,minute);
 return {advance,opening,snapshot,audit,resident,household,openingPosition,slotForOpening,dayTrace,onStreet,close:()=>{recent=null;reference=null;store.close();cache.clear()}};
}
if(import.meta.main){
 const [, ,file,target,html]=process.argv;
 check(file&&Number.isSafeInteger(+target)&&+target>=0);
 const run=await openNationalWorkday(file);
 try{
  if(+target===0)console.log(JSON.stringify(run.opening()));
  else{
   run.advance(+target);
   const {totals,places}=run.snapshot(+target);
   console.log(JSON.stringify(totals));
   if(html&&totals.complete){
    const {streetHtml}=await import('./national-street.mjs');
    writeFileSync(html,streetHtml(places),{flag:'wx'});
   }
  }
 }finally{run.close()}
}
