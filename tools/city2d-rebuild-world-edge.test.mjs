import test from 'node:test';
import assert from 'node:assert/strict';
import {across,deep,streetTop} from '../site/city2d-grid.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';

const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const view={at:()=>null,around:()=>[],metro:{links:[],gates:new Map()}};

test('no tile or road is inferred from an unknown point just outside each national edge',()=>{
 for(const original of [native,null]){
  const ground=streetGround(view,original),east=across*840,south=streetTop(deep);
  for(const [edge,inside] of [[[-1,300],[0,300]],[[0,-1],[0,0]],[[east,500],[east-1,500]],[[500,south],[500,south-1]]]){
   assert.equal(ground.clear(edge),false);
   assert.equal(ground.clear(inside,edge),false);assert.equal(ground.clear(edge,inside),false);
   assert.equal(ground.walk(edge,edge),null);assert.deepEqual(ground.anchors(edge),[]);
  }
 }
});

test('cold or warm outside probes never alias the opposite retained cell or disturb its cache',()=>{
 for(const pairs of [[[-1,1],[across-1,0]],[[across,0],[0,1]]]){
  const [bad,good]=pairs,ground=streetGround(view,native);
  const before=ground.lookup(...bad);assert.equal(before.tile,null);assert.equal(before.bounds,null);
  const resident=ground.lookup(...good);assert.ok(resident.tile);assert.equal(resident.bounds[0],good[0]*840);
  assert.equal(ground.lookup(...bad),before);assert.equal(ground.lookup(...good),resident);
  assert.equal(ground.external(...bad,0),false);assert.equal(ground.external(across-1,0,0),false);
  ground.invalidate();assert.equal(ground.lookup(...bad).tile,null);
 }
});
