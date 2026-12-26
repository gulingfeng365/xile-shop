import test from 'node:test';
import assert from 'node:assert/strict';
import {streetBusAccess,transitDoorSlots,nearestTransitDoorSlot} from '../site/city2d-vehicles.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
for(const mode of ['公交','大巴'])test(mode+' entrance is on the right and matches the painted aperture at every heading',()=>{
 const slots=transitDoorSlots(mode);
 assert.deepEqual(slots.map(s=>s.i),[0,7]);
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,c=Math.cos(angle),s=Math.sin(angle);
  const bus={bus:true,mode,angle,route:'r',stopped:true,atStop:'a',nextStop:'b',cycle:1,
   x:100,y:100,doorX:100+36*c-30*s,doorY:100+36*s+30*c,footX:100+36*c-42*s,footY:100+36*s+42*c};
  const door=streetBusAccess(bus,mode),slot=nearestTransitDoorSlot(mode,door.u);
  assert.equal(door.side,1);assert.equal(slot.i,7);
  assert.ok(Math.abs(door.u-slot.u)<1e-6);
  const curb=streetBusStandingPoint(bus),clear={walkable:()=>true};
  assert.equal(visibleStreetBusBoarding(bus,bus,curb.x,curb.y,clear),true);
  assert.equal(visibleStreetBusBoarding(bus,bus,bus.x+36*c+40*s,bus.y+36*s-40*c,clear),false);
  assert.equal(visibleStreetBusBoarding(bus,{...bus,cycle:2},curb.x,curb.y,clear),false);
  assert.equal(streetBusAccess({...bus,stopped:false},mode),null)
 }
});
