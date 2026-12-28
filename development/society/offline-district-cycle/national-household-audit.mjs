// Read-only reconciliation of local v5+ receipts. No clock advance, action
// replay or reuse of checkout / payroll / provision implementations.
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {industries,shiftMs} from '../../../site/city2d-jobs.js';
import {child,senior,employedFlag,workedFlag} from './national-roster.mjs';
import {attributes,eligible,entryStatus} from './national-careers.mjs';
import {editionOf} from './national-editions.mjs';
import {diningAudit,verifyFoodSupply} from './national-dining-audit.mjs';
import {incomeMetrics} from './national-income.mjs';
import {auditPockets} from './national-pocket-audit.mjs';
import {incomeAudit} from './national-income-audit.mjs';
import {foodMetrics} from './national-dining.mjs';
import {returnOrderCheck} from './national-return-audit.mjs';

const buyer=8,extra=16,rest=32,noFunds=64,noRoute=128;
const ageMask=child|senior;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
function verify(ok,field){if(!ok)throw new Error('household audit: '+field)}
function vector(a,type,n){verify(a instanceof type&&a.length===n,'vector shape')}
const origins=new Map(populationIndexInfo().districts.map(d=>[d.district,d.ordinalFirst]));
const salary=industries.map(s=>s.jobs.map(j=>j.pay));
const metrics=['population','households','minor','workingAge','retired','employedNow','worked','resting',
 'jobseekers','students','inactive','newHires','promotions','transfers','separations','trained',
 'underfunded','unreachable','paidShifts','earned','bought','spent','shoppers','portions','pantry',
 'fedPeople','hungry','unmet','unaffordable','stockGap','soldOut','sharedPortions','donorHomes',
 'giftPacks','residentReturn','relievedHomes','cash'];
const empty=keys=>Object.fromEntries(keys.map(k=>[k,0]));
const hardshipKeys=['longHungry','longWithWages','longWithoutWages','longWithNoIncome','longBenefitOnly',
 'longWithJob','longWithoutJob','longMinor','longWorkingAge','longRetired',
 'longBudgetOnly','longStockOnly','longMixed'];

// Check the full shelf price curve without pretending to know who was
// served first. Above stock 13, the price changes from 18 to 15 once the
// till exceeds 6200. The final two packs cost 24 each (model.quote).
function prices(report,minScarce,maxScarce){
 const {inventory,businessCash,bought,spent}=report;
 const stock=inventory+bought,till=businessCash-spent;
 verify(nat(inventory)&&nat(stock)&&nat(till),'shelf opening');
 const scarce=Math.min(2,stock)-Math.min(2,inventory);
 const bulk=Math.max(0,stock-Math.max(13,inventory));
 const beforeDiscount=Math.max(0,Math.floor((6200-till)/18)+1);
 const discounted=Math.max(0,bulk-beforeDiscount);
 verify(minScarce<=scarce&&scarce<=maxScarce&&
  18*bought-3*discounted+6*scarce===(report.packSales??spent),'district prices');
}

