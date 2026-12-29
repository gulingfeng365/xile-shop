// CITY_NATIONAL=1 node corridors/national.mjs DOORS TWO_STOPS SCREEN TRIAL OUT
// A detached engineering proposal, never a publisher, trust root or API.
import assert from 'node:assert/strict';
import {mkdirSync,realpathSync} from 'node:fs';
import {dirname,join,resolve,sep} from 'node:path';
import {hash,put} from '../artifact.mjs';
import {retainedWorld} from '../settlement-audit.mjs';
import {retirementInventory} from '../official/journey-inventory.mjs';
import {corridorSource,reviewedScreen,checked,screenHash} from './evidence.mjs';
import {trialHash} from './proof.mjs';
import {sensitivity} from './frequency.mjs';
import {tariff} from './fare.mjs';
import {terrain} from './survey.mjs';
import {account,burden} from './accounting.mjs';
import {patchFrequencies} from './patch.mjs';
import {verifyBatches} from './run-audit.mjs';

export function outputDirectory(out){
  const parent=realpathSync(dirname(resolve(out))),tree=realpathSync(resolve(import.meta.dirname,'../../../..'));
  assert(parent!==tree&&!parent.startsWith(tree+sep),'write isolated comparisons outside this checkout');
  mkdirSync(out,{mode:0o700});mkdirSync(join(out,'amendments'),{mode:0o700});
}

export function lockConsolidation(trial,source,screen){
  assert.equal(hash(trial),trialHash);
  assert.deepEqual(trial.parent,source.pin);assert.deepEqual(trial.parent,screen.pin);
  assert.equal(trial.activation,false);assert.equal(trial.verified.pricing.higher,0);
  const {plan}=trial,locked=new Set(plan.route.members);
  assert.equal(hash(trial.trial),plan.digest);
  const gates=new Set(plan.geometry.links.flatMap(q=>[q.a,q.b]));
  for(const l of trial.trial.metro.lines)if(l.stations.some(s=>gates.has(s.id)))locked.add(l.id);
  return locked;
}
export function include(area,trial,ledger){
  if(area.shard.district!==trial.plan.route.district)return null;
  assert.equal(hash(area.shard),trial.parentDigest);
  for(const id of trial.plan.route.members)for(const {id:door} of area.users.get(id)){
    assert(!ledger.has(door));ledger.add(door);
  }
  return {plan:trial.plan,verified:trial.verified};
}
export function gate(pin,lines){
  const query=retirementInventory(pin,lines);
  return {status:'not-run',query};
}

export async function planNational(source,screen,trial,save,progress=()=>{}){
  const options=terrain(),world=retainedWorld(source.artifact),fares=await tariff();
  const locked=lockConsolidation(trial,source,screen),variants=sensitivity(screen,locked);
  const selected=Map.groupBy(variants.balanced.rows,r=>r.district);
  const old=account(),next=account(),ledger=new Set(),amendments=[];
  for(const ref of source.artifact.manifest.districts){
    const {id}=ref,area=source.district(id);
    old.district(area.shard);
    const consolidation=include(area,trial,ledger),choices=selected.get(id)??[];
    if(consolidation||choices.length){
      const ctx=options(id),base=consolidation?trial.trial:area.shard;
      const patch=patchFrequencies(area,base,ctx,choices);
      const {accepted,rejected,verified}=patch;
      const runs=verifyBatches(area,patch.next,accepted,world,ctx.water,fares,ledger);
      const affected=accepted.map(q=>q.line);
      for(const id of affected)assert(!locked.has(id));
      const forward=[...affected,...consolidation?.plan.route.members??[]];
      const rollback=consolidation?[...affected,consolidation.plan.route.id]:affected;
      const entry={district:id,parent:ref.digest,digest:hash(patch.next),
        forward:gate(area.pin,forward.map(k=>area.lines.get(k))),rollback,
        consolidation,accepted,rejected,verified,runs};
      if(entry.parent!==entry.digest)save(id,patch.next);
      amendments.push(entry);
      next.district(patch.next);
      progress({id,retimed:accepted.length,rejected:rejected.length,homes:ledger.size});
    }else next.district(area.shard);
    assert.equal(hash(area.shard),ref.digest,'changed pinned district '+id);
  }
  const before=old.totals(),after=next.totals(),impact=burden(amendments);
  assert.equal(before.lines,5500);assert.equal(before.two,4492);assert.equal(before.stations,13110);
  assert.equal(before.entrances,13889);assert.equal(before.interchanges,676);
  assert.deepEqual(next.gates,old.gates);
  assert.equal(impact.homes,ledger.size);
  assert.equal(impact.joined,1);
  assert.equal(impact.retimed+impact.rejected,variants.balanced.rows.length);
  assert.equal(after.interchanges,before.interchanges);
  assert.equal(after.lines,before.lines-1);assert.equal(after.two,before.two-2);
  assert.equal(after.stations,before.stations-1);
  assert(after.trains<before.trains&&after.vehicleKmH<before.vehicleKmH&&after.trackKm<before.trackKm);
  const sensitivityOnly=Object.fromEntries(Object.entries(variants).map(([key,{choice,stats}])=>[key,{choice,stats}]));
  return {mode:'national-service-comparison',activation:false,parent:source.pin,trialHash,screenHash,
    tariff:fares.digest,inventory:'not-run',before,after,impact,sensitivityOnly,amendments};
}
if(import.meta.main){
  const [doors,housing,screen,trial,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/national.mjs DOORS TWO_STOPS SCREEN TRIAL OUT');
  outputDirectory(out);
  let n=0;
  const report=await planNational(corridorSource(doors,housing),reviewedScreen(screen),checked(trial,trialHash),
    (id,data)=>put(join(out,'amendments',id+'.json'),data),q=>{if(++n%10===0)console.error(q)});
  const {digest}=put(join(out,'comparison.json'),report);
  const {amendments,...summary}=report;
  const districts=amendments.filter(r=>r.digest!==r.parent).length;
  put(join(out,'summary.json'),{...summary,districts,digest});
  console.log({digest,districts,before:report.before,after:report.after,impact:report.impact});
}
