// Candidate station orders, not a licence to build. Starts from every
// street-level well, never just a centroid or a pair of stop names.
import {alignment,buildThrough,surveyCorridor} from '../through-shape.mjs';
import {sequences} from '../corridors/chain-shape.mjs';
import {compileMetroLine,nextMetroDeparture,createRebuildMetro} from '../../../../site/city2d-rebuild-metro.js';
import {metro2Dwell} from '../../../../site/city2d-corridors.js';
import {dist} from '../station-scan.mjs';

const separation=(a,b)=>dist(a.shaft,b.shaft);
const before=(a,b)=>a.id<b.id;
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const round=x=>Math.round(x*1000)/1000;
const single=l=>l.stations.length===2;
const stats=(s,k)=>{s[k]=(s[k]??0)+1};
const touches=(x,y)=>x.stations.some(a=>y.stations.some(b=>separation(a,b)<4100));
const free=s=>!s.hub&&!s.transfers?.length;
const kmHour=l=>(l.lengthM+l.returnLengthM)*3600/l.headwayMs;
const caches=new WeakMap();

export function measured(pin,raw){
 if(caches.has(raw))return caches.get(raw);
 const line=compileMetroLine(raw),metro=createRebuildMetro({pin,lines:[line]}),gates=new Map();
 for(const s of line.stations)for(const e of [s,...s.exits])gates.set(e.id,s.id);
 const prices=new Map();
 const frame={line,gates,journey(from,to){
  const key=from+'>'+to;
  if(prices.has(key))return prices.get(key);
  const a=gates.get(from),b=gates.get(to);
  if(!a||!b||a===b)return null;
  const run=nextMetroDeparture(line,a,b,0),d=run.direction;
  const entry=metro.access(line.id,a,from,d),exit=metro.access(line.id,b,to,d);
  const ride=run.alightMs-run.closeMs;
  const time=entry.durationMs+exit.durationMs+line.headwayMs/2+ride;
  const trip={time,ride,entry:entry.distanceM,exit:exit.distanceM};
  prices.set(key,trip);
  return trip;
 }};
 caches.set(raw,frame);
 return frame;
}

// Each original trip still has a continuous set of stops in order. A
// second street mouth may only be a concourse to a distinct station if
// nobody loses the ability to reach the assigned destination on that train.
export function assessOrder(groups,members){
 if(groups.length<3)return false;
 const ix=new Map(groups.flatMap((g,i)=>g.map(s=>[s.id,i])));
 const oldLinks=new Set(),links=new Set();
 for(const l of members){
  const order=l.stations.map(s=>ix.get(s.id)),direction=Math.sign(order.at(-1)-order[0]);
  for(let i=1;i<order.length;i++){
   const n=(order[i]-order[i-1])*direction;
   if(!(n>=1&&n<=6))return false;
   const k=Math.min(order[i-1],order[i]);
   for(let j=k;j<k+n;j++)links.add(j);
   if(n===1)oldLinks.add(k);
  }
 }
 const old=sum(members,l=>l.lengthM),end=separation(groups[0][0],groups.at(-1)[0]);
 let distance=0,bridge=0;
 for(let i=1;i<groups.length;i++){
  const metres=separation(groups[i-1][0],groups[i][0]);
  if(metres<315||metres<500&&!oldLinks.has(i-1))return false;
  if(!links.has(i-1)){
   if(metres>4000)return false;
   bridge+=metres;
  }
  distance+=metres;
 }
 return end>=distance*.53&&distance<old*1.47&&bridge<old*.47;
}

function impact(pin,raw,parts,od){
 const next=measured(pin,raw);
 let worst=-Infinity,weights=0,delay=0,lost=0,coverage=0,homes=0,residents=0;
 for(const l of parts){
  const then=measured(pin,l),r=od.get(l.id);
  const requests=new Map();
  for(const pair of r?.pairs??[]){
   for(const [a,b] of [[pair.entry,pair.exit],[pair.exit,pair.entry]]){
    const key=a+'>'+b;
    requests.set(key,(requests.get(key)??0)+pair.units);
   }
   homes+=pair.homes;
  }
  residents+=r?.people??0;
  for(const [from,a] of then.gates)for(const [to,b] of then.gates){
   if(a===b)continue;
   const prev=then.journey(from,to),now=next.journey(from,to);
   if(!now)return null;
   const change=(now.time-prev.time)/1000;
   const weight=requests.get(from+'>'+to)??1;
   weights+=weight;
   delay+=weight*change;
   lost+=weight*Math.max(0,change);
   worst=Math.max(worst,change);
   coverage++;
  }
 }
 const prior=parts.map(l=>measured(pin,l).line);
 const oldFleet=sum(prior,l=>l.vehicles.length),fleet=next.line.vehicles.length;
 const oldKmH=sum(prior,kmHour),kmH=kmHour(next.line);
 const oldM=sum(prior,l=>l.lengthM);
 return {homes,residents,coverage,oldFleet,fleet,oldM:round(oldM),lengthM:round(raw.lengthM),
  oldKmH:round(oldKmH),kmH:round(kmH),headwayMs:next.line.headwayMs,
  worst:round(worst),mean:round(delay/weights),loss:round(lost/weights),
  servicePairs:next.line.stations.length*(next.line.stations.length-1)-sum(prior,l=>l.stations.length*(l.stations.length-1))};
}

