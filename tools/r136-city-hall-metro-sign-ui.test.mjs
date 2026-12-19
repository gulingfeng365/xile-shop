import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {capitals} from '../site/city2d-cities.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,inside} from '../site/city2d-geometry.js';
import {camera,rotate,hitFace} from '../site/city2d-orbit.js';
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const app=read('city2d.js'), terminal=read('city2d-terminal.js');
const start=app.indexOf('canvas.onclick=e=>{'),end=app.indexOf("addEventListener('keydown',e=>{",start);
assert.ok(start>=0&&end>start);
assert.match(terminal,/const wide=tile\.terminal\?176:108;/);
assert.ok(terminal.includes('box(c,-wide/2,-60,wide,31,ink,6)'));
assert.ok(app.includes("if(k.startsWith('metro-')){subway(world.at(x,y));return}"));
const open=new Function('d',`
 const {x,y,cam,world,street,inside,hitFace,rotate,path,faces,blocked}=d;
 const world63OwnerPlay=true,paused=()=>false,flatTrainCabin=()=>false,blockTap=0;
 const pointers=new Map(),cab=null,car=false,passage=null,pickingDestination=false;
 const bridgeRide=null,cycleRide=null,silverRide=null,crowd=[],performance={now:()=>100};
 const indoor=()=>false,inStore=()=>false,pois=()=>street,armory={aiming:()=>false};
 const near=()=>Object.keys(world.at(x,y).stops).find(k=>Math.hypot(pois()[k][0]-x,pois()[k][1]-y)<29);
 const walkable=(x,y)=>!blocked(x,y);
 const canvas={getBoundingClientRect:()=>({left:0,top:0})};
 let result;
 const interact=()=>{result=['interact',near()]},plan=(...args)=>{result=['plan',...args]};
 ${app.slice(start,end)}
 return (clientX,clientY)=>{canvas.onclick({clientX,clientY});return result}
`);
test('City Hall painted M sign reaches only the original nearby ground entrance',()=>{
 const city=capitals[0];assert.equal(city.name,'喜乐市政厅');
 const world=region(simulate(0));expand(world,0,()=>{});
 const tile=world.at(city.i*width,originY(city.j)), id='metro-'+tile.key,door=tile.stops[id];
 assert.equal(tile.key,241573310,'run with CITY_NATIONAL=1');
 assert.equal(tile.subway.name,city.name);assert.equal(door[2],city.name+'地铁站');
 const [u,v]=door;assert.equal(blocker('street',u,v,world,true),undefined);
 const tap=(dx,dy,{feet=[u,v],path=[],faces=[]}={})=>{
  const [x,y]=feet,scale=1.1,cam=camera(0,x,y,390,700,scale,195-x*scale,350-y*scale,true);
  const runner=open({x,y,cam,world,street:tile.stops,inside,rotate,hitFace,path,faces,blocked:(a,b)=>blocker('street',a,b,world,true)});
  return runner(cam.sx+(u+dx-x)*scale,cam.sy+(v+dy-y)*scale);
 };
 assert.deepEqual(tap(0,0),['interact',id],'the ordinary foot action still works');
 assert.deepEqual(tap(0,-46),['interact',id],'tap the middle of the painted sign');
 assert.deepEqual(tap(-51,-55),['interact',id],'tap near the left edge of the painted sign');
 assert.deepEqual(tap(0,-46,{feet:[u,v+29]})?.slice(0,2),['plan','district-0-1'],'outside original E radius preserves government entrance');
 assert.deepEqual(tap(0,-46,{path:[[u,v+5]]})?.slice(0,2),['plan','district-0-1'],'not while walking');
 const other=Object.keys(tile.stops).find(k=>k!==id);assert.ok(other);
 const cover={id:other,points:[[-20,-60],[20,-60],[20,-30],[-20,-30]]};
 assert.deepEqual(tap(0,-46,{faces:[cover]}),['plan',other],'earlier visible face retains priority');
});
