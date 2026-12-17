import assert from 'node:assert/strict';
import test from 'node:test';
import {currentTripPlanner,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';

const modes=new Set(['公交']);
const line=(name,from,to)=>({from,to,line:{name,label:name,mode:'公交',route:name,path:[from,to]}});
const stops={Across:{x:190,y:200},Near:{x:60,y:300},East:{x:342,y:200},End:{x:870,y:230}};
const physical=[line('cross','Across','End'),line('near','Near','End'),line('east','East','End')];
const isFoot=(x,y)=>x>0&&x<1000&&y>0&&y<550&&!(x>=150&&x<=174),access=(a,b)=>walkingConnectionDistance(a,b,{width:1100,walkable:isFoot});

test('plan starts at the real feet, excludes unreachable Euclidean-nearest curb, and rechecks current origin before confirming',()=>{
 let feet=[120,200];
 const planner=currentTripPlanner(()=>feet,()=>({services:physical,floorPoint:n=>stops[n],walkingAccess:access}));
 const selectedDestination={name:'终点',x:920,y:240};
 assert.equal(access({x:120,y:200},stops.Across),null);
 const first=planner.sample(selectedDestination,modes);
 assert.deepEqual(first.from,{x:120,y:200});assert.equal(first.plan.from,'Near');
 feet=[350,225];
 const changed=planner.confirm(selectedDestination,modes,first);
 assert.deepEqual(changed.from,{x:350,y:225});assert.equal(changed.plan.from,'East');assert.equal(changed.changed,true);
 feet=[354,227];
 const accepted=planner.confirm(selectedDestination,modes,changed);
 assert.equal(accepted.changed,false);assert.deepEqual(accepted.from,{x:354,y:227});
 assert.equal(accepted.plan.line.route,'east');
});

test('walking connector finds a route around a wall, never a straight-line teleport',()=>{
 const follows=(x,y)=>x>=0&&y>=0&&x<400&&y<400&&!(x>=150&&x<=174&&y<300);
 const a={x:120,y:200},b={x:195,y:200};
 const d=walkingConnectionDistance(a,b,{width:410,walkable:follows});
 assert.ok(d>230&&d<350,d);
 assert.equal(walkingConnectionDistance(a,{x:170,y:200},{width:410,walkable:follows}),null);
});

test('walk and walk handoff after alighting always resample actual position, never board or claim unseen transfers',()=>{
 let feet=[45,80],launch=[];
 const planner=currentTripPlanner(()=>feet,()=>({services:physical,floorPoint:n=>stops[n],walkingAccess:access}));
 const target={name:'近处',x:248,y:80};
 const options=new Set();
 const original=planner.sample(target,options);assert.equal(original.plan.kind,'walk');
 feet=[90,110];
 assert.deepEqual(planner.confirm(target,options,original).from,{x:90,y:110});
 const guide=journeyGuide({
  atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>feet,
  startWalk:p=>{launch.push({feet:[...feet],point:p});return [feet]},
  walkActive:()=>true,stopWalk:()=>{},setMarker:()=>{},clearMarker:()=>{},publish:()=>{}
 });
 guide.start(target,'步行',target);assert.deepEqual(launch[0].feet,[90,110]);
 feet=[870,230];const last={name:'邻站',x:900,y:255};guide.start(last,'步行',last);
 assert.deepEqual(launch[1].feet,[870,230]);assert.equal(launch[1].point,last);
 const beyond={x:3000,y:240},partial=planner.sample(beyond,modes).plan;
 assert.ok(partial.kind==='unavailable'||partial.kind==='bus-partial');assert.equal(partial.seat,undefined);
});
