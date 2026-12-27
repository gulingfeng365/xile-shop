// Candidate scenario only. No accounts, formal employment, opening balances,
// world clock or real stocks are read or changed. A row is a pooled budget
// for a district × locality × income band, never an individual NPC.
import {cities, industries, isMarketStock} from '../../../site/city2d-jobs.js';

const chain = [6,7,8,10];
const monthlyDivisor = 30 * 1000 * 100; // model days × mills/credit × percent
const sum = (rows,key) => rows.reduce((n,r)=>n+r[key],0);
function count(value,label,max=Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) throw RangeError(label);
  return value;
}

// Largest remainder without sampling or allocating a per-person array.
// Rotate ties so equally sized cohorts take turns at the last unit.
function allocate(rows,weight,total,output,day) {
  const denominator = sum(rows,weight);
  if (!denominator || total === denominator || !total) {
    for (const r of rows) r[output] = total ? r[weight] : 0;
    return;
  }
  let remaining = total;
  const order = rows.map((r,i)=>{
    const numerator = count(total*r[weight],'allocation');
    r[output] = Math.floor(numerator/denominator);
    remaining -= r[output];
    return {r,remainder:numerator%denominator,tie:(i+rows.length-day%rows.length)%rows.length};
  });
  order.sort((a,b)=>b.remainder-a.remainder || a.tie-b.tie);
  for (let i=0;i<remaining;i++) order[i].r[output]++;
}

function budgets(city,districts) {
  const rows = [], ids = new Set();
  for (const d of districts) {
    if (d.city !== city || !d.district || ids.has(d.district)) throw Error('district');
    ids.add(d.district);
    for (const locality of ['urban','rural']) {
      const cell = d[locality];
      if (!Array.isArray(cell.groups) || cell.groups.length!==6) throw Error('six C38 groups');
      const bands = cell.groups.map(({people,households,householdTotal},band)=>{
        count(people,'people'); count(households,'households');
        if (people<households || (!households && (people || householdTotal)) ||
            !Number.isFinite(householdTotal) || householdTotal<0) throw Error('invalid income group');
        // C38 amounts have three fractional places plus floating-point noise.
        const monthlyMills = count(Math.round(householdTotal*1000),'income');
        return {district:d.district,locality,band,people,households,monthlyMills,
          carry:0,cash:0,arrears:0,dailyBills:2*households+people,
          income:0,expenses:0,spent:0,sold:0,affordable:0,unmet:0};
      });
      if (sum(bands,'people')!==cell.people || sum(bands,'households')!==cell.households)
        throw Error('C38 cell mismatch');
      rows.push(...bands);
    }
  }
  return rows;
}

const flows = ['income','expenses','spent','demand','sold','unmet','unaffordable','stockout',
  'produced','profit','inputSales','operatingCosts'];
const zeroFlows = ()=>Object.fromEntries(flows.map(k=>[k,0]));

export function createMarket(city,districts,region) {
  count(city,'city',62);
  const groups = budgets(city,districts);
  const people = sum(groups,'people'), households = sum(groups,'households');
  if (!people || region.population!==people || (region.id && region.id!==cities[city].id))
    throw Error('city population or region mismatch');
  const demand = count(Math.round(region.consumption),'regional consumption');
  if (!demand) throw Error('empty regional consumption');
  allocate(groups,'people',demand,'demand',0);
  // XL-GEO planning indicators, not live business licences. Use daily
  // meal-equivalent throughput per retail point, workshop, passenger-trip
  // proxy for transport, and farm job. Translate into each stage's units.
  const {shop,supermarket,mall,workshop} = region.facilities;
  for (const n of [shop,supermarket,mall,workshop,region.farmJobs,region.passengerTrips])
    count(n,'regional capacity');
  const throughput = [(shop+4*supermarket+18*mall)*900,workshop*3600,
    region.passengerTrips*1.2,region.farmJobs*32];
  // Local retail price scales with the area's consumption per resident.
  // Wholesale quotes are scenario costs, never official shop quotes.
  const prices = [Math.max(1,Math.round(7*demand/people)),5,4,3];
  const firms = chain.map((sector,i)=>{
    const {product,input} = industries[sector];
    if (!isMarketStock(sector) || (i<3 && input!==chain[i+1])) throw Error('commodity chain');
    const units = Math.ceil(demand/2**i);
    const baseCapacity = 2*Math.floor(throughput[i]/(2*2**i));
    const stock = i ? Math.ceil(units/4) : units;
    // Opening assumptions: one retail day, quarter-day input buffers,
    // three days of working capital. Keep them visible for reconciliation.
    const cash = units*prices[i]*3;
    return {sector,product,price:prices[i],basePrice:prices[i],baseCapacity,capacity:baseCapacity,
      stock,openingStock:stock,cash,openingCash:cash,arrears:0,fixedCost:Math.ceil(units/2),
      produced:0,sold:0,revenue:0,costs:0,profit:0,inputUnits:0,inputCost:0,operatingCosts:0};
  });
  return {city,day:0,people,households,groups,firms,formal:false,writes:0,
    totals:{...zeroFlows(),cash:0,arrears:0,firmArrears:0,firmCash:sum(firms,'cash'),stock:firms[0].stock},
    cumulative:zeroFlows()};
}

