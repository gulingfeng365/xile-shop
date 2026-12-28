// Test-only composition. The production interpreter, response headers and
// file tree stay unchanged. An integrator installs the named hooks in source.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {isDeepStrictEqual} from 'node:util';
import {marketRent,payingRenters,read} from './tenure-report.mjs';
import payingEvidence from '../evidence/paid-rent.json' with {type:'json'};
import {validateRent} from '../src/quarter-housing.mjs';
import rentEvidence from '../evidence/tenure.json' with {type:'json'};
import bridge from '../evidence/capital-bridge.json' with {type:'json'};
import benchmark from '../evidence/pl-gap.json' with {type:'json'};
import uses from '../evidence/income-uses.json' with {type:'json'};
import staff from '../evidence/bank-staff.json' with {type:'json'};
import network from '../evidence/bank-market.json' with {type:'json'};
import payroll from '../evidence/bank-payroll.json' with {type:'json'};
import attendance from '../evidence/shift-quarter.json' with {type:'json'};
import {auditQuarter} from '../src/quarter-audit.mjs';
import posted from '../evidence/payroll-posted.json' with {type:'json'};
import impact from '../evidence/impact.json' with {type:'json'};
import {referenceTable} from '../src/pl-household.mjs';
import {mountMacro,macroStyles} from '../ui/panel.mjs';

function rows(file){
  const lines=gunzipSync(readFileSync(new URL('../evidence/'+file+'.csv.gz',import.meta.url)))
    .toString().trimEnd().split('\n');
  const header=lines.shift().split(',');
  return lines.map(line=>{
    const a=line.split(',');
    if(a.length!==header.length||line.includes('"'))throw Error('unsupported fixture format');
    return Object.fromEntries(header.map((k,i)=>[k,a[i]]));
  });
}
const number=s=>{
  if(!s||!Number.isFinite(Number(s)))throw Error('missing numeric evidence');
  return Number(s);
};

function accountsFixture(){
  const data=rows('operating/decade-years'),lookup=new Map();
  const periods=benchmark.estimates.operating.map(r=>r.year);
  const fields=['nominal','real','nominalPerPerson','realPerPerson','payroll','profit','employed','active',
    'exits','agriculture','manufacturing','services','construction','averagePeople','gap'];
  if(data.length!==3720||periods.length!==10||uses.formal!==false||bridge.formal!==false||benchmark.formal!==false)
    throw Error('unexpected source');
  for(const q of data){
    if(!lookup.has(q.id))lookup.set(q.id,[q.id,q.name,q.layer,q.parent,[]]);
    const [,name,layer,parent,history]=lookup.get(q.id);
    const values=fields.map(k=>number(q[k]));
    if(q.name!==name||q.layer!==layer||q.parent!==parent||q.period!==periods[history.length]||
       q.coverage!=='1'||values[0]!==values.slice(9,13).reduce((n,x)=>n+x,0))
      throw Error('unmatched annual row');
    history.push(values);
  }
  const byArea=[...lookup.values()];
  if(byArea.length!==372||byArea.some(r=>r[4].length!==10))throw Error('missing area');
  const country=lookup.get('YD')[4];
  for(const [i,year] of benchmark.estimates.operating.entries()){
    if(country[i][0]!==Math.round(year.basic*100)||Math.abs(country[i][2]/100-year.basicPerPerson)>.001)
      throw Error('different national statement');
  }
  const funding=bridge.scenarios.map(({policy,flows})=>[policy,flows.map(r=>{
    if(r.orders!==r.paid+r.unfilled||r.opening+r.credits!==r.closing+r.paid||
      r.credits!==r.fixed+r.interest+r.transferred)throw Error('unfunded sales');
    return [r.period,r.opening,r.orders,r.paid,r.unfilled,r.credits,r.closing,r.transferred,r.fixed,r.interest,r.held];
  })]);
  const p=benchmark.observed[benchmark.referenceYear];
  return {byArea,periods,funding,reference:[benchmark.referenceYear,p.basicPerPerson,p.gdpPerPerson,
    p.netTaxPerPerson,p.householdPerPerson,uses.year.purchasePerPerson,uses.model.capital.shares.profits]};
}

