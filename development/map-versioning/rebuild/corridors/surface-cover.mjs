// Physical access to the old pair is measured independently of whether
// one of the remaining routes is useful. The first complete single-ride
// witness is sufficient, not asserted to be the fastest route.
import assert from 'node:assert/strict';
import {hash} from '../artifact.mjs';
import {approved} from './evidence.mjs';
import {movement} from './surface-time.mjs';
import {planFootway} from '../../../../site/city2d-rebuild-itinerary.js';

export const coverRules=Object.freeze({
  version:2,iterations:512,walkM:2000,approachM:800,speed:1.4,startMs:14_400_000,preference:'nearby-single-ride'
});
const d=(a,b)=>Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])/24;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const ceil=q=>Math.ceil(q*1000)/1000;
const key=(a,b)=>a.siteId+'\n'+b.siteId;
const both=(a,b)=>a&&b?[a,b]:null;
const capped=(cache,k,v,n)=>{
  if(cache.size>=n)cache.delete(cache.keys().next().value);
  cache.set(k,v);return v;
};
export function walking(runtime,g,sites){
  const street=runtime.linkApproachGround(g,sites.map(s=>s.point));
  const ground={...street,walk:(a,b,options)=>street.walk(a,b,
    {...options,limit:Math.min(options.limit,coverRules.iterations)})};
  const cache=new Map();
  function step(a,b){
    const k=JSON.stringify([a.siteId,a.point,b.siteId,b.point]);if(cache.has(k))return cache.get(k);
    const q=planFootway({pin:approved,ground,from:{id:a.siteId,point:a.point},
      to:{id:b.siteId,point:b.point},walkLimitM:coverRules.walkM,walkMps:coverRules.speed});
    const result=q?{m:ceil(q.distanceM),ms:q.durationMs,
      path:hash(q.legs.map(l=>[l.kind,l.points,l.streets??[],l.durationMs]))}:null;
    return capped(cache,k,result,16384);
  }
  return (a,b)=>{
    if(a.district!==b.district||d(a,b)>coverRules.walkM)return null;
    return both(step(a,b),step(b,a));
  };
}
export function offeredPairs(a,b,active){
  const byGroup=new Map(),results=[];
  for(const q of active){
    if(q.district!==a.district)continue;
    const first=d(a,q),last=d(b,q);
    if(Math.min(first,last)>coverRules.approachM)continue;
    if(!byGroup.has(q.key))byGroup.set(q.key,[[],[]]);
    const [left,right]=byGroup.get(q.key);
    if(first<=coverRules.approachM)left.push([q,first]);
    if(last<=coverRules.approachM)right.push([q,last]);
  }
  for(const [id,[left,right]] of byGroup)for(const [u,first] of left)for(const [v,last] of right){
    if(u.siteId===v.siteId||u.mode!==v.mode)continue;
    const resumed=id===a.group&&u.siteId===a.siteId&&v.siteId===b.siteId;
    results.push({u,v,resumed,score:Math.max(first,last)+.25*(first+last)});
  }
  return results.sort((x,y)=>Number(y.resumed)-Number(x.resumed)||x.score-y.score||
    cmp(x.u.siteId,y.u.siteId)||cmp(x.v.siteId,y.v.siteId));
}
function passenger(runtime,group,from,to){
  const {bus}=runtime;
  const choices=bus.busOptions(group,from.siteId).filter(q=>q.to===to.name);
  if(choices.length!==1)return null;
  const leg=bus.busLeg(group,choices[0]);
  return leg?.destination.siteId===to.siteId?leg:null;
}
export function compiler(runtime,book){
  const {tram,groundAt,original,verifyBusStop}=runtime;
  const groups=new Map(),legs=new Map(),checked=new Set();
  async function spot(s){
    if(checked.has(s.siteId))return true;
    if(!await verifyBusStop(original,s,groundAt))return false;
    checked.add(s.siteId);return true;
  }
  async function leg(a,b){
    const k=key(a,b);
    if(legs.has(k))return legs.get(k);
    let l;
    if(a.mode==='tram'){
      l=await tram.tramLeg(original,{siteId:a.siteId,service:a.key,to:b.name},groundAt);
    }else{
      const g=groups.get(a.key)??capped(groups,a.key,book.group(a.key),24);
      l=passenger(runtime,g,a,b);
      if(l&&(!await spot(l.origin)||!await spot(l.destination)))l=null;
    }
    if(l){
      assert(l.origin.siteId===a.siteId&&l.destination.siteId===b.siteId);
      assert.deepEqual(l.origin.street,a.point);assert.deepEqual(l.destination.street,b.point);
    }
    return capped(legs,k,l,128);
  }
  return async(a,b)=>both(await leg(a,b),await leg(b,a));
}

function trip(runtime,leg,before,after){
  const times=movement(runtime,leg,coverRules.startMs+before.ms);
  if(!times)return null;
  const first=before.m+times.entryM,last=after.m+times.exitM;
  if(Math.max(first,last)>coverRules.approachM+1e-7)return null;
  return {service:leg.service,stops:leg.stops,headwayMs:ceil(times.intervalMs),
    sampledMs:before.ms+times.actualMs+after.ms,meanMs:Math.ceil(before.ms+times.expectedMs+after.ms),
    walkM:ceil(first+last),firstM:ceil(first),lastM:ceil(last)};
}

export async function resolveJourney({runtime,book,walk,active,offer},a,b,{previous}={}){
  const direct=previous?.direct??walk(a,b);
  const options=offeredPairs(a,b,active);
  let probes=0;
  for(const {u,v,resumed} of options){
    probes++;
    const origin=walk(a,u);if(!origin||origin.some(q=>q.m>coverRules.approachM))continue;
    const end=walk(b,v);if(!end||end.some(q=>q.m>coverRules.approachM))continue;
    const legs=await offer(u,v);if(!legs)continue;
    const times=both(trip(runtime,legs[0],origin[0],end[1]),trip(runtime,legs[1],end[0],origin[1]));
    if(!times)continue;
    const stamp=u.mode==='bus'?book.routes.get(u.key).digest:null;
    const route={mode:u.mode,group:u.key,stamp,from:u.siteId,to:v.siteId,resumed,times,origin,end};
    return {direct,route,probes};
  }
  return {direct,route:null,probes};
}

// The original mechanical time is retained for comparison, even though
// every one of these original services has been explicitly withheld.
export function retiredPairs(runtime,g,sites){
  const rows=[];
  for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){
    const a=sites[i],b=sites[j];
    const legs=both(passenger(runtime,g,a,b),passenger(runtime,g,b,a));assert(legs);
    assert.equal(a.district,b.district);
    const nominal=legs.map(l=>{
      const t=movement(runtime,l,coverRules.startMs);assert(t);
      return {service:l.service,stops:l.stops,meanMs:Math.ceil(t.expectedMs),sampledMs:t.actualMs};
    });
    rows.push({a,b,nominal});
  }
  return rows;
}
export function unchangedWitness(q,book,active,formerlyActive){
  const r=q.route;
  if(!r)return !active.some(v=>!formerlyActive.has(v.siteId));
  if(r.mode==='bus'&&book.routes.get(r.group)?.digest!==r.stamp)return false;
  return [r.from,r.to].every(id=>active.some(v=>v.siteId===id));
}
