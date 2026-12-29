// CITY_NATIONAL=1 node corridors/reach.mjs DOORS TWO_STOPS SCREEN OUT
// No new construction. Keep old street obstacles while testing whether
// current paths could replace a branch with the same physical endpoints.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {policy} from '../station-policy.mjs';
import {routingContext} from '../station-metrics.mjs';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {tariff} from './fare.mjs';
import {nearbyRail,railGates,possiblyWalk,requirements} from './catchment.mjs';
import {assess,reference,servicePath} from './journey.mjs';

export async function recheck(source,screen,progress=()=>{}){
  const world=retainedWorld(source.artifact),water=hydrography(),fares=await tariff();
  const rows=[],blocked={},byChange={},residents={},counts={walk:0,rail:0,both:0,multiple:0,protected:0,neither:0};
  let cases=0,success=0,branches=0;
  for(const {id} of source.artifact.manifest.districts){
    const area=source.district(id),gates=railGates(area);let ctx;
    for(const line of area.pairs){
      const row=screen.index.get(line.id);
      if(row.protect.length){counts.protected++;continue}
      const d=requirements(area,row);
      const walk=possiblyWalk(d),options=nearbyRail(area,d,gates);
      if(walk)counts.walk++;
      if(options.length)counts.rail++;
      if(walk&&options.length)counts.both++;
      if(!walk&&!options.length)counts.neither++;
      if(options.some(q=>q.lines.length>1))counts.multiple++;
      if(walk)options.unshift({mode:'walk'});
      const trials=[];
      if(options.length){
        ctx??=routingContext(area.shard,world,water,{pin:area.pin});
        const before=reference(d,ctx,fares);
        for(const option of options){
          cases++;
          const kind=option.mode==='walk'?'walk':'trains-'+option.lines.length;
          const result=assess(d,area.places,before,servicePath(ctx,option,fares),{checkResidents:true});
          const status=result.reason??'complete';
          const household=Object.hasOwn(result,'residents')?(result.residents??'complete'):status;
          residents[household]=1+(residents[household]??0);
          byChange[kind]??={};byChange[kind][status]=1+(byChange[kind][status]??0);
          if(result.reason)blocked[result.reason]=1+(blocked[result.reason]??0);
          if(household==='complete'){
            const replayed=assess(d,area.places,reference(d,ctx,fares,true),servicePath(ctx,option,fares,true),{checkResidents:true});
            assert.deepEqual(replayed,result);
            if(!result.reason)success++;
          }
          trials.push({option,...result});
        }
      }
      if(trials.some(q=>!q.reason))branches++;
      rows.push({district:id,line:line.id,priority:row.priority,walk,trials});
    }
    progress({id,cases,success,lines:rows.length});
  }
  assert.equal(rows.length+counts.protected,screen.rows.length);
  assert.equal(counts.walk+counts.rail-counts.both+counts.neither,rows.length);
  assert.equal(cases,Object.values(blocked).reduce((n,c)=>n+c,0)+success);
  const accessibility={};
  for(const q of rows)for(const {option,cost,reason,streetMs} of q.trials){
    const k=option.mode==='walk'?'walk':'trains-'+option.lines.length;
    const r=accessibility[k]??={tested:0,oldStreet:0,allDoors:0,residentDelay:0,strict:0};
    r.tested++;r.oldStreet+=Number(!!streetMs);
    if(!cost)continue;
    r.allDoors++;
    if(cost.maxDelayMs<=Math.min(policy.maxDelayMs,screen.index.get(q.line).headwayMs)&&
      cost.meanDelayMs<=Math.min(policy.maxMeanDelayMs,screen.index.get(q.line).headwayMs/2))r.residentDelay++;
    if(!reason)r.strict++;
  }
  return {mode:'independent-retention-check',pin:source.pin,screenHash,tariff:fares.digest,policy,
    summary:{counts,cases,blocked,byChange,residents,accessibility,success,branches},rows};
}
if(import.meta.main){
  const [doors,housing,screen,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/reach.mjs DOORS TWO_STOPS SCREEN OUT');
  let n=0;
  const report=await recheck(corridorSource(doors,housing),reviewedScreen(screen),q=>{
    if(++n%30===0)console.error(q);
  });
  put(out,report);
  console.log({digest:hash(report),...report.summary});
}
