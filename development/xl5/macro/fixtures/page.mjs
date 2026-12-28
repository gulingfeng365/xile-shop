// Test-only composition. The production interpreter, response headers and
// file tree stay unchanged. An integrator installs the named hooks in source.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import staff from '../evidence/bank-staff.json' with {type:'json'};
import network from '../evidence/bank-market.json' with {type:'json'};
import payroll from '../evidence/bank-payroll.json' with {type:'json'};
import funded from '../evidence/funded-quarter.json' with {type:'json'};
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

// CSV national series are already in major units. City and payroll evidence
// are in integer cents. Carry only the aggregates used by the isolated page.
export function comparisonFixture(){
  const series=rows('series'),cities=rows('cities'),pay=referenceTable(impact);
  const scenarios={};
  for(const key of ['baseline','demand','supply']){
    const points=series.filter(r=>r.series==='joint-'+key);
    if(points.length!==120)throw Error('incomplete series');
    scenarios[key]=points.map(r=>[r.period,...['real','employed','profit','priceIndex'].map(k=>number(r[k]))]);
  }
  const areas=pay.cities.map(({id,name,households})=>{
    const r=cities.find(q=>q.series==='joint-baseline'&&q.year==='2026'&&q.city===id);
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
  const familyCash=funded.runs.map(({policy,months})=>({
    policy,months:months.map(({homes,earnings,firms})=>{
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
      return {period:firms.period,gini:homes.income.gini,
        records:[show(homes.total),...areas.map(c=>show(homes.cities.find(row=>row.id===c.id)))]};
    })
  }));
  return {synthetic:true,scenarios,areas,banking,familyCash,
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
