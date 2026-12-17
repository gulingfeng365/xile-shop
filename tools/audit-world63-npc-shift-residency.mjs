#!/usr/bin/env node
// Read-only national sampling over real map / roster state, never production DB.
// CITY_NATIONAL=1 node tools/audit-world63-npc-shift-residency.mjs [--full] [--baseline=path/to/city2d-routine.js]
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '../site/city2d-routine.js';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {cityNames} from '../site/city2d-cities.js';
import {areaAt} from '../site/city2d-atlas.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const sampleCities=[1,4,5,8,12,20,32,47,62],sectors=[0,5,6,8,9];
const baselineArg=process.argv.find(x=>x.startsWith('--baseline='));
const state=create(0),companies=view(state,'anonymous-audit-reader').firms;
const ranges={
 before:[.12,15,31,46,62.999],
 duty:[63.1,105,180,260,340,420,500,570,647.9],
 home:[1130,1300,1520,1680]
};
const zones=q=>{
 const a=q&&(q.place?.area??areaAt(column(q.x),row(q.y)));
 return a?{city:a.city,ward:a.n,village:!!a.village,name:a.name}:null;
};
const rooms=q=>q?.room??null;
function measure(routine){
 const world=expand(region(simulate(0)),0,()=>{});
 const audit=[];
 const pose=q=>q?[q.id,q.city,q.room,...(q.door??[]),+q.x.toFixed(5),+q.y.toFixed(5),+q.step.toFixed(5)]:null;
 for(const city of sampleCities)for(const sector of sectors){
  const firm=city*12+sector,slot=(city+sector)%5,index=firm*5+slot,id='civic-'+index,p=routine.identity(id);
  const employer=companies[firm],f=address(city,sector);
  assert.equal(employer.crew[slot].id,id);
  assert.equal(p.city,city);
  const phase=routine.routinePhase(p,0).time;
  const clock=k=>Math.round((k-phase+1728)*routine.second);
  const points=Object.fromEntries(Object.entries(ranges).map(([label,ks])=>
   [label,ks.map(k=>routine.locate(world,p,clock(k),companies))]));
  const home=points.home[0],wk=points.duty[0],late=points.before.at(-1),routes=points.before.filter(q=>q?.room==='street');
  const house=home&&world.venues.get(home.room.split(':')[0]);
  const workTile=routine.roomTile(world,f.id+':1'),homeTile=home&&routine.roomTile(world,home.room);
  const knownWork=workTile?.stops[f.id],knownHome=house&&homeTile?.stops[house.plotId];
  const workRoom=f.id+':1',residence=house?.use==='residential'&&!!knownHome?home.room:null;
  const legit=!!knownWork&&knownWork[0]===wk?.door[0]&&knownWork[1]===wk?.door[1];
  const lastGap=late?.room==='street'&&legit?Math.hypot(late.x-wk.door[0],late.y-wk.door[1]):null;
  const from=zones(homeTile),to=zones(workTile);
  const crossing=from&&to?(from.city!==to.city?'city':from.ward!==to.ward||from.village!==to.village?'ward':'same-ward'):'unclassified';
  audit.push({id,city:cityNames[city],job:p.job,residence,workRoom,actualDoor:legit,
   declaredWorkSlots:points.duty.length,insideWork:points.duty.filter(q=>q?.room===workRoom).length,
   atHome:points.home.filter(q=>residence&&q?.room===residence).length,
   observedStreet:routes.length,lastWithin2u:lastGap!==null&&lastGap<2,lastDoorGapMetres:lastGap===null?null:+(lastGap/24).toFixed(3),
   worldBlockCrossing:!!(residence&&workTile&&homeTile?.key!==workTile.key),crossing,from,to,
   ...(legit?{door:knownWork.slice(0,2)}:{}),trace:Object.fromEntries(Object.entries(points).map(([key,list])=>[key,list.map(pose)]))});
 }
 return audit;
}
const production=measure(current);
const sums=(a,k)=>a.reduce((n,r)=>n+(+r[k]||0),0);
const crossingTally=a=>Object.fromEntries(['same-ward','ward','city','unclassified'].map(k=>[k,a.filter(r=>r.crossing===k).length]));
const summary={cities:sampleCities.map(i=>cityNames[i]),people:production.length,
 knownHomes:production.filter(r=>r.residence).length,knownWorkDoors:sums(production,'actualDoor'),
 workSamples:sums(production,'declaredWorkSlots'),insideWork:sums(production,'insideWork'),
 afterWorkInOriginalHomeSamples:sums(production,'atHome'),homeSamples:production.length*ranges.home.length,
 differentMapBlock:sums(production,'worldBlockCrossing'),mappedNeighborhoodCrossing:crossingTally(production),
 inboundRouteSamples:production.length*ranges.before.length,streetDuringInbound:sums(production,'observedStreet'),
 lastSampleWithin2u:sums(production,'lastWithin2u')};
if(baselineArg){
 const ref=await import(pathToFileURL(resolve(baselineArg.slice('--baseline='.length))).href);
 const old=measure(ref);
 summary.comparison={changes:production.flatMap((q,i)=>JSON.stringify(q)===JSON.stringify(old[i])?[]:[q.id]),
  baselineCrossing:crossingTally(old),candidateCrossing:crossingTally(production)};
}
const full=process.argv.includes('--full');
const doorGaps=production.filter(r=>!r.lastWithin2u).map(({id,city,workRoom,lastDoorGapMetres})=>({id,city,workRoom,lastDoorGapMetres}));
const cross=production.filter(r=>['ward','city'].includes(r.crossing)).map(({trace,...q})=>q);
console.log(JSON.stringify({summary,doorGaps,crossNeighborhoodWitnesses:cross.slice(0,8),
 ...(full?{projections:production}:{}),
 limits:'isolated formal roster and map; not live occupancy, not cross-city public boarding; ward/village catchments are not legal administrative district boundaries; missing atlas metadata stays unclassified'},null,2));
