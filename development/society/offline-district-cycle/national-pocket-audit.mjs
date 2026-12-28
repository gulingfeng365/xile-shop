// Independent cross-check using already reconstructed appointments, signed
// costs and insurance receipts. Check personal ownership even if household
// and national totals are unchanged. Do not invoke settlement here.
import {child,senior,workedFlag} from './national-roster.mjs';

const split=(money,i,count)=>Math.floor(money/count)+(i<money%count?1:0);
const round=(amount,weight,base)=>base?Math.floor((2*amount*weight+base)/(2*base)):0;
function verify(ok){if(!ok)throw Error('household audit: personal payroll')}

export function auditPockets(book,state,wages,before){
 const {families}=book,{flags,cash,receipts,report}=state;
 const {openPockets,pockets,insurance,benefits}=receipts;
 const n=flags.length-cash.length;
 for(const a of [openPockets,pockets])verify(a instanceof Uint32Array&&a.length===n);
 if(before.pockets)verify(before.pockets.length===n&&openPockets.every((v,i)=>v===before.pockets[i]));
 const amounts=new Float64Array(4);
 return (h,initial,earned,spent)=>{
  const start=families[h],end=families[h+1];
  let first=-1,adults=0,retired=0,opening=initial,closing=cash[h];
  for(let i=start;i<end;i++){
   const unused=i>start&&(flags[i]&child||first===-1),k=i-h-1;
   if(unused)verify(!openPockets[k]&&!pockets[k]);
   if(flags[i]&child)continue;
   if(first<0)first=i;
   else{opening-=openPockets[k];closing-=pockets[k]}
   if(flags[i]&senior)retired++;
   adults++;
  }
  verify(adults&&opening>=0&&closing>=0);
  const charge=insurance[h]%32,pension=insurance[h]>>5&31,aid=insurance[h]>>10;
  let gross=0,paid=0,sen=0,j=0,positive=0,total=0;
  for(let i=first;i<end;i++){
   if(flags[i]&child)continue;
   const balance=i===first?opening:openPockets[i-h-1];
   if(report.day===1)verify(balance===split(initial,j,adults));
   const wage=flags[i]&workedFlag?wages[i]:0;
   gross+=wage;
   const due=round(charge,gross,earned);
   const amount=balance+wage-(due-paid)+split(benefits[h],j,adults)+split(aid,j,adults)
    +(flags[i]&senior?split(pension,sen++,retired):0);
   verify(amount>=0&&due-paid<=wage);
   paid=due;
   if(amount>0)positive++;
   amounts[j++]=amount;total+=amount;
  }
  verify(total===cash[h]+spent&&gross===earned&&paid===charge);
  const protect=cash[h]>=positive?1:0;
  let pool=total-protect*positive,charged=0,weight=0;
  j=0;
  for(let i=first;i<end;i++){
   if(flags[i]&child)continue;
   const amount=amounts[j++],actual=i===first?closing:pockets[i-h-1];
   weight+=amount?amount-protect:0;
   const due=round(spent,weight,pool);
   verify(actual===amount-(due-charged));
   charged=due;
  }
  verify(charged===spent);
 };
}
