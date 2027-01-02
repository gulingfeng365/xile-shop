// Liquidity sensitivity only. No account storage, world clock or orders.
// Reuse the precise integer-cent allocations from the month-end payroll.
import {requireInt,prorate} from './money.mjs';
import {check} from './calibration.mjs';
import {exposure,portions} from './paid-households.mjs';

const fields=['homes','people','children','adults','paid','resting','restingPaid',
  'opening','gross','tax','net','pensions','support','food','essentials','rent',
  'foodTimingHomes','foodTimingGap','earlyShortHomes','earlyGap','essentialShortHomes','essentialGap',
  'rentShortHomes','rentGap','zeroBeforePay','restZeroBeforePay','zeroAfterPay','restZeroAfterPay',
  'zeroAfterRent','restZeroAfterRent','afterEssentials','afterRent','adultsBelowOne'];
const blank=()=>Object.fromEntries(fields.map(k=>[k,0]));

// A bill may use only available money. Each adult expenses a share of
// the actual charge. Where possible leave a cent with each funded adult,
// exactly as the original household split protects its smallest unit.
// No negative balances or retroactive fulfilment of earlier orders.
export function charge(balance,count,due){
  requireInt(due);
  check(count>=1&&count<=4&&Number.isSafeInteger(count)&&balance.length>=count,'adult group');
  let amount=0,positive=0;
  for(let j=0;j<count;j++){
    amount+=requireInt(balance[j]);positive+=Number(balance[j]>0);
  }
  requireInt(amount);
  if(!due||!amount)return due;
  const paid=Math.min(amount,due),reserve=amount-paid>=positive?1:0;
  const available=amount-reserve*positive;
  let through=0,total=0;
  for(let j=0;j<count;j++){
    const x=balance[j];
    if(!x)continue;
    through+=x-reserve;
    const debit=prorate(paid,through,available);
    balance[j]=requireInt(x-(debit-total));
    total=debit;
  }
  check(total===paid,'bill mismatch');
  return due-paid;
}

