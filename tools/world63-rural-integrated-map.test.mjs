import assert from 'node:assert/strict';
import {expand} from '../site/city2d-roam.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {ruralHousingSites} from '../site/city2d-rural-housing-manifest.js';
import {existingRuralHomes} from '../site/city2d-rural-existing-manifest.js';
import {ruralInteriorPlan} from '../site/city2d-rural-interior.js';
import {residentialUnits} from '../site/city2d-residential-units.js';
import {blocker} from '../site/city2d-geometry.js';
const m=expand(region(simulate(0)),0,()=>{});let houses=0,one=0,two=0,old=0;
for(const s of ruralHousingSites){
 const t=m.at(s.spec.i*width+width/2,originY(s.spec.j)+220);assert.equal(t.key,s.key);assert.ok(t.ruralHousingCandidate);
 for(const r of t.ruralHousingCandidate.receipts){
  const l=m.venues.get(r.door),p=ruralInteriorPlan(l);assert.ok(p);assert.equal(p.sleepingCapacity,l.ruralSleepingCapacity);assert.equal(p.roomCount,2);assert.equal(l.residentialRegistrationPending,true);assert.deepEqual(t.stops[r.door].slice(0,2),r.doorPoint);
  assert.equal(blocker('street',...r.doorPoint,m,true),undefined);assert.equal(blocker('street',...r.landing,m,true),undefined);
  assert.ok(p.canWalk(...p.stops.exit.slice(0,2)));assert.ok(Object.values(p.stops).every(s=>p.canWalk(...s.slice(0,2))));assert.ok(p.items.every(i=>!p.canWalk(i.box[0]+i.box[2]/2,i.box[1]+i.box[3]/2)));assert.ok(p.walls.every(b=>!p.canWalk(b[0]+b[2]/2,b[1]+b[3]/2)));
  assert.equal([...residentialUnits(l)].length,1);assert.equal([...residentialUnits(l)][0].home,r.home);houses++;if(p.sleepingCapacity===1)one++;else two++;
 }
}
for(const r of existingRuralHomes){const t=m.at(...r.point),l=m.venues.get(r.door);assert.ok(l?.ruralExistingResidential);assert.deepEqual(t.stops[r.door].slice(0,2),r.point);assert.equal(l.levels,r.levels);assert.equal(ruralInteriorPlan(l),null);old++}
assert.equal(one,181);assert.equal(two,181);assert.equal(old,15);assert.equal(houses,362);
const q=m.at(7899500,8330276);assert.ok(!q.ruralHousingCandidate);
console.log(JSON.stringify({newHomes:houses,existingHomesClassified:old,single:one,twin:two,physicalBedPlaces:one+two*2,rooms:houses*2,registeredAllocation:0,physicalMovementNative:true,oldCanonicalTileUnaffected:true}));
