import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewOriginalOwners,reviewMetro2} from './ownership.mjs';
import {linksFixture} from './fixture.mjs';

test('a tile in common with a private Apricot route is not a matching service or pair of endpoints',()=>{
  const q=reviewOriginalOwners();
  assert.equal(q.groups,1809);assert.equal(q.sections,12351);
  assert.equal(q.paidLines,8);assert.equal(q.paidRouteKeys,324);
  assert.equal(q.sharedTiles.length,23);
  assert.deepEqual(q.overlap,[]);
  assert.deepEqual(q.owners,[]);
});

test('old Metro 2 keeps original street, room and clock namespace independently of nearby new entrances',async()=>{
  const q=await reviewMetro2(await linksFixture());
  assert.equal(q.service,'喜乐 2 号线');
  assert.deepEqual(q.gate,{x:420,y:220,radius:29});
  assert.deepEqual(q.stops.map(s=>[s.name,s.room,s.street]),[
    ['银杏路','metro-0:1',[7843645,8347164]],
    ['喜乐市政厅','metro-241573310:1',[7894042,8350032]]
  ]);
  for(const s of q.stops){
    assert.deepEqual(s.references,[]);
    assert.equal(s.accessM,(499-220)/24);assert.equal(s.room,s.id+':1');
    assert.ok(s.nearestEntrance.lowerM>200);assert.notEqual(s.nearestEntrance.id,s.id);
    assert.equal(s.area,'YD-XL-XLC-YX');
  }
});
