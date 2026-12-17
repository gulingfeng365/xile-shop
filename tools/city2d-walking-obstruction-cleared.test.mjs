import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {journeyGuide,findFootPath} from '../site/city2d-journey-guide.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {flows,roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
const enabled=process.env.CITY_NATIONAL==='1';
const world=enabled?region(simulate(0)):null;if(world)expand(world,0,()=>{});
const goal={name:'真实入口',x:7843740,y:8347280},origin=[goal.x,goal.y-30],step={x:goal.x,y:goal.y-26};
const tile=world?.at(goal.x,goal.y);
const hit=(bodies,from,point)=>pedestrianVehicleBlocked(bodies,from[0],from[1],point.x,point.y);

test('after a witnessed vehicle clears its actual path edge, the bounded probe resumes the existing route before default backoff',{skip:!enabled},()=>{
 let occupied,clearedAt;
 for(let t=0;t<8000;t+=25){
  const traffic=flows(tile,t).map(roadVehicleFootprint);
  if(!occupied&&hit(traffic,origin,step))occupied={t,traffic};
  if(occupied&&!hit(traffic,origin,step)){clearedAt={t,traffic};break}
 }
 assert.ok(occupied&&clearedAt);
 let clock=0,position=[...origin],bodies=occupied.traffic,token=null,states=[],planTimes=[],checked=[],marker=null;
 const passable=(x,y)=>!blocker('street',x,y,world,true);
 const condition={width:world.w,maxNodes:3500,cell:10,passable,
  edgePassable:(a,b,u,v)=>passable((a+u)/2,(b+v)/2)&&!hit(bodies,[a,b],{x:u,y:v})};
 const nav=journeyGuide({canWalk:()=>true,currentPosition:()=>position,now:()=>clock,
  atPlatform:()=>Math.hypot(position[0]-goal.x,position[1]-goal.y)<16&&!hit(bodies,position,goal),
  startWalk:()=>token=[[step.x,step.y],[goal.x,goal.y]],
  continueWalk:()=>{planTimes.push(clock);return token=hit(bodies,position,step)?null:findFootPath(position,[goal.x,goal.y],condition)},
  blockedRetryDelay:6000,blockedRetryLimit:Infinity,
  retryWhen:p=>{checked.push({clock,x:p.x,y:p.y});return hit(bodies,position,p)},
  walkActive:r=>r===token&&!!r?.length,segmentEnded:r=>r===token&&!r?.length,
  stopWalk(){},publish:v=>states.push(v?.state),setMarker:q=>marker=q,clearMarker:()=>marker=null
 });
 nav.start({name:goal.name},'步行',goal,{retryObstructions:true});
 assert.equal(nav.obstruct(token,step),true);
 for(clock=250;clock<=1000;clock+=250)nav.tick();
 assert.equal(states.at(-1),'blocked');assert.deepEqual(planTimes,[250,500,750,1000]);
 bodies=clearedAt.traffic;
 for(clock=1050;clock<1250;clock+=50)nav.tick();
 assert.equal(states.at(-1),'blocked');
 clock=1250;nav.tick();
 assert.equal(states.at(-1),'walking','a cleared known lane should not wait until 7000ms');
 assert.deepEqual(planTimes,[250,500,750,1000,1250]);
 assert.deepEqual(position,origin,'planning uses real feet and cannot teleport the actor');
 assert.ok(marker&&token.length>1);
 assert.deepEqual(checked.filter(i=>i.clock>1000),[{clock:1250,x:step.x,y:step.y}]);
 for(let n=0;n<30&&states.at(-1)!=='arrived';n++){
  if(token?.length){const next=token.shift();assert.equal(hit(bodies,position,{x:next[0],y:next[1]}),false);position=next}
  clock+=50;nav.tick()
 }
 assert.equal(states.at(-1),'arrived');assert.equal(marker,null);
 console.log(JSON.stringify({fixture:{oldTrafficPhase:occupied.t,newTrafficPhase:clearedAt.t,from:origin,reached:position},
  defaultFallback:7000,resumedAt:1250,planTimes}));
});

test('a static or unproven obstruction keeps ordinary bounded backoff and cannot be treated as vehicle clearance',()=>{
 let now=0,tries=0,token={},last;
 const guide=journeyGuide({canWalk:()=>true,atPlatform:()=>false,currentPosition:()=>[0,0],
  startWalk:()=>token,continueWalk:()=>{tries++;return null},walkActive:()=>true,stopWalk(){},setMarker(){},clearMarker(){},
  publish:v=>last=v?.state,now:()=>now,retryWhen:()=>false,blockedRetryDelay:6000,blockedRetryLimit:Infinity});
 guide.start({name:'石墙旁'},'步行',{x:50,y:80},{retryObstructions:true});
 assert.equal(guide.obstruct(token,{x:5,y:8}),true);
 for(now=250;now<7000;now+=250)guide.tick();
 assert.equal(tries,4);assert.equal(last,'blocked');
 now=7000;guide.tick();assert.equal(tries,5);
});

test('official foot collision sends the attempted swept step, not its far destination',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(src,/transitGuide\?\.obstruct\(path,\{x:x0\+\(i-x0\)\*s\/d,y:y0\+\(j-y0\)\*s\/d\}\)/);
});
