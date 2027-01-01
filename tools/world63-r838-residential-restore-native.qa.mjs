// Native public-map check against exact R838 loader; no personal records.
import assert from 'node:assert/strict';import test from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {apartment,wards} from '../site/city2d-atlas.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {rentalDoorAccess} from '../site/city2d-destination-search.js';
import {restoreResidentialLot} from '../site/city2d-housing-return.js';
import {verifiedResidentialReturnCode} from './world63-r838-residential-restore-slot.mjs';
const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const scope='a'.repeat(64),walkable=(u,v)=>!blocker('street',u,v,world,true),streetPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v);
const lookup=(i,j)=>world.at(i*width,originY(j));
function sample(n){const home=apartment(n),tile=lookup(home.i,home.j),lot=world.venues.get(home.id),door=tile.stops[home.id];const point=rentalDoorAccess(tile,home.id,walkable,streetPlace)?.point;return {home,tile,lot,door,point}}
const pose=(s,floor=1,point=s.point)=>({scene:'indoor',locationId:s.home.id,floor,x:420,y:490,streetX:point?.[0],streetY:point?.[1]});
const verify=(p,{dataScope=scope,actor={},live=true}={})=>new Function('ctx','with(ctx){'+verifiedResidentialReturnCode+'\nreturn verifiedResidentialReturn(saved)}')({saved:p,world,restoreResidentialLot,walkable,pedestrianRoadPlace,visualScope:scope,society:{tradeSnapshot:()=>({me:actor,visualReturnScope:dataScope}),visualReturnScope:()=>scope,sessionRejected:()=>false,live:()=>live},stableStreetView:()=>true});
test('same physical safe checkpoint restores every current actual residential door, never arbitrary indoor ID',()=>{
 let accepted=0,notEligible=0,remoteOld=0;const rejected=[];
 for(let n=0;n<wards.length;n++){
  const s=sample(n);if(!s.lot||s.lot.use!=='residential'||s.lot.site||s.lot.closed||!s.point){notEligible++;continue}
  const p=pose(s);if(verify(p)!==s.lot)rejected.push({unit:n,id:s.home.id});else accepted++;
  // The same actual entrance stays valid after a second visual reload.
  assert.equal(verify({...p}),verify(p));
  const other=sample((n+30)%wards.length);
  if(other.point&&Math.hypot(other.point[0]-s.door[0],other.point[1]-s.door[1])>=29){
   const foreignPose=pose(s,1,other.point);assert.equal(restoreResidentialLot(world,foreignPose),s.lot);remoteOld++;
   assert.equal(verify(foreignPose),null);
  }
 }
 assert.equal(wards.length,1890);assert.equal(rejected.length,0,JSON.stringify(rejected.slice(0,8)));
 console.log(JSON.stringify({actualMap:true,doors:1890,accepted,notEligible,remoteOld,productionWrites:0}));
});
test('same current actor, floor limit and valid access; expired lease cannot create a private target',()=>{
 const s=sample(0),p=pose(s);assert.equal(verify(p),s.lot);
 assert.equal(verify({...p,streetX:undefined}),null);
 assert.equal(verify(p,{dataScope:'b'.repeat(64)}),null);
 assert.equal(verify(p,{live:false}),null);
 assert.equal(verify(p,{actor:{deceased:true}}),null);
 assert.equal(verify(p,{actor:{railJourney:{}}}),null);
 assert.equal(verify(p,{actor:{ride:{}}}),null);
 const max=s.lot.tower?.floors??s.lot.levels;assert.equal(verify(pose(s,max+1)),null);
 assert.equal(verify(p,{actor:{lease:{unit:0,until:0}}}),s.lot); // public corridor only; private binding unchanged
});
