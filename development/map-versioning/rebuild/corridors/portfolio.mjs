// Detached, non-publishing assembly. Verify the FINAL composed network at
// the old doors. Supply and delay can change at most once for each line.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {hash,put} from '../artifact.mjs';
import {retainedWorld} from '../settlement-audit.mjs';
import {corridorSource,reviewedScreen,screenHash,checked} from './evidence.mjs';
import {trialHash} from './proof.mjs';
import {timetableChoices,study,choiceHashes} from './choice-proof.mjs';
import {account} from './accounting.mjs';
import {include,lockConsolidation,outputDirectory,gate} from './national.mjs';
import {effects} from './intervals.mjs';
import {preservingBudget} from './interval-check.mjs';
import {terrain} from './survey.mjs';
import {tariff} from './fare.mjs';
import {projections} from './ridership.mjs';
import {rebuild,auditBoth} from './mixed-audit.mjs';
import {verifyBatches} from './run-audit.mjs';
import {patchFrequencies} from './patch.mjs';
import {checkNetwork,checkedCitySavings,effectsOfPortfolio} from './portfolio-score.mjs';

export function reservation(source,screen,trial,mixed,audit){
  const locked=lockConsolidation(trial,source,screen);
  const {proposals}=timetableChoices(mixed,audit);
  const districts=new Map();
  for(const proposal of proposals){
    const {district,line,members}=proposal;
    assert(!districts.has(district)&&district!==trial.plan.route.district);
    for(const id of members){assert(!locked.has(id));locked.add(id)}
    const request=mixed.rows.find(r=>r.results.some(q=>q.details?.line===line));
    const offer=request.results.find(q=>q.details?.line===line);
    districts.set(district,{request,offer,proposal,expected:audit.rows.find(q=>q.line===line)});
  }
  const planning=preservingBudget(source,screen,locked);
  checkedCitySavings(planning.selected);
  return {districts,planning,locked};
}
export async function assemble(data,save,progress=()=>{}){
  const {source,screen,trial,mixed,audit}=data;
  const {districts,planning,locked}=reservation(source,screen,trial,mixed,audit);
  const selected=Map.groupBy(planning.selected.rows,r=>r.district);
  const options=terrain(),world=retainedWorld(source.artifact),fares=await tariff(),project=await projections(source);
  const old=account(),next=account(),ledger=new Set(),amendments=[];
  for(const ref of source.artifact.manifest.districts){
    const {id}=ref,area=source.district(id);
    old.district(area.shard);
    const consolidation=include(area,trial,ledger),choices=selected.get(id)??[],match=districts.get(id);
    if(!consolidation&&!choices.length&&!match){next.district(area.shard);continue}
    const ctx=options(id);
    let base=consolidation?trial.trial:area.shard,pair=null;
    if(match)base=rebuild(area,screen,match.request,match.offer,world,ctx,fares);
    const patch=patchFrequencies(area,base,ctx,choices);
    assert.deepEqual(patch.rejected,[],'review the city budget after any geometry rejection');
    const {accepted,verified}=patch;
    const forward=accepted.map(q=>q.line),rollback=forward.slice();
    for(const k of forward)assert(!locked.has(k));
    if(match){
      const {proposal:p,offer,expected}=match;
      const replay=auditBoth(area,patch.next,offer,screen,world,ctx,fares,project);
      assert.deepEqual(replay.measurements,expected.audit.measurements);
      assert.equal(replay.timing,expected.audit.timing);
      for(const k of p.members)for(const {id:door} of area.users.get(k)){
        assert(!ledger.has(door));ledger.add(door);
      }
      forward.push(...p.members);rollback.push(p.line);
      pair={line:p.line,summary:offer.summary,audit:replay,category:p.category,members:p.members,
        mapping:offer.details.mapping,deep:offer.details.deep};
    }
    if(consolidation){
      forward.push(...consolidation.plan.route.members);
      rollback.push(consolidation.plan.route.id);
    }
    const runs=verifyBatches(area,patch.next,accepted,world,ctx.water,fares,ledger);
    const entry={district:id,parent:ref.digest,digest:hash(patch.next),
      forward:gate(area.pin,forward.map(k=>area.lines.get(k))),rollback,
      consolidation,pair,accepted,verified,runs};
    assert.notEqual(entry.digest,entry.parent);
    assert.equal(hash(area.shard),ref.digest,'mutated prior '+id);
    save(id,patch.next);amendments.push(entry);
    next.district(patch.next);
    progress({id,changed:amendments.length,homes:ledger.size});
  }
  const before=old.totals(),after=next.totals(),impact=effectsOfPortfolio(screen,amendments);
  assert.deepEqual(next.gates,old.gates);
  assert.equal(impact.homes,ledger.size);
  assert.deepEqual(impact.intervals,effects(planning.selected.rows));
  checkNetwork(before,after,districts.size,impact.intervals);
  const {selected:{cities,reinvest},variants,limits,blocked}=planning;
  return {mode:'detached-local-time-and-mileage-comparison',activation:false,parent:source.pin,
    screenHash,trialHash,choiceHashes,tariff:fares.digest,inventory:'not-run',before,after,impact,
    limits,reinvest,variants,blocked,cities,amendments};
}
export function inputs([doors,housing,screen,trial,mixed,audit]){
  return {source:corridorSource(doors,housing),screen:reviewedScreen(screen),trial:checked(trial,trialHash),
    mixed:study('mixed',mixed),audit:study('audited',audit)};
}
if(import.meta.main){
  const args=process.argv.slice(2),out=args[6];
  assert(out,'CITY_NATIONAL=1 node corridors/portfolio.mjs DOORS TWO_STOPS SCREEN TRIAL MIXED AUDIT OUT');
  const data=inputs(args);
  outputDirectory(out);
  const report=await assemble(data,(id,q)=>put(join(out,'amendments',id+'.json'),q),q=>{
    if(q.changed%10===0)console.error(q);
  });
  const {digest}=put(join(out,'comparison.json'),report);
  const {amendments,cities,...brief}=report;
  put(join(out,'summary.json'),{...brief,cities:cities.length,districts:amendments.length,digest});
  console.log({digest,before:report.before,after:report.after,impact:report.impact});
}
