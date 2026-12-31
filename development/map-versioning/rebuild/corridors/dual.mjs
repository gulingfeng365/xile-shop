// Re-use existing entrances and service paths, without switching the parent map.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {retainedWorld} from '../settlement-audit.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {readReach,reachHash,residentOptions} from './reach-proof.mjs';
import {terrain} from './survey.mjs';
import {tariff} from './fare.mjs';
import {priorLinks,verifyGates} from './chain-district.mjs';
import {extendGates} from './dual-gate.mjs';
import {pricePair,recommendedRoutes} from './dual-cost.mjs';

export function checkPair(area,screen,condition,ctx,links,world,fares,runHost=false){
  const {row,option}=condition;
  const r=extendGates(area,screen,area.lines.get(row.line),option,ctx,links);
  if(r.reason)return r;
  const {trial,line,members,details}=r;
  const priced=pricePair(area,trial,line,condition,world,ctx.water,fares,runHost);
  if(priced.reason)return priced;
  const {service,routeByHome}=priced;
  const adjusted=recommendedRoutes(area,trial,members[0],routeByHome);
  assert.deepEqual(verifyGates(area,members,line,adjusted),details.mapping);
  return {trial:adjusted,line,report:{details,service,digest:hash(adjusted)}};
}
export async function examinePairs(source,screen,access,progress=()=>{}){
  const world=retainedWorld(source.artifact),lookup=terrain(),fares=await tariff();
  const filter=q=>residentOptions(q)&&q.option.mode==='metro';
  const proposals=access.rows.filter(r=>r.trials.some(filter)),rows=[],rejected={};
  let complete=0,acceptable=0,improved=0;
  for(const [district,choices] of Map.groupBy(proposals,r=>r.district)){
    const area=source.district(district),ctx=lookup(district),links=priorLinks(area,ctx);
    for(const {line,trials} of choices)for(const {option} of trials.filter(filter)){
      const row=screen.index.get(line);
      const {report,...rest}=checkPair(area,screen,{row,option},ctx,links,world,fares);
      if(!report){
        rows.push({district,line,option,...rest});
        rejected[rest.reason]=1+(rejected[rest.reason]??0);continue;
      }
      complete++;
      if(report.service.individualAndMean){
        acceptable++;
        if(report.service.cost.meanDelayMs<=0)improved++;
      }
      rows.push({district,line,option,...report});
    }
    progress({district,tested:rows.length,complete,acceptable,improved});
  }
  return {mode:'offline-additional-entrances',pin:source.pin,screenHash,reachHash,tariff:fares.digest,
    summary:{tested:rows.length,branches:proposals.length,rejected,complete,acceptable,improved},rows};
}
if(import.meta.main){
  const [doors,housing,screen,access,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/dual.mjs DOORS TWO_STOPS SCREEN REACH OUT');
  let n=0;
  const report=await examinePairs(corridorSource(doors,housing),reviewedScreen(screen),readReach(access),q=>{
    if(++n%20===0)console.error(q);
  });
  put(out,report);console.log({digest:hash(report),...report.summary});
}
