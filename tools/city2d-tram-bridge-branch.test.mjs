import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {stations,tramBridgeBranch,railY} from '../site/city2d-corridors.js';
import {tramBridgeRun,advanceTramBridge} from '../site/city2d-footbridge-nav.js';
import {bridgePoint,corridorFlow,trackScene,footbridge} from '../site/city2d-boulevard.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const tileFor=name=>{const s=stations.find(s=>s.name===name);return world.at(s.i*width,originY(s.j))};
const tile=tileFor('杏林书院'),route=tramBridgeBranch(tile);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const p=route.points,totalDistance=()=>p.slice(1).reduce((n,b,i)=>n+Math.hypot(b.x-p[i].x,b.y-p[i].y),0);
const fake=()=>new Proxy({orbit:0},{get:(q,k)=>k in q?q[k]:()=>{}});
const trams=at=>{
 const actors=[];trackScene(fake(),tile,at,null,actors);
 return actors.map(q=>q.tramBody).filter(Boolean)
};

test('a genuine north bridge branches to mapped island platforms, instead of a street sign or the tracks',()=>{
 assert.ok(route);
 assert.deepEqual(p[0],bridgePoint(tile,0));
 assert.deepEqual(p.at(-1),{x:tile.x+632,y:tile.y+274,lift:0});
 assert.ok(trams(1000).some(q=>q.y===tile.y+railY(-1)));
 assert.ok(p.every(q=>q.y<tile.y+railY(-1)-23),'never crosses either rail lane');
 const e=tile.stops[route.key];assert.deepEqual(e.slice(0,3),[p.at(-1).x,p.at(-1).y,'杏林书院西向站台']);
 assert.equal(tramBridgeBranch(tileFor('杏林广场')),null);
 assert.equal(tramBridgeBranch({...tile,network:{tunnel:'yes'}}),null);
 for(const orbit of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const c=fake();c.orbit=orbit;assert.doesNotThrow(()=>footbridge(c,tile))}
});

test('walking both ways is continuous, above the busy avenue and outside a real stopped tram',()=>{
 for(const dir of [1,-1]){
  const a=dir>0?p[0]:p.at(-1),end=dir>0?p.at(-1):p[0];
  const start={x:a.x-8,y:a.y};
  let contactSamples=0;
  for(const shift of [0,1000,2500,4000,5500,7000,8500]){
  let elapsed=shift,roadSamples=0,nearTramSamples=0;
  const blocked=(x,y,u,v)=>{
   const traffic=corridorFlow(tile,elapsed).map(roadVehicleFootprint).filter(Boolean);
   return pedestrianVehicleBlocked([...traffic,...trams(elapsed)],x,y,u,v);
  };
  const journey=tramBridgeRun(tile,start,dir,walkable,blocked);
  assert.ok(journey);assert.equal(Math.round(journey.span),totalDistance()+8);
  let f=dir>0?0:1,prev=start,r;
  for(let i=0;i<280;i++){
   r=advanceTramBridge(journey,f,dir,.04,false,145,walkable,blocked);
   assert.ok(Math.hypot(r.x-prev.x,r.y-prev.y)<=5.81);
   if(pedestrianRoadPlace(tile,r.x,r.y)==='road'){
    assert.ok(r.lift>=64-1e-6,JSON.stringify({dir,r,world:[tile.x,tile.y],u:r.x-tile.x,v:r.y-tile.y}));roadSamples++;
    if(blocked(prev.x,prev.y,r.x,r.y))contactSamples++;
   }
   if(trams(elapsed).some(q=>Math.abs(q.x-r.x)<q.halfLength&&Math.abs(q.y-r.y)<39))nearTramSamples++;
   elapsed+=40;prev=r;f=r.f;
   if(r.done)break
  }
  assert.ok(r.done&&roadSamples>10,JSON.stringify({dir,roadSamples,contactSamples,nearTramSamples,r}));
  assert.ok(Math.hypot(r.x-end.x,r.y-end.y)<=8.01&&r.lift===0);
  }
  assert.ok(contactSamples>0,'same ground route would encounter honest avenue traffic');
 }
});

test('no starting from across the roadway; station-side crowd makes the walker wait and clear in place',()=>{
 const no=(...args)=>false;
 assert.equal(tramBridgeRun(tile,{x:p[0].x,y:p[0].y+75},1,walkable,no),null);
 assert.equal(tramBridgeRun(tile,p[0],1,walkable,()=>true),null);
 const r=tramBridgeRun(tile,p[0],1,walkable,no);
 const crowd=[-6,7,28].map((u,i)=>({x:p.at(-1).x+u,y:p.at(-1).y+2*i,c:1,s:0,halfLength:7,halfWidth:7,level:'surface'}));
 const blocked=(x,y,u,v)=>pedestrianVehicleBlocked(crowd,x,y,u,v);
 let f=0,a;
 for(let i=0;i<200&&!a?.blocked;i++){a=advanceTramBridge(r,f,1,.04,false,145,walkable,blocked);f=a.f}
 assert.equal(a.blocked,true);
 assert.equal(a.done,false);
 const b=advanceTramBridge(r,a.f,1,.04,false,145,walkable,blocked);
 assert.equal(b.f,a.f);
 let c=b;
 for(let i=0;i<60&&!c.done;i++)c=advanceTramBridge(r,c.f,1,.04,false,145,walkable,no);
 assert.equal(c.done,true);assert.equal(c.x,p.at(-1).x);
 const reverse=advanceTramBridge(r,a.f,-1,.04,false,145,walkable,no);
 assert.ok(reverse.f<a.f);
});
