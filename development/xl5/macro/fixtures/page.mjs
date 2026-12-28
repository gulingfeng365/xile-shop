// Test-only composition. The production interpreter, response headers and
// file tree stay unchanged. An integrator installs the named hooks in source.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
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
  return {synthetic:true,scenarios,areas,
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
