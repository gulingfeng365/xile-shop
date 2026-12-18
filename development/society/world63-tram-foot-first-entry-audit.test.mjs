import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {tramLength} from '../../site/city2d-vehicles.js';
import {pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {avenues} from '../../site/city2d-corridors.js';
import {trackScene} from '../../site/city2d-boulevard.js';
import {camera} from '../../site/city2d-orbit.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=avenues.find(a=>a.city===0&&a.tram),i=route.left+4,j=route.j,tile=world.at(i*width,originY(j));
assert.equal(tile.key,241552485);assert.ok(!tile.network?.tunnel);
const ctx=new Proxy({}, {get:(o,p)=>p==='orbit'?0:(()=>{})});
const sample=(tile,t)=>{const actors=[];trackScene(ctx,tile,t,undefined,actors);return actors.map(a=>a.tramBody).filter(Boolean)};
test('actual adjacent tile clips can omit a tram that would still geometrically span the visible surface',()=>{
 const w=320,h=1120,scale=Math.min(2.15,Math.max(w/840,h/560,.93))*1.55,t=26000;
 const body=sample(tile,t+25).find(v=>v.c===1);
 const x=tile.x-52.5,y=body.y-body.halfWidth-8;
 const dx=2.8,dy=2.8;
 const view=(a,b)=>camera(0,a,b,w,h,scale,w/2-a*scale,h/2-b*scale,true);
 const before=view(x,y),after=view(x+dx,y+dy);
 const shape=(cam,p)=>{const out=[];for(let k=row(cam.top);k<=row(cam.bottom);k++)for(let h=column(cam.left);h<=column(cam.right);h++){
  const a=world.at(h*width,originY(k));if(a?.avenue?.tram&&!a?.network?.tunnel)out.push(a);
 }return out};
 const prior=shape(before),next=shape(after);
 assert.ok(!prior.includes(tile)&&next.includes(tile));
 assert.ok(prior.some(a=>a===world.at((i-1)*width,originY(j))));
 assert.ok(!blocker('street',x+dx,y+dy,world,true,true));
 assert.equal(pedestrianVehicleBlocked(prior.flatMap(a=>sample(a,t)),x,y,x+dx,y+dy),false);
 assert.equal(pedestrianVehicleBlocked([body],x,y,x+dx,y+dy),true);
 assert.ok(body.x-body.halfLength<before.right&&body.x+body.halfLength>before.left,
   'the real schedule rectangle projects into viewport, but its tile was not selected for drawing');
 console.log(JSON.stringify({tile:tile.key,edge:tile.x,cameraBeforeRight:before.right,cameraAfterRight:after.right,bodyX:body.x,bodyLeft:body.x-body.halfLength,footFrom:[x,y],footTo:[x+dx,y+dy]}));
});
function probeAdjacentSurfaceTile(read,standing,x,cam){
 const road=standing?.avenue;
 if(!road?.tram||standing.network?.tunnel||cam.a!==0)return null;
 const u=x-standing.x,reach=tramLength/2+7+4;
 const dir=u<reach?-1:u>width-reach?1:0;
 if(!dir)return null;
 const target=standing.x+dir*width;
 if(dir>0?cam.right>=target:cam.left<target+width)return null;
 const neighbor=read(target,standing.y),next=neighbor?.avenue;
 return next?.tram&&!neighbor.network?.tunnel&&next.city===road.city&&next.road===road.road&&next.n===road.n+dir?neighbor:null;
}
test('a paired future renderer/physics probe needs at most one extra known adjacent ground tile even on a dense corridor',t=>{
 const w=320,h=1120,z=1.55,scale=Math.min(2.15,Math.max(w/840,h/560,.93))*z;
 let queries=0,actorSamples=0,maxQueries=0,frames=0;
 const began=performance.now();
 for(let k=2;k<70;k++){
  const a=world.at((route.left+k)*width,originY(j));
  if(!a?.avenue?.tram)continue;
  for(const edge of [50.5,52.5,80,195,260,580,645,760,787.5]){
   frames++;
   const x=a.x+edge,y=a.y+390;
   const cam=camera(0,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true);
   let q=0;
   const b=probeAdjacentSurfaceTile((u,v)=>{q++;return world.at(u,v)},a,x,cam);
   queries+=q;maxQueries=Math.max(maxQueries,q);
   if(b){sample(b,26025);actorSamples++}
  }
 }
 assert.equal(maxQueries,1);assert.ok(actorSamples>0&&actorSamples<=frames&&queries<=frames);
 t.diagnostic(JSON.stringify({frames,maxQueries,queries,actorSamples,elapsedMs:performance.now()-began}));
 const standing=world.at(tile.x-width,tile.y),x=tile.x-52.5,y=sample(tile,26025).find(v=>v.c===1).y-31;
 const cam=camera(0,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true);
 assert.equal(probeAdjacentSurfaceTile((u,v)=>world.at(u,v),standing,x,cam),tile);
 assert.equal(probeAdjacentSurfaceTile(()=>({...tile,network:{tunnel:true}}),standing,x,cam),null);
});
