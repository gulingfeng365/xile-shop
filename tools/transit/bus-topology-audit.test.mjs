import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditBusTopology} from './bus-topology-audit.mjs';
import {silverBusAt} from '../../site/city2d-traffic-clock.js';

test('R17 inventory cannot sell seats or upgrade graph edges to operating service',()=>{
 const a=auditBusTopology();
 assert.deepEqual(a,auditBusTopology());
 assert.equal(a.activeMapServices.length,1);
 const binding=a.activeMapServices[0];
 assert.deepEqual(binding.stopNames,['银杏路','大学路']);
 assert.deepEqual(a.inactiveSilverStops,['湖畔公园','东湖花市']);
 assert.deepEqual(a.declarations.filter(x=>x.state==='partially-active').map(x=>x.name),['银杏 1 路']);
 assert.equal(a.intercity.roads,182);
 assert.equal(a.intercity.unorderedCityPairs,135);
 assert.equal(new Set(a.intercity.roadTopology.map(r=>r.id)).size,182);
 assert.equal(new Set(a.intercity.roadTopology.flatMap(r=>[r.cityA,r.cityB])).size,63);
 assert.ok(a.intercity.roadTopology.every(r=>r.state==='topology-only'&&Number.isFinite(r.distanceKm)&&r.distanceKm>0));
 assert.equal(a.visualTraffic.state,'rendering-only');
 assert.doesNotMatch(JSON.stringify(a),/"(?:price|fare|sellable|ticket|capacity|seatCount)"\s*:/);
 assert.throws(()=>auditBusTopology("['公交','银杏 1 路','#24795f',3,'湖畔公园 银杏路']"),/reaudit/);

 // Probe the shipped vehicle clock, not the old menu's seconds estimate.
 const stops=[{x:1000,y:2000,doorY:1976},{x:1900,y:2000,doorY:1976}];
 let t=0;const visits=new Set();
 for(;t<60000;t+=1000){
  const vehicle=silverBusAt(t,stops,binding.vehicleKey);
  assert.equal(vehicle.route,binding.vehicleKey);
  if(vehicle.stopped)visits.add(vehicle.atStop);
 }
 assert.deepEqual([...visits],binding.stopNames);
 assert.equal(silverBusAt(0,stops,'non-operating-road'),null);
});
