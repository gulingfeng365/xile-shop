// Directional employment opportunity from the original station pair.
// C38 does not specify a worker-to-employer commute. Keep the physical
// inventory, accessible openings and a bounded contestable scenario apart.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {readBlock} from '../../../../site/city2d-rebuild-district.js';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {routingContext} from '../station-metrics.mjs';
import {precision,dist} from '../station-scan.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {servicePath} from './journey.mjs';
import {tariff} from './fare.mjs';

export function workplaces(area){
  const {shard}=area,tags=shard.specs.map(s=>s.workstations>0),doors=[];
  const use=i=>tags[i<0?shard.legacy[-i-1][1]:i];
  for(const p of shard.places)for(const r of p.blocks)if(r[5].some(use)||r[6].some(use))
    for(const lot of readBlock(shard,p,r).lots)if(lot.spec.workstations>0)doors.push(lot);
  return doors;
}
const sum=(items,f)=>items.reduce((n,v)=>n+f(v),0);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const normal=id=>id.replace(/^xlr-/,'');
export function jobSurvey(area,ctx,row,sites,fares){
  const raw=area.lines.get(row.line),[from,to]=raw.stations;
  const near=sites.filter(q=>dist(q.point,to.point)<=500);
  const found=row.commute[1];
  assert.equal(near.length,found.workBuildings);
  assert.equal(sum(near,q=>q.spec.workstations),found.workstations);
  const option={mode:'metro',lines:[row.line],entry:from.id,exit:to.id};
  const visit=servicePath(ctx,option,fares),reachable=[];
  for(const lot of near){
    const out=visit(from,lot),back=visit(lot,from,true);
    if(!out||!back)continue;
    const {id,spec}=lot;
    reachable.push({door:id,places:spec.workstations,type:spec.type,
      gateMs:Math.ceil((out.expectedMs+back.expectedMs)/2),
      approachM:precision(Math.max(out.exitM,back.entryM))});
  }
  reachable.sort((a,b)=>a.gateMs-b.gateMs||compare(a.door,b.door));
  const eligible=!row.protect.length&&Number.isFinite(row.employedScale);
  return {district:row.district,line:row.line,from:from.id,to:to.id,checked:near.length,
    inventory:found.workstations,accessible:sum(reachable,q=>q.places),
    target:eligible?Math.floor(row.employedScale):null,reachable,allocated:[]};
}

// Rival uses share one stock of jobs in a district. Give the scarcest
// catchments first choice and reduce each physical building exactly once.
// Fractional estimates are rounded down. Never assign real people.
export function competition(rows){
  const available=new Map(),byDoor=new Map();
  for(const r of rows)for(const q of r.reachable){
    assert(q.places>0&&Number.isSafeInteger(q.places));
    if(available.has(q.door))assert.equal(available.get(q.door),q.places);
    else available.set(q.door,q.places);
  }
  const total=sum([...available.values()],v=>v);
  const order=rows.filter(r=>r.target>0).sort((a,b)=>a.accessible/a.target-b.accessible/b.target||
    compare(normal(a.line),normal(b.line)));
  for(const r of order){
    let n=r.target;
    for(const q of r.reachable){
      const use=Math.min(n,available.get(q.door));
      if(!use)continue;
      available.set(q.door,available.get(q.door)-use);
      r.allocated.push([q.door,use]);n-=use;
      byDoor.set(q.door,(byDoor.get(q.door)??0)+use);
      if(n===0)break;
    }
  }
  const assigned=sum([...byDoor.values()],v=>v);
  assert.equal(total-assigned,sum([...available.values()],v=>v));
  return {places:total,assigned,employers:available.size,matched:byDoor.size};
}

export async function employment(source,screen,progress=()=>{}){
  const world=retainedWorld(source.artifact),water=hydrography(),fares=await tariff(),rows=[];
  const totals={places:0,assigned:0,employers:0,matched:0};
  for(const [district,list] of Map.groupBy(screen.rows,r=>r.district)){
    const area=source.district(district);
    const ctx=routingContext(area.shard,world,water,{pin:area.pin}),sites=workplaces(area);
    const checked=list.map(r=>jobSurvey(area,ctx,r,sites,fares));
    const counts=competition(checked);
    for(const k of Object.keys(totals))totals[k]+=counts[k];
    rows.push(...checked);progress({district,lines:rows.length});
  }
  const summary={lines:rows.length,nearJobs:rows.filter(r=>r.inventory).length,
    confirmed:rows.filter(r=>r.accessible).length,weighted:rows.filter(r=>r.allocated.length).length,
    directions:2*sum(rows,r=>r.checked),unique:totals};
  return {mode:'unassigned-workplace-scenario',pin:source.pin,screenHash,tariff:fares.digest,summary,rows};
}
if(import.meta.main){
  const [doors,housing,screen,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/workplaces.mjs DOORS TWO_STOPS SCREEN OUT');
  let n=0;
  const report=await employment(corridorSource(doors,housing),reviewedScreen(screen),q=>{
    if(++n%20===0)console.error(q);
  });
  put(out,report);console.log({digest:hash(report),...report.summary});
}
