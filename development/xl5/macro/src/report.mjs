// Offline evidence builder. Output is a fresh private temporary directory
// even if the command is invoked in a production checkout.
import {gzipSync} from 'node:zlib';
import {lstatSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pin,seed,withEngine} from './engine.mjs';
import {adaptEngine} from './overlay.mjs';
import {verifyRun,readTemporary,nameOk} from './verify.mjs';
import {calibration,check} from './calibration.mjs';
import {legacy,candidate,difference} from './comparison.mjs';
import {shocks} from './orders.mjs';
import {figures} from './accounts.mjs';

const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const trials=[
  ['joint','baseline'],['joint','demand'],['joint','supply'],['joint','distress'],
  ['physical','baseline'],['physical','demand']
];
export function csv(rows){
  const fields=[...new Set(rows.flatMap(row=>Object.keys(row)))];
  const escape=v=>{
    if(v==null)return '';
    check(typeof v==='string'||typeof v==='boolean'||Number.isFinite(v),'unexpected export field');
    const text=String(v);
    check(!/^[=+@\t\r]/.test(text)&&(!text.startsWith('-')||/^-\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text)),
      'unsafe value');
    return /[\n\r",]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
  };
  return [fields.join(),...rows.map(q=>fields.map(k=>escape(q[k])).join())].join('\n')+'\n';
}
export function originalData(name){
  check(nameOk(name),'control input');
  const file=join(tmpdir(),name+'.json');
  check(lstatSync(file).isFile(),'regular control');
  return JSON.parse(readFileSync(file,'utf8'));
}
const tagged=(rows,series)=>rows.map(row=>({series,...row}));
export function archive(target){
  check(nameOk(target),'temporary report directory');
  const path=join(tmpdir(),target);
  mkdirSync(path,{mode:0o700});
  const files={};
  function emit(filename,source){
    check(/^[a-zA-Z0-9_-]+\.(csv\.gz|jsonl\.gz|json\.gz|json|md)$/.test(filename),'invalid report filename');
    const data=filename.endsWith('.gz')?gzipSync(source,{level:9}):Buffer.from(source);
    writeFileSync(join(path,filename),data,{mode:0o600,flag:'wx'});
    files[filename]={sha256:sha256(data),bytes:data.length};
  }
  return {files,emit};
}
export async function report({target,folders,control,resume}){
  const start=performance.now();
  check(nameOk(target)&&Array.isArray(folders)&&folders.length===trials.length&&control.length===2,'run names');
  const {files,emit}=archive(target);
  const controlRuns=control.map(originalData);
  check(controlRuns[0].scenario==='baseline'&&controlRuns[1].scenario==='demand','control order');
  const reports=controlRuns.flatMap(legacy),audits=[],industries=[],cities=[];
  emit('control.json.gz',JSON.stringify(controlRuns)+'\n');
  await withEngine(async ctx=>{
    const byKind={};
    for(const [k,[variant,scenario]] of trials.entries()){
      const folder=folders[k],n=scenario==='distress'?24:120;
      const params=byKind[variant]??=await calibration(ctx.source,variant);
      const run=verifyRun(ctx,params,folder,scenario,n);
      reports.push(candidate(run));audits.push(run.audit);
      const {series}=run.meta;
      industries.push(...tagged(run.industries,series));
      for(const yr of run.annual)for(const c of yr.cities){
        cities.push({series,year:c.period,city:c.id,name:c.name,state:c.parent,nominal:c.nominal,real:c.real,
          agriculture:c.agriculture,manufacturing:c.manufacturing,services:c.services,construction:c.construction,
          employed:c.employed,payroll:c.payroll,profit:c.profit,active:c.active,exits:c.exits,gap:c.gap,...figures(c)});
      }
      if(series==='joint-baseline'){
        audits.push(verifyRun(ctx,params,resume,scenario,n,run).audit);
        emit('households.csv.gz',csv(run.households));
        const month=readTemporary(folder,'month.csv'),year=readTemporary(folder,'year.csv');
        emit('decade-months.csv.gz',month);
        emit('decade-years.csv.gz',year);
      }
    }
  },adaptEngine);
  const gaps=reports.filter(r=>/^(joint|physical)-(demand|supply|distress)$/.test(r.series)).flatMap(r=>{
    const base=reports.find(x=>x.series===r.series.split('-')[0]+'-baseline');
    const delta=difference(base,r),first=shocks[r.series.split('-')[1]].start;
    check(delta.slice(0,first-1).every(q=>Number(q.real)===0&&Number(q.nominal)===0&&q.employed===0),
      'counterfactual differs before shock');
    return tagged(delta,r.series);
  });
  emit('shock-gaps.csv.gz',csv(gaps));
  emit('series.csv.gz',csv(reports.flatMap(r=>tagged(r.monthly,r.series))));
  emit('industries.csv.gz',csv(industries));
  emit('cities.csv.gz',csv(cities));
  const overview={schema:'xl5_macro_compare_1',kind:'isolated-scenario',pin,seed,first:'2026-01',shocks,
    units:{control:'legacy major, 6 decimals',adjusted:'federal major, 2 decimals',ratios:'fraction',prices:'indices, base 100',
      regional:'cent-v2',industry:'cent-v2 except physical units and ratios',households:'cent-v2 except counts and ratios'},
    results:reports.map(({series,digits,results})=>({series,digits,results})),
    controls:controlRuns.map(({scenario,performanceRows,demandTrace})=>({scenario,performanceRows,demandTrace})),
    audits,files};
  emit('comparison.json',JSON.stringify(overview,null,2)+'\n');
  return {target,files,elapsedMs:Math.round(performance.now()-start)};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [target,base,cut,resume,...folders]=process.argv.slice(2);
  console.log(JSON.stringify(await report({target,folders,resume,control:[base,cut]}),null,2));
}
