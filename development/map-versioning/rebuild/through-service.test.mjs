import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {hash,readArtifact} from './artifact.mjs';
import {parentPin} from './station-scan.mjs';
import {joinBranches} from './through-edit.mjs';
import {cityRow} from './through-city.mjs';
import {throughBenefits,rules} from './through-plan.mjs';
import {checkRealignment} from './rail-finalize.mjs';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {metre} from '../../../site/city2d-grid.js';

const read=n=>JSON.parse(readFileSync(new URL('review/stations/'+n+'.json',import.meta.url)));
const parent=readArtifact(join(import.meta.dirname,'candidate'),parentPin);
const {plan}=read('plan'),demand=read('demand');
const longest=plan.through.reduce((a,b)=>a.stops.length>=b.stops.length?a:b);
const local=plan.through.find(r=>r.stops.some(p=>p.length>1));

test('the sealed extension plan has no competing claim on an old or retired service',()=>{
 assert.deepEqual(plan.parent,parentPin);
 assert.deepEqual(plan.extensionRules,rules);
 assert.equal(hash(demand),plan.demandHash);
 const previous=new Set(parent.manifest.districts.flatMap(r=>r.lines));
 const touched=new Set(plan.decisions.map(d=>d.line));
 assert.equal(touched.size,plan.decisions.length);
 const next=new Set(plan.crossTown.map(q=>q.id));
 for(const route of plan.through){
  assert(!next.has(route.id)&&!previous.has(route.id));
  next.add(route.id);
  for(const id of route.members){
   assert(previous.has(id)&&!touched.has(id),id);
   touched.add(id);
  }
 }
 for(const d of plan.decisions)if(d.service.line)assert(!touched.has(d.service.line));
});

test('a long corridor keeps both street mouths of every branch and measured two-way service',()=>{
 const {district,id}=longest,loads=demand.districts[district],raw=parent.district(district);
 assert(longest.stops.length>11&&longest.members.length>6);
 const {mapping,shard,service:[change]}=joinBranches(raw,[longest],{loads});
 const line=compileMetroLine(shard.metro.lines.find(l=>l.id===id));
 assert(line.lengthM>16000&&line.stations.length===longest.stops.length);
 assert.equal(change.service.length,mapping.size);
 const stops=new Map(line.stations.flatMap(s=>[s,...s.exits].map(g=>[g.id,s])));
 for(const [prior,{line:next,entryId,exitId}] of mapping){
  assert.equal(next,line.id);
  const origin=stops.get(entryId),destination=stops.get(exitId);
  assert(origin&&destination&&origin!==destination);
  const row=change.service.find(r=>r.old===prior);
  assert(row.maxEntryM<=800&&row.maxExitM<=800&&row.out<=75000&&row.back<=75000);
  for(const [a,b] of [[origin,destination],[destination,origin]]){
   const ride=nextMetroDeparture(line,a.id,b.id,0);
   assert(ride.rideMs>0&&ride.waitMs<=line.headwayMs);
  }
 }
});

test('lost, duplicate and foreign entrances or conflicting branch claims cannot pass as a through line',()=>{
 const raw=parent.district(local.district);
 const bad=structuredClone(local),pair=bad.stops.find(g=>g.length===2);
 pair.pop();
 assert.throws(()=>joinBranches(raw,[bad]),/lost street entrance/);
 pair.push(pair[0]);
 assert.throws(()=>joinBranches(raw,[bad]));
 assert.throws(()=>joinBranches(raw,[{...local,district:'elsewhere'}]));
 assert.throws(()=>joinBranches(raw,[local,local]));
 const {shard}=joinBranches(raw,[local]),line=shard.metro.lines.find(l=>l.id===local.id);
 const members=local.members.map(id=>raw.metro.lines.find(q=>q.id===id));
 const loads=demand.districts[local.district];
 const separated=structuredClone(line);
 separated.stations[0].point[0]+=metre;
 assert.throws(()=>throughBenefits(members,separated,loads));
});

test('a new urban line cannot reuse a shaft, change cities or combine two districts',()=>{
 const spec=plan.crossTown.find(q=>q.district==='YD-XL-XLC-YX'),raw=parent.district(spec.district);
 const {line}=cityRow(raw,spec);
 assert.equal(line.stations.length,20);
 assert.equal(line.stations.reduce((n,s)=>n+1+(s.exits?.length??0),0),35);
 const duplicate=structuredClone(spec);
 duplicate.plots[1]=duplicate.plots[0];
 assert.throws(()=>cityRow(raw,duplicate));
 assert.throws(()=>cityRow(raw,{...spec,district:'YD-BC-01-D01'}));
});

test('removing a nearby obstruction may shorten a transfer but cannot change its ends, depth or add a detour',()=>{
 const stations=[{id:'a',shaft:[0,0]},{id:'b',shaft:[metre*20,0]}];
 const shard={district:'local',metro:{lines:[{stations}]}};
 const direct={a:'a',b:'b',viaM:12},bent={...direct,via:[[10*metre,metre]]};
 assert.equal(checkRealignment(shard,[bent],[direct])[0].to,20);
 for(const other of [bent,{...direct,a:'b',b:'a'},{...direct,viaM:24}])
  assert.throws(()=>checkRealignment(shard,[direct],[other]));
});
