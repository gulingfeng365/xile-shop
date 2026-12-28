// Isolated nationwide census. No slot, receipt, address or assignment here
// confers a right or writes an event in a formal game world.
import {writeFileSync} from 'node:fs';
import {industries} from '../../../site/city2d-jobs.js';
import {markets} from '../../../site/city2d-employment.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {openingCrosswalk} from './national-opening-crosswalk.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster,check,sum} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {incomeByDistrict,initialSavings} from './national-savings.mjs';
import {auditDistrict,summarizeAudits} from './national-household-audit.mjs';
import {districtReader} from './national-household.mjs';
import {censusStore} from './national-store.mjs';
import {placeCounts,districtCounts,simulateDistrict} from './national-kernel.mjs';

const total=values=>values.reduce((x,y)=>x+y,0);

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
   const next=simulateDistrict(d,b,day,old,incomes.get(d.district),index[i].ordinalFirst,plan,verify);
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
  const {reports,transfers,checkpoint}=store.reports(day);
  const places=reports.flatMap(r=>r.places);
  const totals={formal:false,day,complete:reports.length===296,cities:new Set(reports.map(r=>r.city)).size,
   districts:reports.length,settlements:places.length};
  for(const key of [...placeCounts,...districtCounts]){
   totals[key]=key==='retailSupport'?reports.reduce((n,r)=>n+(r.retailSupport??0),0):
    reports.every(r=>Number.isSafeInteger(r[key]))?sum(reports,key):null;
  }
  totals.pending=25000000-totals.population;
  if(totals.complete&&reports.every(r=>r.policy)){
   check(totals.sent===totals.received&&totals.sent===sum(transfers,'meals')&&
    totals.freightPaid===totals.freightEarned&&totals.freightPaid===sum(transfers,'price')&&
    totals.businessCash+totals.cash===totals.openingCash+totals.openingBusiness,'national-clearing');
  }
  return {totals,places,reports,transfers,checkpoint};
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
