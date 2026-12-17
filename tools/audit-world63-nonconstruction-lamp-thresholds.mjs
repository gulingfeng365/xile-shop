#!/usr/bin/env node
// Read-only reproducibility for entrances beyond the construction-office fix.
// CITY_NATIONAL=1 node tools/audit-world63-nonconstruction-lamp-thresholds.mjs
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {inside,blocker} from '../site/city2d-geometry.js';
import {address} from '../site/city2d-jobs.js';
import {cityNames} from '../site/city2d-cities.js';
import {sidewalk} from '../site/city2d-routine.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const makeMap=()=>expand(region(simulate(0)),0,()=>{});
const world=makeMap();
const hit=[],ordinary=[],checks={registered:0,ordinary:0},seen=new Set();
function measure(tile,lot){
 if(!lot||lot.sector===9||lot.site||!tile.stops[lot.plotId]||seen.has(lot.plotId))return;
 seen.add(lot.plotId);
 const kind=lot.sector==null?'ordinary':'registered';checks[kind]++;
 const [x,y]=tile.stops[lot.plotId],u=x-tile.x,v=y-tile.y;
 const light=tile.streetLights?.find(q=>inside(u,v,q.base,8));
 if(!light||blocker('street',x,y,world,true)!=='metal')return;
 if(tile.boxes.some(b=>inside(u,v,b[4]==='bus-sign'?[b[0]+20,b[1]+40,6,4]:b,8)))return;
 const [l,t,w,h]=light.base;
 const near=Math.min(u-l+8,l+w+8-u,v-t+8,t+h+8-v);
 const dest=kind==='ordinary'?ordinary:hit;
 dest.push({city:cityNames[tile.place?.area?.city??tile.place?.city],plot:lot.plotId,sector:lot.sector,use:lot.use,name:lot.name,tile:[tile.x/width,tile.y],door:[x,y],light:[tile.x+light.x,tile.y+light.y],marginDepth:Number(near.toFixed(2)),nearbySouthFromDoor:[4,8,12,16,20,24,28].filter(d=>!blocker('street',x,y+d,world,true))});
}
for(let c=0;c<63;c++){
 for(let s=0;s<12;s++)if(s!==9){const a=address(c,s);const t=world.at(a.i*width,originY(a.j));measure(t,t?.lots.find(l=>l.plotId===a.id))}
 const a=address(c,0);
 for(const i of [a.i-2,a.i-1,a.i+1,a.i+2,a.i+3])for(const j of [a.j-2,a.j-1,a.j,a.j+1,a.j+2]){
  const tile=world.at(i*width,originY(j));if(!tile?.place?.area||tile.place.area.city!==c)continue;
  for(const lot of tile.lots){if(lot.sector==null)measure(tile,lot)}
 }
}

const exact=[7895817.5,8348576], nearby=[exact[0],exact[1]+16], id='road-966126617';
function controlledDoor(removeFixture){
 const map=makeMap(),tile=map.at(...exact),u=exact[0]-tile.x,v=exact[1]-tile.y;
 const stop=tile.stops[id],lot=tile.lots.find(l=>l.plotId===id);
 assert.equal(lot.use,'residential'); assert.deepEqual(stop.slice(0,2),exact);
 const source=tile.streetLights.find(q=>inside(u,v,q.base,8));
 const prior=blocker('street',...exact,map,true);
 const lit=source?[tile.x+source.x,tile.y+source.y]:null;
 if(removeFixture&&source)tile.streetLights=tile.streetLights.filter(q=>q!==source);
 const after=blocker('street',...exact,map,true);
 return {source:lit,prior:prior??null,after:after??null,
   walkableNearby:!blocker('street',...nearby,map,true),exactApproachMapUnits:sidewalk(map,nearby,exact).total};
}
const observed=controlledDoor(false),onlyOneLampAbsent=controlledDoor(true);
if(observed.source){
 assert.equal(observed.prior,'metal');
 assert.equal(observed.exactApproachMapUnits,0);
 assert.equal(onlyOneLampAbsent.after,null);
 assert.equal(onlyOneLampAbsent.exactApproachMapUnits,16);
}
console.log(JSON.stringify({
 checks,registeredHit:hit.length,ordinaryHit:ordinary.length,
 ordinaryExamples:ordinary.slice(0,4),registeredExamples:hit.slice(0,3),
 singleOrdinaryWitness:{id,exact,nearby,observed,onlyOneLampAbsent},
 limitation:'Sampled ordinary city buildings near each administrative employment quarter, not a nationwide housing census. Exact threshold failure is not itself evidence of failed interaction within the standing radius. Control modifies only one generated fixture in isolated memory.'
},null,2));
