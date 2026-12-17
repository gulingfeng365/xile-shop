import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {compileApricotBus,compilePhysicalBus,apricotSixSurvey} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederAt,clockedCivicFeeder,civicFeederRegistry} from '../site/city2d-apricot-civic-bus.js';
import {civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {longWalkingConnection,planVerifiedPublicTrip,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {certifyXuelinSchedule,xuelinBus,xuelinBusAt,xuelinCivicBusRegistry} from '../site/city2d-xuelin-bus.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const local=compilePhysicalBus(world,xuelinBus);
const c=clockedCivicFeeder(compileApricotBus(world),compilePhysicalBus(world,civicFeeder),civicFeederPhasePolicy);
const finish=fn=>{let q;do{q=fn.next()}while(!q.done);return q.value};
const p=finish(certifyXuelinSchedule(local,c));
test('stable real 学林路 bay and genuine physical circuit include both directions',()=>{
 assert.ok(local);assert.ok(c);
 assert.equal(local.stations[0].name,'学林路站');
 assert.equal(local.stations[1].name,'市政厅东站');
 assert.ok(local.legs.every(x=>x.poses.length>300&&x.travel>0));
 assert.equal(compilePhysicalBus(world,{...xuelinBus,turns:[xuelinBus.turns[0],[[9403,11598,[-1,0],[0,-1],60],...xuelinBus.turns[1].slice(1)]]}),null)
});
test('exact periodic hull-wide certificate, ordinary existing cycle unchanged, invalid close departures refused',()=>{
 assert.ok(p);
 assert.equal(p.period,c.period);
 assert.deepEqual(p.departures,[0,110000,220000,330000]);
 assert.equal(p.proof.checkpoints,Math.ceil(c.period/p.proof.span));
 assert.ok(p.proof.localPad>5&&p.proof.civicPad>5);
 assert.equal(finish(certifyXuelinSchedule(local,c,[0,20000])),null);
 // Both own runs fit: refusal here is the ordinary civic feeder crossing.
 assert.ok(local.cycleMs<98000&&98000+local.cycleMs<c.period);
 assert.equal(finish(certifyXuelinSchedule(local,c,[0,98000])),null);
 const a=xuelinBusAt(0,p),b=xuelinBusAt(c.period,p);
 assert.equal(a.x,b.x);assert.equal(a.y,b.y);assert.equal(a.atStop,'学林路站');
 assert.equal(xuelinBusAt(local.cycleMs+2000,p).atStop,null);
 assert.equal(civicFeederAt(c.period+7000,c).x,civicFeederAt(7000,c).x)
});
test('fail-closed shared registry, doors, movement and delayed arrival on a previously accepted trip',()=>{
 const adapter=xuelinCivicBusRegistry(),[a,b]=local.stations;
 assert.equal(adapter.state(world,null,a.footX,a.footY),'validating');
 assert.equal(adapter.state(world,null,a.footX,a.footY,true),'unavailable');
 assert.deepEqual(adapter.services(world),[]);
 const pos={x:a.footX,y:a.footY};for(let n=0;n<1600&&!adapter.services(world).length;n++)adapter.pump(world,c,pos);
 assert.equal(adapter.services(world).length,2);
 const bus=adapter.at(world,110000,xuelinBus.key);
 assert.equal(bus.atStop,a.name);
 const ride={key:xuelinBus.key,to:b.name,arrivalPhase:bus.arrivalPhase,serviceRevision:bus.groundRevision};
 assert.equal(adapter.arrived(world,ride.arrivalPhase-1,ride),null);
 assert.deepEqual(adapter.arrived(world,ride.arrivalPhase+100000,ride),{x:b.footX,y:b.footY});
 assert.equal(adapter.nextArrival(world,100000,xuelinBus.key,a.name),110000);
 adapter.state(world,null,a.footX,a.footY);assert.equal(adapter.at(world,110000,xuelinBus.key),null)
});

test('actual 学林路 stop can be offered by the general public planner with a verified last walk rather than a fabricated palace ride',()=>{
 const [a,b]=local.stations,pa={x:a.footX,y:a.footY},pb={x:b.footX,y:b.footY};
 const d={name:'总统府',x:7890300,y:8343720};
 const services=[{from:a.name,to:b.name,line:{mode:'公交',route:xuelinBus.key,label:xuelinBus.name}}];
 const walkable=(u,v)=>!blocker('street',u,v,world,true),opts={width:world.w,walkable};
 const walk=(x,y)=>walkingConnectionDistance(x,y,opts);
 const long=(x,y)=>{let budget=440000;return longWalkingConnection(x,y,{...opts,spend:()=>budget-->0})};
 const p=planVerifiedPublicTrip({from:pa,destination:d,services,floorPoint:n=>n===a.name?pa:pb,modes:new Set(['公交']),
   verifiedWalking:walk,verifiedLongWalking:long,verifiedLongAccess:true});
 assert.equal(p.kind,'bus');
 assert.equal(p.longEgress,true);
 assert.equal(p.to,b.name);
 assert.ok(p.lastWalkDistance>1700);
});

test('measured municipal corner restores the previous same-line return without bypassing the road survey',()=>{
 const old=[...xuelinBus.turns[1][0]];old[4]=92;
 assert.equal(compilePhysicalBus(world,{...xuelinBus,turns:[xuelinBus.turns[0],[old,...xuelinBus.turns[1].slice(1)]]}),null);
 assert.ok(local);
 const cert=finish(certifyXuelinSchedule(local,c));
 assert.deepEqual(cert.departures,[0,110000,220000,330000]);
 const start=xuelinBusAt(0,cert);
 const atCity=xuelinBusAt(start.arrivalPhase+20,cert);
 assert.equal(atCity.atStop,'市政厅东站');
 assert.equal(atCity.nextStop,'学林路站');
 const home=xuelinBusAt(atCity.arrivalPhase-20,cert);
 assert.ok(home&&Math.hypot(home.x-start.x,home.y-start.y)<12);
 assert.ok(xuelinBusAt(atCity.arrivalPhase+20,cert));
});

test('exact offscreen 学林路站 or 市政厅东站 searches validate the existing physical line and never spawn it on that street',()=>{
 const a=xuelinCivicBusRegistry(),far={x:7894118,y:8351468,ms:5,maxSteps:160};
 assert.equal(a.state(world,c,far.x,far.y),'out-of-area');
 assert.equal(a.finderState(world,undefined,'学林路站',false),'validating');
 assert.equal(a.finderState(world,null,'市政厅东站',true),'unavailable');
 assert.equal(a.finderState(world,c,'学林路假站'),null);
 assert.equal(a.pump(world,c,{...far,finderStop:'学林路假站'}),false);
 assert.deepEqual(a.services(world),[]);
 const survey=apricotSixSurvey(),feeder=civicFeederRegistry(civicFeederPhasePolicy);
 survey.request(world);
 for(let i=0;i<1400&&survey.state(world)==='validating';i++)survey.pump(world);
 const route=survey.request(world);
 assert.ok(route);
 for(let i=0;i<1400&&!feeder.settled(world);i++)feeder.pump(world,route,3);
 const actualFeeder=feeder.compiled(world);
 assert.ok(actualFeeder);
 for(let i=0;i<1800&&a.finderState(world,actualFeeder,'市政厅东站')==='validating';i++)
  a.pump(world,actualFeeder,{...far,finderStop:'市政厅东站'});
 assert.equal(a.finderState(world,actualFeeder,'学林路站'),'ready');
 assert.equal(a.finderState(world,actualFeeder,'市政厅东站'),'ready');
 assert.deepEqual(a.services(world).map(s=>[s.from,s.to]),[['学林路站','市政厅东站'],['市政厅东站','学林路站']]);
 assert.deepEqual(a.nearby(world,100,far.x,far.y),[]);
 const bus=a.at(world,100,xuelinBus.key);
 assert.equal(bus.atStop,'学林路站');assert.equal(bus.nextStop,'市政厅东站');
 assert.equal(a.finderState(world,null,'市政厅东站',true),'unavailable','losing underlying operating proof invalidates both hits');
 assert.deepEqual(a.services(world),[]);
});
