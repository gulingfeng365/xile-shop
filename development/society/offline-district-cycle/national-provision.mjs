// Isolated district adaptation of model.produce and the resident allowance
// in the existing per-firm shift loop. The local treasury starts and ends at
// zero. Only matched tax/return pairs move money. No national grant, player
// bank activity, pension entitlement, salary, food or employment is created.
import {industries} from '../../../site/city2d-jobs.js';
import {child,senior,employedFlag,workedFlag} from './national-roster.mjs';

const levy=2,threshold=200,secondShift=16,missed=32|64|128;
const reserve=industries.map(s=>2*Math.max(...s.jobs.map(j=>j.pay)));
const nat=n=>Number.isSafeInteger(n)&&n>=0;
function check(ok){if(!ok)throw new RangeError('invalid national provision snapshot')}

// An active unit can return one levy per four-hour period, not once per
// employee. 08–11 starts fall in one period and 12–15 continuations in the
// next. Cross-check actual occupants and completed shifts against payroll.
function assess(book,careers,flags,events,produced,taxByUnit,retailSupport){
 const {unit,units,role,sector,sites,seats,unitSector,places}=book;
 const {funds,payroll,holders,relief}=careers;
 check(!relief||relief instanceof Uint32Array&&relief.length===holders.length);
 check(flags instanceof Uint8Array&&events instanceof Uint8Array&&funds instanceof Float64Array&&
  nat(produced)&&nat(units)&&unit.length===holders.length&&sector.length===unit.length&&
  role.length===unit.length&&sites.length===unit.length&&units===seats.length&&
  unitSector.length===units&&funds.length===units&&payroll.length===units&&
  taxByUnit instanceof Uint32Array&&taxByUnit.length===units&&events.length===flags.length);
 const paid=new Uint32Array(units),windows=new Uint8Array(units),assigned=new Uint8Array(flags.length);
 const shifts=new Uint32Array(industries.length),staff=new Uint32Array(units);
 let opportunities=0,support=0;
 for(let rank=0;rank<holders.length;rank++){
  if(!holders[rank]){check(!relief?.[rank]);continue}
  const u=unit[rank],s=sector[rank];
  let i=holders[rank]-1;
  check(nat(i)&&i<flags.length&&nat(u)&&u<units&&nat(sites[rank])&&sites[rank]<places.length&&
   unitSector[u]===s&&industries[s]?.jobs[role[rank]]&&++staff[u]<=seats[u]&&
   (flags[i]&employedFlag)&&!(flags[i]&(child|senior))&&!assigned[i]);
  assigned[i]=1;
  if(relief?.[rank]){
   check((events[i]&32)&&!(flags[i]&workedFlag)&&!(events[i]&secondShift));
   i=relief[rank]-1;
   check(i<flags.length&&!(flags[i]&(employedFlag|child|senior))&&(flags[i]&workedFlag)&&!assigned[i]);
   assigned[i]=2;
  }
  const done=!!(flags[i]&workedFlag),extra=!!(events[i]&secondShift);
  check((!extra||done)&&!(done&&(events[i]&missed)));
  if(!done)continue;
  const count=extra?2:1;
  paid[u]+=count*industries[s].jobs[role[rank]].pay;
  // Support earns its normal wage but cannot manufacture a batch or
  // trigger a second tax allowance for yesterday's checkout.
  if(retailSupport&&relief?.[rank]){
   check(s===6&&role[rank]>0&&!extra);
   support++;
   continue;
  }
  shifts[s]+=count;
  if(windows[u]<count){
   opportunities+=count-windows[u];
   windows[u]=count;
  }
 }
 for(let i=0;i<flags.length;i++)check((assigned[i]===1)===!!(flags[i]&employedFlag)&&
  (!(flags[i]&workedFlag)||assigned[i])&&(!(events[i]&secondShift)||(flags[i]&workedFlag)));
 check(support===retailSupport&&produced<=Math.min(shifts[10]*24,shifts[8]*32,shifts[7]*16,shifts[6]*12));

 // Attribute only today's production, proportionally to actual retail
 // shifts. No tax on carried inventory or on packs received from another
 // district. Never move a short employer's liability to a different unit.
 const batches=Math.floor(produced/2),eligible=new Uint8Array(holders.length);
 for(let u=0;u<units;u++){
  check(nat(funds[u])&&nat(seats[u])&&paid[u]===payroll[u]&&taxByUnit[u]===0);
  paid[u]=0;
 }
 let before=0,allocated=0,collectible=0;
 for(let rank=0;rank<holders.length&&batches;rank++){
  if(sector[rank]!==6||!holders[rank]||(retailSupport&&relief?.[rank]))continue;
  const i=(relief?.[rank]||holders[rank])-1,u=unit[rank];
  if(!(flags[i]&workedFlag))continue;
  before+=(events[i]&secondShift)?2:1;
  const end=Math.floor(before*batches/shifts[6]);
  const free=Math.max(0,funds[u]-reserve[6]*seats[u]-paid[u]);
  const count=Math.min(end-allocated,Math.floor(free/levy));
  paid[u]+=levy*count;
  eligible[rank]=count;
  collectible+=count;
  allocated=end;
 }
 check(allocated===batches);
 return {eligible,collectible,opportunities};
}

