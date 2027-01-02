// Offline-only CLI. Neither import nor site integration starts a simulation.
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {readFileSync,mkdirSync,writeFileSync,appendFileSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {pin,seed,withEngine} from './engine.mjs';
import {adaptEngine} from './overlay.mjs';
import {calibration,check} from './calibration.mjs';
import {annualPlan} from './pl-technology.mjs';
import {businessFunding,initialize,positions,prepareOrders,shocks} from './orders.mjs';
import {figures,keys,monthAccounts,yearAccounts} from './accounts.mjs';
import {indicators} from './indicators.mjs';
import {householdSamples,industrySamples} from './monthly.mjs';

const sha=text=>createHash('sha256').update(text).digest('hex');
export const digest=x=>sha(JSON.stringify(x));
const schema='xl5_macro_scenario_2';
const files=['engine','calibration','accounts','indicators','overlay','firm-inputs','orders','simulation','money','basket','monthly','burden','liquidity','work-bridge','pl-national','pl-technology'];

// The previously exported joint run remains an isolated historical control.
// Operating runs take hours and input shares from the same annual plan as
// the industry and bank experiments and issue no unverified family dividends.
export async function scenarioInputs(source,variant){
  if(variant!=='operating')return calibration(source,variant);
  const year=2025;
  const {p}=await annualPlan(source,year);
  return {...p,funding:'operating',referenceYear:year};
}
function rootOf(params,scenario){
  const implementation=files.map(f=>sha(readFileSync(new URL('./'+f+'.mjs',import.meta.url))));
  return digest({pin,seed,scenario,shock:shocks[scenario],implementation,params});
}
const fields=['period','layer','id','parent','name','days',...keys,'averagePeople','nominalPerPerson',
  'realPerPerson','wageShare','priceDeflator','coverage','reason'];
const rows=q=>q.leaves.concat(q.cities,q.states,q.country);
const csv=table=>rows(table).map(q=>{
  const v={...q,...figures(q)};
  return fields.map(key=>v[key]??'').join(',');
}).join('\n')+'\n';

export function scenarioSession({api,clock,initial},params,scenario,saved){
  check(Object.hasOwn(shocks,scenario),'unknown scenario');
  const operating=params.funding==='operating';
  check(params.funding===undefined||operating&&params.variant==='joint'&&params.referenceYear===2025,'scenario inputs');
  const root=rootOf(params,scenario),series=(params.funding??params.variant)+'-'+scenario;
  let current,previous=[],months=[],chain=root;
  if(saved){
    const {payload,checksum}=saved;
    check(payload?.root===root&&payload.schema===schema&&digest(payload)===checksum,'incompatible checkpoint');
    current=api.restoreNationalCheckpoint(payload.checkpoint);
    previous=structuredClone(payload.previous);
    months=structuredClone(payload.months);
    chain=payload.chain;
    check(current.economy.periodIndex===previous.length&&months.length===previous.length%12&&
      previous.at(-1)?.period===current.lastPeriodKey&&previous.at(-1).chain===chain&&
      positions(current.economy)===current.economy.xl5.openingNet,'checkpoint exposure');
  }else{
    current=initialize(initial(),params);
    if(operating)businessFunding(current.economy,params.funding);
  }
  if(operating)check(current.economy.xl5.funding==='staged'&&
    Number.isSafeInteger(current.economy.xl5.openingTaxBudget),'missing operating budgets');
  function save(){
    check(previous.length>0,'no closed periods');
    const checkpoint=api.createNationalCheckpoint(current);
    const payload={schema,root,chain,checkpoint,previous:structuredClone(previous),months:structuredClone(months)};
    return {payload,checksum:digest(payload)};
  }
  function advance(index=previous.length){
    check(index===previous.length,'unexpected cursor');
    // Only the scratch economy is mutated before entering the existing
    // national close. A failed close leaves the previous head reusable.
    const scratch={...current,economy:structuredClone(current.economy)};
    const options=prepareOrders(scratch.economy,shocks[scenario]);
    const {state,periods}=api.advanceNationalState(scratch,clock(index),options);
    check(periods.length===1&&state.lastPeriodKey===clock(index).periodKey&&
      state.revision===current.revision+1&&api.validateEconomy(state.economy).ok,'unverified monthly state');
    const accounts=monthAccounts(current,state,params,api);
    const stats=indicators(params,state,accounts,previous,series);
    const industries=industrySamples(state,accounts);
    const households=stats.prices?householdSamples(state,params,stats.prices.prices):[];
    const snapshot={...stats,sampleDigest:digest([industries,households]),source:periods[0].stateHash,accountDigest:digest(accounts),
      enterpriseDigest:digest(state.economy.enterprises)};
    if(operating){
      const f=stats.scenarioFlows;
      check(!f.householdSurplus&&f.disposable===f.wages-f.deductions+f.returns&&
        f.opening[0]+f.disposable-f.consumption===f.closing[0]&&
        positions(state.economy)===state.economy.xl5.openingNet,'operating funds');
      snapshot.cityDigest=digest(accounts.cities);
    }
    const next=digest([chain,snapshot]);
    const annual=months.length===11?yearAccounts([...months,accounts],api.APPROVED_TERRITORY_ROWS):null;
    const record={...snapshot,chain:next};
    months=annual?[]:[...months,accounts];
    previous.push(record);chain=next;current=state;
    return {record:structuredClone(record),accounts:structuredClone(accounts),annual,industries,households};
  }
  function retry(){
    check(previous.length>0,'no prior period');
    const result=api.advanceNationalState(current,clock(previous.length-1));
    check(result.replayed&&!result.periods.length&&result.state.revision===current.revision&&
      digest(result.state.economy)===digest(current.economy)&&result.state.receipts[current.lastPeriodKey].stateHash===previous.at(-1).source,
      'duplicate settlement');
    return true;
  }
  return {advance,retry,save,root,series,get index(){return previous.length},get chain(){return chain}};
}

async function run(){
  const [variant,scenario,arg,folder,input]=process.argv.slice(2);
  const target=Number(arg);
  check(Number.isInteger(target)&&target>0&&target<=120,'horizon 1..120');
  check(/^xl5_macro_[a-zA-Z0-9_-]{1,64}$/.test(folder),'temporary output name');
  const dir=join(tmpdir(),folder);
  mkdirSync(dir,{mode:0o700});
  const start=performance.now(),cpu=process.cpuUsage();
  const timing=()=>{
    const usage=process.cpuUsage(cpu);
    return {elapsedMs:Math.round(performance.now()-start),cpuMs:Math.round((usage.user+usage.system)/1000),
      peakRssKiB:process.resourceUsage().maxRSS};
  };
  const log=(name,line)=>appendFileSync(join(dir,name),line);
  for(const name of ['month.csv','year.csv'])log(name,fields.join(',')+'\n');
  let saved;
  if(input){
    check(/^xl5_macro_[a-zA-Z0-9_-]{1,64}$/.test(input),'temporary input name');
    const checkpoint=join(tmpdir(),input,'month6.json');
    check(!lstatSync(join(tmpdir(),input)).isSymbolicLink()&&lstatSync(checkpoint).isFile(),'checkpoint location');
    saved=JSON.parse(readFileSync(checkpoint,'utf8'));
  }
  await withEngine(async ctx=>{
    const params=await scenarioInputs(ctx.source,variant);
    const series=scenarioSession(ctx,params,scenario,saved);
    const first=series.index+1;
    check(first<=target,'invalid resume horizon');
    while(series.index<target){
      const {record,accounts,annual,industries,households}=series.advance();
      const i=series.index;
      log('periods.jsonl',JSON.stringify(record)+'\n');
      log('month.csv',csv(accounts));
      log('samples.jsonl',JSON.stringify([industries,households])+'\n');
      if(annual)log('year.csv',csv(annual));
      if(i===6)writeFileSync(join(dir,'month6.json'),JSON.stringify(series.save()));
      const tested=[1,6,12,60,120].includes(i)||i===target;
      if(tested)series.retry();
      const info={month:i,period:record.period,chain:series.chain,retry:tested,...timing()};
      log('performance.jsonl',JSON.stringify(info)+'\n');
      if(tested||i%12===0)console.log(JSON.stringify(info));
    }
    writeFileSync(join(dir,'complete.json'),JSON.stringify({schema,root:series.root,pin,seed,series:series.series,
      first,last:series.index,chain:series.chain,node:process.version,arch:process.arch,platform:process.platform,...timing()}));
  },adaptEngine);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await run();
