import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {stops,lines} from '../site/city2d-transit.js';
import {compileCityBus,compileCityBusQueue,generatedCityBusAt} from '../site/city2d-city-bus-compiler.js';
import {compileApricotBus,apricotBusAt} from '../site/city2d-physical-bus.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const simple=(line)=>({line,stations:line.path.map(n=>stops.get(n))});
const find=(name)=>simple(lines.find(r=>r.name===name));
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const feeder=find('杏花北苑社区接驳'),audited=compileApricotBus(world);
assert.ok(audited&&apricotBusAt(0,audited)?.atStop==='杏花北苑');
const feed=compileCityBus(world,feeder,{attemptLimit:8});
const scope=lines.filter(line=>line.mode==='公交'&&line.city===0&&line.path.length===2);
const curated=scope.filter(line=>/^杏花北苑 [1-8] 路$/.test(line.name)||/^清河北苑 [1-8] 路$/.test(line.name)).map(simple);
const limit=Number(process.env.LINE_LIMIT??8),attemptLimit=Number(process.env.ATTEMPT_LIMIT??6);
const actual=compileCityBusQueue(world,curated,{lineLimit:limit,attemptLimit});
const success=actual.filter(x=>x.status==='compiled');
for(const passed of success){
 const start=generatedCityBusAt(0,passed);
 const end=generatedCityBusAt(passed.route.legs[0].travel+9000,passed);
 assert.equal(start.atStop,passed.route.stations[0].name);
 assert.equal(end.atStop,passed.route.stations[1].name);
 assert.equal(start.route,end.route);
 assert.ok(passed.route.legs.every(l=>l.length>0&&l.travel>0));
}
console.log(JSON.stringify({
 catalogue:scope.length, tested:actual.length, compiled:success.length,
 blocked:actual.length-success.length, unexamined:scope.length-actual.length,
 feeder:{stops:feeder.stations.map(s=>[s.name,s.i,s.j]),status:feed.status,attempts:feed.attempts},
 apricotPreviouslyApproved:{lengths:audited.legs.map(l=>Math.round(l.length)),status:'not-counted-as-new'},
 attempts:actual.map(s=>[s.line,s.status,s.attempts,s.route?.legs.map(l=>Math.round(l.length))]),
 specs:success.map(x=>x.spec)
}));