// Rebuild appointments from occupied seats, not from the employment count.
// An absent employee occupies a position but contributes no wage.
function appointments(book,state,before){
 const {careers:{holders,payroll,relief,experience},events,flags,report}=state;
 const {capacity,units,unit,unitSector,role,sector,sites,seats,fixed}=book;
 const occupied=new Uint32Array(units),paid=new Uint32Array(units),active=new Uint8Array(units);
 const wages=new Uint8Array(flags.length),tasks=industries.map(s=>s.jobs.map(()=>0));
 const covered=new Uint8Array(flags.length),origin=origins.get(report.district);
 const support=report.retailSupport??0,prior=before.report;
 const supportPay=support&&new Uint32Array(units),roleCounts=[0,0,0,0,0];
 if(support&&prior){
  vector(before.revenue,Uint32Array,units);
  verify(prior.district===report.district&&prior.day+1===report.day&&prior.inventory>0&&
   prior.bought+(prior.kitchenPacks??0)+prior.soldOut+(prior.sent??0)<=prior.inventory+prior.produced,'support window');
 }
 let reserved=0,windows=0,employed=0,temporary=0;
 for(let r=0;r<capacity;r++){
  if(fixed[r])reserved++;
  if(!holders[r]){verify(!fixed[r]&&!relief?.[r],'reserved or covered vacancy');continue}
  const i=holders[r]-1,u=unit[r],s=sector[r],j=role[r];
  verify(i<flags.length&&u<units&&sites[r]<book.places.length&&unitSector[u]===s&&
   salary[s]?.[j]&&++occupied[u]<=seats[u]&&!wages[i]&&
   !(flags[i]&ageMask)&&(flags[i]&employedFlag),'duplicate or invalid holder');
  if(fixed[r]||report.day===1)verify(book.assignment[i]===r,'opening appointment');
  if(relief)verify(!!(events[i]&rest)===((origin+i+report.day)%7===0),'rest rotation');
  employed++;
  // The original appointment survives. Its unworked rest period can
  // pay only one eligible local substitute, in the holder's own cohort.
  let worker=i;
  if(relief?.[r]){
   worker=relief[r]-1;
   const catchment=book.places[sites[r]];
   verify(report.day>1&&!fixed[r]&&[6,7,8,10].includes(s)&&
    (origin+i+report.day)%7===0&&(origin+worker+report.day)%7!==0&&
    (events[i]&rest)&&!(events[i]&7)&&!(flags[i]&workedFlag)&&
    worker>=catchment.first&&worker<book.families[catchment.end]&&
    !wages[worker]&&!(flags[worker]&(employedFlag|ageMask))&&
    (flags[worker]&workedFlag)&&!(events[worker]&7),'invalid cover');
   // Check qualification *before* this shift credited experience. At
   // the experience cap even this lower bound exceeds every job minimum.
   const twice=events[worker]&extra,skill=experience[worker]-(twice?2:1);
   const trip=book.commute.plan(sites[r],s,u,i%4,sites[r]);
   verify(entryStatus(worker,origin,report.day)===0&&eligible(attributes(worker,skill,origin),s,j)&&
    trip.reachable&&(!twice||trip.arrive+shiftMs/60000<=20*60),'cover qualification or route');
   wages[i]=1;
   covered[worker]=1+i%4;
   temporary++;
  }
  if(!(flags[worker]&workedFlag)){wages[worker]=1;continue}
  const shifts=events[worker]&extra?2:1;
  wages[worker]=shifts*salary[s][j];
  paid[u]+=wages[worker];
  if(support&&relief[r]){
   verify(s===6&&j>0&&shifts===1,'retail support role');
   roleCounts[j]++;
   supportPay[u]+=wages[worker];
  }else active[u]=Math.max(active[u],shifts);
  tasks[s][j]+=shifts;
 }
 if(support){
  verify(support===temporary,'mixed cover');
  if(prior){
   const activity=[0,prior.shoppers-prior.jointPacks,prior.produced,prior.bought,prior.bought];
   for(let j=1;j<5;j++)if(roleCounts[j])verify(
    (roleCounts[j]+prior.tasks[6][j])*12<=activity[j],'support role capacity');
  }
 }
 verify((relief?report.temporary:0)===temporary&&reserved===report.reserved&&employed===report.employedNow&&
  (report.day!==1||employed===book.posts),'appointment counts');
 for(let u=0;u<units;u++){
  verify(paid[u]===payroll[u],'unit payroll');
  if(support&&supportPay[u]){
   const opening=state.careers.funds[u]-state.careers.revenue[u]+state.receipts.taxByUnit[u]+paid[u];
   verify(opening>=280*seats[u]&&(!prior||supportPay[u]<=before.revenue[u]),'support budget');
  }
  windows+=active[u];
 }
 const shifts=tasks.map((row,s)=>{
  verify(report.tasks[s]?.length===row.length&&row.every((v,j)=>v===report.tasks[s][j]),'task attendance');
  return row.reduce((x,y)=>x+y);
 });
 shifts[6]-=support;
 const limit=Math.min(shifts[10]*24,shifts[8]*32,shifts[7]*16,shifts[6]*12);
 verify(report.tasks.length===tasks.length,'production');
 if(editionOf(report.policy)>=13)verifyFoodSupply(report,limit,prior);
 else verify(report.produced===limit,'production');
 return {wages,windows,covered,temporary,retailShifts:shifts[6]};
}

