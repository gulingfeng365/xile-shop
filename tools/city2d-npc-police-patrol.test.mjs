import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {sceneCompaniesFromCrew,identity,locate,routinePhase,routineScene,roomTile,invalidateRoutines,nearbyRoutineReply,second,day} from '../site/city2d-routine.js';
import {address,towns} from '../site/city2d-jobs.js';
import {blocker} from '../site/city2d-geometry.js';
import {layout,localFootwaySpan,parkingBays,pedestrianRoadPlace} from '../site/city2d-streets.js';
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
 assert.equal(get(without({id:'civic-7'}))?.patrol,undefined);
 assert.equal(get(without({index:7}))?.patrol,undefined);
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
test('Yunbu existing patrol officer walks the actual same-station pavement and reload keeps phase',()=>{
 const p=officer(1),at=start(p),w=map(),first=locate(w,p,at+2000,companies);
 assert.equal(first?.patrol?.frontage,true,'Yunbu frontage should be used only after the usual anchors fail');
 const {i,j}=address(1,1),tile=w.at(i*width,originY(j)),stop=tile.stops['district-1-1'];
 assert.equal(routineScene(w,[tile],'street',companies,at+2000).filter(n=>n.id===p.id).length,1);
 assert.equal(routineScene(w,[roomTile(w,'district-1-1:1')],'district-1-1:1',companies,at+2000)
  .filter(n=>n.id===p.id).length,0,'never duplicate the visible officer indoors');
 const side=Math.sign(stop[1]-tile.y-layout(tile).cy),bays=parkingBays(tile);
 for(const elapsed of [250,2000,5000,150000,304500,307500]){
  const q=locate(w,p,at+elapsed,companies);
  assert.equal(q?.patrol?.station,'district-1-1:1');
  assert.equal(q.patrol.dispatched,false);
  assert.equal(w.at(q.x,q.y),tile,'stays on the existing station block');
  const span=localFootwaySpan(tile,'horizontal',q.x-tile.x,side,bays);
  assert.ok(span&&q.y-tile.y>=span[0]+3&&q.y-tile.y<=span[1]-3);
  assert.equal(pedestrianRoadPlace(tile,q.x,q.y),null);
  assert.ok(!blocker('street',q.x,q.y,w,true));
 }
 const fresh=locate(map(),p,at+2000,companies);
 assert.deepEqual({x:fresh.x,y:fresh.y,patrol:fresh.patrol},{x:first.x,y:first.y,patrol:first.patrol},
  'same roster and world time give the same safe location after a fresh map');
 assert.equal(locate(w,p,at+8*60*1000,companies)?.room,'district-1-1:1','normal return to the existing station');
 assert.equal(locate(w,p,at+8*3600000,companies)?.patrol,undefined,'outside the work phase');
});

test('Yunbu does not invent an outside patrol if the real pavement, duty identity, or station coverage is lost',()=>{
 const p=officer(1),at=start(p)+2000,{i,j}=address(1,1);
 const obstructed=map(),tile=obstructed.at(i*width,originY(j));
 assert.ok(locate(obstructed,p,at,companies)?.patrol?.frontage,'the clear geometry is already cached');
 tile.footwayRail=[...(tile.footwayRail??[]),()=>false];
 assert.equal(locate(obstructed,p,at+1000,companies)?.patrol,undefined,'do not reuse a blocked painted route');
 const without=mutate=>{const c=companies.slice(),f=companies[p.firm];c[p.firm]={...f,crew:f.crew.map((n,slot)=>mutate(n,slot))};return c;};
 const replaced=without((n,slot)=>slot===1?{...n,id:'civic-67'}:n);
 const alone=without((n,slot)=>slot===1?n:{...n,resting:true});
 assert.equal(locate(map(),p,at,replaced)?.patrol,undefined);
 assert.equal(locate(map(),p,at,alone)?.room,'district-1-1:1');
 assert.equal(locate(map(),p,at,alone)?.patrol,undefined);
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
 assert.deepEqual(unavailable,[],'the measured Yunbu frontage closes the last current-map patrol gap');
 t.diagnostic('actual generated map availability '+available.length+'/63; unavailable cities '+unavailable.join(','));
});
