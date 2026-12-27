import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {sceneCompaniesFromCrew,identity,locate,routinePhase,routineScene,roomTile,invalidateRoutines,nearbyRoutineReply,second,day} from '../site/city2d-routine.js';
import {address,towns} from '../site/city2d-jobs.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=()=>expand(region(simulate(0)),0,()=>{});
const ledger=create(0),companies=sceneCompaniesFromCrew(view(ledger,'guest').firms);
const officer=city=>identity('civic-'+(city*60+6));
const start=(p,at=180)=>(at-routinePhase(p,0).time+1728)%1728*second;
const safe=(w,q)=>{
 assert.ok(!blocker('street',q.x,q.y,w,true),'not a physical obstacle');
 const x=q.patrol.surveyedWest?Number(q.x.toFixed(6)):q.x,y=q.patrol.surveyedWest?Number(q.y.toFixed(6)):q.y;
 const tile=w.at(x,y);
 if(pedestrianRoadPlace(tile,x,y)==='road')assert.ok(q.patrol.surveyedWest&&[[-4,0],[4,0],[0,-4],[0,4]].some(([dx,dy])=>pedestrianRoadPlace(tile,x+dx,y+dy)==='zebra'),'not an unmarked traffic lane');
};
function verify(w,p,t){
 assert.equal(companies[p.firm].crew[p.slot].id,p.id);
 assert.equal(companies[p.firm].crew[p.slot].index,p.index);
 assert.equal(companies[p.firm].open,true);
 assert.equal(locate(w,p,t-1,companies).room,'district-'+p.city+'-1:1');
 let first,last,checkpoint,returns=0,distance=0;
 // Sample the actual polyline every quarter game second, including departure,
 // stationary checkpoint, and return to precisely the same station door.
 for(let elapsed=0;elapsed<20*60000;elapsed+=250){
  const q=locate(w,p,t+elapsed,companies);
  assert.equal(q?.id,p.id);
  if(!q.patrol){assert.ok(first&&checkpoint&&returns>0,'round trip completed');assert.equal(q.room,first.patrol.station);
   assert.ok(Math.hypot(last.x-q.door[0],last.y-q.door[1])<=8.01,'returned to station door, not teleport');break}
  assert.equal(q.room,'street');
  assert.equal(q.patrol.kind,'scheduled-patrol');
  assert.equal(q.patrol.dispatched,false);
  assert.equal(q.role,'巡逻员');
  assert.equal(q.patrol.station,'district-'+p.city+'-1:1');
  safe(w,q);
  if(!first)first=q;
  if(last){
   const d=Math.hypot(last.x-q.x,last.y-q.y);distance+=d;
   assert.ok(d<=8.01,'maximum 32 units per game-second: '+d);
   if(last.patrol.stage==='checkpoint'&&q.patrol.stage==='checkpoint')assert.equal(d,0);
  }
  if(q.patrol.stage==='checkpoint'){checkpoint=q;assert.equal(q.step,0)}
  if(q.patrol.stage==='return')returns++;
  last=q;
 }
 assert.ok(first&&last&&checkpoint&&returns>0&&distance>40,'complete positive mapped route');
 assert.ok(Math.hypot(checkpoint.x-checkpoint.door[0],checkpoint.y-checkpoint.door[1])<.001);
 const q=locate(w,p,t+1000,companies),tiles=[w.at(q.x,q.y),roomTile(w,q.patrol.station)].filter(Boolean);
 assert.equal(routineScene(w,tiles,'street',companies,t+1000).filter(n=>n.id===p.id).length,1);
 assert.equal(routineScene(w,[roomTile(w,q.patrol.station)],q.patrol.station,companies,t+1000).filter(n=>n.id===p.id).length,0);
 assert.match(nearbyRoutineReply(w,p,t+1000,companies,{},q),/日常街面巡查/);
 return {distance,checkpoint:checkpoint.patrol.checkpoint}
}
test('actual registered patrol NPCs in representative cities walk out, stand, return and appear once, without dispatch evidence',t=>{
 const w=map();
 for(const city of [0,2,3,10,62]){
  const p=officer(city),at=start(p),a=verify(w,p,at);
  t.diagnostic(city+' '+p.id+' -> '+a.checkpoint+' total units '+a.distance.toFixed(1));
  const next=locate(w,p,start(p,420)+1000,companies);
  assert.equal(next?.patrol?.kind,'scheduled-patrol');
  assert.deepEqual(locate(w,p,at+1000+day,companies),locate(w,p,at+1000,companies),'same existing identity/route next day');
 }
});
test('patrol is gated by the exact current fixed roster, real open police station, and protected public route',()=>{
 const w=map(),p=officer(0),at=start(p)+1000;
 const get=(list=companies,q=p,t=at)=>locate(w,q,t,list);
 assert.ok(get().patrol);
 const without=(change)=>{const list=companies.slice(),firm=companies[p.firm],crew=firm.crew.slice();crew[p.slot]={...crew[p.slot],...change};
  list[p.firm]={...firm,crew};return list};
 assert.equal(get(without({id:'civic-7'})).patrol,undefined);
 assert.equal(get(without({index:7})).patrol,undefined);
 assert.equal(get(without({detained:true})),undefined);
 assert.equal(get(without({resting:true})),undefined);
 const closed=companies.slice();closed[p.firm]={...closed[p.firm],open:false};
 assert.equal(get(closed)?.patrol,undefined);
 const missing=companies.slice();missing[p.firm]={...missing[p.firm],crew:undefined};
 assert.equal(get(missing)?.patrol,undefined);
 assert.equal(get(companies,identity('civic-5'))?.patrol,undefined,'desk officer not relabelled as patrol');
 assert.equal(get(companies,p,start(p)+30*60000)?.patrol,undefined);
 // Close every candidate checkpoint in the actual current surveyed map.
 const lots=[0,2,4,8,6].map(sector=>{
  const {i,j}=address(0,sector),tile=w.at(i*width,originY(j));
  return tile.lots.find(q=>q.plotId==='district-0-'+sector);
 });
 assert.ok(lots.every(Boolean));
 for(const lot of lots)lot.closed=true;
 invalidateRoutines(w);
 const blocked=get();
 assert.equal(blocked?.patrol,undefined);
 assert.equal(blocked?.room,'district-0-1:1','fail closed, no imaginary street position');
 for(const lot of lots)delete lot.closed;
 invalidateRoutines(w);
 assert.ok(get()?.patrol);
});
test('national roster samples route availability, without manufacturing NPCs where mapping is unsupported',t=>{
 const w=map(),available=[],unavailable=[];
 for(let city=0;city<towns.length;city++){
  const p=officer(city),q=locate(w,p,start(p)+1000,companies);
  if(q?.patrol){available.push(city);safe(w,q);assert.equal(q.id,p.id);assert.equal(q.patrol.dispatched,false)}
  else{unavailable.push(city);assert.equal(q?.room,'district-'+city+'-1:1')}
 }
 assert.equal(available.length+unavailable.length,63);
 assert.ok(available.includes(0));
 assert.ok(unavailable.includes(1),'known unsupported route stays in station');
 t.diagnostic('actual generated map availability '+available.length+'/63; unavailable cities '+unavailable.join(','));
});
