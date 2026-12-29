// Survey the whole country for continuous corridors first. Candidate
// removals are evaluated only after these stops and connections are locked.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {metro2Dwell} from '../../../site/city2d-corridors.js';
import {alignment,buildThrough,heading,surveyCorridor} from './through-shape.mjs';
import {parentPin,precision,dist} from './station-scan.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {hydrography} from './settlement-audit.mjs';
import {hash} from './artifact.mjs';

export const rules=Object.freeze({version:4,minSpacingM:500,retainedSpacingM:315,concourseM:190,maxGapM:3500,
  directness:.76,limitM:800,maxDelayMs:75000,meanDelayMs:30000});
const read=f=>JSON.parse(readFileSync(f));
const order=(a,b)=>a<b?-1:a>b?1:0;
const sum=(items,fn)=>items.reduce((n,r)=>n+fn(r),0);
const operate=(l,x,y)=>nextMetroDeparture(l,x,y,0).rideMs;
const compiled=new WeakMap();
const timetable=l=>{
  if(!compiled.has(l))compiled.set(l,compileMetroLine(l));
  return compiled.get(l);
};
const direct=(a,b)=>dist(a.shaft,b.shaft);
const paths=(a,b)=>Math.min(...a.stations.flatMap(p=>b.stations.map(q=>direct(p,q))));
function sortStops(members){
  const all=members.flatMap(l=>l.stations);
  let best=0,x,y;
  for(const [i,a] of all.entries())for(const b of all.slice(i+1)){
    const d=direct(a,b);
    if(d>best){best=d;x=a;y=b}
  }
  if(best<2*rules.minSpacingM)return null;
  if(x.id>y.id)[x,y]=[y,x];
  const [dx,dy]=heading(x.shaft,y.shaft),at=s=>s.shaft[0]*dx+s.shaft[1]*dy;
  all.sort((a,b)=>at(a)-at(b)||order(a.id,b.id));
  const groups=[];
  for(const s of all){
    const last=groups.at(-1);
    if(!last||direct(s,last[0])>=rules.minSpacingM||
      direct(s,last[0])>=rules.retainedSpacingM&&members.some(l=>l.stations.includes(s)&&l.stations.includes(last[0])))groups.push([s]);
    else{
      if(last.length>1||direct(s,last[0])>rules.concourseM)return null;
      last.push(s);
    }
  }
  if(groups.length<3)return null;
  const pos=new Map(groups.flatMap((g,i)=>g.map(s=>[s.id,i])));
  const old=new Set();
  for(const l of members){
    const [a,b]=l.stations.map(s=>pos.get(s.id)).sort((a,b)=>a-b);
    if(a===b||b-a>3)return null;
    for(let k=a;k<b;k++)old.add(k);
  }
  let length=0,extension=0;
  for(let i=1;i<groups.length;i++){
    const d=direct(groups[i-1][0],groups[i][0]);
    if(!old.has(i-1)){
      if(d>rules.maxGapM)return null;
      extension+=d;
    }
    length+=d;
  }
  if(length*rules.directness>best||extension>sum(members,l=>l.lengthM)*.86)return null;
  return {groups,extension,length,best};
}

function arrangements(groups,loads,owners){
  let rows=[[]];
  for(const g of groups){
    const options=[g];
    if(g.length===2)options.push(g.toReversed());
    function detour([p,q]){
      if(!q)return 0;
      const l=owners.get(q.id),load=loads[l.id],from=l.stations[0]===q;
      return direct(p,q)*(load.units+(from?load.entry:load.exit)*.2);
    }
    options.sort((a,b)=>detour(a)-detour(b)||order(a[0].id,b[0].id));
    rows=rows.flatMap(prior=>options.map(q=>[...prior,q]));
  }
  return rows;
}
function reasonable(groups,owners){
  let length=0;
  for(let i=1;i<groups.length;i++){
    const d=direct(groups[i-1][0],groups[i][0]);
    if(d<rules.retainedSpacingM||d<rules.minSpacingM&&owners.get(groups[i-1][0].id)!==owners.get(groups[i][0].id))return false;
    length+=d;
  }
  return length*rules.directness<=direct(groups[0][0],groups.at(-1)[0]);
}

