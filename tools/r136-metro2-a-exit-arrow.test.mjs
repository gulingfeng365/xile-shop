import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {subwayScene} from '../site/city2d-boulevard.js';
import {placeBlock,blockKey} from '../site/city2d-grid.js';
import {metro2Gate,metro2Stops,metro2Link,metro2Sample} from '../site/city2d-corridors.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../development/society/rail-life.mjs',import.meta.url),'utf8');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const actions=new Function('metro2Stops','metro2Gate','metro2Link','metro2Sample','placeBlock','blockKey',
 part(server,'const validMotion=','export function railAction')+server.slice(server.indexOf('export function metro2Action(')).replace('export function','function')+
 '\nreturn metro2Action')(metro2Stops,metro2Gate,metro2Link,metro2Sample,placeBlock,blockKey);
const entry=new Function('tile','metro2Gate',`
 let x,y,metro,locationId,room,floor;const locNames={},guideLines={},terminalGuideSign={x:181,y:409,box:[]},store={exit:[0,0,0,0,[]]};
 const stop=()=>{},clearInput=()=>{},destinations=()=>{},refresh=()=>{},tell=()=>{};
 `+part(source,'function subway(tile){','function walkBridge')+
 '\nsubway(tile);return {x,y,locationId,floor,room}');
function labels(station,clock){
 const seen=[];
 const ctx=new Proxy({orbit:0,canvas:{dataset:{}},fillText:(s,x,y)=>seen.push([s,x,y])},{get:(target,key)=>target[key]??(()=>{})});
 subwayScene(ctx,station,0,clock);
 return seen;
}
test('A arrow matches the actual south exit in both Metro 2 halls even before clock sync; original opposite boarding point remains free',()=>{
 for(const [i,name] of metro2Stops.entries()){
  const station={city:0,name},key=i?blockKey(...placeBlock(0,60,4)):0;
  const feet=entry({key,subway:station},metro2Gate);
  assert.equal(feet.locationId,'metro-'+key);assert.equal(feet.floor,1);
  assert.deepEqual(feet.room.exit.slice(0,2),[420,499]);
  assert.deepEqual(feet.room.service.slice(0,2),[420,220]);
  assert.ok(feet.room.service[1]<feet.y&&feet.y<feet.room.exit[1]);
  const phase=i?10_000:1000;
  for(const now of [null,phase]){
   const text=labels(station,now);
   assert.ok(text.some(([s,x,y])=>s==='出口  A　↓'&&x===420&&y===526));
   assert.ok(!text.some(([s])=>s==='出口  A　↑'));
   assert.ok(text.some(([s,x,y])=>s==='↑'&&x===350&&y===309),'existing opposite platform gate arrow');
  }
  const boat=metro2Sample(phase*50),p={generation:2};
  const outcome=actions({now:100_000},p,{op:'board',from:name,to:metro2Stops[1-i],service:boat.id},
   {room:feet.locationId+':1',x:feet.room.service[0],y:feet.room.service[1]},
   (ok,message)=>{assert.ok(ok,message)},{protocol:'world63-dual-phase-v1',motionMs:phase,paused:false,rate:1.5});
  assert.equal(outcome[0],0);assert.equal(p.metro2Journey.to,metro2Stops[1-i]);
 }
 assert.ok(labels({city:0,name:metro2Stops[0]},undefined).some(([s])=>s==='出口  A　↑'),'non-pilot rendering unchanged');
});