export function cashTiming(data,flow,prices,posted){
  const {receipt,slots,adultShare,homes,cities}=data;
  check(data.verify(receipt)&&receipt.digest===posted.digest&&posted.formal===false&&
    receipt.unit==='cent-v2'&&posted.unit===receipt.unit&&posted.rows.length===slots.length,'receipt binding');
  const tax=portions(flow.deductions,flow.wages);
  let index=0,part=slots[0],row=blank();
  const districts=[];
  const amounts=new Float64Array(4),income=new Float64Array(4),off=new Uint8Array(4);
  function close(){
    const e=posted.rows[index];
    check(part.district===e.district&&row.adults===e.adults&&row.opening===e.opening&&row.net===e.net&&
      row.tax===e.charges&&row.gross===e.debited&&row.opening+row.net===e.closing&&
      row.paid===e.paid&&row.adults+row.children===row.people&&row.essentials>=row.food&&
      row.afterEssentials+row.essentials-row.essentialGap===e.closing+row.pensions+row.support&&
      row.afterRent+row.rent-row.rentGap===row.afterEssentials,'individual cash flow mismatch');
    districts.push({district:e.district,city:e.city,...row});
  }
  function inspect(i,start,net,pension,support,food,fixed,rent){
    if(i===part.firstHome+part.families.length-1){close();part=slots[++index];row=blank()}
    const h=i-part.firstHome,{flags,records,rest,families}=part;
    const count=homes.size[i]-homes.kids[i],older=homes.older[i];
    check(count>=1&&count<=4&&rest?.length===records.length&&food<=fixed&&
      families[h+1]-families[h]===homes.size[i]&&cities[homes.city[i]]===posted.rows[index].city,'family scope');
    let a=0,seniors=0,wages=0,transfers=0;
    for(let j=families[h];j<families[h+1];j++){
      if(flags[j]&1){check(!records[j]&&!rest[j],'child pay or shift');continue}
      const gross=records[j]>>>6,deduction=tax.take(gross);
      const retired=flags[j]&2;
      check(!retired||!gross&&!rest[j],'retired pay or shift');
      amounts[a]=adultShare(start,count,a);
      check(amounts[a]>=1,'empty adult at opening');
      row.adultsBelowOne+=Number(amounts[a]<100);
      const benefit=adultShare(support,count,a)+(retired?adultShare(pension,older,seniors++):0);
      income[a]=gross-deduction+benefit;
      off[a]=rest[j];
      row.paid+=Number(!!gross);row.resting+=off[a];row.restingPaid+=Number(!!gross&&!!off[a]);
      wages+=gross-deduction;transfers+=benefit;a++;
    }
    check(a===count&&seniors===older&&wages===net&&transfers===pension+support,'personal allocation');
    row.homes++;row.people+=homes.size[i];row.children+=homes.kids[i];row.adults+=count;
    row.opening+=start;row.gross+=homes.gross[i];row.net+=net;row.tax+=homes.gross[i]-net;
    row.pensions+=pension;row.support+=support;row.essentials+=fixed;row.rent+=rent;row.food+=food;
    // Conservative timing: all food, transport, utilities, household goods
    // and communication fall due before wages or any returned contributions.
    const foodGap=charge(amounts,count,food);
    const gap=foodGap+charge(amounts,count,fixed-food);
    row.foodTimingHomes+=Number(foodGap>0);row.foodTimingGap+=foodGap;
    row.earlyShortHomes+=Number(gap>0);row.earlyGap+=gap;
    for(let j=0;j<a;j++){
      if(!amounts[j]){row.zeroBeforePay++;row.restZeroBeforePay+=off[j]}
      amounts[j]+=income[j];
    }
    // Recheck affordability of the uncovered budget after payday. This
    // does not claim a store supplied goods while the family lacked cash.
    const missed=charge(amounts,count,gap);
    row.essentialShortHomes+=Number(missed>0);row.essentialGap+=missed;
    for(let j=0;j<a;j++){
      row.afterEssentials+=amounts[j];
      if(!amounts[j]){row.zeroAfterPay++;row.restZeroAfterPay+=off[j]}
    }
    // Stress column only: all homes pay the same city/size market quote.
    const missing=charge(amounts,count,rent);
    row.rentShortHomes+=Number(missing>0||missed>0);row.rentGap+=missing;
    for(let j=0;j<a;j++){
      row.afterRent+=amounts[j];
      if(!amounts[j]){row.zeroAfterRent++;row.restZeroAfterRent+=off[j]}
    }
  }
  const {all,income:distribution,retained}=exposure(data,flow,prices,{withSurplus:false,inspect});
  close();tax.close();
  function sum(rows){
    const result=blank();
    for(const q of rows)for(const k of fields)result[k]=requireInt(result[k]+q[k]);
    return result;
  }
  const towns=cities.map(id=>({id,...sum(districts.filter(d=>d.city===id))}));
  const total=sum(towns);
  check(districts.length===slots.length&&total.homes===all.homes&&total.adults===all.adults&&
    total.food===all.food&&total.essentials===all.withoutRent&&total.rent===all.rent&&
    total.rentShortHomes===all.rentShort-all.drawingForRent&&total.pensions===all.pension&&
    total.support===all.support&&total.net+total.pensions+total.support===all.income,'scope totals');
  const unassignedPurchases=flow.consumption-(total.essentials-total.essentialGap);
  check(unassignedPurchases>=0&&total.afterEssentials+retained-unassignedPurchases===flow.closing[0],
    'household pool reconciliation');
  return {formal:false,kind:'isolated-cash-timing',unit:receipt.unit,period:posted.clock,digest:receipt.digest,
    distribution,retained,unassignedPurchases,poolClosing:flow.closing[0],total,cities:towns,districts};
}
