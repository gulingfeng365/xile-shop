// Cash transfers for the isolated model only. These are simulation
// parameters, not statutory rates or instructions to a player bank.
// The payroll, insurance and production-return ledgers close separately.
import {child,senior,workedFlag,employedFlag,check} from './national-roster.mjs';

export const incomeMetrics=['pensions','incomeSupport','contributions'];
export const monthDays=30;
const retiredRate=6,baseRate=5,maxPercent=12;
const natural=n=>Number.isSafeInteger(n)&&n>=0;

// One compact same-day receipt. Normal salaries and production tax
// returns stay on their original ledgers. No amount is credited twice.
export function readInsurance(code){
 check(natural(code)&&code<32768&&(code&31)<=20&&(code>>5&31)<=24&&code>>10<=20,'invalid-insurance-receipt');
 return {contributions:code&31,pensions:code>>5&31,incomeSupport:code>>10};
}

// Cumulative integer rounding, with the initial remainder rotated by day.
// The final allocation is exactly the amount collected even if individual
// bills or entitlements would have been fractional.
function shares(day,total,budget){
 check(natural(total)&&natural(budget)&&(!budget||total),'insurance-total');
 if(!total||!budget)return ()=>0;
 let remainder=(Math.imul(day,2654435761)>>>0)%total;
 return weight=>{
  remainder+=budget*weight;
  const result=Math.floor(remainder/total);
  remainder-=result*total;
  return result;
 };
}

// At entry insurance[h] contains the wages actually paid at all posts
// held in this household today. A rotating rest day does not create a
// new unemployment claim. An unfunded or inaccessible shift earns no
// money and cannot finance anyone. Pensions have first call on the pool.
export function settleInsurance({book,flags,events,day,places,cash,insurance,periodIncome,prior}){
 const {families}=book,homes=cash.length;
 const samePeriod=(day-1)%monthDays!==0&&prior?.incomeDays>0;
 const incomeDays=samePeriod?prior.incomeDays+1:1;
 check(insurance.length===homes&&periodIncome.length===homes&&incomeDays<=(day-1)%monthDays+1,'income-period');
 if(!samePeriod)periodIncome.fill(0);
 let retired=0,minor=0,wages=0,demand=0;
 for(let h=0;h<homes;h++){
  const first=families[h],last=families[h+1],gross=insurance[h];
  let retirees=0,providers=0,younger=0;
  for(let i=first;i<last;i++){
   const f=flags[i];
   if(f&child){if((minor++*7)%18<14)younger++}
   else if(f&senior)retirees++;
   else if(f&workedFlag||f&employedFlag&&events[i]&32)providers++;
  }
  // Modified OECD scale, in tenths. The base allowance tapers by
  // half a minimum shift per available earner, including relief work.
  const scale=10+5*(last-first-1)-2*younger;
  const weight=Math.max(0,baseRate*scale-10*retiredRate*retirees-60*providers);
  check(gross<=160&&weight<=255,'insurance-weight');
  wages+=gross;retired+=retirees;demand+=weight;
  insurance[h]=gross|(weight<<8);
 }
 const full=retiredRate*retired;
 const pool=Math.min(full+Math.floor(demand/10),Math.floor(wages*maxPercent/100));
 const oldAge=Math.min(full,pool);
 const collect=shares(day,wages,pool),pension=shares(day,retired,oldAge),support=shares(day,demand,pool-oldAge);
 let received=0,paid=0;
 for(const [k,{home,end}] of book.places.entries()){
  const p=places[k];
  p.pensions=p.incomeSupport=p.contributions=0;
  for(let h=home;h<end;h++){
   let seniors=0;
   for(let i=families[h];i<families[h+1];i++)if(flags[i]&senior)seniors++;
   const gross=insurance[h]&255,charge=collect(gross),retirement=pension(seniors),grant=support(insurance[h]>>8);
   const net=retirement+grant-charge;
   check(charge<=gross&&charge<=20&&retirement<=6*seniors&&grant<=20&&cash[h]+net>=0,'insurance-amount');
   cash[h]+=net;
   insurance[h]=charge|(retirement<<5)|(grant<<10);
   const amount=periodIncome[h]+gross+net;
   check(natural(amount)&&amount<=65535,'income-overflow');
   periodIncome[h]=amount;
   p.contributions+=charge;p.pensions+=retirement;p.incomeSupport+=grant;
  }
  received+=p.contributions;paid+=p.pensions+p.incomeSupport;
 }
 check(received===pool&&received===paid,'insurance-clearing');
 return incomeDays;
}

export function finishIncome(receipts){
 const {periodIncome,benefits}=receipts;
 let total=0;
 for(let h=0;h<benefits.length;h++){
  const amount=periodIncome[h]+benefits[h];
  check(amount<=65535,'income-overflow');
  periodIncome[h]=amount;total+=amount;
 }
 return total;
}
