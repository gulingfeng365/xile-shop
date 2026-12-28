// Bound original #26 orders BEFORE the close. This is a disposable
// sensitivity of 30-day household budgets, never a payment instruction.
// Work attendance is known, payment of wages is deliberately last.
import {createHash} from 'node:crypto';
import {check,sum} from './calibration.mjs';
import {requireInt,add} from './money.mjs';
import {householdQuotes,portions,exposure} from './paid-households.mjs';

function layoutKey({homes,cities,slots}){
  const h=createHash('sha256');
  h.update(JSON.stringify([cities,slots.map(s=>[s.district,s.firstHome])]));
  for(const k of ['size','kids','older','young','city','cashWeight'])h.update(homes[k]);
  for(const s of slots)h.update(s.families);
  return h.digest('hex');
}
function seal(layout,period,prior,amounts){
  return createHash('sha256').update(JSON.stringify([layout,period,prior])).update(amounts).digest('hex');
}
function balances(data,opening,prior){
  const {receipt,homes}=data,layout=layoutKey(data),n=homes.size.length;
  const start=new Float64Array(n);
  if(receipt.month===1){
    check(!prior&&!receipt.previous,'reopened month');
    const split=portions(opening,homes.cashWeight.reduce((n,x)=>n+x,0));
    for(let i=0;i<n;i++)start[i]=split.take(homes.cashWeight[i]);
    split.close();
  }else{
    check(prior?.month===receipt.month-1&&prior.head===receipt.previous&&prior.layout===layout&&
      prior.data instanceof Float64Array&&prior.data.length===n&&
      prior.seal===seal(layout,prior.month,prior.head,prior.data),'broken carry');
    start.set(prior.data);
  }
  check(start.reduce((n,v)=>requireInt(n+requireInt(v)),0)===opening,'household opening');
  return {start,layout};
}

// Funds for a month of necessities, plus one coin per adult, may not
// be spent on optional items. No child receives a payroll allocation.
export function beforePay(start,bill,adults){
  requireInt(start);requireInt(bill);requireInt(adults,1);
  const essential=Math.min(start,bill),floor=requireInt(bill+100*adults);
  return {essential,optional:Math.max(0,start-essential-floor)};
}

export function planPurchases(data,prices,opening,prior=null){
  const {receipt,homes,cities,verify}=data;
  check(receipt.formal===false&&receipt.unit==='cent-v2'&&verify(receipt)&&
    receipt.month>=1&&receipt.sourceDays===30,'unverified purchase period');
  const {start,layout}=balances(data,requireInt(opening),prior);
  const tariffs=new Map(prices.map(c=>[c.id,householdQuotes(c)]));
  const quotes=cities.map(id=>tariffs.get(id));
  const n=start.length;
  let essential=0,optional=0;
  for(let i=0;i<n;i++){
    const size=homes.size[i],q=quotes[homes.city[i]][size-1];
    const a=beforePay(start[i],q.fixed+homes.working[i]*q.pass,size-homes.kids[i]);
    essential+=a.essential;optional+=a.optional;
  }
  const limit=requireInt(add(essential,optional));
  check(limit<=opening,'order limit');
  let done=false;
  function reconcile(flow,inspectPaid=null){
    check(!done&&verify(receipt)&&layoutKey(data)===layout&&
      flow.month===receipt.month&&flow.opening[0]===opening&&flow.wages===receipt.gross&&
      flow.orders[0]<=limit&&flow.paid[0]===flow.consumption&&flow.consumption<=flow.orders[0]&&
      flow.householdSurplus===0,'wrong or repeated settlement');
    const spent=Math.min(essential,flow.consumption);
    const first=portions(spent,essential),extras=portions(flow.consumption-spent,optional);
    const result=new Float64Array(n);
    const rows=cities.map(id=>({id,homes:0,people:0,opening:0,income:0,food:0,bills:0,paidBills:0,paid:0,
      shortHomes:0,shortFoodHomes:0,shortAmount:0,emptyBeforePay:0,emptyAfterPay:0,draws:0,closing:0}));
    const q=exposure(data,flow,prices,{carried:start,withSurplus:false,
      inspect(i,cash,net,pension,benefit,food,bill,rent){
        const r=rows[homes.city[i]],a=beforePay(cash,bill,homes.size[i]-homes.kids[i]);
        const basic=first.take(a.essential),extra=extras.take(a.optional),paid=basic+extra;
        const income=net+pension+benefit,remaining=cash-paid,closing=remaining+income;
        check(basic<=a.essential&&extra<=a.optional&&remaining>=0&&Number.isSafeInteger(closing),
          'overdrawn pre-pay household');
        if(inspectPaid)inspectPaid(i,cash,paid,net,pension,benefit,closing,bill,rent);
        result[i]=closing;
        r.homes++;r.people+=homes.size[i];r.opening+=cash;r.income+=income;
        r.food+=food;r.bills+=bill;r.paidBills+=basic;r.paid+=paid;
        r.shortHomes+=Number(basic<bill);r.shortFoodHomes+=Number(basic<food);
        r.shortAmount+=bill-basic;r.emptyBeforePay+=Number(!remaining);r.emptyAfterPay+=Number(!closing);
        r.draws+=Number(paid>income);r.closing+=closing;
      }});
    first.close();extras.close();
    const total={};
    for(const k of Object.keys(rows[0]))if(k!=='id')total[k]=requireInt(sum(rows,r=>r[k]));
    for(const r of [total,...rows])check(r.paid+r.closing===r.opening+r.income&&
      r.paidBills+r.shortAmount===r.bills&&r.paid>=r.paidBills&&r.shortFoodHomes<=r.shortHomes,'city purchase');
    check(!q.retained&&total.income===flow.disposable&&total.paid===flow.consumption&&
      total.closing===flow.closing[0]&&total.homes===n&&total.people===receipt.population&&
      total.paidBills===spent&&q.all.withoutRent===total.bills,'national purchase');
    const {month,digest:head}=receipt;
    const carry={month,layout,head,data:result,seal:seal(layout,month,head,result)};
    done=true;
    return {carry,report:{month,limit,essential,optional,total,cities:rows,income:q.income,
      openingSeal:prior?.seal??null,closingSeal:carry.seal}};
  }
  return {limit,reconcile};
}
