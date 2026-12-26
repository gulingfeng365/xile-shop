import {expand} from "../site/city2d-roam.js";
import {region,simulate,width,originY,column,row} from "../site/city2d-region.js";
import {villages,wards,areaAt,apartment} from "../site/city2d-atlas.js";
import {residentialUnits,residentialCapacity} from "../site/city2d-residential-units.js";
import {blocker} from "../site/city2d-geometry.js";
import {driveSurface} from "../site/city2d-drive-ground.js";
import {pedestrianRoadPlace} from "../site/city2d-streets.js";
import {districtAtKm} from "../development/society/world63-pop-district-place-survey.mjs";
import {project,roadTier,inland} from "../site/city2d-nation.js";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
const design=JSON.parse(readFileSync("design/world/settlements.json")), kinds=new Map(design.map(x=>[x.id,x.kind])), polygons=JSON.parse(readFileSync("design/world/settlement-footprints.geojson")).features;
const groups=new Map();for(const f of polygons){const g=f.geometry,parts=g.type==="Polygon"?[g.coordinates]:g.coordinates,all=parts.flat(2),bb=[Math.min(...all.map(p=>p[0])),Math.min(...all.map(p=>p[1])),Math.max(...all.map(p=>p[0])),Math.max(...all.map(p=>p[1]))];const row={id:f.id,kind:kinds.get(f.id),parts,bb};const d=f.properties.districtId; if(!groups.has(d))groups.set(d,[]);groups.get(d).push(row)}
function inside(r,[x,y]){let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[j],[u,w]=r[i];if(a===u&&b===w)continue;if(Math.abs((x-a)*(w-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,w)-1e-9&&y<=Math.max(b,w)+1e-9)return null;if((b>y)!==(w>y)&&x<(u-a)*(y-b)/(w-b)+a)v=!v}return v}
function classification(district,point){const found=[];for(const f of groups.get(district)??[]){const [a,b,u,v]=f.bb,[x,y]=point;if(x<a||y<b||x>u||y>v)continue;for(const p of f.parts){const outer=inside(p[0],point);if(outer===null)return {kind:"unclassified",reason:"boundary"};if(!outer)continue;const holes=p.slice(1).map(r=>inside(r,point));if(holes.includes(null))return {kind:"unclassified",reason:"boundary"};if(holes.includes(true))continue;found.push(f);break}}return found.length===1?{kind:found[0].kind,id:found[0].id}:{kind:"unclassified",reason:found.length?"overlap":"outside-footprint"}}
const rows=[],stats={};

import assert from 'node:assert/strict';
import {candidateRuralHouseTile} from '../site/city2d-rural-housing.js';
import {seats} from '../site/city2d-nation-data.js';
const m=expand(region(simulate(0)),0,()=>{}), fresh=expand(region(simulate(0)),0,()=>{}), market=new Set(wards.map((_,i)=>apartment(i).id)),ids=new Set(),homes=new Set(),result=[],attempt=[];
const source=design.filter(x=>['village','hamlet','dispersed'].includes(x.kind)&&roadTier(...x.center)===0);
assert.equal(source.length,30);
const pointWithin=(p,s)=>districtAtKm(p)===s.district&&classification(s.district,p).id===s.source;
for(const d of source){const [u,v]=d.center.map(x=>x*24000),i=column(u),j=row(v),c=seats.findIndex(x=>x.id===d.cityId);let selected=0;
 for(const [dx,dy] of [[0,0],[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[1,-1],[-1,1],[1,1],[-2,0],[2,0],[0,-2],[0,2]]){
  const a=i+dx,b=j+dy,pt=[a*width+width/2,originY(b)+220],spec={city:c,i:a,j:b,source:d.id,kind:d.kind,district:d.districtId,name:d.name};if(!pointWithin(project(...pt),spec))continue;
  const t=m.at(...pt);if(!t||ids.has(t.key))continue;
  const q=candidateRuralHouseTile(t,spec,m,pointWithin);if(!q)continue;
  const r=candidateRuralHouseTile(fresh.at(...pt),spec,fresh,pointWithin);
  assert.ok(r);assert.deepEqual(q.ruralHousingCandidate,r.ruralHousingCandidate);
  assert.equal(q.rural,t.rural);assert.equal(q.roadTier,t.roadTier);assert.deepEqual(q.network,t.network);assert.deepEqual(q.streetLights,t.streetLights);
  assert.ok(t.lots.every(l=>!l.use));assert.ok(Object.entries(t.stops).every(([k,v])=>JSON.stringify(q.stops[k])===JSON.stringify(v)));assert.equal(q.ruralHousingCandidate.rightsAssigned,false);
  for(const x of q.ruralHousingCandidate.receipts){assert.ok(!market.has(x.door)&&!homes.has(x.home));homes.add(x.home);assert.ok(pointWithin(project(...x.doorPoint),spec)&&pointWithin(project(...x.landing),spec));assert.equal(x.room,'101');assert.equal(x.floor,1);assert.ok(x.footprint.every(p=>pointWithin(project(...p),spec)));assert.equal(x.kind,d.kind)}
  assert.equal(candidateRuralHouseTile(t,{...spec,kind:'main'},m,pointWithin),null);assert.equal(candidateRuralHouseTile(t,spec,m,()=>false),null);assert.equal(candidateRuralHouseTile(q,spec,m,pointWithin),null);
  assert.equal(candidateRuralHouseTile({...t,lake:true},spec,m,pointWithin),null);assert.equal(candidateRuralHouseTile({...t,roadWorks:true},spec,m,pointWithin),null);
  ids.add(t.key);result.push({spec,key:t.key,receipts:q.ruralHousingCandidate.receipts});selected++;
 }
 attempt.push({source:d.id,kind:d.kind,tiles:selected});
}
const out={baseline:'R568 public static map; no runtime dynamic works/ownership applied',currentMain:'88d3c265df1be721a8809248a09219467d161391d7b78d689d712bad0ed38a7f',sourceCount:source.length,attempt,result,registeredHomes:0,geometryOnlyHomes:homes.size,tiles:ids.size,liveWrites:0};
assert.ok(out.geometryOnlyHomes>0);if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(out));console.log(JSON.stringify({settlements:attempt.filter(x=>x.tiles).length,tiles:ids.size,homes:homes.size,kind:result.reduce((o,v)=>(o[v.spec.kind]=(o[v.spec.kind]||0)+v.receipts.length,o),{}),examples:result.slice(0,2),liveWrites:0}));