// Reconcile funds after freight, pay, tax and distribution of shop proceeds.
// A prior balance vector additionally allows checking each freight debit.
function employers(book,state,prior,windows,retailShifts,returnSlots){
 const {report:r,careers:{holders,payroll,funds,revenue},receipts:{taxByUnit}}=state;
 const net=r.freightEarned-r.freightPaid,output=r.produced+(r.produceCrates??0);
 verify(nat(r.sent)&&nat(r.received)&&!(r.sent&&r.received)&&r.sent%6===0&&r.received%6===0&&
  r.freightPaid===r.received*8&&r.freightEarned===r.sent*8&&
  nat(r.inventory+r.bought+(r.kitchenPacks??0)+r.sent-r.received-r.produced),'freight and stock');
 let weights=0,seats=0,sales=0,gross=0,previous=0,freight=0,tax=0,closing=0;
 const room=new Uint32Array(book.units);
 for(let u=0;u<book.units;u++){
  const afterTax=funds[u]-revenue[u],adjusted=afterTax+taxByUnit[u]+payroll[u];
  verify(nat(funds[u])&&nat(afterTax)&&nat(adjusted)&&!(taxByUnit[u]%2),'unit funds');
  gross+=adjusted;
  tax+=taxByUnit[u];
  closing+=funds[u];
  weights+=r.earned?payroll[u]:book.seats[u];
  const expected=Math.floor(weights*r.spent/(r.earned||book.capacity));
  verify(revenue[u]===expected-sales,'unit revenue');
  sales=expected;
  seats+=book.seats[u];
  if(prior){
   verify(nat(prior[u]),'prior funds');
   previous+=prior[u];
   const through=net<0?-Math.floor(previous*(-net)/r.openingBusiness):Math.floor(seats*net/book.capacity);
   verify(adjusted===prior[u]+through-freight,'prior unit mismatch');
   freight=through;
  }
  if(taxByUnit[u])verify(book.unitSector[u]===6&&payroll[u]&&afterTax>=40*book.seats[u],'tax reserve');
  room[u]=Math.min(output,Math.max(0,Math.floor((afterTax+taxByUnit[u]-40*book.seats[u])/2)));
 }
 verify(nat(r.openingBusiness)&&gross===r.openingBusiness+net&&closing===r.businessCash&&
  sales===r.spent&&tax===r.productionTax&&tax===r.residentReturn&&
  (!prior||previous===r.openingBusiness),'district funds');

 // Attribute taxable batches only to people who completed food production.
 // One employer may operate at more than one workplace.
 const eligible=new Uint8Array(book.capacity),batches=Math.floor(output/2);
 let worked=0,made=0,collectible=0;
 for(let rank=0;rank<book.capacity;rank++){
  if(r.retailSupport&&state.careers.relief[rank])continue;
  const i=(state.careers.relief?.[rank]||holders[rank])-1;
  if(book.sector[rank]!==6||i<0||!(state.flags[i]&workedFlag))continue;
  worked+=state.events[i]&extra?2:1;
  const end=Math.floor(worked*batches/retailShifts),u=book.unit[rank];
  eligible[rank]=Math.min(end-made,room[u]);
  room[u]-=eligible[rank];
  collectible+=eligible[rank];
  made=end;
 }
 verify(tax===2*Math.min(windows,collectible,returnSlots),'production levy limit');
 const due=new Uint32Array(book.units),local=new Uint32Array(book.places.length);
 let before=0,used=0;
 for(let rank=0;rank<book.capacity&&tax;rank++)if(eligible[rank]){
  before+=eligible[rank];
  const end=Math.floor(before*(tax/2)/collectible)*2,charge=end-used;
  due[book.unit[rank]]+=charge;
  local[book.sites[rank]]+=charge;
  used=end;
 }
 for(let u=0;u<due.length;u++)verify(due[u]===taxByUnit[u],'unit tax');
 for(let k=0;k<local.length;k++)verify(local[k]===r.places[k].productionTax,'worksite tax');
}

