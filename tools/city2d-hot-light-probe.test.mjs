import assert from 'node:assert/strict';
import test from 'node:test';
import {camera} from '../site/city2d-orbit.js';
import {createStreetLightSpill} from '../site/city2d-streets.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreI,coreJ} from '../site/city2d-grid.js';

test('a formerly missing fringe becomes visible on the first newly prepared frame without another cold read',()=>{
 const w=400,h=250,grid={column:x=>Math.floor(x/100),row:y=>Math.floor(y/100),
  columnStart:i=>i*100,rowStart:j=>j*100,minColumn:0,maxColumn:100,minRow:0,maxRow:100};
 const view=camera(0,739,760,w,h,1,200-739,125-760,true);
 const spill=createStreetLightSpill(),cold=[];
 let ready=false;
 const world={
  readStreetLightGeometry(i,j){cold.push([i,j]);if(i!==7||j!==9)return {streetLights:[]}},
  peekStreetLightGeometry(i,j){if(ready&&i===7&&j===9)return {x:700,y:900,streetLights:[{x:39,y:50,height:64,reach:125}]}}
 };
 const draw=()=>spill({world,camera:view,w,h,nightMix:1,grid});
 assert.deepEqual(draw(),[]);assert.deepEqual(cold,[[7,9]]);
 ready=true;
 assert.ok(draw().some(p=>p.kind==='ground'&&p.center[0]===739&&p.center[1]===950));
 assert.equal(cold.filter(([i,j])=>i===7&&j===9).length,1);
 assert.equal(cold.length,2,'the usual one cold read may still advance to the next tile');
});

test('the real peek only uses prepared core and existing exterior cache, never the live at path',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const w=region(simulate(12)),events=[];
 expand(w,12,(t,on)=>events.push([t.key,on]));
 const initialDoors=[...w.venues];
 assert.equal(w.peekStreetLightGeometry(coreI,coreJ),undefined);
 assert.equal(w.peekStreetLightGeometry(coreI+80,coreJ+1),undefined);
 assert.deepEqual(events,[]);assert.deepEqual([...w.venues],initialDoors);
 const a=w.at(coreI*width,originY(coreJ));
 const b=w.at((coreI+80)*width,originY(coreJ+1));
 const reads=events.length,doors=[...w.venues];
 w.at=()=>{throw Error('hot lookup used the live at path')};
 const first=w.peekStreetLightGeometry(coreI,coreJ),second=w.peekStreetLightGeometry(coreI+80,coreJ+1);
 assert.deepEqual(first,w.readStreetLightGeometry(coreI,coreJ));
 assert.deepEqual(second,w.readStreetLightGeometry(coreI+80,coreJ+1));
 assert.deepEqual([first.x,first.y,second.x,second.y],[a.x,a.y,b.x,b.y]);
 assert.equal(w.peekStreetLightGeometry(coreI+81,coreJ+1),undefined);
 assert.equal(events.length,reads);assert.deepEqual([...w.venues],doors);
});
