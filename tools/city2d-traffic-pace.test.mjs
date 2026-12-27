import test from 'node:test';
import assert from 'node:assert/strict';
import {flows,junctionTraffic} from '../site/city2d-traffic.js';
import {national,kmh,expressTrafficPace,streetTrafficPace,streetMotionMs} from '../site/city2d-grid.js';
import {laneMotion} from '../site/city2d-boulevard.js';
import {signalPhase} from '../site/city2d-streets.js';
import {instruction} from '../site/city2d-junction.js';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';

const tile={x:840,y:0,dy:160,lake:false};
const dt=50;
const speeds=(get,start=0,end=10000)=>{
 const out=[];
 let prev=[];
 for(let t=start;t<=end;t+=dt){
  const cars=get(t);
  for(const v of cars){
   const p=prev.find(p=>p.route===v.route);
   if(p)out.push({v,t,km:kmh(Math.hypot(v.x-p.x,v.y-p.y)*1000/dt)});
  }
  prev=cars;
 }
 return out;
};
test('NPC road travel progresses at neighbourhood speeds on one shared running clock',()=>{
 const clock=createTrafficClock();
 clock.observe({worldMs:0,paused:false},0);
 const local=speeds(t=>flows(tile,clock.phase(t)));
 const ordinary=local.filter(p=>!p.v.axis&&!p.v.bus);
 assert.ok(ordinary.length>100);
 assert.ok(ordinary.some(p=>p.km>26*streetTrafficPace-1));
 assert.ok(ordinary.some(p=>p.km===0&&p.v.brake));
 const bus=speeds(t=>flows({...tile,x:0},clock.phase(t))).filter(p=>p.v.bus);
 assert.ok(bus.some(p=>p.km===0&&p.v.stopped));
 assert.ok(Math.max(...bus.map(p=>p.km))<55*streetTrafficPace);
 clock.observe({worldMs:50000,paused:true},200);
 assert.deepEqual(flows(tile,clock.phase(5000)),flows(tile,clock.phase(9000)));
});
test('the arterial has both red stops and flowing traffic; screen and traffic law use same authority',()=>{
 const road={...tile,avenue:{j:1,n:2,city:0,edge:0,tram:false}};
 const samples=speeds(t=>flows(road,t));
 assert.ok(samples.some(({v,km,t})=>km<.001&&v.brake&&signalPhase(t)[0]===0));
 assert.ok(samples.some(({v,km,t})=>!v.brake&&km>26&&signalPhase(t)[0]===2));
 for(let t=0;t<=10000;t+=dt){
  const actual=instruction({key:'site'},t*50);
  assert.deepEqual(actual.lights,signalPhase(t));
 }
 assert.equal(expressTrafficPace,2.4);
});
test('manual red holds the queued car before the crossing, green releases without crawling',()=>{
 const car={shape:'sedan',route:'car',x:-188,y:36,angle:0,axis:0,d:1};
 const q=junctionTraffic(),node={key:'road',x:0,y:0,bars:[100,100],widths:[50,50]};
 const run=(ms,green)=>q([car],new Map([[node,{node,mode:'手动',lights:[green?2:0,0]}]]),ms)[0];
 for(let t=0;t<=1200;t+=dt)assert.ok(run(t,false).x<=-164);
 let previous=run(1250,true).x,top=0;
 for(let t=1300;t<=2350;t+=dt){
  const now=run(t,true).x;
  top=Math.max(top,kmh((now-previous)*1000/dt));previous=now;
 }
 assert.ok(top>26);
});

