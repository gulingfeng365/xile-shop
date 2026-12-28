import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreI,coreJ} from '../../site/city2d-grid.js';
import {flows,civilPace,createRoadClearance,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {civilPace as oldPace,createRoadClearance as oldClearance} from '../../site/city2d-traffic-original.js';
const world=expand(region(simulate(0)),0,()=>{});
const surface=car=>({...roadVehicleFootprint(car),level:'surface'});
function actualRun(){
 for(let j=coreJ-4;j<=coreJ+4;j++)for(let i=coreI-4;i<=coreI+4;i++){
  const tile=world.at(i*width,originY(j));if(!tile||tile.network?.tunnel||tile.avenue||tile.lake)continue;
  for(let t=200;t<7900;t+=100){
   for(const car of flows(tile,t,undefined,new Set())){
    if(!car.bus||!/^h\d+\//.test(car.route)||car.stopped||car.brake)continue;
    const points=[car];for(let k=1;k<=5;k++){
      const next=flows(tile,t+k*100,undefined,new Set()).find(v=>v.route===car.route&&!v.stopped&&!v.brake);
      if(!next||Math.hypot(next.x-points.at(-1).x,next.y-points.at(-1).y)>24.5||Math.hypot(next.x-points.at(-1).x,next.y-points.at(-1).y)<10)break;
      points.push(next)
    }
    if(points.length===6)return {tile,t,car,points};
   }
  }
 }
 throw Error('actual bus route not found');
}
function play(make,f){
 const C=make();let previous,path=0;const results=[];
 for(const [k,car]of f.points.entries()){
  const v=C([car],[],f.t+k*100,surface,null,world)[0];
  if(previous)path+=Math.hypot(v.x-previous.x,v.y-previous.y);
  previous=v;results.push(v)
 }
 return {path,last:previous,results}
}
test('actual ordinary bus between stops follows its existing surface target instead of generic recovery speed',()=>{
 const f=actualRun(),old=play(oldClearance,f),fixed=play(createRoadClearance,f);
 assert.equal(oldPace(f.car,world),92);assert.equal(civilPace(f.car,world),245);
 assert.ok(old.path<47);assert.ok(fixed.path>old.path+4);
 assert.ok(Math.hypot(fixed.last.x-f.points.at(-1).x,fixed.last.y-f.points.at(-1).y)<.01);
 for(let i=1;i<fixed.results.length;i++){const a=fixed.results[i-1],b=fixed.results[i];assert.equal(b.route,f.car.route);assert.ok(Math.hypot(b.x-a.x,b.y-a.y)<=24.5+.001)}
 console.log(JSON.stringify({route:f.car.route,tile:f.tile.key,nominalTravel:fixed.path,oldTravel:old.path,newTravel:fixed.path,sameRoute:true,elapsedMs:500}));
});
test('existing bus body stops for a standing person; published/nonordinary and no-world fallback speeds unchanged',()=>{
 const f=actualRun(),body=surface(f.car),direction=f.car.d,foot={x:f.car.x+direction*(body.halfLength+8.25+1),y:f.car.y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:'road'};
 const C=createRoadClearance();C([f.car],[],f.t,surface,null,world);
 const b=C([f.points[1]],[foot],f.t+100,surface,null,world)[0];
 assert.ok(b.brake);assert.ok(Math.abs(b.x-f.car.x)<=1.05);
 for(const route of ['apricot-north-bus:06','campus-federal:02','a123/42/1','unknown'])assert.equal(civilPace({...f.car,route},world),oldPace({...f.car,route},world));
 assert.equal(civilPace(f.car,null),oldPace(f.car,null));
 console.log(JSON.stringify({contactStillStops:true,publishedServiceFallbackUnchanged:true,boundedSpeed:true}));
});
