// Isolated nationwide census. No slot, receipt, address or assignment here
// confers a right or writes an event in a formal game world.
import {writeFileSync} from 'node:fs';
import {industries,shiftMs} from '../../../site/city2d-jobs.js';
import {markets} from '../../../site/city2d-employment.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster,restoreV3Ranks,dwelling,postInfo,check,sum,upper,
 child,senior,employedFlag,workedFlag} from './national-roster.mjs';
import {planWorksites,routeFor} from './national-worksites.mjs';
import {incomeByDistrict,initialSavings} from './national-savings.mjs';
import {attributes,openingExperience,entryStatus,careerEvent,wage,startCareers,moveCareers,settleTransfers,closePayroll} from './national-careers.mjs';
import {closeJourneys,commuteOf,shoppingVisits} from './national-day-travel.mjs';
import {dailyBusCapacity} from './national-ridership.mjs';
import {feedDistrict} from './national-kitchen.mjs';
import {applyProvision} from './national-provision.mjs';
import {censusStore,policy} from './national-store.mjs';

const placeCounts=['population','households','minor','retired','workingAge','jobs','employed','employedNow','walkOnly','busRiders','busDenied','busLegs',
 'jobseekers','students','inactive','newHires','promotions','transfers','separations','trained','worked',
 'resting','underfunded','unreachable','paidShifts','commuteLegs','commuteMinutes','crossSettlement',
 'earned','spent','bought','shoppers','portions','fedPeople','unmet','stockGap','unaffordable','soldOut',
 'hungry','pantry','cash','sharedPortions','donorHomes','giftPacks','productionTax','residentReturn','relievedHomes'];
const districtCounts=['units','advertised','produced','inventory','businessCash','openingCash','openingBusiness',
 'sent','received','freightPaid','freightEarned','reserved'];
const total=values=>values.reduce((x,y)=>x+y,0);
const buyer=8,second=16,rest=32,unfunded=64,noRoute=128;

function summary(p,day){
 const {id,name,cityId,districtId,center,population,employed,jobs,minor,retired}=p;
 return {id,name,cityId,districtId,center,day,population,employed,jobs,minor,retired,workingAge:p.adults,
  households:total(p.sizes),employedNow:0,jobseekers:0,students:0,inactive:0,newHires:0,promotions:0,
  transfers:0,separations:0,trained:0,worked:0,resting:0,underfunded:0,unreachable:0,paidShifts:0,
  commuteLegs:0,commuteMinutes:0,crossSettlement:0,earned:0,shifts:[0,0,0,0],flows:[]};
}

function work(d,day,book,careers,prior,cash,pressure,places,origin){
 const {assignment,events,commitment,advertised,separations}=moveCareers(d,book,careers,day,prior,origin);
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
    r.employedNow++;
    if(event===1)r.newHires++;
    if(event===2)r.promotions++;
    if(event===3)r.transfers++;
    flags[i]|=employedFlag;
    const u=book.unit[rank],pay=wage(book,rank);
    commitment[u]-=pay;
    // Rest days rotate across posts. A missed day never erases an
    // appointment. Reserve all of today's first shifts before overtime.
    if((origin+i+day)%7===0){events[i]|=rest;r.resting++;continue}
    if(funds[u]<pay){events[i]|=unfunded;r.underfunded++;continue}
    const sector=book.sector[rank],role=book.role[rank],target=book.sites[rank];
    const trip=book.commute.plan(k,sector,u,i%4,target);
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
    r.shifts[i%4]++;
    r.commuteLegs+=2;
    r.commuteMinutes+=2*trip.walkMinutes;
    if(k!==target)r.crossSettlement++;
    r.earned+=amount;
    const key=((target*4+i%4)*2+Number(extra))*128+trip.walkMinutes;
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
  check(r.employedNow===r.worked+r.resting+r.underfunded+r.unreachable&&
   r.employedNow+r.jobseekers+r.students+r.inactive===r.workingAge,'labour-account');
 }
 check(separations===sum(places,'separations'),'separation-count');
 return {tasks,flags,events,advertised,homeAt};
}

