import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expand} from '../site/city2d-roam.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {mountVerifiedRuralHousing,ruralHousingSiteCount} from '../site/city2d-rural-housing-mount.js';
import {ruralHousingSites} from '../site/city2d-rural-housing-manifest.js';
import {residentialUnits} from '../site/city2d-residential-units.js';
import {blocker} from '../site/city2d-geometry.js';
const m=expand(region(simulate(0)),0,()=>{});let houses=0;
assert.equal(ruralHousingSiteCount(),181);
for(const s of ruralHousingSites){
 const pt=[s.spec.i*width+width/2,originY(s.spec.j)+220],old=m.at(...pt);
 assert.equal(old.key,s.key);assert.ok(old.lots.every(l=>!l.use));assert.ok(!old.stops[s.receipts[0][0]]);
 // On-demand mount exactly where the real map's cache would install new tile.
 const t=mountVerifiedRuralHousing(old,m);
 assert.notEqual(t,old);assert.equal(t.ruralHousingCandidate.rightsAssigned,false);
 assert.deepEqual(t.streetLights,old.streetLights);assert.equal(t.roadTier,old.roadTier);
 const world={...m,at:(x,y)=>x>=t.x&&x<t.x+840&&y>=t.y&&y<t.y+560+t.dy?t:m.at(x,y)};
 for(const r of t.ruralHousingCandidate.receipts){
  const l=m.venues.get(r.door);assert.equal(l,t.lots.find(q=>q.plotId===r.door));assert.equal(l.residentialRegistrationPending,true);
  assert.equal(blocker('street',...r.doorPoint,world,true),undefined);
  assert.equal(blocker('street',...r.landing,world,true),undefined);
  assert.equal([...residentialUnits(l)][0].home,r.home);
  assert.equal(t.stops[r.door][3],'进入'+r.name);houses++
 }
 assert.equal(mountVerifiedRuralHousing(t,m),t);
}
assert.equal(houses,362);const outside=m.at(...[7899500,8330276]);assert.equal(mountVerifiedRuralHousing(outside,m),outside);
console.log(JSON.stringify({tiles:ruralHousingSiteCount(),houses,actualRoadShoulder:houses,actualRegisteredMapVenue:houses,formalDBWrites:0,oldOutsideUnchanged:true,duplicateRejected:true}));
