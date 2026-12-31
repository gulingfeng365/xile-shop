import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {heavyFreightApron} from '../site/city2d-depot-bays.js';
import {blocker} from '../site/city2d-geometry.js';
import {heavyFreightApron as bundled} from '../development/releases/water-rescue-depot/rescue-depot-bays-runtime.mjs';
test('new heavy yard and actual fixed public foot route cannot overlap',()=>{
 const w=expand(region(simulate(0)),0,()=>{}),start={x:7899625,y:8330276},end={x:7899500,y:8330276};
 const p=Array.from({length:126},(_,i)=>({x:start.x-i,y:start.y}));assert.deepEqual(p.at(-1),end);for(const q of p)assert.equal(blocker('street',q.x,q.y,w,true),undefined);
 let nearest={distance:Infinity};const dist=(q,b)=>{const cx=Math.cos(b.heading),sy=Math.sin(b.heading),x=q.x-b.x,y=q.y-b.y;return Math.hypot(Math.max(0,Math.abs(x*cx+y*sy)-b.length/2),Math.max(0,Math.abs(-x*sy+y*cx)-b.width/2))};
 let approaches=Infinity;
 for(let city=0;city<63;city++){const a=heavyFreightApron(w,city),b=bundled(w,city);assert.ok(a&&b);assert.deepEqual(a,b);for(const q of p){const distance=dist(q,a);if(distance<nearest.distance)nearest={distance,city,yard:[a.x,a.y],length:a.length,width:a.width};for(const k of [a.access,a.exit.start])if(k)approaches=Math.min(approaches,Math.hypot(q.x-k.x,q.y-k.y));}}
 assert.ok(nearest.distance>1000&&approaches>1000);
 console.log(JSON.stringify({path:[start,end],points:p.length,walkable:true,cityYards:63,bundledParity:true,nearest,nearestApproach:approaches,physicalMapTile:w.at(start.x,start.y)?.key}));
});
