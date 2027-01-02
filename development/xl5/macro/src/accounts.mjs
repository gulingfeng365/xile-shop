// Production-side accounts for the existing 296 district register.
// Currency fields are integers in hundredths of a federal coin.
// Never add physical quantities across unrelated output units.
import {wageCost} from './work-bridge.mjs';
import {check,sum,sectorKeys} from './calibration.mjs';
import {minor} from './firm-inputs.mjs';
import {add,requireInt} from './money.mjs';
export const valueFields=['gross','inputs','basic','baseGross','baseInputs','real','tax','subsidy','nominal',
  'sales','payroll','corporateTax','interest','fixed','profit','gap','drawn','sent','received',
  'hires','losses','exits','settledFirms','wageShifts','liquidated','agriculture','manufacturing','services','construction'];
export const starts=['openingPeople','openingEmployed','openingStock','openingActive'];
export const ends=['people','employed','stock','active','cash','debt','equity','firms','silent','districts'];
export const keys=[...starts,...ends,...valueFields,'personDays2'];
const setZero=()=>Object.fromEntries(keys.map(k=>[k,0]));
function validate(row){
  for(const k of keys)requireInt(row[k],['equity','profit','basic','nominal','real',...sectorKeys].includes(k)?Number.MIN_SAFE_INTEGER:0);
  check(row.basic===row.gross-row.inputs&&row.nominal===row.basic+row.tax-row.subsidy&&
    row.real===row.baseGross-row.baseInputs&&row.basic===sum(sectorKeys,k=>row[k]),'industry or output identity');
  check(row.employed===row.openingEmployed+row.hires-row.losses,'employment movement');
  check(row.active===row.openingActive-row.exits&&row.active<=row.firms,'firm movement');
  check(row.personDays2>0&&row.days>0,'population exposure');
  return row;
}
// A missing report is not zero output. A previously closed firm produces
// zero only when its prior and closing register entries both prove exit.
export function verifyFirm(before,e,period){
  check(before&&e&&before.id===e.id&&before.region===e.region&&before.industry===e.industry,'firm lineage');
  check(minor(e.assets)===minor(e.debt)+minor(e.equity)&&minor(e.liabilities)===minor(e.debt),'balance sheet');
  if(before.status==='bankrupt'){
    check(e.status==='bankrupt'&&!e.employees&&!e.inventory&&!e.cash&&e.debt===before.debt&&
      e.lastPeriodKey===before.lastPeriodKey&&e.lastPeriodKey!==period,'closed firm changed');
    return null;
  }
  const z=e.xl5,r=z.receipt;
  check(before.status==='active'&&e.lastPeriodKey===period&&r,'missing settlement');
  check(r.opening===before.inventory&&r.openingValue===before.xl5.stockValue&&
    r.closing===e.inventory+r.estateStock&&r.opening+r.output===r.sales+r.loss+r.closing,'physical stock');
  check(r.output>=0&&r.output<=r.limit&&r.limit<=e.capacity&&r.limit<=r.workers*e.productivity&&
    r.workers<=z.seats&&r.workers>=0&&r.sales>=0,'capacity');
  check(r.price===minor(before.price)&&r.revenue===r.sales*r.price&&r.grossOutput===r.output*r.price&&
    r.material===r.output*r.unitInput&&r.grossOutput===r.revenue+(r.closing-r.opening+r.loss)*r.price&&
    minor(e.lastValueAdded)===r.grossOutput-r.material,'output versus current inventory');
  check(z.lifetimeRevenue===minor(e.lifetimeRevenue)&&z.lifetimePayroll===minor(e.lifetimePayroll)&&
    z.lifetimeTaxes===minor(e.lifetimeTaxes),'cumulative projection');
  check(r.wage===wageCost(z,r.workers)&&minor(e.lifetimePayroll)-minor(before.lifetimePayroll)===r.wage&&
    minor(e.lifetimeTaxes)-minor(before.lifetimeTaxes)===r.tax&&minor(e.lifetimeRevenue)-minor(before.lifetimeRevenue)===r.revenue,'payroll or tax accrual');
  check(r.profit===r.revenue-r.material-r.fixed-r.interest-r.wage-r.tax+r.closingValue-r.openingValue&&
    minor(e.lastProfit)===r.profit&&minor(e.debt)-minor(before.debt)===r.shortfall,'income or loss');
  check(r.collected?.length===4&&r.collected.every(v=>Number.isSafeInteger(v)&&v>=0)&&
    add(...r.collected)===r.revenue&&r.cashDue===r.material+r.wage+r.fixed+r.interest+r.tax&&
    r.wageTimingGap===Math.max(0,r.wage-minor(before.cash))&&
    r.costTimingGap===Math.max(0,r.cashDue-minor(before.cash))&&
    r.shortfall===Math.max(0,r.cashDue-minor(before.cash)-r.revenue)&&
    (!r.distribution||(!r.shortfall&&!r.failed&&r.distribution<=r.profit&&
      minor(e.cash)>=Math.max(z.reserve,r.cashDue))),'cash source and retained bills');
  check(minor(before.cash)+r.revenue+r.shortfall===minor(e.cash)+r.material+r.wage+r.fixed+r.interest+
    r.tax+r.distribution+r.estateCash,'firm cash');
  check(minor(e.assets)===minor(e.fixedAssets)+minor(e.cash)+z.stockValue&&
    (r.failed?e.status==='bankrupt'&&!e.employees&&!e.inventory&&!z.stockValue:
      e.status==='active'&&e.employees===r.workers&&z.stockValue===r.closingValue),'firm exit');
  return r;
}

