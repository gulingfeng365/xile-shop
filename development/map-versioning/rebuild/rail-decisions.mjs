// Lock physically extended services and transfers before any withdrawal.
// A substituted service must not depend on a timetable that will be replaced.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash} from './artifact.mjs';
import {makePlan,collect} from './station-plan.mjs';
import {dependencies} from './station-policy.mjs';
import {parentPin} from './station-scan.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {hydrography} from './settlement-audit.mjs';
import {planRailLinks} from './rail-link.mjs';
import {transferTable} from './through-edit.mjs';
import {installCity} from './through-city.mjs';
import {rules} from './through-plan.mjs';

const read=file=>JSON.parse(readFileSync(file));
export function chooseRailPlan({survey,staging,through,urban,prices,active=[]}){
  assert.deepEqual(through.parent,parentPin);assert.deepEqual(urban.parent,parentPin);
  assert.deepEqual(through.rules,rules);
  const {artifact,boundaries}=surveyInput(),water=hydrography(),linkPins=new Set();
  const crossTown=urban.results.map(q=>q.spec),extensions=transferTable(through.rows);
  const changing=new Set(extensions.flatMap(q=>q.members));
  const links=[];
  for(const {id} of artifact.manifest.districts){
    const shard=read(join(staging,id+'.json')),city=crossTown.find(q=>q.district===id);
    if(city)installCity(shard,city);
    const planned=planRailLinks(shard,{boundary:boundaries.get(id),water});
    const kept=new Set(planned.links.flatMap(q=>[q.a,q.b]));
    for(const l of shard.metro.lines)if(l.stations.some(s=>kept.has(s.id)))linkPins.add(l.id);
    links.push(...planned.links);
  }
  for(const [line,options] of prices.options)prices.options.set(line,options.filter(option=>
    dependencies(option).every(id=>!changing.has(id))));
  const frozen=new Set([...active,...changing,...linkPins]);
  const {plan,counts,held}=makePlan(survey,prices,frozen);
  for(const d of plan.decisions)assert(!frozen.has(d.line));
  for(const id of active)assert(!changing.has(id));
  for(const id in held)if(held[id]==='in-progress'&&!active.includes(id))
    held[id]=changing.has(id)?'through-service':'interchange';
  const reasons={};
  for(const r of survey.lines){
    const reason=held[r.line]??r.reason;
    if(reason)reasons[reason]=(reasons[reason]??0)+1;
  }
  assert.equal(Object.values(reasons).reduce((n,v)=>n+v,0)+plan.decisions.length,survey.lines.length);
  return {plan:{...plan,extensionRules:rules,through:extensions,crossTown,
    demandHash:through.demandHash,linkDigest:hash(links)},held,counts:reasons};
}
if(import.meta.main){
  const [survey,staging,through,urban,dest,...files]=process.argv.slice(2);
  const active=process.env.FROZEN_LINES?read(process.env.FROZEN_LINES):[];
  const result=chooseRailPlan({survey:read(survey),staging,through:read(through),urban:read(urban),prices:collect(files),active});
  writeFileSync(dest,JSON.stringify(result)+'\n',{flag:'wx'});
  const {decisions,through:joined,crossTown}=result.plan;
  console.log({retired:decisions.length,through:joined.length,crossTown:crossTown.length,roads:decisions.filter(q=>q.roads).length,
    passages:decisions.filter(q=>q.plots).length,counts:result.counts});
}