test('right-of-way timing is unchanged; the moving car crosses the tile seam continuously',()=>{
 for(let lane=0;lane<3;lane++)for(const d of [-1,1]){
  const centre=-2.5+.12+.19*lane+(d<0?.14:0)+1.25;
  const wall=centre/streetTrafficPace;
  assert.ok(Math.abs(laneMotion(centre,lane,d).x)<1e-6);
  assert.equal(signalPhase(wall*1000)[0],2);
  assert.equal(signalPhase((wall+5/streetTrafficPace)*1000)[1],2);
  const a=laneMotion(4.999,lane,d),b=laneMotion(5.001,lane,d);
  assert.equal(b.cycle-a.cycle,1);
  assert.ok(Math.abs(b.x+840-a.x)<.2);
 }
 for(let t=0;t<10000;t+=dt)assert.deepEqual(signalPhase(t),signalPhase(t+10000/streetTrafficPace));
 const tunnel={...tile,network:{tunnel:true},avenue:{j:1,n:2,city:0,edge:0,tram:false}};
 const free=speeds(t=>flows(tunnel,t));
 assert.ok(free.length>100);
 assert.ok(free.every(p=>Math.abs(p.km-30.24*streetTrafficPace)<1e-6&&!p.v.brake));
});

test('a speed-limited sample keeps its cruise speed at different frame rates',async()=>{
 const {createRoadClearance}=await import('../site/city2d-traffic.js');
 const {TRAFFIC_CRUISE}=await import('../site/city2d-traffic-panic.js');
 for(const fps of [15,20,30,60,120]){
  const clear=createRoadClearance();
  let car;
  for(let i=0;i<=fps;i++){
   const t=i*1000/fps;
   [car]=clear([{route:'free',x:t*.21,y:0,angle:0,shape:'sedan'}],[],t);
  }
  assert.ok(Math.abs(car.x-TRAFFIC_CRUISE)<.001,JSON.stringify({fps,x:car.x}));
 }
});

test('after a real road block a delayed car regains speed, including repeated clock ticks',async()=>{
 const {createRoadClearance,roadVehicleFootprint}=await import('../site/city2d-traffic.js');
 const clear=createRoadClearance();
 const rear={route:'behind',x:0,y:0,shape:'sedan',angle:0};
 const block={...roadVehicleFootprint({...rear,x:130}),kind:'car',route:'front'};
 let car;
 for(let t=0;t<=800;t+=50)[car]=clear([{...rear,x:t*.2}],[block],t);
 assert.ok(car.brake);
 const start=car.x;
 for(let t=850;t<=1850;t+=50){
  const wanted=[{...rear,x:t*.2}];
  [car]=clear(wanted,[],t);
  const [repeat]=clear(wanted,[],t);
  assert.equal(repeat.x,car.x);
  if(t===850)assert.ok(car.x>start&&car.x<start+1);
 }
 assert.ok(car.x-start>32&&car.x-start<40);
});
test('local westbound bus approaches the curb and leaves without a lateral step',()=>{
 const bus=t=>flows({...tile,x:0},t/streetTrafficPace).find(v=>v.bus);
 const parked=bus(1500);
 const curb=national?395:235;
 assert.ok(parked.stopped);
 assert.deepEqual([parked.x,parked.y,parked.angle],[235,curb,Math.PI]);
 assert.equal(bus(-4500).y,curb+9);
 assert.equal(bus(4900).y,curb+9);
 let prev=bus(-4500),inbound=false,outbound=false;
 for(let t=-4497.5;t<=4900;t+=2.5){
  const v=bus(t);
  assert.equal(v.route,parked.route);
  assert.ok(v.y>=curb&&v.y<=curb+9);
  assert.ok(Math.abs(v.y-prev.y)<.06,'side shift at '+t);
  assert.ok(Math.abs(v.angle-prev.angle)<.004,'yaw step at '+t);
  if(v.stopped)assert.deepEqual([v.x,v.y,v.angle],[parked.x,parked.y,parked.angle]);
  if(v.y<prev.y&&v.angle>Math.PI)inbound=true;
  if(v.y>prev.y&&v.angle<Math.PI)outbound=true;
  prev=v;
 }
 assert.ok(inbound&&outbound);
});
