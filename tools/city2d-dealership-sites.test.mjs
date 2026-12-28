import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const root=process.env.NATIONAL_DEALER_MAP_ROOT??resolve('site');
const get=name=>import(pathToFileURL(resolve(root,name)).href);
const {expand}=await get('city2d-roam.js'),{region,simulate,originY,width}=await get('city2d-region.js'),{blocker}=await get('city2d-geometry.js'),{pedestrianRoadPlace}=await get('city2d-streets.js'),{address}=await get('city2d-jobs.js'),{byDoor}=await get('city2d-development.js'),{walkingConnectionDistance}=await get('city2d-traffic-clock.js');
const {dealershipSites,dealershipSite,dealershipSiteForDoor,mapDealershipPlots}=await get('city2d-dealership-sites.js');
test('all 63 independently mapped dealer storefronts retain original parcels and freight, resolve actual door, collision-safe approach and bus stop path',()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 assert.equal(dealershipSites.length,63);assert.equal(new Set(dealershipSites.map(q=>q.id)).size,63);
 for(let city=0;city<63;city++){
  const q=dealershipSite(map,city);assert.ok(q,'city '+city);
  assert.equal(q.city,city);assert.ok(!byDoor.has(q.id));assert.equal(q.formalProperty,false);assert.equal(q.id,dealershipSiteForDoor(map,q.id).id);
  const tile=map.at(q.x,q.y),lot=tile.lots[q.slot];assert.equal(tile.stops[q.id][2],q.name);assert.equal(map.venues.get(q.id),lot);
  assert.ok(!blocker('street',q.x,q.y,map,true));assert.notEqual(pedestrianRoadPlace(tile,q.x,q.y),'road');
  assert.ok(blocker('street',tile.x+lot.u,tile.y+lot.v-lot.footprint/2,map,true));
  for(let k=0;k<=24;k++){const p=[q.x+(q.approach[0]-q.x)*k/24,q.y+(q.approach[1]-q.y)*k/24];assert.ok(!blocker('street',...p,map,true));assert.notEqual(pedestrianRoadPlace(tile,...p),'road')}
  const stop=tile.stops['stop'+tile.key];assert.ok(stop);const d=walkingConnectionDistance({x:stop[0],y:stop[1]},q,{width:map.w,walkable:(x,y)=>!blocker('street',x,y,map,true)});
  assert.ok(Number.isFinite(d)&&d>0,'unconnected dealer '+city);
  const freight=address(city,8),ft=map.at(freight.i*width,originY(freight.j)+350);assert.equal(ft.stops[freight.id][2],freight.name);assert.equal(ft.lots.find(l=>l.plotId===freight.id).sector,8);
  assert.notEqual(q.id,freight.id);assert.equal(dealershipSiteForDoor(map,freight.id),null)
 }
});
test('mount never overwrites built/other/reserved plots, and fails closed if an actual storefront is absent',()=>{
 const q=dealershipSites[0],original={name:'existing',use:'retail'};
 const p=Array.from({length:4},()=>({plot:{plotId:'misc',terrain:'urban'},b:null}));
 p[q.slot]={plot:{plotId:q.id,terrain:'urban'},b:original};mapDealershipPlots(q.key,p,false);assert.equal(p[q.slot].b,original);
 p[q.slot].b=null;mapDealershipPlots(q.key,p,true);assert.equal(p[q.slot].b,null);
 p[q.slot].plot.plotId='different';mapDealershipPlots(q.key,p,false);assert.equal(p[q.slot].b,null);
 p[q.slot].plot.plotId=q.id;p[q.slot].plot.terrain='forest';mapDealershipPlots(q.key,p,false);assert.equal(p[q.slot].b,null);
 assert.equal(dealershipSiteForDoor({at:()=>null},q.id),null);assert.equal(dealershipSite({at:()=>null},63),null)
});