function rentFixture(areas,bank){
  const estimate=marketRent(),budget=read('housing-quarter');
  if(!isDeepStrictEqual(estimate,rentEvidence)||estimate.receipt!==bank.posts.at(-1).digest)
    throw Error('different bank and rent source');
  for(const [i,r] of budget.results.entries()){
    if(r.receipt!==bank.posts[i].digest)throw Error('different payroll period');
    validateRent(r,bank.runs[0].months[i].homes,budget.results[i-1]);
  }
  const end=budget.results.at(-1),last=estimate.series.at(-1),d=last.source;
  const excerpt=({people,renters,central,lower,upper,earlier,shortChildren})=>
    [people,renters,central,lower,upper,earlier,shortChildren];
  const full=r=>[r.homes,r.beforePayShort,r.afterPayShort,r.afterPayGap,r.noRentShort];
  const regular=payingRenters();
  if(!isDeepStrictEqual(regular,payingEvidence)||regular.receipt!==estimate.receipt)
    throw Error('different paid tenure evidence');
  const paidViews=regular.scenarios.map(({share,status})=>{
    const result=share===regular.share?regular:payingRenters({share});
    const view=r=>[r.paid,r.market,r.reduced,r.free,r.shortPeople,r.shortReduced,r.shortChildren];
    return {share,status,rows:[view(result.national),...areas.map(c=>view(result.cities.find(r=>r.id===c.id)))]};
  });
  return {share:regular.share,price:regular.priceFraction,goal:regular.reference,paidViews,
    year:last.year,pl:[d.tenure.OWN,d.tenure.RENT_FR,d.tenure.RENT_MKT,d.gini],
    gini:end.cumulativeIncome.gini,flat:last.models.national.central,
    regions:[[...excerpt(last.models.adjusted),...full(end.total)],
      ...areas.map(c=>[...excerpt(estimate.cities.find(r=>r.id===c.id)),...full(end.cities.find(r=>r.id===c.id))])]};
}

