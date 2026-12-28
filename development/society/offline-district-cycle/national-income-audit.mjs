// Independent receipt verification. Rebuild the demands from age,
// employment and attendance, and each allocation from cumulative shares.
import {child,senior,workedFlag,employedFlag} from './national-roster.mjs';
import {readInsurance} from './national-income.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
function verify(ok,reason){if(!ok)throw Error('household audit: '+reason)}
function allocation(day,total,budget){
 if(!total)return ()=>0;
 const offset=(Math.imul(day,2654435761)>>>0)%total;
 let mass=0,distributed=0;
 return weight=>{
  mass+=weight;
  const top=mass*budget+offset;
  verify(nat(top),'allocation precision');
  const sum=Math.floor(top/total),delta=sum-distributed;
  distributed=sum;
  return delta;
 };
}
export function incomeAudit(book,{report:r,flags,events,cash,receipts},before){
 const {insurance,periodIncome,benefits}=receipts;
 const days=r.incomeDays,prior=before.report;
 verify([insurance,periodIncome].every(a=>a instanceof Uint16Array&&a.length===cash.length)&&
  nat(days)&&days>0&&days<=(r.day-1)%30+1,'income vectors');
 if(prior){
  verify(prior.day===r.day-1&&days===((r.day-1)%30===0?1:(prior.incomeDays??0)+1),'income period');
  if(days>1)verify(before.periodIncome instanceof Uint16Array&&before.periodIncome.length===cash.length,
   'prior period balances');
 }
 let minors=0;
 function claim(h){
  const start=book.families[h],end=book.families[h+1];
  let elders=0,units=0,providers=0;
  for(let i=start;i<end;i++){
   const f=flags[i];
   const young=f&child&&(minors++*7)%18<14;
   units+=young?3:5;
   if(f&senior)elders++;
   if(f&workedFlag||f&employedFlag&&events[i]&32)providers++;
  }
  return {elders,need:Math.max(0,5*(units+5)-60*(providers+elders))};
 }
 let demand=0;
 for(let h=0;h<cash.length;h++)demand+=claim(h).need;
 const cap=Math.floor(r.earned*12/100),pensions=Math.min(r.retired*6,cap);
 const support=Math.min(Math.floor(demand/10),cap-pensions);
 verify(r.pensions===pensions&&r.incomeSupport===support&&r.contributions===pensions+support,'income clearing');
 const bill=allocation(r.day,r.earned,r.contributions),award=allocation(r.day,r.retired,pensions);
 const grant=allocation(r.day,demand,support);
 minors=0;
 let total=0;
 function home(h,wage,a){
  const {pensions:p,incomeSupport:g,contributions:c}=readInsurance(insurance[h]);
  const {elders,need}=claim(h);
  verify(c<=wage&&c===bill(wage)&&p===award(elders)&&g===grant(need),'unfunded income');
  const net=p+g-c,today=wage+net+benefits[h],current=periodIncome[h];
  verify(current>=today&&current<=days*405&&(days!==1||current===today)&&
   (!prior||days===1||before.periodIncome[h]+today===current),'period income');
  total+=current;
  a.pensions+=p;a.incomeSupport+=g;a.contributions+=c;
  return net;
 }
 const close=()=>{
  verify(total===r.periodIncome&&(!prior||total===(days===1?0:prior.periodIncome)+r.earned+r.residentReturn),
   'income total');
 };
 return {home,close};
}
