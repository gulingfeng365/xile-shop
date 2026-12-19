import test from 'node:test';
import assert from 'node:assert/strict';
import {terminalHall} from '../site/city2d-terminal.js';
import {terminalFor} from '../site/city2d-hubs.js';
const idle=()=>{};
function labels(city,mode){
 const station=terminalFor(city,mode),rows=[];
 assert.ok(station);
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop:idle}),fillText:(s,x,y)=>rows.push([s,x,y])},
  {get:(obj,k)=>obj[k]??idle,set:(obj,k,v)=>{obj[k]=v;return true}});
 terminalHall(ctx,station,0,true);
 return rows
}
for(const city of [0,2])test('shared rail hall '+city+' visually identifies the real 01 high-speed gate',()=>{
 const rows=labels(city,'高铁');
 assert.deepEqual(rows.find(([,x,y])=>x===420&&y===150),['01 高铁检票口 ↑',420,150]);
 assert.ok(rows.some(([s,x,y])=>/^[0][2] 普铁/.test(s)&&x===420&&y===283),'existing 02 plaque stays in place');
});
test('single-mode high-speed gate and flight gate remain unchanged',()=>{
 assert.deepEqual(labels(1,'高铁').find(([,x,y])=>x===420&&y===150),['01  检票口  ↑',420,150]);
 assert.deepEqual(labels(0,'航空').find(([,x,y])=>x===420&&y===150),['A  登机口  ↑',420,150]);
});
