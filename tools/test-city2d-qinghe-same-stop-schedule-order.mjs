// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-qinghe-finder-eta-order.mjs
import {readFileSync} from 'node:fs';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {interlinedCityBus,qingheSpecs} from '../site/city2d-interlined-bus.js';
import {walkingConnectionDistance,longWalkingConnection,currentTripPlanner} from '../site/city2d-traffic-clock.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {unboardedTripCaption} from '../site/city2d-destination-search.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const hub='清河北苑',anchor={x:7949211,y:8364445},goal={x:7945860,y:8362976,name:'清河北苑西侧地图选点'};
const dispatch=interlinedCityBus();
for(let n=0;n<2400&&dispatch.state(world,anchor.x,anchor.y)==='validating';n++)dispatch.pump(world,{...anchor,maxSteps:256});
assert.equal(dispatch.state(world,anchor.x,anchor.y),'operating');
const services=dispatch.services(world);
const phase=(leg,when=0)=>{
 const t=dispatch.nextArrival(world,when,leg.line.route,leg.from);
 assert.ok(Number.isFinite(t));return Math.ceil(t)+1;
};
const points=new Map(services.map(l=>[l.from,streetBusStandingPoint(dispatch.at(world,phase(l),l.line.route))]));
assert.deepEqual(points.get(hub),anchor);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const step=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
const long=()=>{let base=260000,edge=200000;return (a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,
 roadway:(x,y)=>{const v=pedestrianRoadPlace(world.at(x,y),x,y);return v==='road'?1:v==='zebra'?.18:0},
 spend:k=>k==='roadside'?edge-->0:base-->0})};
assert.ok(walkable(goal.x,goal.y),'the same exact map pick is on the real foot graph');
const all=new Set(['公交','地铁']),only=new Set(['公交']);
const plan=(available,where,modes)=>currentTripPlanner(()=>[anchor.x,anchor.y],()=>({services:available,floorPoint:n=>points.get(n),
 verifiedWalking:step,verifiedLongWalking:long(),verifiedLongAccess:true,maxBoardings:3})).sample(where,modes).plan;
const real=plan(services,goal,all);
assert.equal(real.kind,'bus');
assert.equal(real.legs?.length,1,'not a repeated transfer');
assert.equal(real.line.name,'清河北苑 4 路','documents R136 static ranking, not a desired assertion for later ETA-aware ranking');
const t=1;
const rows=[1,4].map(n=>{
 const l=services.find(s=>s.from===hub&&s.line.name===`清河北苑 ${n} 路`);
 assert.ok(l&&plan([l],goal,only).kind==='bus','individually usable with Finder walking enabled');
 const board=phase(l,t),bus=dispatch.at(world,board,l.line.route);
 assert.equal(bus.stopped,true);assert.equal(bus.atStop,hub);assert.equal(bus.nextStop,l.to);
 return {line:l.line.name,to:l.to,wait:board-t,ride:Math.ceil(bus.arrivalPhase)-board,walk:Math.round(step(points.get(l.to),goal)),vehicle:bus.vehicleId};
});
assert.equal(rows[0].vehicle,rows[1].vehicle,'comparison is different runs of the same correctly scheduled physical bus');
assert.ok(rows[0].wait+rows[0].ride<rows[1].wait+rows[1].ride&&rows[0].walk<rows[1].walk,
 'at this phase the rejected option dominates actual transport time and pedestrian distance');
const walk=plan([],goal,all);assert.ok(['walk','unavailable'].includes(walk.kind));
const missing=plan([],{x:NaN,y:goal.y},all);assert.equal(missing.kind,'unavailable');
assert.match(unboardedTripCaption(goal.name,missing.kind,true),/^没找到.*公交路线。你可以改为步行/u);
const stock=name=>{
 const meta=qingheSpecs.flatMap(s=>s.stops).find(s=>s.name===name);
 const tile=meta&&world.at(meta.i*width,originY(meta.j));
 const p=tile?.stops?.['stop'+tile.key];
 return p?{x:p[0],y:p[1]}:null
};
const start=stock(hub);
assert.deepEqual(start,{x:7949211,y:8364449});
assert.equal(step(start,points.get(hub)),4,'actual Finder anchor is four passable units from the common right-side door');
const before=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const lo=before.indexOf('function sampleAutomaticTrip('),hi=before.indexOf('const sameAutoPlan=',lo);
assert.ok(lo>=0&&hi>lo);
const clock=createTrafficClock();
let now=10,scope='role-fixture',active=true,supplied=start;
const fresh={worldMs:1234500,motionMs:1,protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1};
assert.ok(clock.observe(fresh,now));
const scene={tripPlanner:{sample:()=>({from:supplied,plan:real})},world,document:{hidden:false},
 society:{visualReturnScope:()=>scope,live:()=>active,boardingIssue:()=>'',busDispatchTime:()=>clock.dispatchPhase(now)},
 qingheBus:dispatch,transitPlatformPoint:s=>stock(s),transportStops:{get:n=>n},walkingStationDistance:step};
const finder=Function(...Object.keys(scene),before.slice(lo,hi)+'return sampleAutomaticTrip;')(...Object.values(scene));
assert.equal(finder(goal,all).plan.line.name,'清河北苑 1 路');
const opts={origin:start,destination:goal,foot:stock,walk:step,current:()=>true,
 observation:{world,ground:world.busGroundRevision?.()??0,phase:1}};
assert.equal(dispatch.preferSameStop(world,real,{...opts,observation:{...opts.observation,ground:opts.observation.ground+1}}),real);
assert.equal(dispatch.preferSameStop(world,real,{...opts,origin:{...start,x:start.x+1}}),real);
assert.equal(dispatch.preferSameStop(world,real,{...opts,walk:()=>null}),real);
assert.equal(dispatch.preferSameStop(world,real,{...opts,walk:(a,b)=>a.x===stock('清河北苑西北站').x&&a.y===stock('清河北苑西北站').y?1700:step(a,b)}),real);
let same=true;
assert.equal(dispatch.preferSameStop(world,real,{...opts,walk:(a,b)=>{same=false;return step(a,b)},current:()=>same}),real);
assert.equal(dispatch.preferSameStop(world,{kind:'unavailable'},opts).kind,'unavailable');
assert.equal(finder(goal,new Set(['地铁'])).plan,real);
active=false;assert.equal(finder(goal,all).plan,real);active=true;
now+=36000;assert.equal(finder(goal,all).plan,real);
assert.ok(clock.observe({...fresh,paused:true,rate:0,revision:2},now));
assert.equal(finder(goal,all).plan,real);
console.log('Qinghe actual Finder: 4 → 1; old clock, paused, wrong ground, other curb, longer/invalid foot, changed identity and no option preserve the original plan');