// The same unchanged street mouths serve all previously assigned doors.
// Add the exact difference in station circulation to their sealed maxima.
// Rounding a survey millimetre must not buy extra walking distance.
export function throughBenefits(members,line,loads){
  const next=timetable(line),served=new Map();
  for(const s of line.stations)for(const g of [s,...s.exits??[]])served.set(g.id,{s,g});
  const service=[];
  for(const raw of members){
    const prev=timetable(raw),load=loads[raw.id],gates=[];
    let delta=0;
    for(const [i,old] of raw.stations.entries()){
      const {s,g}=served.get(old.id);
      assert.deepEqual(g.point,old.point);assert.deepEqual(g.shaft,old.shaft);
      assert.equal(g.plotId,old.plotId);
      const walk=routeMetres(g.access)-routeMetres(old.access),depth=g.depthM-old.depthM;
      const margin=walk+depth,max=(i?load.exit:load.entry)+margin;
      if(max>rules.limitM-.001&&margin>1e-6)return null;
      delta+=(walk/1.4+depth/2+(g.galleryDepthM?4:0))*1000;
      gates.push({id:s.id,max:precision(max)});
    }
    const [a,b]=raw.stations.map(q=>q.id),[x,y]=gates.map(q=>q.id);
    if(x===y)return null;
    const change=delta+(next.headwayMs-prev.headwayMs)/2;
    const out=Math.ceil(change+operate(next,x,y)-operate(prev,a,b));
    const back=Math.ceil(change+operate(next,y,x)-operate(prev,b,a));
    if(Math.max(out,back)>rules.maxDelayMs)return null;
    service.push({old:raw.id,...load,maxEntryM:gates[0].max,maxExitM:gates[1].max,out,back});
  }
  const units=sum(service,r=>r.units),homes=sum(service,r=>r.homes);
  const delayMs=Math.ceil(sum(service,r=>r.units*(r.out+r.back))/(2*units));
  const meanLossMs=Math.ceil(sum(service,r=>r.units*(Math.max(0,r.out)+Math.max(0,r.back)))/(2*units));
  if(meanLossMs>rules.meanDelayMs)return null;
  const priorFleet=sum(members,l=>timetable(l).vehicles.length);
  // Price the extra trainsets against published, allocated trip demand.
  // Never incur the cost of several extra empty trains for a sparse path.
  const fleet=next.vehicles.length,passengers=sum(service,r=>r.passengers);
  if(fleet>priorFleet+Math.floor(passengers/160))return null;
  return {units,homes,delayMs,meanLossMs,passengers,priorFleet,fleet,headwayMs:next.headwayMs,service};
}

