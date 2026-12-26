import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {compilePhysicalBus,compileApricotBus} from '../site/city2d-physical-bus.js';
import {certifiedCityBusSpecs} from '../site/city2d-city-bus-certified.js';
import {civicFeeder} from '../site/city2d-apricot-civic-geometry.js';
import {sharedBusBeat,sharedBusTimetable} from '../site/city2d-bus-shared-timetable.js';
import {busGeometryStamp,sharedBusVariant,makeBusSchedule,validateBusSchedules} from '../site/city2d-bus-schedule.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const apricot=compileApricotBus(w);
const paths=[apricot,...[...certifiedCityBusSpecs,civicFeeder].filter((s,i,a)=>a.findIndex(q=>q.key===s.key)===i).map(sharedBusVariant).map(spec=>compilePhysicalBus(w,spec))];
import {readFileSync,writeFileSync} from 'node:fs';

// CITY_NATIONAL=1 node tests/xl32-timetable.mjs [--write]
// Preserve published departure slots. Never recertify a changed fleet or a conflicting pair.
const updated=structuredClone(sharedBusTimetable);
assert.equal(paths.length,Object.keys(updated).length);
assert.deepEqual(new Set(paths.map(r=>r.key)),new Set(Object.keys(updated)));
const tables=paths.map(route=>{
 const policy=updated[route.key];
 assert.equal(route.name,policy.name);
 const schedule=makeBusSchedule(route,sharedBusBeat,policy);
 assert.equal(schedule?.multiple,policy.multiple);
 Object.assign(policy,{nativeMs:route.cycleMs,geometry:busGeometryStamp(route)});
 return schedule;
});
let pairs=0;
for(const [i,a] of tables.entries())for(const b of tables.slice(i+1)){
 const check=validateBusSchedules(a,b);
 assert.ok(check.ok,JSON.stringify([a.route.name,b.route.name,check]));
 pairs++;
}
console.log(tables.length,'routes,',pairs,'pairs');
if(process.argv.includes('--write')){
 const file=new URL('../site/city2d-bus-shared-timetable.js',import.meta.url);
 const source=readFileSync(file,'utf8'),original=JSON.stringify(sharedBusTimetable,null,1);
 assert.ok(source.includes(original));
 writeFileSync(file,source.replace(original,JSON.stringify(updated,null,1)));
}else assert.deepEqual(updated,sharedBusTimetable);
