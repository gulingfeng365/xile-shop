import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observers} from '../site/city2d-witness.js';
import {roadVehicleFootprint,roadVehicleContact,createRoadClearance,flows} from '../site/city2d-traffic.js';

const row=(x,y=0,args={})=>({x,y,angle:0,shape:'sedan',route:'same-lane-car',...args});
const body=(x,y=0,args={})=>({...roadVehicleFootprint(row(x,y,args)),level:args.level??'surface'});
const contact=(from,to,...cars)=>roadVehicleContact(cars,from,to);

test('driver uses actual opposed body rectangles, and sweeps through a larger step rather than tunneling',()=>{
 const a=body(200);
 assert.equal(contact(body(10),body(110),a),null);
 assert.equal(contact(body(110),body(120),a),a);
 assert.equal(contact(body(10),body(400),a),a);
 assert.equal(contact(body(10,53),body(400,53),a),null);
 const bus=body(200,0,{bus:true});
 assert.equal(contact(body(10),body(65),bus),bus);
 assert.equal(contact(body(10,90),body(400,90),bus),null);
 assert.equal(contact(body(10,0,{level:'underpass'}),body(400,0,{level:'underpass'}),a),null)
});

test('rotation can be blocked, and an overlapping actor can only move away',()=>{
 const other=body(0,64);
 assert.equal(contact(body(0),body(0,0,{angle:1.57}),other),other);
});
test('previous overlap permits backing out, never diving further through the other vehicle',()=>{
 const other=body(0);
 assert.equal(contact(body(80),body(79),other),other);
 assert.equal(contact(body(80),body(82),other),null);
 assert.equal(contact(body(80),body(-150),other),other);
});

test('nearby traffic brakes along its own lane and releases progressively, never shunts or slips through',()=>{
 const clear=createRoadClearance(), obstacle=body(200);
 assert.equal(clear([row(0)],obstacle,0)[0].x,0);
 const approach=clear([row(4.6)],obstacle,50)[0];
 assert.ok(Math.abs(approach.x-4.6)<.000001);
 let first=null,last;
 for(let t=100;t<=1800;t+=50){
  last=clear([row(t*.092)],obstacle,t)[0];
  assert.equal(last.y,0);
  assert.ok(last.x<=82.001);
  if(last.brake)first??=last;
 }
 assert.equal(first?.brake,true);
 assert.ok(first.x>81&&first.x<82.001, JSON.stringify(first));
 assert.equal(last.brake,true);
 const stopped=clear([row(190)],null,1800)[0];
 assert.deepEqual(stopped,last);
 const resumed=clear([row(240)],null,1900)[0];
 assert.ok(resumed.x>last.x&&resumed.x<last.x+20,JSON.stringify(resumed));
 assert.equal(resumed.y,0);
});

test('unperturbed official nominal traffic agrees with a frozen scene or an empty player lane',()=>{
 const tile={x:0,y:0,dy:160,place:{promenade:true}};
 const cars=flows(tile,0);
 assert.ok(cars.length);
 const clear=createRoadClearance();
 assert.deepEqual(clear(cars,null,0),cars);
 assert.deepEqual(clear(cars,null,0),cars)
});

test('contacted NPC driver has brake and hazard feedback without moving sideways or blinking forever in a frozen scene',()=>{
 const draw=createRoadClearance(),old=row(30,22);
 draw([old],body(260,92),0);
 const during=draw([row(48,22)],null,30,roadVehicleFootprint,old.route)[0];
 assert.equal(during.x,30);assert.equal(during.y,22);
 assert.equal(during.brake,true);assert.equal(during.hazard,true);
 const after=draw([row(48,22)],null,30)[0];
 assert.equal(after.x,30);assert.equal(after.y,22);
 assert.equal(after.hazard,false);assert.notEqual(after.brake,true)
});

