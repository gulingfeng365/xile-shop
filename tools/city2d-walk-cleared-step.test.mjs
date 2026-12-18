import assert from 'node:assert/strict';
import test from 'node:test';
import {journeyGuide} from '../site/city2d-journey-guide.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';

function playback(guide,{clearAt=60,originOfBlock='car',manualAt=Infinity,suspendUntil=0,mode='步行',againAt=Infinity,plannerClearAt=0}={}){
 let clock=0,walk=null,resumed=null,stop=0,arrival=0;
 const from=[8932226,7696836],step={x:from[0]+4,y:from[1]},destination={x:from[0]+200,y:from[1],name:'街角'};
 const attempts=[],checks=[],states=[];
 const shape=roadVehicleFootprint({x:0,y:0,angle:0,shape:'v-med'});
 const car={...shape,x:step.x+shape.halfLength+5,y:from[1]};
 const bodies=()=>originOfBlock==='car'?[{...car,x:car.x+(clock>=clearAt&&clock<againAt?20:0)}]:[];
 const vehicleBlocks=p=>pedestrianVehicleBlocked(bodies(),...from,p.x,p.y);
 const plan=point=>{
  assert.deepEqual([point.x,point.y],[destination.x,destination.y]);
  attempts.push(clock);
  if(clock<plannerClearAt||vehicleBlocks(step))return null;
  return walk=[[step.x,step.y]];
 };
 const controller=guide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>from,
  startWalk:point=>{if(clock===0)return walk=[[step.x,step.y]];return plan(point);},continueWalk:plan,
  walkActive:token=>token===walk,stopWalk:()=>{walk=null;stop++;},setMarker:()=>{},clearMarker:()=>{},
  publish:v=>{states.push(v?.state);if(v?.state==='walking'&&clock>0)resumed=clock;},
  retryWhen:p=>{checks.push({at:clock,x:p.x,y:p.y,blocked:vehicleBlocks(p)});return checks.at(-1).blocked;},
  blockedRetryDelay:6000,blockedRetryLimit:Infinity,suspended:()=>clock<suspendUntil,now:()=>clock});
 controller.start({name:'街角'},mode,destination,{retryObstructions:true,onArrival:()=>arrival++});
 assert.equal(vehicleBlocks(step),originOfBlock==='car');
 const accepted=controller.obstruct(walk,step);
 if(mode==='步行')assert.equal(accepted,true);
 for(clock=5;clock<=250;clock+=5)controller.tick({manual:clock>=manualAt});
 return {resumed,checks,states,attempts,stop,arrival};
}

test('verified moving blocker clears: first early swept-edge check, not the distant marker, resumes the same walking request',()=>{
 const first=playback(journeyGuide),second=playback(journeyGuide,{clearAt:115});
 assert.equal(first.resumed,75);assert.equal(second.resumed,150);
 assert.deepEqual(first.attempts,[75]);assert.deepEqual(second.attempts,[150]);
 assert.deepEqual(first.checks.map(c=>[c.at,c.blocked]),[[0,true],[75,false]]);
 assert.deepEqual(second.checks.map(c=>[c.at,c.blocked]),[[0,true],[75,true],[150,false]]);
 assert.ok(second.checks.every(c=>c.x===8932230&&c.y===7696836));
 assert.equal(first.arrival,0);
});
test('only two early checks; fixed, persistent, cancelled and transit motion keep their original behaviour',()=>{
 const blocked=playback(journeyGuide,{clearAt:Infinity}), fixed=playback(journeyGuide,{originOfBlock:'prop'}),
  manual=playback(journeyGuide,{manualAt:25}), modal=playback(journeyGuide,{suspendUntil:180}),
  bus=playback(journeyGuide,{mode:'公交'}), returns=playback(journeyGuide,{clearAt:115,againAt:145}),
  stillNoRoute=playback(journeyGuide,{plannerClearAt:250});
 assert.deepEqual(blocked.attempts,[250]);assert.deepEqual(blocked.checks.map(q=>q.at),[0,75,150]);
 assert.equal(blocked.resumed,null);assert.equal(fixed.resumed,250);assert.deepEqual(fixed.checks.map(q=>q.at),[0]);
 assert.equal(manual.resumed,null);assert.equal(modal.resumed,180);assert.equal(bus.resumed,null);
 assert.equal(returns.resumed,null);assert.deepEqual(returns.attempts,[250]);
 assert.deepEqual(stillNoRoute.attempts,[75,250]);assert.equal(stillNoRoute.resumed,250);
 for(const r of [blocked,fixed,manual,modal,bus,returns,stillNoRoute])assert.equal(r.arrival,0);
});
