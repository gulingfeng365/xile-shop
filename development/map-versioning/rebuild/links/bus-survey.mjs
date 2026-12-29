// Offline only. Preserve the original dispatcher, including its checks on
// all coupled legs, physical route order and actual shared vehicle identity.
import {originalRegionalOpening} from '../transit-sources.mjs';
import {regionalCityBuses} from '../../../../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../../../../site/city2d-interlined-bus.js';
import {surveyBusGroup} from './bus.mjs';

export function releasedRegionalGroups(){
  return originalRegionalOpening();
}
export async function surveyRegionalGroup(spec,{original,groundAt}){
  const routes=[];let blocked;
  const dispatcher=regionalCityBuses({specs:[spec],make:settings=>interlinedCityBus({...settings,
    work:function*(world,source){
      const result=yield* settings.work(world,source);
      if(result)routes.push(result);
      return result;
    }})});
  const first=spec.runs?.[0]??spec;
  const b=first.bounds,x=(b.west+b.east)/2,y=(b.north+b.south)/2;
  while(dispatcher.state(original,x,y)==='validating'){
    if(!dispatcher.pump(original,{x,y,budgetMs:100,maxSteps:8192}))
      throw Error('stalled regional dispatcher '+spec.key);
  }
  if(dispatcher.state(original,x,y)!=='operating')return {unavailable:'owner',detail:[(spec.runs??[spec])[routes.length]?.key??spec.key]};
  const group=await surveyBusGroup({original,groundAt,key:spec.key,city:first.stops[0].city,
    reject:(...args)=>{blocked=args;return null},vehicleId:spec.key+':vehicle',routes,
    at:(t,k)=>dispatcher.at(original,t,k),next:(t,k,n)=>dispatcher.nextArrival(original,t,k,n)});
  if(!group)return {unavailable:blocked?.[0]??'geometry',detail:blocked?.slice(1)};
  return {group,dispatcher,routes};
}
