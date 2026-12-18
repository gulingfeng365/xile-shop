// Run: CITY_NATIONAL=1 node tools/audit-world63-civic-feeder-unload-door.mjs
// Evidence-only: no fare, corridor or official player-data changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {compileApricotBus,compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {clockedCivicFeeder,civicFeederAt} from '../site/city2d-apricot-civic-bus.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';

test('civic feeder accepts arrival at City Hall in its unload window, but opens no rendered aperture',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const short=compileApricotBus(w),route=compilePhysicalBus(w,civicFeeder);
 const clock=clockedCivicFeeder(short,route,civicFeederPhasePolicy);
 assert.ok(clock);
 const hud=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const line=hud.split('\n').find(l=>l.startsWith('  const civicArrived='));
 assert.ok(line);
 const civicArrived=Function('civicFeeder','bus','silverRide','now',line+';return civicArrived');
 const out=civicFeederAt(clock.hold+.1,clock);
 assert.ok(streetBusAccess(out),'scheduled City Hall departure does render a usable right-side door');
 const north=civicFeederAt(out.arrivalPhase+.1,clock);
 assert.equal(north.atStop,'杏花北苑');
 assert.ok(streetBusAccess(north));
 const toHall={key:out.route,arrivalPhase:north.arrivalPhase,to:'喜乐市政厅'};
 assert.equal(civicArrived(civicFeeder,civicFeederAt(toHall.arrivalPhase-.1,clock),toHall,toHall.arrivalPhase-.1),false);
 const unloadPhase=toHall.arrivalPhase+.1;
 const unload=civicFeederAt(unloadPhase,clock);
 assert.equal(unload.stopped,true);
 assert.equal(civicArrived(civicFeeder,unload,toHall,unloadPhase),true);
 assert.equal(unload.atStop,null);
 assert.equal(streetBusAccess(unload),null);
 assert.equal(streetBusStandingPoint(unload),null,'canvas receives no aperture or corresponding passenger footing');
 const hall=civicFeeder.stops[0],tile=w.at(hall.i*width,originY(hall.j));
 const generic=tile.stops['stop'+tile.key],doorPoint=streetBusStandingPoint(out);
 assert.ok(!blocker('street',generic[0],generic[1],w,true));
 assert.ok(Math.hypot(generic[0]-doorPoint.x,generic[1]-doorPoint.y)<=4.001);
 console.log(JSON.stringify({unloadPhase,doorRendered:false,sameCurbUnits:Math.hypot(generic[0]-doorPoint.x,generic[1]-doorPoint.y)}));
});
