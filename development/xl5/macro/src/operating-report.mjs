// Read back only completed #26 scenarios. Cross-check production and
// funding with the independent industry experiment and replay before
// producing the four-level archive. All files are private scratch output.
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {archive,csv} from './report.mjs';
import {scenarioInputs} from './simulation.mjs';
import {verifyRun,readTemporary} from './verify.mjs';
import {pin,seed,withEngine} from './engine.mjs';
import {adaptEngine} from './overlay.mjs';
import {shocks} from './orders.mjs';
import {cityReport} from './city-table.mjs';
import {check,sectorKeys,sum} from './calibration.mjs';
import {candidate,difference} from './comparison.mjs';
import {figures} from './accounts.mjs';

const tagged=(rows,series)=>rows.map(q=>({series,...q}));
export function matchIndustry(run,doc){
  const {trial}=doc;
  check(doc.formal===false&&doc.seed===seed&&doc.pin===pin&&doc.unit==='cent-v2'&&doc.year===2025&&
    trial.policy==='operating'&&run.meta.series==='operating-'+trial.shock&&
    trial.months.length===run.records.length&&trial.months.length===run.annual.length*12,'industry run');
  for(const [i,q] of trial.months.entries()){
    const r=run.records[i],f=r.scenarioFlows;
    for(const k of ['period','cityDigest','nominal','real','people','employed','profit','payroll','active','exits'])
      check(q[k]===r[k],'industry close '+k);
    check(q.capital===f.investment&&q.paid===f.consumption&&q.stockChange===f.stockFinished+f.stockMaterials&&
      q.public===f.publicPurchases&&q.income===f.disposable&&q.gap===f.shortfall&&
      q.balances.length===4&&q.balances.every((v,j)=>v===f.closing[j]),'industry payments');
    for(const [j,k] of sectorKeys.entries()){
      const a=q.sectors[j],b=run.industries[i*4+j];
      check(a.id===k&&b.industry===k&&a.basic===b.basic&&a.real===b.real&&a.profit===b.profit&&
        a.wage===b.payroll&&a.output===b.output&&a.sales===b.sales,'sector result '+k);
    }
  }
  for(const [i,a] of trial.annual.entries()){
    const c=run.annual[i].country;
    check(c.period===a.year&&c.nominal===a.nominal&&c.real===a.real&&c.payroll===a.payroll&&
      c.employed===a.employed&&c.profit===a.profit&&c.active===a.active,'annual close');
  }
}
const industry=name=>JSON.parse(gunzipSync(readFileSync(
  new URL('../evidence/industry-'+name+'.json.gz',import.meta.url))));

export async function operatingReport(target,base,resume,demand,supply,distress){
  const {emit,files}=archive(target);
  const reports=[],audits=[],sectors=[],cities=[],gaps=[],periods=[];
  const paramsByTrial={baseline:base,demand,supply,distress};
  await withEngine(async ctx=>{
    const p=await scenarioInputs(ctx.source,'operating');
    for(const [scenario,dir] of Object.entries(paramsByTrial)){
      const n=scenario==='distress'?24:120;
      const run=verifyRun(ctx,p,dir,scenario,n);
      const {series}=run.meta;
      periods.push(readTemporary(dir,'periods.jsonl'));
      reports.push(candidate(run));audits.push(run.audit);
      sectors.push(...tagged(run.industries,series));
      for(const yr of run.annual)for(const q of yr.cities){
        cities.push({series,year:q.period,city:q.id,name:q.name,state:q.parent,nominal:q.nominal,real:q.real,
          ...Object.fromEntries(sectorKeys.map(k=>[k,q[k]])),employed:q.employed,payroll:q.payroll,profit:q.profit,
          active:q.active,exits:q.exits,gap:q.gap,...figures(q)});
      }
      if(scenario==='baseline'){
        matchIndustry(run,industry('operating-decade'));
        const recovery=verifyRun(ctx,p,resume,scenario,n,run);
        audits.push(recovery.audit);
        const years=readTemporary(dir,'year.csv');
        emit('decade-months.csv.gz',readTemporary(dir,'month.csv'));
        emit('decade-years.csv.gz',years);
        emit('GDP.md',cityReport(gzipSync(years),true)+'\n');
        emit('households.csv.gz',csv(run.households));
      }else{
        if(scenario==='distress')matchIndustry(run,industry('shock'));
        const delta=difference(reports[0],reports.at(-1)),start=shocks[scenario].start;
        check(delta.slice(0,start-1).every(q=>Number(q.real)===0&&Number(q.nominal)===0&&
          q.employed===0&&Number(q.profit)===0&&Number(q.consumption)===0),'diverged before shock');
        gaps.push(...tagged(delta,series));
      }
    }
  },adaptEngine);
  emit('periods.jsonl.gz',periods.join(''));
  emit('series.csv.gz',csv(reports.flatMap(q=>tagged(q.monthly,q.series))));
  emit('industries.csv.gz',csv(sectors));
  emit('cities.csv.gz',csv(cities));
  emit('shock-gaps.csv.gz',csv(gaps));
  check(cities.length===63*32&&sectors.length===4*384&&gaps.length===264&&
    sum(audits,a=>Number(a.comparedToContinuous))===1,'archive dimensions');
  const meta={schema:'xl5_macro_operating_1',formal:false,pin,seed,referenceYear:2025,first:'2026-01',
    basePeriod:'2026-01',shiftsPerJob:44,shocks,
    units:{series:'federal coins',difference:'federal coins',regional:'cent-v2',samples:'cent-v2',
      publicProductTaxes:'not modelled',prices:'sample indices, base 100',ratios:'fraction'},
    results:reports.map(({series,results})=>({series,results})),audits,files};
  emit('comparison.json',JSON.stringify(meta,null,2)+'\n');
  return {target,files};
}
if(import.meta.main)console.log(JSON.stringify(await operatingReport(...process.argv.slice(2)),null,2));