function fit(groups,shape,levels,members,loads){
  const min=Math.min(...members.map(l=>timetable(l).headwayMs));
  const urban=members.some(l=>l.id.startsWith('xlr-local-'));
  const preferred=urban?180000:300000;
  const first=levels[0];
  const base=buildThrough(groups,shape,first,86400000);
  // Determine unslacked running time without laying out a trial fleet.
  const schedule=timetable(base);
  const firstId=schedule.stations[0].id,lastId=schedule.stations.at(-1).id;
  const unslacked=operate(schedule,firstId,lastId)+operate(schedule,lastId,firstId)+2*metro2Dwell/50;
  const start=Math.max(2,Math.ceil(unslacked/(min+7000)));
  const ceil=Math.max(start,Math.ceil(unslacked/Math.max(125000,preferred*.73)));
  for(let count=start;count<=ceil;count++){
    const headway=Math.floor(unslacked/count);
    if(headway<110000)break;
    const raw={...base,headwayMs:headway};
    let report;
    try{report=throughBenefits(members,raw,loads)}
    catch(e){if(e.message==='unsafe metro separation')continue;throw e}
    if(!report||report.headwayMs>min+7100)continue;
    return {line:raw,report};
  }
  return null;
}
function eligible(members){
  return members.length>=2&&members.some(l=>l.lengthM<3500);
}
function candidate(members,loads){
  if(!eligible(members))return null;
  const proposed=sortStops(members);
  if(!proposed)return null;
  const {groups,extension,length,best}=proposed;
  const before=sum(members,l=>l.lengthM);
  const passengers=sum(members,l=>loads[l.id].passengers);
  const score=extension/length+2*(1-best/length)+.1*(length/before-1)-
    .035*Math.log2(1+passengers)-.22*members.length-.1*Number(members.some(l=>l.lengthM<1000));
  return {members,groups,score,key:members.map(l=>l.id).sort().join('/')};
}
function options(shard,loads,locked){
  const all=new Map();
  for(const l of shard.metro.lines){
    if(!loads[l.id]||locked.has(l.id))continue;
    all.set(l.id,{members:[l],line:l});
  }
  return all;
}
export function designDistrict(shard,loads,{boundary,water,locked=new Set()}){
  const corridors=surveyCorridor(boundary,water,shard),active=options(shard,loads,locked);
  const originals=shard.metro.lines,owners=new Map(originals.flatMap(l=>l.stations.map(s=>[s.id,l])));
  const proposed=new Map(originals.map(l=>[l.id,l])),queue=[];
  const stats={near:0,aligned:0,curve:0,clear:0,scheduled:0};
  function add(a,b){
    if(paths(a.line,b.line)>rules.maxGapM+rules.concourseM)return;
    stats.near++;
    const members=[...a.members,...b.members].sort((a,b)=>order(a.id,b.id));
    const q=candidate(members,loads);
    if(!q)return;
    stats.aligned++;queue.push({...q,a,b});
  }
  const initial=[...active.values()];
  for(const [i,a] of initial.entries())for(const b of initial.slice(i+1))add(a,b);
  const sort=()=>queue.sort((a,b)=>b.score-a.score||order(b.key,a.key));
  sort();
  while(queue.length){
    const {a,b,members,groups}=queue.pop();
    if(!active.has(a.line.id)||!active.has(b.line.id))continue;
    const others=[...proposed.values()].filter(l=>l!==a.line&&l!==b.line);
    let option;
    for(const stops of arrangements(groups,loads,owners)){
      if(!reasonable(stops,owners))continue;
      const shape=alignment(stops);
      if(!shape)continue;
      stats.curve++;
      const levels=corridors(stops,shape,others);
      if(!levels)continue;
      stats.clear++;
      option=fit(stops,shape,levels,members,loads);
      if(!option)continue;
      option.groups=stops;
      break;
    }
    if(!option)continue;
    stats.scheduled++;
    const next={...option,members};
    for(const q of [a,b]){active.delete(q.line.id);proposed.delete(q.line.id)}
    for(const previous of active.values())add(previous,next);
    active.set(next.line.id,next);proposed.set(next.line.id,next.line);
    sort();
  }
  const routes=[];
  for(const q of active.values())if(q.members.length>1){
    const {members,groups,line,report}=q;
    const route={district:shard.district,members:members.map(l=>l.id),
      stops:groups.map(g=>g.map(s=>s.id)),depthM:line.depthM,headwayMs:line.headwayMs};
    routes.push({route,line,report});
  }
  return {stats,routes};
}
export function totalReports(rows){
  return {districts:new Set(rows.map(q=>q.route.district)).size,lines:rows.length,
    members:sum(rows,q=>q.route.members.length),stations:sum(rows,q=>q.route.stops.length),
    gates:sum(rows,q=>q.route.members.length*2),longest:Math.max(...rows.map(q=>q.route.stops.length)),
    maxM:Math.round(Math.max(...rows.map(q=>q.lengthM))),meanM:Math.round(sum(rows,q=>q.lengthM)/rows.length),
    ...Object.fromEntries(['units','homes','priorFleet','fleet'].map(k=>[k,sum(rows,q=>q.report[k])])),
    meanDelayMs:Math.round(sum(rows,q=>q.report.units*q.report.delayMs)/sum(rows,q=>q.report.units))};
}
if(import.meta.main){
  const [input,path,subset]=process.argv.slice(2);
  const demand=read(input),c=surveyInput(),water=hydrography();
  assert.deepEqual(demand.parent,parentPin);
  const locked=new Set(process.env.FROZEN_LINES?read(process.env.FROZEN_LINES):[]);
  const rows=[],sums={};
  for(const {id} of c.artifact.manifest.districts){
    if(subset&&!id.includes(subset))continue;
    const {stats,routes}=designDistrict(c.artifact.district(id),demand.districts[id],
      {water,boundary:c.boundaries.get(id),locked});
    for(const [key,n] of Object.entries(stats))sums[key]=(sums[key]??0)+n;
    for(const {route,line,report} of routes)rows.push({route,report,id:line.id,lengthM:precision(line.lengthM)});
    if(routes.length)console.error(id,routes.length,rows.length);
  }
  const data={parent:parentPin,demandHash:hash(demand),rules,rows,stats:sums,summary:totalReports(rows)};
  writeFileSync(path,JSON.stringify(data)+'\n',{flag:'wx'});
  console.log({stats:sums,summary:data.summary});
}
