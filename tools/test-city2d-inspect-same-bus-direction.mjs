// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-inspect-same-bus-direction.mjs
import {readFileSync} from 'node:fs';
const citySource=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const cityStart=citySource.indexOf('function openStreetInspection('),cityEnd=citySource.indexOf('function localRoadBody(',cityStart);
if(cityStart<0||cityEnd<=cityStart)throw Error('missing original inspection handler');
const originalHandler=citySource.slice(cityStart,cityEnd);
const hostSource="const {positions,services,ground}=p;\n const world63OwnerPlay=true,stop=()=>{},clearInput=()=>{},colors=[],paintNames=[],catalog={},roadModels={};\n const society={roadClockPaused:()=>false},silverService={services:()=>services,wait:leg=>{waiting=leg;return true}};\n const transportStops=positions,transitPlatformPoint=p=>p;\n const walkable=(u,v)=>ground(u,v)&&(!missing||![positions.get('杏花北苑西南站'),positions.get('杏花北苑')].some(q=>u===q.x&&v===q.y));\n const arrivedAtTransitPlatform=p=>p&&Math.hypot(p.x-x,p.y-y)<29;\n const nodes={title:{},body:{},visit:{removeAttribute(){}},rides:{replaceChildren(...q){next=q[0]}}};\n const $=id=>nodes[id],modal={showModal(){},close(){}},button=(name,click)=>({name,click});\n let next=null,finder=0,walking=null,waiting=null;\n const openTransportDesk=()=>{finder++},guideWalkingDestination=(...q)=>{walking=q};\n __FUNCTION\n return {view:openStreetInspection,next:()=>next.name,tap:()=>next.click(),caption:()=>nodes.body.textContent,route:()=>walking,wait:()=>waiting,finder:()=>finder};\n".replace('__FUNCTION',()=>originalHandler);
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {apricotBus,apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';
import {roadVehicleFootprint,inspectableRoadVehicle,streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {apricotShortBus,apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compileApricotBus(world),[north,south]=route.stations;
const ground=(x,y)=>!blocker('street',x,y,world,true);
const local=apricotShortBus({specs:apricotShortSpecs.filter(s=>s.name==='杏花北苑 5 路'),timer:()=>0});
for(let i=0;i<35&&!local.services(world).length;i++)local.pump(world,{x:north.footX,y:north.footY,maxSteps:320});
const extra=local.services(world);assert.equal(extra.length,2);
const stop6=s=>({x:s.footX,y:s.footY});
const localEnd=local.finderPlatform(world,'杏花北苑东站');assert.ok(localEnd);
const positions=new Map([[north.name,stop6(north)],[south.name,stop6(south)],['杏花北苑东站',localEnd]]);
const line={mode:'公交',route:apricotBus.key,name:apricotBus.name,label:apricotBus.name};
const services=[{from:north.name,to:south.name,line},{from:south.name,to:north.name,line},...extra];
const start=Math.ceil(9000+route.legs[0].travel)+100,boards=apricotBusAt(start,route);
assert.equal(boards.atStop,south.name);assert.equal(boards.nextStop,north.name);
const right=streetBusStandingPoint(boards);assert.equal(visibleStreetBusBoarding(boards,boards,right.x,right.y,{walkable:ground}),true);
const fit=(bus,feet)=>{
 const body={...roadVehicleFootprint(bus),level:'surface',vehicle:bus};
 return inspectableRoadVehicle([body],feet.x,feet.y,(u,v)=>{
  const dx=u-feet.x,dy=v-feet.y,d=Math.hypot(dx,dy);for(let t=8;t<d-6;t+=8)if(!ground(feet.x+dx*t/d,feet.y+dy*t/d))return false;return true;
 })?.vehicle?.vehicle===bus
};
assert.ok(fit(boards,right));
let incoming=null;
for(let ahead=10;ahead<=4500;ahead+=35){
 const phase=route.cycleMs-ahead,bus=apricotBusAt(phase,route);
 if(bus&&!bus.stopped&&!bus.atStop&&bus.nextStop===north.name&&fit(bus,stop6(north))){incoming={phase,bus};break;}
}
assert.ok(incoming,'real moving bus view from the exact north landing');
const controls={};const open=(x,y,missing=false)=>Function('p','x','y','missing',hostSource)({positions,services,ground},x,y,missing);
const streetFoot={x:north.footX-32,y:north.footY};
assert.ok(ground(streetFoot.x,streetFoot.y)&&fit(incoming.bus,streetFoot));
assert.ok(Object.values(world.at(streetFoot.x,streetFoot.y).stops).every(p=>Math.hypot(p[0]-streetFoot.x,p[1]-streetFoot.y)>=29));
const called=open(streetFoot.x,streetFoot.y);
called.view(incoming.bus);assert.equal(called.next(),'导航到可乘站牌','do not wait at reverse terminus');
called.tap();assert.match(called.route()[0],/杏花北苑西南站/);assert.equal(called.wait(),null);
const denied=open(north.footX,north.footY,true);
denied.view(incoming.bus);
assert.equal(denied.next(),'打开找地点','known matching direction with unavailable footpoint must not fall back to another bus');
assert.match(denied.caption(),/未核对.*同方向/);denied.tap();assert.equal(denied.finder(),1);
assert.equal(denied.route(),null);assert.equal(denied.wait(),null);
const joint=open(right.x,right.y);joint.view(boards);
assert.equal(joint.next(),'在本站候车');joint.tap();assert.equal(joint.wait().line.route,apricotBus.key);
assert.equal(joint.wait().to,north.name);
assert.equal(visibleStreetBusBoarding(boards,{...boards,nextStop:south.name},right.x,right.y,{walkable:ground}),false);
console.log(JSON.stringify({incomingPhase:incoming.phase,incomingStop:incoming.bus.nextStop,clickableFoot:streetFoot,firstStop:called.route()[0],otherModeFinder:denied.finder(),physicalDeny:true,seatWrites:0}));
