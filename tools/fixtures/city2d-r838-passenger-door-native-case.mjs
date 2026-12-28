import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {civicFeeder,civicFeederAt,clockedCivicFeeder} from '../../site/city2d-apricot-civic-bus.js';
import {civicFeederPhasePolicy} from '../../site/city2d-apricot-civic-geometry.js';
import {physicalBusWork,apricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {streetBusPassengerDoor,streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint,drawTraffic} from '../../site/city2d-traffic.js';
import {scheduledBusRiders} from '../../site/city2d-npc-street-mobility.js';
import {scheduledBusRiders as originalRiders} from '../../site/city2d-npc-street-mobility-original.js';
import {drawTraffic as originalDraw,visibleStreetBusBoarding as originalBoard} from '../../site/city2d-traffic-original.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {surveyLine,fleet,headway} from '../../site/city2d-apricot-network.js';
const world=expand(region(simulate(0)),0,()=>{});
const done=it=>{for(;;){let r=it.next();if(r.done)return r.value}};
function ctx(){
 const texts=[],base={orbit:0,flatOrbit:false,canvas:{width:1024,height:768},fillText:t=>texts.push(t),measureText:t=>({width:String(t).length*7}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})};
 const c=new Proxy(base,{get(t,p){if(p in t)return t[p];return ()=>{}},set(t,p,v){t[p]=v;return true}});
 return {c,texts}
}
const right=(b,p)=>-(p.x-b.x)*Math.sin(b.angle)+(p.y-b.y)*Math.cos(b.angle);
test('original live lineage civic terminal physically unloads through invisible door; candidate draws exactly one real right-side unload opening and never allows a new boarding',()=>{
 const long=done(physicalBusWork(world,civicFeeder));
 assert.ok(long,'actual real map civic feeder geometry');
 const short=done(physicalBusWork(world,apricotBus));
 assert.ok(short,'actual original short service geometry');
 const compiled=clockedCivicFeeder(short,long,civicFeederPhasePolicy);
 assert.ok(compiled?.hold>=3000);
 const phase=compiled.period+1200,b=civicFeederAt(phase,compiled);
 assert.ok(b?.passengerLayover&&b.atStop===null&&b.doorX===undefined);
 assert.equal(streetBusAccess(b),null);
 const old=originalRiders([b],phase);assert.equal(old.people[0]?.travel,'下车');
 const oldPaint=ctx();originalDraw(oldPaint.c,[b],phase);assert.ok(!oldPaint.texts.includes('下车侧'));
 const access=streetBusPassengerDoor(b);assert.ok(access?.alightOnly);
 const paint=ctx();drawTraffic(paint.c,[b],phase);assert.deepEqual(paint.texts.filter(t=>t==='下车侧'),['下车侧']);
 const rider=scheduledBusRiders([b],phase).people[0];assert.equal(rider.travel,'下车');
 assert.equal(rider.x,(access.door.thresholdX+access.standing.x)/2);
 assert.equal(rider.y,(access.door.thresholdY+access.standing.y)/2);
 assert.ok(right(b,rider)>0);
 assert.equal(visibleStreetBusBoarding(b,b,access.standing.x,access.standing.y,{walkable:()=>true}),false);
 const closed=civicFeederAt(compiled.period+2500,compiled);assert.ok(closed.passengerLayover);
 assert.equal(streetBusPassengerDoor(closed),null);assert.equal(scheduledBusRiders([closed],compiled.period+2500).people.length,0);
 const wrong={...b,x:b.x+1};assert.equal(streetBusPassengerDoor(wrong),null);assert.equal(scheduledBusRiders([wrong],phase).people.length,0);
 const corrupt={...b,passengerLayover:{...b.passengerLayover,doorY:b.y-(b.passengerLayover.d)*50}};
 assert.equal(streetBusPassengerDoor(corrupt),null);assert.equal(scheduledBusRiders([corrupt],phase).people.length,0);
 console.log(JSON.stringify({station:b.passengerLayover.name,hold:compiled.hold,oldInvisibleAlight:true,newVisibleOnly:true,boardDenied:true,closedAfter2500:true}));
});
test('actual R838 Apricot 6 fleet ordinary NPC uses same physical boarding threshold/standing; closed or wrong-side geometry never animates or boards',()=>{
 const table=done(surveyLine(world,apricotLines.find(l=>l.number===6)??apricotLines[0]));assert.ok(table);
 const base=table.policy.offset+table.policy.period*2;
 const run=table.runs.find(r=>r.dir===0&&r.close>r.open+5000);assert.ok(run);
 const phase=base+headway+run.open+5000,b=fleet(table,phase,world.busGroundRevision?.()??0).find(b=>b.route===run.r.key&&b.atStop===run.from);
 assert.ok(b?.stopped,'actual fleet boarding dwell');
 const access=streetBusPassengerDoor(b);assert.ok(access&&!access.alightOnly);
 const rider=scheduledBusRiders([b],phase).people.find(p=>p.travel==='上车');assert.ok(rider,'scheduled NPC uses actual dwell');
 assert.ok(right(b,rider)>0);assert.ok(right(b,access.standing)>0);
 const u=Math.max(0,(b.legElapsed-4000)/2400);
 assert.ok(Math.hypot(rider.x-access.standing.x-(access.door.thresholdX-access.standing.x)*u,rider.y-access.standing.y-(access.door.thresholdY-access.standing.y)*u)<.0001);
 const closed={...b,doors:0},wrong={...b,doorX:b.x-(b.doorX-b.x),doorY:b.y-(b.doorY-b.y)};
 assert.equal(streetBusPassengerDoor(closed),null);assert.equal(streetBusPassengerDoor(wrong),null);
 assert.equal(scheduledBusRiders([closed],phase).people.length,0);assert.equal(scheduledBusRiders([wrong],phase).people.length,0);
 assert.equal(visibleStreetBusBoarding(closed,closed,access.standing.x,access.standing.y,{walkable:()=>true}),false);
 assert.equal(visibleStreetBusBoarding(wrong,wrong,access.standing.x,access.standing.y,{walkable:()=>true}),false);
 const body={...roadVehicleFootprint(b),kind:'bus',route:b.route};
 assert.equal(visibleStreetBusBoarding(b,b,access.standing.x,access.standing.y,{walkable:()=>true,bodies:[body]}),true);
 console.log(JSON.stringify({line:6,run:b.route,vehicle:b.vehicleId,ordinaryBoard:true,closedDenied:true,wrongSideDenied:true,sameThreshold:true}));
});

