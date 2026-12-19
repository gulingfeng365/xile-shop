import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle,ownerVehiclePlate,registeredParkedLocations} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {camera,streetBearing} from '../../site/city2d-orbit.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function part(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i);return src.slice(i,j)}
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const me={caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}};
const scope='a'.repeat(64);
const title=activeDepotTitle({now:15000,me},i=>i===0),auth=()=>title;
assert.ok(title?.key);
const make=new Function('env',`
 const {world,scope,auth,chooseRegisteredDepotBay,ownerVehiclePlate,registeredParkedLocations}=env;
 const society={visualReturnScope:()=>scope},world63OwnerPlay=true,car=false,garage={},cars=[[0,0,0,0,'sedan']],colors=['#46a4d2'];
 const parkedLocations=registeredParkedLocations(),ctx={},paintFor=()=>0,liveryFor=()=>0;
 let registeredParked=null,drivingRegistered=null;
 const registeredTitle=()=>auth(),indoor=()=>false;
 ${part('function localRegisteredPlate(', 'function syncVehiclePlate(')}
 ${part('function projectRegisteredParking(', 'function markRegisteredPickup(')}
 return {
   project:projectRegisteredParking,
   record:()=>registeredParked,
   render(x,y){
    const actors=[],body=[],painted=[];
    const addRoadBody=(v)=>{if(Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410)body.push(v)};
    const motor=(_,x,y,a,c,d,style,opts)=>painted.push({x,y,a,style,plate:opts.plate});
    ${part('  const parkMocks=', '  let pedestrianPainted')}
    actors.forEach(a=>a.draw());
    return {body,painted};
   }
 };
`)({world,scope,auth,chooseRegisteredDepotBay,ownerVehiclePlate,registeredParkedLocations});

test('authored depot, same projected identity across exact paint boundaries',t=>{
 const v=make.project(title);assert.ok(v?.spot);const {x,y}=v.spot, results=[];
 const initial=make.render(x,y);assert.deepEqual(initial.body.map(b=>b.depotKey),[title.key]);
 assert.deepEqual(initial.painted.map(a=>a.plate),[title.plate]);
 for(const [dist,dy] of [[1899,0],[1900,0],[1901,0],[1899,0],[0,1499],[0,1500],[0,1501],[0,1499]]){
  const rr=make.render(x+dist,y+dy),expected=dist<1900&&dy<1500;
  assert.equal(rr.painted.length,Number(expected));
  if(expected)assert.deepEqual(rr.painted,initial.painted);
  assert.equal(rr.body.length,0);
  assert.equal(make.record(),v);
  assert.equal(make.project(title),v);
  results.push([dist,dy,rr.painted.length]);
 }
 assert.deepEqual(make.render(x,y),initial);
 t.diagnostic(JSON.stringify({tile:world.at(x,y).key,spot:[x,y],results}));
});

test('the distance thresholds are outside the original viewport at every azimuth even at minimum zoom',t=>{
 const {x,y}=make.project(title).spot, pad=150;
 assert.ok(models.sedan[0]<pad/2&&models.sedan[1]<pad/2);
 let farthest=0;
 for(const [w,h] of [[320,1120],[360,720],[412,915],[667,375],[1280,960],[2000,900],[900,2000],[4096,4096]])
  for(let yaw=0;yaw<16;yaw++){
   const a=streetBearing(yaw),base=Math.min(2.15,Math.max(w/840,h/560,.93)),
    scale=Math.max(base*.68,Math.max(w/1280,h/960));
   const c=camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,!yaw);
   const extent=Math.max(x-c.left,c.right-x,y-c.top,c.bottom-y);
   assert.ok(extent+pad<1500);
   farthest=Math.max(extent,farthest);
  }
 t.diagnostic(JSON.stringify({farthest,pad}));
});
