// Travel estimates use the same physical legs as the isolated host. A
// geometric bound or a timetable name never admits a passenger by itself.
import assert from 'node:assert/strict';
import {planItinerary,planFootway} from '../../../../site/city2d-rebuild-itinerary.js';
import {accessMetres,replay} from '../itinerary-audit.mjs';
import {policy,rejection,compare} from '../station-policy.mjs';
import {hash} from '../artifact.mjs';
import {precision} from '../station-scan.mjs';

const cap=policy.maxLegM;
const fail=reason=>({reason});
export function servicePath(ctx,option,fares,runHost=false){
  const {pin,ground,metro}=ctx,walk=option.mode==='walk';
  assert(walk||option.mode==='metro'&&option.lines.length>=1&&option.lines.length<=3);
  return (from,to,back=false)=>{
    const ids=walk?[]:back?option.lines.toReversed():option.lines;
    const entryId=back?option.exit:option.entry,exitId=back?option.entry:option.exit;
    const args={pin,from,to,ground,walkLimitM:cap};
    const lines=ids.map(id=>metro.line(id));
    const plan=walk?planFootway(args):planItinerary({...args,metro,lines,lineId:ids.length===1?ids[0]:null,
      entryId,exitId,requireMetro:true});
    if(!plan||plan.mode!==option.mode)return null;
    const lengths=accessMetres(plan);
    if(lengths.some(m=>m>cap))return null;
    const rides=plan.legs.filter(l=>l.kind==='ride');
    if(!walk){
      if(rides.length!==ids.length||rides.some((r,i)=>r.lineId!==ids[i]))return null;
      const joins=plan.legs.filter(l=>l.kind==='transfer');
      // Do not claim an outdoor interchange as a continuous ticket.
      if(joins.length!==ids.length-1||joins.some(l=>!l.actionId))return null;
      assert.equal(plan.entry.exitId,entryId);
      assert.equal(plan.legs.findLast(q=>q.kind==='exit').exitId,exitId);
    }
    let expectedMs=plan.durationMs;
    const waits=plan.legs.filter(q=>q.kind==='wait');
    for(const [j,r] of rides.entries()){
      assert.equal(waits[j].runId,r.runId);
      expectedMs+=waits[j].startMs-r.closeMs+lines[j].headwayMs/2;
    }
    const fare=walk?0:fares.metro(rides.map(r=>r.distanceM));
    if(runHost)replay(plan,lines,ground);
    return {expectedMs,actualMs:plan.durationMs,entryM:lengths[0],exitM:lengths.length>1?lengths.at(-1):0,
      changeM:Math.max(0,...lengths.slice(1,-1)),fare,rideM:precision(plan.rideM)};
  };
}
function pair(trip,start,end){
  const out=trip(start,end);
  if(!out)return null;
  const back=trip(end,start,true);
  return back?[out,back]:null;
}
function reason(row,before,after){
  if(!after)return 'unserved';
  for(let i=0;i<2;i++){
    const a=before[i],b=after[i];
    if(b.fare>a.fare)return 'fare-increase';
    if(b.expectedMs-a.expectedMs>Math.min(policy.maxDelayMs,row.headwayMs))return 'isolated-delay';
  }
  return null;
}

export function priorityRow(demand,places){
  const {row:r}=demand,p=places.get(r.source);
  return {...r,vehicles:r.fleet,localTrips:p.passengerTrips,localUnits:p.housingUnits};
}
export function reference(demand,ctx,fares,runHost=false){
  const key={mode:'metro',lines:[demand.line.id],entry:demand.entry.id,exit:demand.exit.id};
  const old=servicePath(ctx,key,fares,runHost),cache=new Map();
  return (start,end)=>{
    const name=start.id+'/'+end.id;
    if(!cache.has(name)){
      const legs=pair(old,start,end);
      assert(legs,'former round trip unavailable '+name);cache.set(name,legs);
    }
    return cache.get(name);
  };
}

export function assess(demand,places,prior,trip,{checkResidents=false}={}){
  const {entry,exit,homes,shop}=demand,row=priorityRow(demand,places);
  const former=prior(entry,exit),now=pair(trip,entry,exit);
  const blocker=reason(row,former,now);
  if(!now)return fail('street-unserved');
  const waits=now.map((r,i)=>r.expectedMs-former[i].expectedMs);
  const street=blocker?'street-'+blocker:(waits[0]+waits[1])/2>Math.min(policy.maxMeanDelayMs,row.headwayMs/2)?
    'street-mean-delay':null;
  if(street&&!checkResidents)return fail(street);
  const result=(why,details={})=>({...details,...(street||why?{reason:street??why}:{}),
    streetMs:waits.map(Math.ceil),streetWalkM:precision(Math.max(...now.flatMap(q=>[q.entryM,q.exitM,q.changeM]))),
    ...(street?{residents:why}:{})});
  const trips=[];
  let maxChangeM=0,maxFare=0,fareIncrease=false;
  for(const h of homes){
    const after=pair(trip,h,shop);
    if(!after)return result('unserved');
    const before=prior(h,shop);
    const blocked=reason(row,before,after);
    if(blocked&&!checkResidents)return result(blocked);
    if(after.some((a,i)=>a.fare>before[i].fare))fareIncrease=true;
    maxChangeM=Math.max(maxChangeM,...after.map(r=>r.changeM));
    maxFare=Math.max(maxFare,...after.map(r=>r.fare));
    trips.push({id:h.id,weight:h.units,before,after});
  }
  const cost=compare(row,trips),refuse=fareIncrease?'fare-increase':rejection(row,cost);
  return result(refuse,{cost,maxChangeM:precision(maxChangeM),maxFare,homes:homes.length,
    assignmentDigest:hash(trips)});
}
