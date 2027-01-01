// CITY_NATIONAL=1 node station-plan.mjs scan.json decisions.json prices.jsonl ...
// Proposals may overlap, but a street, a lift or a train must be present
// exactly once in the final plan. Selection is deterministic.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {select,policy,rejection} from './station-policy.mjs';
import {parentPin} from './station-scan.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {applyLinks} from './station-options.mjs';
import {hydrography} from './settlement-audit.mjs';
import {hash} from './artifact.mjs';

export function collect(paths){
  const options=new Map(),attempted=new Map();
  for(const file of paths){
    for(const line of readFileSync(file,'utf8').split('\n').filter(Boolean)){
      const {results}=JSON.parse(line);
      for(const {line,option,reason} of results){
        if(!option.cost){attempted.set(line,reason);continue}
        if(!options.has(line))options.set(line,[]);
        const list=options.get(line);
        if(!list.some(o=>JSON.stringify(o)===JSON.stringify(option)))list.push(option);
      }
    }
  }
  return {options,attempted};
}
export function compact(option){
  const {service,plots,roads,overrides}=option;
  return {service,...(plots?{plots}:{}),...(roads?.length?{roads}:{}),...(overrides?{overrides}:{})};
}
export function makePlan(scan,prices,freeze=new Set()){
  const {options,attempted}=prices;
  assert.deepEqual(scan.pin,parentPin);
  const {artifact,original,constraints,boundaries}=surveyInput(),water=hydrography();
  const projects=new Map();
  function accept(row,option){
    if(!option.plots&&!option.roads?.length)return true;
    const id=row.district;
    const items=[...projects.get(id)??[],{row,option}];
    try{
      applyLinks(artifact.district(id),items,{original,constraints,boundary:boundaries.get(id),water});
    }catch(e){
      if(/invalid pedestrian clearance|duplicate passage shaft|conflicting lifts|unsafe replacement street/.test(e.message))return false;
      throw e;
    }
    projects.set(id,items);
    return true;
  }
  const rows=scan.lines.map(r=>freeze.has(r.line)?{...r,reason:'in-progress'}:r);
  const {selected,refused}=select(rows,options,{accept});
  for(const [id,reason] of attempted){
    if(refused.get(id)==='no-verified-substitute'&&reason)refused.set(id,reason);
  }
  const decisions=[],counts={},held={};
  for(const row of rows){
    const q=selected.get(row.line);
    if(!q){
      const reason=refused.get(row.line);assert(reason);
      counts[reason]=(counts[reason]??0)+1;
      if(!row.reason||reason==='in-progress')held[row.line]=reason;
      continue;
    }
    assert.equal(rejection(row,q.cost),null);
    decisions.push({district:row.district,line:row.line,...compact(q)});
  }
  return {plan:{parent:parentPin,policy,scanDigest:hash(scan),decisions},held,counts};
}
if(import.meta.main){
  const [file,dest,...prices]=process.argv.slice(2);
  const frozen=process.env.FROZEN_LINES?JSON.parse(readFileSync(process.env.FROZEN_LINES)):[];
  const scan=JSON.parse(readFileSync(file)),result=makePlan(scan,collect(prices),new Set(frozen));
  writeFileSync(dest,JSON.stringify(result)+'\n',{flag:'wx'});
  const decisions=result.plan.decisions;
  console.log({total:decisions.length,districts:new Set(decisions.map(r=>r.district)).size,
    passages:decisions.filter(r=>r.plots).length,streets:decisions.filter(r=>r.roads).length,
    reuse:decisions.filter(r=>r.service.line).length,counts:result.counts});
}
