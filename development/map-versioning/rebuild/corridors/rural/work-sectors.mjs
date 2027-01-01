// Keep employment sectors for comparing representative public work
// entrances. A settlement's assigned posts are never proof of a vacancy,
// a particular employer, a work address or an individual's attendance.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {load,put} from '../../artifact.mjs';
import {checked} from '../evidence.mjs';
import {openingFixture} from './opening.mjs';
import {week,workEvents} from './phases.mjs';
import {phaseBook,phaseDigest,applyEvents,sum} from './weekly.mjs';
import {industries} from '../../../../../site/city2d-jobs.js';

const bins=()=>Array.from(industries,()=>0);
const list=q=>[...q].sort(([a],[b])=>a-b);
const fold=streams=>{
  const m=new Map();
  for(const s of streams)applyEvents(m,s);
  return list(m);
};
const key=(from,to)=>from+'>'+to;
export function sectorsOfWeek({row,d,book,state,epoch},base){
  assert.equal(base.district,d.district);assert.equal(base.source,row.digest);
  assert.equal(base.opening,state.openingSha);assert.equal(book.places.length,d.places.length);
  const groups=new Map(),workers=bins();
  const places=d.places.map(p=>({id:p.id,jobs:p.jobs,assigned:bins(),visiting:bins(),outgoing:bins()}));
  const pairs=new Map();
  for(const [k,p] of d.places.entries()){
    const {first}=book.places[k];
    for(let i=first;i<first+p.population;i++){
      const rank=book.assignment[i];if(rank<0)continue;
      const sector=book.sector[rank],target=book.sites[rank],work=places[target];
      assert(work&&industries[sector]);work.assigned[sector]++;
      if(k===target)continue;
      // This exact model generated reciprocal exchanges, not a ticket
      // survey. A later model with other rules requires its own review.
      assert(rank<book.posts&&!book.fixed[rank]&&sector!==10&&rank%8===0);
      const id=key(p.id,work.id);
      if(!groups.has(id))groups.set(id,new Map());
      const bySector=groups.get(id);
      if(!bySector.has(sector))bySector.set(sector,{sector,workers:0,out:new Map(),back:new Map()});
      const v=bySector.get(sector);
      v.workers++;workers[sector]++;work.visiting[sector]++;places[k].outgoing[sector]++;
      if(!pairs.has(id)){
        const pair=base.entries.find(q=>!q.field&&key(q.origin,q.destination)===id);
        assert(pair&&pair.walkMinutes<=75);pairs.set(id,pair);
      }
      const {walkMinutes}=pairs.get(id);
      const q=state.range(i,1);
      assert(q.plan.policy==='current-phase-v3-staggered-planned-activities');
      q.plan.forEach((local,phase,bounds,activation)=>{
        assert.equal(local,0);
        workEvents(phase,bounds,walkMinutes,epoch,activation,(i,m)=>{
          const events=i?v.back:v.out;events.set(m,(events.get(m)??0)+1);
        });
      });
    }
  }
  assert.equal(sum(workers,n=>n),base.counts.interSettlement);
  assert.equal(sum(places,p=>sum(p.assigned,n=>n)),row.employed);
  assert.equal(groups.size,base.entries.length);
  for(const place of places){
    assert(sum(place.assigned,n=>n)<=place.jobs);
    assert.equal(sum(place.outgoing,n=>n),sum(place.visiting,n=>n));
  }
  const entries=base.entries.map(({origin,destination,workers,out,back})=>{
    const id=key(origin,destination);
    assert.equal(pairs.get(key(destination,origin)).workers,workers);
    const sectors=[...groups.get(id).values()].sort((a,b)=>a.sector-b.sector)
      .map(g=>({...g,out:list(g.out),back:list(g.back)}));
    assert.equal(sum(sectors,q=>q.workers),workers);
    assert.deepEqual(fold(sectors.map(q=>q.out)),out);
    assert.deepEqual(fold(sectors.map(q=>q.back)),back);
    return {origin,destination,sectors};
  });
  return {district:d.district,workers,entries,places};
}
export async function projectSectors(phases,out,{limit=296,progress=()=>{}}={}){
  const base=phaseBook(phases),input=await openingFixture();
  assert(Number.isSafeInteger(limit)&&limit>=1&&limit<=296);
  mkdirSync(out,{mode:0o700});mkdirSync(join(out,'districts'),{mode:0o700});
  const districts=[],workers=bins();
  for(let i=0;i<limit;i++){
    const d=await input.district(i),district=d.row.district;
    const report=sectorsOfWeek(d,base.district(district));
    districts.push({district,...put(join(out,'districts',district+'.json'),report)});
    workers.forEach((_,k)=>workers[k]+=report.workers[k]);
    progress(i+1,district,workers);
  }
  const complete=limit===296;
  if(complete)assert.equal(sum(workers,q=>q),base.data.summary.interSettlement);
  const proof={mode:'anonymous-sector-approaches',complete,phaseDigest,week,workers,districts,
    sectors:industries.map(v=>v.name),actualWorkDoors:null,actualTrips:null,formalWrites:0};
  return {...put(join(out,'manifest.json'),proof),workers};
}
export function readSectors(root,digest){
  const head=checked(join(root,'manifest.json'),digest),lookup=new Map(head.districts.map(q=>[q.district,q]));
  assert(head.complete&&head.phaseDigest===phaseDigest&&!head.formalWrites&&head.actualWorkDoors===null);
  assert.deepEqual(head.week,week);assert.equal(lookup.size,296);
  assert.deepEqual(head.sectors,industries.map(v=>v.name));
  const district=id=>{
    const ref=lookup.get(id);assert(ref);
    const q=load(join(root,'districts',id+'.json'),ref);assert.equal(q.district,id);
    return q;
  };
  return {head,district};
}
if(import.meta.main){
  const [phases,out,n]=process.argv.slice(2);assert(out,'PHASE_ROOT OUTPUT [limit]');
  console.log(await projectSectors(phases,out,{limit:n?+n:296,progress:(i,id,workers)=>{
    if(i<4||i%20===0||i===296)console.error(new Date().toISOString(),i,id,sum(workers,n=>n));
  }}));
}