// CSV national series are already in major units. City and payroll evidence
// are in integer cents. Carry only the aggregates used by the isolated page.
export function comparisonFixture(){
  const series=rows('operating/series'),cities=rows('operating/cities'),pay=referenceTable(impact);
  const scenarios={};
  for(const key of ['baseline','demand','supply']){
    const points=series.filter(r=>r.series==='operating-'+key);
    if(points.length!==120)throw Error('incomplete series');
    scenarios[key]=points.map(r=>[r.period,...['real','employed','profit','priceIndex'].map(k=>number(r[k]))]);
  }
  const areas=pay.cities.map(({id,name,households})=>{
    const r=cities.find(q=>q.series==='operating-baseline'&&q.year==='2026'&&q.city===id);
    if(!r||r.name!==name||r.coverage!=='1')throw Error('unverified city');
    const incomes=Object.fromEntries(Object.entries(households).map(([k,q])=>[
      k,[q.net,q.rent,q.essentials,q.variants[0].remaining,q.variants.at(-1).remaining,q.children]
    ]));
    return {name,id,incomes,nominal:number(r.nominal),perCapita:number(r.realPerPerson),employed:number(r.employed)};
  });
  if(areas.length!==63||new Set(areas.map(c=>c.id)).size!==63)throw Error('missing city');
  if(payroll.formal!==false||network.formal!==false||posted.formal!==false||
    payroll.offices!==network.officeDigest||payroll.attendance!==posted.digest||
    payroll.total.gross!==posted.total.debited||payroll.total.net!==posted.total.net||
    payroll.total.charges!==posted.total.charges)throw Error('bank evidence mismatch');
  if(staff.formal!==false||staff.day!==30||staff.offices!==network.officeDigest||
    staff.comparison?.identical!==true||staff.comparison.source!==posted.reference)
    throw Error('unverified employment evidence');
  function match(rows,day){
    const map=new Map(day.map(r=>[r.id,r]));
    if(map.size!==day.length||day.length!==rows.length)throw Error('duplicate or missing coverage');
    return rows.map(r=>{
      const q=map.get(r.id);
      if(!q||q.appointed+q.cover!==q.worked+q.rest+q.absent)throw Error('bank office attendance');
      return [...view(r),q.offices,q.appointed,q.worked,q.rest,q.shifts,q.cover,q.idle,q.positions];
    });
  }
  const banks=network.banks.map(({id,name,tier,branches,source,serviceNames})=>[id,name,tier,branches,source,serviceNames??null]);
  const view=({id,workers,gross,charges,net})=>[id,workers,gross,charges,net];
  const banking={banks,regions:[['YD','全国',network.totals.reduce((s,r)=>s+r.branches,0),
    view({...payroll.total,id:'YD'}),match(payroll.banks,staff.banks)]]};
  for(const c of areas){
    const r=payroll.cities.find(r=>r.id===c.id);
    const b=network.cities.find(b=>b.id===c.id);
    if(!r||!b||r.workers<=0||r.gross!==r.charges+r.net||r.rows.length!==b.represented)
      throw Error('missing bank region');
    banking.regions.push([c.id,c.name,b.branches,view(r),match(r.rows,staff.cities.find(p=>p.id===c.id).rows)]);
  }
  const funded=JSON.parse(gunzipSync(readFileSync(new URL('../evidence/payroll-quarter.json.gz',import.meta.url))));
  auditQuarter(funded,attendance,posted);
  const familyCash=funded.runs.map(({policy,months})=>({
    policy,months:months.map(({homes,earnings,firms},index)=>{
      if(funded.formal!==false||funded.unit!=='cent-v2'||homes.cities.length!==63||
        firms.closing!==homes.total.closing||firms.payroll!==earnings.gross||
        homes.total.paid!==firms.paid||firms.income!==homes.total.income)
        throw Error('funded family source');
      const show=r=>{
        if(!r||r.opening+r.income!==r.paid+r.closing||r.paidBills+r.shortAmount!==r.bills)
          throw Error('inconsistent family totals');
        const {homes,people,income,paid,food,bills,opening,closing,shortHomes,shortFoodHomes,draws,emptyBeforePay}=r;
        return [homes,people,income,paid,food,bills,opening,closing,shortHomes,shortFoodHomes,draws,emptyBeforePay];
      };
      const p=funded.posts[index];
      const salary=r=>[r.adults,r.paid,r.debited,r.charges,r.net,r.transfers,r.purchases,r.off,r.offPaid,
        r.offEmpty,r.zero,r.belowOne,r.minClosing,r.shifts];
      return {period:firms.period,gini:homes.income.gini,
        payments:[salary(p.total),...areas.map(c=>salary(p.cities.find(row=>row.id===c.id)))],
        records:[show(homes.total),...areas.map(c=>show(homes.cities.find(row=>row.id===c.id)))]};
    })
  }));
  return {synthetic:true,scenarios,areas,banking,familyCash,accounts:accountsFixture(),rent:rentFixture(areas,funded),
    wages:[pay.minimum.gross,pay.minimum.net,pay.median.gross,pay.median.net]};
}

export function previewMarkup(html,{owner,enabled,scenario=null}={}){
  if(owner!==true||enabled!==true||!html.includes('data-section="economy"'))return html;
  const at="if(q.section==='population')population(r);else economy(r);";
  if(html.split(at).length!==2||html.split('</style>').length!==2)throw Error('statistics host changed');
  const data=JSON.stringify(scenario).replaceAll('<','\\u003c');
  const call='if(q.section==="population")population(r);else {economy(r);('+
    mountMacro.toString()+')(content,r.xl5_macro,'+data+');}';
  return html.replace('</style>',()=>macroStyles+'</style>').replace(at,()=>call);
}
