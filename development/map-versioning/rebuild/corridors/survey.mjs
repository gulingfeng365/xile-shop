// CITY_NATIONAL=1 node corridors/survey.mjs DOORS TWO_STOPS SCREEN OUT
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hash,put} from '../artifact.mjs';
import {hydrography} from '../settlement-audit.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {corridors} from './chain-shape.mjs';
import {schedule} from './chain-time.mjs';
import {construct,priorLinks} from './chain-district.mjs';

export function terrain(){
  const boundaries=JSON.parse(readFileSync(new URL('../../../../design/world/administrative-boundaries.geojson',import.meta.url)));
  const index=new Map(boundaries.features.map(f=>[f.properties.id,f.geometry])),water=hydrography();
  return id=>{
    const boundary=index.get(id);assert(boundary);
    return {boundary,water};
  };
}
export function classify({report:r}){
  if(r.fleet<=r.priorFleet&&r.extraTrackM<=0&&r.extraVehicleKmH<=0)
    return r.meanDelayMs<=0?'efficiency':'resource-tradeoff';
  return r.meanDelayMs<=0?'service-investment':'connection-only';
}
export function* offers(area,screen,ctx,stats={},rejected={}){
  let prior;
  for(const candidate of corridors(area,screen,ctx,stats)){
    const offer=schedule(area,candidate);
    if(offer.reason){rejected[offer.reason]=1+(rejected[offer.reason]??0);continue}
    const trial=construct(area,candidate,ctx,prior??=priorLinks(area,ctx),offer);
    if(trial.reason){rejected[trial.reason]=1+(rejected[trial.reason]??0);continue}
    yield trial;
  }
}
export function survey(source,screen){
  const options=terrain(),rows=[],stats={},rejected={},classes={};
  let pairs=0,extensions=0;
  for(const {id} of source.artifact.manifest.districts){
    const area=source.district(id);
    for(const {plan} of offers(area,screen,options(id),stats,rejected)){
      const priority=classify(plan);
      classes[priority]=1+(classes[priority]??0);
      if(plan.route.members.some(l=>area.lines.get(l).stations.length>2))extensions++;else pairs++;
      rows.push({priority,...plan});
    }
  }
  assert.equal(rows.length+Object.values(rejected).reduce((a,b)=>a+b,0),stats.clear);
  const alternatives=new Set(rows.map(r=>r.route.members.join('/'))).size;
  const summary={stats,rejected,classes,pairs,extensions,alternatives};
  return {mode:'independent-offline-alternatives',pin:source.pin,screenHash,summary,rows};
}
if(import.meta.main){
  const [doors,housing,screen,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/survey.mjs DOORS TWO_STOPS SCREEN OUT');
  const data=survey(corridorSource(doors,housing),reviewedScreen(screen));
  put(out,data);
  console.log({...data.summary,digest:hash(data)});
}
