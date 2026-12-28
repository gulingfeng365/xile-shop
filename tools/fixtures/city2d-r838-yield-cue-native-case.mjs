import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreI,coreJ} from '../../site/city2d-grid.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {flows,createRoadClearance,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {createRoadClearance as originalClearance} from '../../site/city2d-traffic-original.js';
const world=expand(region(simulate(0)),0,()=>{});
const surface=car=>({...roadVehicleFootprint(car),level:'surface'});
function actualCrossing(){
 for(let j=coreJ-3;j<=coreJ+3;j++)for(let i=coreI-3;i<=coreI+3;i++){
  const tile=world.at(i*width,originY(j));if(!tile||tile.network?.tunnel||tile.avenue||tile.lake||tile.rural)continue;
  for(let t=2000;t<4000;t+=100){
   for(const car of flows(tile,t,undefined,new Set())){
    if(car.bus||car.axis!==0||car.d!==1||car.brake||car.stopped||Math.abs(car.angle)>.05)continue;
    const body=roadVehicleFootprint(car);if(!body)continue;
    for(let x=tile.x+100;x<tile.x+740;x+=2){
     const place=pedestrianRoadPlace(tile,x,car.y);
     if(place!=='zebra')continue;
     const origin=x-body.halfLength-8.25-30-3;
     if(origin<tile.x+35)continue;
     const roadX=x-55;
     if(pedestrianRoadPlace(tile,roadX,car.y)!=='road')continue;
     const foot={x,y:car.y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:place};
     return {tile,car:{...car,x:origin},foot,roadX};
    }
   }
  }
 }
 throw Error('no actual R838 crossing on real ordinary car lane');
}
const move=(car,x,brake=false)=>({...car,x,brake,stopped:brake});
const doEpisode=(make,f)=>{
 const C=make();const a=C([f.car],null,1000,surface,null,world)[0];
 const b=C([move(f.car,a.x+30)],f.foot,1200,surface,null,world)[0];
 assert.equal(b.yieldPrompt,'您先过','real surveyed zebra yields');
 const c=C([move(f.car,b.x-15,true)],null,1400,surface,null,world)[0];
 const d=C([move(f.car,b.x-15,true)],null,5200,surface,null,world)[0];
 return {a,b,c,d};
};
test('real zebra prompt is not retained in a separate red/closure queue clamp after pedestrian leaves',()=>{
 const f=actualCrossing(),old=doEpisode(originalClearance,f),fixed=doEpisode(createRoadClearance,f);
 assert.equal(old.c.yieldPrompt,'您先过');assert.equal(old.d.yieldPrompt,'您先过','old cue survives beyond its 2.2s duration');
 assert.equal(fixed.c.yieldPrompt,undefined);assert.equal(fixed.d.yieldPrompt,undefined);
 assert.equal(fixed.c.x,old.c.x);assert.equal(fixed.d.x,old.d.x);assert.ok(fixed.d.brake);assert.equal(fixed.d.route,old.d.route);
 assert.equal(pedestrianRoadPlace(f.tile,f.roadX,f.foot.y),'road');assert.equal(pedestrianRoadPlace(f.tile,f.foot.x,f.foot.y),'zebra');
 console.log(JSON.stringify({tile:f.tile.key,route:f.car.route,oldStaleZebra:true,newQuietClamp:true,poseUnchanged:true,legitimateYieldRetained:true}));
});
test('normal road blockage never claims legal zebra priority; ordinary real lane safety remains',()=>{
 const f=actualCrossing(),foot={...f.foot,x:f.roadX,roadPlace:pedestrianRoadPlace(f.tile,f.roadX,f.foot.y)};
 const body=roadVehicleFootprint(f.car),car={...f.car,x:foot.x-body.halfLength-8.25-30-3};
 const C=createRoadClearance();const a=C([car],null,1000,surface,null,world)[0];let b;
 for(let i=1;i<=40;i++){b=C([move(car,a.x+30+i)],foot,1000+i*200,surface,null,world)[0];assert.notEqual(b.yieldPrompt,'您先过');assert.ok(b.x+body.halfLength+foot.halfLength<=foot.x+.2)}
 console.log(JSON.stringify({realRoad:true,noZebraCue:true,noPenetration:true}));
});
