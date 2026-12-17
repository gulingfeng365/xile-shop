#!/usr/bin/env node
// CITY_NATIONAL=1 node tools/audit-world63-commute-administration.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pixelsPerKm,metresFor} from '../site/city2d-grid.js';
import {areaAt} from '../site/city2d-atlas.js';
import {fixedWorkers} from '../site/city2d-jobs.js';
import {identity,routinePhase,locate,second,day,sidewalk,routineScene} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const geo=JSON.parse(readFileSync(new URL('../design/world/administrative-boundaries.geojson',import.meta.url)));
assert.equal(geo.localFrame,'XL-KM-SE-1');
const input=geo.features.filter(g=>g.properties.tier==='district');
assert.equal(input.length,296);
function contains([x,y],ring){
 let inside=false;
 for(let i=1;i<ring.length;i++){
  const [ax,ay]=ring[i-1],[bx,by]=ring[i];
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside;
}
const areas=input.map(g=>({...g.properties,polygons:g.geometry.type==='MultiPolygon'?g.geometry.coordinates:[g.geometry.coordinates]}));
function administrative(xy){
 if(!xy)return [];
 const km=xy.map(v=>v/pixelsPerKm);
 return areas.filter(a=>a.polygons.some(([ring,...holes])=>contains(km,ring)&&!holes.some(h=>contains(km,h))));
}
const companies=view(create(0),'audit-reader').firms;
const map=expand(region(simulate(0)),0,()=>{});
const clock=(p,k,days=0)=>Math.round((k-routinePhase(p,0).time+1728)*second)+days*day;
const props=({id,parentId,name})=>({id,parentId,name});
const totals={workers:0,knownEndpoints:0,sameAdministrativeDistrict:0,crossDistrictSameCity:0,crossCity:0,indeterminate:0};
const crossing=[];
for(let index=0;index<fixedWorkers;index++){
 const p=identity('civic-'+index);if(!p)continue;
 totals.workers++;
 const home=locate(map,p,clock(p,1200),companies),office=locate(map,p,clock(p,260),companies);
 const [a,b]=[administrative(home?.door),administrative(office?.door)];
 if(a.length!==1||b.length!==1||home?.room==='street'||office?.room==='street'){
  totals.indeterminate++;continue;
 }
 totals.knownEndpoints++;
 if(a[0].id===b[0].id){totals.sameAdministrativeDistrict++;continue;}
 const key=a[0].parentId===b[0].parentId?'crossDistrictSameCity':'crossCity';
 totals[key]++;
 crossing.push({id:p.id,name:p.name,home:props(a[0]),office:props(b[0]),directWalkingMetres:metresFor(sidewalk(map,home.door,office.door).total)});
}

const p=identity('civic-268'),profile=companies[p.firm].crew[p.slot];
assert.equal(profile.id,p.id);
const witness=[];
for(const d of [0,1,6]){
 const home=locate(map,p,clock(p,1200,d),companies),ready=locate(map,p,clock(p,62.999,d),companies),
  office=locate(map,p,clock(p,63.1,d),companies);
 assert.ok(home?.door&&office?.door&&ready?.room==='street');
 const tile=map.at(...office.door),path=sidewalk(map,home.door,office.door);
 assert.ok(path.total>0);
 const categoriesOnPath=new Set();
 const gap=Math.hypot(ready.x-office.door[0],ready.y-office.door[1]);
 assert.ok(gap<.08);
 for(let i=1;i<path.pts.length;i++){
  const [x,y]=path.pts[i-1],[u,v]=path.pts[i],n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
  for(let j=0;j<=n;j++){
   const point=[x+(u-x)*j/n,y+(v-y)*j/n];
   assert.equal(blocker('street',...point,map,true),undefined);
   const district=administrative(point);
   assert.equal(district.length,1);
   categoriesOnPath.add(district[0].id);
  }
 }
 assert.equal(routineScene(map,[tile],office.room,companies,clock(p,260,d),{},0).filter(q=>q.id===p.id).length,1);
 const ward=xy=>areaAt(column(xy[0]),row(xy[1]))?.name;
 witness.push({daysAfterFirstSample:d,home:home.room,office:office.room,homeAtlasWard:ward(home.door),officeAtlasWard:ward(office.door),
  homeAdministrative:administrative(home.door).map(props),officeAdministrative:administrative(office.door).map(props),
  pathAdministrativeDistrictIds:[...categoriesOnPath],continuousInboundMetres:+metresFor(path.total).toFixed(3),lastDoorGapMetres:+metresFor(gap).toFixed(4)});
}
assert.notEqual(witness[0].homeAtlasWard,witness[0].officeAtlasWard);
assert.deepEqual(witness[0].homeAdministrative,witness[0].officeAdministrative);
for(const obs of witness)assert.deepEqual(obs.pathAdministrativeDistrictIds,obs.homeAdministrative.map(a=>a.id));
console.log(JSON.stringify({geography:{version:geo.version,projectStatus:geo.status,frame:geo.localFrame},
 totals,crossing,witness:{id:p.id,name:p.name,occupation:p.job,projection:witness},
 scope:'Fixed roster profiles with static shifts in an isolated seeded model, not the national population. This is a spatial join against design administrative polygons, not a deployed boundary consumer. Atlas wards are labels, not legal districts. Existing home/office observations and collision checks do not prove passenger or employment migration records.'},null,2));
