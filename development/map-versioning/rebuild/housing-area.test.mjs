import {test} from 'node:test';
import assert from 'node:assert/strict';
import {metre} from '../../../site/city2d-grid.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';

test('usable areas count each private rectangle once, free and clear include the hallway', () => {
  const floor = {
    walls:[[48,0,8,48],[0,44,56,4]],
    rooms:[{rect:[0,0,48,44]},{common:true,rect:[56,0,40,48]}],
    fixtures:[{rect:[8,8,24,24]},{rect:[56,0,24,16]}]
  };
  const dims = {frontage:96,depth:48};
  const m = measureFloor(dims,floor);
  assert.equal(metre,24);
  assert.equal(m.grossM2,8);
  assert.equal(m.usableM2,48*44/576);
  assert.equal(m.freeM2,(96*48-8*48-4*48-24*24-24*16)/576);
  // Verify each cell against an independent square-centre collision scan,
  // including clipped exterior margins and overlapping obstacle halos.
  for (const r of [0,1,7,8,15,24,30]) {
    let area=0;
    const solid = [...floor.walls,...floor.fixtures.map(f=>f.rect)];
    for (let x=r+.5;x<dims.frontage-r;x++) for (let y=r+.5;y<dims.depth-r;y++) {
      if (!solid.some(([a,b,w,h])=>x>a-r && x<a+w+r && y>b-r && y<b+h+r)) area++;
    }
    assert.equal(measureFloor(dims,floor,r).walkableM2, area/576);
  }
});

test('invalid or double counted areas stop the build', () => {
  const dims={frontage:24,depth:24}, floor={walls:[],fixtures:[],rooms:[{rect:[0,0,24,24]}]};
  assert.equal(measureFloor(dims,floor).freeM2,1);
  assert.throws(()=>measureFloor(dims,{...floor,rooms:[...floor.rooms,...floor.rooms]}),/overlap/);
  assert.throws(()=>measureFloor(dims,{...floor,walls:[[0,0,4,24]]}),/overlap/);
  assert.throws(()=>measureFloor(dims,{...floor,fixtures:[{rect:[0,0,25,12]}]}),/outside/);
  assert.throws(()=>measureFloor(dims,{...floor,walls:[[0,0,NaN,12]]}),/rectangle/);
  assert.throws(()=>measureFloor(dims,floor,-1),/dimensions/);
});