test('pedestrian contact uses a small ground footprint and nearby NPC react visually without any external action',()=>{
 const ped={x:152,y:0,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'};
 assert.equal(contact(body(89),body(107),ped),ped);
 assert.equal(contact(body(89,34),body(107,34),ped),null);
 const local=observers(),person=()=>({id:'test-npc',x:88,y:30}),event={key:'test-contact',kind:'traffic-contact',x:152,y:0};
 local.update([person()],[event],0);
 const talking=local.update([person()],[event],450);
 assert.equal(talking.length,1);
 assert.match(talking[0].speech,/先停|别挤/);
 assert.ok(['direct','back'].includes(talking[0].gesture));
});

test('backing away from a smaller already-overlapping body cannot be trapped by unchanged minimum depth',()=>{
 const body=roadVehicleFootprint({x:800,y:840,angle:-Math.PI/2,style:'sedan'});
 const person={x:800,y:812,c:1,s:0,halfLength:7,halfWidth:7};
 assert.equal(roadVehicleContact([person],body,{...body,y:841}),null);
 assert.equal(roadVehicleContact([person],body,{...body,y:839}),person);
});


test('moving NPC brakes for a standing player through a delayed frame, even with a parked car elsewhere',()=>{
 const clear=createRoadClearance();
 const foot={x:200,y:0,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'}, parked=body(100,75);
 // Even a delayed nominal position cannot bypass the real 200ms step cap.
 assert.equal(clear([row(135)], [foot,parked],0)[0].x,135);
 const held=clear([row(340)], [foot,parked],300)[0];
 assert.equal(held.brake,true);
 assert.equal(held.route,'same-lane-car');
 assert.equal(held.y,0);
 assert.ok(held.x>149&&held.x<150.001);
 assert.equal(foot.x,200);
 const release=clear([row(360)], [parked],350)[0];
 assert.ok(release.x>held.x&&release.x<held.x+10);
});

test('first render overlapping a standing player starts with bumper clearance on its own lane',()=>{
 const clear=createRoadClearance();
 const foot={x:200,y:12,c:1,s:0,halfLength:7,halfWidth:7,level:'surface'};
 const [held]=clear([row(218,12)], [foot],0);
 assert.equal(held.brake,true);
 assert.equal(held.route,'same-lane-car');
 assert.equal(held.y,12);
 assert.ok(held.x<150&&held.x>149);
 assert.equal(contact(roadVehicleFootprint(held),body(225,12),foot),foot);
 const [otherLevel]=createRoadClearance()([row(218,12)], [foot],0,v=>({...roadVehicleFootprint(v),level:'underpass'}));
 assert.equal(otherLevel.x,218);
});

test('drivers visibly yield only to a pedestrian actually stopping their movement; the cue expires and driving resumes',()=>{
 const clear=createRoadClearance();
 const foot={x:200,y:0,c:1,s:0,halfLength:7,halfWidth:7,level:'surface',kind:'pedestrian',roadPlace:'zebra'};
 assert.equal(clear([row(135,0,{brake:true})],[foot],0)[0].yieldPrompt,undefined);
 let held,started;
 for(let t=50;t<=500;t+=50){
  const q=clear([row(135+t*.092)],[foot],t)[0];
  if(q.brake){held=q;started=t;break}
  assert.equal(q.yieldPrompt,undefined);
 }
 assert.equal(held?.yieldPrompt,'您先过');
 assert.equal(held.brake,true);
 assert.ok(held.x>149&&held.x<150.001);
 assert.equal(clear([row(200)],[foot],started)[0].yieldPrompt,'您先过');
 const waiting=clear([row(230)],[foot],started+2300)[0];
 assert.equal(waiting.brake,true);
 assert.equal(waiting.yieldPrompt,undefined);
 const gone=clear([row(240)],[],started+2350)[0];
 assert.ok(gone.x>waiting.x&&gone.x<waiting.x+10);
 assert.equal(gone.yieldPrompt,undefined);
 const parked=body(200),parkedClear=createRoadClearance();
 parkedClear([row(100)],[parked],0);
 for(let t=50;t<=1000;t+=50)assert.equal(parkedClear([row(100+t*.092)],[parked],t)[0].yieldPrompt,undefined);
});

test('blocked drivers have varied patience, only request once, and never press through',()=>{
 const thresholds=new Set();
 let waited=0;
 for(let i=0;i<60;i++){
  const foot={x:200,y:0,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface',roadPlace:'road'};
  const clear=createRoadClearance(),car=(x,brake=false)=>row(x,0,{route:'driver:'+i,brake});
  clear([car(135)],[foot],0);
  let started;
  for(let t=50;t<=500;t+=50){
   const q=clear([car(135+t*.092)],[foot],t)[0];assert.equal(q.yieldPrompt,undefined);
   if(q.brake){started=t;break}
  }
  assert.ok(started!==undefined,'vehicle must stop at its physical approach, '+i);
  // A paused clock does not age a waiting driver, regardless of redraws.
  for(let j=0;j<20;j++)assert.equal(clear([car(205)],[foot],started)[0].yieldPrompt,undefined);
  assert.equal(clear([car(210)],[foot],started+4199)[0].yieldPrompt,undefined);
  let firstCue=null;
  for(let dt=4200;dt<=8200;dt+=100){
   const held=clear([car(230)],[foot],started+dt)[0];
   assert.ok(held.brake&&held.x<150.001);
   if(held.yieldPrompt==='请让一下'&&firstCue===null)firstCue=dt;
   else if(firstCue===null||dt>=firstCue+2000)assert.equal(held.yieldPrompt,undefined);
  }
  if(firstCue===null)waited++;
  else thresholds.add(firstCue);
  // A red/brake phase must never request or restart the single cue already spent.
  assert.equal(clear([car(240,true)],[foot],9000)[0].yieldPrompt,undefined);
  assert.equal(clear([car(245)],[foot],10000)[0].yieldPrompt,undefined);
  const held=clear([car(250)],[foot],17000)[0];
  assert.equal(held.yieldPrompt,undefined);
  const resumed=clear([car(270)],[],17050)[0];
  assert.ok(resumed.x>held.x&&resumed.x<held.x+10);
  assert.equal(resumed.yieldPrompt,undefined);
 }
 assert.deepEqual([...thresholds].sort((a,b)=>a-b),[4200,5100,6000]);
 assert.ok(waited>30&&waited<60);
});


test('a one millisecond frame cannot release a real pedestrian hold, but a cleared lane can',()=>{
 const clear=createRoadClearance();
 const foot={x:200,y:0,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface',roadPlace:'zebra'};
 clear([row(135)],[foot],0);
 let held,t;
 for(t=50;t<=500;t+=50){
  const q=clear([row(135+t*.092)],[foot],t)[0];
  if(q.brake){held=q;break}
 }
 assert.equal(held?.yieldPrompt,'您先过');
 const tiny=clear([row(240)],[foot],t+1)[0];
 assert.equal(tiny.brake,true);assert.equal(tiny.x,held.x);assert.equal(tiny.yieldPrompt,'您先过');
 const gone=clear([row(240)],[],t+2)[0];
 assert.notEqual(gone.brake,true);assert.ok(gone.x>tiny.x);assert.equal(gone.yieldPrompt,undefined);
});
