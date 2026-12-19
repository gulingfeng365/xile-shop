// Verify the actual street-camera call with an isolated registered vehicle
// at the authored valet bay. This test never establishes a playable asset.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {drivingLookTarget,createDrivingLook} from '../../site/city2d-projection.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},()=>true);
const bay=chooseRegisteredDepotBay(world,title);
assert.ok(bay.ok);assert.equal(fleet[title.model][4],'sedan');
const p=bay.pickup;
const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const fragment=src.slice(src.indexOf('  const [driveLookX,driveLookY]='),src.indexOf('  const ox='));
const body='heading:reverse&&!parking?heading+Math.PI:heading';
assert.equal(fragment.split(body).length,2);
const {cos,sin}=Math,depth=(offset)=>cos(p.heading)*offset[0]+sin(p.heading)*offset[1];
const scale=1.6;
function camera({old=false}={}){
 const firmware=old?fragment.replace(body,'heading'):fragment;
 return new Function('env',`
  const {createDrivingLook,drivingLookTarget,p,scale}=env;
  const drivingLook=createDrivingLook(),heading=p.heading,car=true,indoor=()=>false,scene=null,drawingLandscape=false,perspective=false;
  return (t,{reverse,throttle,parking=false,roadTrip=false,yaw=0,world63OwnerPlay=true})=>{
   `+firmware+`
   return [driveLookX,driveLookY]
  };
 `)({createDrivingLook,drivingLookTarget,p,scale});
}
function steady(cam,setup){let q;for(let t=0;t<=1104;t+=16)q=cam(t,setup);return q}
test('real registered sedan framing looks along the reverse street direction instead of the bonnet',t=>{
 const forward=steady(camera(),{reverse:false,throttle:120});
 const old=steady(camera({old:true}),{reverse:true,throttle:120});
 const fixed=steady(camera(),{reverse:true,throttle:120});
 assert.ok(depth(forward)>10);
 assert.deepEqual(old,forward);
 assert.ok(Math.abs(depth(fixed)+depth(forward))<1e-7);
 t.diagnostic(JSON.stringify({bay:[p.x,p.y,p.heading],oldLead:depth(old),fixedLead:depth(fixed)}));
});
test('bump stop/back-from-background still eases; park assist, orbit, highway and preview are unchanged',()=>{
 const old=camera({old:true}),fixed=camera(),a={reverse:true,throttle:120};
 let q=steady(fixed,a);
 const stoppage=fixed(7200,{...a,throttle:0});
 assert.ok(depth(stoppage)<0);
 assert.ok(Math.abs(depth(stoppage)-depth(q))*scale<=12.01);
 for(const ignored of [{parking:true},{yaw:3},{roadTrip:true},{world63OwnerPlay:false}]){
  assert.deepEqual(steady(camera(),{...a,...ignored}),steady(camera({old:true}),{...a,...ignored}));
 }
});
