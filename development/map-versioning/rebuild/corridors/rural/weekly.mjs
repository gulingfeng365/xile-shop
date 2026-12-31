// Demand bounds from named settlements, never inferred from a dwelling
// count. The entire source model walks. These rows do not assert that a
// representative workplace is an assigned office or that anyone bought a
// ticket. The same worker's two plans cannot count twice on a direction.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {put,load} from '../../artifact.mjs';
import {checked,approved} from '../evidence.mjs';
import {ruralSource,odDigest} from '../rural-roads.mjs';
import {openingInputs} from './opening.mjs';
import {week} from './phases.mjs';

export const phaseDigest='a0621fd675fc1c938be7c18815365917b2ae450b760d8f37b637504cf92fb901';
export const pairKey=(a,b)=>a<b?a+'>'+b:b+'>'+a;
export const sum=(q,f)=>q.reduce((n,v)=>n+f(v),0);
export function applyEvents(stream,events){
  for(const [time,n] of events){
    assert(Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(time)&&time>=0&&time<week.minutes);
    stream.set(time,(stream.get(time)??0)+n);
  }
}

// Half-open windows, measured from day 31 and contained within the seven
// verified days. A request at minute 90 cannot compete with one at minute
// zero in the same 90-minute window. Never repeat the sampled week.
export function rolling(events,size,horizon=week.minutes){
  assert(Number.isSafeInteger(size)&&size<=horizon&&size>0);
  let count=0,j=0,peak=0,from=0,last=-1;
  for(let i=0;i<events.length;i++){
    const [time,n]=events[i];
    assert(time>last&&time<horizon&&n>0);last=time;
    count+=n;
    while(events[j][0]<=time-size)count-=events[j++][1];
    if(count>peak){peak=count;from=Math.max(0,time+1-size)}
  }
  return {peak,from};
}
export function direction(stream,service){
  const rows=[...stream].sort(([a],[b])=>a-b);
  const hours=week.rates.map(rate=>{
    const window=60*rate,load=rolling(rows,window);
    const availability=service?service.seats*Math.floor(3_600_000/service.headwayMs):null;
    return {rate,worldMinutes:window,...load,seats:availability,
      exceeds:availability===null?null:load.peak>availability};
  });
  return {weekPlans:sum(rows,q=>q[1]),hours};
}
export function phaseBook(root){
  const data=checked(join(root,'manifest.json'),phaseDigest);
  assert.deepEqual(data.openingInputs,openingInputs);assert.deepEqual(data.week,week);
  assert(data.actualTrips===null&&data.fares===null&&!data.formalWrites&&data.complete);
  assert.equal(data.districts.length,296);
  const entries=new Map(data.districts.map(r=>[r.district,r]));
  assert.equal(entries.size,296);
  const district=id=>{
    const record=entries.get(id);assert(record);
    const g=load(join(root,'districts',id+'.json'),record);
    assert(g.district===id&&g.counts.available===sum(g.entries,q=>q.workers));
    return g;
  };
  return {data,district};
}
export function activeStudy(root,digest){
  const scan=checked(join(root,'survey.json'),digest);
  assert.deepEqual(scan.ruralTablePin.pin,approved);assert.equal(scan.inputs.od,odDigest);
  const study=load(join(root,'study.json'),scan.study);
  const services=new Map(study.fleet.map(f=>[f.key,f]));
  const active=new Map(study.rows.map(r=>[r.line,services.get(r.key)]));
  assert.equal(active.size,scan.summary.covered);assert.equal(services.size,scan.stats.groups);
  return {scan,study,active};
}
export function serviceCohorts(source,model,active){
  const links=source.rows.filter(q=>active.has(q.line));
  assert.equal(links.length,active.size);
  const keys=Map.groupBy(links,q=>pairKey(q.pairs[0].from,q.pairs[0].to));
  const evidence=new Map();
  for(const q of links){
    assert(q.pairs.length===1&&!q.protect.length);
    const [v]=q.pairs;
    assert(v.from!==v.to&&v.entry===q.stops[0].id&&v.exit===q.stops[1].id);
    evidence.set(q.line,{q,profiles:[],workers:0,events:[new Map(),new Map()]});
  }
  let ambiguous=0,noMatch=0;
  for(const {id} of source.a.manifest.districts){
    const district=model.district(id);
    for(const v of district.entries){
      const candidates=keys.get(pairKey(v.origin,v.destination));
      if(!candidates){noMatch+=v.workers;continue}
      if(candidates.length!==1){ambiguous+=v.workers;continue}
      const [q]=candidates,link=evidence.get(q.line);
      assert.equal(q.district,id);
      const i=v.origin===q.pairs[0].from?0:1;
      link.profiles.push({i,v});link.workers+=v.workers;
      applyEvents(link.events[i],v.out);applyEvents(link.events[1-i],v.back);
    }
  }
  return {links,evidence,ambiguous,noMatch};
}
export function weeklyDemand({od,root,digest,phases}){
  const source=ruralSource(od),model=phaseBook(phases);
  const {scan,active}=activeStudy(root,digest);
  const {links,evidence,ambiguous,noMatch}=serviceCohorts(source,model,active);
  const basis={},rows=[];
  for(const q of links){
    const {events,profiles,workers}=evidence.get(q.line),f=active.get(q.line);
    for(const {v} of profiles)basis[v.homeBasis]=(basis[v.homeBasis]??0)+v.workers;
    rows.push({line:q.line,key:f.key,district:q.district,workers,
      directions:events.map((stream,i)=>({from:q.stops[i].id,to:q.stops[1-i].id,...direction(stream,f)}))});
  }
  const workers=sum(rows,q=>q.workers),planned=sum(rows,q=>sum(q.directions,v=>v.weekPlans));
  assert.equal(workers+ambiguous+noMatch,model.data.summary.available);
  const stress=week.rates.map((rate,i)=>{
    const busy=q=>Math.max(...q.directions.map(d=>d.hours[i].peak));
    const over=rows.filter(q=>q.directions.some(d=>d.hours[i].exceeds));
    return {rate,max:Math.max(...rows.map(busy)),exceeds:over.length,lines:over.map(q=>q.line)};
  });
  const summary={workers,planned,onLines:rows.filter(q=>q.workers).length,ambiguous,noMatch,basis,stress};
  return {mode:'settlement-pair-only',pin:approved,ruralTablePin:scan.ruralTablePin,
    digest,phaseDigest,week,summary,rows,actualPassengers:null,actualFares:null};
}
if(import.meta.main){
  const [od,phases,root,digest,out]=process.argv.slice(2);
  assert(out,'OD PHASE_ROOT TABLE TABLE_SURVEY_SHA256 OUT');
  const proof=weeklyDemand({od,phases,root,digest});
  console.log(put(out,proof),proof.summary);
}