// Lowest balances first, with continuous hunger as the tie-break. Requeue
// at the NEW balance after every two-unit receipt, exactly as a fresh
// poorest-household lookup would. The finite 0..199 range avoids sorting
// millions of residents or scanning the district on each transfer.
function returnQueue(day,book,cash,pantry,flags,pressure,benefits,queueLinks){
 const {families,places}=book,n=cash.length;
 check(nat(day)&&day>0&&cash instanceof Float64Array&&pantry instanceof Uint8Array&&pantry.length===n&&
  pressure instanceof Uint8Array&&
  benefits instanceof Uint16Array&&benefits.length===n&&families.length===n+1&&
  families[0]===0&&families[n]===flags.length&&pressure.length===flags.length);
 let covered=0;
 for(const p of places){
  check(p.home===covered&&nat(p.end)&&p.end>p.home&&p.end<=n);
  covered=p.end;
 }
 check(covered===n);
 // The grocery queue has not started. Use its blank joint-order
 // column as links, and give it back empty before any purchase.
 if(queueLinks)check(queueLinks instanceof Int32Array&&queueLinks.length===n&&queueLinks.every(x=>x===0));
 const next=queueLinks??new Uint32Array(n),heads=new Uint32Array(256*threshold).fill(n);
 const tails=new Uint32Array(heads.length);
 function enqueue(h,q){
  if(heads[q]===n)heads[q]=h;
  else next[tails[q]]=h;
  tails[q]=h;
  next[h]=n;
 }
 const start=(Math.imul(day,2654435761)>>>0)%n;
 for(let j=0;j<n;j++){
  const h=(start+j)%n,first=families[h],end=families[h+1];
  check(nat(cash[h])&&benefits[h]===0&&end>first&&end<=first+4);
  if(cash[h]>=threshold)continue;
  let hunger=0;
  if(pantry[h]<end-first)for(let i=first;i<end;i++)hunger=Math.max(hunger,pressure[i]);
  enqueue(h,cash[h]*256+255-hunger);
 }
 return limit=>{
  let count=0;
  for(let q=0;q<heads.length&&count<limit;q++){
   while(heads[q]!==n&&count<limit){
    const h=heads[q];
    heads[q]=next[h];
    benefits[h]+=levy;
    count++;
    if(cash[h]+benefits[h]<threshold)enqueue(h,q+levy*256);
   }
  }
  return count;
 };
}

// Run after earned shifts and before checkout. taxByUnit and benefits are
// same-day audit vectors. Treat them and the district close as one checkpoint.
export function applyProvision({day,book,careers,flags,events,pressure,cash,pantry,reports,produced,retailSupport=0,
 benefits,taxByUnit=new Uint32Array(book.units),queueLinks}){
 check(reports.length===book.places.length&&reports.every(r=>r&&!r.productionTax&&
  !r.residentReturn&&!r.relievedHomes));
 const {eligible,collectible,opportunities}=assess(book,careers,flags,events,produced,taxByUnit,retailSupport);
 const distribute=returnQueue(day,book,cash,pantry,flags,pressure,benefits,queueLinks);
 const count=distribute(Math.min(collectible,opportunities));
 queueLinks?.fill(0);
 for(const r of reports)Object.assign(r,{productionTax:0,residentReturn:0,relievedHomes:0});
 let before=0,used=0,returned=0,relievedHomes=0;
 for(let rank=0;rank<eligible.length&&count;rank++){
  if(!eligible[rank])continue;
  before+=eligible[rank];
  const end=Math.floor(before*count/collectible),amount=levy*(end-used),u=book.unit[rank];
  taxByUnit[u]+=amount;
  careers.funds[u]-=amount;
  reports[book.sites[rank]].productionTax+=amount;
  used=end;
 }
 for(const [k,{home,end}] of book.places.entries()){
  const r=reports[k];
  for(let h=home;h<end;h++)if(benefits[h]){
   cash[h]+=benefits[h];
   r.residentReturn+=benefits[h];
   r.relievedHomes++;
  }
  returned+=r.residentReturn;
  relievedHomes+=r.relievedHomes;
 }
 check(used===count&&returned===levy*count);
 return {productionTax:levy*count,residentReturn:returned,relievedHomes,taxByUnit};
}