export function service(pin,groups,shape,depth,parts,od,stats,base=buildThrough(groups,shape,depth,86400000)){
 const sample=compileMetroLine(base);
 const u=sample.stations[0].id,v=sample.stations.at(-1).id;
 const duration=nextMetroDeparture(sample,u,v,0).rideMs+nextMetroDeparture(sample,v,u,0).rideMs+2*metro2Dwell/50;
 const existing=parts.map(l=>measured(pin,l).line);
 const capacity=sum(existing,l=>l.vehicles.length);
 const fastest=Math.min(...existing.map(l=>l.headwayMs));
 const candidates=[];
 const upper=Math.min(capacity+1,Math.floor(duration/110000));
 for(let n=Math.max(1,Math.floor(duration/(fastest+480000)));n<=upper;n++){
  const line={...base,headwayMs:Math.floor(duration/n)};
  let metrics;
  try{metrics=impact(pin,line,parts,od)}
  catch(e){if(e.message==='unsafe metro separation'){stats.separation=(stats.separation??0)+1;continue}throw e}
  if(!metrics)continue;
  const {kilometres=metrics.kmH-metrics.oldKmH,mean,worst,loss,lengthM,oldM,fleet,oldFleet,servicePairs}=metrics;
  if(worst>360||mean>150||loss>170||metrics.headwayMs>Math.max(900000,fastest+120000))continue;
  // Keep the physical travel time and actual resource burden on a
  // Pareto frontier. A shorter menu alone is never a saving.
  const burden=kilometres/metrics.oldKmH;
  if(burden>.18||fleet>oldFleet&&burden>0&&mean>0)continue;
  const score=round(10*Math.log1p(Math.max(0,servicePairs))+30*(1-lengthM/oldM)
    -burden*70-(fleet-oldFleet)*8-mean*.09-.08*loss-.023*worst);
  candidates.push({line,metrics:{...metrics,score}});
 }
 return candidates.sort((a,b)=>b.metrics.score-a.metrics.score||a.metrics.fleet-b.metrics.fleet)[0];
}

export function proposals(shard,pin,od,ctx,stats={}){
 const lines=shard.metro.lines,deck=[];
 const chosen=lines.filter(l=>!l.undersea&&l.stations.every(s=>!s.hub)&&
   (single(l)?['rural','local'].includes(od.get(l.id)?.kind):l.id.startsWith('xlr-through-')&&!shard.metro.crossTown?.includes(l.id)));
 let survey;
 for(const x of chosen.filter(single))for(const y of chosen){
  if(x===y||single(y)&&!before(x,y)||!touches(x,y))continue;
  stats.neighbours=(stats.neighbours??0)+1;
  const parts=[x,y],others=lines.filter(l=>!parts.includes(l));
  const changed=new Set(parts.flatMap(l=>l.stations.filter(s=>!free(s)).map(s=>s.id)));
  const best=[];
  for(const {groups,key} of sequences(x,y)){
   if(groups.some(g=>g.slice(1).some(s=>changed.has(s.id)))||!assessOrder(groups,parts))continue;
   stats.order=(stats.order??0)+1;
   const shape=alignment(groups);
   if(!shape)continue;
   stats.curve=(stats.curve??0)+1;
   survey??=surveyCorridor(ctx.boundary,ctx.water,shard);
   const levels=survey(groups,shape,others);
   if(!levels)continue;
   stats.space=(stats.space??0)+1;
   const offer=service(pin,groups,shape,levels[0],parts,od,stats);
   if(!offer)continue;
   stats.working=(stats.working??0)+1;
   const {line,metrics}=offer;
   const ids=parts.map(l=>l.id);
   const plan={district:shard.district,id:line.id,members:ids,stops:groups.map(g=>g.map(s=>s.id)),
    levels,headwayMs:line.headwayMs,linked:changed.size,metrics};
   best.push(plan);
  }
  if(best.length){
   best.sort((a,b)=>b.metrics.score-a.metrics.score||a.id.localeCompare(b.id,'en'));
   deck.push(...best);
  }
 }
 return deck;
}
