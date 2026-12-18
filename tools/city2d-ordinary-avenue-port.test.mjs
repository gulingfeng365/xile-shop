import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {verifyOrdinaryAvenuePort} from './city2d-ordinary-avenue-port.mjs';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const port={column:9397,row:11596,direction:1},x=port.column*width,y0=originY(port.row);
const west=world.at(x-1,y0),east=world.at(x,y0);
// The negative controls remove or alter one field of the real adjacent
// tiles, not the production world or a population/vehicle schedule.
const sides=(left,right)=>({at(u){return u<x?left:right}});
test('surveyed 杏林大道 edge yields two distinct stable directed ports',()=>{
 assert.deepEqual(verifyOrdinaryAvenuePort(world,port),
  {ok:true,key:'surface/EW/11596/9397/1/0',x:7893480,y:8349436,direction:1,from:419,to:241552481});
 assert.deepEqual(verifyOrdinaryAvenuePort(world,{...port,direction:-1}),
  {ok:true,key:'surface/EW/11596/9397/-1/0',x:7893480,y:8349364,direction:-1,from:241552481,to:419});
});
test('missing and non-terminus avenue metadata do not grant a port',()=>{
 assert.deepEqual(verifyOrdinaryAvenuePort(sides(west,null),port),{ok:false,reason:'terminal-or-missing-side'});
 const wrong={...east,avenue:{...east.avenue,edge:0}};
 assert.deepEqual(verifyOrdinaryAvenuePort(sides(west,wrong),port),{ok:false,reason:'terminal-or-unaligned-edge'});
});
test('unproven water and the different/tunnel layer cannot connect',()=>{
 assert.deepEqual(verifyOrdinaryAvenuePort(sides({...west,lake:true},east),port),{ok:false,reason:'not-paved'});
 assert.deepEqual(verifyOrdinaryAvenuePort(sides(west,{...east,network:{...east.network,tunnel:true}}),port),
  {ok:false,reason:'layer-unverified'});
});
test('disagreeing lane geometry or nonpaved interior probes fails closed',()=>{
 assert.deepEqual(verifyOrdinaryAvenuePort(sides({...west,dy:west.dy+8},east),port),{ok:false,reason:'no-common-lane'});
 const damaged={at(u,v){if(u===x+12)return {...east,lake:true};return world.at(u,v)}};
 assert.deepEqual(verifyOrdinaryAvenuePort(damaged,port),{ok:false,reason:'not-paved'});
});
