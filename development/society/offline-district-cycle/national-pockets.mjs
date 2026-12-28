// Individual ownership within the single household total. Only extra adult
// balances are stored. The first adult owns the remainder, children own zero.
// A household's linked slots do not grant access to a real bank or salary.
import {child,senior,check} from './national-roster.mjs';
import {editionOf} from './national-editions.mjs';
import {adultShare} from './national-wallets.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const part=(amount,through,total)=>total?Math.round(amount*through/total):0;

// The same position in both columns represents the same anonymous member
// across changes of work, duty or household spending. Skip the first slot
// of each home, even if the first adult comes after a child.
export function beginPockets(book,prior,opening){
 const {flags,families}=book,length=flags.length-opening.length;
 const old=prior?.receipts;
 if(editionOf(prior?.report?.policy)>=17){
  check(old?.pockets instanceof Uint32Array&&old.pockets.length===length,'missing-personal-balances');
  return old.pockets;
 }
 // Only the opening reserve (or a closed pre-personal checkpoint) is
 // shared once. There is no historical claim about who paid earlier bills.
 const starts=new Uint32Array(length);
 for(let h=0;h<opening.length;h++){
  const first=families[h],end=families[h+1];
  if(first+1===end)continue;
  let adults=0;
  for(let i=first;i<end;i++)if(!(flags[i]&child))adults++;
  let j=0;
  for(let i=first;i<end;i++){
   if(flags[i]&child)continue;
   const index=j++;
   if(!index)continue;
   const value=adultShare(opening[h],adults,index);
   check(value<=0xffffffff,'reserve-overflow');
   starts[i-h-1]=value;
  }
 }
 return starts;
}

// Allocate an already funded pension only to retirees. Payroll deductions
// follow each worker's gross earnings. Support and rebates go to adults.
// Share only actual expenses, in proportion to available personal funds.
// Keep the last unit where feasible, never charge a dependent or overdraw.
export function pocketBook(){
 const slots=new Uint8Array(4),money=new Float64Array(4);
 function settle(flags,first,last,h,openingCash,closingCash,receipts,grossOf,write,detail){
  const {openPockets,pockets}=receipts;
  const code=receipts.insurance[h],charge=code&31,pension=code>>5&31,support=code>>10,rebate=receipts.benefits[h];
  let adults=0,retired=0,wages=0,remainder=openingCash;
  for(let i=first;i<last;i++){
   const gross=grossOf(i);
   if(flags[i]&child){check(!gross,'child-wage');continue}
   if(flags[i]&senior){retired++;check(!gross,'retired-wage')}
   wages+=gross;
   if(adults)remainder-=openPockets[i-h-1];
   slots[adults++]=i-first;
  }
  check(last-first<=4&&adults&&nat(remainder)&&charge<=wages&&pension<=6*retired,'personal-opening');
  const total=openingCash+wages-charge+pension+support+rebate,spent=total-closingCash;
  check(nat(spent)&&nat(closingCash)&&spent<=65535&&Number.isSafeInteger(total*spent),'personal-bill');
  let seen=0,collected=0,retirees=0,available=0,positive=0;
  for(let a=0;a<adults;a++){
   const index=slots[a],i=first+index,gross=grossOf(i);
   const opening=a?openPockets[i-h-1]:remainder;
   seen+=gross;
   const due=part(charge,seen,wages),deduction=due-collected;
   collected=due;
   const oldAge=flags[i]&senior?adultShare(pension,retired,retirees++):0;
   const grant=adultShare(support,adults,a),benefit=adultShare(rebate,adults,a);
   const net=gross-deduction;
   money[a]=opening+net+oldAge+grant+benefit;
   check(nat(net)&&nat(money[a]),'personal-pay');
   if(money[a])positive++;
   available+=money[a];
   if(detail)detail[index]={openingPocket:opening,gross,deduction,net,pension:oldAge,support:grant,benefit};
  }
  check(available===total&&seen===wages&&collected===charge,'personal-income');
  const reserve=closingCash>=positive?1:0,pool=total-positive*reserve;
  let paid=0,through=0,balance=0;
  for(let a=0;a<adults;a++){
   const index=slots[a],i=first+index;
   through+=Math.max(0,money[a]-reserve);
   const due=part(spent,through,pool),bill=due-paid,close=money[a]-bill;
   check(nat(close)&&nat(bill),'personal-overdraft');
   if(a){
    check(close<=0xffffffff,'personal-overflow');
    if(write)pockets[i-h-1]=close;
    else check(pockets[i-h-1]===close,'personal-closing');
   }
   if(detail)Object.assign(detail[index],{spent:bill,pocket:close});
   paid=due;balance+=close;
  }
  check(balance===closingCash&&paid===spent,'personal-total');
  return wages;
 }
 return settle;
}

export function settlePockets(book,opening,cash,receipts,pay){
 const settle=pocketBook(),{families,flags}=book;
 const gross=i=>pay[i];
 let credited=0;
 for(let h=0;h<cash.length;h++)
  credited+=settle(flags,families[h],families[h+1],h,opening[h],cash[h],receipts,gross,true);
 return credited;
}