function payBills(g,incomePct,monthlyRent=0) {
  const due = count(g.arrears+g.dailyBills,'bills');
  // Carry fractions across days and rate changes. Never round a
  // representative household then multiply it by a whole income group.
  const numerator = count(g.carry+g.monthlyMills*incomePct,'income numerator');
  const income = Math.floor(numerator/monthlyDivisor);
  const available = count(g.cash+income,'household cash');
  const bills = Math.min(available,due);
  // Keep the fraction of a credit when entering a new month. The sum of
  // daily instalments of a constant monthly quote is exact after 30 days.
  const rentAmount=count(monthlyRent,'monthly rent')+(g.rentCarry??0);
  const rentDue=Math.floor(rentAmount/30);
  const owed=rentDue+(g.rentArrears??0);
  const rentPaid=Math.min(available-bills,owed);
  const expenses=bills+rentPaid;
  return {...g,carry:numerator%monthlyDivisor,income,expenses,arrears:due-bills,cash:available-expenses,
    rentDue,rentPaid,rentArrears:owed-rentPaid,rentCarry:rentAmount%30};
}

function sell(f,n) {
  f.sold = n;
  f.stock = count(f.stock-n,'stock');
  f.revenue = count(n*f.price,'sale');
  f.cash = count(f.cash+f.revenue,'revenue');
}

// Plan back from effective meal demand, then deliver upstream to downstream.
// The normal recipe in world63-formal-pop-economic-pressure.mjs uses one
// upstream unit per two outputs. Farms harvest raw wheat in pairs. Every
// run also pays one credit outside the chain for processing or harvesting.
function replenish(firms,orders) {
  for (let i=0;i<firms.length;i++) {
    const f = firms[i], supplier = firms[i+1];
    const target = i ? orders+f.openingStock : orders;
    // Sell existing stock under a deep discount, but suspend orders whose
    // marginal cost exceeds the proceeds of both units. Resume on recovery.
    const marginalCost = 1+(supplier?.price??0);
    // The last batch may produce a spare unit. Each failed batch is
    // explained by exactly one constraint, in order along the planning pass.
    const wanted=Math.ceil(Math.max(0,target-f.stock)/2);
    const economic=2*f.price<marginalCost?0:wanted;
    const possible=Math.min(economic,f.capacity/2);
    f.orders=orders;
    f.target=target;
    f.plannedRuns=Math.min(possible,Math.floor(f.cash/marginalCost));
    f.requestedOutput=2*wanted;
    f.marginLoss=2*(wanted-economic);
    f.capacityLoss=2*(economic-possible);
    f.cashLoss=2*(possible-f.plannedRuns);
    orders = f.plannedRuns;
  }
  for (let i=firms.length-1;i>=0;i--) {
    const f = firms[i], supplier = firms[i+1];
    const runs = Math.min(f.plannedRuns,supplier?.stock??Infinity);
    if (supplier) sell(supplier,runs);
    f.inputUnits = supplier ? runs : 0;
    f.inputCost = supplier ? supplier.revenue : 0;
    f.produced = 2*runs;
    f.inputLoss=2*(f.plannedRuns-runs);
    if(f.requestedOutput!==f.produced+f.marginLoss+f.capacityLoss+f.cashLoss+f.inputLoss)
      throw Error('生产计划未平衡');
    f.stock += f.produced;
    f.cash = count(f.cash-f.inputCost-runs,'production cash');
    f.operatingCosts = runs;
  }
  // Settle after all deliveries so each supplier includes today’s sales.
  for (const f of firms) {
    f.unfilledOrders=count(f.orders-f.sold,'未交货数量');
    if(f.startStock+f.produced!==f.sold+f.stock)throw Error('企业商品出入库未平衡');
    // Keep a day's purchasing float even when an outage creates arrears.
    // Fixed costs are deferred explicitly, never funded by hidden credit.
    const due = count(f.fixedCost+f.arrears,'firm bills');
    const paid = Math.min(due,Math.max(0,f.cash-Math.floor(f.openingCash/3)));
    f.arrears = due-paid;
    f.cash -= paid;
    f.operatingCosts += paid;
    f.costs = f.operatingCosts+f.inputCost;
    f.profit = f.revenue-f.costs; // cash basis, excludes unpaid arrears
    if(f.cash-f.startCash!==f.profit)throw Error('企业现金未平衡');
  }
}