function record(row,a,b,period){
  const r=verifyFirm(a,b,period);
  row.firms++;
  row.openingEmployed+=a.employees;row.employed+=b.employees;
  row.hires+=Math.max(0,b.employees-a.employees);
  row.losses+=Math.max(0,a.employees-b.employees);
  row.openingActive+=Number(a.status==='active');row.active+=Number(b.status==='active');
  row.cash+=minor(b.cash);row.debt+=minor(b.debt);row.equity+=minor(b.equity);
  row.openingStock+=a.xl5.stockValue;row.stock+=b.xl5.stockValue;
  if(!r)return;
  row.settledFirms++;
  row.gross+=r.grossOutput;row.inputs+=r.material;row.baseGross+=r.baseOutput;row.baseInputs+=r.baseInputs;
  row[b.industry]+=r.grossOutput-r.material;
  row.sales+=r.revenue;row.payroll+=r.wage;row.wageShifts+=b.xl5.work?.shifts??r.workers*44;
  row.profit+=r.profit;row.interest+=r.interest;row.corporateTax+=r.tax;row.fixed+=r.fixed;
  row.gap+=r.shortfall;row.drawn+=r.distribution;row.liquidated+=r.estateCash;
  row.exits+=Number(r.failed);
}
function aggregate(rows,layer,registry,children){
  const out=[];
  for(const node of registry.filter(q=>q.tier===layer)){
    const part=rows.filter(r=>r.parent===node.id);
    check(part.length>0&&part.length===children.get(node.id),'missing '+layer+' children');
    const q={id:node.id,parent:node.parentId,name:node.name,layer,period:part[0].period,days:part[0].days};
    for(const k of keys)q[k]=sum(part,r=>r[k]);
    out.push(validate(q));
  }
  check(sum(out,q=>q.districts)===296,'aggregation scope');
  return out;
}
export function rollup(leaves,registry){
  const known=new Map(registry.map(q=>[q.id,q]));
  const children=new Map();
  for(const q of registry)children.set(q.parentId,(children.get(q.parentId)??0)+1);
  check(registry.length===372&&known.size===372&&leaves.length===296&&new Set(leaves.map(q=>q.id)).size===296,'leaf census');
  for(const row of leaves){
    const match=known.get(row.id);
    check(row.period===leaves[0].period&&row.days===leaves[0].days&&row.districts===1&&row.layer==='district'&&
      match?.tier==='district'&&row.parent===match.parentId&&row.name===match.name,'different geography or period');
    validate(row);
  }
  const cities=aggregate(leaves,'city',registry,children),states=aggregate(cities,'state',registry,children);
  const [country]=aggregate(states,'federal',registry,children);
  check(cities.length===63&&states.length===12&&country?.districts===296&&country.sent===country.received,'territorial coverage');
  return {leaves,cities,states,country};
}

