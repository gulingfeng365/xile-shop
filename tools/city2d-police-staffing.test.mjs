import test from 'node:test';import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {identity,locate,routinePhase,routineScene,roomTile,day,second} from '../site/city2d-routine.js';
import {address,towns} from '../site/city2d-jobs.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const w=expand(region(simulate(0)),0,()=>{}),localTime=h=>((h*60000-28800000)+day)%day;
function fixture(city){
 const firm=city*12+1,station=address(city,1),c=[];
 c[firm]={city,sector:1,open:true,crew:Array.from({length:5},(_,slot)=>({id:'civic-'+(firm*5+slot),index:firm*5+slot}))};
 return {c,firm,station,room:station.id+':1',ids:c[firm].crew.map(q=>identity(q.id))};
}
test('capital desk coverage at every game minute and all 63 precincts every 5 minutes',()=>{
 let worst=5;
 for(let city=0;city<towns.length;city++){
  const {c,station,room,ids}=fixture(city),tile=w.at(station.i*width,originY(station.j));
  assert.equal(tile.lots.find(q=>q.plotId===station.id)?.sector,1);
  assert.equal(tile.lots.find(q=>q.plotId===station.id)?.city,city);
  const inside=roomTile(w,room);assert.ok(inside);
  for(let minute=0;minute<1440;minute+=city===0?1:5){
   const t=localTime(minute),desk=ids.map(p=>locate(w,p,t,c)).filter(q=>q?.room===room);
   worst=Math.min(worst,desk.length);assert.ok(desk.length,city+' '+minute+' no scheduled officer');
   if(minute%60===0){
    const scene=routineScene(w,[inside],room,c,t);
    assert.deepEqual(scene.filter(q=>ids.some(p=>p.id===q.id)).map(q=>q.id).sort(),desk.map(q=>q.id).sort());
   }
  }
 }console.log('63 cities; 24h coverage min',worst);
});
test('routine patrol holds if every existing desk counterpart is unavailable, not a manufactured substitute',()=>{
 const f=fixture(0),p=f.ids[1],start=(180-routinePhase(p,0).time+1728)%1728*second,now=start+1000;
 assert.ok(locate(w,p,now,f.c)?.patrol,'normal scheduled patrol retained');
 const unable=f.c.slice();unable[f.firm]={...f.c[f.firm],crew:f.c[f.firm].crew.map((n,i)=>i===1?n:{...n,resting:true})};
 const fresh=expand(region(simulate(0)),0,()=>{});
 const held=locate(fresh,p,now,unable);assert.equal(held?.id,p.id);assert.equal(held?.room,f.room);assert.equal(held?.patrol,undefined);
 const inside=routineScene(fresh,[roomTile(fresh,f.room)],f.room,unable,now);
 assert.equal(inside.filter(n=>f.ids.some(p=>p.id===n.id)).length,1,'same one available patrol officer remains at station');
});

test('a lost desk counterpart cannot teleport a previously observed patrol, and a denied appointment cannot depart halfway',()=>{
 const f=fixture(0),p=f.ids[1],start=(180-routinePhase(p,0).time+1728)%1728*second;
 const blocked=f.c.slice();blocked[f.firm]={...f.c[f.firm],crew:f.c[f.firm].crew.map((n,i)=>i===1?n:{...n,resting:true})};
 const ongoing=expand(region(simulate(0)),0,()=>{});
 const denied=expand(region(simulate(0)),0,()=>{});
 let prev=locate(ongoing,p,start+3000,f.c);
 assert.equal(prev.patrol.stage,'outbound');
 // No prior street projection on this other map: withholding at the start
 // must not turn into a half-way jump when desk coverage becomes available.
 assert.equal(locate(denied,p,start+3000,blocked)?.room,f.room);
 assert.equal(locate(denied,p,start+6000,f.c)?.room,f.room);
 let returned=false,steps=0;
 for(let at=start+4000;at<start+20*60000;at+=1000){
  const q=locate(ongoing,p,at,blocked);
  assert.equal(q?.id,p.id);
  if(!q.patrol){
   assert.equal(q.room,f.room);
   assert.ok(prev.patrol.stage==='return');
   assert.ok(Math.hypot(prev.x-q.door[0],prev.y-q.door[1])<=32.001,'real station door crossing');
   returned=true;break;
  }
  assert.equal(q.room,'street');assert.equal(q.patrol.deskCoverageLost,true);
  assert.equal(q.patrol.dispatched,false);
  assert.ok(Math.hypot(q.x-prev.x,q.y-prev.y)<=32.001,'continuous one-second movement');
  assert.equal(routineScene(ongoing,[roomTile(ongoing,f.room)],f.room,blocked,at).filter(n=>f.ids.some(p=>p.id===n.id)).length,0,'acknowledge temporary desk coverage gap');
  prev=q;steps++;
 }
 assert.ok(returned&&steps>20,'follow the existing route back, not teleport');
 const secondStart=(420-routinePhase(p,0).time+1728)%1728*second;
 assert.ok(locate(denied,p,secondStart+1000,f.c)?.patrol,'new authorized appointment permitted');
});
