// Independent read-back of an isolated run. No trust in a CSV total,
// completion flag or month-6 resume marker on its own.
import {readFileSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {pin,seed,withEngine} from './engine.mjs';
import {adaptEngine} from './overlay.mjs';
import {check} from './calibration.mjs';
import {keys,rollup,yearAccounts,figures} from './accounts.mjs';
import {digest,scenarioInputs,scenarioSession} from './simulation.mjs';

export const nameOk=name=>typeof name==='string'&&/^xl5_macro_[a-zA-Z0-9_-]{1,64}$/.test(name);
export function readTemporary(folder,file){
  check(nameOk(folder)&&/^[a-z0-9_-]+\.(json|csv|jsonl)$/.test(file),'invalid trial path');
  const dir=join(tmpdir(),folder),path=join(dir,file);
  check(lstatSync(dir).isDirectory()&&lstatSync(path).isFile(),'trial must be local regular files');
  return readFileSync(path,'utf8');
}
const fields=['period','layer','id','parent','name','days',...keys,'averagePeople','nominalPerPerson',
  'realPerPerson','wageShare','priceDeflator','coverage','reason'];
const rows=q=>q.leaves.concat(q.cities,q.states,q.country);
const lines=text=>{
  check(text.endsWith('\n'),'incomplete trial');
  return text.slice(0,-1).split('\n');
};
const table=(text,n)=>{
  const [heading,...data]=lines(text);
  check(heading===fields.join()&&data.length===n*372,'regional table shape');
  return data;
};
function reconcile(data,expected){
  for(const [i,q] of rows(expected).entries()){
    const record={...q,...figures(q)};
    check(data[i]===fields.map(k=>record[k]??'').join(),'regional mismatch '+q.period+' '+q.id);
  }
}
export function reconstruct(data,registry,expectedDigest){
  const leaves=data.slice(0,296).map(line=>{
    const [period,layer,id,parent,name,days,...values]=line.split(',');
    const row={id,name,parent,layer,period,days:Number(days)};
    keys.forEach((k,i)=>row[k]=Number(values[i]));
    return row;
  });
  const group=rollup(leaves,registry);
  check(digest(group)===expectedDigest,'invalid source account digest');
  reconcile(data,group);
  return group;
}

export function verifyRun(ctx,params,folder,scenario,expected,original=null){
  const read=file=>readTemporary(folder,file);
  const meta=JSON.parse(read('complete.json')),first=original?7:1;
  const {root,series}=scenarioSession(ctx,params,scenario);
  check(meta.schema==='xl5_macro_scenario_2'&&meta.root===root&&meta.pin===pin&&meta.seed===seed&&
    meta.series===series&&meta.first===first&&meta.last===expected,'trial parameters changed');
  const n=expected-first+1;
  const month=table(read('month.csv'),n),year=table(read('year.csv'),Math.floor(expected/12));
  const sampleRows=lines(read('samples.jsonl')),entries=lines(read('periods.jsonl'));
  const times=lines(read('performance.jsonl')).map(s=>JSON.parse(s));
  check(entries.length===n&&sampleRows.length===n&&times.length===n,'incomplete periods');
  if(original){
    check(meta.root===original.meta.root&&meta.chain===original.meta.chain&&original.entries.length===expected,'resume inputs');
    for(const [part,start,full] of [[entries,6,original.entries],[month,6*372,original.month],
      [year,0,original.year],[sampleRows,6,original.sampleRows]]){
      check(part.length===full.length-start&&part.every((line,i)=>line===full[start+i]),'restart divergence');
    }
  }
  const registry=ctx.api.APPROVED_TERRITORY_ROWS;
  let chain=original?original.records[5].chain:root;
  const months=original?original.firstSix.slice():[],firstSix=[],records=[],annual=[],industries=[],households=[];
  const tested=times.filter(t=>t.retry).map(t=>t.month);
  for(const k of [1,6,12,60,120,expected])if(first<=k&&k<=expected)check(tested.includes(k),'missing replay');
  for(let i=0;i<n;i++){
    const j=first+i,period=ctx.clock(j-1).periodKey;
    const q=JSON.parse(entries[i]),{chain:receipt,...snapshot}=q;
    const samples=JSON.parse(sampleRows[i]);
    check(q.series===series&&q.period===period&&q.sampleDigest===digest(samples)&&
      receipt===digest([chain,snapshot])&&receipt===times[i].chain&&j===times[i].month&&
      times[i].period===period&&q.scenarioFlows.expenditure===q.nominal,'period chain '+period);
    const grouped=reconstruct(month.slice(i*372,(i+1)*372),registry,q.accountDigest);
    for(const field of ['employed','profit','payroll','nominal','real','exits','people'])
      check(grouped.country[field]===q[field],'summary '+field);
    if(params.funding)check(q.cityDigest===digest(grouped.cities),'city digest');
    if(j<=6)firstSix.push(grouped);
    months.push(grouped);
    if(j%12===0){
      const total=yearAccounts(months,registry);
      reconcile(year.slice(annual.length*372,(annual.length+1)*372),total);
      annual.push(total);
      months.length=0;
    }
    check(samples[0].length===4&&samples[0].every(r=>r.period===period),'industry samples');
    if(params.variant==='joint')check(new Set(samples[1].map(r=>r.city)).size===63,'city samples');
    industries.push(...samples[0]);households.push(...samples[1]);
    records.push(q);chain=receipt;
  }
  check(chain===meta.chain,'last receipt');
  return {meta,records,annual,firstSix,month,year,entries,sampleRows,industries,households,
    audit:{...meta,retries:times.filter(t=>t.retry),months:n,regionalMonths:month.length,
      regionalYears:year.length,industries:industries.length,households:households.length,
      comparedToContinuous:Boolean(original),mismatches:original?0:null}};
}

export async function audit(variant,scenario,length,folder,resume){
  return withEngine(async ctx=>{
    const params=await scenarioInputs(ctx.source,variant);
    const baseline=verifyRun(ctx,params,folder,scenario,length);
    return [baseline.audit,...(resume?[verifyRun(ctx,params,resume,scenario,length,baseline).audit]:[])];
  },adaptEngine);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [variant,scenario,length,folder,resume]=process.argv.slice(2);
  console.log(JSON.stringify(await audit(variant,scenario,Number(length),folder,resume),null,2));
}
