// CITY_NATIONAL=1 node corridors/rural/build.mjs INPUT OUT 30 [excluded.json]
// Run with --check instead of creating OUT to compare a sealed directory.
// Inputs are public geometry digests. Supply only a list of withheld line
// IDs, never an actor, title holder, ticket or live trip record.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {encode,sha} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {ruralSource,odDigest} from '../rural-roads.mjs';
import {roadsDigest} from './survey.mjs';
import {berthDigest} from './links.mjs';
import {historyDigest} from './access.mjs';
import {sizing} from './schedule.mjs';
import {dispatchAll,plans} from './dispatch.mjs';
import {estimates} from './economy.mjs';
import {ruralPack} from './packing.mjs';

const inputs=JSON.parse(readFileSync(new URL('./evidence.json',import.meta.url)));
const files=['od','round','links','history','access'];
const compare=(a,b)=>a<b?-1:a>b?1:0;
export function reviewedData(input){
  const file=k=>join(input,k+'.json');
  const read=k=>checked(file(k),inputs[k]);
  assert.deepEqual(inputs.pin,approved);
  for(const k of files)assert(/^[a-f0-9]{64}$/.test(inputs[k]),'missing reviewed '+k);
  const source=ruralSource(file('od')),round=read('round'),links=read('links'),history=read('history'),access=read('access');
  assert.equal(odDigest,inputs.od);assert.equal(historyDigest,inputs.history);
  for(const report of [round,links,history,access]){
    assert.deepEqual(report.pin,approved);assert.equal(report.odDigest,odDigest);
  }
  assert.equal(round.roadsDigest,roadsDigest);assert.equal(links.roadsDigest,roadsDigest);
  assert.equal(links.berthDigest,berthDigest);assert.equal(access.historyDigest,historyDigest);
  assert.equal(round.rows.length,3526);assert.equal(access.rows.length,2961);
  return {source,round,links,history,access};
}
export async function candidate(data,minutes,exclude=[],progress=()=>{},{balance=false}={}){
  assert(sizing.casesMinutes.includes(minutes),'select 15, 30 or 45 minutes');
  const {source,round,links,history,access}=data;
  const known=new Set(source.rows.map(q=>q.line));
  assert(Array.isArray(exclude)&&exclude.every(id=>known.has(id))&&
    new Set(exclude).size===exclude.length,'supply unique original rural line IDs only');
  const held=new Set(exclude),onFoot=new Map(access.rows.map(q=>[q.line,q]));
  assert.equal(onFoot.size,access.rows.length);
  for(const r of source.rows)if(!r.protect.length){
    const test=onFoot.get(r.line);
    assert(test);
    if(test.reason)held.add(r.line);
    else assert.equal(test.samples.length,r.pairs[0].homes);
  }
  const choices=plans(source,round,links,minutes,held);
  progress({choices:choices.offers.length,retained:choices.retained.size});
  const result=await dispatchAll(choices,minutes,(groups,kept)=>progress({groups,kept}),{balance});
  const {groups,split,stats,failed}=result;
  const study=estimates(source.rows,result,history,access);
  assert(study.summary.maxHeadwayMs<=minutes*60_000);
  const independent={format:'world63-rural-survey-v1',pin:approved,mode:'survey-only',sizing,minutes,
    excluded:[...exclude].sort(compare),heldFoot:access.rows.filter(q=>q.reason).map(q=>q.line),
    stats,split,failed,...balance?{staggered:result.staggered}:{},...study};
  return {groups,report:independent};
}

export async function seal(output,records,{check=false}={}){
  const {groups,report}=records;
  assert(groups.length,'no verified vehicle group');
  if(!check){
    mkdirSync(output);mkdirSync(join(output,'links'));mkdirSync(join(output,'links','rural-map'));
  }
  const written=new Set();
  function write(key,bytes){
    assert(!written.has(key));written.add(key);
    const path=join(output,key);
    if(check)assert(readFileSync(path).equals(bytes),'different output '+key);
    else writeFileSync(path,bytes,{flag:'wx',mode:0o600});
  }
  function emit(key,data){
    const bytes=encode(data);write(key,bytes);
    return {key,digest:sha(bytes),bytes:bytes.length};
  }
  const bundle=await ruralPack(approved,groups,write);
  const {summary,overHour,excluded}=report;
  assert.equal(bundle.stats.conversions,summary.covered);
  assert.equal(bundle.stats.vehicles,summary.vehicleCount);
  const scan={...bundle,inputs,minutes:report.minutes,summary,study:emit('study.json',report),
    overHour:emit('over-hour.json',overHour),exclude:emit('exclude.json',excluded)};
  const receipt=emit('survey.json',scan);
  const found=readdirSync(output,{recursive:true,withFileTypes:true});
  assert(found.every(q=>q.isFile()||q.isDirectory()));
  assert.equal(found.filter(q=>q.isFile()).length,written.size);
  return {...scan,receipt};
}
if(import.meta.main){
  const args=process.argv.slice(2),mode=args.includes('--check'),balance=args.includes('--balance');
  const [input,out,minutes,held]=args.filter(s=>s!=='--check'&&s!=='--balance');
  assert(input&&out&&minutes,'supply INPUT OUT MINUTES [exclude.json] [--balance] [--check]');
  const exclude=held?JSON.parse(readFileSync(held)):[];
  let next=0;
  const data=reviewedData(input);
  const result=await candidate(data,+minutes,exclude,q=>{
    if(!q.groups||q.groups>=next){
      console.error(new Date().toISOString(),q);next=(q.groups??0)+250;
    }
  },{balance});
  const receipt=await seal(out,result,{check:mode});
  console.log(JSON.stringify(receipt));
}