export function monthAccounts(previous,state,params,api){
  const period=state.lastPeriodKey;
  const days=new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5)),0)).getUTCDate();
  const pop=s=>new Map(s.population.regions.map(r=>[r.id,r.population]));
  const start=pop(previous),end=pop(state);
  const firms=state.economy.enterprises,prior=previous.economy.enterprises;
  check(Object.keys(firms).length===1184&&Object.keys(prior).length===1184,'firm scope');
  const leaves=params.districts.map(d=>{
    const r={id:d.id,name:d.name,parent:d.city,layer:'district',period,days,...setZero(),districts:1,
      openingPeople:start.get(d.id),people:end.get(d.id)};
    r.personDays2=(r.openingPeople+r.people)*days;
    for(const industry of sectorKeys){
      const id=d.id+'-'+industry;
      check(firms[id]?.region===d.id&&firms[id].industry===industry,'firm placement');
      record(r,prior[id],firms[id],period);
    }
    r.silent=Number(!r.openingActive);
    r.basic=r.gross-r.inputs;r.nominal=r.basic+r.tax-r.subsidy;r.real=r.baseGross-r.baseInputs;
    return r;
  });
  const result=rollup(leaves,api.APPROVED_TERRITORY_ROWS);
  const {country:n}=result,f=state.economy.xl5.flows;
  check(n.people===state.latest.population.total&&n.nominal===f.expenditure&&n.nominal===f.valueAdded&&
    n.real===f.real&&n.profit===f.profits&&n.payroll===f.wages&&n.corporateTax===f.taxes&&
    n.sales===f.sales&&n.exits===f.exits&&n.gap===f.shortfall&&n.employed===state.economy.indicators.employment,'national reconciliation');
  return result;
}

// Add flows. Carry openings from January and closings from December.
// Per-capita denominators use the monthly mean weighted by calendar days.
export function yearAccounts(months,registry){
  check(months.length===12,'partial year');
  const year=months[0].country.period.slice(0,4);
  const out=months[0].leaves.map((first,k)=>{
    const r={...first,period:year,days:0,personDays2:0};
    for(const field of valueFields)r[field]=0;
    for(const [i,m] of months.entries()){
      const q=m.leaves[k];
      check(q.id===r.id&&q.period===year+'-'+String(i+1).padStart(2,'0'),'month gap or revision');
      if(i){
        const prev=months[i-1].leaves[k];
        check(q.openingPeople===prev.people&&q.openingEmployed===prev.employed&&
          q.openingStock===prev.stock&&q.openingActive===prev.active,'stock discontinuity');
      }
      for(const field of valueFields)r[field]=add(r[field],q[field]);
      for(const field of ends)r[field]=q[field];
      r.days+=q.days;r.personDays2+=q.personDays2;
    }
    return r;
  });
  return rollup(out,registry);
}

export function figures(q){
  const people=q.personDays2/(2*q.days);
  return {averagePeople:people,nominalPerPerson:q.nominal/people,realPerPerson:q.real/people,
    wageShare:q.basic>0?q.payroll/q.basic:null,priceDeflator:q.real>0?100*q.nominal/q.real:null,
    coverage:1,reason:q.silent===q.districts&&!q.settledFirms?'all-bankrupt-before-period':
      q.silent?'partly-inactive':q.gross?'producing':'settled-idle'};
}
