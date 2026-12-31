import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {region,simulate,column,row,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {national} from '../site/city2d-grid.js';
import {stops as stations} from '../site/city2d-transit.js';
import {address} from '../site/city2d-jobs.js';
import {apricotMarker} from '../site/city2d-apricot-lines.js';
import {blocker} from '../site/city2d-geometry.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';

function cityHall(world){
 const {i,j}=stations.get('喜乐市政厅');
 const tile=world.at(i*width,originY(j)),id='metro-'+tile.key;
 const police=address(0,1);
 assert.equal(tile.stops[id][3],'进站乘地铁');
 assert.equal(tile.stops[police.id][3],'进入喜乐城警察局');
 return {tile,id,police:police.id};
}

test('personal walking stops at an actionable city hall gate without walking through a vehicle or boarding',{skip:!national},()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const {id,tile}=cityHall(world),[x,y]=tile.stops[id],local=()=>world.at(x,y).stops;
 assert.equal(local()[id][3],'进站乘地铁');
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const entry=source.slice(source.indexOf(' atPlatform:(station,mode)=>'),source.indexOf(' canWalk:()=>',source.indexOf(' atPlatform:(station,mode)=>')));
 const usable=source.slice(source.indexOf('function withinUsableDoor('),source.indexOf('const transitGuide=world63OwnerPlay?'));
 const ctx={walkable:(u,v)=>!blocker('street',u,v,world,true),x:x+19,y,near:()=>id,local,path:[],indoor:()=>false,canPlanAtFeet:()=>true,
  $:()=>({disabled:false,dataset:{}}),roadBodies:[{kind:'car',x:x-53,y,c:1,s:0,halfLength:50,halfWidth:20}],
  pedestrianVehicleBlocked,arrivedAtTransitPlatform:()=>false};
 const {atPlatform}=runInNewContext(usable+'\n({'+entry+'})',ctx);
 const point={x,y,personalWalk:true},station={name:'喜乐市政厅',point};
 assert.ok(pedestrianVehicleBlocked(ctx.roadBodies,ctx.x,y,x,y));
 const states=[];
 const guide=journeyGuide({atPlatform,canWalk:()=>true,currentPosition:()=>[ctx.x,y],startWalk:()=>null,
  setMarker(){},clearMarker(){},stopWalk(){},publish:s=>states.push(s.state),blockedRetryDelay:6000});
 guide.start(station,'步行',point,{retryObstructions:true});
 assert.deepEqual(states,['arrived']);
 assert.equal(ctx.x,x+19);
 for(const overrides of [{personalWalk:false},{exactFootPoint:true},{exactBusPoint:true}])
  assert.equal(atPlatform({point:{...point,...overrides}},'步行'),false);
 assert.equal(atPlatform(station,'地铁'),false);
 for(const patch of [{path:[[x,y]]},{near:()=>'district-0-1'},{indoor:()=>true},{canPlanAtFeet:()=>false},
  {$:()=>({disabled:true})},{x:x+30}]){
  const probe=runInNewContext(usable+'\n({'+entry+'})',{...ctx,...patch});
  assert.equal(probe.atPlatform(station,'步行'),false);
 }
});

test('city hall gate and police station overlap selects the closest usable outdoor door',{skip:!national},()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('const near=()=>'),source.indexOf('function target(){'));
 const {tile,id,police}=cityHall(world),stops=tile.stops;
 const [x,y]=stops[id];
 const marker=source.slice(source.indexOf('function localStreetMarker('),source.indexOf('function fieldAt('));
 const where=(x,y,local=stops)=>runInNewContext(marker+code+';near()',{
  world,column,row,apricotMarker,x,y,officialHomeBuild:null,world63OwnerPlay:true,indoor:()=>false,local:()=>local,pois:()=>local
 });
 // The current station and police entrance are farther apart than the
 // two interaction circles. Also exercise the previous overlap geometry
 // relative to the live station, without mutating the map.
 const overlap={...stops,[police]:[x-10,y-40,...stops[police].slice(2)]};
 for(const order of [stops,overlap]){
  for(const entries of [order,Object.fromEntries(Object.entries(order).reverse())]){
   const [u,v]=entries[police];
   assert.equal(entries[where(x,y-14,entries)][3],'进站乘地铁');
   assert.equal(entries[where(u,v+14,entries)][3],'进入喜乐城警察局');
  }
 }
 assert.ok(Math.hypot(overlap[police][0]-x,overlap[police][1]-y)<58);
 assert.equal(where(x+29,y),undefined);
 assert.equal(where(0,0,{first:[0,2],second:[2,0]}),'first');
});