// Pass the returned value to step again. Percent controls apply only to
// this day. Income enters from the wider economy; nonfood household bills
// and operating costs leave it. Wholesale payments cancel between firms.
export function step(state,{capacityPct=100,pricePct=100,incomePct=100}={},rents=null,restriction=null) {
  for (const pct of [capacityPct,pricePct,incomePct]) count(pct,'percent',500);
  if(restriction){
    if(state.city!==restriction.city||!chain.includes(restriction.sector))throw Error('限产区域或行业无效');
    count(restriction.availablePct,'可用产能',100);
  }
  const day = count(state.day+1,'day');
  const firms = state.firms.map(f=>{
    const availablePct=f.sector===restriction?.sector?restriction.availablePct:100;
    return {...f,sold:0,revenue:0,startStock:f.stock,startCash:f.cash,availablePct,
      capacity:2*Math.floor(f.baseCapacity*capacityPct*availablePct/20000)};
  });
  const shop = firms[0];
  shop.price = Math.max(1,Math.round(shop.basePrice*pricePct/100));
  if(rents!==null&&(!Array.isArray(rents)||rents.length!==state.groups.length))throw Error('rent groups');
  const groups = state.groups.map((g,i)=>payBills(g,incomePct,rents===null?0:rents[i]));
  for (const g of groups) g.affordable = Math.min(g.demand,Math.floor(g.cash/shop.price));
  const orders = sum(groups,'affordable');
  const sold = Math.min(orders,shop.stock);
  allocate(groups,'affordable',sold,'sold',state.day);
  for (const g of groups) {
    g.spent = g.sold*shop.price;
    g.cash -= g.spent;
    g.unmet = g.demand-g.sold;
    g.unaffordable=g.demand-g.affordable;
    g.stockout=g.affordable-g.sold;
  }
  sell(shop,sold);
  replenish(firms,orders);
  const demand = sum(groups,'demand');
  const totals = {income:sum(groups,'income'),expenses:sum(groups,'expenses'),spent:shop.revenue,
    cash:sum(groups,'cash'),arrears:sum(groups,'arrears'),firmCash:sum(firms,'cash'),
    firmArrears:sum(firms,'arrears'),demand,sold,unmet:demand-sold,unaffordable:demand-orders,
    stockout:orders-sold,produced:shop.produced,stock:shop.stock,profit:sum(firms,'profit'),
    inputSales:sum(firms,'inputCost'),operatingCosts:sum(firms,'operatingCosts')};
  if(rents!==null){
    totals.rentPaid=sum(groups,'rentPaid');
    totals.rentArrears=sum(groups,'rentArrears');
    totals.rentDue=sum(groups,'rentDue');
  }
  const cumulative = {};
  for (const k of flows) {
    cumulative[k] = state.cumulative[k]+totals[k];
    if (!Number.isSafeInteger(cumulative[k])) throw RangeError('cumulative '+k);
  }
  return {...state,day,groups,firms,totals,cumulative};
}
