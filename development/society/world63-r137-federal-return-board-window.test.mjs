import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {federalAvenueBus as spec} from '../../site/city2d-federal-bus.js';
import {regionalCityBuses,registerRegionalStops,regionalFirstRelease,regionalSeparatedRelease} from '../../site/city2d-regional-bus.js';
import {resolveSurveyedBusCurb} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {drawTraffic,roadVehicleFootprint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const transitStops=new Map(),release=regionalSeparatedRelease(regionalFirstRelease([spec],transitStops),transitStops);
const adapter=regionalCityBuses({specs:release.primary});
registerRegionalStops(transitStops,release.primary);
const [home,reverse]=spec.stops,key=spec.key;
const tile=world.at(reverse.i*width,originY(reverse.j));
const curb=resolveSurveyedBusCurb(world,reverse,tile);
assert.equal(tile.key,241469164);
for(let n=0;n<400&&adapter.state(world,curb.x,curb.y)==='validating';n++)adapter.pump(world,{x:curb.x,y:curb.y,maxSteps:512,budgetMs:8});
assert.equal(adapter.state(world,curb.x,curb.y),'operating');
const start=adapter.nextArrival(world,0,key,reverse.name),end=start+9000;
assert.ok(Number.isFinite(start)&&start>9000);
const p=adapter.platform(world,reverse.name,key);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const main=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const slice=(a,b)=>{const i=main.indexOf(a),j=main.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return main.slice(i,j)};
const functions=slice('function arrivedAtTransitPlatform(','const journeyHud=')+
 slice('function federalHere(','function silverPlatformInteraction(')+
 slice('function canEnterSilver(','function enterSilverBus(')+
 slice('function updateSilverBus(','function matchingBusLine(');
const fixture=new Function('env',`
 const {world,adapter,transitStops,walkable,visibleStreetBusBoarding,column,row,roadVehicleFootprint,p,key,home,reverse}=env;
 const federalServices=()=>adapter.services(world),world63OwnerPlay=true;
 const transitPlatformPoint=(station,mode)=>{const p=adapter.platform(world,station.name);return p&&{...p,checkpoint:null}};
 const transportStops=transitStops,regionalBus=adapter,federalBoardPrompt={},busBoard={hidden:true},busCancel={},busHud={hidden:false},busCaption={};
 const indoor=()=>false,paused=()=>false,inDetention=()=>false;
 const document={hidden:false},renderedBuses=new Map();
 let x=p.x,y=p.y,t=0,autoTrip=null,silverRide=null,busWait=null,car=null,cab=null,cycleRide=null,passage=null,bridgeRide=null;
 let roadBodies=[];
 let forbiddenCalls=0;
 const enterSilverBus=()=>{forbiddenCalls++;throw Error('must not create a seat or change money')};
 const society={live:()=>true,trafficTime:()=>t,boardingIssue:()=>''};
 const silverTraffic=()=>adapter.at(world,t,key),silverRightBus={key:'other'},apricotBus={key:'other'},civicFeeder={key:'other'};
 const apricotLocal={nextArrival:()=>null},qingheBus=apricotLocal,campusFederalValidation=apricotLocal,xuelinValidation=apricotLocal;
 `+functions+`
 return {
  arm(){busWait={route:key,from:reverse.name,to:home.name,line:adapter.services(world).find(q=>q.from===reverse.name).line};busHud.hidden=false},
  read(phase,paint=true,foot=p){
   t=phase;x=foot.x;y=foot.y;
   const bus=silverTraffic();renderedBuses.clear();
   if(paint&&bus)renderedBuses.set(bus.route,bus);
   roadBodies=paint&&bus?[{...roadVehicleFootprint(bus),kind:'bus',route:bus.route,level:'surface'}]:[];
   updateSilverBus();
   return {bus,showing:!busHud.hidden&&!busBoard.hidden,wait:!!busWait,hudHidden:busHud.hidden,caption:busCaption.textContent,can:!!canEnterSilver(bus),forbiddenCalls};
  }
 }
`)({world,adapter,transitStops,walkable,visibleStreetBusBoarding,column,row,roadVehicleFootprint,p,key,home,reverse});

function paintMarker(car){
 const words=[],noop=()=>{},gradient=()=>({addColorStop:noop});
 const c=new Proxy({orbit:0,fillText(s){words.push(s)},createLinearGradient:gradient,createRadialGradient:gradient},
  {get:(o,k)=>k in o?o[k]:noop});
 drawTraffic(c,[car],0);return words;
}
test('same regional coach and cycle: moving before the berth → right-door dwell → closed on departure',t=>{
 fixture.arm();
 const before=fixture.read(start-1),open=fixture.read(start+1),late=fixture.read(end-1),after=fixture.read(end);
 assert.deepEqual([before.bus.cycle,late.bus.cycle,after.bus.cycle],[open.bus.cycle,open.bus.cycle,open.bus.cycle]);
 assert.equal(open.bus.vehicleId,key+':vehicle');
 assert.ok([before,late,after].every(q=>q.bus.vehicleId===open.bus.vehicleId));
 assert.deepEqual([before.showing,open.showing,late.showing,after.showing],[false,true,true,false]);
 assert.deepEqual([before.can,open.can,late.can,after.can],[false,true,true,false]);
 assert.deepEqual([before.bus.stopped,open.bus.stopped,late.bus.stopped,after.bus.stopped],[false,true,true,false]);
 assert.equal(open.bus.atStop,reverse.name);assert.equal(open.bus.nextStop,home.name);
 assert.equal(streetBusAccess(open.bus).side,1);
 assert.match(open.caption,/已停稳开门/);assert.match(after.caption,/等候开往 总统府站/);
 assert.deepEqual(paintMarker(before.bus),[]);assert.deepEqual(paintMarker(open.bus),['车门侧']);assert.deepEqual(paintMarker(after.bus),[]);
 assert.ok([before,open,late,after].every(q=>q.forbiddenCalls===0));
 t.diagnostic(JSON.stringify({start,end,platform:p,route:key,cycle:open.bus.cycle,vehicleId:open.bus.vehicleId}));
});
test('even with gates nominally open, absent same-frame rendering or leaving the physical spot hides boarding',()=>{
 fixture.arm();
 const unpainted=fixture.read(start+30,false);
 assert.equal(unpainted.bus.stopped,true);assert.equal(unpainted.showing,false);assert.equal(unpainted.wait,true);
 assert.equal(fixture.read(start+31,true).showing,true);
 const candidate=[curb.entrance&&{x:curb.entrance[0],y:curb.entrance[1]},...[-1,1].flatMap(d=>[
  {x:p.x+d*49,y:p.y},{x:p.x,y:p.y+d*49}
 ])].find(v=>v&&Math.hypot(v.x-p.x,v.y-p.y)>=29&&walkable(v.x,v.y)&&column(v.x)===column(p.x)&&row(v.y)===row(p.y));
 assert.ok(candidate);
 const far=fixture.read(start+32,true,candidate);
 assert.equal(far.bus.stopped,true);assert.equal(far.showing,false);assert.equal(far.hudHidden,true);assert.equal(far.wait,false);
 const again=fixture.read(start+33,true);
 assert.equal(again.showing,false);assert.equal(again.wait,false);assert.equal(again.forbiddenCalls,0);
});
