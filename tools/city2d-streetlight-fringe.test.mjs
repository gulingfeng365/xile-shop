import assert from 'node:assert/strict';
import test from 'node:test';
import {camera} from '../site/city2d-orbit.js';
import {groundPitch} from '../site/city2d-projection.js';
import {installStreetLights} from '../site/city2d-streets.js';
import {streetLightFringe} from '../site/city2d-streetlight-fringe.js';

const w=360,h=160;
const grid={column:x=>Math.floor(x/840),row:y=>Math.floor(y/720),
 minColumn:0,maxColumn:2,minRow:0,maxRow:2};
const tile={x:840,y:0,dy:160,key:2,boxes:[],avenue:{tram:false}};
const fixture=installStreetLights(tile).find(p=>p.x===63);
assert.ok(fixture);
const flank=Object.freeze({...tile,streetLights:Object.freeze([Object.freeze(fixture)])});
const north=(x,y=fixture.y)=>camera(0,x,y,w,h,1,w/2-x,h/2-y,true);
function query(view,nightMix,{bounds=grid,tileValue=flank}={}){
 const reads=[];
 const lights=streetLightFringe({camera:view,w,h,nightMix,grid:bounds,readTile(i,j){
  reads.push([i,j]);
  return i===1&&j===0?tileValue:null;
 }});
 return {reads,lights};
}

test('R127 seam: a night pool reaches the visible road before its tile, with no duplicate after crossing',()=>{
 const before=query(north(640),1);
 assert.deepEqual(before.reads,[[1,0]]);
 assert.deepEqual(before.lights,[{kind:'ground',center:[903,93],radius:125}]);
 // The main pass now owns it; neither neighboring geometry nor simulation is changed.
 assert.deepEqual(query(north(661),1),{reads:[],lights:[]});
 assert.deepEqual(query(north(597),1).lights,[],'edge of the pool is outside the view');
 assert.deepEqual(query(north(640),.01).lights,before.lights,'reuse the existing dusk ramp');
});
test('daylight never queries extra tiles; a cold reader and finite world bounds are respected',()=>{
 assert.deepEqual(query(north(640),0),{reads:[],lights:[]});
 assert.deepEqual(query(north(640),1,{tileValue:null}),{reads:[[1,0]],lights:[]});
 assert.deepEqual(query(north(640),1,{bounds:{...grid,maxColumn:0}}),{reads:[],lights:[]});
});
test('rotated view admits the offset bulb beyond the ground pool’s 125-unit reach',()=>{
 const right=776;
 const view=camera(Math.PI/2,right-h/(2*groundPitch),fixture.y-12,w,h,1,0,0);
 assert.ok(Math.abs(view.right-right)<1e-8);
 const {reads,lights}=query(view,1);
 assert.deepEqual(reads,[[1,0]]);
 assert.equal(lights.length,1);
 const [bulb]=lights;
 assert.equal(bulb.kind,'bulb');assert.equal(bulb.radius,33);
 assert.ok(Math.abs(bulb.center[0]-(903-(64-4.5)/groundPitch))<1e-8);
 assert.ok(Math.abs(bulb.center[1]-81)<1e-8);
});
