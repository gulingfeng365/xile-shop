// CITY_NATIONAL=1 node corridors/surface.mjs DOORS TWO_STOPS SCREEN OUT [BUS_ROOT BUS_PIN_SHA256]
// A compile-only surface comparison. No booking, public operation or
// authority to pay, collect, waive, or replay a rider's fare is implied.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {policy} from '../station-policy.mjs';
import {routingContext} from '../station-metrics.mjs';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {tariff} from './fare.mjs';
import {requirements} from './catchment.mjs';
import {assess,reference} from './journey.mjs';
import {linkSources,publicIndex,localServices,pairCompiler} from './surface-index.mjs';
import {surfacePath} from './surface-time.mjs';

export async function compareSurface(source,screen,runtime,index,progress=()=>{}){
  const world=retainedWorld(source.artifact),water=hydrography(),fares=await tariff();
  const compile=pairCompiler(runtime,index),cases={},rows=[];
  let inspected=0,bothEnds=0,direct=0,accepted=0;
  for(const {id} of source.artifact.manifest.districts){
    const pairs=screen.rows.filter(r=>r.district===id&&!r.protect.length);
    inspected+=pairs.length;
    if(!index.byDistrict.has(id))continue;
    const area=source.district(id);let ctx;
    for(const row of pairs){
      const demand=requirements(area,row);
      const {options,atEntry,atExit}=localServices(demand,index);
      if(atEntry.length&&atExit.length)bothEnds++;
      if(!options.length)continue;
      direct++;
      if(!ctx){
        ctx=routingContext(area.shard,world,water,{pin:area.pin});
        ctx.ground=runtime.ownerGround(ctx.view,world,water);
      }
      const prior=reference(demand,ctx,fares),results=[];
      for(const option of options){
        const {mode}=option,legs=await compile(option);
        const result=legs?assess(demand,area.places,prior,surfacePath(ctx,runtime,legs,fares),
          {checkResidents:true}):{reason:'unverified-link'};
        const key=result.reason??'complete';
        cases[mode]??={};
        cases[mode][key]=1+(cases[mode][key]??0);
        if(!result.reason||result.residents===null){
          const after=surfacePath(ctx,runtime,legs,fares,true);
          const replayed=assess(demand,area.places,reference(demand,ctx,fares,true),after,{checkResidents:true});
          assert.deepEqual(replayed,result);
          if(!result.reason)accepted++;
        }
        results.push({option,...result});
      }
      rows.push({district:id,line:row.line,priority:row.priority,results});
    }
    progress({id,inspected,direct,accepted});
  }
  assert.equal(inspected,screen.unprotected.lines);
  const summary={inspected,bothEnds,direct,accepted,cases};
  return {mode:'compiled-surface-comparison',activation:false,pin:source.pin,screenHash,tariff:fares.digest,policy,
    inventory:index.summary,summary,rows};
}
if(import.meta.main){
  const [doors,housing,screen,out,bus,digest]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/surface.mjs DOORS TWO_STOPS SCREEN OUT [BUS_ROOT BUS_PIN_SHA256]');
  const runtime=await linkSources();
  const index=publicIndex(runtime,bus,digest);
  let n=0;
  const report=await compareSurface(corridorSource(doors,housing),reviewedScreen(screen),runtime,index,q=>{
    if(++n%10===0)console.error(q);
  });
  put(out,report);
  console.log({digest:hash(report),...report.summary});
}
