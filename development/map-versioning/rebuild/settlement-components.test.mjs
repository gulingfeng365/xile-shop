import test from 'node:test';
import assert from 'node:assert/strict';
import {settlementComponents} from './settlement-components.mjs';

test('station catchments use walkable streets on the whole shard in ledger order',()=>{
  const place={id:'example',blocks:[[40,30,3,2],[63,30,2,2],[43,31,1,1],[61,32,2,2]]};
  const shard={places:[place]};
  const source=JSON.stringify(shard);
  assert.deepEqual(settlementComponents(shard,place),[0,1,0,1]);
  assert.equal(JSON.stringify(shard),source);
  // Another neighbourhood bridges the gap, even when its roads are not in
  // the placement shortlist. Removing it must also remove the connection.
  const other={id:'adjacent',blocks:Array.from({length:17},(_,i)=>[44+i,31,1,1])};
  assert.deepEqual(settlementComponents({places:[place,other]},place),[0,0,0,0]);
  assert.deepEqual(settlementComponents(shard,place),[0,1,0,1]);
});

test('explicit station access streets can join distant precincts',()=>{
  const p={id:'links',blocks:[[12,28,2,2],[24,28,2,2]]};
  const links=Array.from({length:10},(_,i)=>[14+i,28,0]);
  assert.deepEqual(settlementComponents({places:[p]},p),[0,1]);
  assert.deepEqual(settlementComponents({places:[p],metro:{links}},p),[0,0]);
  assert.throws(()=>settlementComponents({places:[p]}, {blocks:[[14,29,1,1]]}),/unplaced/);
  assert.throws(()=>settlementComponents({places:[p,p]},p),/overlapping/);
});
