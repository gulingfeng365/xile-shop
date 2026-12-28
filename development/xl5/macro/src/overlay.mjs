import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
// Pure, exact anchors against the pinned #26 tree. Never edit the upstream
// checkout. Fail closed at a missing or ambiguous injection point.
export function replaceExact(source,before,after,n=1){
  const pieces=source.split(before);
  if(pieces.length!==n+1)throw Error('unexpected #26 anchor '+before.slice(0,70));
  return pieces.join(after);
}
export function adaptEngine(dir){
  const economy=join(dir,'economy.mjs'),national=join(dir,'national.mjs');
  let text=readFileSync(economy,'utf8');
  const swap=(a,b)=>{text=replaceExact(text,a,b)};
  const injected=new URL('./firm-inputs.mjs',import.meta.url).href;
  text="import {add as sumCents} from "+JSON.stringify(new URL('./money.mjs',import.meta.url).href)+";\n"+text;
  text="import {minor,orderPlan,stockQuote,recordCosts,recordClosure,sectorPressure,firmQuote} from "+JSON.stringify(injected)+";\n"+text;
  swap('const inventoryValue = e.inventory * e.price * e.unitCost;',
       'const inventoryValue = e.xl5.stockValue/100;');
  swap('e.assets = round(Math.max(0, e.cash) + inventoryValue + Math.max(0, e.fixedAssets));',
       'e.assets=sumCents(minor(e.cash),minor(inventoryValue),minor(e.fixedAssets))/100;');
  swap('e.liabilities = round(Math.max(0, e.debt));','e.liabilities=e.debt;');
  swap('e.equity = round(e.assets - e.liabilities);','e.equity=sumCents(minor(e.assets),-minor(e.liabilities))/100;');
  swap('e.debt = round(e.debt - e.cash);','e.debt=sumCents(minor(e.debt),-minor(e.cash))/100;');
  swap('e.lastProfit = round(profit);','e.lastProfit = profit;');
  swap('e.lastRevenue = round(revenue);','e.lastRevenue = revenue;');
  swap('e.assets + EPS < e.liabilities + e.equity || e.assets - EPS > e.liabilities + e.equity',
       'minor(e.assets) !== minor(e.liabilities) + minor(e.equity)');
  swap('Math.max(0, Math.min(e.capacity, e.employees * e.productivity))',
       'Math.floor(Math.max(0, Math.min(e.capacity, e.employees * e.productivity)))');
  swap('const sales = Math.min(available, Math.max(0, demand));',
       'const sales = Math.min(available, Math.max(0, Math.floor(demand)));');
  swap('sales - e.inventory','sales + e.xl5.targetStock - e.inventory');
  const begin=text.indexOf('  const revenue = sales * safePrice;');
  const end=text.indexOf('  if (e.cash < 0)',begin);
  if(begin<0||end<=begin||end-begin>1000)throw Error('unexpected #26 settlement');
  // Only replace the monetary expressions, retaining the existing close,
  // credit, lifetime receipts, loss streak and exit rules.
  swap(text.slice(begin,end),[
    '  const r=stockQuote(e,output,sales);',
    '  const revenue=r.revenue/100, payroll=r.wage/100;',
    '  const {profit,taxes,interest,cash}=recordCosts(e,interestRateMonthly,taxRate);',
    '  e.cash=cash;',''].join('\n'));
  swap('  e.inventory = round(Math.max(0, e.inventory + output - sales) * 0.995); // modest storage loss',
       '  e.inventory=r.closing; r.cashBeforeExit=minor(e.cash);');
  swap('e.lastValueAdded = round(revenue - output * safePrice * clamp(e.unitCost, 0, 1.5));',
       'e.lastValueAdded=(r.grossOutput-r.material)/100;');
  for(const [k,v] of [['Revenue','revenue'],['Taxes','taxes'],['Payroll','payroll']])
    swap('round(e.lifetime'+k+' + '+v+')','(e.xl5.lifetime'+k+'=sumCents(e.xl5.lifetime'+k+',minor('+v+')))/100');
  swap('  return { output, sales, revenue, valueAdded: e.lastValueAdded,',
       '  recordClosure(e); updateBalanceSheet(e);\n  return { output, sales, revenue, valueAdded: e.lastValueAdded,');
  swap('function targetHiring(e, demand, price) {',
       'function targetHiring(e, demand, price) { if(e.xl5.work){e.employees=e.xl5.work.active;return;}');
  swap('const targetOutput = Math.min(e.capacity, demand / Math.max(price, 0.01));',
       'const targetOutput=orderPlan(e,demand);');
  swap('Math.ceil(targetOutput / Math.max(e.productivity, EPS))','Math.ceil(targetOutput / Math.max(e.productivity, EPS)-1e-8)');
  swap('e.employees = Math.max(0, e.employees + delta);',
       'e.employees = Math.min(e.xl5.seats,Math.max(0,e.employees+delta));');
  swap('const demandUnits = sectorDemand[industry.id] / Math.max(industry.priceIndex / 100, EPS);',
       'const demandUnits = sectorDemand[industry.id];');
  swap('const totalCapacity = sum(firms.map(e => e.capacity));',
       'const totalCapacity = sum(firms.map(e => e.xl5.weight));');
  text=replaceExact(text,'(e.capacity / Math.max(totalCapacity, EPS))','(e.xl5.weight / Math.max(totalCapacity, EPS))',2);
  swap('const result = closeEnterprise(e, periodKey, shareDemand,','const result = closeEnterprise(e, periodKey, shareDemand / e.price,');
  swap('sectorValue += result.revenue - result.output * e.price * e.unitCost;',
       'sectorValue += minor(result.valueAdded);');
  swap('industry.valueAdded = round(sectorValue);','industry.valueAdded=sectorValue/100;');
  swap('const gap = (industry.demand - Math.max(industry.supply, EPS)) / Math.max(industry.demand, EPS);',
       'const gap=sectorPressure(industry,firms);');
  swap('round(Math.max(policy.priceFloor, e.price * (industry.priceIndex / Math.max(industry.previousPriceIndex, EPS))))',
       'firmQuote(e.xl5.price,industry.priceIndex,policy.priceFloor)');
  swap('return nonNegative(realised + householdDemand * 0.55 + previous * 0.45);',
       'return Math.min(householdDemand,nonNegative(realised + householdDemand * 0.55 + previous * 0.45));');
  swap('const nominalGdp = sum(industries.map(i => i.valueAdded));','const nominalGdp=sum(industries.map(i=>minor(i.valueAdded)))/100;');
  swap('nominalGdp: round(nominalGdp), realGdp: round(realGdp),','nominalGdp, realGdp,');
  swap('const realGdp = nominalGdp / Math.max(EPS, cpi / 100);',
       'const realGdp=sum(Object.values(next.enterprises).map(e=>e.lastPeriodKey===next.periodKey?(e.xl5.receipt.baseOutput-e.xl5.receipt.baseInputs):0))/100;');
  swap('const inventoryValue = sum(industries.map(i => i.inventory * i.priceIndex));',
       'const inventoryValue = sum(active.map(e=>e.xl5.stockValue/100));');
  swap('const amount = nonNegative(enterprise.lastValueAdded);','const amount = enterprise.lastValueAdded;');
  writeFileSync(economy,text);
  text=readFileSync(national,'utf8');
  // Monthly gross wages already include attendance. The old housing bridge
  // multiplied them by another 200. Keep annualised credit inputs separate.
  text=replaceExact(text,'economy.households.avgWage * 200','economy.households.avgWage',3);
  swap('consumption: round(cityBefore.population * (economy.households.avgWage || 12) * 0.65)',
       'consumption: input.xl5HouseholdOrders');
  text="import {closeBuyers} from "+JSON.stringify(new URL('./orders.mjs',import.meta.url).href)+";\n"+text;
  swap('policy: input.economicPolicy }); state.economy = economy;',
       'policy: input.economicPolicy }); state.economy=closeBuyers(economy);');
  swap('const gdp = round((econ.consumption ?? 0) + investment + publicSpending + exports - imports);',
       'const gdp=econ.nominalGdp;');
  swap('consumption: econ.consumption ?? 0, investment, publicSpending, exports, imports,',
       'consumption: econ.consumption ?? 0, investment, inventoryChange:econ.inventoryChange??0, publicSpending:econ.governmentDemand??0, exports, imports,');
  swap('const wageBase = round((city?.employed ?? row.employed) * (econ.averageWage || 12));',
       'const wageBase = round(sum(Object.values(state.economy.enterprises).filter(e=>e.region===row.id&&e.lastPeriodKey===state.economy.periodKey).map(e=>e.xl5.receipt.wage/100)));');
  swap('filter(e => e.region === row.id).map(e => Math.max(0, e.lastProfit))',
       'filter(e => e.region === row.id && e.lastPeriodKey===state.economy.periodKey).map(e => Math.max(0, e.lastProfit))');
  writeFileSync(national,text);
  // Keep gross fixed formation nonnegative. Drawdown is a separate
  // *signed* change in finished goods and purchased material stocks.
  const stats=join(dir,'statistics.mjs');
  text=readFileSync(stats,'utf8');
  swap('const expected = parts[0] + parts[1] + parts[2] + parts[3] + parts[4] - (imports ?? 0);',
    'const expected=([parts[0],parts[1],parts[2],parts[3],parts[4],e.inventoryChange??0,-(imports??0)].reduce((n,v)=>n+Math.round(v*100),0))/100;');
  writeFileSync(stats,text);
}