function simulate(d,book,day,old,income,origin,plan){
 const move=plan.moves.get(d.district);
 const cash=old?.cash??initialSavings(d,book,income);
 const pressure=old?.pressure??Buffer.alloc(d.population);
 const pantry=old?.pantry??new Uint8Array(cash.length);
 const careers=startCareers(d,book,old),prior=old?.report;
 const openingCash=total(cash),openingBusiness=total(careers.funds);
 check(!prior||prior.cash===openingCash&&prior.businessCash===openingBusiness,'cash-checkpoint');
 settleTransfers(careers,book,move.freightEarned-move.freightPaid);
 const places=d.places.map(p=>summary(p,day));
 const {flags,tasks,events,advertised,homeAt}=work(d,day,book,careers,prior,cash,pressure,places,origin);
 const produced=Math.min(total(tasks[10])*24,total(tasks[8])*32,total(tasks[7])*16,total(tasks[6])*12);
 const buyers=new Uint8Array(d.population),homes=cash.length;
 const receipts={packs:new Uint8Array(homes),spent:new Uint8Array(homes),shared:new Int8Array(homes),
  benefits:new Uint16Array(homes),taxByUnit:new Uint32Array(book.units)};
 applyProvision({day,book,careers,flags,events,pressure,cash,pantry,reports:places,produced,
  benefits:receipts.benefits,taxByUnit:receipts.taxByUnit});
 const stock=(prior?.inventory??0)+move.received-move.sent;
 check(stock>=0,'supply-inventory');
 const {inventory,businessCash}=feedDistrict({day,book,flags,pressure,cash,pantry,reports:places,
  inventory:stock+produced,businessCash:total(careers.funds),buyers,sharing:true,receipts});
 shoppingVisits(book,places,homeAt,buyers);
 for(let i=0;i<buyers.length;i++)if(buyers[i])events[i]|=buyer;
 const report={district:d.district,city:d.city,day,tasks,places,policy,
  supplyDigest:plan.digest,units:book.units,reserved:total(book.fixed),advertised,produced,openingCash,
  openingBusiness,inventory,businessCash,...move};
 for(const key of placeCounts)report[key]=sum(places,key);
 const before=prior?.employedNow??(book.posts+(prior?.hired??0));
 check(closePayroll(careers,book,report.spent)===businessCash&&
  report.cash+businessCash===openingCash+openingBusiness+move.freightEarned-move.freightPaid&&
  report.cash===openingCash+report.earned+report.residentReturn-report.spent&&
  report.productionTax===report.residentReturn&&total(receipts.taxByUnit)===total(receipts.benefits)&&
  report.earned===total(careers.payroll)&&report.inventory+report.bought===stock+produced&&
  report.sharedPortions<=report.fedPeople&&report.donorHomes<=report.households&&
  report.giftPacks<=report.donorHomes&&report.giftPacks<=report.bought&&
  report.unmet+report.portions===2*d.population-report.minor&&report.unmet===report.unaffordable+report.stockGap&&
  report.pantry+report.portions===(prior?.pantry??0)+2*report.bought&&
  report.walkOnly+report.busRiders===report.worked&&report.busLegs===report.busRiders*2&&
  report.hungry+report.fedPeople===d.population&&report.worked*2===report.commuteLegs&&
  before+report.newHires-report.separations===report.employedNow,'national-ledger-conservation');
 return {report,flags,pressure,cash,careers,events,pantry,receipts};
}

