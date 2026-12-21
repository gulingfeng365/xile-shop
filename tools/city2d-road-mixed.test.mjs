import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {streetReplay,replayCrossing} from '../site/city2d-road-view.js';
import {ordinaryApproachGuard,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';

test('a foot on the pavement cannot hold both through lanes at a green light',()=>{
 const node={x:0,y:0,widths:[144,144],bars:[190,190],signal:true};
 const rule=ordinaryApproachGuard(new Map([[{}, {node,lights:[0,2]}]]));
 const vehicle={axis:1,d:1,route:'v20/8/1'};
 const from={x:-36,y:-238,c:0,s:1,halfLength:44,halfWidth:25,level:'surface'};
 const to={...from,y:-226};
 const foot={x:166,y:161,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:null};
 assert.equal(rule(vehicle,from,to,[foot]),true);
 assert.equal(rule(vehicle,from,to,[{...foot,x:-36}]),false);
 assert.equal(rule(vehicle,from,to,[{...foot,x:-36,roadPlace:'zebra'}]),false);
 assert.equal(rule(vehicle,from,to,[{...foot,kind:'car'}]),false);
 const red=ordinaryApproachGuard(new Map([[{}, {node,lights:[2,0]}]]));
 assert.equal(red(vehicle,from,to,[foot]),false)
});

test('the mixed option cannot create a surface crossing over a portal',()=>{
 assert.equal(replayCrossing({},null),null);
 assert.equal(replayCrossing({network:{tunnel:true}},{signal:false}),null);
 assert.equal(replayCrossing({avenue:{bridge:true}},{signal:true}),null)
});

for(const ward of [0,129,185,390,1590,1859]){
 test('a walker and delayed street traffic clear the junction in ward '+ward,{skip:!national},()=>{
  let previous,count=0,last;
  for(const frame of streetReplay(Math.floor(ward/30),ward%30,true)){
   const {person,lights,stats}=frame;
   assert.ok(person);
   if(ward===1859||ward===129){
    for(const vehicle of frame.cars){
     if(Math.abs(vehicle.x-person.x)>220||Math.abs(vehicle.y-person.y)>220)continue;
     assert.ok(!stationaryRoadOverlap(roadVehicleFootprint(vehicle),person),vehicle.route+' '+frame.elapsed)
    }
   }
   if(previous){
    assert.ok(Math.abs(previous.y-person.y)<=1.441);
    if(!previous.walking&&person.walking)assert.equal(lights[1],2);
    if(previous.walking&&!person.walking)count++
   }
   previous=person;last=stats
  }
  assert.equal(last.crossed,count);
  assert.ok(count>=8&&last.entry>=100&&last.exit>=100&&last.maxWait<=30,JSON.stringify(last));
  assert.equal(last.contacts+last.stall+last.red+last.busRed+last.insideSpawn+last.lost,0,JSON.stringify(last))
 })
}
