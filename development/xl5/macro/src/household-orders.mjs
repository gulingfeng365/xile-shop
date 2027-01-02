// Who could have funded the household leg of the original order pool?
// This is a bounds test, never an individual receipt or a second order book.
import {exposure,portions} from './paid-households.mjs';
import {check} from './calibration.mjs';
import {requireInt,add} from './money.mjs';

const keys=['people','adults','homes','opening','income','food','bills','billsPaid','shortHomes',
  'shortAmount','budget','current','liquid','currentUsed','reservesUsed','closing','belowBuffer',
  'drawing','drawingBills','gap3','gap6','gap12','gap120'];
const blank=()=>Object.fromEntries(keys.map(k=>[k,0]));
const sum=rows=>Object.fromEntries(keys.map(k=>[k,rows.reduce((total,row)=>requireInt(total+row[k]),0)]));

// Fund the essential basket first. Only remaining planned purchases are
// subject to the optional one-month buffer. Treat each home independently.
// No advance on next month's earnings and no sweep of undistributed profit.
export function available(start,income,bill,adults){
  requireInt(start);requireInt(income);requireInt(bill);requireInt(adults,1);
  const funds=requireInt(start+income),paid=Math.min(funds,bill),buffer=requireInt(bill+100*adults);
  const discretionary=Math.max(0,funds-paid-buffer);
  const current=Math.min(discretionary,Math.max(0,income-paid));
  return {paid,buffer,current,liquid:discretionary-current};
}

export function spendingBounds(data,flow,prices,source){
  const {homes,cities,receipt}=data,n=homes.size.length;
  check(receipt.unit==='cent-v2'&&receipt.digest===source.digest&&data.verify(receipt)&&
    source.formal===false&&source.unit===receipt.unit&&source.total.homes===n&&
    source.poolClosing===flow.closing[0]&&flow.paid[0]===flow.consumption,'wrong spending source');
  // Keep only the three household amounts needed for proportional cents.
  const starts=new Float64Array(n),pay=new Float64Array(n),fixed=new Uint32Array(n),rent=new Uint32Array(n);
  const base=exposure(data,flow,prices,{withSurplus:false,
    inspect(i,opening,net,pension,support,food,bills,quote){
      starts[i]=opening;pay[i]=net+pension+support;fixed[i]=bills;rent[i]=quote;
      check(fixed[i]===bills&&rent[i]===quote,'price range');
    }});
  check(base.all.opening===source.total.opening&&base.all.withoutRent===source.total.essentials&&
    base.all.rent===source.total.rent&&base.retained===source.retained&&base.all.food===source.total.food,
    'different expense or income basis');

  function test(allRent){
    const rows=cities.map((id,j)=>({id,...blank(),food:base.cities[j].food}));
    let paid=0,earned=0,cash=0;
    for(let i=0;i<n;i++){
      const bill=fixed[i]+(allRent?rent[i]:0),adults=homes.size[i]-homes.kids[i];
      const q=available(starts[i],pay[i],bill,adults);
      paid+=q.paid;earned+=q.current;cash+=q.liquid;
    }
    const target=requireInt(flow.consumption);
    check(paid<=target,'bills exceed original orders');
    const residual=target-paid,fromIncome=Math.min(earned,residual);
    const fromSavings=Math.min(cash,residual-fromIncome);
    const splitIncome=portions(fromIncome,earned),splitSavings=portions(fromSavings,cash);
    for(let i=0;i<n;i++){
      const row=rows[homes.city[i]],adults=homes.size[i]-homes.kids[i];
      const bill=fixed[i]+(allRent?rent[i]:0),income=pay[i],start=starts[i];
      const {paid,buffer,current,liquid}=available(start,income,bill,adults);
      const x=splitIncome.take(current),y=splitSavings.take(liquid);
      const payment=paid+x+y,closing=requireInt(start+income-payment);
      check(x<=current&&y<=liquid&&(!x&&!y||closing>=buffer),'overdrawn payment');
      row.adults+=adults;row.people+=homes.size[i];row.homes++;row.income+=income;row.opening+=start;
      row.bills+=bill;row.billsPaid+=paid;row.shortAmount+=bill-paid;
      row.shortHomes+=Number(bill>paid);row.belowBuffer+=Number(closing<buffer);
      row.budget+=payment;row.current+=current;row.currentUsed+=x;row.liquid+=liquid;
      row.reservesUsed+=y;row.closing+=closing;
      row.drawing+=Number(payment>income);row.drawingBills+=Number(paid>income);
      // Frozen spending intent, flat income and prices. This is an
      // affordability threshold, not a forecast of subsequent defaults.
      const draw=bill+x+y-income;
      if(draw>0){
        row.gap3+=Number(draw*3>start);row.gap6+=Number(draw*6>start);
        row.gap12+=Number(draw*12>start);row.gap120+=Number(draw*120>start);
      }
    }
    splitIncome.close();splitSavings.close();
    for(const r of rows)check(r.closing+r.budget===r.opening+r.income&&r.bills===r.billsPaid+r.shortAmount&&
      r.shortHomes<=r.gap3&&r.gap3<=r.gap6&&r.gap6<=r.gap12&&r.gap12<=r.gap120,'city spending');
    const total=sum(rows),unfunded=target-total.budget;
    check(unfunded===residual-fromIncome-fromSavings&&total.billsPaid===paid&&
      total.shortAmount===source.total.essentialGap+(allRent?source.total.rentGap:0)&&
      total.budget===paid+total.currentUsed+total.reservesUsed&&
      total.opening===base.all.opening&&total.income===base.all.income&&
      add(total.closing,base.retained,-unfunded)===flow.closing[0],'unresolved spending');
    return {allRent,residual,unfunded,total,cities:rows};
  }
  return {formal:false,kind:'spending-capacity-bounds',unit:receipt.unit,digest:receipt.digest,
    period:source.period,consumption:flow.consumption,undistributed:base.retained,
    gapFromCurrentIncome:flow.consumption-base.all.income,poolClosing:flow.closing[0],
    scenarios:[test(false),test(true)]};
}
