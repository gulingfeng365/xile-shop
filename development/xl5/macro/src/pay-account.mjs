// Feed the original bank preview from the SAME household allocation as
// the funded-order trial. Personal balances travel only through memory.
import {createHash} from 'node:crypto';
import {check} from './calibration.mjs';
import {requireInt} from './money.mjs';
import {portions} from './paid-households.mjs';
import {charge} from './household-cash.mjs';

function identity(s){
  const h=createHash('sha256').update(JSON.stringify([s.district,s.firstHome])).update(s.families);
  // Stable adult / child / retired classification only. Job and duty
  // bits may legitimately change between periods.
  return h.update(Uint8Array.from(s.flags,n=>n&3)).digest('hex');
}
function bounded(n){
  check(requireInt(n)<=0xffffffff,'personal balance limit');return n;
}
export function accountLayout(s,balance){
  const key=identity(s);
  return {key,balance,digest:createHash('sha256').update(key).update(balance).digest('hex')};
}
export function personals({homes,slots,receipt,adultShare},flow,previous=null){
  check(receipt.gross===flow.wages&&receipt.month===flow.month&&
    (receipt.month===1?!previous:previous?.month===receipt.month-1&&previous.head===receipt.previous&&
      previous.areas.length===slots.length),'personal sequence');
  const tax=portions(flow.deductions,flow.wages);
  const areas=slots.map((s,i)=>{
    const n=s.records.length,last=previous?.areas[i];
    if(previous){
      check(last?.balance instanceof Uint32Array&&last.balance.length===n&&
        accountLayout(s,last.balance).digest===last.digest,'personal carry');
    }
    return {district:s.district,opening:last?.balance??new Uint32Array(n),
      charges:new Uint32Array(n),spend:new Uint32Array(n),returned:new Uint32Array(n)};
  });
  let cursor=0,index=0,expenses=0,transfers=0,grossPaid=0,closed=false;
  const available=new Uint32Array(4),positions=new Uint32Array(4);
  function inspect(i,cash,paid,net,pension,support,closing){
    check(!closed&&i===cursor++&&i<homes.size.length,'personal order');
    if(i===slots[index+1]?.firstHome)index++;
    const s=slots[index],k=i-s.firstHome,q=areas[index];
    const count=homes.size[i]-homes.kids[i],older=homes.older[i];
    let a=0,retired=0,start=0,wages=0,returns=0;
    for(let j=s.families[k];j<s.families[k+1];j++){
      if(s.flags[j]&1){check(s.records[j]===0&&!q.opening[j],'minor deposit');continue}
      const gross=s.records[j]>>>6,deduction=tax.take(gross);
      const senior=s.flags[j]&2;
      const benefit=adultShare(support,count,a)+(senior?adultShare(pension,older,retired++):0);
      if(!previous)q.opening[j]=bounded(adultShare(cash,count,a));
      available[a]=q.opening[j];positions[a]=j;
      q.returned[j]=bounded(benefit);q.charges[j]=bounded(deduction);
      a++;start+=q.opening[j];wages+=gross-deduction;returns+=benefit;grossPaid+=gross;
    }
    check(retired===older&&a===count&&wages===net&&returns===support+pension&&cash===start,'personal earnings');
    check(charge(available,count,paid)===0&&cash-paid+net+returns===closing,'personal bill');
    for(let j=0;j<count;j++){
      const pos=positions[j];q.spend[pos]=q.opening[pos]-available[j];expenses+=q.spend[pos];
    }
    transfers+=returns;
  }
  function finish(){
    check(!closed&&cursor===homes.size.length&&grossPaid===flow.wages&&
      transfers===flow.returns&&expenses===flow.consumption,'personal totals');
    tax.close();closed=true;
    return areas;
  }
  return {inspect,finish};
}
