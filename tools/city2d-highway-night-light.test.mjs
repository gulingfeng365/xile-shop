import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {motorway,paintRoad} from '../site/city2d-highway.js';
import {pixelsPerKm as u} from '../site/city2d-grid.js';
import {seats} from '../site/city2d-nation-data.js';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const condition=map.match(/ambientLowBeam:([^\n]+)\n\s*\},treeStamp\)/)?.[1];
assert.ok(condition,'the real highway paint entry forwards the night setting');
const lowBeam=Function('world63OwnerPlay','world63ReadOnly','lighting','return '+condition);

test('formal highway opposing traffic uses night low beams without changing the player lamp',()=>{
 const q=motorway(seats[0].center[0]*u,seats[0].center[1]*u,1,{surveyOnly:true});
 assert.equal(q?.destination,1);q.at=q.length*.5;
 function render(ambientLowBeam,beam){
  let low=0,high=0;
  const stops=()=>({addColorStop(){}});
  const ctx=new Proxy({}, {get:(o,k)=>k in o?o[k]:k==='createLinearGradient'?((a,b,c,d)=>{
   if(b===0&&d===0&&c-a===152)low++;
   if(b===0&&d===0&&c-a===306)high++;
   return stops();
  }):k==='createRadialGradient'?stops:()=>{}});
  paintRoad(ctx,q,1140,690,1,0,120000,{style:'sedan',color:'#224466',brake:false,ambientLowBeam,beam},()=>null);
  return {low,high};
 }
 assert.deepEqual(render(lowBeam(true,false,()=>0),'off'),{low:0,high:0});
 assert.deepEqual(render(lowBeam(false,false,()=>1),'off'),{low:0,high:0});
 const night=render(lowBeam(true,false,()=>1),'off');
 assert.ok(night.low>0);assert.equal(night.high,0);
 assert.deepEqual(render(lowBeam(true,false,()=>1),'high'),{low:night.low,high:1});
 assert.deepEqual(render(lowBeam(true,false,()=>0),'high'),{low:0,high:1});
 assert.deepEqual(render(lowBeam(false,true,()=>1),'off'),night);
});