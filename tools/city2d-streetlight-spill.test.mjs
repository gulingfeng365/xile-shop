import assert from 'node:assert/strict';
import test from 'node:test';
import {camera} from '../site/city2d-orbit.js';
import {createStreetLightSpill} from '../site/city2d-streets.js';
import {region,simulate,width,column,row,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreI,coreJ,across,deep} from '../site/city2d-grid.js';

const w=400,h=250;
const view=(x,y,a=0)=>camera(a,x,y,w,h,1,w/2-x,h/2-y,!a);
const fakeGrid={column:x=>Math.floor(x/100),row:y=>Math.floor(y/100),
 minColumn:0,maxColumn:10000,minRow:0,maxRow:10000};
function sample(spill,world,x,y,nightMix=1,grid=fakeGrid,angle=0){
 return spill({world,camera:view(x,y,angle),w,h,nightMix,grid})
}

test('frame budget, daylight, warm replay and revision invalidation',()=>{
 let reads=0,revision=1;
 const world={readStreetLightGeometry(){reads++;return {streetLights:[]}},busGroundRevision:()=>revision};
 const spill=createStreetLightSpill(),x=700,y=700;
 sample(spill,world,x,y,0);assert.equal(reads,0);
 for(let j=0;j<20;j++){
  const prev=reads;sample(spill,world,x,y);assert.ok(reads-prev<=4);
 }
 assert.ok(reads>4&&reads<=24);
 const warm=reads;sample(spill,world,x,y);assert.equal(reads,warm);
 revision++;sample(spill,world,x,y);assert.equal(reads,warm+4);
});

test('warm cache is bounded and unavailable geometry is retried',()=>{
 let reads=0;
 const world={readStreetLightGeometry(){reads++;return {streetLights:[]}}};
 const spill=createStreetLightSpill();
 for(let i=0;i<10;i++)sample(spill,world,700,700);
 const initial=reads;sample(spill,world,700,700);assert.equal(reads,initial);
 for(let i=1;i<=26;i++)sample(spill,world,700+i*1600,700);
 const beforeReturn=reads;sample(spill,world,700,700);assert.equal(reads,beforeReturn+4);
 const calls=new Map(),missing=createStreetLightSpill();
 const cold={readStreetLightGeometry(i,j){const key=i+','+j;calls.set(key,(calls.get(key)||0)+1)}};
 sample(missing,cold,700,700);const first=calls.keys().next().value;
 sample(missing,cold,700,700);assert.equal(calls.get(first),1);
 for(let i=0;i<4;i++)sample(missing,cold,700,700);
 assert.ok(calls.get(first)>1);
});

test('real national map near a cold fringe stays within budget without registering tiles',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(12)),events=[];
 expand(world,12,(t,on)=>events.push([t.key,on]));
 const detached=world.readStreetLightGeometry;let reads=0;
 world.readStreetLightGeometry=(...args)=>{reads++;return detached(...args)};
 const grid={column,row,minColumn:0,maxColumn:across-1,minRow:row(world.top),maxRow:deep-1};
 const spill=createStreetLightSpill(),times=[];
 const before=[...world.venues.keys()];
 for(let j=0;j<18;j++){
  const t=performance.now(),prev=reads;
  sample(spill,world,(coreI+80+j)*width-20,originY(coreJ+1)+330,1,grid,j%2?Math.PI/4:0);
  times.push(performance.now()-t);assert.ok(reads-prev<=4);
 }
 assert.ok(reads>0);
 assert.deepEqual(events,[]);assert.deepEqual([...world.venues.keys()],before);
 console.log(JSON.stringify({samples:times.length,geometryReads:reads,maxMs:+Math.max(...times).toFixed(3),
  medianMs:+times.toSorted((a,b)=>a-b)[Math.floor(times.length/2)].toFixed(3)}));
});