function classify(slot,book,d,k,state,minute,income){
 const {ordinalFirst:origin}=k,i=slot-origin;
 const h=upper(book.families,i)-1,local=book.places.findIndex(p=>p.end>h),p=d.places[local];
 const day=state?.day??0,old=state&&!state.careers,flags=state?.flags[i]??book.flags[i],events=state?.events?.[i]??0;
 const rank=old?restoreV3Ranks(d,book,day)[i]:state?state.careers.holders.indexOf(i+1):book.assignment[i];
 const job=postInfo(book,rank),worked=!!(flags&workedFlag),isBuyer=!!(events&buyer);
 const start=480+60*(i%4),end=start+shiftMs/60000;
 const route=job?(old?{start,end,depart:start-30,arrive:end+30,walkMinutes:30}:routeFor(book,local,rank,i,events&second)):null;
 const transit=worked?commuteOf(state.report.places[local],i,minute):null;
 let activity='home',position=null;
 if(job){
  Object.assign(job,{start:route.start,end:route.end,depart:route.depart,arrive:route.arrive,
   destination:route.destination??p.id,walkMinutes:route.walkMinutes});
  if(worked){
   if(transit){
    job.bus=transit.bus;
    job.depart=transit.depart;
    job.arrive=transit.arrive;
    ({activity,position}=transit);
   }else if(old)activity=minute<route.depart?'home':minute<start?'outbound':minute<end?'working':minute<route.arrive?'returning':'home';
   else ({activity,position}=book.commute.at(route,minute));
  }else if(day&&minute>=route.start&&minute<route.end)activity=events&rest?'rest':'cancelled';
 }else if(day&&minute>=480&&minute<960){
  activity=flags&child?'study':flags&senior?'retired':(events&7)===7?'inactive':
   (events&7)===5?'training':(events&7)===6?'study':'seeking';
 }
 const buyAt=Math.max(1080,worked?job.arrive:0);
 if(isBuyer&&minute>=buyAt&&minute<buyAt+60){activity='shopping';position=null}
 const area=flags&child?'minor':flags&senior?'retired':'workingAge';
 return {formal:false,day,slot,place:p.id,householdFirst:origin+book.families[h],
  dwelling:dwelling(p,h-book.places[local].home),members:book.families[h+1]-book.families[h],
  closingCash:(state?.cash??initialSavings(d,book,income))[h],pantry:state?.pantry?.[h]??0,
  ageGroup:area,career:area==='workingAge'?attributes(i,state?.careers?.experience[i]??openingExperience(d,book,i,rank),origin):null,
  job,openingJob:postInfo(book,book.assignment[i]),event:day?careerEvent(events&7):'opening',
  activity,position:position?.slice()??null,
  travelMode:activity==='shopping'?'walk':transit?.mode??(['outbound','returning'].includes(activity)?'walk':null),
  shopAt:isBuyer?buyAt:null,worked,paidShifts:worked?(events&second?2:1):0,buyer:isBuyer,
  servings:flags>>4,daysWithoutFood:state?.pressure[i]??0};
}

export async function openNationalWorkday(file){
 const layout=await nationalLayout(),index=populationIndexInfo().districts,incomes=await incomeByDistrict();
 check(markets.length===3552&&layout.length===296,'CITY_NATIONAL=1 required');
 const store=censusStore(file,layout,markets,industries),cache=new Map();
 function bookOf(d){
  if(!cache.has(d)){
   const b=openingRoster(d);
   cache.set(d,Object.assign(b,planWorksites(d,b)));
  }
  return cache.get(d);
 }
 function advance(day,limit=296){
  check(Number.isSafeInteger(day)&&day>=1&&Number.isInteger(limit)&&limit>0);
  const plan=store.prepare(day);
  if(plan.complete)return 0;
  let processed=0;
  for(const [i,d] of layout.entries()){
   if(plan.ids.get(d.district)?.day===day)continue;
   const b=bookOf(d),old=store.read(d,b);
   check((old?.day??0)===day-1&&plan.source[d.district]===old?.digest,'stale-workday');
   const next=simulate(d,b,day,old,incomes.get(d.district),index[i].ordinalFirst,plan);
   store.commit(d,old,next,plan);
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
 function resident(slot,minute){
  check(Number.isInteger(slot)&&slot>=1&&slot<=25000000&&Number.isInteger(minute)&&minute>=0&&minute<1440);
  const k=index.findIndex(d=>d.ordinalLast>=slot),d=layout[k],book=bookOf(d);
  return classify(slot,book,d,index[k],store.read(d,book),minute,incomes.get(d.district));
 }
 return {advance,opening,snapshot,resident,close:()=>{store.close();cache.clear()}};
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
