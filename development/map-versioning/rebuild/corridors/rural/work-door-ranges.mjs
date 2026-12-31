// Compute anonymous capacity bounds without retaining a matching. Sources
// are anonymous assigned model posts; beds and fixtures are only *upper*
// limits for a hypothetical co-location. The same site cannot contribute
// its capacity again for another route, sector or model origin.
import assert from 'node:assert/strict';
import {put} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {phaseDigest,sum} from './weekly.mjs';
import {week} from './phases.mjs';
import {chooseSettlements} from './work-commute.mjs';
import {passengerAPI,tripBounds} from './work-network.mjs';
import {discrepancyM} from './work-door-data.mjs';

function integralFlow(){
  const graph=[];
  const node=()=>graph.push([])-1;
  const source=node(),sink=node();
  function link(a,b,n){
    assert(Number.isSafeInteger(n)&&n>=0&&a!==b);
    const q={to:b,available:n,reverse:graph[b].length};
    const r={to:a,available:0,reverse:graph[a].length};
    graph[a].push(q);graph[b].push(r);
  }
  function value(){
    const depth=new Int32Array(graph.length),next=new Uint32Array(graph.length);
    let total=0;
    function send(i,limit){
      if(i===sink)return limit;
      for(;next[i]<graph[i].length;next[i]++){
        const e=graph[i][next[i]];
        if(!e.available||depth[e.to]!==depth[i]+1)continue;
        const n=send(e.to,Math.min(limit,e.available));
        if(n>0){e.available-=n;graph[e.to][e.reverse].available+=n;return n}
      }
      return 0;
    }
    for(;;){
      depth.fill(-1);depth[source]=0;
      const queue=[source];
      for(const i of queue)for(const {to,available} of graph[i]){
        if(available&&depth[to]<0){depth[to]=depth[i]+1;queue.push(to)}
      }
      if(depth[sink]<0)return total;
      next.fill(0);
      let n;
      while((n=send(source,Number.MAX_SAFE_INTEGER))>0)total+=n;
    }
  }
  return {source,sink,node,link,value};
}

export function ceiling(rows,{reserveLocal=false}={}){
  const {source,sink,node,link,value}=integralFlow();
  const homes=new Map(),work=new Map(),groups=new Map(),keys=new Set();
  for(const q of rows){
    assert(!keys.has(q.key));keys.add(q.key);
    if(!q.home.length||!q.work.length)continue;
    const inNode=node(),outNode=node();
    link(inNode,outNode,q.workers);
    const band=q.destination+'/'+q.sector;
    const remaining=Math.max(0,q.stock-(reserveLocal?q.local:0));
    if(!groups.has(band)){
      const target=node();
      groups.set(band,{target,remaining});link(target,sink,remaining);
    }
    const g=groups.get(band);
    assert.equal(g.remaining,remaining);
    for(const h of q.home){
      assert(!work.has(h.id));
      if(!homes.has(h.id)){
        const n=node();homes.set(h.id,{n,capacity:h.capacity});link(source,n,h.capacity);
      }
      const {n,capacity}=homes.get(h.id);
      assert.equal(capacity,h.capacity);link(n,inNode,q.workers);
    }
    for(const w of q.work){
      assert(!homes.has(w.id));
      if(!work.has(w.id)){
        const n=node();work.set(w.id,{n,capacity:w.capacity,band});link(n,g.target,w.capacity);
      }
      const p=work.get(w.id);
      assert.equal(p.capacity,w.capacity);assert.equal(p.band,band);
      link(outNode,p.n,q.workers);
    }
  }
  return value();
}
const min=(q,k)=>Math.min(...q.map(d=>d[k]));
const max=(q,k)=>Math.max(...q.map(d=>d[k]));
function envelope(arm,origin,destination){
  return {earliestMs:arm.fastestMs+min(origin,'outMs')+min(destination,'backMs'),
    latestMs:arm.worstMs+max(origin,'outMs')+max(destination,'backMs')};
}
export function sameApproaches(candidate,w){
  const option=chooseSettlements(w.options);
  if(!option||option.from!==candidate.from||option.to!==candidate.to)return null;
  assert(candidate.workers===w.workers&&candidate.origin===w.home.id&&candidate.destination===w.work.id);
  return option;
}
export function sampledDoors(entries,walk,busCall){
  const records=new Map(walk.records.map(r=>[r.key,r]));
  const samples=[];
  let missing=0;
  for(const item of entries){
    const r=records.get(item.key),option=r&&!item.reason&&sameApproaches(item,r);
    if(!option){missing+=item.workers;continue}
    const arms=option.arms.map(t=>tripBounds(busCall,t.timetable,{walkMs:t.anchorMs},{walkMs:t.endMs,doorMs:0}));
    const {origin,destination,home,district}=item;
    for(const s of item.sectors){
      const {sector,workers,stock,local}=s;
      samples.push({key:item.key+'/'+sector,origin,destination,district,sector,workers,stock,local,
        home:home.doors,work:s.doors,walkMinutes:r.walkMinutes,arms});
    }
  }
  return {samples,missing};
}
export function atRadius(rows,radiusM){
  const close=d=>d.offsetM<=radiusM;
  return rows.map(q=>{
    const home=q.home.filter(close),work=q.work.filter(close);
    const times=!home.length||!work.length?null:[envelope(q.arms[0],home,work),envelope(q.arms[1],work,home)];
    return {...q,home,work,times};
  });
}

