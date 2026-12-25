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
 const held=locate(w,p,now,unable);assert.equal(held?.id,p.id);assert.equal(held?.room,f.room);assert.equal(held?.patrol,undefined);
 const inside=routineScene(w,[roomTile(w,f.room)],f.room,unable,now);
 assert.equal(inside.filter(n=>f.ids.some(p=>p.id===n.id)).length,1,'same one available patrol officer remains at station');
});
