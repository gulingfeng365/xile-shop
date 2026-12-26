import test from 'node:test';
import assert from 'node:assert/strict';
import {drawTraffic,createRoadClearance} from '../site/city2d-traffic.js';
import {streetResponse} from '../site/city2d-incident.js';
import {streetCar} from '../site/city2d-fleet.js';
import {models,transitSize} from '../site/city2d-vehicles.js';

function canvas(){
 const faces=[],linear=[],radial=[],strokes=[];
 const c=new Proxy({orbit:0,createLinearGradient:(...points)=>{linear.push(points);return {addColorStop(){}}},
  createRadialGradient:(...points)=>{radial.push(points);return {addColorStop(){}}}},{
   get:(o,k)=>o[k]??(k==='fill'?()=>faces.push(o.fillStyle):k==='stroke'?()=>strokes.push(o.strokeStyle):()=>{})
  });
 return {c,faces,linear,radial,strokes}
}
const matchingBeam=(linear,length)=>linear.find(p=>p[0]===length-1&&p[2]===length+151);
test('actual ambient police model gets physical low beams and lit tails only upon scene lighting',()=>{
 const actual=Array.from({length:256},(_,i)=>streetCar(i)).find(v=>v.shape==='v-patrol'||v.shape==='v-police');
 assert.ok(actual);
 const v={...actual,x:130,y:285,angle:-Math.PI/2},length=models[v.shape][0];
 const day=canvas(),night=canvas();
 drawTraffic(day.c,[v],12345);
 drawTraffic(night.c,[v],12345,{lowBeam:true});
 assert.ok(!matchingBeam(day.linear,length));
 assert.ok(matchingBeam(night.linear,length));
 assert.ok(!day.faces.includes('#ff987c'));
 assert.ok(night.faces.includes('#ff987c'));
 assert.ok(!night.faces.includes('#ff432b')); // automatic lamps ≠ brake
});
test('bus dynamic lamps use its own nose rather than sedan geometry',()=>{
 const {c,linear,strokes}=canvas();
 drawTraffic(c,[{bus:true,x:130,y:285,angle:-Math.PI/2,color:'#317865',brake:false}],12345,{lowBeam:true});
 assert.ok(matchingBeam(linear,transitSize['公交'][0]/2));
 assert.ok(strokes.includes('#ff563f'));
});
test('actual response car render gets ordinary lights without requiring pursuit or new actor',()=>{
 const {c,linear}=canvas();
 streetResponse(c,{route:{},phase:'drive',x:150,y:245,angle:0},17000,null,null,true);
 assert.ok(matchingBeam(linear,models['v-patrol'][0]));
});

test('actual canvas renderer shows the courtesy line only while the driver yields',()=>{
 const clear=createRoadClearance(),text=[],{c}=canvas();
 c.fillText=message=>text.push(message);
 const row=x=>({x,y:125,angle:0,shape:'sedan',color:'#317865',route:'eastbound'});
 const foot={x:200,y:125,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface',roadPlace:'zebra'};
 drawTraffic(c,clear([{...row(145),brake:true}],[foot],0),0);
 assert.ok(!text.includes('您先过'));
 drawTraffic(c,clear([row(180)],[foot],50),50);
 // The finite approach still has room at 50 ms. The bumper reaches
 // the pedestrian on the next frame, and the courtesy window starts there.
 assert.ok(!text.includes('您先过'));
 const held=clear([row(180)],[foot],100);
 assert.ok(held[0].brake&&held[0].x<150);
 drawTraffic(c,held,100);
 assert.equal(text.filter(s=>s==='您先过').length,1);
 drawTraffic(c,clear([row(195)],[foot],2300),2300);
 drawTraffic(c,clear([row(205)],[],2350),2350);
 assert.equal(text.filter(s=>s==='您先过').length,1);
});

test('canvas distinguishes an impatient request from crossing courtesy without showing a passenger',()=>{
 const messages=[],{c}=canvas();c.fillText=message=>messages.push(message);
 drawTraffic(c,[{x:130,y:285,angle:0,color:'#317865',shape:'sedan',brake:true,yieldPrompt:'请让一下'}],0);
 assert.deepEqual(messages,['请让一下']);
});
