// Project a complete seven-day policy window only after the staggered
// v6590 handover. Report inter-settlement assigned work only, aggregated
// by settlement pair and model minute. Never infer trips from households,
// salaries, enrolment, shopping quotas, station capacity or local jobs.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {put} from '../../artifact.mjs';
import {openingFixture,openingInputs} from './opening.mjs';

export const week=Object.freeze({day:31,days:7,minutes:10080,unit:'world-minute',rates:[1.5,50]});
const add=(m,k)=>m.set(k,(m.get(k)??0)+1);
const series=q=>[...q].sort(([a],[b])=>a-b);
const sum=(q,f)=>q.reduce((n,v)=>n+f(v),0);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);

export function workEvents(fn,bounds,walk,epoch,activation,onTrip){
  assert.equal(bounds.length,30);
  const [out,start,end,back]=bounds.slice(-4);
  assert([out,start,end,back].every(t=>Number.isSafeInteger(t)&&t>=0&&t<1440));
  assert.equal((start-out+1440)%1440,walk);
  assert.equal((back-end+1440)%1440,walk);
  assert([420,480].includes((end-start+1440)%1440));
  const begin=epoch+(week.day-1)*86400000;
  assert(activation<begin-60_000);
  const phase=m=>fn(week.day+Math.floor(m/1440),(m%1440+1440)%1440,begin+m*60_000);
  for(let d=0;d<week.days;d++){
    const a=d*1440+out,b=d*1440+end;
    // Require the actual adjacent plannedWork transition. Planned
    // shopping, leisure and return-from-study have identical travel codes.
    if(phase(a)===1&&phase(a+walk-1)===1&&phase(a+walk)===2)onTrip(0,a);
    if(phase(b-1)===2&&phase(b)===3&&phase(b+walk-1)===3)onTrip(1,b);
  }
}

export function districtPhases({row,d,book,state,roster,epoch,openingWorldMs}){
  const counts={people:d.population,posts:0,sameSettlement:0,interSettlement:0,unreachable:0,
    available:0,pairs:0,outbound:0,inbound:0};
  const flows=new Map();
  let position=0;
  for(const [k,p] of d.places.entries()){
    const {first}=book.places[k];
    assert.equal(first,position);position+=p.population;
    for(let i=first;i<position;i++){
      const rank=book.assignment[i];
      if(rank<0)continue;
      counts.posts++;
      const target=book.sites[rank];
      if(k===target){counts.sameSettlement++;continue}
      const q=roster.routeFor(book,k,rank,i,false);
      assert(q.simulated&&q.formal===false&&q.origin===p.id&&q.destination===d.places[target].id);
      counts.interSettlement++;
      if(!q.reachable){counts.unreachable++;continue}
      assert(q.mode==='walk'&&point(q.home)&&point(q.work)&&q.walkMinutes>0);
      // All staff in the same sector type and pair use the same model
      // catchments. Store neither an employee key nor an individual pin.
      const kind=Number(book.sector[rank]===10),key=[k,target,kind].join('/');
      if(!flows.has(key))flows.set(key,{
        origin:q.origin,destination:q.destination,field:!!kind,links:q.links,
        home:q.home,work:q.work,homeBasis:q.homeBasis,workBasis:q.workBasis,
        walkMinutes:q.walkMinutes,workers:0,opening:Array(10).fill(0),
        out:new Map(),back:new Map()
      });
      const group=flows.get(key);
      assert.deepEqual(q.home,group.home);assert.deepEqual(q.work,group.work);
      assert.equal(q.walkMinutes,group.walkMinutes);
      counts.available++;group.workers++;
      const snapshot=state.range(i,1);
      assert.equal(snapshot.plan.policy,'current-phase-v3-staggered-planned-activities');
      assert.equal(snapshot.plan.first,i);assert.equal(snapshot.phase.length,1);
      let n=0;
      snapshot.plan.forEach((local,phase,bounds,activation)=>{
        n++;
        assert.equal(local,0);
        const start=phase(30,961,openingWorldMs);
        assert.equal(start,snapshot.phase[0],'opening activity mismatch');
        group.opening[start]++;
        workEvents(phase,bounds,q.walkMinutes,epoch,activation,(direction,time)=>{
          add(direction?group.back:group.out,time);
          if(direction)counts.inbound++;else counts.outbound++;
        });
      });
      assert.equal(n,1);
    }
  }
  assert.equal(position,d.population);assert.equal(counts.posts,row.employed);
  assert.equal(counts.available+counts.unreachable,counts.interSettlement);
  assert.equal(counts.interSettlement+counts.sameSettlement,counts.posts);
  counts.pairs=flows.size;
  const entries=[...flows.values()].map(g=>({...g,out:series(g.out),back:series(g.back)}));
  assert.equal(sum(entries,q=>sum(q.out,e=>e[1])),counts.outbound);
  assert.equal(sum(entries,q=>sum(q.back,e=>e[1])),counts.inbound);
  return {district:d.district,city:d.city,source:row.digest,opening:state.openingSha,counts,entries};
}
export async function projectWorkWeek(out,{limit=296,progress=()=>{}}={}){
  const input=await openingFixture();
  assert(Number.isSafeInteger(limit)&&limit>0&&limit<=296);
  mkdirSync(out,{mode:0o700});mkdirSync(join(out,'districts'),{mode:0o700});
  const districts=[],summary={};
  for(let i=0;i<limit;i++){
    const result=districtPhases(await input.district(i)),{district,counts}=result;
    for(const [k,n] of Object.entries(counts))summary[k]=(summary[k]??0)+n;
    const ref=put(join(out,'districts',district+'.json'),result);
    districts.push({district,counts,...ref});
    progress(i+1,district,summary);
  }
  const complete=limit===296;
  if(complete)assert.equal(summary.people,25_000_000);
  const evidence={mode:'anonymous-model-planned-work',complete,week,openingInputs,districts,summary,
    sourceTransport:'simulated-walking',actualAttendance:null,actualTrips:null,fares:null,formalWrites:0};
  return {...put(join(out,'manifest.json'),evidence),summary};
}
if(import.meta.main){
  const [out,n]=process.argv.slice(2);
  assert(out,'MODEL_FIXTURE=... CITY_NATIONAL=1 node corridors/rural/phases.mjs OUT [limit]');
  const result=await projectWorkWeek(out,{limit:n?+n:296,progress:(k,id,q)=>{
    if(k<4||k%20===0||k===296)console.error(new Date().toISOString(),k,id,q.people,q.posts,q.available,q.outbound);
  }});
  console.log(result);
}
