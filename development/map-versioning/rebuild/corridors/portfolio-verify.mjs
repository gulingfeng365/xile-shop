// Re-open every national district. Rebuild all three geometry proposals
// and the final operating priorities from the pinned public inputs.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readdirSync,readFileSync} from 'node:fs';
import {hash} from '../artifact.mjs';
import {retainedWorld} from '../settlement-audit.mjs';
import {verifyYardGeometry} from '../rail-yard-audit.mjs';
import {approved,checked,screenHash} from './evidence.mjs';
import {trialHash} from './proof.mjs';
import {choiceHashes} from './choice-proof.mjs';
import {account} from './accounting.mjs';
import {gate} from './national.mjs';
import {rebuild} from './mixed-audit.mjs';
import {replayTrial} from './trial.mjs';
import {terrain} from './survey.mjs';
import {tariff} from './fare.mjs';
import {patchFrequencies} from './patch.mjs';
import {inputs,reservation} from './portfolio.mjs';
import {checkNetwork,effectsOfPortfolio} from './portfolio-score.mjs';

export const portfolioDigest='175687056baeb4aead785c5f650c06b53fb70ebf3fd4169a9d4e16fdb52906ff';
export async function verifyPortfolio(data,out){
  const comparison=checked(join(out,'comparison.json'),portfolioDigest);
  const {amendments,cities,...brief}=comparison;
  const {source,screen,trial,mixed,audit}=data;
  const {districts,planning}=reservation(source,screen,trial,mixed,audit);
  const expected={...brief,cities:cities.length,districts:amendments.length,digest:portfolioDigest};
  assert.deepEqual(JSON.parse(readFileSync(join(out,'summary.json'))),expected);
  assert.deepEqual(comparison.parent,approved);
  assert.deepEqual(comparison.choiceHashes,choiceHashes);
  assert.equal(comparison.screenHash,screenHash);assert.equal(comparison.trialHash,trialHash);
  assert(comparison.activation===false&&comparison.inventory==='not-run');
  assert.deepEqual(comparison.blocked,planning.blocked);
  assert.deepEqual(comparison.variants,planning.variants);
  assert.deepEqual(cities,planning.selected.cities);
  const choices=Map.groupBy(planning.selected.rows,q=>q.district);
  const rows=new Map(amendments.map(q=>[q.district,q])),dir=join(out,'amendments');
  assert.equal(rows.size,amendments.length);
  assert.deepEqual(readdirSync(dir).sort(),[...rows.keys()].map(id=>id+'.json').sort());
  const old=account(),fresh=account(),fares=await tariff(),world=retainedWorld(source.artifact),surface=terrain();
  assert.equal(fares.digest,comparison.tariff);
  const counted=new Set();
  for(const ref of source.artifact.manifest.districts){
    const {id}=ref,area=source.district(id),prior=area.shard,row=rows.get(id);
    old.district(prior);
    if(!row){
      assert(!districts.has(id)&&!choices.has(id)&&id!==trial.plan.route.district);
      fresh.district(prior);continue;
    }
    const ctx=surface(id),next=checked(join(dir,id+'.json'),row.digest);
    assert.equal(row.parent,ref.digest);assert.equal(hash(prior),row.parent);
    const original=choices.get(id)??[],oldIds=original.map(q=>q.line),newIds=oldIds.slice();
    assert.deepEqual(row.accepted,original);
    const match=districts.get(id);
    let base=prior;
    if(id===trial.plan.route.district){
      assert.deepEqual(row.consolidation,{plan:trial.plan,verified:trial.verified});
      base=trial.trial;oldIds.push(...trial.plan.route.members);newIds.push(trial.plan.route.id);
      const line=next.metro.lines.find(q=>q.id===trial.plan.route.id);
      const plan={...trial.plan,digest:hash(next)};
      assert.deepEqual(replayTrial(area,{line,trial:next,plan},world,ctx,fares),trial.verified);
    }else assert.equal(row.consolidation,null);
    if(match){
      base=rebuild(area,screen,match.request,match.offer,world,ctx,fares);
      const p=match.proposal;
      assert.equal(row.pair.line,p.line);assert.deepEqual(row.pair.members,p.members);
      assert.deepEqual(row.pair.audit.measurements,match.expected.audit.measurements);
      oldIds.push(...p.members);newIds.push(p.line);
    }else assert.equal(row.pair,null);
    const patch=patchFrequencies(area,base,ctx,original);
    assert.deepEqual(patch.rejected,[]);
    assert.deepEqual(next,patch.next);assert.deepEqual(row.verified,patch.verified);
    assert.deepEqual(row.rollback,newIds);
    assert.deepEqual(row.forward,gate(approved,oldIds.map(key=>area.lines.get(key))));
    if(match||row.consolidation||original.some(q=>q.from!==q.to))verifyYardGeometry(next,ctx);
    for(const service of oldIds)for(const home of area.users.get(service)){
      assert(!counted.has(home.id));counted.add(home.id);
    }
    fresh.district(next);
  }
  assert.equal(counted.size,comparison.impact.homes);
  assert.deepEqual(old.totals(),comparison.before);assert.deepEqual(fresh.totals(),comparison.after);
  assert.deepEqual(old.gates,fresh.gates);
  const impact=effectsOfPortfolio(screen,amendments);
  assert.deepEqual(impact,comparison.impact);
  checkNetwork(comparison.before,comparison.after,districts.size,impact.intervals);
  return expected;
}
if(import.meta.main){
  const args=process.argv.slice(2),root=args[6];
  assert(root,'CITY_NATIONAL=1 node corridors/portfolio-verify.mjs DOORS TWO_STOPS SCREEN TRIAL MIXED AUDIT ROOT');
  const r=await verifyPortfolio(inputs(args),root);
  console.log({digest:r.digest,cities:r.cities,districts:r.districts,units:r.impact.units,trips:r.impact.hostTrips});
}