const weight=rows=>sum(rows,q=>q.workers);
const unique=(rows,k)=>new Set(rows.flatMap(q=>q[k].map(d=>d.id))).size;
function capacity(rows){
  // No simulation result or flow edges are exported. The count is the
  // maximum allowed by these constraints, not a prediction or occupancy.
  const byDistrict=Map.groupBy(rows,q=>q.district);
  const upper=[...byDistrict.values()].map(batch=>[ceiling(batch),ceiling(batch,{reserveLocal:true})]);
  const before=sum(upper,p=>p[0]),after=sum(upper,p=>p[1]);
  assert(after<=before&&before<=weight(rows));
  return {workers:weight(rows),atMost:before,afterLocalAtMost:after};
}
export function capacityBounds(inputs,radiusM){
  const rows=atRadius(inputs,radiusM),both=rows.filter(q=>q.times);
  const atHome=rows.filter(q=>q.home.length),atWork=rows.filter(q=>q.work.length);
  const conditions=week.rates.map(rate=>{
    const meets=(q,k)=>q.times.every(t=>t[k]*rate<=q.walkMinutes*60000);
    // These extrema are per direction. The earliest door pair in the
    // morning need not be the earliest pair in the evening. It is only
    // an optimistic bound. The slower test uses *all* measured pairs.
    const optimistic=both.filter(q=>meets(q,'earliestMs'));
    const robust=both.filter(q=>meets(q,'latestMs'));
    return {rate,optimistic:capacity(optimistic),allMeasured:capacity(robust)};
  });
  return {radiusM,homeProjections:weight(atHome),workProjections:weight(atWork),
    homes:unique(both,'home'),workplaces:unique(both,'work'),both:capacity(both),conditions,
    sectors:[...Map.groupBy(rows,q=>q.sector)].sort(([i],[j])=>i-j)
      .map(([sector,group])=>({sector,workers:weight(group),both:weight(group.filter(q=>q.times))}))};
}
export function checkVehicleWalk(base,next){
  assert.deepEqual(base.pin,approved);assert.deepEqual(next.pin,approved);
  assert.equal(base.phaseDigest,phaseDigest);assert.equal(next.phaseDigest,phaseDigest);
  const stopIndex=q=>new Map(q.records.flatMap(r=>r.options.flatMap(c=>
    [c.from,c.to].map((id,i)=>[id,c.arms[i].timetable.origin.platform]))));
  const a=stopIndex(base),b=stopIndex(next);
  for(const [id,p] of a)if(b.has(id))assert.deepEqual(p,b.get(id),'recheck revised stop approach '+id);
}
export async function doorRanges({doors,doorDigest,walk,walkDigest,other,otherDigest,api,diagnostic=false}){
  const data=checked(doors,doorDigest);
  assert.equal(data.mode,diagnostic?'diagnostic':'anonymous-public-door-range');
  assert.equal(data.walkDigest,walkDigest);assert.equal(data.phaseDigest,phaseDigest);
  assert.deepEqual(data.pin,approved);
  const base=checked(walk,walkDigest),selected=other?checked(other,otherDigest):base;
  assert.deepEqual(data.ruralTablePin,base.ruralTablePin);checkVehicleWalk(base,selected);
  const {busCall}=api??await passengerAPI();
  const {samples,missing}=sampledDoors(data.entries,selected,busCall);
  assert.equal(weight(samples)+missing,data.workers);
  const results=discrepancyM.map(m=>capacityBounds(samples,m));
  return {mode:diagnostic?'diagnostic':'workplace-sensitivity',phaseDigest,doorDigest,
    pin:approved,ruralTablePin:selected.ruralTablePin,walkDigest:otherDigest??walkDigest,
    workers:data.workers,excludedChangedPair:missing,results,
    actualTrips:null,assignedUnits:null,assignedPosts:null,formalWrites:0};
}
if(import.meta.main){
  const [doors,doorDigest,walk,walkDigest,out,other,otherDigest]=process.argv.slice(2);
  assert(out&&!!other===!!otherDigest,'DOORS DOORS_SHA256 WALK WALK_SHA256 OUT [OTHER_WALK OTHER_SHA256]');
  const r=await doorRanges({doors,doorDigest,walk,walkDigest,other,otherDigest});
  console.log(put(out,r));for(const {sectors,...v} of r.results)console.log(JSON.stringify(v));
}
