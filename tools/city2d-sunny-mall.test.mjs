import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,furniture} from '../site/city2d-geometry.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {sunnyMallId,sunnyMallFloor,sunnyShowcase,showcaseLight,paintSunnyShowcaseLight} from '../site/city2d-enterprise.js';

test('existing Silver Ginkgo mall and the first-floor display connect to real walkable geometry',()=>{
 const w=expand(region(simulate(0)),0,()=>{});
 const t=w.at(7842040,8347160),lot=w.venues.get(sunnyMallId);
 assert.deepEqual(t.stops[sunnyMallId].slice(0,2),[7842040,8347160]);
 assert.equal(lot.name,'晴日商场');
 assert.equal(sunnyMallFloor(lot,1),true);
 for(const altered of [{firm:4},{name:'另一座商场'},{plotId:'foreign'},{closed:true}])
  assert.equal(sunnyMallFloor({...lot,...altered},1),false);
 assert.equal(sunnyMallFloor(lot,2),false);
 const room=sunnyMallId+':1',target=[sunnyShowcase.x,sunnyShowcase.y],passable=(x,y)=>!blocker(room,x,y,w,true);
 assert.equal(passable(...target),true);
 const route=findFootPath([420,250],target,{width:840,cell:5,maxNodes:1800,passable});
 assert.ok(route.length>0&&route.every(p=>passable(...p)));
 assert.ok(Math.hypot(route.at(-1)[0]-target[0],route.at(-1)[1]-target[1])<=sunnyShowcase.front);
 const [x,y,width,height]=furniture[sunnyShowcase.fixture];
 assert.equal(blocker(room,x+width/2,y+height/2,w,true),'wood','display stays solid');
});

test('actual light switches off on repeat, timeout, walking out of range or swapping scope',()=>{
 const lamp=showcaseLight(),inShop={scope:'a',room:sunnyMallId+':1'};
 assert.equal(lamp.toggle({scope:'a',room:'street'},0),null);
 assert.equal(lamp.toggle(inShop,100),true);
 assert.equal(lamp.current(inShop,100),true);
 assert.equal(lamp.toggle(inShop,150),false);
 assert.equal(lamp.toggle(inShop,200),true);
 assert.equal(lamp.current(inShop,15200),false);
 assert.equal(lamp.toggle(inShop,16000),true);
 assert.equal(lamp.current(null,17000),false);
 assert.equal(lamp.toggle(inShop,18000),true);
 assert.equal(lamp.current({...inShop,scope:'b'},18000),false);
});

test('light actually renders over the existing display fixture, not just an action label',()=>{
 const out=[];
 const ctx={save(){},restore(){},createRadialGradient(...p){out.push(p);return {addColorStop(){}}},
  fillRect(...p){out.push(p)}};
 paintSunnyShowcaseLight(ctx,furniture[sunnyShowcase.fixture]);
 assert.equal(out.length,3);
 assert.deepEqual(out[2],[86,125,162,3]);
});
