import assert from 'node:assert/strict';
import {test} from 'node:test';
import {equipment} from '../site/city2d-coachwork.js';
import {catalog} from '../site/city2d-catalog.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';

function workAttachment(style,working){
 const boxes=[];
 const noop=()=>{};
 const p={side:1,end:1,stroke:noop,face:noop,ring:()=>[],box:(...args)=>boxes.push(args)};
 equipment(p,catalog[style],'#294a32','#172d22','#58ad83',{working},false);
 const parts=boxes.filter(q=>q[3]===6&&q[5]==='#e29635');
 assert.equal(parts.length,1);
 return parts[0];
}

test('the field loader bucket fits the same ground envelope in both work poses',()=>{
 const style='v-loader';
 const hull=roadVehicleFootprint({style,x:0,y:0,angle:0});
 assert.deepEqual([hull.halfLength,hull.halfWidth],[48.5,20]);
 for(const [working,height] of [[false,10],[true,16]]){
  const [rear,front,width,base,top]=workAttachment(style,working);
  assert.deepEqual([front-rear,base,top],[12,6,height]);
  assert.ok(rear>=-hull.halfLength&&front<=hull.halfLength&&width<=hull.halfWidth);
 }
});

test('the highlands snowplough remains unchanged',()=>{
 const style='v-snow',hull=roadVehicleFootprint({style,x:0,y:0,angle:0});
 const [rear,front,width,base,height]=workAttachment(style,true);
 assert.deepEqual([rear,front,width,base,height],[hull.halfLength-8,hull.halfLength+4,hull.halfWidth+3,6,16]);
});
