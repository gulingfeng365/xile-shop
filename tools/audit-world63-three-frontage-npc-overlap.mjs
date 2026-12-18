#!/usr/bin/env node
// CITY_NATIONAL=1 node tools/audit-world63-three-frontage-npc-overlap.mjs /path/to/base [/path/to/pilot]
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
assert.equal(process.env.CITY_NATIONAL,'1');
assert.ok(process.argv[2],'give pre-frontage checkout');
const defs=[['road-1096601895',10004,13161],['road-277338719',5767,3328],['road-890730573',10633,10690]];
const ids=new Set(defs.map(x=>x[0]));
const parcel=s=>s?.split(':')[0];
const signature=q=>q?[q.room,q.x,q.y,q.entrance,...(q.door??[])]:null;
async function scan(root){
 const go=p=>import(pathToFileURL(resolve(root,p)));
 const {create,view}=await go('development/society/model.mjs');
 const {region,simulate,width,originY}=await go('site/city2d-region.js');
 const {expand}=await go('site/city2d-roam.js');
 const {wards,apartment}=await go('site/city2d-atlas.js');
 const {schools}=await go('site/city2d-schools.js');
 const {fixedWorkers}=await go('site/city2d-jobs.js');
 const r=await go('site/city2d-routine.js');
 const world=expand(region(simulate(0)),0,()=>{}),companies=view(create(0),'frontage-audit').firms;
 function pose(p,k){
  const at=Math.round((k-r.routinePhase(p,0).time+1728)*r.second);
  return r.locate(world,p,at,companies);
 }
 const fixed={},local={};
 for(let n=0;n<fixedWorkers;n++){
  const p=r.identity('civic-'+n);if(p)fixed[p.id]=[pose(p,1200),pose(p,200)].map(signature);
 }
 for(const [,i,j] of defs)for(const nearI of [i-1,i,i+1]){
  for(let slot=0;slot<r.populationPerBlock;slot++){
   const id='local-'+nearI+'-'+j+'-'+slot,p=r.identity(id);
   if(p)local[id]=[pose(p,1200),pose(p,200),pose(p,735)].map(signature);
  }
 }
 return {fixed,local,schools:schools.filter(s=>ids.has(s.id)).map(s=>s.id),
  rental:wards.map((_,i)=>apartment(i)).filter(s=>ids.has(s.id)).map(s=>s.id),
  doors:defs.map(([id,i,j])=>{const q=world.at(i*width,originY(j));return {id,room:q.lots.find(l=>l.plotId===id)?.plotId+':1',point:q.stops[id]?.slice(0,2)};})};
}
const old=await scan(process.argv[2]),next=await scan(process.argv[3]??'.');
const deltas=(a,b,first=0,end=2)=>Object.keys(a).filter(id=>JSON.stringify(a[id]?.slice(first,end))!==JSON.stringify(b[id]?.slice(first,end)));
const hits=(a,count=2)=>Object.entries(a).filter(([,v])=>v.slice(0,count).some(q=>ids.has(parcel(q?.[0])))).map(([id])=>id);
const delta={fixedHousingOrWork:deltas(old.fixed,next.fixed),localHousingOrWork:deltas(old.local,next.local),localShopping:deltas(old.local,next.local,2,3)};
assert.deepEqual(old.doors.map(e=>e.room),next.doors.map(e=>e.room));
assert.deepEqual(delta.fixedHousingOrWork,[]);
assert.deepEqual(delta.localHousingOrWork,[]);
const shopping={};
for(const id of delta.localShopping){
 const a=old.local[id][2],b=next.local[id][2];
 assert.deepEqual(a.slice(0,4),b.slice(0,4),'shopping room, indoor pose and entrance identity stay fixed');
 assert.ok(ids.has(parcel(a[0])));
 const key=parcel(a[0]);
 shopping[key]??={count:0,example:id,unchangedInsideRoom:a[0],oldExteriorDoor:a.slice(4),newExteriorDoor:b.slice(4)};
 shopping[key].count++;
}
delete delta.localShopping;
console.log(JSON.stringify({fixed:Object.keys(old.fixed).length,local:Object.keys(old.local).length,
 oldFixedResidentialOrWorkIntersection:hits(old.fixed),newFixedResidentialOrWorkIntersection:hits(next.fixed),
 oldLocalResidentialOrWorkIntersection:hits(old.local),newLocalResidentialOrWorkIntersection:hits(next.local),
 schoolIntersections:next.schools,rentalIntersections:next.rental,delta,shopping,
 doors:old.doors.map((e,i)=>({...e,newPoint:next.doors[i].point})),
 scope:'Fixed roster and sampled neighboring locals, not private saves or live presence; identity or home/work pose diffs here are distinct from movement towards a deliberately shifted shop entrance.'},null,2));
