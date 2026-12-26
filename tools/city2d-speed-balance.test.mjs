import test from 'node:test';
import assert from 'node:assert/strict';
import {kmh,streetTrafficPace,metre} from '../site/city2d-grid.js';
import {footGait} from '../site/city2d-journey-guide.js';
import {physique} from '../site/city2d-body.js';
import {flows} from '../site/city2d-traffic.js';
import {fleet} from '../site/city2d-fleet.js';
import {driveSurfaceSpeed} from '../site/city2d-drive-ground.js';
import {railClock} from '../site/city2d-corridors.js';

const typical=physique({fitness:50},0);
const stride={walk:typical.walk,speed:typical.run,canRun:true,sprintUnits:typical.sprintUnits};
const walk=footGait({moving:true,stride});
const run=footGait({moving:true,wantsRun:true,stride});

function meanMoving(tile){
 const values=[];
 let prev=flows(tile,0);
 for(let t=50;t<=20000;t+=50){
  const now=flows(tile,t);
  for(const v of now){
   const p=prev.find(q=>q.route===v.route);
   if(!p||v.bus)continue;
   const speed=kmh(Math.hypot(v.x-p.x,v.y-p.y)*20);
   if(speed>1)values.push(speed);
  }
  prev=now;
 }
 return values.reduce((a,b)=>a+b,0)/values.length;
}

test('street cars, buses and trams are unmistakably faster than walking or running',()=>{
 assert.equal(walk.pace,36);
 assert.equal(run.pace,80);
 assert.ok(kmh(walk.pace)>5&&kmh(walk.pace)<6);
 assert.ok(kmh(run.pace)>11.5&&kmh(run.pace)<12.5);
 const local=meanMoving({x:840,y:0,dy:160,lake:false});
 const arterial=meanMoving({x:840,y:0,dy:160,lake:false,avenue:{j:1,n:2,city:0,edge:0,tram:false}});
 assert.ok(local>kmh(run.pace)*2,JSON.stringify({local,run:kmh(run.pace)}));
 assert.ok(arterial>kmh(run.pace)*2,JSON.stringify({arterial,run:kmh(run.pace)}));
 assert.ok(kmh(fleet[0][1]*driveSurfaceSpeed('paved'))>local);
 assert.ok(kmh(fleet[0][1]*driveSurfaceSpeed('sidewalk'))>kmh(run.pace));
 assert.ok(kmh(fleet[0][1]*driveSurfaceSpeed('green'))>kmh(run.pace));
 assert.equal(streetTrafficPace,2.5);
 const before=railClock(0,1),after=railClock(400,1);
 assert.equal(before.waiting,true);
 assert.ok(after.phase>before.phase);
 assert.ok(1260/12*streetTrafficPace/metre*3.6>kmh(run.pace)*2);
});
