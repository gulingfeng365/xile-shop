import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {blocker,inside} from '../site/city2d-geometry.js';
import {transitCabinLocation} from '../site/city2d-rail-resume.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const part=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i);return src.slice(i,j)};
const board=part('function boardPassenger(leg){','// A station name or the nearest city');
const click=part('  if(!inside(a,b,[0,indoor()?0:world.top','\n};\naddEventListener');
const player=new Function('line','from','to','fixtures',String.raw`
 const {inside,transitCabinLocation}=fixtures;
 const noop=()=>{},car=false,world63OwnerPlay=true,isG102CabinLeg=()=>false;
 const worldViewport={classList:{add:noop,toggle:noop,remove:noop}};
 const canvas={dataset:{}},clearInput=noop,stop=noop,closePerspective=noop,locNames={},guideLines={},resize=noop,
  destinations=noop,refresh=noop,pad=noop,tell=noop,indoor=()=>true,inStore=()=>false,pois=()=>room;
 let path=[],nav='',passage,locationId='street',floor=0,x=0,y=0,room,lastPaint,result;
 const near=()=>Math.hypot(x-room.service[0],y-room.service[1])<29?'service':undefined;
 const plan=(key,a,b)=>{result=key?{target:room[key].slice(0,2)}:{target:[a,b]}},interact=()=>{result={interaction:near()}};
 `+board+String.raw`
 boardPassenger({line,from,to});
 return {tap(a,b){result=null;`+click+String.raw`
 return result},room:locationId+':1',foot:room.service.slice(0,2),hit:room.service[4],walkTo(u,v){x=u;y=v}};
 `);
test('ordinary K102 tap in its unblocked forward aisle goes to the tapped point, keeping the original service footpoint',()=>{
 const line=connections.find(q=>q.name==='K102');assert.deepEqual(line.path,['喜乐西站','松泽湖站']);
 for(const [i,from] of line.path.entries()){
  const to=line.path[1-i],actual=player(line,from,to,{inside,transitCabinLocation});
  assert.equal(blocker(actual.room,420,305,{},true),undefined);
  actual.walkTo(420,320);
  assert.deepEqual(actual.tap(420,305),{target:[420,305]});
  assert.deepEqual(actual.foot,[420,402]);assert.deepEqual(actual.tap(420,402),{target:[420,402]});
  actual.walkTo(420,401);assert.deepEqual(actual.tap(420,402),{interaction:'service'});
  const g102=connections.find(q=>q.name==='G102'),other=player(g102,from,to,{inside,transitCabinLocation});
  assert.deepEqual(other.hit,[379,300,80,10]); // separate G102 checkpoint is not this change
 }
});
