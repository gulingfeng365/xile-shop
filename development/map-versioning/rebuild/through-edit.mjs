// Apply the public line/station crosswalk in one pass. A merged stop can
// still have both of its old street gates, even when the outward and return
// journey use different mouths. Route selectors keep those actual gate ids.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {hash,put} from './artifact.mjs';
import {parentPin} from './station-scan.mjs';
import {alignment,buildThrough,surveyCorridor} from './through-shape.mjs';
import {throughBenefits,rules} from './through-plan.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {hydrography} from './settlement-audit.mjs';

function routeParts(current,d){
  const {district,members,stops,depthM,headwayMs,id}=d;
  assert.deepEqual(d,{district,members,stops,depthM,headwayMs,id});
  assert(district===current.district&&members.length>=2&&stops.length>=3);
  const source=members.map(key=>current.metro.lines.find(l=>l.id===key));
  const gates=new Map();
  for(const line of source){
    assert(line?.id.startsWith('xlr-')&&line.district===district&&!line.undersea&&line.stations.length===2);
    for(const s of line.stations){
      assert(!s.exits?.length&&!s.hub&&!gates.has(s.id));
      gates.set(s.id,s);
    }
  }
  const groups=stops.map(ids=>{
    assert(ids.length>=1&&ids.length<=2);
    return ids.map(key=>{const g=gates.get(key);assert(g&&gates.delete(key));return g});
  });
  assert.equal(gates.size,0,'lost street entrance');
  const shape=alignment(groups);
  assert(shape,'invalid through curve');
  const line=buildThrough(groups,shape,depthM,headwayMs);
  assert.equal(line.id,id);
  return {source,groups,shape,line};
}
export function joinBranches(shard,routes,{loads,boundary,water}={}){
  if(!routes.length)return {shard,service:[],mapping:new Map()};
  const mapping=new Map(),service=[],newLines=new Map();
  const rows=routes.map(r=>routeParts(shard,r));
  for(const {source,line} of rows){
    assert(!newLines.has(line.id));newLines.set(line.id,line);
    for(const l of source){
      assert(!mapping.has(l.id));
      mapping.set(l.id,{line:line.id,entryId:l.stations[0].id,exitId:l.stations[1].id});
    }
    if(loads){
      const benefit=throughBenefits(source,line,loads);
      assert(benefit,'unverified access or running time '+line.id);
      service.push({id:line.id,...benefit});
    }
  }
  const m=shard.metro,lines=m.lines.filter(l=>!mapping.has(l.id)).concat([...newLines.values()]);
  if(boundary){
    const clearance=surveyCorridor(boundary,water,shard);
    for(const {groups,shape,line} of rows){
      const levels=clearance(groups,shape,lines.filter(l=>l.id!==line.id));
      assert(levels?.includes(line.depthM),'corridor collision after scheduling '+line.id);
    }
  }
  const regional=m.regional.map(r=>{
    const t=mapping.get(r.line);
    if(!t)return r;
    assert(['rural','local'].includes(r.kind));
    return {...r,...t};
  });
  const metro={...m,lines,regional};
  const shopping={...shard.shopping,routes:shard.shopping.routes.map(([id,...g])=>[mapping.get(id)?.line??id,...g])};
  return {shard:{...shard,metro,shopping},mapping,service};
}
export const transferTable=rows=>rows.map(q=>({...q.route,id:q.id}));
// For independent engineering review only. No pin, worker or activation.
if(import.meta.main){
  const [plan,demands,output]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p));
  const ph=read(plan),demand=read(demands);
  assert.deepEqual(ph.parent,parentPin);assert.equal(hash(demand),ph.demandHash);assert.deepEqual(ph.rules,rules);
  const {artifact,boundaries}=surveyInput(),water=hydrography();
  const byId=Map.groupBy(transferTable(ph.rows),q=>q.district);
  mkdirSync(output,{mode:0o700});
  let services=0;
  for(const {id} of artifact.manifest.districts){
    const before=artifact.district(id);
    const entry=joinBranches(before,byId.get(id)??[],{loads:demand.districts[id],boundary:boundaries.get(id),water});
    put(join(output,id+'.json'),entry.shard);services+=entry.service.length;
    byId.delete(id);
  }
  assert.equal(byId.size,0);assert.equal(services,ph.rows.length);
  console.log({services});
}
