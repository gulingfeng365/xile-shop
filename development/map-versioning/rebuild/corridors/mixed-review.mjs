// Four primary-well choices for every unique eligible pair. Cross-direction
// requests for the same geometry are references to the same comparison.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {retainedWorld} from '../settlement-audit.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {readReach,reachHash,residentOptions} from './reach-proof.mjs';
import {terrain} from './survey.mjs';
import {tariff} from './fare.mjs';
import {priorLinks} from './chain-district.mjs';
import {pairShape} from './dual-gate.mjs';
import {geometry,serviceBoth} from './mixed.mjs';
import {policy} from '../station-policy.mjs';
import {rules} from '../through-plan.mjs';

export function classOf(q){
  if(!q.eligible||q.removedM<=0||q.savedKmH<=0||q.fare>1)return 'out-of-bounds';
  if(q.delayMs>0)return 'slower';
  if(q.oldGateMs>policy.maxDelayMs||q.streetMeanMs>policy.maxMeanDelayMs)return 'street-delay';
  if(q.oldGateMs>rules.maxDelayMs||q.worstMs>rules.maxDelayMs)return 'resident-delay';
  return q.eachMeanMs>0?'mixed':'both-faster';
}

export function uniquePairs(area,screen,choices){
  const queue=new Map(),reject=[];
  for(const {line,trials} of choices)for(const {option} of trials.filter(residentOptions)){
    if(option.mode!=='metro')continue;
    const template=pairShape(area,screen,area.lines.get(line),option);
    const request={line,option};
    if(template.reason){reject.push({...request,...template});continue}
    const key=template.stops.map(s=>s.toSorted().join('/')).sort().join('|');
    if(!queue.has(key))queue.set(key,{template,requests:[]});
    queue.get(key).requests.push(request);
  }
  return {queue:[...queue.values()],reject};
}
export async function mixedReview(source,screen,access,progress=()=>{}){
  const world=retainedWorld(source.artifact),lookup=terrain(),fares=await tariff();
  const candidates=access.rows.filter(r=>r.trials.some(residentOptions)),reject=[],rows=[];
  const classes={},outcomes={};
  let tested=0,complete=0;
  for(const [district,choices] of Map.groupBy(candidates,r=>r.district)){
    const area=source.district(district),ctx=lookup(district);
    const {queue,reject:skip}=uniquePairs(area,screen,choices);
    reject.push(...skip);
    if(!queue.length)continue;
    const links=priorLinks(area,ctx);
    for(const {template,requests} of queue){
      const results=[];
      for(const plan of geometry(area,template,ctx,links)){
        tested++;
        const {variant,attempts=[]}=plan;
        const option=plan.reason?plan:serviceBoth(area,screen,plan,world,ctx,fares);
        if(option.reason){
          outcomes[option.reason]=1+(outcomes[option.reason]??0);
          results.push({variant,attempts,reason:option.reason});continue;
        }
        const category=classOf(option.report.summary);
        classes[category]=1+(classes[category]??0);
        complete++;
        results.push({variant,attempts,category,...option.report});
      }
      assert.equal(results.length,4);
      rows.push({district,requests,results});
      progress({district,tested,complete});
    }
  }
  const distinct=Object.keys(classes).map(category=>[category,rows.filter(
    r=>r.results.some(q=>q.category===category)).length]);
  const proposals=rows.reduce((n,r)=>n+r.requests.length,0);
  return {mode:'mixed-primary-wells',pin:source.pin,screenHash,reachHash,tariff:fares.digest,
    summary:{requests:reject.length+proposals,proposals,pairs:rows.length,tested,complete,classes,
      pairsByClass:Object.fromEntries(distinct),outcomes},reject,rows};
}
if(import.meta.main){
  const [doors,housing,screen,access,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/mixed-review.mjs DOORS TWO_STOPS SCREEN REACH OUT');
  let n=0;
  const report=await mixedReview(corridorSource(doors,housing),reviewedScreen(screen),readReach(access),q=>{
    if(++n%5===0)console.error(q);
  });
  put(out,report);console.log({digest:hash(report),...report.summary});
}
