import test from 'node:test';
import assert from 'node:assert/strict';
import {drawTraffic} from '../site/city2d-traffic.js';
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
