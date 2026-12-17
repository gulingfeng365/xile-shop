import test from 'node:test';
import assert from 'node:assert/strict';
import {camera} from '../site/city2d-orbit.js';
import {cars} from '../site/city2d-transit.js';
import {createDrivingLook,drivingLookTarget} from '../site/city2d-projection.js';

const pose=[7848812,8348120],cssMove=(a,b)=>Math.hypot(a.sx-b.sx,a.sy-b.sy);
const viewport=(w,h,zoom=1)=>({w,h,scale:Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960))});
function projected([a,b],{w,h,scale},angle=Math.PI*2){
 const [x,y]=pose;
 // Same non-clamped local street coordinates and rendered camera as draw().
 // The viewport is away from edge framing and world bounds.
 return camera(angle,x,y,w,h,scale,w/2-(x+a)*scale,h/2-(y+b)*scale,angle===Math.PI*2);
}
const converge=(look,args,until=2000)=> {
 let last;
 for(let time=0;time<=until;time+=1000/60)last=look.sample(time,args);
 return last;
};

test('with the same stopped vehicle pose, the actual north camera eases previously abrupt shifts on phone and desktop',()=>{
 const coastSpeed=cars.find(([name])=>name==='海蓝轿车')[1];
 assert.equal(coastSpeed,660);
 for(const screen of [viewport(412,915),viewport(1440,900),viewport(412,915,1.35)]){
  for(const heading of [0,Math.PI/2,Math.PI/4,Math.PI]){
   const look=createDrivingLook(),args={active:true,heading,speed:coastSpeed,scale:screen.scale};
   const before=projected(converge(look,args),screen),target=projected(drivingLookTarget(heading,0),screen);
   const old=cssMove(projected(drivingLookTarget(heading,coastSpeed),screen),target);
   assert.ok(old>100,[screen,heading,old].join());
   const stopped={...args,speed:0};
   let paint=before,delta=Infinity,largest=0,first;
   for(let frame=1;frame<=75;frame++){
    const next=projected(look.sample(2000+frame*1000/60,stopped),screen);
    const distance=cssMove(next,target),step=cssMove(next,paint);
    if(frame===1)first=step;
    assert.ok(distance<=delta+1e-7);
    assert.ok(step<=12.000001);
    largest=Math.max(largest,step);paint=next;delta=distance;
   }
   assert.ok(first<old*.12);
   assert.ok(largest<=12.000001);
   assert.ok(cssMove(paint,target)<.21);
   assert.deepEqual(paint.point(paint.sx,paint.sy),pose);
  }
 }
});

test('one slow/background frame never consumes the whole offset; same timestamp cannot advance it twice',()=>{
 const screen=viewport(428,900,2);
 const look=createDrivingLook(),args={active:true,heading:0,speed:660,scale:screen.scale};
 const before=projected(converge(look,args),screen),target=projected([0,0],screen);
 const stopped={...args,speed:0};
 const background=35_000;
 const shown=projected(look.sample(background,stopped),screen);
 assert.ok(cssMove(before,shown)>1);
 assert.ok(cssMove(before,shown)<=12.000001);
 assert.ok(cssMove(shown,target)>200);
 assert.equal(cssMove(shown,projected(look.sample(background,stopped),screen)),0);
 const lowFPS=projected(look.sample(background+160,stopped),screen);
 assert.ok(cssMove(shown,lowFPS)<=12.000001);
});

test('leaving the street driver camera resets its look (dismount, interior, orbit, rail or first-person)',()=>{
 const screen=viewport(412,915),look=createDrivingLook();
 const args={active:true,heading:0,speed:660,scale:screen.scale};
 const previous=converge(look,args);
 assert.ok(previous[0]>90);
 assert.deepEqual(look.sample(2010,{...args,active:false}),[0,0]);
 assert.deepEqual(look.sample(2015,args),[0,0]);
 assert.ok(look.sample(2065,args)[0]>0);
 look.reset(); // Enter a different car; no transfer of the old lead.
 assert.deepEqual(look.sample(2070,args),[0,0]);
 // Non-north projection does not consume either origin for its centre.
 const angle=Math.PI/4;
 assert.equal(cssMove(projected(previous,screen,angle),projected([0,0],screen,angle)),0);
});
