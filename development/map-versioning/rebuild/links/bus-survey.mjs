// Offline only. Preserve the original dispatcher, including its checks on
// all coupled legs, physical route order and actual shared vehicle identity.
import {originalRegionalOpening} from '../transit-sources.mjs';
import {regionalCityBuses} from '../../../../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../../../../site/city2d-interlined-bus.js';
import {surveyBusGroup} from './bus.mjs';
import {busLeg,busOptions,busCall,busVehicle,turnDelta} from '../../../../site/city2d-rebuild-link-bus.js';

export function releasedRegionalGroups(){
  return originalRegionalOpening();
}
// A diversion proposal must first obtain the full original released service.
// A second dispatcher can then replay the individually surveyed detour legs.
export function dispatchRegionalGroup(spec,original,replay=null){
  const routes=[];let work;
  const dispatcher=regionalCityBuses({specs:[spec],make:settings=>interlinedCityBus({...settings,
    work:function*(world,source){
      work=settings.work;
      const result=replay?replay.get(source.key):yield* settings.work(world,source);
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
  return {dispatcher,routes,work};
}
export async function checkRegionalService(spec,{original,groundAt},service){
  if(service.unavailable)return service;
  const {dispatcher,routes}=service,first=spec.runs?.[0]??spec;
  let blocked;
  const group=await surveyBusGroup({original,groundAt,key:spec.key,city:first.stops[0].city,
    reject:(...args)=>{blocked=args;return null},vehicleId:spec.key+':vehicle',routes,
    at:(t,k)=>dispatcher.at(original,t,k),next:(t,k,n)=>dispatcher.nextArrival(original,t,k,n)});
  if(!group)return {unavailable:blocked?.[0]??'geometry',detail:blocked?.slice(1)};
  return {group,dispatcher,routes};
}

export async function surveyRegionalGroup(spec,options){
  return checkRegionalService(spec,options,dispatchRegionalGroup(spec,options.original));
}

export function auditBusMotion(group,dispatcher,original){
  let checks=0;
  const ref=(t,k)=>dispatcher?.at(original,t,k);
  for(const s of group.stations){
    for(const o of busOptions(group,s.siteId).filter(o=>o.stops===1)){
      const l=busLeg(group,o),run=busCall(l,407_548_545);
      const sample=t=>busVehicle(l,run,t);
      if(!sample(run.openMs)?.canBoard||!sample(run.alightMs)?.canAlight)throw Error('invalid bus door');
      if(dispatcher){
        const t=run.alightMs,d=l.destination;
        const other=dispatcher.nearby(original,t,...d.street).find(b=>b.vehicleId===l.vehicleId);
        if(!other?.stopped||other.atStop!==l.to||Math.hypot(other.x-d.axisPoint[0],other.y-d.axisPoint[1])>1e-5)
          throw Error('missing next dispatcher leg');
        for(const at of [run.openMs,run.departMs+11,Math.floor((run.departMs+run.arriveMs)/2),run.arriveMs-1]){
          const a=sample(at),b=ref(at,o.service);
          if(!b||b.vehicleId!==a.vehicleId||b.stopped!==a.stopped||
            Math.hypot(a.point[0]-b.x,a.point[1]-b.y)>.001||Math.abs(turnDelta(a.heading,b.angle))>1e-5)
            throw Error('dispatcher mismatch '+o.service);
        }
      }
      checks++;
    }
  }
  if(checks!==group.calls.length)throw Error('omitted bus call');
}
