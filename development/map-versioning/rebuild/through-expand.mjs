// Second pass for pairs whose individual mileage would exclude them from
// the short-branch priority queue. Keep the first pass and all connecting
// stations fixed. Do not penalise a corridor solely for its total length.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact,hash} from './artifact.mjs';
import {hydrography} from './settlement-audit.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {planRailLinks} from './rail-link.mjs';
import {auditRailClearance} from './rail-link-check.mjs';
import {planRailYards} from './rail-yard.mjs';
import {designDistrict,rules,totalReports} from './through-plan.mjs';
import {dependencies} from './station-policy.mjs';
import {parentPin} from './station-scan.mjs';

const key=({a,b})=>JSON.stringify([a,b]);
export function expand(trial,first,demand){
  const review=trial.manifest.stationReview;
  assert.deepEqual(review.parent,parentPin);assert.deepEqual(review.extensionRules,rules);
  assert.deepEqual(first.rows.map(r=>({...r.route,id:r.id})),review.through);
  assert.deepEqual(demand.parent,parentPin);
  assert.equal(hash(demand),review.demandHash);assert.equal(first.demandHash,review.demandHash);
  const {boundaries}=surveyInput(),water=hydrography();
  const replacements=new Set(review.decisions.flatMap(dependencies));
  const rows=[],skipped=[],counts={};
  for(const {id} of trial.manifest.districts){
    const shard=trial.district(id),{lines}=shard.metro;
    const locked=new Set(lines.filter(l=>l.stations.length!==2||replacements.has(l.id)||
      l.stations.some(s=>s.transfers?.length)).map(l=>l.id));
    const ctx={water,boundary:boundaries.get(id),locked,includeLong:true};
    const {stats,routes}=designDistrict(shard,demand.districts[id],ctx);
    for(const [k,v] of Object.entries(stats))counts[k]=(counts[k]??0)+v;
    if(!routes.length)continue;
    const {links}=planRailLinks(shard,ctx);
    let revised=lines;
    for(const {line,report,route} of routes){
      const group=new Set(route.members);
      const next=revised.filter(l=>!group.has(l.id)).concat(line);
      const proposal={...shard,metro:{...shard.metro,lines:next}};
      const result=planRailLinks(proposal,ctx),seen=new Set(result.links.map(key));
      const lost=links.filter(t=>!seen.has(key(t)));
      if(lost.length){skipped.push({id:line.id,district:id,lost});continue}
      auditRailClearance(proposal,ctx,result.links);
      planRailYards(proposal,ctx);
      rows.push({route,report,id:line.id,lengthM:line.lengthM});
      revised=next;
    }
  }
  const combined=first.rows.concat(rows);
  return {...first,rows:combined,summary:totalReports(combined),
    secondPass:{pin:trial.pin,counts,skipped,summary:totalReports(rows)}};
}
if(import.meta.main){
  const [root,pin,file,loads,out]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p));
  const result=expand(readArtifact(root,read(pin)),read(file),read(loads));
  writeFileSync(out,JSON.stringify(result)+'\n',{flag:'wx'});
  console.log(JSON.stringify(result.secondPass));
}
