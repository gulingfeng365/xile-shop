// Measure the same public interchanges after the street and lift works.
// Removing an obstruction may shorten a passage. Endpoints, depths and
// service obligations are locked before ranking withdrawals.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {hash,readArtifact} from './artifact.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {dist,parentPin} from './station-scan.mjs';
import {hydrography} from './settlement-audit.mjs';
import {joinBranches} from './through-edit.mjs';
import {installCity} from './through-city.mjs';
import {planRailLinks} from './rail-link.mjs';
import {auditRailClearance} from './rail-link-check.mjs';

export function checkRealignment(shard,before,after){
  const identity=({a,b,viaM})=>({a,b,viaM});
  assert.deepEqual(after.map(identity),before.map(identity),'transfer endpoints or depth changed');
  const stations=new Map(shard.metro.lines.flatMap(l=>l.stations.map(s=>[s.id,s.shaft])));
  function walk({a,b,via=[]}){
    const points=[stations.get(a),...via,stations.get(b)];
    return points.slice(1).reduce((sum,p,i)=>sum+dist(points[i],p),0);
  }
  const changes=[];
  for(const [i,next] of after.entries()){
    const old=before[i];
    if(isDeepStrictEqual(next,old))continue;
    const from=walk(old),to=walk(next);
    assert(to<=from,'withdrawal increased transfer distance');
    changes.push({district:shard.district,...identity(next),from,to,old:old.via??[],now:next.via??[]});
  }
  return changes;
}
export function finalize(plan,stage){
  const {artifact,boundaries}=surveyInput(),water=hydrography();
  assert.deepEqual(plan.parent,parentPin);
  assert.deepEqual(stage.manifest.stationReview.decisions,plan.decisions);
  const prior=[],fresh=[],changes=[];
  for(const {id} of artifact.manifest.districts){
    const ctx={boundary:boundaries.get(id),water};
    const routes=plan.through.filter(q=>q.district===id),city=plan.crossTown.find(q=>q.district===id);
    function evaluate(map){
      const {shard}=joinBranches(map.district(id),routes);
      if(city)installCity(shard,city);
      const {links}=planRailLinks(shard,ctx);
      return {shard,links};
    }
    const before=evaluate(artifact),after=plan.decisions.some(q=>q.district===id)?evaluate(stage):before;
    auditRailClearance(after.shard,ctx,after.links);
    changes.push(...checkRealignment(after.shard,before.links,after.links));
    prior.push(...before.links);fresh.push(...after.links);
  }
  assert.equal(hash(prior),plan.linkDigest,'unexpected preliminary links');
  return {plan:{...plan,linkDigest:hash(fresh)},realignment:{reserved:plan.linkDigest,pairs:fresh.length,changes}};
}
if(import.meta.main){
  const [input,root,receipt,dest]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p));
  const proposal=read(input),result=finalize(proposal.plan,readArtifact(root,read(receipt).pin));
  writeFileSync(dest,JSON.stringify({...proposal,...result})+'\n',{flag:'wx'});
  console.log(JSON.stringify(result.realignment));
}
