import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pedestrianVehicleBlocked,visibleStreetBusBoarding,streetBusStandingPoint,roadVehicleFootprint} from '../site/city2d-traffic.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function needsCurbApproach('),source.indexOf('function remoteBusApproach('));
const approach=Function('cross','apricotLocal','pedestrianVehicleBlocked','roadBodies','x','y','leg','curb',
 code+';return needsCurbApproach(leg,curb)');
const owns={owns:()=>true},other={owns:()=>false};
for(const d of [-1,1])test('do not wait 24 units away from the real door, direction '+d,()=>{
 const route='loop',leg={line:{route}};
 const bus={route,bus:true,x:120,y:120,angle:d>0?0:Math.PI,stopped:true,atStop:'start',
  nextStop:'end',doorX:120+36*d,doorY:120+30*d,footX:120+36*d,footY:120+50*d};
 const curb=streetBusStandingPoint(bus),body={...roadVehicleFootprint(bus),kind:'bus',route};
 const clear={walkable:()=>true,bodies:[body]};
 for(const [cross,local] of [[owns,other],[other,owns]]){
  const need=dy=>approach(cross,local,pedestrianVehicleBlocked,[body],curb.x,curb.y+dy*d,leg,curb);
  for(const delta of [-24,24]){
   assert.ok(need(delta));
   assert.ok(!visibleStreetBusBoarding(bus,bus,curb.x,curb.y+delta*d,clear))
  }
  assert.ok(!need(0));
  assert.ok(visibleStreetBusBoarding(bus,bus,curb.x,curb.y,clear));
  const obstacle={...body,kind:'car',route:'other',x:curb.x,y:curb.y-12*d,halfLength:8,halfWidth:5};
  assert.ok(!visibleStreetBusBoarding(bus,bus,curb.x,curb.y,{...clear,bodies:[body,obstacle]}))
 }
});
