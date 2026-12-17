import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {national} from '../../../site/city2d-grid.js';
import {discoverNamedFields} from './field-pois.mjs';

const createWorld=()=>expand(region(simulate(0)),0,()=>{});

test('seven known field places project actual stop and door coordinates in the active map mode',()=>{
 const world=createWorld(), rows=discoverNamedFields(world);
 assert.deepEqual(rows.map(q=>q.name),['风车原','向阳农场','杏仁镇','白桦镇','云顶牧场','花田镇','稻香原']);
 assert.equal(new Set(rows.map(q=>q.approach.id)).size,rows.length);
 for(const row of rows){
  const tile=world.at(row.approach.x,row.approach.y);
  assert.equal(tile.key,row.blockKey);
  assert.equal(row.mode,national?'national':'legacy');
  for(const entry of [row.approach,row.landmark,row.namedMarket,row.lodging]){
   assert.ok(entry);
   assert.deepEqual([entry.x,entry.y,entry.label],tile.stops[entry.id].slice(0,3));
  }
  assert.equal(row.geoSettlementId,null);
  assert.equal(row.marketStock,null);
  assert.equal(row.walkRoute,null);
 }
});
test('windmill and market are distinct seeded targets, positions differ between map modes',()=>{
 const world=createWorld(), [w]=discoverNamedFields(world,{name:'风车原'});
 assert.equal(w.nearestCityId,'YD-XL-XLC');
 assert.deepEqual(w.block,national?[9401,11599]:[64,6]);
 assert.deepEqual([w.approach.x,w.approach.y],national?[7897140,8351489]:[54060,4529]);
 assert.equal(w.landmark.label,'麦田风车');
 assert.equal(w.namedMarket.label,'风车原集市');
 assert.notEqual(w.landmark.id,w.namedMarket.id);
 assert.deepEqual(discoverNamedFields(world,{name:'no such field'}),[]);
});
test('unavailable or non-field blocks cannot fabricate a venue or route',()=>{
 assert.deepEqual(discoverNamedFields({at:()=>null}),[]);
 assert.deepEqual(discoverNamedFields({at:()=>({key:123,center:true,zone:'coast',stops:{}})}),[]);
 assert.throws(()=>discoverNamedFields({}),/existing playable world/);
});
