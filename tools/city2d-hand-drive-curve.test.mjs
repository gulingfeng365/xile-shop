import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {streetTop,localLane} from '../site/city2d-grid.js';
import {roadCenter,followLane} from '../site/city2d-streets.js';
import {models} from '../site/city2d-vehicles.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';

const old=(tile,u,v,dx,dy)=>{
 if(Math.abs(dx)<.001&&tile.place?.bend&&!tile.avenue&&Math.abs(u-roadCenter(tile,v))<52)
  dx+=roadCenter(tile,v+dy)-roadCenter(tile,v);
 return [dx,dy]
};
const w=region(simulate(0));
w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const sample=(i,j)=>w.at(i*840+420,streetTop(j)+300);
const poses=[
 {name:'north-east facing south',tile:sample(8349,10885),v:90,dir:1,bend:56},
 {name:'south-west facing north',tile:sample(10633,10691),v:605,dir:-1,bend:-46}
];
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const ground=(x,y,angle)=>({...roadVehicleFootprint({shape:'compact',x,y,angle}),level:'surface'});
function run({tile,v,dir},heading,follow,{initialOffset=0,block=null,reverse=false}={}){
 const step=reverse?-4:4,h=dir*Math.PI/2+heading;
 const dx=step*Math.cos(h),dy=step*Math.sin(h),origin=tile.x;
 let y=tile.y+v,x=origin+roadCenter(tile,v)-dir*localLane/2+initialOffset,yaw=0,blocked='',deviation=0,peakYaw=0,finalBody;
 const groundY=y;
 let minimalGround='paved',n=0;
 for(;n<70;n++){
  const here=w.at(x,y),surface=driveSurface(here,x,y);
  if(surface!=='paved')minimalGround=surface;
  const [u,v]=surface==='paved'?follow(here,x-here.x,y-here.y,dx,dy):[dx,dy];
  const a=x+u,b=y+v,actual=h+yaw;
  if(!clearDriveHull(w,models.compact,a,b,actual)){blocked='fixture';break}
  if(block&&roadVehicleContact([block],ground(x,y,actual),ground(a,b,actual))){blocked='pedestrian';break}
  x=a;y=b;
  const sign=reverse?-1:1,offset=diff(Math.atan2(v*sign,u*sign),h);
  // The runtime's 60 Hz existing lane yaw smoothing, including clearance.
  const next=yaw+(offset-yaw)*(1-Math.exp(-22/60));
  if(clearDriveHull(w,models.compact,x,y,h+next)&&(!block||
      !roadVehicleContact([block],ground(x,y,h+yaw),ground(x,y,h+next))))yaw=next;
  peakYaw=Math.max(peakYaw,Math.abs(yaw));
  finalBody=ground(x,y,h+yaw);
  deviation=Math.max(deviation,Math.abs(x-(origin+roadCenter(tile,y-tile.y)-dir*localLane/2)));
 }
 return {n,x,y,moved:y-groundY,yaw,peakYaw,blocked,minimalGround,deviation,finalBody,lateralInput:n*dx,initialOffset}
}

test('almost-straight manual drive follows both surveyed bends while the thumb still drifts naturally',t=>{
 for(const p of poses){
  assert.equal(p.tile.place.bend,p.bend);
  const jitter=2*Math.PI/180,base=run(p,jitter,old),corrected=run(p,jitter,followLane);
  t.diagnostic(p.name+' '+JSON.stringify({baseline:{n:base.n,bias:base.deviation,blocked:base.blocked,surface:base.minimalGround},
   corrected:{n:corrected.n,bias:corrected.deviation,peakYaw:corrected.peakYaw,blocked:corrected.blocked,surface:corrected.minimalGround}}));
  assert.ok(base.deviation>=26);
  assert.equal(corrected.n,70);assert.equal(corrected.minimalGround,'paved');
  assert.ok(Math.abs(corrected.moved)>275&&corrected.deviation<10);
  const laneX=p.tile.x+roadCenter(p.tile,corrected.y-p.tile.y)-p.dir*localLane/2;
  assert.ok(Math.abs((corrected.x-laneX)-corrected.lateralInput)<1e-6,'not a lane-centering snap');
  assert.ok(corrected.peakYaw>.06,'body follows curved road rather than pointing down the old chord');
 }
});

test('real manual bends preserve strong steering, genuine obstacles and existing zero-input/reverse control',()=>{
 const p=poses[0],start=p.tile.x+roadCenter(p.tile,p.v)-36;
 const stick=9*Math.PI/180,dx=-4*Math.sin(stick),dy=4*Math.cos(stick);
 assert.deepEqual(followLane(p.tile,start-p.tile.x,p.v,dx,dy),[dx,dy],'deliberate diagonal passes through unchanged');
 assert.deepEqual(followLane(p.tile,start-p.tile.x,p.v,0,0),[0,0],'no implicit auto drive');
 const reverseAt={...p,v:370};
 const reverse=run(reverseAt,0,followLane,{reverse:true});
 assert.ok(reverse.moved<0&&reverse.deviation<1e-7,'reverse follows the same lane without turning the car around');
 const y=p.tile.y+218,x=p.tile.x+roadCenter(p.tile,218)-36;
 const pedestrian={x,y,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'};
 const stopped=run(p,0,followLane,{block:pedestrian});
 assert.equal(stopped.blocked,'pedestrian');
 assert.ok(stopped.n>3&&stopped.n<70);
 assert.equal(stationaryRoadOverlap(stopped.finalBody,pedestrian),false);
 const axial=run(p,0,followLane),oldAxial=run(p,0,old);
 assert.deepEqual(axial,oldAxial,'ordinary north/south keyboard steering is unchanged');
});