export function auditDistrict(d,book,state,before={}){
 const {report:r,flags,events,pressure,cash,pantry,careers,receipts}=state;
 const {families,places,units,capacity}=book,n=d.population,homes=families.length-1;
 const edition=editionOf(r.policy),cooperative=edition>=8,hasCover=edition>=6;
 verify(edition>=5&&r.district===d.district&&r.city===d.city&&
  nat(r.day)&&r.day>0&&(state.day===undefined||state.day===r.day)&&r.population===n&&
  r.households===homes&&r.units===units&&r.jobs===capacity&&r.employed===book.posts&&
  r.places.length===places.length&&d.places.length===places.length&&families[0]===0&&
  families[homes]===n&&receipts,'v5+ scope');
 verify(edition>=12?nat(r.retailSupport):!r.retailSupport,'retail support edition');
 if(hasCover){
  vector(careers.relief,Uint32Array,capacity);
  vector(careers.experience,Uint8Array,n);
 }
 else verify(careers.relief===undefined,'legacy cover');
 const {packs,spent,benefits,shared,taxByUnit,joint}=receipts;
 if(cooperative)vector(joint,Int32Array,homes);
 else verify(joint===undefined,'legacy joint purchase');
 for(const a of [flags,events,pressure])vector(a,Uint8Array,n);
 for(const a of [packs,spent,pantry])vector(a,Uint8Array,homes);
 vector(cash,Float64Array,homes);
 vector(shared,Int8Array,homes);
 vector(benefits,Uint16Array,homes);
 vector(careers.holders,Uint32Array,capacity);
 vector(careers.funds,Float64Array,units);
 for(const a of [taxByUnit,careers.payroll,careers.revenue])vector(a,Uint32Array,units);
 // A closing record loses the previous hunger streak of everyone who
 // ate. Old balance-only callers retain the existing financial checks.
 const verifiedReturnOrder=before.pressure!==undefined;
 const verifiedBefore=verifiedReturnOrder||before.cash!==undefined||before.pantry!==undefined||before.funds!==undefined;
 if(verifiedBefore){
  vector(before.cash,before.cash instanceof Uint16Array?Uint16Array:Float64Array,homes);
  vector(before.pantry,Uint8Array,homes);
  vector(before.funds,Float64Array,units);
 }
 if(verifiedReturnOrder)vector(before.pressure,Uint8Array,n);
 const checkOrder=verifiedReturnOrder?returnOrderCheck(r.day,homes):null;
 const {wages,windows,retailShifts,covered,temporary}=appointments(book,state,before);
 const personal=edition>=17?auditPockets(book,state,wages,before):null;
 const food=edition>=13?diningAudit(book,state):null,keys=food?[...metrics,...foodMetrics]:metrics;
 const insured=edition>=15?incomeAudit(book,state,before):null;
 if(insured)keys.push(...incomeMetrics);
 const hardship=Object.fromEntries(hardshipKeys.map(k=>[k,0])),district=empty(keys);
 let temporaryShifts=0,temporaryEarned=0,jointPacks=0;
 let seen=0,openingCash=0,minimum=Infinity,highest=0,returnSlots=0;
 let minScarce=0,maxScarce=0,doubles=0,priorPantry=0;
 for(let k=0;k<places.length;k++){
  const {home,end,first}=places[k],place=d.places[k],closing=r.places[k];
  verify(places[k].home===seen&&home<end&&end<=homes&&families[home]===first&&
   place.id===closing.id&&closing.day===r.day&&closing.districtId===d.district&&
   place.population===families[end]-first&&place.employed===closing.employed,'settlement boundary');
  seen=end;
  if(r.retailSupport&&before.report){
   const previous=before.report.places[k];
   verify(previous.id===place.id&&closing.temporary*12<=Math.min(previous.bought,
    previous.shoppers-previous.jointPacks),'support local checkouts');
  }
  const a=empty(keys),shifts=[0,0,0,0];
  let received=0,localCover=0,localJoint=0;
  for(let h=home;h<end;h++){
   const start=families[h],last=families[h+1],size=last-start;
   verify(size>=1&&size<=4&&nat(cash[h]),'household');
   let salary=0,appointmentsInHome=0,eaten=0,need=2*size,unfed=0,twice=false;
   let long=0,shopper=-1,priorHunger=0,homeCover=0;
   for(let i=start;i<last;i++){
    const f=flags[i],e=events[i],age=f&ageMask,meals=f>>4;
    const assigned=!!(f&employedFlag),working=!!(f&workedFlag),absence=e&(rest|noFunds|noRoute);
    verify(age===(book.flags[i]&ageMask)&&(assigned||!!covered[i])===!!wages[i]&&working===(wages[i]>1)&&
     (!age||!assigned)&&(!(e&extra)||working),'resident state');
    if(age===child){a.minor++;need--}
    else if(age===senior)a.retired++;
    else a.workingAge++;
    const event=e&7;
    if(assigned||covered[i]){
     if(assigned){
      verify(event<=3,'holder event');
      if(event===1)a.newHires++;
      if(event===2)a.promotions++;
      if(event===3)a.transfers++;
      a.employedNow++;
      appointmentsInHome++;
     }else{
      localCover++;homeCover++;
      temporaryShifts+=e&extra?2:1;
      temporaryEarned+=wages[i];
     }
     if(working){
      salary+=wages[i];
      a.worked++;
      a.paidShifts++;
      if(e&extra){doubles++;a.paidShifts++}
      shifts[covered[i]?covered[i]-1:i%4]++;
     }else if(absence===rest)a.resting++;
     else if(absence===noFunds)a.underfunded++;
     else if(absence===noRoute)a.unreachable++;
     else verify(false,'absent shift');
    }else if(!age){
     verify(!event||event>=4,'seeker event');
     if(event===6)a.students++;
     else if(event===7)a.inactive++;
     else{
      a.jobseekers++;
      if(event===4)a.separations++;
      if(event===5)a.trained++;
     }
    }else verify(!event,'non-worker event');
    verify(!absence||assigned&&!working,'conflicting attendance');
    if(e&buyer){
     verify(age!==child&&shopper<0,'multiple or underage buyers');
     shopper=i;
    }
    verify(meals<=(age===child?1:2)&&pressure[i]<=r.day&&
     (meals>0)===(pressure[i]===0),'portion or hunger streak');
    if(checkOrder){
     const yesterday=before.pressure[i];
     verify(yesterday<r.day&&pressure[i]===(meals?0:Math.min(255,yesterday+1)),'prior hunger streak');
     priorHunger=Math.max(priorHunger,yesterday);
    }
    eaten+=meals;
    if(!meals)unfed++;
    if(meals===2)twice=true;
    if(pressure[i]>=7){
     long++;
     if(age===child)hardship.longMinor++;
     else if(age===senior)hardship.longRetired++;
     else hardship.longWorkingAge++;
    }
   }

   // Check two reciprocal receipts without the checkout code. One adult
   // pays the higher half and records the whole pack. Both receive one
   // serving. Reconstruct the regular shelf curve from all other packs.
   const p=packs[h],packCost=spent[h],code=joint?.[h]??0;
   const order=food?.home(k,h,a,start,last);
   const cost=order?.cost??packCost,extraFood=order?.n??0;
   const lead=code>0,split=Math.abs(code)%32;
   const paid=lead?Math.ceil(split/2):Math.floor(split/2);
   if(code){
    const partner=Math.floor(Math.abs(code)/32)-1;
    verify([15,18,24].includes(split)&&partner>=home&&partner<end&&partner!==h&&
     joint[partner]===(lead?-1:1)*((h+1)*32+split)&&packCost>=paid&&cash[h]+paid<split,'joint consent or price');
    if(lead){
     localJoint++;
     if(split===24){minScarce++;maxScarce++}
    }
   }
   const regular=p-Number(lead),delta=(packCost-paid-15*regular)/3;
   const lo=Math.max(0,Math.ceil((delta-regular)/2)),hi=Math.min(2,regular,Math.floor(delta/3));
   verify(p<=5&&regular>=0&&nat(delta)&&lo<=hi&&(shopper>=0)===(p>0||code!==0),'household quote');
   minScarce+=lo;maxScarce+=hi;
   const net=insured?.home(h,salary,a)??0;
   const prior=cash[h]+cost-benefits[h]-salary-net;
   if(r.retailSupport&&homeCover)verify(homeCover===1&&!appointmentsInHome&&prior<15&&
    (!verifiedReturnOrder||priorHunger>0),'support household');
   if(personal)personal(h,prior,salary,cost);
   const balance=prior+salary+net;
   verify(nat(prior)&&nat(cash[h]+cost)&&benefits[h]%2===0&&
    (!benefits[h]||balance<200&&cash[h]+cost<=201),'wallet or return');
   if(balance<200)returnSlots+=Math.ceil((200-balance)/2);
   minimum=Math.min(minimum,cash[h]+cost);
   if(benefits[h])highest=Math.max(highest,cash[h]+cost);
   openingCash+=prior;

   const missing=need-eaten,old=pantry[h]+eaten-2*regular-Number(code!==0)-shared[h]-extraFood;
   if(food&&receipts.aid[h]){
    verify(old<need&&shared[h]>=0&&!code&&cash[h]===0,'discount eligibility');
   }
   if(code)verify(old+extraFood+2*regular<size&&eaten>=1&&shared[h]>=0,'joint serving');
   verify(nat(old)&&old<=1&&pantry[h]<=1&&(!missing||!pantry[h])&&!(twice&&unfed),'kitchen balance');
   priorPantry+=old;
   if(verifiedBefore)verify(before.cash[h]===prior&&before.pantry[h]===old,'prior household mismatch');
   if(checkOrder)checkOrder(h,balance,benefits[h],old<size?priorHunger:0);
   const gift=regular-Math.ceil((need-old-extraFood)/2);
   verify(gift<=1&&(gift<=0||shared[h]<0&&cash[h]>=24*Math.ceil(need/2)),'gift funding');
   if(shared[h]<0){
    verify(!missing&&-shared[h]<=3,'donor needs');
    a.donorHomes++;a.sharedPortions-=shared[h];
    if(gift>0)a.giftPacks++;
   }else if(shared[h]>0){
    verify(shared[h]<=eaten&&eaten<=size&&!twice,'recipient needs');
    received+=shared[h];
   }
   const unavailable=r.inventory?0:Math.min(Math.ceil(missing/2),Math.floor((cash[h])/24));
   const gap=Math.min(missing,2*unavailable);
   if(long){
    hardship.longHungry+=long;
    if(salary)hardship.longWithWages+=long;
    else{
     hardship.longWithoutWages+=long;
     if(benefits[h])hardship.longBenefitOnly+=long;
     else hardship.longWithNoIncome+=long;
    }
    if(appointmentsInHome)hardship.longWithJob+=long;
    else hardship.longWithoutJob+=long;
    // Current household shortfall only. No historical reason is inferred
    // from a streak in the current checkpoint.
    if(!gap)hardship.longBudgetOnly+=long;
    else if(gap===missing)hardship.longStockOnly+=long;
    else hardship.longMixed+=long;
   }
   a.population+=size;a.households++;a.earned+=salary;a.bought+=p;a.spent+=cost;
   a.shoppers+=+(shopper>=0);a.portions+=eaten;a.pantry+=pantry[h];a.cash+=cash[h];
   a.fedPeople+=size-unfed;a.hungry+=unfed;a.unmet+=missing;
   a.unaffordable+=missing-gap;a.stockGap+=gap;a.soldOut+=unavailable;
   a.residentReturn+=benefits[h];a.relievedHomes+=+(benefits[h]>0);
  }
  verify((hasCover?closing.temporary:0)===localCover&&
   a.employedNow+localCover===a.worked+a.resting+a.underfunded+a.unreachable&&
   a.employedNow+localCover+closing.jobseekers+closing.students+closing.inactive===a.workingAge,'work categories');
  verify(localJoint===(cooperative?closing.jointPacks:0),'joint household totals');
  jointPacks+=localJoint;
  verify(a.sharedPortions===received&&shifts.every((x,i)=>x===closing.shifts[i]),'local exchange or cohort');
  for(const key of keys){
   verify(a[key]===closing[key],'settlement '+key);
   district[key]+=a[key];
  }
 }
 verify(seen===homes&&openingCash===r.openingCash&&highest<=minimum+2&&
  priorPantry+2*r.bought+(food?r.workMeals+r.schoolMeals+r.homeCooked+r.restaurantMeals+r.deliveryMeals+r.communityMeals:0)
   ===r.pantry+r.portions,'opening totals');
 for(const key of keys)verify(district[key]===r[key],'district '+key);
 verify(jointPacks===(cooperative?r.jointPacks:0),'joint district totals');
 food?.close();
 insured?.close();
 prices(r,minScarce,maxScarce);
 employers(book,state,before.funds,windows,retailShifts,returnSlots);
 const counts={districts:1,settlements:places.length,people:n,units,employed:r.employedNow,
  temporary,temporaryShifts,temporaryEarned,retailSupport:r.retailSupport??0,jointPacks,singleShifts:r.worked-doubles,doubleShifts:doubles,productionTax:r.productionTax,
  businessCash:r.businessCash,inventory:r.inventory,openingPantry:priorPantry,...district,...hardship};
 return {day:r.day,district:r.district,verifiedBefore,verifiedReturnOrder,counts};
}

// Scope follows the input. A partial set stays partial and mixed days or
// duplicate districts are never presented as nationwide coverage.
export function summarizeAudits(rows){
 verify(Array.isArray(rows)&&rows.length>0,'empty summary');
 const {day}=rows[0],seen=new Set(),counts={};
 const keys=Object.keys(rows[0].counts);
 for(const row of rows){
  verify(row.day===day&&row.district&&!seen.has(row.district)&&
   row.counts.districts===1&&Object.keys(row.counts).length===keys.length,'summary scope');
  seen.add(row.district);
  for(const key of keys){
   verify(nat(row.counts[key]),'summary field');
   counts[key]=(counts[key]??0)+row.counts[key];
  }
 }
 return {day,verifiedBefore:rows.every(r=>r.verifiedBefore===true),
  verifiedReturnOrder:rows.every(r=>r.verifiedBefore===true&&r.verifiedReturnOrder===true),counts};
}
