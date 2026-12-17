import test from 'node:test';
import assert from 'node:assert/strict';
import {silverBusAt,silverBusArrivalAt} from '../site/city2d-traffic-clock.js';
const stops=[{x:100,y:200,doorY:150},{x:940,y:200,doorY:150}];
test('continuous real bus has a persistent vehicle identity, physical doors and bidirectional stopped service',()=>{
 assert.equal(silverBusAt(null,stops),null);
 const pickup=silverBusAt(1000,stops);
 assert.equal(pickup.atStop,'银杏路');assert.equal(pickup.doorY,150);
 const travelling=silverBusAt(16000,stops,pickup.route);
 assert.equal(travelling.atStop,null);assert.equal(travelling.x,520);
 const drop=silverBusAt(23000,stops,pickup.route);
 assert.equal(drop.atStop,'大学路');assert.equal(drop.x,940);
 assert.equal(drop.nextStop,'银杏路');assert.equal(drop.route,pickup.route);
 assert.equal(silverBusAt(46000,stops,pickup.route).atStop,'银杏路');
 assert.equal(silverBusAt(46000,stops,'other-bus'),null);
 assert.equal(silverBusAt(45999,stops,pickup.route).atStop,null);
 assert.equal(silverBusAt(46000,stops).route,pickup.route);
 assert.notEqual(silverBusAt(46000,stops).cycle,pickup.cycle);
});

test('actual aboard run alights at the first booked destination even after missed stops; no late or invisible stop qualifies',()=>{
 const v='silver-bus:01';
 const east=silverBusArrivalAt(4000,v,'银杏路','大学路');
 const west=silverBusArrivalAt(28000,v,'大学路','银杏路');
 assert.equal(east,23000);
 assert.equal(west,46000);
 assert.equal(silverBusArrivalAt(12000,v,'银杏路','大学路'),null);
 assert.equal(silverBusArrivalAt(28000,v,'银杏路','大学路'),null);
 assert.equal(silverBusArrivalAt(4000,'passerby','银杏路','大学路'),null);
 assert.ok(160000>=east&&silverBusAt(160000,stops,v).atStop!=='大学路');
 assert.equal(silverBusArrivalAt(null,v,'银杏路','大学路'),null);
});
