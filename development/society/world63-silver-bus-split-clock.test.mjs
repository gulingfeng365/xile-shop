import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,column,row,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {assemblyBounds,square} from '../../site/city2d-associations.js';
import {installation,instruction} from '../../site/city2d-junction.js';
import {readPinnedJunctionRule} from './world63-silver-bus-split-clock.mjs';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const tile=world.at(7845056,8346716);
const node=installation(tile);
const now=1802480205842;
const clock=(motionMs,worldMs=now)=>({protocol:'world63-dual-phase-v1',paused:false,rate:1.5,motionMs,worldMs,revision:3});
const frame=(motionMs,extra={})=>({clock:clock(motionMs),frameRevision:12,tile,axis:0,direction:1,orders:[],assemblies:[],...extra});

test('same genuine Silver-1 stop bar: automatic phase uses the committed motion clock',()=>{
 assert.equal(tile.key,241469107);
 const red=readPinnedJunctionRule(frame(17499)),green=readPinnedJunctionRule(frame(17500));
 assert.equal(red.junction,'7844760-8346240');
 assert.deepEqual([red.stopLine,green.stopLine],[7845052,7845052]);
 assert.equal(red.phase,0);
 assert.equal(green.phase,2);
 assert.equal(red.worldMs,green.worldMs);
 assert.equal(readPinnedJunctionRule(frame(17500,{clock:{worldMs:now,rate:50,paused:false}})),null);
 assert.equal(readPinnedJunctionRule(frame(17500,{clock:{...clock(17500),paused:true,rate:0}})),null);
});

test('manual orders and present civic assemblies both use world time rather than the motion clock',t=>{
 const order={key:node.key,at:now-200000,until:now+200000,mode:'南北放行'};
 const same=frame(17500,{orders:[order]});
 const forced=readPinnedJunctionRule(same);
 assert.deepEqual([forced.mode,forced.phase],['南北放行',0]);
 assert.equal(instruction(node,same.clock.motionMs*50,same.orders).mode,'自动');
 // Use only actual signal tiles that a turnout rectangle can cover.
 const scene=(()=>{for(let city=0;city<63;city++){
  const e={city,kind:1,start:now-500000,end:now+500000,turnout:1024};
  const b=assemblyBounds(e,now);
  const q=square(city);
  for(let i=column(b.l)-1;i<=column(b.r)+1;i++)for(let j=row(q.y)-1;j<=row(q.y)+1;j++){
   const tile=world.at(i*width,originY(j)),node=installation(tile);
   if(node?.signal&&instruction(node,now,[],[e]).mode==='人群过街')return {tile,e};
  }
 }})();
 assert.ok(scene);
 const crowd=readPinnedJunctionRule(frame(17500,{tile:scene.tile,assemblies:[scene.e]}));
 assert.deepEqual([crowd.mode,crowd.phase],['人群过街',0]);
 assert.equal(instruction(installation(scene.tile),17500*50,[],[scene.e]).mode,'自动');
 t.diagnostic(JSON.stringify({prior:node.key,override:forced.mode,crowdTile:scene.tile.key,crowd: crowd.mode}));
});
